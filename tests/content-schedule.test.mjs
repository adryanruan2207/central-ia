import test from "node:test";
import assert from "node:assert/strict";
import { getBrazilianContentDateKey, getBrazilianContentSlots, getNextContentSlot } from "../worker/src/content-schedule.js";

test("the nine daily content slots preserve the agreed three-per-platform schedule", () => {
  assert.deepEqual(getBrazilianContentSlots(), {
    instagram: ["09:00", "14:00", "20:00"],
    tiktok: ["10:00", "16:00", "21:00"],
    youtube_shorts: ["11:00", "17:00", "19:00"]
  });
});

test("campaign day follows the São Paulo calendar, not UTC midnight", () => {
  assert.equal(getBrazilianContentDateKey(new Date("2026-12-03T01:00:00.000Z")), "2026-12-02");
});

test("next slots are converted from São Paulo local time to UTC correctly", () => {
  const beforeMorningSlots = new Date("2026-12-02T11:00:00.000Z");
  assert.equal(getNextContentSlot("instagram", 1, beforeMorningSlots), "2026-12-02T12:00:00.000Z");
  assert.equal(getNextContentSlot("tiktok", 1, beforeMorningSlots), "2026-12-02T13:00:00.000Z");
  assert.equal(getNextContentSlot("youtube_shorts", 1, beforeMorningSlots), "2026-12-02T14:00:00.000Z");
});

test("a slot already passed is assigned to the next São Paulo calendar day", () => {
  assert.equal(
    getNextContentSlot("instagram", 1, new Date("2026-12-02T12:30:00.000Z")),
    "2026-12-03T12:00:00.000Z"
  );
});

test("invalid platforms, variations, and dates are rejected", () => {
  assert.throws(() => getNextContentSlot("facebook", 1), TypeError);
  assert.throws(() => getNextContentSlot("instagram", 4), TypeError);
  assert.throws(() => getNextContentSlot("instagram", 1, new Date("invalid")), TypeError);
});
