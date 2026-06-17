import { type FormEvent, type KeyboardEvent, useState } from "react";
import { createActivity, deleteActivity, updateActivity } from "./api";
import { Modal, submitFormOnCtrlEnter } from "./Common";
import { fallbackCategories } from "./constants";
import { addDays, formatDate, parseDate } from "./dateUtils";
import { formatClock } from "./format";
import { normalizeClockInputText, parseActivityStartClockInput, parseOptionalClockInput, parseSleepClockInput } from "./timeInput";
import type { Activity, ActivityCategory, ActivityInput, ActivitySuggestion } from "./types";

export type ActivityModalState =
  | { mode: "create"; initialDate: string; initialStartMinute?: number; initialEndMinute?: number }
  | { mode: "edit"; activity: Activity }
  | null;

type CompleteActivity = Activity & { startMinute: number; endMinute: number; title: string; category: ActivityCategory };

export function ActivityModal({
  activities,
  categories,
  modal,
  suggestions,
  onClose,
  onSaved
}: {
  activities: Activity[];
  categories: ActivityCategory[];
  modal: ActivityModalState;
  suggestions: ActivitySuggestion[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  if (!modal) {
    return null;
  }

  const editingActivity = modal.mode === "edit" ? modal.activity : null;
  const defaults = getActivityDefaults(modal, activities, categories[0] ?? fallbackCategories[0]);
  const [formDate, setFormDate] = useState(defaults.date);
  const [startTime, setStartTime] = useState(defaults.startTime);
  const [endTime, setEndTime] = useState(defaults.endTime);
  const [title, setTitle] = useState(defaults.title);
  const [memo, setMemo] = useState(defaults.memo);
  const [goOutTime, setGoOutTime] = useState(defaults.goOutTime);
  const [getHomeTime, setGetHomeTime] = useState(defaults.getHomeTime);
  const [category, setCategory] = useState<ActivityCategory>(defaults.category);
  const [categoryFocused, setCategoryFocused] = useState(false);
  const [categorySuggestionsDismissed, setCategorySuggestionsDismissed] = useState(false);
  const [activityTitleFocused, setActivityTitleFocused] = useState(false);
  const [activityTitleSuggestionsDismissed, setActivityTitleSuggestionsDismissed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasActivityMarkerInput = goOutTime.trim() !== "" || getHomeTime.trim() !== "";
  const activityFieldsAreRequired = !hasActivityMarkerInput;
  const activityTitleCandidates = getActivityTitleCandidates(suggestions, title);
  const showCategorySuggestions = categoryFocused && !categorySuggestionsDismissed && categories.length > 0;
  const showActivityTitleSuggestions = activityTitleFocused && !activityTitleSuggestionsDismissed && activityTitleCandidates.length > 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const hasCompleteActivityInput = startTime.trim() !== "" && endTime.trim() !== "" && title.trim() !== "";
      const input: ActivityInput = {
        date: formDate,
        startMinute: hasCompleteActivityInput ? parseActivityStartClockInput(startTime) : null,
        endMinute: hasCompleteActivityInput ? parseSleepClockInput(endTime) : null,
        title: hasCompleteActivityInput ? title : null,
        memo: memo.trim() === "" ? null : memo,
        goOutMinute: parseOptionalClockInput(goOutTime),
        getHomeMinute: parseOptionalClockInput(getHomeTime),
        category: hasCompleteActivityInput ? category : null
      };

      if (editingActivity) {
        await updateActivity(editingActivity.id, input);
      } else {
        await createActivity(input);
      }

      await onSaved();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to save");
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingActivity) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await deleteActivity(editingActivity.id);
      await onSaved();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to delete");
      setSaving(false);
    }
  }

  function applyActivityTitle(value: string) {
    setTitle(value);
    const suggestion = suggestions.find((item) => item.title === value);

    if (suggestion?.lastCategory) {
      setCategory(suggestion.lastCategory);
    }
  }

  function handleCategoryKeyDown(event: KeyboardEvent<HTMLSelectElement>) {
    if ((event.key === "Enter" && !event.ctrlKey || event.key === "Escape") && showCategorySuggestions) {
      event.preventDefault();
      setCategorySuggestionsDismissed(true);
      return;
    }

    const movesForward = event.key === "Tab" && !event.shiftKey || event.key === "ArrowDown";
    const movesBackward = event.key === "Tab" && event.shiftKey || event.key === "ArrowUp";

    if (!showCategorySuggestions || !movesForward && !movesBackward || categories.length === 0) {
      return;
    }

    event.preventDefault();
    const currentIndex = categories.indexOf(category);
    const direction = movesBackward ? -1 : 1;
    const nextIndex = currentIndex === -1 ? (movesBackward ? categories.length - 1 : 0) : (currentIndex + direction + categories.length) % categories.length;
    setCategory(categories[nextIndex]);
  }

  function handleActivityTitleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && !event.ctrlKey && showActivityTitleSuggestions) {
      event.preventDefault();
      const activeSuggestion = activityTitleCandidates.find((suggestion) => suggestion.title === title) ?? activityTitleCandidates[0];

      if (activeSuggestion) {
        applyActivityTitle(activeSuggestion.title);
      }

      setActivityTitleSuggestionsDismissed(true);
      return;
    }

    if (event.key === "Escape" && showActivityTitleSuggestions) {
      event.preventDefault();
      setActivityTitleSuggestionsDismissed(true);
      return;
    }

    const movesForward = event.key === "Tab" && !event.shiftKey || event.key === "ArrowDown";
    const movesBackward = event.key === "Tab" && event.shiftKey || event.key === "ArrowUp";

    if (!showActivityTitleSuggestions || !movesForward && !movesBackward) {
      return;
    }

    const candidates = getActivityTitleCandidates(suggestions, title);

    if (candidates.length === 0) {
      return;
    }

    event.preventDefault();
    const currentIndex = candidates.findIndex((suggestion) => suggestion.title === title);
    const direction = movesBackward ? -1 : 1;
    const nextIndex = currentIndex === -1 ? (movesBackward ? candidates.length - 1 : 0) : (currentIndex + direction + candidates.length) % candidates.length;
    applyActivityTitle(candidates[nextIndex].title);
  }

  return (
    <Modal title={editingActivity ? "Edit Activity" : "Add Activity"} onClose={onClose}>
      <form className="form-grid" onKeyDown={submitFormOnCtrlEnter} onSubmit={handleSubmit}>
        <label>
          <span>Date *</span>
          <div className="date-input-row">
            <input aria-label="Date" onChange={(event) => setFormDate(event.target.value)} required type="date" value={formDate} />
            <button aria-label="Previous date" disabled={saving} onClick={() => setFormDate(shiftInputDate(formDate, -1))} type="button">
              ←
            </button>
            <button aria-label="Next date" disabled={saving} onClick={() => setFormDate(shiftInputDate(formDate, 1))} type="button">
              →
            </button>
          </div>
        </label>
        <label className="activity-start-field">
          <span>Start time{activityFieldsAreRequired ? " *" : ""}</span>
          <input aria-label="Start time" onBlur={() => setStartTime(normalizeClockInputText(startTime))} onChange={(event) => setStartTime(event.target.value)} placeholder="09:00" required={activityFieldsAreRequired} value={startTime} />
        </label>
        <label>
          <span>End time{activityFieldsAreRequired ? " *" : ""}</span>
          <input aria-label="End time" onBlur={() => setEndTime(normalizeClockInputText(endTime))} onChange={(event) => setEndTime(event.target.value)} placeholder="10:00" required={activityFieldsAreRequired} value={endTime} />
        </label>
        <label>
          <span>Category{activityFieldsAreRequired ? " *" : ""}</span>
          <div className="category-field">
            <select
              aria-label="Category"
              aria-expanded={showCategorySuggestions}
              aria-controls="category-suggestion-list"
              onBlur={() => setCategoryFocused(false)}
              onChange={(event) => {
                setCategorySuggestionsDismissed(false);
                setCategory(event.target.value as ActivityCategory);
              }}
              onFocus={() => {
                setCategoryFocused(true);
                setCategorySuggestionsDismissed(false);
              }}
              onKeyDown={handleCategoryKeyDown}
              required={activityFieldsAreRequired}
              value={category}
            >
              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            {showCategorySuggestions && (
              <div className="category-suggestions" id="category-suggestion-list" role="listbox">
                {categories.map((item) => (
                  <button
                    aria-selected={item === category}
                    className={item === category ? "active" : ""}
                    key={item}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      setCategory(item);
                      setCategorySuggestionsDismissed(true);
                    }}
                    role="option"
                    type="button"
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
          </div>
        </label>
        <label>
          <span>Activity{activityFieldsAreRequired ? " *" : ""}</span>
          <div className="activity-title-field">
            <input
              aria-label="Activity"
              aria-expanded={showActivityTitleSuggestions}
              aria-controls="activity-title-suggestion-list"
              autoComplete="off"
              onBlur={() => setActivityTitleFocused(false)}
              onChange={(event) => {
                setActivityTitleSuggestionsDismissed(false);
                applyActivityTitle(event.target.value);
              }}
              onFocus={() => setActivityTitleFocused(true)}
              onKeyDown={handleActivityTitleKeyDown}
              required={activityFieldsAreRequired}
              value={title}
            />
            {showActivityTitleSuggestions && (
              <div className="activity-title-suggestions" id="activity-title-suggestion-list" role="listbox">
                {activityTitleCandidates.map((suggestion) => (
                  <button
                    className={suggestion.title === title ? "active" : ""}
                    key={suggestion.id}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      applyActivityTitle(suggestion.title);
                      setActivityTitleSuggestionsDismissed(true);
                    }}
                    role="option"
                    type="button"
                  >
                    {suggestion.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </label>
        <label className="full-width">
          <span>Memo</span>
          <textarea onChange={(event) => setMemo(event.target.value)} rows={3} value={memo} />
        </label>
        <label className="activity-marker-field">
          <span>go out</span>
          <input aria-label="go out" onBlur={() => setGoOutTime(normalizeClockInputText(goOutTime))} onChange={(event) => setGoOutTime(event.target.value)} placeholder="09:00" value={goOutTime} />
        </label>
        <label className="activity-marker-field">
          <span>get home</span>
          <input aria-label="get home" onBlur={() => setGetHomeTime(normalizeClockInputText(getHomeTime))} onChange={(event) => setGetHomeTime(event.target.value)} placeholder="18:00" value={getHomeTime} />
        </label>
        {error && <p className="form-error">{error}</p>}
        <div className="modal-actions">
          {editingActivity && (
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

function shiftInputDate(date: string, amount: number): string {
  return formatDate(addDays(parseDate(date), amount));
}

function getActivityTitleCandidates(suggestions: ActivitySuggestion[], value: string): ActivitySuggestion[] {
  const query = value.trim().toLocaleLowerCase();

  if (query === "" || suggestions.some((suggestion) => suggestion.title.toLocaleLowerCase() === query)) {
    return suggestions;
  }

  return suggestions.filter((suggestion) => suggestion.title.toLocaleLowerCase().includes(query));
}


function getActivityDefaults(modal: NonNullable<ActivityModalState>, activities: Activity[], defaultCategory: ActivityCategory) {
  if (modal.mode === "edit") {
    return {
      date: modal.activity.date,
      startTime: modal.activity.startMinute === null ? "" : formatClock(modal.activity.startMinute),
      endTime: modal.activity.endMinute === null ? "" : formatClock(modal.activity.endMinute),
      title: modal.activity.title ?? "",
      memo: modal.activity.memo ?? "",
      goOutTime: modal.activity.goOutMinute === null ? "" : formatClock(modal.activity.goOutMinute),
      getHomeTime: modal.activity.getHomeMinute === null ? "" : formatClock(modal.activity.getHomeMinute),
      category: modal.activity.category ?? defaultCategory
    };
  }

  const sameDayActivities = activities.filter((activity): activity is CompleteActivity => activity.date === modal.initialDate && isCompleteActivity(activity));
  const lastEndMinute = sameDayActivities.reduce((latest, activity) => Math.max(latest, activity.endMinute), 0);
  const startMinute = modal.initialStartMinute ?? lastEndMinute;
  const endMinute = modal.initialEndMinute ?? Math.min(startMinute + 30, 1440);

  return {
    date: modal.initialDate,
    startTime: formatClock(startMinute),
    endTime: formatClock(endMinute),
    title: "",
    memo: "",
    goOutTime: "",
    getHomeTime: "",
    category: defaultCategory
  };
}

function isCompleteActivity(activity: Activity): activity is CompleteActivity {
  return activity.startMinute !== null && activity.endMinute !== null && activity.title !== null && activity.category !== null;
}
