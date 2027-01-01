const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const toDateString = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const toMinutes = (time) => {
  if (typeof time !== "string" || !TIME_PATTERN.test(time)) return null;
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const hasBookingConflict = (bookings, startMinute, endMinute) =>
  bookings.some((booking) =>
    booking.status === "CONFIRMED" &&
    (Array.isArray(startMinute)
      ? startMinute.some((slot) =>
        booking.startMinute < slot.endMinute && booking.endMinute > slot.startMinute
      )
      : booking.startMinute < endMinute && booking.endMinute > startMinute)
  );

const validateBookingInput = (input = {}, now = new Date()) => {
  const { bookingDate, inTime, outTime } = input || {};
  const offsetValue = input?.timeZoneOffsetMinutes;
  const timeZoneOffsetMinutes = offsetValue === undefined ? null : Number(offsetValue);
  if (timeZoneOffsetMinutes !== null &&
    (!Number.isInteger(timeZoneOffsetMinutes) || Math.abs(timeZoneOffsetMinutes) > 840)) {
    return { error: "Time zone offset is invalid." };
  }
  if (typeof bookingDate !== "string" || !DATE_PATTERN.test(bookingDate)) {
    return { error: "Booking date must use YYYY-MM-DD format." };
  }

  const parsedDate = new Date(`${bookingDate}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== bookingDate) {
    return { error: "Booking date is invalid." };
  }

  const localNow = timeZoneOffsetMinutes === null
    ? now
    : new Date(now.getTime() - timeZoneOffsetMinutes * 60_000);
  const today = timeZoneOffsetMinutes === null
    ? toDateString(localNow)
    : `${localNow.getUTCFullYear()}-${String(localNow.getUTCMonth() + 1).padStart(2, "0")}-${String(localNow.getUTCDate()).padStart(2, "0")}`;
  if (bookingDate < today) {
    return { error: "Bookings cannot be made for a past date." };
  }

  const startMinute = toMinutes(inTime);
  const endMinute = toMinutes(outTime);
  if (startMinute === null || endMinute === null) {
    return { error: "Start and end times must use 24-hour HH:mm format." };
  }
  if (endMinute <= startMinute) {
    return { error: "End time must be later than start time on the same date." };
  }
  const currentMinute = timeZoneOffsetMinutes === null
    ? localNow.getHours() * 60 + localNow.getMinutes()
    : localNow.getUTCHours() * 60 + localNow.getUTCMinutes();
  if (bookingDate === today && startMinute <= currentMinute) {
    return { error: "Bookings must start in the future." };
  }

  return { startMinute, endMinute };
};

const normalizeBookingSlots = (input = {}, now = new Date()) => {
  const bookingDate = input?.bookingDate;
  const requestedSlots = Array.isArray(input?.slots)
    ? input.slots
    : [{ inTime: input?.inTime, outTime: input?.outTime }];

  if (!requestedSlots.length || requestedSlots.length > 24) {
    return { error: "Select between 1 and 24 time slots." };
  }

  const slots = [];
  for (const slot of requestedSlots) {
    const validation = validateBookingInput({
      bookingDate,
      inTime: slot?.inTime,
      outTime: slot?.outTime,
      timeZoneOffsetMinutes: input?.timeZoneOffsetMinutes
    }, now);
    if (validation.error) return validation;
    slots.push({
      inTime: slot.inTime,
      outTime: slot.outTime,
      startMinute: validation.startMinute,
      endMinute: validation.endMinute
    });
  }

  slots.sort((first, second) => first.startMinute - second.startMinute);
  for (let index = 1; index < slots.length; index += 1) {
    if (slots[index].startMinute < slots[index - 1].endMinute) {
      return { error: "Selected time slots cannot overlap." };
    }
  }

  return { slots };
};

module.exports = {
  toMinutes,
  hasBookingConflict,
  normalizeBookingSlots,
  validateBookingInput
};
