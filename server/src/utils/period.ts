export type PeriodType = "week" | "month" | "year";

export type Period = {
  type: PeriodType;
  startDate: string;
  endDate: string;
  totalDays: number;
};

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const minutesPerDay = 1440;
const millisecondsPerDay = 24 * 60 * 60 * 1000;

export function getPeriod(type: PeriodType, date: string): Period {
  const baseDate = parseDateOnly(date);

  if (type === "week") {
    const day = baseDate.getUTCDay();
    const daysSinceMonday = (day + 6) % 7;
    const start = addDays(baseDate, -daysSinceMonday);
    const end = addDays(start, 7);

    return {
      type,
      startDate: formatDateOnly(start),
      endDate: formatDateOnly(end),
      totalDays: 7
    };
  }

  if (type === "month") {
    const start = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), 1));
    const end = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth() + 1, 1));

    return {
      type,
      startDate: formatDateOnly(start),
      endDate: formatDateOnly(end),
      totalDays: diffDays(start, end)
    };
  }

  const start = new Date(Date.UTC(baseDate.getUTCFullYear(), 0, 1));
  const end = new Date(Date.UTC(baseDate.getUTCFullYear() + 1, 0, 1));

  return {
    type,
    startDate: formatDateOnly(start),
    endDate: formatDateOnly(end),
    totalDays: diffDays(start, end)
  };
}

export function getWholePeriodMinutes(period: Pick<Period, "totalDays">): number {
  return period.totalDays * minutesPerDay;
}

function parseDateOnly(value: string): Date {
  if (!datePattern.test(value)) {
    throw new Error("Date must be YYYY-MM-DD");
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error("Date must be a valid calendar date");
  }

  return date;
}

function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * millisecondsPerDay);
}

function diffDays(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / millisecondsPerDay);
}
