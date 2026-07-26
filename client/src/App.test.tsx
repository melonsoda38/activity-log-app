import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { App } from "./App";
import type { Activity, ActivityCategory, ActivitySuggestion, SleepRecord, StatsResponse } from "./types";

const api = vi.hoisted(() => ({
  createActivity: vi.fn(),
  createSleepRecord: vi.fn(),
  deleteActivity: vi.fn(),
  deleteSleepRecord: vi.fn(),
  getActivities: vi.fn(),
  getActivitySuggestions: vi.fn(),
  getCategories: vi.fn(),
  getSleepRecord: vi.fn(),
  getSleepRecords: vi.fn(),
  getStats: vi.fn(),
  updateActivity: vi.fn(),
  updateSleepRecord: vi.fn()
}));

vi.mock("./api", () => api);

vi.mock("./dateUtils", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./dateUtils")>();

  return {
    ...actual,
    todayString: () => "2026-06-14"
  };
});

const categories: ActivityCategory[] = ["作業", "日常", "娯楽", "休憩", "交流", "運動"];
const suggestions: ActivitySuggestion[] = [
  {
    id: 1,
    title: "レビュー",
    lastCategory: "作業",
    usageCount: 2,
    createdAt: "2026-06-14T00:00:00.000Z",
    updatedAt: "2026-06-14T00:00:00.000Z"
  },
  {
    id: 2,
    title: "読書",
    lastCategory: "娯楽",
    usageCount: 1,
    createdAt: "2026-06-14T00:00:00.000Z",
    updatedAt: "2026-06-14T00:00:00.000Z"
  }
];
const sleepRecords: SleepRecord[] = [];
const existingActivity: Activity = {
  id: 1,
  date: "2026-06-14",
  startMinute: 540,
  endMinute: 600,
  title: "既存活動",
  memo: "既存メモ",
  goOutMinute: null,
  getHomeMinute: null,
  category: "作業",
  createdAt: "2026-06-14T00:00:00.000Z",
  updatedAt: "2026-06-14T00:00:00.000Z"
};
const savedActivity: Activity = {
  ...existingActivity,
  id: 2,
  title: "レビュー",
  memo: null,
  endMinute: 570
};
const savedSleepRecord: SleepRecord = {
  id: 1,
  wakeDate: "2026-06-14",
  bedDate: "2026-06-13",
  bedtimeMinute: 1380,
  wakeMinute: 420,
  sleepMinutes: 480,
  createdAt: "2026-06-14T00:00:00.000Z",
  updatedAt: "2026-06-14T00:00:00.000Z"
};
const stats: StatsResponse = {
  period: { type: "week", startDate: "2026-06-08", endDate: "2026-06-14", totalDays: 7 },
  activity: {
    recordedMinutes: 0,
    unrecordedMinutes: 10080,
    unrecordedPercentageOfWhole: 100,
    categories: categories.map((category) => ({ category, minutes: 0, percentage: 0 }))
  },
  sleep: {
    averageSleepMinutes: null,
    recordedDays: 0,
    totalDays: 7
  }
};

function mockDefaultApi(activities: Activity[] = [], records: SleepRecord[] = sleepRecords) {
  api.getActivities.mockResolvedValue(activities);
  api.getSleepRecords.mockResolvedValue(records);
  api.getSleepRecord.mockResolvedValue(null);
  api.getCategories.mockResolvedValue(categories);
  api.getActivitySuggestions.mockResolvedValue(suggestions);
  api.getStats.mockResolvedValue(stats);
  api.createActivity.mockResolvedValue(savedActivity);
  api.updateActivity.mockResolvedValue(existingActivity);
  api.createSleepRecord.mockResolvedValue(savedSleepRecord);
  api.updateSleepRecord.mockResolvedValue(savedSleepRecord);
}

function mockTrackRect(track: Element, height = 960) {
  Object.defineProperty(track, "getBoundingClientRect", {
    configurable: true,
    value: () => ({
      top: 0,
      left: 0,
      width: 600,
      height,
      right: 600,
      bottom: height,
      x: 0,
      y: 0,
      toJSON: () => ({})
    })
  });
}

