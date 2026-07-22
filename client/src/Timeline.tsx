import { type CSSProperties, type MouseEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { categoryColors } from "./constants";
import { formatWeekHeaderDate, listDates } from "./dateUtils";
import { formatClock } from "./format";
import {
  getActivityMarkersForDate,
  getActivitySegmentsForDate,
  getSleepMarkersForDate,
  getTimelineSleepSegmentsForDate,
  groupActivitySegmentsByDate,
  type ActivitySegment,
  type TimelineMarker,
  type TimelineSleepSegment
} from "./RecordCalculations";
import type { Activity, SleepRecord } from "./types";

export function DayTimeline({
  activities,
  sleepRecords,
  date,
  onBlankTimeClick,
  onActivityClick,
  onActivityMarkerDelete
}: {
  activities: Activity[];
  sleepRecords: SleepRecord[];
  date: string;
  onBlankTimeClick: (date: string, startMinute: number, endMinute: number) => void;
  onActivityClick: (activity: Activity) => void;
  onActivityMarkerDelete: (marker: TimelineMarker) => Promise<void>;
}) {
  return (
    <section className="panel activity-panel record-mode-panel">
      <div className="panel-heading">
        <h2>{date}</h2>
      </div>
      <TimelineFrame>
        <TimelineTrack
          date={date}
          markers={[...getSleepMarkersForDate(sleepRecords, date), ...getActivityMarkersForDate(activities, date)]}
          sleepSegments={getTimelineSleepSegmentsForDate(sleepRecords, date)}
          onBlankTimeClick={onBlankTimeClick}
          onActivityMarkerDelete={onActivityMarkerDelete}
        >
          {getActivitySegmentsForDate(activities, date).map((segment) => (
            <ActivityBlock key={`${segment.activity.id}-${segment.date}`} segment={segment} onClick={() => onActivityClick(segment.activity)} />
          ))}
        </TimelineTrack>
      </TimelineFrame>
    </section>
  );
}

export function WeekTimeline({
  activities,
  sleepRecords,
  range,
  onBlankTimeClick,
  onActivityClick,
  onActivityMarkerDelete
}: {
  activities: Activity[];
  sleepRecords: SleepRecord[];
  range: { from: string; to: string };
  onBlankTimeClick: (date: string, startMinute: number, endMinute: number) => void;
  onActivityClick: (activity: Activity) => void;
  onActivityMarkerDelete: (marker: TimelineMarker) => Promise<void>;
}) {
  const dates = listDates(range.from, range.to);
  const segmentsByDate = groupActivitySegmentsByDate(activities);

  return (
    <section className="panel activity-panel record-mode-panel">
      <div className="panel-heading">
        <h2>Week View</h2>
      </div>
      <div className="week-board">
        <div className="week-time-axis" aria-hidden="true">
          {Array.from({ length: 25 }, (_, hour) => (
            <span key={hour} style={{ top: getWeekTimeLabelTop(hour) }}>
              {hour}:00
            </span>
          ))}
        </div>
        {dates.map((item) => {
          const daySegments = segmentsByDate.get(item) ?? [];
          const sleepSegments = getTimelineSleepSegmentsForDate(sleepRecords, item);
          const markers = [...getSleepMarkersForDate(sleepRecords, item), ...getActivityMarkersForDate(activities, item)];
          return (
            <div className="week-day" key={item}>
              <div className="week-day-header">
                <strong>{formatWeekHeaderDate(item)}</strong>
              </div>
              <TimelineTrack compact date={item} markers={markers} sleepSegments={sleepSegments} onBlankTimeClick={onBlankTimeClick} onActivityMarkerDelete={onActivityMarkerDelete}>
                {daySegments.map((segment) => (
                  <ActivityBlock compact key={`${segment.activity.id}-${segment.date}`} segment={segment} onClick={() => onActivityClick(segment.activity)} />
                ))}
              </TimelineTrack>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function TimelineTrack({
  children,
  compact = false,
  date,
  markers,
  sleepSegments,
  onBlankTimeClick,
  onActivityMarkerDelete
}: {
  children: ReactNode;
  compact?: boolean;
  date: string;
  markers: TimelineMarker[];
  sleepSegments: TimelineSleepSegment[];
  onBlankTimeClick: (date: string, startMinute: number, endMinute: number) => void;
  onActivityMarkerDelete: (marker: TimelineMarker) => Promise<void>;
}) {
  const [selectedMarkerKey, setSelectedMarkerKey] = useState<string | null>(null);

  useEffect(() => {
    if (selectedMarkerKey === null) {
      return;
    }

    function dismissMarkerAction(event: globalThis.MouseEvent) {
      if (event.target instanceof Element && event.target.closest(".timeline-marker")) {
        return;
      }

      setSelectedMarkerKey(null);
    }

    function dismissMarkerActionWithEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        setSelectedMarkerKey(null);
      }
    }

    document.addEventListener("click", dismissMarkerAction);
    document.addEventListener("keydown", dismissMarkerActionWithEscape);
    return () => {
      document.removeEventListener("click", dismissMarkerAction);
      document.removeEventListener("keydown", dismissMarkerActionWithEscape);
    };
  }, [selectedMarkerKey]);

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) {
      return;
    }

    if (selectedMarkerKey !== null) {
      setSelectedMarkerKey(null);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const y = Math.min(Math.max(event.clientY - rect.top, 0), rect.height);
    const clickedMinute = Math.floor((y / rect.height) * 1440);
    const startMinute = snapMinute(clickedMinute);
    const endMinute = Math.min(startMinute + 30, 1440);

    onBlankTimeClick(date, startMinute, endMinute);
  }

  const sleepMarkerMinutes = new Set(markers.filter((marker) => marker.tone === "sleep").map((marker) => marker.minute));

  return (
    <div className={compact ? "week-day-track" : "timeline-track"} onClick={handleClick} role="presentation">
      {sleepSegments.map((segment) => (
        <TimelineSleepFill compact={compact} key={`${segment.record.id}-${segment.date}-${segment.startMinute}`} segment={segment} />
      ))}
      {markers.map((marker) => (
        <TimelineMarkerLine
          compact={compact}
          key={marker.key}
          marker={marker}
          onDelete={async () => {
            setSelectedMarkerKey(null);
            await onActivityMarkerDelete(marker);
          }}
          onSelect={() => setSelectedMarkerKey(marker.key)}
          overlapped={marker.tone === "activity" && sleepMarkerMinutes.has(marker.minute)}
          selected={selectedMarkerKey === marker.key}
        />
      ))}
      {children}
    </div>
  );
}

function TimelineFrame({ children }: { children: ReactNode }) {
  return (
    <div className="timeline-shell">
      <div className="timeline-hours" aria-hidden="true">
        {Array.from({ length: 25 }, (_, hour) => (
          <span key={hour}>{hour}:00</span>
        ))}
      </div>
      {children}
    </div>
  );
}

function TimelineSleepFill({ compact, segment }: { compact: boolean; segment: TimelineSleepSegment }) {
  const style = {
    top: `${(segment.startMinute / 1440) * 100}%`,
    height: `${((segment.endMinute - segment.startMinute) / 1440) * 100}%`
  };
  const className = `timeline-sleep-fill${compact ? " compact" : ""}`;

  return (
    <div aria-hidden="true" className={className} style={style}>
      {segment.showLabel && <span>Sleeping</span>}
    </div>
  );
}

function TimelineMarkerLine({
  compact,
  marker,
  onDelete,
  onSelect,
  overlapped,
  selected
}: {
  compact: boolean;
  marker: TimelineMarker;
  onDelete: () => Promise<void>;
  onSelect: () => void;
  overlapped: boolean;
  selected: boolean;
}) {
  const style = { top: `${(marker.minute / 1440) * 100}%` };
  const className = `timeline-marker ${marker.tone}${overlapped ? " overlapped" : ""}${compact ? " compact" : ""}`;
  const canDelete = marker.tone === "activity" && marker.activityMarkerField !== undefined;

  return (
    <div className={className} style={style}>
      {canDelete ? (
        <button
          aria-expanded={selected}
          aria-label={`${marker.label} marker`}
          className="timeline-marker-label"
          onClick={(event) => {
            event.stopPropagation();
            onSelect();
          }}
          type="button"
        >
          {marker.label}
        </button>
      ) : (
        <span>{marker.label}</span>
      )}
      {canDelete && selected && (
        <button
          aria-label={`Delete ${marker.label} marker`}
          className="timeline-marker-delete"
          onClick={(event) => {
            event.stopPropagation();
            void onDelete();
          }}
          type="button"
        >
          ×
        </button>
      )}
    </div>
  );
}

function ActivityBlock({ segment, compact = false, onClick }: { segment: ActivitySegment; compact?: boolean; onClick: () => void }) {
  const duration = segment.endMinute - segment.startMinute;
  const activity = segment.activity;
  const isShortActivity = duration < 30;
  const heightPercent = (duration / 1440) * 100;
  const style = {
    top: `${(segment.startMinute / 1440) * 100}%`,
    height: `${isShortActivity ? heightPercent : Math.max(heightPercent, compact ? 2.4 : 3)}%`,
    borderColor: categoryColors[activity.category],
    zIndex: Math.max(1, 1440 - duration)
  };

  return (
    <button
      aria-label={`${activity.title} ${formatClock(activity.startMinute)}-${formatClock(activity.endMinute)} ${activity.category}`}
      className={`timeline-activity${compact ? " compact" : ""}${isShortActivity ? " short" : ""}`}
      onClick={onClick}
      style={style}
      type="button"
    >
      <ActivityBlockTitle title={activity.title} />
    </button>
  );
}

function ActivityBlockTitle({ title }: { title: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [maxLines, setMaxLines] = useState(1);

  useEffect(() => {
    const element = ref.current;
    const parent = element?.parentElement;

    if (!element || !parent) {
      return;
    }

    const measuredElement = element;
    const measuredParent = parent;

    function updateMaxLines() {
      const parentStyle = window.getComputedStyle(measuredParent);
      const textStyle = window.getComputedStyle(measuredElement);
      const verticalPadding = parseFloat(parentStyle.paddingTop) + parseFloat(parentStyle.paddingBottom);
      const lineHeight = parseFloat(textStyle.lineHeight);

      if (!Number.isFinite(lineHeight) || lineHeight <= 0) {
        return;
      }

      const availableHeight = Math.max(measuredParent.clientHeight - verticalPadding, 0);
      const nextMaxLines = Math.max(1, Math.floor(availableHeight / lineHeight));
      setMaxLines((current) => (current === nextMaxLines ? current : nextMaxLines));
    }

    updateMaxLines();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateMaxLines);
      observer.observe(measuredParent);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", updateMaxLines);
    return () => window.removeEventListener("resize", updateMaxLines);
  }, []);

  const multiline = maxLines >= 2;
  const style: CSSProperties | undefined = multiline ? { WebkitLineClamp: maxLines } : undefined;

  return (
    <span className={`activity-block-title${multiline ? " multiline" : ""}`} ref={ref} style={style}>
      {title}
    </span>
  );
}

function snapMinute(minute: number): number {
  return Math.min(Math.floor(minute / 15) * 15, 1410);
}

function getWeekTimeLabelTop(hour: number): string {
  return hour === 0 ? "42px" : `calc(42px + ((100% - 56px) / 24) * ${hour})`;
}
