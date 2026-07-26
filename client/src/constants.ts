import type { ActivityCategory, PeriodType, RecordViewMode } from "./types";

export const fallbackCategories: ActivityCategory[] = ["作業", "日常", "娯楽", "休憩", "交流", "運動"];

export const categoryColors: Record<ActivityCategory, string> = {
  作業: "#a855f7",
  日常: "#2563eb",
  娯楽: "#06b6d4",
  休憩: "#22c55e",
  交流: "#facc15",
  運動: "#f97316"
};

export const recordModes: Array<{ value: RecordViewMode; label: string }> = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" }
];

export const periodModes: Array<{ value: PeriodType; label: string }> = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" }
];

export const sleepSameDayCutoffMinute = 12 * 60;
export const maxSleepClockHour = 48;
