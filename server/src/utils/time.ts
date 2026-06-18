const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$|^24:00$/;

export function parseTimeToMinute(value: string): number {
  if (!timePattern.test(value)) {
    throw new Error("Time must be HH:mm between 00:00 and 24:00");
  }

  if (value === "24:00") {
    return 1440;
  }

  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export function formatMinuteToTime(minute: number): string {
  if (!Number.isInteger(minute) || minute < 0 || minute > 1440) {
    throw new Error("Minute must be an integer between 0 and 1440");
  }

  if (minute === 1440) {
    return "24:00";
  }

  const hours = Math.floor(minute / 60);
  const minutes = minute % 60;

  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
}

export function toDateTimeMinutes(date: string, minute: number): number {
  const parsed = Date.parse(`${date}T00:00:00.000Z`);

  if (Number.isNaN(parsed)) {
    throw new Error("date must be a valid YYYY-MM-DD value");
  }

  return Math.floor(parsed / 60000) + minute;
}
