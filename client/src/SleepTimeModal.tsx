import { type FormEvent, useEffect, useMemo, useState } from "react";
import { createSleepRecord, deleteSleepRecord, updateSleepRecord } from "./api";
import { Modal, submitFormOnCtrlEnter } from "./Common";
import { sleepSameDayCutoffMinute } from "./constants";
import { addDays, formatDate, formatWeekHeaderDate, parseDate } from "./dateUtils";
import { formatClock, formatMinutes } from "./format";
import { parseClockInput, parseSleepClockInput } from "./timeInput";
import type { SleepRecord, SleepRecordInput } from "./types";

export type SleepTimeModalState = {
  date: string;
  dateOptions: string[] | null;
  currentSleep: SleepRecord | null;
  nextSleep: SleepRecord | null;
  futureSleep: SleepRecord | null;
  previousSleep: SleepRecord | null;
} | null;

export function SleepTimeModal({
  modal,
  onClose,
  onDateChange,
  onSaved
}: {
  modal: NonNullable<SleepTimeModalState>;
  onClose: () => void;
  onDateChange: (date: string, dateOptions: string[] | null) => Promise<void>;
  onSaved: () => Promise<void>;
}) {
  const defaults = getSleepTimeDefaults(modal);
  const [bedtime, setBedtime] = useState(defaults.bedtime);
  const [wakeTime, setWakeTime] = useState(defaults.wakeTime);
  const [saving, setSaving] = useState(false);
  const [loadingDate, setLoadingDate] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setBedtime(defaults.bedtime);
    setWakeTime(defaults.wakeTime);
    setError(null);
  }, [defaults.bedtime, defaults.wakeTime, modal.date]);

  const calculatedSleepMinutes = useMemo(() => {
    if (wakeTime.trim() === "") {
      return null;
    }

    try {
      const parsedWakeMinute = parseClockInput(wakeTime);

      if (bedtime.trim() !== "") {
        const parsedBedtimeMinute = parseSleepClockInput(bedtime);

        if (getWakeDateForBedtime(modal.date, parsedBedtimeMinute, parsedWakeMinute) === modal.date) {
          return calculateSleepMinutes(modal.date, parsedBedtimeMinute, modal.date, parsedWakeMinute);
        }
      }

      if (!defaults.hasPreviousBedtime || defaults.previousBedDate === null || defaults.previousBedtimeMinute === null) {
        return null;
      }

      return calculateSleepMinutes(defaults.previousBedDate, defaults.previousBedtimeMinute, modal.date, parsedWakeMinute);
    } catch {
      return null;
    }
  }, [bedtime, defaults.hasPreviousBedtime, defaults.previousBedDate, defaults.previousBedtimeMinute, modal.date, wakeTime]);

  async function handleDateChange(nextDate: string) {
    if (nextDate === modal.date || (modal.dateOptions && !modal.dateOptions.includes(nextDate))) {
      return;
    }

    setLoadingDate(true);
    setError(null);

    try {
      await onDateChange(nextDate, modal.dateOptions);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to load");
    } finally {
      setLoadingDate(false);
    }
  }

  function shiftModalDate(amount: number) {
    void handleDateChange(formatDate(addDays(parseDate(modal.date), amount)));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const nextDate = formatDate(addDays(parseDate(modal.date), 1));
      const futureDate = formatDate(addDays(parseDate(modal.date), 2));
      const requests: Array<Promise<SleepRecord>> = [];
      const parsedWakeMinute = wakeTime.trim() === "" ? null : parseClockInput(wakeTime);
      const parsedBedtimeMinute = bedtime.trim() === "" ? null : parseSleepClockInput(bedtime);
      const bedtimeWakeDate =
        parsedBedtimeMinute === null ? null : getWakeDateForBedtime(modal.date, parsedBedtimeMinute, parsedWakeMinute);

      if (parsedWakeMinute !== null) {
        const usesEnteredBedtime = parsedBedtimeMinute !== null && bedtimeWakeDate === modal.date;

        if (!usesEnteredBedtime && (!defaults.hasPreviousBedtime || defaults.previousBedDate === null || defaults.previousBedtimeMinute === null)) {
          throw new Error("No previous Sleep record. Enter Sleep first.");
        }

        const currentBedDate = usesEnteredBedtime ? modal.date : defaults.previousBedDate;
        const currentBedtimeMinute = usesEnteredBedtime ? parsedBedtimeMinute : defaults.previousBedtimeMinute;

        if (currentBedDate === null || currentBedtimeMinute === null) {
          throw new Error("No previous Sleep record. Enter Sleep first.");
        }

        const currentInput: SleepRecordInput = {
          wakeDate: modal.date,
          bedDate: currentBedDate,
          bedtimeMinute: currentBedtimeMinute,
          wakeMinute: parsedWakeMinute
        };
        requests.push(modal.currentSleep ? updateSleepRecord(modal.currentSleep.wakeDate, currentInput) : createSleepRecord(currentInput));
      } else if (parsedBedtimeMinute !== null && bedtimeWakeDate === modal.date) {
        const currentInput: SleepRecordInput = {
          wakeDate: modal.date,
          bedDate: modal.date,
          bedtimeMinute: parsedBedtimeMinute,
          wakeMinute: modal.currentSleep?.wakeMinute ?? null
        };
        requests.push(modal.currentSleep ? updateSleepRecord(modal.currentSleep.wakeDate, currentInput) : createSleepRecord(currentInput));
      }

      if (parsedBedtimeMinute !== null && bedtimeWakeDate !== null && bedtimeWakeDate !== modal.date) {
        const targetSleep = bedtimeWakeDate === nextDate ? modal.nextSleep : bedtimeWakeDate === futureDate ? modal.futureSleep : null;
        const nextInput: SleepRecordInput = {
          wakeDate: bedtimeWakeDate,
          bedDate: modal.date,
          bedtimeMinute: parsedBedtimeMinute,
          wakeMinute: targetSleep?.wakeMinute ?? null
        };
        requests.push(targetSleep ? updateSleepRecord(targetSleep.wakeDate, nextInput) : createSleepRecord(nextInput));
      }

      if (requests.length === 0) {
        throw new Error("Enter Wake or Sleep before saving.");
      }

      await Promise.all(requests);

      await onSaved();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to save");
      setSaving(false);
    }
  }

  async function handleDelete() {
    const records = [modal.currentSleep, modal.nextSleep, modal.futureSleep].filter((record): record is SleepRecord => record !== null);

    if (records.length === 0) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await Promise.all(records.map((record) => deleteSleepRecord(record.wakeDate)));
      await onSaved();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to delete");
      setSaving(false);
    }
  }

  return (
    <Modal title="Wake & Sleep" onClose={onClose}>
      <form className="form-grid" onKeyDown={submitFormOnCtrlEnter} onSubmit={handleSubmit}>
        <label className="full-width">
          <span>Date *</span>
          <div className="date-input-row">
            {modal.dateOptions ? (
              <select aria-label="Date" disabled={saving || loadingDate} onChange={(event) => void handleDateChange(event.target.value)} value={modal.date}>
                {modal.dateOptions.map((date) => (
                  <option key={date} value={date}>
                    {formatWeekHeaderDate(date)}
                  </option>
                ))}
              </select>
            ) : (
              <input aria-label="Date" disabled={saving || loadingDate} onChange={(event) => void handleDateChange(event.target.value)} type="date" value={modal.date} />
            )}
            <button aria-label="Previous date" disabled={saving || loadingDate || isDateShiftDisabled(modal.date, modal.dateOptions, -1)} onClick={() => shiftModalDate(-1)} type="button">
              ←
            </button>
            <button aria-label="Next date" disabled={saving || loadingDate || isDateShiftDisabled(modal.date, modal.dateOptions, 1)} onClick={() => shiftModalDate(1)} type="button">
              →
            </button>
          </div>
        </label>
        <label>
          <span>Wake</span>
          <input aria-label="Wake" disabled={loadingDate} onChange={(event) => setWakeTime(event.target.value)} placeholder="07:00" value={wakeTime} />
        </label>
        <label>
          <span>Sleep</span>
          <input aria-label="Sleep" disabled={loadingDate} onChange={(event) => setBedtime(event.target.value)} placeholder="23:00" value={bedtime} />
        </label>
        <div className="calculated-field full-width">
          <span>Sleep duration</span>
          <strong>{calculatedSleepMinutes === null ? "Check input" : formatMinutes(calculatedSleepMinutes)}</strong>
        </div>
        {calculatedSleepMinutes !== null && calculatedSleepMinutes > 960 && <p className="form-warning">Sleep duration is over 16 hours.</p>}
        {error && <p className="form-error">{error}</p>}
        <div className="modal-actions">
          {(modal.currentSleep || modal.nextSleep || modal.futureSleep) && (
            <button className="danger-button" disabled={saving} onClick={handleDelete} type="button">
              Delete
            </button>
          )}
          <button disabled={saving} type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary-button" disabled={saving} type="submit">
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}

