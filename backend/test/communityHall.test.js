const test = require("node:test");
const assert = require("node:assert/strict");
const CommunityHall = require("../models/CommunityHall");

test("small community halls require capacity 500", async () => {
  const hall = new CommunityHall({
    name: "Block A Small Hall",
    location: "Block A",
    capacity: 499,
    hallType: "SMALL",
    community: "Example Community"
  });
  await assert.rejects(hall.validate(), /capacity of 500/i);
});

test("big hall capacity remains configurable", async () => {
  const hall = new CommunityHall({
    name: "Block A Big Hall",
    location: "Block A",
    capacity: 800,
    hallType: "BIG",
    community: "Example Community"
  });
  await assert.doesNotReject(hall.validate());
});
