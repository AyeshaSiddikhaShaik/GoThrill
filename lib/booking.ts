import { priceForExperience } from "@/lib/experience";

export type PaymentMethod = "UPI" | "CARD" | "NET_BANKING" | "PAY_AT_BASE";

export type BookingDetails = {
  contact_name: string;
  contact_mobile: string;
  contact_email: string;
  participants: string[];
  coupon_code: string;
  payment_method: PaymentMethod;
};

const offers = {
  THRILL10: { kind: "percent", value: 10, label: "10% off" },
  FIRSTADV50: { kind: "fixed", value: 50, label: "₹50 off" },
  WEEKEND15: { kind: "percent", value: 15, label: "15% off weekends" }
} as const;

export function calculateOffer(
  code: string,
  subtotal: number,
  startsAt: string
): { code: string; discount: number; label: string; error: string } {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return { code: "", discount: 0, label: "", error: "" };
  const offer = offers[normalized as keyof typeof offers];
  if (!offer) return { code: normalized, discount: 0, label: "", error: "That offer code is not valid." };
  if (
    normalized === "WEEKEND15" &&
    ![0, 6].includes(new Date(startsAt).getUTCDay())
  ) {
    return { code: normalized, discount: 0, label: offer.label, error: "WEEKEND15 applies to Saturday and Sunday sessions." };
  }
  const discount = Math.min(
    Math.max(0, subtotal),
    offer.kind === "percent"
      ? Math.floor(subtotal * offer.value / 100)
      : offer.value
  );
  return { code: normalized, discount, label: offer.label, error: "" };
}

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return value === "UPI" ||
    value === "CARD" ||
    value === "NET_BANKING" ||
    value === "PAY_AT_BASE";
}

export function validMobileNumber(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return /^\+?[0-9][0-9\s()-]{6,19}$/.test(value) &&
    digits.length >= 7 &&
    digits.length <= 15;
}

export function paymentMethodLabel(method: PaymentMethod | string | null): string {
  switch (method) {
    case "UPI": return "Simulated payment · UPI selected";
    case "CARD": return "Simulated payment · card selected";
    case "NET_BANKING": return "Simulated payment · net banking selected";
    case "PAY_AT_BASE": return "Simulated payment · demo only";
    default: return "Not recorded";
  }
}

export function bookingReference(id: string): string {
  return `GT-${id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}
