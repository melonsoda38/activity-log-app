import { fallbackCategories } from "./constants";
import { addDays, formatDate, listDates, parseDate, shiftDate } from "./dateUtils";
import type { Activity, ActivityCategory, SleepRecord } from "./types";

export type SleepSegment = { date: string; startMinute: number; endMinute: number; record: SleepRecord };
export type TimelineSleepSegment = SleepSegment & { showLabel: boolean };
export type CompleteActivity = Activity & { startMinute: number; endMinute: number; title: string; category: ActivityCategory };
export type ActivitySegment = { date: string; startMinute: number; endMinute: number; activity: CompleteActivity };
export type TimelineMarker = {
  key: string;
  date: string;
  minute: number;
  label: "Wake up" | "Sleep" | "go out" | "get home";
  tone: "sleep" | "activity";
  activity?: Activity;
  activityMarkerField?: "goOutMinute" | "getHomeMinute";
};
export type OverlapWarning = { key: string; date: string; activity: CompleteActivity; startMinute: number; endMinute: number };

export function groupActivitySegmentsByDate(activities: Activity[]): Map<string, ActivitySegment[]> {
  const map = new Map<string, ActivitySegment[]>();

  for (const activity of activities) {
    for (const segment of getActivitySegments(activity)) {
      const list = map.get(segment.date) ?? [];
      list.push(segment);
      map.set(segment.date, list);
    }
  }

  return map;
}

export function getActivitySegmentsForDate(activities: Activity[], date: string): ActivitySegment[] {
  return activities.flatMap((activity) => getActivitySegments(activity).filter((segment) => segment.date === date));
}

export function getActivitySegments(activity: Activity): ActivitySegment[] {
  if (!isCompleteActivity(activity)) {
    return [];
  }

  const segments: ActivitySegment[] = [];
  const firstEndMinute = Math.min(activity.endMinute, 1440);

  if (activity.startMinute < firstEndMinute) {
    segments.push({ date: activity.date, startMinute: activity.startMinute, endMinute: firstEndMinute, activity });
  }

  if (activity.endMinute > 1440) {
    const nextDate = formatDate(addDays(parseDate(activity.date), 1));
    const nextEndMinute = Math.min(activity.endMinute - 1440, 1440);

    if (nextEndMinute > 0) {
      segments.push({ date: nextDate, startMinute: 0, endMinute: nextEndMinute, activity });
    }
  }

  return segments;
}

export function isCompleteActivity(activity: Activity): activity is CompleteActivity {
  return activity.startMinute !== null && activity.endMinute !== null && activity.title !== null && activity.category !== null;
}

export function getSleepMarkersForDate(records: SleepRecord[], date: string): TimelineMarker[] {
  return records
    .flatMap((record) => {
      const markers: TimelineMarker[] = [];
      const sleepPoint = getSleepMarkerPoint(record);

      if (sleepPoint.date === date) {
        markers.push({ key: `${record.id}-sleep`, date, minute: sleepPoint.minute, label: "Sleep", tone: "sleep" });
      }

      if (record.wakeMinute !== null && record.wakeDate === date) {
        markers.push({ key: `${record.id}-wake`, date, minute: record.wakeMinute, label: "Wake up", tone: "sleep" });
      }

      return markers;
    })
    .sort((a, b) => a.minute - b.minute || a.label.localeCompare(b.label));
}

export function getActivityMarkersForDate(activities: Activity[], date: string): TimelineMarker[] {
  return activities
    .flatMap((activity) => {
      if (activity.date !== date) {
        return [];
      }

      const markers: TimelineMarker[] = [];

      if (activity.goOutMinute !== null) {
        markers.push({ key: `${activity.id}-go-out`, date, minute: activity.goOutMinute, label: "go out", tone: "activity", activity, activityMarkerField: "goOutMinute" });
      }

      if (activity.getHomeMinute !== null) {
        markers.push({ key: `${activity.id}-get-home`, date, minute: activity.getHomeMinute, label: "get home", tone: "activity", activity, activityMarkerField: "getHomeMinute" });
      }

      return markers;
    })
    .sort((a, b) => a.minute - b.minute || a.label.localeCompare(b.label));
}

