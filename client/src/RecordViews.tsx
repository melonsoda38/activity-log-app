import { formatClock } from "./format";
import { MonthCalendar, YearCalendar } from "./CalendarViews";
import { type OverlapWarning, type TimelineMarker } from "./RecordCalculations";
import { DayTimeline, WeekTimeline } from "./Timeline";
import type { Activity, RecordViewMode, SleepRecord } from "./types";

export function RecordModeView({
  activities,
  sleepRecords,
  date,
  mode,
  range,
  onBlankTimeClick,
  onActivityClick,
  onActivityMarkerDelete,
  onDateClick,
  onMonthClick
}: {
  activities: Activity[];
  sleepRecords: SleepRecord[];
  date: string;
  mode: RecordViewMode;
  range: { from: string; to: string; label: string };
  onBlankTimeClick: (date: string, startMinute: number, endMinute: number) => void;
  onActivityClick: (activity: Activity) => void;
  onActivityMarkerDelete: (marker: TimelineMarker) => Promise<void>;
  onDateClick: (date: string) => void;
  onMonthClick: (date: string) => void;
}) {
  if (mode === "week") {
    return <WeekTimeline activities={activities} sleepRecords={sleepRecords} range={range} onBlankTimeClick={onBlankTimeClick} onActivityClick={onActivityClick} onActivityMarkerDelete={onActivityMarkerDelete} />;
  }

  if (mode === "month") {
    return <MonthCalendar activities={activities} date={date} onDateClick={onDateClick} />;
  }

  if (mode === "year") {
    return <YearCalendar activities={activities} date={date} onDateClick={onDateClick} onMonthClick={onMonthClick} />;
  }

  return <DayTimeline activities={activities} sleepRecords={sleepRecords} date={date} onBlankTimeClick={onBlankTimeClick} onActivityClick={onActivityClick} onActivityMarkerDelete={onActivityMarkerDelete} />;
}

export function SleepOverlapWarnings({ warnings }: { warnings: OverlapWarning[] }) {
  if (warnings.length === 0) {
    return null;
  }

  return (
    <section className="warning-panel" aria-live="polite">
      <h2>Sleep and activity overlap</h2>
      <ul>
        {warnings.map((warning) => (
          <li key={warning.key}>
            {warning.date} {formatClock(warning.startMinute)}-{formatClock(warning.endMinute)} {warning.activity.title}
          </li>
        ))}
      </ul>
    </section>
  );
}
