const parseTime = (value) => {
  if (typeof value !== "string") return null;
  const text = value.trim();
  const twelveHour = text.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (twelveHour) {
    let hour = Number(twelveHour[1]) % 12;
    if (twelveHour[3].toUpperCase() === "PM") hour += 12;
    return { hour, minute: Number(twelveHour[2]) };
  }
  const twentyFourHour = text.match(/(?:^|\s)([01]?\d|2[0-3]):([0-5]\d)(?:\s|$)/);
  if (!twentyFourHour) return null;
  return { hour: Number(twentyFourHour[1]), minute: Number(twentyFourHour[2]) };
};

const getEventSchedule = (event) => {
  const startAt = event.startAt ? new Date(event.startAt) : null;
  const endAt = event.endAt ? new Date(event.endAt) : null;
  if (startAt && !Number.isNaN(startAt.getTime())) {
    return {
      startAt,
      endAt: endAt && !Number.isNaN(endAt.getTime()) ? endAt : null
    };
  }

  const date = event.date ? new Date(event.date) : null;
  if (!date || Number.isNaN(date.getTime())) return { startAt: null, endAt: null };

  const times = typeof event.time === "string"
    ? event.time.match(/\b\d{1,2}:\d{2}\s*(?:AM|PM)\b|\b(?:[01]?\d|2[0-3]):[0-5]\d(?!\s*(?:AM|PM)\b)\b/gi) || []
    : [];
  const startTime = parseTime(times[0]);
  const endTime = parseTime(times[1]);
  const legacyStart = new Date(date);
  if (startTime) legacyStart.setHours(startTime.hour, startTime.minute, 0, 0);

  let legacyEnd = null;
  if (endTime) {
    legacyEnd = new Date(date);
    legacyEnd.setHours(endTime.hour, endTime.minute, 0, 0);
    if (legacyEnd <= legacyStart) legacyEnd.setDate(legacyEnd.getDate() + 1);
  } else {
    legacyEnd = new Date(date);
    legacyEnd.setDate(legacyEnd.getDate() + 1);
    legacyEnd.setHours(0, 0, 0, 0);
  }

  return { startAt: legacyStart, endAt: legacyEnd };
};

const getEventStatus = (event, now = new Date()) => {
  const { startAt, endAt } = getEventSchedule(event);
  if (!startAt || now < startAt) return "UPCOMING";
  if (endAt && now >= endAt) return "COMPLETED";
  return "LIVE";
};

module.exports = { getEventSchedule, getEventStatus };
