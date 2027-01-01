const test = require("node:test");
const assert = require("node:assert/strict");
const restrictAdminActions = require("../middleware/restrictAdminActions");

const runMiddleware = (role) => {
  let statusCode;
  let responseBody;
  let nextCalled = false;
  const req = { user: { role } };
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    }
  };

  restrictAdminActions(req, res, () => {
    nextCalled = true;
  });

  return { statusCode, responseBody, nextCalled };
};

test("blocks Admin mutations outside community creation and Community Head assignment", () => {
  const result = runMiddleware("ADMIN");

  assert.equal(result.statusCode, 403);
  assert.equal(result.responseBody.success, false);
  assert.match(result.responseBody.message, /only create communities and assign Community Heads/i);
  assert.equal(result.nextCalled, false);
});

test("allows non-Admin roles to continue through the middleware", () => {
  const result = runMiddleware("COMMUNITY_HEAD");

  assert.equal(result.statusCode, undefined);
  assert.equal(result.responseBody, undefined);
  assert.equal(result.nextCalled, true);
});
