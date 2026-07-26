export const ACTIVITY_CATEGORIES = ["作業", "日常", "娯楽", "休憩", "交流", "運動"] as const;

export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

export function isActivityCategory(value: unknown): value is ActivityCategory {
  return typeof value === "string" && ACTIVITY_CATEGORIES.includes(value as ActivityCategory);
}
