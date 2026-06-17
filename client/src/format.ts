export function formatMinutes(minutes: number): string {
  const sign = minutes < 0 ? "-" : "";
  const absolute = Math.abs(Math.round(minutes));
  const hours = Math.floor(absolute / 60);
  const restMinutes = absolute % 60;

  if (hours === 0) {
    return `${sign}${restMinutes}m`;
  }

  return `${sign}${hours}h ${restMinutes.toString().padStart(2, "0")}m`;
}

export function formatClock(minute: number): string {
  if (minute === 1440) {
    return "24:00";
  }

  const hours = Math.floor(minute / 60);
  const minutes = minute % 60;
  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
}

export function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}
