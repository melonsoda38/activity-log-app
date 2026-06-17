import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateSleepMinutes } from "./sleep.js";

describe("sleep utilities", () => {
  it("calculates sleep minutes from the previous bedtime date to wake date", () => {
    assert.equal(
      calculateSleepMinutes({
        bedDate: "2026-06-03",
        wakeDate: "2026-06-04",
        bedtimeMinute: 1410,
        wakeMinute: 430
      }),
      460
    );
  });

  it("calculates same-day sleep minutes", () => {
    assert.equal(
      calculateSleepMinutes({
        bedDate: "2026-06-04",
        wakeDate: "2026-06-04",
        bedtimeMinute: 60,
        wakeMinute: 480
      }),
      420
    );
  });


  it("calculates sleep minutes from 48:00 bedtime to two-days-later wake", () => {
    assert.equal(
      calculateSleepMinutes({
        bedDate: "2026-06-10",
        wakeDate: "2026-06-12",
        bedtimeMinute: 2880,
        wakeMinute: 420
      }),
      420
    );
  });

  it("calculates sleep minutes from 25:00 bedtime to next-day wake", () => {
    assert.equal(
      calculateSleepMinutes({
        bedDate: "2026-06-10",
        wakeDate: "2026-06-11",
        bedtimeMinute: 1500,
        wakeMinute: 420
      }),
      360
    );
  });

  it("allows sleep gaps longer than 24 hours", () => {
    assert.equal(
      calculateSleepMinutes({
        bedDate: "2026-06-02",
        wakeDate: "2026-06-04",
        bedtimeMinute: 1410,
        wakeMinute: 430
      }),
      1900
    );
  });

  it("rejects wake date/time before bedtime", () => {
    assert.throws(() =>
      calculateSleepMinutes({
        bedDate: "2026-06-04",
        wakeDate: "2026-06-04",
        bedtimeMinute: 480,
        wakeMinute: 60
      })
    );
  });
});