export function getCategoryTotalsForDate(activities: Activity[], date: string): Array<{ category: ActivityCategory; minutes: number }> {
  const totals = new Map<ActivityCategory, number>();

  for (const activity of activities) {
    if (activity.date !== date || !isCompleteActivity(activity)) {
      continue;
    }

    for (const segment of getActivitySegments(activity)) {
      if (segment.date === date) {
        totals.set(activity.category, (totals.get(activity.category) ?? 0) + segment.endMinute - segment.startMinute);
      }
    }
  }

  return fallbackCategories
    .map((category) => ({ category, minutes: totals.get(category) ?? 0 }))
    .filter((item) => item.minutes > 0);
}

export function getMonthCalendarCells(date: string): Array<{ date: string }> {
  const base = parseDate(date);
  const monthStart = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), 1));
  const monthEnd = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 1));
  const leadingDays = (monthStart.getUTCDay() + 6) % 7;
  const calendarStart = addDays(monthStart, -leadingDays);
  const trailingDays = (7 - ((leadingDays + daysBetween(monthStart, monthEnd)) % 7)) % 7;
  const calendarEnd = addDays(monthEnd, trailingDays);

  return listDates(formatDate(calendarStart), formatDate(calendarEnd)).map((item) => ({ date: item }));
}

export function getMonthDays(monthStart: string): string[] {
  const start = parseDate(monthStart);
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  return listDates(formatDate(start), formatDate(end));
}

export function findSleepActivityOverlaps(activities: Activity[], sleepRecords: SleepRecord[]): OverlapWarning[] {
  const segments = sleepRecords.flatMap(toSleepSegments);
  const warnings: OverlapWarning[] = [];

  for (const activity of activities) {
    if (!isCompleteActivity(activity)) {
      continue;
    }

    for (const segment of segments) {
      if (activity.date !== segment.date) {
        continue;
      }

      const startMinute = Math.max(activity.startMinute, segment.startMinute);
      const endMinute = Math.min(activity.endMinute, segment.endMinute);

      if (startMinute < endMinute) {
        warnings.push({
          key: `${activity.id}-${segment.record.id}-${startMinute}-${endMinute}`,
          date: activity.date,
          activity,
          startMinute,
          endMinute
        });
      }
    }
  }

  return warnings;
}

export function getTimelineSleepSegmentsForDate(records: SleepRecord[], date: string): TimelineSleepSegment[] {
  return records.flatMap((record) => {
    const segments = toSleepSegments(record);
    const labelSegment = getSleepingLabelSegment(segments);

    return segments
      .filter((segment) => segment.date === date)
      .map((segment) => ({
        ...segment,
        showLabel: labelSegment === segment
      }));
  });
}

function getSleepMarkerPoint(record: SleepRecord): { date: string; minute: number } {
  const dayOffset = Math.floor(record.bedtimeMinute / 1440);
  return {
    date: formatDate(addDays(parseDate(record.bedDate), dayOffset)),
    minute: record.bedtimeMinute % 1440
  };
}

function getSleepingLabelSegment(segments: SleepSegment[]): SleepSegment | null {
  const firstSegment = segments[0];

  if (!firstSegment) {
    return null;
  }

  if (canShowSleepingLabel(firstSegment)) {
    return firstSegment;
  }

  return segments.find((segment) => segment.startMinute === 0 && canShowSleepingLabel(segment)) ?? firstSegment;
}

function canShowSleepingLabel(segment: SleepSegment): boolean {
  return segment.endMinute - segment.startMinute >= 30 && segment.startMinute + 45 <= 1440;
}

function toSleepSegments(record: SleepRecord): SleepSegment[] {
  if (record.wakeMinute === null) {
    return [];
  }

  const actualBedDate = formatDate(addDays(parseDate(record.bedDate), Math.floor(record.bedtimeMinute / 1440)));
  const actualBedtimeMinute = record.bedtimeMinute % 1440;
  const segments: SleepSegment[] = [];
  let cursor = actualBedDate;

  while (cursor <= record.wakeDate) {
    const startMinute = cursor === actualBedDate ? actualBedtimeMinute : 0;
    const endMinute = cursor === record.wakeDate ? record.wakeMinute : 1440;

    if (startMinute < endMinute) {
      segments.push({ date: cursor, startMinute, endMinute, record });
    }

    cursor = shiftDate(cursor, 1, "day");
  }

  return segments;
}

function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
}
