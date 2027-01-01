import React, { useCallback, useState, useEffect } from 'react';
import { Calendar, Images, Plus, Upload, X } from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Header from '../components/layout/Header';
import EventCard from '../components/events/EventCard';
import { EventSkeleton } from '../components/common/Skeleton';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import Button from '../components/common/Button';
import EventMemoriesGallery from '../components/events/EventMemoriesGallery';
import { eventService, hallService } from '../api/services';
import { useAuth } from '../context/AuthContext';
import useEventPolling from '../hooks/useEventPolling';

const localDateInput = (value) => [
  value.getFullYear(),
  String(value.getMonth() + 1).padStart(2, '0'),
  String(value.getDate()).padStart(2, '0'),
].join('-');

const Events = () => {
  const { user, role } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSection, setActiveSection] = useState('UPCOMING');
  const [memoriesEventId, setMemoriesEventId] = useState('');
  const [eventsError, setEventsError] = useState('');
  const [createEventOpen, setCreateEventOpen] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => localDateInput(new Date()));
  const [startTime, setStartTime] = useState('18:30');
  const [endTime, setEndTime] = useState('22:30');
  const [venue, setVenue] = useState('Central Community Clubhouse');
  const [posterFile, setPosterFile] = useState(null);
  const [posterPreview, setPosterPreview] = useState('');
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);
  const [hallOptions, setHallOptions] = useState([]);
  const [hallOptionsLoading, setHallOptionsLoading] = useState(false);
  const [hallId, setHallId] = useState('');
  const [hallAvailability, setHallAvailability] = useState([]);
  const selectedHall = hallOptions.find((hall) => hall._id === hallId);
  const selectedHallDay = hallAvailability.find((day) => day.bookingDate === date);
  const hallConflict = selectedHallDay?.slots?.some(
    (slot) => startTime < slot.outTime && endTime > slot.inTime
  ) || false;

  const fetchEvents = async () => {
    try {
      const data = await eventService.getAll();
      setEvents(data || []);
      setEventsError('');
    } catch (err) {
      setEventsError(err.response?.data?.message || 'Could not load community events.');
    } finally {
      setLoading(false);
    }
  };

  const handleEventsUpdated = useCallback((data) => {
    setEvents(data || []);
  }, []);

  useEffect(() => {
    let active = true;
    const loadEvents = async () => {
      try {
        const data = await eventService.getAll();
        if (active) {
          setEvents(data || []);
          setEventsError('');
        }
      } catch (err) {
        if (active) setEventsError(err.response?.data?.message || 'Could not load community events.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadEvents();
    return () => {
      active = false;
    };
  }, []);
  useEventPolling(handleEventsUpdated);

  useEffect(() => {
    if (!hallId) return undefined;
    let active = true;
    hallService.getAvailability(hallId, date.slice(0, 7))
      .then((availability) => {
        if (active) setHallAvailability(availability);
      })
      .catch((err) => {
        if (active) setCreateError(err.response?.data?.message || 'Could not check hall availability.');
      });
    return () => {
      active = false;
    };
  }, [hallId, date]);

  useEffect(() => {
    return () => {
      if (posterPreview) URL.revokeObjectURL(posterPreview);
    };
  }, [posterPreview]);

  const handlePosterChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type || !file.type.startsWith('image/')) {
      alert('Please select a valid image file (JPG, PNG, or WEBP).');
      event.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Image size must be 5MB or smaller.');
      event.target.value = '';
      return;
    }

    if (posterPreview) URL.revokeObjectURL(posterPreview);
    setPosterFile(file);
    setPosterPreview(URL.createObjectURL(file));
    event.target.value = '';
  };

  const removePoster = () => {
    if (posterPreview) URL.revokeObjectURL(posterPreview);
    setPosterFile(null);
    setPosterPreview('');
  };

  const openCreateEvent = async () => {
    setCreateError('');
    setCreateEventOpen(true);
    setHallOptionsLoading(true);
    try {
      setHallOptions(await hallService.getAll(user?.community));
    } catch (err) {
      setCreateError(err.response?.data?.message || 'Could not load community halls.');
    } finally {
      setHallOptionsLoading(false);
    }
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    setCreateError('');

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('description', description.trim());
    formData.append('date', date);
    const eventStart = new Date(`${date}T${startTime}`);
    const eventEnd = new Date(`${date}T${endTime}`);
    if (Number.isNaN(eventStart.getTime()) || Number.isNaN(eventEnd.getTime()) || eventEnd <= eventStart) {
      setCreateError('Event end time must be later than its start time.');
      setCreating(false);
      return;
    }
    if (hallId && hallConflict) {
      setCreateError('This hall is already booked during the selected event time.');
      setCreating(false);
      return;
    }
    formData.append('startAt', eventStart.toISOString());
    formData.append('endAt', eventEnd.toISOString());
    formData.append('startTime', startTime);
    formData.append('endTime', endTime);
    formData.append('timeZoneOffsetMinutes', String(new Date(`${date}T${startTime}`).getTimezoneOffset()));
    formData.append('time', `${startTime} - ${endTime}`);
    formData.append('venue', selectedHall ? `${selectedHall.name} · ${selectedHall.location}` : venue.trim());
    if (hallId) formData.append('hallId', hallId);
    if (user?.block?._id || user?.block) {
      formData.append('block', user?.block?._id || user?.block);
    }
    if (posterFile) {
      formData.append('poster', posterFile);
    }

    try {
      const res = await eventService.create(formData);
      if (res.success) {
        setCreateEventOpen(false);
        setTitle('');
        setDescription('');
        removePoster();
        setHallId('');
        setHallAvailability([]);
        fetchEvents();
      } else {
        setCreateError(res.message || 'Unable to publish event.');
      }
    } catch (err) {
      setCreateError(err.response?.data?.message || err.message || 'Unable to publish event.');
    } finally {
      setCreating(false);
    }
  };

  const filteredEvents = events.filter(
    (e) =>
      !searchQuery ||
      e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.venue.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const eventStatus = (event) => {
    return event.status || 'UPCOMING';
  };
  const sectionEvents = filteredEvents.filter((event) => {
    const status = eventStatus(event);
    if (activeSection === 'UPCOMING') return status === 'UPCOMING';
    if (activeSection === 'LIVE') return status === 'LIVE';
    return status === 'COMPLETED';
  });
  const openEventMemories = (event) => {
    setMemoriesEventId(event?._id || '');
    setActiveSection('MEMORIES');
  };

  return (
    <PageContainer>
      <Header onSearch={(q) => setSearchQuery(q)} />

      <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#542612]/10 text-[#542612] dark:text-[#F7F0DF] flex items-center justify-center border border-[#542612]/20">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-extrabold text-[#542612] dark:text-white tracking-tight">
              Community Events
            </h1>
            <p className="text-sm text-[#542612]/70 dark:text-[#542612]/60">
              Join festive celebrations, meetings, sports matches, and workshops
            </p>
          </div>
        </div>

        {(role === 'COMMUNITY_HEAD' || role === 'BLOCK_MANAGER') && (
          <Button onClick={openCreateEvent} icon={Plus}>
            Host New Event
          </Button>
        )}
      </div>

      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Event sections">
        {[
          ['UPCOMING', 'Upcoming'],
          ['LIVE', 'Live'],
          ['PAST', 'Past'],
          ['MEMORIES', 'Memories'],
        ].map(([section, label]) => (
          <button
            key={section}
            type="button"
            role="tab"
            aria-selected={activeSection === section}
            onClick={() => setActiveSection(section)}
            className={`rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
              activeSection === section
                ? 'bg-[#542612] text-white shadow-sm'
                : 'border border-[#542612]/15 bg-white/70 text-[#542612] hover:bg-white'
            }`}
          >
            {section === 'MEMORIES' && <Images className="mr-1.5 inline h-4 w-4" />}
            {label}
            {section !== 'MEMORIES' && (
              <span className="ml-2 rounded-full bg-white/20 px-2 py-0.5 text-[10px]">
                {filteredEvents.filter((event) => section === 'PAST'
                  ? eventStatus(event) === 'COMPLETED'
                  : eventStatus(event) === section).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {eventsError && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{eventsError}</p>}

      {activeSection === 'MEMORIES' ? (
        <EventMemoriesGallery focusEventId={memoriesEventId} />
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <EventSkeleton />
          <EventSkeleton />
          <EventSkeleton />
        </div>
      ) : sectionEvents.length === 0 ? (
        <EmptyState
          icon={activeSection === 'LIVE' ? Calendar : Images}
          title={activeSection === 'UPCOMING' ? 'No upcoming events' : activeSection === 'LIVE' ? 'No live events right now' : 'No past events yet'}
          description={activeSection === 'UPCOMING'
            ? 'Check back later for upcoming community celebrations and meetings.'
            : activeSection === 'LIVE'
              ? 'Events appear here once their scheduled start time is reached.'
              : 'Completed events and their memories will appear here.'}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sectionEvents.map((ev) => (
            <EventCard key={ev._id} event={ev} onRSVPToggle={fetchEvents} onViewMemories={openEventMemories} />
          ))}
        </div>
      )}

      {/* Host Event Modal */}
      <Modal
        isOpen={createEventOpen}
        onClose={() => setCreateEventOpen(false)}
        title="Host Community Event"
      >
        <form onSubmit={handleCreateEvent} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#542612] dark:text-[#F7F0DF] uppercase tracking-wider mb-1.5">
              Event Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Grand Diwali Celebration"
              className="w-full px-4 py-2.5 rounded-xl bg-[#F7F0DF] dark:bg-[#542612] text-sm text-[#542612] dark:text-white border border-[#542612]/20 dark:border-[#F7F0DF]/30 focus:outline-none focus:ring-2 focus:ring-[#542612]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#542612] dark:text-[#F7F0DF] uppercase tracking-wider mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Event highlights, food stalls, dress code..."
              className="w-full px-4 py-2.5 rounded-xl bg-[#F7F0DF] dark:bg-[#542612] text-sm text-[#542612] dark:text-white border border-[#542612]/20 dark:border-[#F7F0DF]/30 focus:outline-none focus:ring-2 focus:ring-[#542612]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-[#542612] dark:text-[#F7F0DF] uppercase tracking-wider mb-1.5">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#F7F0DF] dark:bg-[#542612] text-sm text-[#542612] dark:text-white border border-[#542612]/20 dark:border-[#F7F0DF]/30 focus:outline-none focus:ring-2 focus:ring-[#542612]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#542612] dark:text-[#F7F0DF] uppercase tracking-wider mb-1.5">
                Starts {hallId && <span className="normal-case font-medium">(hall slot starts here)</span>}
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#F7F0DF] dark:bg-[#542612] text-sm text-[#542612] dark:text-white border border-[#542612]/20 dark:border-[#F7F0DF]/30 focus:outline-none focus:ring-2 focus:ring-[#542612]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#542612] dark:text-[#F7F0DF] uppercase tracking-wider mb-1.5">
                Ends {hallId && <span className="normal-case font-medium">(hall slot ends here)</span>}
              </label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#F7F0DF] dark:bg-[#542612] text-sm text-[#542612] dark:text-white border border-[#542612]/20 dark:border-[#F7F0DF]/30 focus:outline-none focus:ring-2 focus:ring-[#542612]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="event-hall" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#542612] dark:text-[#F7F0DF]">
              Reserve a community hall
            </label>
            <select
              id="event-hall"
              value={hallId}
              disabled={hallOptionsLoading}
              onChange={(event) => {
                setHallId(event.target.value);
                setHallAvailability([]);
                setCreateError('');
              }}
              className="w-full rounded-xl border border-[#542612]/20 bg-[#F7F0DF] px-4 py-2.5 text-sm text-[#542612] disabled:opacity-60 dark:bg-[#542612] dark:text-white"
            >
              <option value="">{hallOptionsLoading ? 'Loading community halls…' : 'Other venue (do not reserve a hall)'}</option>
              {hallOptions.map((hall) => (
                <option key={hall._id} value={hall._id}>
                  {hall.name} · {hall.location} · Capacity {hall.capacity}
                </option>
              ))}
            </select>
            {hallId && (
              <p className={`mt-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                hallConflict
                  ? 'border border-red-200 bg-red-50 text-red-800'
                  : 'border border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}>
                {hallConflict
                  ? 'This time overlaps a confirmed reservation. Choose another time or hall.'
                  : `The hall will be reserved only from ${startTime} to ${endTime} on ${date}.`}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#542612] dark:text-[#F7F0DF] uppercase tracking-wider mb-1.5">
              Venue Location
            </label>
            <input
              type="text"
              required
              value={selectedHall ? `${selectedHall.name} · ${selectedHall.location}` : venue}
              readOnly={Boolean(selectedHall)}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="e.g. Central Community Clubhouse Lawn"
              className="w-full px-4 py-2.5 rounded-xl bg-[#F7F0DF] dark:bg-[#542612] text-sm text-[#542612] dark:text-white border border-[#542612]/20 dark:border-[#F7F0DF]/30 focus:outline-none focus:ring-2 focus:ring-[#542612]"
            />
          </div>

          {/* Event Poster / Banner Image */}
          <div>
            <label className="block text-xs font-bold text-[#542612] dark:text-[#F7F0DF] uppercase tracking-wider mb-1.5">
              Event Banner / Poster Image (Optional)
            </label>

            {posterPreview ? (
              <div className="relative aspect-video w-full rounded-2xl overflow-hidden border-2 border-[#542612]/30 shadow-md group">
                <img
                  src={posterPreview}
                  alt="Event poster preview"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={removePoster}
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white shadow-lg transition-transform hover:scale-110"
                  title="Remove image"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-[#542612]/30 hover:border-[#542612] bg-[#F7F0DF]/60 hover:bg-[#F7F0DF] dark:bg-[#542612]/30 cursor-pointer transition-all">
                <div className="w-10 h-10 rounded-xl bg-[#542612]/10 text-[#542612] dark:text-[#F7F0DF] flex items-center justify-center">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="text-center">
                  <span className="text-xs font-bold text-[#542612] dark:text-white block">
                    Click to upload event poster
                  </span>
                  <span className="text-[11px] text-[#542612]/60 dark:text-[#F7F0DF]/60">
                    PNG, JPG, or WEBP (Max 5MB)
                  </span>
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePosterChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {createError && (
            <p className="text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 p-2.5 rounded-xl border border-red-200 dark:border-red-900/50">
              {createError}
            </p>
          )}

          <div className="pt-2 flex justify-end gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                setCreateEventOpen(false);
                removePoster();
              }}
            >
              Cancel
            </Button>
            <Button type="submit" loading={creating} icon={Calendar}>
              {hallId ? 'Publish event & reserve hall' : 'Publish Event'}
            </Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
};

export default Events;
