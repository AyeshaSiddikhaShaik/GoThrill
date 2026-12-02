export class ReservationError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "ReservationError";
  }
}

export function getHoldTtlSeconds(): number {
  const raw = process.env.HOLD_TTL_SECONDS;
  if (raw === undefined) return 120;

  const ttl = Number(raw);
  if (!Number.isSafeInteger(ttl) || ttl < 1 || ttl > 2_147_483_647) {
    throw new Error("HOLD_TTL_SECONDS must be an integer between 1 and 2147483647");
  }
  return ttl;
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}
