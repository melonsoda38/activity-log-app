import { maxSleepClockHour } from "./constants";

export function normalizeClockInputText(value: string): string {
  return value.replace(/^(\d):([0-5]\d)$/, "0$1:$2");
}

export function parseClockInput(value: string): number {
  return parseBoundedClockInput(value, 24);
}

export function parseSleepClockInput(value: string): number {
  return parseBoundedClockInput(value, maxSleepClockHour);
}

export function parseOptionalClockInput(value: string): number | null {
  return value.trim() === "" ? null : parseClockInput(value);
}

export function parseActivityStartClockInput(value: string): number {
  const minute = parseClockInput(value);
  return minute === 1440 ? 1439 : minute;
}

function parseBoundedClockInput(value: string, maxHour: number): number {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(value);

  if (!match) {
    throw new Error("Use HH:mm format for time.");
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours > maxHour || (hours === maxHour && minutes > 0)) {
    throw new Error("Use HH:mm format for time.");
  }

  return hours * 60 + minutes;
}
