import { endOfDay, fromDateKey, startOfDay, toDateKey } from "./date";

export type DatePreset = "all" | "today" | "thisWeek" | "thisMonth" | "custom";

export const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: "all", label: "All" },
  { id: "today", label: "Today" },
  { id: "thisWeek", label: "This week" },
  { id: "thisMonth", label: "This month" },
  { id: "custom", label: "Custom" },
];

export interface HistoryFilter {
  preset: DatePreset;
  /** yyyy-mm-dd local calendar day keys, used when preset === "custom". */
  customStartKey?: string;
  customEndKey?: string;
  partyId: string | null;
  search: string;
}

export const emptyHistoryFilter: HistoryFilter = {
  preset: "all",
  partyId: null,
  search: "",
};

/** Returns `[startUtcIso, endUtcIso]` covering full local calendar days, or null for "all". */
export function resolveUtcRange(filter: HistoryFilter): [string, string] | null {
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);

  switch (filter.preset) {
    case "all":
      return null;
    case "today":
      return [todayStart.toISOString(), todayEnd.toISOString()];
    case "thisWeek": {
      const weekStart = new Date(todayStart);
      weekStart.setDate(weekStart.getDate() - (now.getDay() === 0 ? 6 : now.getDay() - 1));
      return [weekStart.toISOString(), todayEnd.toISOString()];
    }
    case "thisMonth": {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      return [monthStart.toISOString(), todayEnd.toISOString()];
    }
    case "custom": {
      if (!filter.customStartKey || !filter.customEndKey) return null;
      const start = startOfDay(fromDateKey(filter.customStartKey));
      const end = endOfDay(fromDateKey(filter.customEndKey));
      return [start.toISOString(), end.toISOString()];
    }
  }
}

export function customRangeLabel(filter: HistoryFilter): string | null {
  if (filter.preset !== "custom" || !filter.customStartKey || !filter.customEndKey) return null;
  const s = fromDateKey(filter.customStartKey);
  const e = fromDateKey(filter.customEndKey);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmt = (d: Date) => `${d.getDate()} ${months[d.getMonth()]}`;
  return `${fmt(s)} - ${fmt(e)}`;
}

export function todayKey(): string {
  return toDateKey(new Date());
}

export function daysAgoKey(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return toDateKey(d);
}
