import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatMinuteToTime, parseTimeToMinute } from "./time.js";

describe("time utilities", () => {
  it("parses HH:mm into minutes", () => {
    assert.equal(parseTimeToMinute("00:00"), 0);
    assert.equal(parseTimeToMinute("01:30"), 90);
    assert.equal(parseTimeToMinute("23:59"), 1439);
    assert.equal(parseTimeToMinute("24:00"), 1440);
  });

  it("formats minutes into HH:mm", () => {
    assert.equal(formatMinuteToTime(0), "00:00");
    assert.equal(formatMinuteToTime(90), "01:30");
    assert.equal(formatMinuteToTime(1439), "23:59");
    assert.equal(formatMinuteToTime(1440), "24:00");
  });

  it("rejects invalid times", () => {
    assert.throws(() => parseTimeToMinute("24:01"));
    assert.throws(() => parseTimeToMinute("9:00"));
    assert.throws(() => formatMinuteToTime(1441));
  });
});