function isDateShiftDisabled(date: string, dateOptions: string[] | null, amount: number): boolean {
  if (!dateOptions) {
    return false;
  }

  return !dateOptions.includes(formatDate(addDays(parseDate(date), amount)));
}

function getSleepTimeDefaults(modal: NonNullable<SleepTimeModalState>) {
  const previousSleep = modal.currentSleep ?? modal.previousSleep;

  return {
    hasPreviousBedtime: previousSleep !== null,
    previousBedDate: previousSleep?.bedDate ?? null,
    previousBedtimeMinute: previousSleep?.bedtimeMinute ?? null,
    wakeTime: modal.currentSleep?.wakeMinute === null || !modal.currentSleep ? "" : formatClock(modal.currentSleep.wakeMinute),
    bedtime: getSleepTimeBedtime(modal)
  };
}

function getSleepTimeBedtime(modal: NonNullable<SleepTimeModalState>): string {
  if (modal.currentSleep?.bedDate === modal.date) {
    return formatClock(modal.currentSleep.bedtimeMinute);
  }

  if (modal.nextSleep?.bedDate === modal.date) {
    return formatClock(modal.nextSleep.bedtimeMinute);
  }

  if (modal.futureSleep?.bedDate === modal.date) {
    return formatClock(modal.futureSleep.bedtimeMinute);
  }

  return "";
}

