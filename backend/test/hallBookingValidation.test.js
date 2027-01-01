const test = require("node:test");
const assert = require("node:assert/strict");
const {
  hasBookingConflict,
  normalizeBookingSlots,
  validateBookingInput
} = require("../utils/hallBookingValidation");

test("accepts valid future same-day booking intervals", () => {
  const now = new Date(2026, 5, 10, 8, 0);
  assert.deepEqual(
    validateBookingInput(
      { bookingDate: "2026-06-10", inTime: "09:00", outTime: "10:30" },
      now
    ),
    { startMinute: 540, endMinute: 630 }
  );
});

test("validates exact custom ranges using the resident's local time zone", () => {
  const now = new Date("2026-06-10T13:00:00.000Z");
  const result = validateBookingInput({
    bookingDate: "2026-06-10",
    inTime: "19:15",
    outTime: "21:45",
    timeZoneOffsetMinutes: -330
  }, now);
  assert.deepEqual(result, { startMinute: 1155, endMinute: 1305 });
});

test("rejects invalid dates, past dates, and past start times", () => {
  const now = new Date(2026, 5, 10, 8, 0);
  assert.match(
    validateBookingInput(
      { bookingDate: "2026-02-30", inTime: "09:00", outTime: "10:00" },
      now
    ).error,
    /date/i
  );
  assert.match(
    validateBookingInput(
      { bookingDate: "2026-06-09", inTime: "09:00", outTime: "10:00" },
      now
    ).error,
    /past date/i
  );
  assert.match(
    validateBookingInput(
      { bookingDate: "2026-06-10", inTime: "08:00", outTime: "10:00" },
      now
    ).error,
    /future/i
  );
});

test("rejects malformed and overlapping-order time ranges", () => {
  const now = new Date(2026, 5, 10, 8, 0);
  assert.match(
    validateBookingInput(
      { bookingDate: "2026-06-11", inTime: "25:00", outTime: "26:00" },
      now
    ).error,
    /24-hour/i
  );
  assert.match(
    validateBookingInput(
      { bookingDate: "2026-06-11", inTime: "11:00", outTime: "11:00" },
      now
    ).error,
    /later/i
  );
});

test("detects partial overlaps but allows adjacent and cancelled slots", () => {
  const existing = [
    { startMinute: 540, endMinute: 600, status: "CONFIRMED" },
    { startMinute: 600, endMinute: 660, status: "CANCELLED" }
  ];
  assert.equal(hasBookingConflict(existing, 570, 630), true);
  assert.equal(hasBookingConflict(existing, 600, 630), false);
  assert.equal(hasBookingConflict(existing, 660, 720), false);
});

test("normalizes multiple adjacent slots and rejects overlapping selections", () => {
  const now = new Date(2026, 5, 10, 8, 0);
  const valid = normalizeBookingSlots({
    bookingDate: "2026-06-11",
    slots: [
      { inTime: "10:00", outTime: "11:00" },
      { inTime: "09:00", outTime: "10:00" }
    ]
  }, now);
  assert.equal(valid.slots.length, 2);
  assert.equal(valid.slots[0].inTime, "09:00");

  const invalid = normalizeBookingSlots({
    bookingDate: "2026-06-11",
    slots: [
      { inTime: "09:00", outTime: "10:30" },
      { inTime: "10:00", outTime: "11:00" }
    ]
  }, now);
  assert.match(invalid.error, /cannot overlap/i);
});

test("rejects a batch if any selected slot is already booked", () => {
  const existing = [{ startMinute: 600, endMinute: 660, status: "CONFIRMED" }];
  const requested = [
    { startMinute: 540, endMinute: 600 },
    { startMinute: 630, endMinute: 690 }
  ];
  assert.equal(hasBookingConflict(existing, requested), true);
});
