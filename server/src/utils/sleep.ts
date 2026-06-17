export function calculateSleepMinutes(params: {
  bedDate: string;
  wakeDate: string;
  bedtimeMinute: number;
  wakeMinute: number;
}): number {
  const { bedDate, wakeDate, bedtimeMinute, wakeMinute } = params;

  assertMinute(bedtimeMinute, "bedtimeMinute", 2880);
  assertMinute(wakeMinute, "wakeMinute", 1440);

  const bedDateTime = toDateTimeMinutes(bedDate, bedtimeMinute);
  const wakeDateTime = toDateTimeMinutes(wakeDate, wakeMinute);
  const sleepMinutes = wakeDateTime - bedDateTime;

  if (sleepMinutes <= 0) {
    throw new Error("wake date/time must be after bedtime");
  }

  return sleepMinutes;
}

function assertMinute(value: number, fieldName: string, max: number) {
  if (!Number.isInteger(value) || value < 0 || value > max) {
    throw new Error(`${fieldName} must be an integer between 0 and ${max}`);
  }
}

function toDateTimeMinutes(date: string, minute: number): number {
  const parsed = Date.parse(`${date}T00:00:00.000Z`);

  if (Number.isNaN(parsed)) {
    throw new Error("date must be a valid YYYY-MM-DD value");
  }

  return Math.floor(parsed / 60000) + minute;
}
