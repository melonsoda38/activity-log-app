import { z } from "zod";
import { ACTIVITY_CATEGORIES } from "../../constants/categories.js";
import { dateSchema } from "../../http/validation.js";

export const activityTitleMaxLength = 200;
export const activityMemoMaxLength = 2000;

export const activityInputSchema = z.object({
  date: dateSchema,
  startMinute: z.number().int().min(0).max(1440).transform((minute) => minute === 1440 ? 1439 : minute).optional().nullable(),
  endMinute: z.number().int().min(1).max(2880).optional().nullable(),
  title: z.string().trim().max(activityTitleMaxLength).optional().nullable(),
  memo: z.string().max(activityMemoMaxLength).optional().nullable(),
  goOutMinute: z.number().int().min(0).max(1439).optional().nullable(),
  getHomeMinute: z.number().int().min(0).max(1439).optional().nullable(),
  category: z.enum(ACTIVITY_CATEGORIES).optional().nullable()
}).superRefine((value, ctx) => {
  const hasMarker = value.goOutMinute !== null && value.goOutMinute !== undefined || value.getHomeMinute !== null && value.getHomeMinute !== undefined;
  const hasActivityFields = value.startMinute !== null && value.startMinute !== undefined && value.endMinute !== null && value.endMinute !== undefined && value.title?.trim() && value.category;

  if (!hasMarker && !hasActivityFields) {
    ctx.addIssue({ code: "custom", message: "Activity fields are required unless go out or get home is entered", path: ["title"] });
  }

  if (hasActivityFields && value.startMinute! >= value.endMinute!) {
    ctx.addIssue({ code: "custom", message: "startMinute must be less than endMinute", path: ["endMinute"] });
  }
});

export type ActivityInput = z.infer<typeof activityInputSchema>;

export type Activity = {
  id: number;
  date: string;
  startMinute: number | null;
  endMinute: number | null;
  title: string | null;
  memo: string | null;
  goOutMinute: number | null;
  getHomeMinute: number | null;
  category: string | null;
  createdAt: string;
  updatedAt: string;
};
