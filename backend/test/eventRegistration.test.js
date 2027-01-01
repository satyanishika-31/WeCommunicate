const test = require("node:test");
const assert = require("node:assert/strict");
const { isRegisteredForEvent, canUploadEventMemory } = require("../utils/eventRegistration");

test("recognizes stored registration records and legacy Event attendee IDs", () => {
  const event = { attendees: ["resident-1"] };

  assert.equal(isRegisteredForEvent(event, "resident-1"), true);
  assert.equal(isRegisteredForEvent({ attendees: [] }, "resident-1", true), true);
});

test("does not treat an unrelated resident as registered", () => {
  assert.equal(
    isRegisteredForEvent({ attendees: ["resident-1"] }, "resident-2"),
    false
  );
});

test("allows memory uploads only for registered residents after event completion", () => {
  const event = {
    startAt: new Date("2026-10-08T18:30:00.000Z"),
    endAt: new Date("2026-10-08T22:30:00.000Z"),
    attendees: ["resident-1"]
  };
  const resident = { _id: "resident-1", role: "USER" };
  const nonRegistrant = { _id: "resident-2", role: "USER" };
  const administrator = { _id: "resident-1", role: "ADMIN" };
  const completedAt = new Date("2026-10-08T22:30:00.000Z");
  const beforeCompletion = new Date("2026-10-08T22:29:59.000Z");

  assert.equal(canUploadEventMemory(event, resident, false, completedAt), true);
  assert.equal(canUploadEventMemory(event, nonRegistrant, false, completedAt), false);
  assert.equal(canUploadEventMemory(event, resident, false, beforeCompletion), false);
  assert.equal(canUploadEventMemory(event, administrator, false, completedAt), false);
});
