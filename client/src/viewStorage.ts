import { todayString } from "./dateUtils";
import type { PeriodType, RecordViewMode } from "./types";

const recordViewStorageKey = "activity-log.record-view";
const statsViewStorageKey = "activity-log.stats-view";

export type StoredRecordView = {
  date: string;
  mode: RecordViewMode;
  compactTimeline: boolean;
};

export type StoredStatsView = {
  date: string;
  type: PeriodType;
};

export function getStoredRecordView(): StoredRecordView {
  if (typeof window === "undefined") {
    return getDefaultRecordView();
  }

  try {
    const rawValue = window.localStorage.getItem(recordViewStorageKey);
    if (!rawValue) {
      return getDefaultRecordView();
    }

    const value = JSON.parse(rawValue) as Partial<StoredRecordView>;
    if (isRecordViewMode(value.mode) && isDateString(value.date)) {
      return { date: value.date, mode: value.mode, compactTimeline: value.compactTimeline === true };
    }
  } catch {
    // Ignore stale or malformed localStorage values.
  }

  return getDefaultRecordView();
}

export function storeRecordView(view: StoredRecordView) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(recordViewStorageKey, JSON.stringify(view));
  } catch {
    // Persisting UI state is optional; rendering should continue if storage is unavailable.
  }
}

export function getStoredStatsView(): StoredStatsView {
  if (typeof window === "undefined") {
    return getDefaultStatsView();
  }

  try {
    const rawValue = window.localStorage.getItem(statsViewStorageKey);
    if (!rawValue) {
      return getDefaultStatsView();
    }

    const value = JSON.parse(rawValue) as Partial<StoredStatsView>;
    if (isPeriodType(value.type) && isDateString(value.date)) {
      return { date: value.date, type: value.type };
    }
  } catch {
    // Ignore stale or malformed localStorage values.
  }

  return getDefaultStatsView();
}

export function storeStatsView(view: StoredStatsView) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(statsViewStorageKey, JSON.stringify(view));
  } catch {
    // Persisting UI state is optional; rendering should continue if storage is unavailable.
  }
}

function getDefaultRecordView(): StoredRecordView {
  return { date: todayString(), mode: "day", compactTimeline: false };
}

function getDefaultStatsView(): StoredStatsView {
  return { date: todayString(), type: "week" };
}

function isRecordViewMode(value: unknown): value is RecordViewMode {
  return value === "day" || value === "week" || value === "month" || value === "year";
}

function isPeriodType(value: unknown): value is PeriodType {
  return value === "week" || value === "month" || value === "year";
}

function isDateString(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}
