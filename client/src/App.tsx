import { useCallback, useEffect, useMemo, useState } from "react";
import {
  deleteActivity,
  getActivities,
  getActivitySuggestions,
  getCategories,
  getSleepRecord,
  getSleepRecords,
  updateActivity
} from "./api";
import { fallbackCategories, recordModes } from "./constants";
import { addDays, formatDate, getDateRange, listDates, parseDate, shiftDate, todayString } from "./dateUtils";
import { StatusPanel, Toolbar } from "./Common";
import { ActivityModal, type ActivityModalState } from "./ActivityModal";
import { SleepTimeModal, findPreviousSleep, type SleepTimeModalState } from "./SleepTimeModal";
import { findSleepActivityOverlaps, isCompleteActivity, type TimelineMarker } from "./RecordCalculations";
import { RecordModeView, SleepOverlapWarnings } from "./RecordViews";
import { StatsPage } from "./StatsPage";
import { getStoredRecordView, storeRecordView } from "./viewStorage";
import type {
  Activity,
  ActivityCategory,
  ActivitySuggestion,
  RecordViewMode,
  SleepRecord
} from "./types";

type Page = "record" | "stats";
type RecordData = { activities: Activity[]; sleepRecords: SleepRecord[] };

type AsyncState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

export function App() {
  const [page, setPage] = useState<Page>("record");

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Main navigation">
        <div className="brand">Activity Log</div>
        <nav className="nav-tabs">
          <button className={page === "record" ? "active" : ""} onClick={() => setPage("record")} type="button">
            Records
          </button>
          <button className={page === "stats" ? "active" : ""} onClick={() => setPage("stats")} type="button">
            Stats
          </button>
        </nav>
      </aside>
      <main className="main-panel">{page === "record" ? <RecordPage /> : <StatsPage />}</main>
    </div>
  );
}

