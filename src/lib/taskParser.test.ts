import { test } from "node:test";
import assert from "node:assert/strict";
import dayjs from "dayjs";
import { parseTaskInput } from "./taskParser.ts";

test("tomorrow advances the local date across a year boundary", (t) => {
  const now = dayjs("2026-12-31T23:55");
  t.mock.timers.enable({ apis: ["Date"], now: now.valueOf() });
  assert.deepEqual(parseTaskInput("gym tomorrow 7am"), {
    title: "gym", date: now.add(1, "day").format("YYYY-MM-DD"), time: "07:00",
  });
});

test("a bare weekday means its next occurrence, even on that weekday", (t) => {
  const thursday = dayjs("2026-12-31T12:00");
  t.mock.timers.enable({ apis: ["Date"], now: thursday.valueOf() });
  const friday = thursday.add(1, "day");
  assert.deepEqual(parseTaskInput("submit report friday"), {
    title: "submit report", date: friday.format("YYYY-MM-DD"),
  });
  t.mock.timers.setTime(friday.valueOf());
  assert.deepEqual(parseTaskInput("submit report friday"), {
    title: "submit report", date: friday.add(7, "day").format("YYYY-MM-DD"),
  });
});

test("noon and midnight use different 24-hour times", () => {
  assert.deepEqual(parseTaskInput("lunch at 12pm"), { title: "lunch", time: "12:00" });
  assert.deepEqual(parseTaskInput("backup at 12am"), { title: "backup", time: "00:00" });
});

test("a 24-hour time can appear before the title", () => {
  assert.deepEqual(parseTaskInput("19:30 call home"), { title: "call home", time: "19:30" });
});

test("a duration gives a time range that can cross midnight", () => {
  assert.deepEqual(parseTaskInput("read 11:45pm for 30min"), {
    title: "read", time: "23:45", endTime: "00:15",
  });
});

test("removing a priority in the middle leaves a clean title", () => {
  assert.deepEqual(parseTaskInput("send urgent invoice"), { title: "send invoice", priority: 1 });
});

test("a location stops before the time", () => {
  assert.deepEqual(parseTaskInput("train at the gym 7am"), {
    title: "train", location: "the gym", time: "07:00",
  });
});

test("every monday sets weekly recurrence without a one-off date", () => {
  assert.deepEqual(parseTaskInput("plan meals every monday"), {
    title: "plan meals", recurring: { frequency: "weekly", weekdays: [1] },
  });
});

test("plain text yields only a trimmed title", () => {
  assert.deepEqual(parseTaskInput("  buy groceries  "), { title: "buy groceries" });
});
