export type SmsResult = {
  status: "SENT" | "FAILED" | "NOT_CONFIGURED";
  message: string;
};

export async function sendBookingConfirmationSms({
  to,
  name,
  eventTitle,
  startsAt,
  seats,
  bookingId
}: {
  to: string;
  name: string;
  eventTitle: string;
  startsAt: string;
  seats: number;
  bookingId: string;
}): Promise<SmsResult> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;
  if (!accountSid && !authToken && !from) {
    return {
      status: "NOT_CONFIGURED",
      message: "SMS gateway not configured in env — confirmation message preview ready"
    };
  }
  if (!accountSid || !authToken || !from) {
    return { status: "FAILED", message: "SMS provider configuration is incomplete." };
  }

  const date = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata"
  }).format(new Date(startsAt));
  const body = `GoThrill: Hi ${name}, your booking for ${seats} ${seats === 1 ? "seat" : "seats"} on ${eventTitle} is confirmed for ${date}. Ref: ${bookingId}.`;
  const form = new URLSearchParams({ To: to, From: from, Body: body });

  try {
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
          "content-type": "application/x-www-form-urlencoded"
        },
        body: form,
        signal: AbortSignal.timeout(5000),
        cache: "no-store"
      }
    );
    if (!response.ok) {
      return { status: "FAILED", message: `SMS provider returned HTTP ${response.status}.` };
    }
    return { status: "SENT", message: "Confirmation SMS sent." };
  } catch (error) {
    console.error("SMS confirmation delivery failed", error);
    return { status: "FAILED", message: "SMS provider could not be reached." };
  }
}
