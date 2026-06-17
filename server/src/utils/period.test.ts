import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getPeriod, getWholePeriodMinutes } from "./period.js";

describe("period utilities", () => {
  it("calculates Monday-start week periods", () => {
    assert.deepEqual(getPeriod("week", "2026-06-10"), {
      type: "week",
      startDate: "2026-06-08",
      endDate: "2026-06-15",
      totalDays: 7
    });

    assert.deepEqual(getPeriod("week", "2026-06-08"), {
      type: "week",
      startDate: "2026-06-08",
      endDate: "2026-06-15",
      totalDays: 7
    });
  });

  it("calculates month periods", () => {
    assert.deepEqual(getPeriod("month", "2026-02-10"), {
      type: "month",
      startDate: "2026-02-01",
      endDate: "2026-03-01",
      totalDays: 28
    });

    assert.deepEqual(getPeriod("month", "2024-02-10"), {
      type: "month",
      startDate: "2024-02-01",
      endDate: "2024-03-01",
      totalDays: 29
    });
  });

  it("calculates year periods", () => {
    assert.deepEqual(getPeriod("year", "2026-06-10"), {
      type: "year",
      startDate: "2026-01-01",
      endDate: "2027-01-01",
      totalDays: 365
    });
  });

  it("calculates whole period minutes", () => {
    assert.equal(getWholePeriodMinutes({ totalDays: 7 }), 10080);
  });

  it("rejects invalid dates", () => {
    assert.throws(() => getPeriod("week", "2026-02-30"));
    assert.throws(() => getPeriod("week", "2026/02/10"));
  });
});
