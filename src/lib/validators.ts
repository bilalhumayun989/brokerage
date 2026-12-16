import { AppConstants } from "./constants";
import { tryParsePaise } from "./money";

export type DecimalFilterOptions = {
  decimalRange?: number;
  maxIntegerDigits?: number;
};

/** Keeps only digits with at most one dot and limited decimals, like the app's formatter. */
export function filterDecimalInput(
  next: string,
  { decimalRange = 2, maxIntegerDigits = 9 }: DecimalFilterOptions = {},
): string {
  const re = new RegExp(`^\\d{0,${maxIntegerDigits}}(?:\\.\\d{0,${decimalRange}})?$`);
  if (next === "" || re.test(next)) return next;
  // Try trimming trailing invalid characters as the user types.
  const trimmed = next.slice(0, -1);
  if (trimmed === "" || re.test(trimmed)) return trimmed;
  return "";
}

export function filterDigitsInput(next: string, maxDigits: number): string {
  const cleaned = next.replace(/[^0-9]/g, "").slice(0, maxDigits);
  return cleaned;
}

export function validatePartyName(raw: string): string | null {
  const name = raw.trim();
  if (name === "") return "Enter party name";
  if (name.length > AppConstants.maxPartyNameLength) {
    return `Party name must be at most ${AppConstants.maxPartyNameLength} characters`;
  }
  return null;
}

export function parseValidCommission(raw: string): bigint | null {
  const paise = tryParsePaise(raw);
  if (paise === null || paise <= 0n) return null;
  const max = BigInt(AppConstants.maxCommissionRupees) * 100n;
  if (paise > max) return null;
  return paise;
}

export function parseValidBags(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const bags = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(bags) || bags <= 0 || bags > AppConstants.maxBags) return null;
  return bags;
}

export function parseValidRate(raw: string): bigint | null {
  const paise = tryParsePaise(raw);
  if (paise === null || paise <= 0n) return null;
  const max = BigInt(AppConstants.maxRateRupees) * 100n;
  if (paise > max) return null;
  return paise;
}
