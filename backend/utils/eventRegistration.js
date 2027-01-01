const { getEventStatus } = require("./eventLifecycle");

const isRegisteredForEvent = (event, residentId, hasRegistrationRecord = false) => {
  if (hasRegistrationRecord) return true;
  const normalizedResidentId = (residentId?._id || residentId || "").toString();
  return Boolean(normalizedResidentId) && (event.attendees || []).some(
    (attendee) => (attendee?._id || attendee || "").toString() === normalizedResidentId
  );
};

const canUploadEventMemory = (event, user, hasRegistrationRecord, now = new Date()) =>
  ["USER", "COMMUNITY_HEAD", "BLOCK_MANAGER"].includes(user?.role) &&
  getEventStatus(event, now) === "COMPLETED" &&
  isRegisteredForEvent(event, user?._id, hasRegistrationRecord);

module.exports = { isRegisteredForEvent, canUploadEventMemory };
