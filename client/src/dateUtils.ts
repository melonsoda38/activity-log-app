import type { PeriodType, RecordViewMode } from "./types";

export const millisecondsPerDay = 24 * 60 * 60 * 1000;

export function todayString(): string {
  return formatDate(new Date());
}

export function shiftDate(date: string, amount: number, mode: RecordViewMode | PeriodType): string {
  const base = parseDate(date);

  if (mode === "day") {
    return formatDate(addDays(base, amount));
  }

  if (mode === "week") {
    return formatDate(addDays(base, amount * 7));
  }

  if (mode === "month") {
    return formatDate(new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + amount, base.getUTCDate())));
  }

  return formatDate(new Date(Date.UTC(base.getUTCFullYear() + amount, base.getUTCMonth(), base.getUTCDate())));
}

export function getDateRange(mode: RecordViewMode, date: string): { from: string; to: string; label: string } {
  const base = parseDate(date);

  if (mode === "day") {
    const from = formatDate(base);
    return { from, to: formatDate(addDays(base, 1)), label: from };
  }

  if (mode === "week") {
    const start = startOfWeek(base);
    const end = addDays(start, 7);
    return { from: formatDate(start), to: formatDate(end), label: `${formatDate(start)} - ${formatDate(end)}` };
  }

  if (mode === "month") {
    const start = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), 1));
    const end = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 1));
    return { from: formatDate(start), to: formatDate(end), label: `${base.getUTCFullYear()}-${String(base.getUTCMonth() + 1).padStart(2, "0")}` };
  }

  const start = new Date(Date.UTC(base.getUTCFullYear(), 0, 1));
  const end = new Date(Date.UTC(base.getUTCFullYear() + 1, 0, 1));
  return { from: formatDate(start), to: formatDate(end), label: String(base.getUTCFullYear()) };
}

export function parseDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * millisecondsPerDay);
}

export function shiftDateByDays(date: string, amount: number): string {
  return formatDate(addDays(parseDate(date), amount));
}

function startOfWeek(date: Date): Date {
  const day = date.getUTCDay();
  const daysSinceMonday = (day + 6) % 7;
  return addDays(date, -daysSinceMonday);
}

export function listDates(from: string, to: string): string[] {
  const dates: string[] = [];
  let cursor = parseDate(from);
  const end = parseDate(to);

  while (cursor.getTime() < end.getTime()) {
    dates.push(formatDate(cursor));
    cursor = addDays(cursor, 1);
  }

  return dates;
}

export function formatWeekHeaderDate(date: string): string {
  const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  return `${formatShortDate(date)} ${weekdays[parseDate(date).getUTCDay()]}`;
}

export function formatShortDate(date: string): string {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
}
