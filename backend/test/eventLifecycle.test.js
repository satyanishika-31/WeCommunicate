const test = require("node:test");
const assert = require("node:assert/strict");
const { getEventSchedule, getEventStatus } = require("../utils/eventLifecycle");

test("classifies scheduled events as upcoming, live, and completed", () => {
  const event = {
    startAt: new Date("2026-10-08T18:30:00.000Z"),
    endAt: new Date("2026-10-08T22:30:00.000Z")
  };
  assert.equal(getEventStatus(event, new Date("2026-10-08T18:29:59.000Z")), "UPCOMING");
  assert.equal(getEventStatus(event, new Date("2026-10-08T18:30:00.000Z")), "LIVE");
  assert.equal(getEventStatus(event, new Date("2026-10-08T22:30:00.000Z")), "COMPLETED");
});

test("derives the lifecycle of legacy events from their date and time text", () => {
  const event = {
    date: new Date("2026-10-08T00:00:00.000Z"),
    time: "06:30 PM - 10:30 PM"
  };
  const { startAt, endAt } = getEventSchedule(event);
  assert.equal(startAt.getHours(), 18);
  assert.equal(startAt.getMinutes(), 30);
  assert.equal(endAt.getHours(), 22);
  assert.equal(endAt.getMinutes(), 30);
});

test("legacy events without an end time complete by the end of their event date", () => {
  const event = {
    date: new Date("2026-10-08T00:00:00.000Z"),
    time: "06:30 PM Onwards"
  };
  assert.equal(getEventStatus(event, new Date(2026, 9, 8, 23, 59, 59, 999)), "LIVE");
  assert.equal(getEventStatus(event, new Date(2026, 9, 9, 0, 0, 0, 0)), "COMPLETED");
});
