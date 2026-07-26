export type ActivityCategory = "作業" | "日常" | "娯楽" | "休憩" | "交流" | "運動";
export type PeriodType = "week" | "month" | "year";
export type RecordViewMode = "day" | "week" | "month" | "year";

export type Activity = {
  id: number;
  date: string;
  startMinute: number | null;
  endMinute: number | null;
  title: string | null;
  memo: string | null;
  goOutMinute: number | null;
  getHomeMinute: number | null;
  category: ActivityCategory | null;
  createdAt: string;
  updatedAt: string;
};

export type ActivityInput = {
  date: string;
  startMinute: number | null;
  endMinute: number | null;
  title: string | null;
  memo?: string | null;
  goOutMinute?: number | null;
  getHomeMinute?: number | null;
  category?: ActivityCategory | null;
};

export type ActivitySuggestion = {
  id: number;
  title: string;
  lastCategory: ActivityCategory | null;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
};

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

export type SleepRecordInput = {
  wakeDate: string;
  bedDate: string;
  bedtimeMinute: number;
  wakeMinute: number | null;
};

export type StatsResponse = {
  period: {
    type: PeriodType;
    startDate: string;
    endDate: string;
    totalDays: number;
  };
  activity: {
    recordedMinutes: number;
    unrecordedMinutes: number;
    unrecordedPercentageOfWhole: number;
    categories: Array<{
      category: ActivityCategory;
      minutes: number;
      percentage: number;
    }>;
  };
  sleep: {
    averageSleepMinutes: number | null;
    recordedDays: number;
    totalDays: number;
  };
};