describe("App record timeline", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    mockDefaultApi();
  });

  test("restores the previous record view mode and date", async () => {
    window.localStorage.setItem("activity-log.record-view", JSON.stringify({ date: "2026-05-20", mode: "month" }));

    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    expect(screen.getByRole("button", { name: "Month" })).toHaveClass("active");
    expect(screen.getAllByText("2026-05")).toHaveLength(2);
    await waitFor(() => expect(api.getActivities).toHaveBeenCalledWith(expect.objectContaining({ from: "2026-05-01", to: "2026-06-01" })));
  });

  test("restores and toggles compact timeline mode", async () => {
    window.localStorage.setItem("activity-log.record-view", JSON.stringify({ date: "2026-06-14", mode: "day", compactTimeline: true }));

    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    const compactButton = screen.getByRole("button", { name: "Compact mode On" });
    expect(compactButton).toHaveClass("active");

    fireEvent.click(compactButton);

    expect(screen.getByRole("button", { name: "Compact mode Off" })).toBeInTheDocument();
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem("activity-log.record-view") ?? "{}")).toMatchObject({ compactTimeline: false }));
  });

  test("restores the previous stats view after navigating away", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Stats" }));

    await screen.findByRole("heading", { name: "Stats" });
    fireEvent.click(screen.getByRole("button", { name: "Month" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));

    await waitFor(() =>
      expect(JSON.parse(window.localStorage.getItem("activity-log.stats-view") ?? "{}")).toMatchObject({
        date: "2026-05-14",
        type: "month"
      })
    );

    fireEvent.click(screen.getByRole("button", { name: "Records" }));
    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Stats" }));

    await screen.findByRole("heading", { name: "Stats" });
    expect(screen.getByRole("button", { name: "Month" })).toHaveClass("active");
    await waitFor(() => expect(api.getStats).toHaveBeenLastCalledWith({ date: "2026-05-14", type: "month" }));
  });


  test("shifts the Add Activity modal date with arrow buttons", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Add Activity" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Date")).toHaveValue("2026-06-14");

    fireEvent.click(within(dialog).getByRole("button", { name: "Previous date" }));
    expect(within(dialog).getByLabelText("Date")).toHaveValue("2026-06-13");

    fireEvent.click(within(dialog).getByRole("button", { name: "Next date" }));
    expect(within(dialog).getByLabelText("Date")).toHaveValue("2026-06-14");
  });

  test("opens the activity modal from a blank day timeline slot with clicked time defaults", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    await waitFor(() => expect(api.getActivities).toHaveBeenCalled());

    const track = document.querySelector(".timeline-track");
    expect(track).toBeInstanceOf(HTMLElement);
    mockTrackRect(track as Element);

    fireEvent.click(track as HTMLElement, { clientY: 360 });

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Add Activity" })).toBeInTheDocument();
    expect(screen.getByLabelText("Start time")).toHaveValue("09:00");
    expect(screen.getByLabelText("End time")).toHaveValue("09:30");
  });

  test("shows wake, sleep, and sleeping fill on the day timeline", async () => {
    mockDefaultApi([], [
      {
        ...savedSleepRecord,
        id: 20,
        wakeDate: "2026-06-14",
        bedDate: "2026-06-13",
        bedtimeMinute: 1500,
        wakeMinute: 420,
        sleepMinutes: 360
      }
    ]);

    render(<App />);

    await screen.findByRole("heading", { name: "Records" });

    expect(await screen.findByText("Wake up")).toBeInTheDocument();
    expect(screen.getByText("Sleep")).toBeInTheDocument();
    expect(screen.getByText("Sleeping")).toBeInTheDocument();
    expect(document.querySelector(".timeline-sleep-fill")).toBeInTheDocument();
  });

  test("opens the activity modal from a blank week timeline slot with clicked time defaults", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Week" }));

    const tracks = await waitFor(() => {
      const elements = document.querySelectorAll(".week-day-track");
      expect(elements).toHaveLength(7);
      return elements;
    });
    const track = tracks[2];
    mockTrackRect(track);

    fireEvent.click(track as HTMLElement, { clientY: 300 });

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Add Activity" })).toBeInTheDocument();
    expect(screen.getByLabelText("Start time")).toHaveValue("07:30");
    expect(screen.getByLabelText("End time")).toHaveValue("08:00");
  });

  test("closes Add Activity and Wake & Sleep modals with Escape", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Add Activity" }));

    let dialog = await screen.findByRole("dialog");
    expect(screen.getByRole("heading", { name: "Add Activity" })).toBeInTheDocument();

    fireEvent.keyDown(dialog, { key: "Escape" });

    expect(screen.queryByRole("heading", { name: "Add Activity" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Wake & Sleep" }));

    dialog = await screen.findByRole("dialog");
    expect(screen.getByRole("heading", { name: "Wake & Sleep" })).toBeInTheDocument();

    fireEvent.keyDown(dialog, { key: "Escape" });

    expect(screen.queryByRole("heading", { name: "Wake & Sleep" })).not.toBeInTheDocument();
  });

  test("opens record modals with i shortcuts on day and week views", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });

    fireEvent.keyDown(window, { key: "i" });

    expect(await screen.findByRole("heading", { name: "Add Activity" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    fireEvent.keyDown(window, { key: "I", shiftKey: true });

    expect(await screen.findByRole("heading", { name: "Wake & Sleep" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "Week" }));
    fireEvent.keyDown(window, { key: "i" });

    expect(await screen.findByRole("heading", { name: "Add Activity" })).toBeInTheDocument();
  });

  test("does not open record shortcut modals outside day and week or while editing text", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Month" }));
    fireEvent.keyDown(window, { key: "i" });

    expect(screen.queryByRole("heading", { name: "Add Activity" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Day" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Activity" }));

    const activityInput = await screen.findByLabelText("Activity");
    fireEvent.change(activityInput, { target: { value: "入力中" } });
    fireEvent.keyDown(activityInput, { key: "i" });

    expect(activityInput).toHaveValue("入力中");
    expect(screen.getAllByRole("heading", { name: "Add Activity" })).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: "Wake & Sleep" })).not.toBeInTheDocument();
  });

  test("shows wake, sleep, and sleeping fill per day on the week timeline", async () => {
    mockDefaultApi([], [
      {
        ...savedSleepRecord,
        id: 21,
        wakeDate: "2026-06-10",
        bedDate: "2026-06-09",
        bedtimeMinute: 1500,
        wakeMinute: 420,
        sleepMinutes: 360
      }
    ]);

    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Week" }));

    expect(await screen.findByText("6/10 wed")).toBeInTheDocument();
    expect(screen.getByText("Wake up")).toBeInTheDocument();
    expect(screen.getByText("Sleep")).toBeInTheDocument();
    expect(screen.getByText("Sleeping")).toBeInTheDocument();
    expect(document.querySelector(".week-day-track .timeline-sleep-fill")).toBeInTheDocument();
  });

  test("opens an existing activity block for editing and saves the update", async () => {
    mockDefaultApi([existingActivity]);
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(await screen.findByRole("button", { name: /既存活動/ }));

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Edit Activity" })).toBeInTheDocument();
    expect(screen.getByLabelText("Start time")).toHaveValue("09:00");
    expect(screen.getByLabelText("End time")).toHaveValue("10:00");
    expect(screen.getByLabelText("Activity")).toHaveValue("既存活動");

    fireEvent.change(screen.getByLabelText("Activity"), { target: { value: "更新活動" } });
    fireEvent.change(screen.getByLabelText("Memo"), { target: { value: "更新メモ" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(api.updateActivity).toHaveBeenCalledWith(1, {
        date: "2026-06-14",
        startMinute: 540,
        endMinute: 600,
        title: "更新活動",
        memo: "更新メモ",
        goOutMinute: null,
        getHomeMinute: null,
        category: "作業"
      })
    );
  });


  test("saves go out and get home times and shows activity markers", async () => {
    mockDefaultApi([
      {
        ...existingActivity,
        goOutMinute: 615,
        getHomeMinute: 1110
      }
    ]);
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });

    expect(await screen.findByText("go out")).toBeInTheDocument();
    expect(screen.getByText("get home")).toBeInTheDocument();

    fireEvent.click(await screen.findByRole("button", { name: /既存活動/ }));

    expect(await screen.findByLabelText("go out")).toHaveValue("10:15");
    expect(screen.getByLabelText("get home")).toHaveValue("18:30");

    fireEvent.change(screen.getByLabelText("Activity"), { target: { value: "外出あり" } });
    fireEvent.change(screen.getByLabelText("go out"), { target: { value: "10:30" } });
    fireEvent.change(screen.getByLabelText("get home"), { target: { value: "18:45" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(api.updateActivity).toHaveBeenCalledWith(1, {
        date: "2026-06-14",
        startMinute: 540,
        endMinute: 600,
        title: "外出あり",
        memo: "既存メモ",
        goOutMinute: 630,
        getHomeMinute: 1125,
        category: "作業"
      })
    );
  });

  test("shows and dismisses marker delete action and removes a day marker", async () => {
    const activityWithMarkers: Activity = {
      ...existingActivity,
      goOutMinute: 615,
      getHomeMinute: 1110
    };
    api.getActivities
      .mockResolvedValueOnce([activityWithMarkers])
      .mockResolvedValueOnce([{ ...activityWithMarkers, goOutMinute: null }]);

    render(<App />);

    await screen.findByRole("heading", { name: "Records" });

    const goOutMarker = await screen.findByRole("button", { name: "go out marker" });
    fireEvent.click(goOutMarker);

    expect(screen.getByRole("button", { name: "Delete go out marker" })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("button", { name: "Delete go out marker" })).not.toBeInTheDocument();

    fireEvent.click(goOutMarker);

    expect(screen.getByRole("button", { name: "Delete go out marker" })).toBeInTheDocument();

    fireEvent.click(document.body);

    expect(screen.queryByRole("button", { name: "Delete go out marker" })).not.toBeInTheDocument();

    fireEvent.click(goOutMarker);
    fireEvent.click(screen.getByRole("button", { name: "Delete go out marker" }));

    await waitFor(() =>
      expect(api.updateActivity).toHaveBeenCalledWith(1, {
        date: "2026-06-14",
        startMinute: 540,
        endMinute: 600,
        title: "既存活動",
        memo: "既存メモ",
        goOutMinute: null,
        getHomeMinute: 1110,
        category: "作業"
      })
    );
    await waitFor(() => expect(screen.queryByRole("button", { name: "go out marker" })).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "get home marker" })).toBeInTheDocument();
  });

  test("deletes the marker-only activity record from the week marker action", async () => {
    window.localStorage.setItem("activity-log.record-view", JSON.stringify({ date: "2026-06-14", mode: "week" }));
    const markerOnlyActivity: Activity = {
      ...existingActivity,
      id: 20,
      date: "2026-06-10",
      startMinute: null,
      endMinute: null,
      title: null,
      memo: null,
      goOutMinute: 495,
      getHomeMinute: null,
      category: null
    };
    api.getActivities.mockResolvedValueOnce([markerOnlyActivity]).mockResolvedValueOnce([]);

    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    expect(await screen.findByText("6/10 wed")).toBeInTheDocument();

    fireEvent.click(await screen.findByRole("button", { name: "go out marker" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete go out marker" }));

    await waitFor(() => expect(api.deleteActivity).toHaveBeenCalledWith(20));
    await waitFor(() => expect(screen.queryByRole("button", { name: "go out marker" })).not.toBeInTheDocument());
  });

  test("saves marker-only input without required activity fields", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Add Activity" }));

    await screen.findByRole("dialog");
    expect(screen.getByLabelText("Activity")).toBeRequired();

    fireEvent.change(screen.getByLabelText("go out"), { target: { value: "08:15" } });

    expect(screen.getByLabelText("Activity")).not.toBeRequired();
    expect(screen.getByLabelText("Start time")).not.toBeRequired();
    expect(screen.getByLabelText("End time")).not.toBeRequired();

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(api.createActivity).toHaveBeenCalledWith({
        date: "2026-06-14",
        startMinute: null,
        endMinute: null,
        title: null,
        memo: null,
        goOutMinute: 495,
        getHomeMinute: null,
        category: null
      })
    );
  });


  test("selects activity suggestions with Tab and Shift Tab", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Add Activity" }));

    await screen.findByRole("dialog");
    const activityInput = screen.getByLabelText("Activity");

    fireEvent.focus(activityInput);
    expect(screen.getByRole("listbox")).toBeInTheDocument();

    fireEvent.keyDown(activityInput, { key: "Tab" });

    expect(activityInput).toHaveValue("レビュー");
    expect(screen.getByLabelText("Category")).toHaveValue("作業");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "レビュー" })).toHaveClass("active");

    fireEvent.keyDown(activityInput, { key: "Tab" });

    expect(activityInput).toHaveValue("読書");
    expect(screen.getByLabelText("Category")).toHaveValue("娯楽");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "読書" })).toHaveClass("active");

    fireEvent.keyDown(activityInput, { key: "Tab", shiftKey: true });

    expect(activityInput).toHaveValue("レビュー");

    fireEvent.keyDown(activityInput, { key: "ArrowDown" });

    expect(activityInput).toHaveValue("読書");

    fireEvent.keyDown(activityInput, { key: "ArrowUp" });

    expect(activityInput).toHaveValue("レビュー");
  });

  test("deduplicates category suggestions from the API", async () => {
    mockDefaultApi([], sleepRecords);
    api.getCategories.mockResolvedValue(["作業", "日常", "娯楽", "休憩", "交流", "交流"]);

    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Add Activity" }));

    await screen.findByRole("dialog");
    const categorySelect = screen.getByLabelText("Category");

    fireEvent.focus(categorySelect);

    const categoryListbox = screen.getByRole("listbox", { name: "" });
    expect(within(categoryListbox).getAllByRole("option", { name: "交流" })).toHaveLength(1);
  });

  test("selects categories with Tab, Shift Tab, and arrow keys", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Add Activity" }));

    await screen.findByRole("dialog");
    const categorySelect = screen.getByLabelText("Category");

    fireEvent.focus(categorySelect);

    expect(categorySelect).toHaveValue("作業");
    expect(screen.getByRole("listbox", { name: "" })).toBeInTheDocument();
    expect(within(screen.getByRole("listbox", { name: "" })).getByRole("option", { name: "作業" })).toHaveClass("active");

    fireEvent.keyDown(categorySelect, { key: "Tab" });

    expect(categorySelect).toHaveValue("日常");
    expect(screen.getByRole("listbox", { name: "" })).toBeInTheDocument();
    expect(within(screen.getByRole("listbox", { name: "" })).getByRole("option", { name: "日常" })).toHaveClass("active");

    fireEvent.keyDown(categorySelect, { key: "Tab", shiftKey: true });

    expect(categorySelect).toHaveValue("作業");
    expect(screen.getByRole("listbox", { name: "" })).toBeInTheDocument();

    fireEvent.keyDown(categorySelect, { key: "ArrowUp" });

    expect(categorySelect).toHaveValue("運動");
    expect(within(screen.getByRole("listbox", { name: "" })).getByRole("option", { name: "運動" })).toHaveClass("active");

    fireEvent.keyDown(categorySelect, { key: "ArrowDown" });

    expect(categorySelect).toHaveValue("作業");
    expect(within(screen.getByRole("listbox", { name: "" })).getByRole("option", { name: "作業" })).toHaveClass("active");

    fireEvent.keyDown(categorySelect, { key: "Enter" });

    expect(screen.queryByRole("listbox", { name: "" })).not.toBeInTheDocument();

    fireEvent.keyDown(categorySelect, { key: "Tab" });
    fireEvent.keyDown(categorySelect, { key: "ArrowDown" });

    expect(categorySelect).toHaveValue("作業");

    fireEvent.blur(categorySelect);
    fireEvent.focus(categorySelect);

    expect(screen.getByRole("listbox", { name: "" })).toBeInTheDocument();

    fireEvent.keyDown(categorySelect, { key: "Escape" });

    expect(categorySelect).toHaveValue("作業");
    expect(screen.queryByRole("listbox", { name: "" })).not.toBeInTheDocument();

    fireEvent.keyDown(categorySelect, { key: "Tab" });
    fireEvent.keyDown(categorySelect, { key: "ArrowDown" });

    expect(categorySelect).toHaveValue("作業");

    fireEvent.blur(categorySelect);
    fireEvent.focus(categorySelect);

    fireEvent.mouseDown(within(screen.getByRole("listbox", { name: "" })).getByRole("option", { name: "娯楽" }));

    expect(categorySelect).toHaveValue("娯楽");
    expect(screen.queryByRole("listbox", { name: "" })).not.toBeInTheDocument();

    fireEvent.keyDown(categorySelect, { key: "Tab" });
    fireEvent.keyDown(categorySelect, { key: "ArrowUp" });

    expect(categorySelect).toHaveValue("娯楽");
  });


  test("hides activity suggestions after Enter or mouse selection and shows them again after typing", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Add Activity" }));

    await screen.findByRole("dialog");
    const activityInput = screen.getByLabelText("Activity");

    fireEvent.focus(activityInput);
    expect(screen.getByRole("listbox")).toBeInTheDocument();

    fireEvent.keyDown(activityInput, { key: "Enter" });

    expect(activityInput).toHaveValue("レビュー");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    fireEvent.keyDown(activityInput, { key: "Tab" });
    fireEvent.keyDown(activityInput, { key: "ArrowDown" });

    expect(activityInput).toHaveValue("レビュー");

    fireEvent.change(activityInput, { target: { value: "読" } });

    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "読書" })).toBeInTheDocument();

    fireEvent.keyDown(activityInput, { key: "Escape" });

    expect(activityInput).toHaveValue("読");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    fireEvent.keyDown(activityInput, { key: "Tab" });
    fireEvent.keyDown(activityInput, { key: "ArrowDown" });

    expect(activityInput).toHaveValue("読");

    fireEvent.change(activityInput, { target: { value: "読書" } });

    expect(screen.getByRole("listbox")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("option", { name: "読書" }));

    expect(activityInput).toHaveValue("読書");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    fireEvent.keyDown(activityInput, { key: "Tab" });
    fireEvent.keyDown(activityInput, { key: "ArrowUp" });

    expect(activityInput).toHaveValue("読書");

    fireEvent.change(activityInput, { target: { value: "レ" } });

    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "レビュー" })).toBeInTheDocument();
  });


  test("saves a new activity from a blank timeline slot", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    await waitFor(() => expect(api.getActivities).toHaveBeenCalled());

    const track = document.querySelector(".timeline-track");
    expect(track).toBeInstanceOf(HTMLElement);
    mockTrackRect(track as Element);
    fireEvent.click(track as HTMLElement, { clientY: 360 });

    await screen.findByRole("dialog");
    fireEvent.change(screen.getByLabelText("Activity"), { target: { value: "レビュー" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(api.createActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          startMinute: 540,
          endMinute: 570,
          title: "レビュー",
          memo: null,
          category: "作業"
        })
      )
    );
  });




  test("saves Add Activity with Ctrl Enter", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Add Activity" }));

    await screen.findByRole("dialog");
    const activityInput = screen.getByLabelText("Activity");
    fireEvent.change(activityInput, { target: { value: "ショートカット保存" } });
    fireEvent.keyDown(activityInput, { key: "Enter", ctrlKey: true });

    await waitFor(() =>
      expect(api.createActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "ショートカット保存"
        })
      )
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });


  test("normalizes one-digit hour time inputs with a leading zero", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Add Activity" }));

    await screen.findByRole("dialog");
    const startTimeInput = screen.getByLabelText("Start time");

    fireEvent.change(startTimeInput, { target: { value: "0:00" } });
    fireEvent.blur(startTimeInput);

    expect(startTimeInput).toHaveValue("00:00");
  });

  test("saves activity start time 00:00 and normalizes 24:00 to 23:59", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Add Activity" }));

    await screen.findByRole("dialog");
    fireEvent.change(screen.getByLabelText("Start time"), { target: { value: "00:00" } });
    fireEvent.change(screen.getByLabelText("End time"), { target: { value: "00:30" } });
    fireEvent.change(screen.getByLabelText("Activity"), { target: { value: "日付開始" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(api.createActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          startMinute: 0,
          endMinute: 30,
          title: "日付開始"
        })
      )
    );

    vi.clearAllMocks();
    mockDefaultApi();
    fireEvent.click(screen.getByRole("button", { name: "Add Activity" }));

    await screen.findByRole("dialog");
    fireEvent.change(screen.getByLabelText("Start time"), { target: { value: "24:00" } });
    fireEvent.change(screen.getByLabelText("End time"), { target: { value: "24:00" } });
    fireEvent.change(screen.getByLabelText("Activity"), { target: { value: "日付終端" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(api.createActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          startMinute: 1439,
          endMinute: 1440,
          title: "日付終端"
        })
      )
    );
  });

  test("saves a cross-midnight activity with 25:00 end time", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Add Activity" }));

    await screen.findByRole("dialog");
    fireEvent.change(screen.getByLabelText("Start time"), { target: { value: "23:00" } });
    fireEvent.change(screen.getByLabelText("End time"), { target: { value: "25:00" } });
    fireEvent.change(screen.getByLabelText("Activity"), { target: { value: "深夜作業" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(api.createActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          date: "2026-06-14",
          startMinute: 1380,
          endMinute: 1500,
          title: "深夜作業"
        })
      )
    );
  });

  test("saves bedtime as a pending sleep record from the Wake & Sleep button", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Wake & Sleep" }));

    expect(await screen.findByRole("heading", { name: "Wake & Sleep" })).toBeInTheDocument();
    expect(api.getSleepRecord).toHaveBeenCalledWith("2026-06-14");
    expect(api.getSleepRecord).toHaveBeenCalledWith("2026-06-15");
    expect(screen.queryByLabelText("Wake date")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Bed date")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Wake")).toHaveValue("");
    expect(screen.getByLabelText("Sleep")).toHaveValue("");

    fireEvent.change(screen.getByLabelText("Sleep"), { target: { value: "23:45" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(api.createSleepRecord).toHaveBeenCalledWith({
        wakeDate: "2026-06-15",
        bedDate: "2026-06-14",
        bedtimeMinute: 1425,
        wakeMinute: null
      });
    });
    expect(api.createSleepRecord).toHaveBeenCalledTimes(1);
  });


  test("shifts the Wake & Sleep modal date with arrow buttons", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Wake & Sleep" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Date")).toHaveValue("2026-06-14");

    fireEvent.click(within(dialog).getByRole("button", { name: "Previous date" }));

    await waitFor(() => expect(within(dialog).getByLabelText("Date")).toHaveValue("2026-06-13"));
    expect(api.getSleepRecord).toHaveBeenCalledWith("2026-06-13");
    expect(api.getSleepRecord).toHaveBeenCalledWith("2026-06-14");

    fireEvent.click(within(dialog).getByRole("button", { name: "Next date" }));

    await waitFor(() => expect(within(dialog).getByLabelText("Date")).toHaveValue("2026-06-14"));
  });

  test("saves Wake & Sleep with Ctrl Enter", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Wake & Sleep" }));

    expect(await screen.findByRole("heading", { name: "Wake & Sleep" })).toBeInTheDocument();
    const sleepInput = screen.getByLabelText("Sleep");
    fireEvent.change(sleepInput, { target: { value: "23:45" } });
    fireEvent.keyDown(sleepInput, { key: "Enter", ctrlKey: true });

    await waitFor(() => {
      expect(api.createSleepRecord).toHaveBeenCalledWith({
        wakeDate: "2026-06-15",
        bedDate: "2026-06-14",
        bedtimeMinute: 1425,
        wakeMinute: null
      });
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  test("saves 48:00 Sleep as a two-days-later pending sleep record", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Wake & Sleep" }));

    expect(await screen.findByRole("heading", { name: "Wake & Sleep" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Sleep"), { target: { value: "48:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(api.createSleepRecord).toHaveBeenCalledWith({
        wakeDate: "2026-06-16",
        bedDate: "2026-06-14",
        bedtimeMinute: 2880,
        wakeMinute: null
      });
    });
  });

  test("saves 25:00 Sleep as a next-day pending sleep record", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Wake & Sleep" }));

    expect(await screen.findByRole("heading", { name: "Wake & Sleep" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Sleep"), { target: { value: "25:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(api.createSleepRecord).toHaveBeenCalledWith({
        wakeDate: "2026-06-15",
        bedDate: "2026-06-14",
        bedtimeMinute: 1500,
        wakeMinute: null
      });
    });
  });

  test("rejects Wake when there is no previous Sleep record", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Wake & Sleep" }));

    expect(await screen.findByRole("heading", { name: "Wake & Sleep" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Wake"), { target: { value: "06:30" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("No previous Sleep record. Enter Sleep first.")).toBeInTheDocument();
    expect(api.createSleepRecord).not.toHaveBeenCalled();
    expect(api.updateSleepRecord).not.toHaveBeenCalled();
  });

  test("completes a pending sleep record when Wake is entered", async () => {
    const pendingSleep: SleepRecord = {
      ...savedSleepRecord,
      wakeDate: "2026-06-14",
      bedDate: "2026-06-13",
      bedtimeMinute: 1410,
      wakeMinute: null,
      sleepMinutes: null
    };
    api.getSleepRecord.mockImplementation((date: string) => {
      if (date === "2026-06-14") return Promise.resolve(pendingSleep);
      return Promise.resolve(null);
    });

    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Wake & Sleep" }));

    expect(await screen.findByRole("heading", { name: "Wake & Sleep" })).toBeInTheDocument();
    expect(screen.getByLabelText("Wake")).toHaveValue("");

    fireEvent.change(screen.getByLabelText("Wake"), { target: { value: "06:30" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(api.updateSleepRecord).toHaveBeenCalledWith("2026-06-14", {
        wakeDate: "2026-06-14",
        bedDate: "2026-06-13",
        bedtimeMinute: 1410,
        wakeMinute: 390
      });
    });
  });

  test("deletes existing wake and sleep records from the Wake & Sleep modal", async () => {
    const currentSleep: SleepRecord = {
      ...savedSleepRecord,
      id: 10,
      wakeDate: "2026-06-14",
      bedDate: "2026-06-13",
      bedtimeMinute: 1380,
      wakeMinute: 390
    };
    const nextSleep: SleepRecord = {
      ...savedSleepRecord,
      id: 11,
      wakeDate: "2026-06-15",
      bedDate: "2026-06-14",
      bedtimeMinute: 1425,
      wakeMinute: null,
      sleepMinutes: null
    };
    api.getSleepRecord.mockImplementation((date: string) => {
      if (date === "2026-06-14") return Promise.resolve(currentSleep);
      if (date === "2026-06-15") return Promise.resolve(nextSleep);
      return Promise.resolve(null);
    });
    api.deleteSleepRecord.mockResolvedValue(undefined);

    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Wake & Sleep" }));

    expect(await screen.findByRole("heading", { name: "Wake & Sleep" })).toBeInTheDocument();
    expect(screen.getByLabelText("Wake")).toHaveValue("06:30");
    expect(screen.getByLabelText("Sleep")).toHaveValue("23:45");

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(api.deleteSleepRecord).toHaveBeenCalledWith("2026-06-14");
      expect(api.deleteSleepRecord).toHaveBeenCalledWith("2026-06-15");
    });
  });

  test("shows delete for a future sleep record in the Wake & Sleep modal", async () => {
    const futureSleep: SleepRecord = {
      ...savedSleepRecord,
      id: 12,
      wakeDate: "2026-06-16",
      bedDate: "2026-06-14",
      bedtimeMinute: 2880,
      wakeMinute: null,
      sleepMinutes: null
    };
    api.getSleepRecord.mockImplementation((date: string) => {
      if (date === "2026-06-16") return Promise.resolve(futureSleep);
      return Promise.resolve(null);
    });
    api.deleteSleepRecord.mockResolvedValue(undefined);

    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Wake & Sleep" }));

    expect(await screen.findByRole("heading", { name: "Wake & Sleep" })).toBeInTheDocument();
    expect(screen.getByLabelText("Sleep")).toHaveValue("48:00");

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(api.deleteSleepRecord).toHaveBeenCalledWith("2026-06-16"));
  });

  test("defaults the week Wake & Sleep date to today when the shown week includes today", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Week" }));
    fireEvent.click(screen.getByRole("button", { name: "Wake & Sleep" }));

    expect(await screen.findByRole("heading", { name: "Wake & Sleep" })).toBeInTheDocument();
    expect(screen.getByLabelText("Date")).toHaveValue("2026-06-14");
  });

  test("selects the target date in the week Wake & Sleep modal", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Week" }));
    fireEvent.click(screen.getByRole("button", { name: "Wake & Sleep" }));

    expect(await screen.findByRole("heading", { name: "Wake & Sleep" })).toBeInTheDocument();
    expect(screen.getByLabelText("Date")).toHaveValue("2026-06-14");

    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-06-10" } });

    await waitFor(() => expect(screen.getByLabelText("Date")).toHaveValue("2026-06-10"));
    expect(api.getSleepRecord).toHaveBeenCalledWith("2026-06-10");
    expect(api.getSleepRecord).toHaveBeenCalledWith("2026-06-11");

    fireEvent.change(screen.getByLabelText("Sleep"), { target: { value: "23:30" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(api.createSleepRecord).toHaveBeenCalledWith({
        wakeDate: "2026-06-11",
        bedDate: "2026-06-10",
        bedtimeMinute: 1410,
        wakeMinute: null
      });
    });
  });

  test("shows duration from a 25:00 Sleep record when Wake is entered the next day", async () => {
    const pendingSleep: SleepRecord = {
      ...savedSleepRecord,
      wakeDate: "2026-06-14",
      bedDate: "2026-06-13",
      bedtimeMinute: 1500,
      wakeMinute: null,
      sleepMinutes: null
    };
    api.getSleepRecord.mockImplementation((date: string) => {
      if (date === "2026-06-14") return Promise.resolve(pendingSleep);
      return Promise.resolve(null);
    });

    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    fireEvent.click(screen.getByRole("button", { name: "Wake & Sleep" }));

    expect(await screen.findByRole("heading", { name: "Wake & Sleep" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Wake"), { target: { value: "07:00" } });

    await waitFor(() => expect(screen.getByText("6h 00m")).toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(api.updateSleepRecord).toHaveBeenCalledWith("2026-06-14", {
        wakeDate: "2026-06-14",
        bedDate: "2026-06-13",
        bedtimeMinute: 1500,
        wakeMinute: 420
      });
    });
  });

  test("hides the wake and sleep button outside day and week views", async () => {
    render(<App />);

    await screen.findByRole("heading", { name: "Records" });
    expect(screen.getByRole("button", { name: "Wake & Sleep" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Month" }));

    expect(screen.queryByRole("button", { name: "Wake & Sleep" })).not.toBeInTheDocument();
  });

});
