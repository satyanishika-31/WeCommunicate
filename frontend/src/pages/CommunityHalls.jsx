import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, CalendarDays, CheckCircle2, Clock3, Users } from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Header from '../components/layout/Header';
import HallCalendar from '../components/halls/HallCalendar';
import { hallService } from '../api/services';
import { useAuth } from '../context/AuthContext';
import Logo from '../components/common/Logo';

const localDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
const initialDate = localDateKey(new Date());
const initialClock = new Date();
const minuteOfDay = (time) => {
  if (!/^\d{2}:\d{2}$/.test(time || '')) return Number.NaN;
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const CommunityHalls = () => {
  const { user } = useAuth();
  const [communities, setCommunities] = useState([]);
  const [community, setCommunity] = useState(user?.community || '');
  const [halls, setHalls] = useState([]);
  const [selectedHallId, setSelectedHallId] = useState('');
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [month, setMonth] = useState(initialDate.slice(0, 7));
  const [availability, setAvailability] = useState([]);
  const [selectedSlots, setSelectedSlots] = useState([]);
  const [slotInTime, setSlotInTime] = useState('18:00');
  const [slotOutTime, setSlotOutTime] = useState('19:00');
  const [clock, setClock] = useState(initialClock);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const selectedHall = halls.find((hall) => hall._id === selectedHallId);
  const unavailableSlots = useMemo(
    () => availability.find((day) => day.bookingDate === selectedDate)?.slots || [],
    [availability, selectedDate]
  );
  const currentDay = localDateKey(clock);
  const currentMinute = clock.getHours() * 60 + clock.getMinutes();
  const canBook = user?.role === 'USER';
  const guestMode = !user;
  const slotStartMinute = minuteOfDay(slotInTime);
  const slotEndMinute = minuteOfDay(slotOutTime);
  const validSlotRange = Number.isInteger(slotStartMinute) &&
    Number.isInteger(slotEndMinute) && slotEndMinute > slotStartMinute;
  const slotIsPast = selectedDate < currentDay ||
    (selectedDate === currentDay && slotStartMinute <= currentMinute);
  const slotIsBooked = validSlotRange && unavailableSlots.some(
    (slot) => slotInTime < slot.outTime && slotOutTime > slot.inTime
  );
  const slotOverlapsSelection = validSlotRange && selectedSlots.some(
    (slot) => slotInTime < slot.outTime && slotOutTime > slot.inTime
  );
  const canAddSlot = validSlotRange && !slotIsPast && !slotIsBooked &&
    !slotOverlapsSelection && selectedSlots.length < 24;

  useEffect(() => {
    if (user || communities.length) return;
    hallService.getCommunities()
      .then(setCommunities)
      .catch((err) => setError(err.response?.data?.message || 'Could not load communities.'));
  }, [user, communities.length]);

  useEffect(() => {
    if (!community) return;
    hallService.getAll(community)
      .then((nextHalls) => {
        setHalls(nextHalls);
        setSelectedHallId((currentId) =>
          nextHalls.some((hall) => hall._id === currentId) ? currentId : nextHalls[0]?._id || ''
        );
      })
      .catch((err) => setError(err.response?.data?.message || 'Could not load community halls.'))
      .finally(() => setLoading(false));
  }, [community]);

  useEffect(() => {
    if (!selectedHallId) return;
    hallService.getAvailability(selectedHallId, month)
      .then(setAvailability)
      .catch((err) => setError(err.response?.data?.message || 'Could not load hall availability.'));
  }, [selectedHallId, month]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const moveMonth = (offset) => {
    const [year, monthNumber] = month.split('-').map(Number);
    const nextMonth = new Date(year, monthNumber - 1 + offset, 1);
    setMonth(localDateKey(nextMonth).slice(0, 7));
  };

  const chooseDate = (date) => {
    setSelectedDate(date);
    setMonth(date.slice(0, 7));
    setSelectedSlots([]);
    setNotice('');
  };

  const addTimeSlot = () => {
    if (!validSlotRange) {
      setError('Choose an end time later than the start time.');
      return;
    }
    if (slotIsPast) {
      setError('Choose a future time slot.');
      return;
    }
    if (slotIsBooked || slotOverlapsSelection) {
      setError('That time overlaps another confirmed or selected slot.');
      return;
    }
    if (selectedSlots.length >= 24) {
      setError('You can add up to 24 time ranges for one booking.');
      return;
    }
    setSelectedSlots((current) => [
      ...current,
      { inTime: slotInTime, outTime: slotOutTime },
    ].sort((first, second) => first.inTime.localeCompare(second.inTime)));
    setError('');
    setNotice('');
  };

  const submitBooking = async (event) => {
    event.preventDefault();
    if (!selectedHall || !canBook || !selectedSlots.length) return;
    setSubmitting(true);
    setNotice('');
    setError('');
    try {
      const result = await hallService.book(selectedHall._id, {
        bookingDate: selectedDate,
        slots: selectedSlots.map(({ inTime, outTime }) => ({ inTime, outTime })),
        timeZoneOffsetMinutes: new Date(`${selectedDate}T${selectedSlots[0].inTime}`).getTimezoneOffset(),
      });
      setNotice(result.message || 'Booking confirmed.');
      setSelectedSlots([]);
      const nextAvailability = await hallService.getAvailability(selectedHall._id, month);
      setAvailability(nextAvailability);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not confirm the booking.');
      if (err.response?.status === 409) {
        setSelectedSlots([]);
        hallService.getAvailability(selectedHall._id, month).then(setAvailability);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const content = (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 rounded-3xl bg-gradient-to-r from-[#542612] to-[#75432B] p-6 text-white shadow-lg sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15"><Building2 className="h-6 w-6" /></div>
          <div>
            <h1 className="font-serif text-2xl font-bold sm:text-3xl">Community halls</h1>
            <p className="mt-1 text-sm text-white/75">Check availability and reserve a time directly.</p>
          </div>
        </div>
        {canBook && (
          <Link to="/my-hall-bookings" className="inline-flex items-center gap-2 self-start rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#542612] sm:self-auto">
            My bookings <ArrowRight className="h-4 w-4" />
          </Link>
        )}
        {user?.role === 'COMMUNITY_HEAD' && (
          <div className="flex flex-wrap gap-2">
            <Link to="/hall-management" className="inline-flex items-center gap-2 self-start rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#542612]">
              Manage community & halls <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/hall-booking-records" className="inline-flex items-center gap-2 self-start rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#542612]">
              Booking records <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>

      {guestMode && (
        <div className="rounded-2xl border border-[#542612]/10 bg-white p-4">
          <label htmlFor="community-select" className="mb-2 block text-sm font-bold">Choose a community</label>
          <select
            id="community-select"
            value={community}
            onChange={(event) => {
              const nextCommunity = event.target.value;
              if (nextCommunity !== community) {
                setCommunity(nextCommunity);
                setLoading(Boolean(nextCommunity));
                setError('');
                setHalls([]);
                setSelectedHallId('');
              }
            }}
            className="w-full rounded-xl border border-[#542612]/20 bg-white px-3 py-2.5 text-sm sm:max-w-md"
          >
            <option value="">Select community</option>
            {communities.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </div>
      )}

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800"><CheckCircle2 className="h-4 w-4" />{notice}</div>}

      {loading && community ? (
        <div className="rounded-3xl bg-white p-10 text-center text-sm text-[#542612]/60">Loading halls…</div>
      ) : !community ? (
        <div className="rounded-3xl border border-dashed border-[#542612]/20 bg-white p-10 text-center">
          <Building2 className="mx-auto h-8 w-8 text-[#542612]/40" />
          <h2 className="mt-3 font-serif text-xl font-bold">Choose a community</h2>
          <p className="mt-1 text-sm text-[#542612]/60">Select a community to see its halls and availability.</p>
        </div>
      ) : halls.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#542612]/20 bg-white p-10 text-center">
          <Building2 className="mx-auto h-8 w-8 text-[#542612]/40" />
          <h2 className="mt-3 font-serif text-xl font-bold">No active halls yet</h2>
          <p className="mt-1 text-sm text-[#542612]/60">There are no halls available for this community.</p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
          <section className="space-y-3">
            <h2 className="font-serif text-xl font-bold">Available halls</h2>
            {halls.map((hall) => (
              <button
                type="button"
                key={hall._id}
                onClick={() => { setSelectedHallId(hall._id); setSelectedSlots([]); setNotice(''); }}
                className={`w-full overflow-hidden rounded-2xl border bg-white text-left shadow-sm transition ${
                  hall._id === selectedHallId ? 'border-[#542612] ring-2 ring-[#542612]/10' : 'border-[#542612]/10 hover:border-[#542612]/30'
                }`}
              >
                {hall.images?.[0] ? (
                  <img src={hall.images[0]} alt={hall.name} className="h-40 w-full object-cover" />
                ) : (
                  <div className="flex h-32 items-center justify-center bg-[#F7F0DF] text-[#542612]/50"><Building2 className="h-9 w-9" /></div>
                )}
                <div className="p-4">
                  <h3 className="font-serif text-lg font-bold">{hall.name}</h3>
                  <p className="mt-1 text-sm text-[#542612]/65">{hall.location}</p>
                  {hall.block && <p className="mt-1 text-xs font-semibold text-[#542612]/60">{hall.block.name || hall.block.blockNumber} · {hall.hallType === 'SMALL' ? 'Small community hall' : 'Big community hall'}</p>}
                  <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#542612]/70"><Users className="h-3.5 w-3.5" /> Capacity {hall.capacity}</span>
                </div>
              </button>
            ))}
          </section>

          {selectedHall && (
            <section className="space-y-4">
              <div className="rounded-2xl bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-xl font-bold">{selectedHall.name}</h2>
                    <p className="mt-1 text-sm text-[#542612]/65">{selectedHall.location} · Capacity {selectedHall.capacity}</p>
                  </div>
                  <CalendarDays className="h-5 w-5 shrink-0 text-[#542612]" />
                </div>
                <HallCalendar
                  month={month}
                  selectedDate={selectedDate}
                  availability={availability}
                  onMonthChange={moveMonth}
                  onSelectDate={chooseDate}
                />
              </div>

              <div className="rounded-2xl border border-[#542612]/10 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-4 flex items-center gap-2">
                  <Clock3 className="h-4 w-4 text-[#542612]" />
                  <h3 className="font-serif text-lg font-bold">Choose exact booking times</h3>
                  <span className="ml-auto text-xs text-[#542612]/60">{selectedDate}</span>
                </div>
                {unavailableSlots.length > 0 && (
                  <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3">
                    <p className="text-xs font-bold text-red-800">Unavailable times on this date</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {unavailableSlots.map((slot) => (
                        <span key={`${slot.inTime}-${slot.outTime}`} className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700">
                          {slot.inTime}–{slot.outTime}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                  <label className="block text-xs font-bold text-[#542612]">
                    In-time
                    <input
                      type="time"
                      value={slotInTime}
                      onChange={(event) => { setSlotInTime(event.target.value); setError(''); }}
                      className="mt-1.5 w-full rounded-xl border border-[#542612]/20 bg-white px-3 py-2.5 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-bold text-[#542612]">
                    Out-time
                    <input
                      type="time"
                      value={slotOutTime}
                      onChange={(event) => { setSlotOutTime(event.target.value); setError(''); }}
                      className="mt-1.5 w-full rounded-xl border border-[#542612]/20 bg-white px-3 py-2.5 text-sm"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={addTimeSlot}
                    disabled={!canAddSlot || submitting}
                    className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Add time range
                  </button>
                </div>
                {validSlotRange && slotIsBooked && (
                  <p className="mt-2 text-xs font-semibold text-red-700">This time range overlaps an unavailable reservation.</p>
                )}
                {validSlotRange && slotIsPast && (
                  <p className="mt-2 text-xs font-semibold text-red-700">Choose a future time range.</p>
                )}
                {validSlotRange && slotOverlapsSelection && (
                  <p className="mt-2 text-xs font-semibold text-red-700">This range overlaps one you have already selected.</p>
                )}
                {slotInTime && slotOutTime && !validSlotRange && (
                  <p className="mt-2 text-xs font-semibold text-red-700">The out-time must be later than the in-time.</p>
                )}
                {canAddSlot && (
                  <p className="mt-2 text-xs font-semibold text-emerald-700">This exact time range is available.</p>
                )}
                {selectedSlots.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-2 text-xs font-bold text-[#542612]">Selected time ranges</p>
                    <div className="flex flex-wrap gap-2">
                      {selectedSlots.map((slot) => (
                        <button
                          key={`${slot.inTime}-${slot.outTime}`}
                          type="button"
                          onClick={() => setSelectedSlots((current) => current.filter(
                            (item) => item.inTime !== slot.inTime || item.outTime !== slot.outTime
                          ))}
                          className="rounded-xl border border-[#542612]/20 bg-[#F7F0DF] px-3 py-2 text-xs font-bold text-[#542612] hover:border-red-400"
                          aria-label={`Remove ${slot.inTime} to ${slot.outTime}`}
                        >
                          {slot.inTime}–{slot.outTime} ×
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="mt-4">
                  {canBook ? (
                    <button type="button" onClick={submitBooking} disabled={submitting || !selectedSlots.length} className="w-full rounded-xl bg-[#542612] px-4 py-3 text-sm font-bold text-white hover:bg-[#63351E] disabled:cursor-not-allowed disabled:opacity-50">
                      {submitting ? 'Confirming…' : `Book ${selectedSlots.length} ${selectedSlots.length === 1 ? 'slot' : 'slots'}`}
                    </button>
                  ) : user ? (
                    <p className="rounded-xl bg-[#F7F0DF] px-3 py-2.5 text-xs text-[#542612]/75">Only residents can create bookings.</p>
                  ) : (
                    <Link to="/login" className="flex w-full items-center justify-center rounded-xl bg-[#542612] px-4 py-3 text-sm font-bold text-white">Sign in as a resident to book</Link>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );

  if (!user) {
    return (
      <div className="min-h-screen bg-[#EFEAD9] px-4 py-5 text-[#542612] sm:px-8">
        <header className="mx-auto mb-8 flex max-w-7xl items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-serif font-bold"><Logo className="h-8 w-8" />We Communicate</Link>
          <Link to="/login" className="rounded-xl bg-[#542612] px-4 py-2 text-sm font-bold text-white">Sign in</Link>
        </header>
        {content}
      </div>
    );
  }

  return <PageContainer><Header />{content}</PageContainer>;
};

export default CommunityHalls;
