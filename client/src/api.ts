import type {
  Activity,
  ActivityCategory,
  ActivityInput,
  ActivitySuggestion,
  PeriodType,
  SleepRecord,
  SleepRecordInput,
  StatsResponse
} from "./types";

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

async function requestNoContent(url: string, init?: RequestInit): Promise<void> {
  const response = await fetch(url, init);

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
}

function jsonRequest(method: "POST" | "PUT", body: unknown): RequestInit {
  return {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  };
}

export async function getActivities(params: { from: string; to: string }): Promise<Activity[]> {
  const query = new URLSearchParams(params);
  return requestJson<Activity[]>(`/api/activities?${query.toString()}`);
}

export async function createActivity(input: ActivityInput): Promise<Activity> {
  return requestJson<Activity>("/api/activities", jsonRequest("POST", input));
}

export async function updateActivity(id: number, input: ActivityInput): Promise<Activity> {
  return requestJson<Activity>(`/api/activities/${id}`, jsonRequest("PUT", input));
}

export async function deleteActivity(id: number): Promise<void> {
  await requestNoContent(`/api/activities/${id}`, { method: "DELETE" });
}

export async function getSleepRecord(date: string): Promise<SleepRecord | null> {
  const response = await fetch(`/api/sleep-records/${date}`);

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return (await response.json()) as SleepRecord;
}

export async function getSleepRecords(params: { from: string; to: string }): Promise<SleepRecord[]> {
  const query = new URLSearchParams(params);
  return requestJson<SleepRecord[]>(`/api/sleep-records?${query.toString()}`);
}

export async function createSleepRecord(input: SleepRecordInput): Promise<SleepRecord> {
  return requestJson<SleepRecord>("/api/sleep-records", jsonRequest("POST", input));
}

export async function updateSleepRecord(date: string, input: SleepRecordInput): Promise<SleepRecord> {
  return requestJson<SleepRecord>(`/api/sleep-records/${date}`, jsonRequest("PUT", input));
}

export async function deleteSleepRecord(date: string): Promise<void> {
  await requestNoContent(`/api/sleep-records/${date}`, { method: "DELETE" });
}

export async function getStats(params: { type: PeriodType; date: string }): Promise<StatsResponse> {
  const query = new URLSearchParams(params);
  return requestJson<StatsResponse>(`/api/stats?${query.toString()}`);
}

export async function getActivitySuggestions(): Promise<ActivitySuggestion[]> {
  return requestJson<ActivitySuggestion[]>("/api/activity-suggestions");
}

export async function getCategories(): Promise<ActivityCategory[]> {
  return requestJson<ActivityCategory[]>("/api/categories");
}