function getWakeDateForBedtime(date: string, bedtimeMinute: number, wakeMinute: number | null): string {
  if (wakeMinute !== null && bedtimeMinute < wakeMinute) {
    return date;
  }

  const dayOffset = Math.floor(bedtimeMinute / 1440);
  const minuteOfDay = bedtimeMinute % 1440;
  const wakeDayOffset = minuteOfDay < sleepSameDayCutoffMinute ? dayOffset : dayOffset + 1;

  return formatDate(addDays(parseDate(date), wakeDayOffset));
}

function calculateSleepMinutes(bedDate: string, bedtimeMinute: number, wakeDate: string, wakeMinute: number): number {
  const sleepMinutes = toDateTimeMinutes(wakeDate, wakeMinute) - toDateTimeMinutes(bedDate, bedtimeMinute);

  if (sleepMinutes <= 0) {
    throw new Error("Check the sleep duration.");
  }

  return sleepMinutes;
}

export function findPreviousSleep(records: SleepRecord[], inputDate: string): SleepRecord | null {
  return records
    .filter((record) => record.bedDate < inputDate)
    .sort((a, b) => toDateTimeMinutes(b.bedDate, b.bedtimeMinute) - toDateTimeMinutes(a.bedDate, a.bedtimeMinute))[0] ?? null;
}

function toDateTimeMinutes(date: string, minute: number): number {
  return Math.floor(parseDate(date).getTime() / 60000) + minute;
}
