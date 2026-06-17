import { z } from "zod";
import { ACTIVITY_CATEGORIES } from "../../constants/categories.js";
import { dateSchema } from "../../http/validation.js";
import type { Period, PeriodType } from "../../utils/period.js";

export const statsQuerySchema = z.object({
  type: z.enum(["week", "month", "year"]),
  date: dateSchema
});

export type StatsQuery = {
  type: PeriodType;
  date: string;
};

export type ActivityStatsCategory = {
  category: (typeof ACTIVITY_CATEGORIES)[number];
  minutes: number;
  percentage: number;
};

export type StatsResponse = {
  period: Period;
  activity: {
    recordedMinutes: number;
    unrecordedMinutes: number;
    unrecordedPercentageOfWhole: number;
    categories: ActivityStatsCategory[];
  };
  sleep: {
    averageSleepMinutes: number | null;
    recordedDays: number;
    totalDays: number;
  };
};
