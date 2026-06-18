import type Database from "better-sqlite3";
import { ACTIVITY_CATEGORIES } from "../../constants/categories.js";
import { calculateSleepMinutes } from "../../utils/sleep.js";
import { getPeriod } from "../../utils/period.js";
import { toDateTimeMinutes } from "../../utils/time.js";
import type { ActivityStatsCategory, StatsQuery, StatsResponse } from "./statsSchemas.js";

type ActivityRow = {
  date: string;
  start_minute: number | null;
  end_minute: number | null;
  category: string | null;
};

type SleepRecordRow = {
  wake_date: string;
  bed_date: string;
  bedtime_minute: number;
  wake_minute: number | null;
};

type SleepStartRow = {
  bed_date: string;
  bedtime_minute: number;
};

type TimeInterval = {
  start: number;
  end: number;
};

export function getStats(db: Database.Database, query: StatsQuery): StatsResponse {
  const period = getPeriod(query.type, query.date);
  const periodStart = toDateTimeMinutes(period.startDate, 0);
  const periodEnd = toDateTimeMinutes(period.endDate, 0);
  const recordableIntervals = getRecordableAwakeIntervals(db, period.startDate, period.endDate, periodStart, periodEnd);
  const recordableMinutes = sumIntervals(recordableIntervals);
  const minutesByCategory = getActivityMinutesByCategory(db, recordableIntervals, period.startDate, period.endDate);
  const recordedMinutes = ACTIVITY_CATEGORIES.reduce(
    (total, category) => total + (minutesByCategory.get(category) ?? 0),
    0
  );
  const unrecordedMinutes = Math.max(recordableMinutes - recordedMinutes, 0);

  return {
    period,
    activity: {
      recordedMinutes,
      unrecordedMinutes,
      unrecordedPercentageOfWhole: calculatePercentage(unrecordedMinutes, recordableMinutes),
      categories: ACTIVITY_CATEGORIES.map<ActivityStatsCategory>((category) => {
        const minutes = minutesByCategory.get(category) ?? 0;

        return {
          category,
          minutes,
          percentage: recordedMinutes === 0 ? 0 : calculatePercentage(minutes, recordedMinutes)
        };
      })
    },
    sleep: getSleepStats(db, period.startDate, period.endDate, period.totalDays)
  };
}

function getActivityMinutesByCategory(
  db: Database.Database,
  recordableIntervals: TimeInterval[],
  startDate: string,
  endDate: string
): Map<string, number> {
  const rows = db
    .prepare(
      `SELECT date, start_minute, end_minute, category
       FROM activities
       WHERE date >= date(?, '-2 days')
         AND date < ?`
    )
    .all(startDate, endDate) as ActivityRow[];
  const minutesByCategory = new Map<string, number>();

  if (recordableIntervals.length === 0) {
    return minutesByCategory;
  }

  for (const row of rows) {
    if (row.start_minute === null || row.end_minute === null || row.category === null) {
      continue;
    }

    const activityInterval = {
      start: toDateTimeMinutes(row.date, row.start_minute),
      end: toDateTimeMinutes(row.date, row.end_minute)
    };
    const minutes = getOverlappingMinutes(activityInterval, recordableIntervals);

    if (minutes > 0) {
      minutesByCategory.set(row.category, (minutesByCategory.get(row.category) ?? 0) + minutes);
    }
  }

  return minutesByCategory;
}

function getRecordableAwakeIntervals(
  db: Database.Database,
  startDate: string,
  endDate: string,
  periodStart: number,
  periodEnd: number
): TimeInterval[] {
  const wakeRows = db
    .prepare(
      `SELECT wake_date, bed_date, bedtime_minute, wake_minute
       FROM sleep_records
       WHERE wake_date < ?
         AND bed_date >= date(?, '-2 days')`
    )
    .all(endDate, startDate) as SleepRecordRow[];
  const sleepStartRows = db
    .prepare(
      `SELECT bed_date, bedtime_minute
       FROM sleep_records
       WHERE bed_date >= date(?, '-2 days')
         AND bed_date < date(?, '+2 days')`
    )
    .all(startDate, endDate) as SleepStartRow[];
  const sleepStarts = sleepStartRows
    .map((row) => toDateTimeMinutes(row.bed_date, row.bedtime_minute))
    .sort((a, b) => a - b);
  const intervals: TimeInterval[] = [];

  for (const row of wakeRows) {
    if (row.wake_minute === null) {
      continue;
    }

    const wakeTime = toDateTimeMinutes(row.wake_date, row.wake_minute);
    const nextSleepTime = sleepStarts.find((sleepStart) => sleepStart > wakeTime);

    if (nextSleepTime === undefined) {
      continue;
    }

    const start = Math.max(wakeTime, periodStart);
    const end = Math.min(nextSleepTime, periodEnd);

    if (start < end) {
      intervals.push({ start, end });
    }
  }

  return mergeIntervals(intervals);
}

function getOverlappingMinutes(interval: TimeInterval, recordableIntervals: TimeInterval[]): number {
  return recordableIntervals.reduce((total, recordableInterval) => {
    const start = Math.max(interval.start, recordableInterval.start);
    const end = Math.min(interval.end, recordableInterval.end);
    return total + Math.max(end - start, 0);
  }, 0);
}

function mergeIntervals(intervals: TimeInterval[]): TimeInterval[] {
  const sorted = [...intervals].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: TimeInterval[] = [];

  for (const interval of sorted) {
    const previous = merged[merged.length - 1];

    if (!previous || interval.start > previous.end) {
      merged.push({ ...interval });
      continue;
    }

    previous.end = Math.max(previous.end, interval.end);
  }

  return merged;
}

function sumIntervals(intervals: TimeInterval[]): number {
  return intervals.reduce((total, interval) => total + interval.end - interval.start, 0);
}

function getSleepStats(
  db: Database.Database,
  startDate: string,
  endDate: string,
  totalDays: number
): StatsResponse["sleep"] {
  const rows = db
    .prepare(
      `SELECT wake_date, bed_date, bedtime_minute, wake_minute
       FROM sleep_records
       WHERE wake_date >= ? AND wake_date < ?
         AND wake_minute IS NOT NULL`
    )
    .all(startDate, endDate) as SleepRecordRow[];

  const completedRows = rows.filter((row): row is SleepRecordRow & { wake_minute: number } => row.wake_minute !== null);

  if (completedRows.length === 0) {
    return {
      averageSleepMinutes: null,
      recordedDays: 0,
      totalDays
    };
  }

  const totalSleepMinutes = completedRows.reduce(
    (total, row) =>
      total +
      calculateSleepMinutes({
        bedDate: row.bed_date,
        wakeDate: row.wake_date,
        bedtimeMinute: row.bedtime_minute,
        wakeMinute: row.wake_minute
      }),
    0
  );

  return {
    averageSleepMinutes: totalSleepMinutes / completedRows.length,
    recordedDays: completedRows.length,
    totalDays
  };
}

function calculatePercentage(part: number, whole: number): number {
  if (whole === 0) {
    return 0;
  }

  return Math.round((part / whole) * 10000) / 100;
}