function RecordPage() {
  const initialView = useMemo(() => getStoredRecordView(), []);
  const [date, setDate] = useState(initialView.date);
  const [mode, setMode] = useState<RecordViewMode>(initialView.mode);
  const [compactTimeline, setCompactTimeline] = useState(initialView.compactTimeline);
  const [activityModal, setActivityModal] = useState<ActivityModalState>(null);
  const [sleepTimeModal, setSleepTimeModal] = useState<SleepTimeModalState>(null);
  const [categories, setCategories] = useState<ActivityCategory[]>(fallbackCategories);
  const [suggestions, setSuggestions] = useState<ActivitySuggestion[]>([]);
  const range = useMemo(() => getDateRange(mode, date), [date, mode]);
  const [state, setState] = useState<AsyncState<RecordData>>({ data: null, loading: true, error: null });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: null }));

    try {
      const [activities, sleepRecords, categoryResult, suggestionResult] = await Promise.all([
        getActivities(range),
        getSleepRecords(range),
        getCategories(),
        getActivitySuggestions()
      ]);
      setCategories(normalizeActivityCategories(categoryResult));
      setSuggestions(suggestionResult);
      setState({ data: { activities, sleepRecords }, loading: false, error: null });
    } catch (error) {
      setState({ data: null, loading: false, error: error instanceof Error ? error.message : "Failed to load" });
    }
  }, [date, range]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    storeRecordView({ date, mode, compactTimeline });
  }, [date, mode, compactTimeline]);

  const activities = state.data?.activities ?? [];
  const sleepRecords = state.data?.sleepRecords ?? [];
  const overlapWarnings = useMemo(() => findSleepActivityOverlaps(activities, sleepRecords), [activities, sleepRecords]);
  const createInitialDate = mode === "day" ? date : range.from;
  const showSleepTimeButtons = mode === "day" || mode === "week";
  const showCompactTimelineToggle = mode === "day" || mode === "week";

  useEffect(() => {
    function handleRecordShortcut(event: globalThis.KeyboardEvent) {
      if (event.key.toLowerCase() !== "i" || !showSleepTimeButtons || activityModal || sleepTimeModal || isEditableShortcutTarget(event.target)) {
        return;
      }

      event.preventDefault();

      if (event.shiftKey) {
        void openSleepTimeModal();
        return;
      }

      setActivityModal({ mode: "create", initialDate: createInitialDate });
    }

    window.addEventListener("keydown", handleRecordShortcut);

    return () => window.removeEventListener("keydown", handleRecordShortcut);
  }, [activityModal, createInitialDate, showSleepTimeButtons, sleepTimeModal]);

  async function openSleepTimeModal() {
    const dateOptions = mode === "week" ? listDates(range.from, range.to) : null;
    const today = todayString();
    const inputDate = mode === "day" ? date : dateOptions?.includes(today) ? today : range.from;
    await loadSleepTimeModal(inputDate, dateOptions);
  }

  async function deleteActivityMarker(marker: TimelineMarker) {
    if (!marker.activity || !marker.activityMarkerField) {
      return;
    }

    const activity = marker.activity;
    const nextGoOutMinute = marker.activityMarkerField === "goOutMinute" ? null : activity.goOutMinute;
    const nextGetHomeMinute = marker.activityMarkerField === "getHomeMinute" ? null : activity.getHomeMinute;

    if (!isCompleteActivity(activity) && nextGoOutMinute === null && nextGetHomeMinute === null) {
      await deleteActivity(activity.id);
      await load();
      return;
    }

    await updateActivity(activity.id, {
      date: activity.date,
      startMinute: activity.startMinute,
      endMinute: activity.endMinute,
      title: activity.title,
      memo: activity.memo,
      goOutMinute: nextGoOutMinute,
      getHomeMinute: nextGetHomeMinute,
      category: activity.category
    });
    await load();
  }

  async function loadSleepTimeModal(inputDate: string, dateOptions: string[] | null) {
    const nextDate = formatDate(addDays(parseDate(inputDate), 1));
    const futureDate = formatDate(addDays(parseDate(inputDate), 2));
    const historyFrom = formatDate(addDays(parseDate(inputDate), -30));
    const currentRangeSleep = sleepRecords.find((record) => record.wakeDate === inputDate) ?? null;
    const nextRangeSleep = sleepRecords.find((record) => record.wakeDate === nextDate) ?? null;
    const futureRangeSleep = sleepRecords.find((record) => record.wakeDate === futureDate) ?? null;

    try {
      const [currentSleep, nextSleep, futureSleep, history] = await Promise.all([
        currentRangeSleep ? Promise.resolve(currentRangeSleep) : getSleepRecord(inputDate),
        nextRangeSleep ? Promise.resolve(nextRangeSleep) : getSleepRecord(nextDate),
        futureRangeSleep ? Promise.resolve(futureRangeSleep) : getSleepRecord(futureDate),
        getSleepRecords({ from: historyFrom, to: futureDate })
      ]);
      setSleepTimeModal({ date: inputDate, dateOptions, currentSleep, nextSleep, futureSleep, previousSleep: findPreviousSleep(history, inputDate) });
    } catch {
      setSleepTimeModal({
        date: inputDate,
        dateOptions,
        currentSleep: currentRangeSleep,
        nextSleep: nextRangeSleep,
        futureSleep: futureRangeSleep,
        previousSleep: null
      });
    }
  }

  return (
    <section className={compactTimeline ? "screen record-density-compact" : "screen"}>
      <header className="screen-header">
        <div>
          <p className="eyebrow">Record</p>
          <h1>Records</h1>
          <p className="range-label">{range.label}</p>
        </div>
        <Toolbar
          mode={mode}
          modes={recordModes}
          onModeChange={setMode}
          onPrevious={() => setDate((current) => shiftDate(current, -1, mode))}
          onToday={() => setDate(todayString())}
          onNext={() => setDate((current) => shiftDate(current, 1, mode))}
          afterDateActions={
            showCompactTimelineToggle ? (
              <button
                className={compactTimeline ? "density-toggle active" : "density-toggle"}
                onClick={() => setCompactTimeline((current) => !current)}
                type="button"
              >
                Compact mode {compactTimeline ? "On" : "Off"}
              </button>
            ) : null
          }
        />
      </header>

      <div className="command-row">
        <button onClick={() => setActivityModal({ mode: "create", initialDate: createInitialDate })} type="button">
          Add Activity
        </button>
        {showSleepTimeButtons && (
          <button onClick={() => void openSleepTimeModal()} type="button">
            Wake & Sleep
          </button>
        )}
      </div>

      <StatusPanel error={state.error} loading={state.loading} onRetry={load} />
      <SleepOverlapWarnings warnings={overlapWarnings} />

      <div className="record-grid">
        <RecordModeView
          activities={activities}
          sleepRecords={sleepRecords}
          date={date}
          mode={mode}
          range={range}
          onBlankTimeClick={(initialDate, initialStartMinute, initialEndMinute) =>
            setActivityModal({ mode: "create", initialDate, initialStartMinute, initialEndMinute })
          }
          onActivityClick={(activity) => setActivityModal({ mode: "edit", activity })}
          onActivityMarkerDelete={deleteActivityMarker}
          onDateClick={(nextDate) => {
            setDate(nextDate);
            setMode("day");
          }}
          onMonthClick={(nextDate) => {
            setDate(nextDate);
            setMode("month");
          }}
        />
      </div>

      {activityModal && (
        <ActivityModal
          activities={activities}
          categories={categories}
          modal={activityModal}
          suggestions={suggestions}
          onClose={() => setActivityModal(null)}
          onSaved={async () => {
            setActivityModal(null);
            await load();
          }}
        />
      )}

      {sleepTimeModal && (
        <SleepTimeModal
          modal={sleepTimeModal}
          onClose={() => setSleepTimeModal(null)}
          onDateChange={(nextDate, dateOptions) => loadSleepTimeModal(nextDate, dateOptions)}
          onSaved={async () => {
            setSleepTimeModal(null);
            await load();
          }}
        />
      )}
    </section>
  );
}

function normalizeActivityCategories(categories: ActivityCategory[]) {
  const available = new Set(categories);
  const normalized = fallbackCategories.filter((category) => available.has(category));

  return normalized.length > 0 ? normalized : fallbackCategories;
}

function isEditableShortcutTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return target.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName);
}

