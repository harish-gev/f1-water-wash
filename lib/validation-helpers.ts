/** Tiny helpers kept separate so validation and scheduling can share them. */

export function normalizePhone(value: string): string | null {
  let digits = value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export function normalizeVehicleNumber(value: string): string {
  return value.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

export function normalizeQuery(value: string): string {
  return value.trim();
}

export function normalizeRef(value: string): string {
  return value.trim().toUpperCase();
}

export function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function minutesFromTime(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}
