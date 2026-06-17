import { z } from "zod";
import { ACTIVITY_CATEGORIES } from "../../constants/categories.js";

export const activitySuggestionInputSchema = z.object({
  title: z.string().trim().min(1),
  lastCategory: z.enum(ACTIVITY_CATEGORIES)
});

export type ActivitySuggestionInput = z.infer<typeof activitySuggestionInputSchema>;

export type ActivitySuggestion = {
  id: number;
  title: string;
  lastCategory: string | null;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
};
