const test = require("node:test");
const assert = require("node:assert/strict");
const EventRegistration = require("../models/EventRegistration");
const EventAttendance = require("../models/EventAttendance");
const EventMemory = require("../models/EventMemory");

const hasUniquePairIndex = (model) => model.schema.indexes().some(([keys, options]) => (
  keys.event === 1 && keys.resident === 1 && options.unique === true
));

test("registrations and attendance have unique event/resident indexes", () => {
  assert.equal(hasUniquePairIndex(EventRegistration), true);
  assert.equal(hasUniquePairIndex(EventAttendance), true);
});

test("event memories reject the same content from one resident twice", () => {
  const checksumIndex = EventMemory.schema.indexes().find(([keys, options]) => (
    keys.checksum === 1 && options.unique === true
  ));
  assert.ok(checksumIndex);
  assert.equal(checksumIndex[1].partialFilterExpression.checksum.$type, "string");
});
