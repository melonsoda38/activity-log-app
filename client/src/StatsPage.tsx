import { useCallback, useEffect, useMemo, useState } from "react";
import { getStats } from "./api";
import { categoryColors, periodModes } from "./constants";
import { shiftDate, todayString } from "./dateUtils";
import { formatMinutes, formatPercent } from "./format";
import { StatusPanel, Toolbar } from "./Common";
import { getStoredStatsView, storeStatsView } from "./viewStorage";
import type { PeriodType, StatsResponse } from "./types";

type AsyncState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

export function StatsPage() {
  const initialView = useMemo(() => getStoredStatsView(), []);
  const [date, setDate] = useState(initialView.date);
  const [type, setType] = useState<PeriodType>(initialView.type);
  const [state, setState] = useState<AsyncState<StatsResponse>>({ data: null, loading: true, error: null });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: null }));

    try {
      const stats = await getStats({ type, date });
      setState({ data: stats, loading: false, error: null });
    } catch (error) {
      setState({ data: null, loading: false, error: error instanceof Error ? error.message : "Failed to load" });
    }
  }, [date, type]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    storeStatsView({ date, type });
  }, [date, type]);

  const stats = state.data;
  const recordedPercentage = stats ? 100 - stats.activity.unrecordedPercentageOfWhole : 0;
  const donutStyle = useMemo(() => {
    if (!stats || stats.activity.recordedMinutes === 0) {
      return undefined;
    }

    let cursor = 0;
    const stops = stats.activity.categories.map((category) => {
      const start = cursor;
      cursor += category.percentage;
      return `${categoryColors[category.category]} ${start}% ${cursor}%`;
    });

    return { background: `conic-gradient(${stops.join(", ")})` };
  }, [stats]);

  return (
    <section className="screen">
      <header className="screen-header">
        <div>
          <p className="eyebrow">Stats</p>
          <h1>Stats</h1>
          <p className="range-label">{stats ? `${stats.period.startDate} - ${stats.period.endDate}` : date}</p>
        </div>
        <Toolbar
          mode={type}
          modes={periodModes}
          onModeChange={setType}
          onPrevious={() => setDate((current) => shiftDate(current, -1, type))}
          onToday={() => setDate(todayString())}
          onNext={() => setDate((current) => shiftDate(current, 1, type))}
        />
      </header>

      <StatusPanel error={state.error} loading={state.loading} onRetry={load} />

      {stats && (
        <>
        <div className="stats-summary-grid">
          <section className="panel stat-card">
            <span>Recorded activity</span>
            <strong>{formatPercent(recordedPercentage)}</strong>
            <small>{formatMinutes(stats.activity.recordedMinutes)}</small>
          </section>
          <section className="panel stat-card">
            <span>Not recorded</span>
            <strong>{formatPercent(stats.activity.unrecordedPercentageOfWhole)}</strong>
            <small>{formatMinutes(stats.activity.unrecordedMinutes)}</small>
          </section>
          <section className="panel stat-card">
            <span>Average sleep</span>
            <strong>{stats.sleep.averageSleepMinutes === null ? "Not recorded" : formatMinutes(stats.sleep.averageSleepMinutes)}</strong>
          </section>
          <section className="panel stat-card">
            <span>Sleep entries</span>
            <strong>{stats.sleep.recordedDays} / {stats.sleep.totalDays} days</strong>
          </section>
        </div>

        <div className="stats-grid">
          <section className="panel chart-panel">
            <h2>Activity Time</h2>
            {stats.activity.recordedMinutes === 0 ? (
              <p className="empty-text">No activity records</p>
            ) : (
              <>
                <div className="donut-wrap">
                  <div className="donut" style={donutStyle}>
                    <div>
                      <strong>{formatMinutes(stats.activity.recordedMinutes)}</strong>
                      <span>Recorded</span>
                    </div>
                  </div>
                </div>
                <div className="chart-legend">
                  {stats.activity.categories.map((category) => (
                    <span key={category.category}>
                      <i style={{ backgroundColor: categoryColors[category.category] }} />
                      {category.category}
                    </span>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="panel table-panel">
            <h2>By Category</h2>
            <table>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Share</th>
                  <th>Total time</th>
                </tr>
              </thead>
              <tbody>
                {stats.activity.categories.map((category) => (
                  <tr key={category.category}>
                    <td>
                      <span className="category-key" style={{ backgroundColor: categoryColors[category.category] }} />
                      {category.category}
                    </td>
                    <td>{formatPercent(category.percentage)}</td>
                    <td>{formatMinutes(category.minutes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="unrecorded-row">
              <span>Not recorded</span>
              <strong>{formatPercent(stats.activity.unrecordedPercentageOfWhole)}</strong>
              <span>{formatMinutes(stats.activity.unrecordedMinutes)}</span>
            </div>
          </section>

          <section className="panel sleep-summary-panel">
            <h2>Sleep</h2>
            <dl className="metric-list">
              <div>
                <dt>Average sleep</dt>
                <dd>{stats.sleep.averageSleepMinutes === null ? "Not recorded" : formatMinutes(stats.sleep.averageSleepMinutes)}</dd>
              </div>
              <div>
                <dt>Sleep entries</dt>
                <dd>{stats.sleep.recordedDays} / {stats.sleep.totalDays} days</dd>
              </div>
              <div>
                <dt>Period</dt>
                <dd>{stats.sleep.totalDays} days</dd>
              </div>
            </dl>
          </section>
        </div>
        </>
      )}
    </section>
  );
}

