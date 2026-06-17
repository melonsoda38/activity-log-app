import { z } from "zod";
import { dateSchema } from "../../http/validation.js";
import { calculateSleepMinutes } from "../../utils/sleep.js";

export const sleepRecordInputSchema = z
  .object({
    wakeDate: dateSchema,
    bedDate: dateSchema,
    bedtimeMinute: z.number().int().min(0).max(2880),
    wakeMinute: z.number().int().min(0).max(1440).nullable()
  })
  .superRefine((value, context) => {
    if (value.wakeMinute === null) {
      return;
    }

    try {
      calculateSleepMinutes({ ...value, wakeMinute: value.wakeMinute });
    } catch (error) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Invalid sleep duration",
        path: ["wakeMinute"]
      });
    }
  });

export type SleepRecordInput = z.infer<typeof sleepRecordInputSchema>;

export type SleepRecord = {
  id: number;
  wakeDate: string;
  bedDate: string;
  bedtimeMinute: number;
  wakeMinute: number | null;
  sleepMinutes: number | null;
  createdAt: string;
  updatedAt: string;
};
