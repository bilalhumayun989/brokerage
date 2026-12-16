/**
 * Exact fixed-point money helpers (paise = 1/100 rupee) using BigInt,
 * a direct port of the Flutter app's MoneyMath so the web app computes
 * identical totals as the mobile app.
 */

const HUNDRED = 100n;
const VALID_INPUT = /^\d+(?:\.\d{0,2})?$/;

/** Parses a user-entered decimal string (max 2 decimals) into exact paise. */
export function tryParsePaise(raw: string): bigint | null {
  const trimmed = raw.trim();
  if (trimmed === "" || !VALID_INPUT.test(trimmed)) return null;

  const parts = trimmed.split(".");
  const whole = BigInt(parts[0] ?? "0");

  let frac = 0;
  if (parts.length === 2 && parts[1] !== "") {
    frac = Number.parseInt(parts[1].padEnd(2, "0"), 10);
  }
  return whole * HUNDRED + BigInt(frac);
}

/** Parses a Postgres numeric (string | number | null) into exact paise, half-up rounding. */
export function parseDatabasePaise(value: unknown): bigint {
  if (value === null || value === undefined) return 0n;
  if (typeof value === "number") {
    const raw = value.toFixed(4);
    return parseDatabasePaise(raw);
  }
  if (typeof value === "bigint") return value * HUNDRED;

  const raw = String(value).trim();
  if (raw === "") return 0n;

  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  const parts = unsigned.split(".");
  const whole = parts[0] && parts[0] !== "" ? BigInt(parts[0]) : 0n;

  let paise = whole * HUNDRED;
  if (parts.length > 1 && parts[1] !== "") {
    const digits = parts[1].replace(/[^0-9]/g, "").padEnd(3, "0");
    const twoDigits = Number.parseInt(digits.slice(0, 2), 10) || 0;
    const thirdDigit = Number.parseInt(digits.slice(2, 3), 10) || 0;
    paise += BigInt(twoDigits + (thirdDigit >= 5 ? 1 : 0));
  }
  return negative ? -paise : paise;
}

export function multiplyBags(bags: number, unitPaise: bigint): bigint {
  if (bags <= 0 || unitPaise <= 0n) return 0n;
  return BigInt(bags) * unitPaise;
}

/** Formats exact paise as a clean API decimal string (e.g. `1234.50`). */
export function toApiDecimal(paise: bigint): string {
  const negative = paise < 0n;
  const abs = paise < 0n ? -paise : paise;
  const whole = abs / HUNDRED;
  const frac = (abs % HUNDRED).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${frac}`;
}

/** Formats exact paise for plain input fields (omits `.00`). */
export function toInputString(paise: bigint): string {
  const abs = paise < 0n ? -paise : paise;
  const whole = abs / HUNDRED;
  const frac = abs % HUNDRED;
  if (frac === 0n) return whole.toString();
  return `${whole}.${frac.toString().padStart(2, "0")}`;
}

function groupThousands(digits: string): string {
  if (digits.length <= 3) return digits;
  let out = "";
  let count = 0;
  for (let i = digits.length - 1; i >= 0; i--) {
    if (count > 0 && count % 3 === 0) out += ",";
    out += digits[i];
    count++;
  }
  return out.split("").reverse().join("");
}

/** Formats exact paise as `Rs #,##0` or `Rs #,##0.xx`. */
export function formatRupees(paise: bigint): string {
  const negative = paise < 0n;
  const abs = paise < 0n ? -paise : paise;
  const whole = abs / HUNDRED;
  const frac = abs % HUNDRED;
  const grouped = groupThousands(whole.toString());
  const prefix = negative ? "-Rs " : "Rs ";
  if (frac === 0n) return `${prefix}${grouped}`;
  return `${prefix}${grouped}.${frac.toString().padStart(2, "0")}`;
}
