import React, { useEffect, useState } from 'react';
import { CalendarDays, ClipboardList, Filter } from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
import Header from '../../components/layout/Header';
import { hallService } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';

const HallBookingRecords = () => {
  const { user } = useAuth();
  const { refreshNotifications } = useNotifications();
  const [date, setDate] = useState('');
  const [hallId, setHallId] = useState('');
  const [halls, setHalls] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    refreshNotifications().catch((err) => {
      console.error('Could not refresh Community Head notifications:', err);
    });
  }, [refreshNotifications]);

  useEffect(() => {
    let active = true;
    hallService.getRecords({ ...(date ? { date } : {}), ...(hallId ? { hallId } : {}) })
      .then((result) => {
        if (!active) return;
        setBookings(result.bookings || []);
        setHalls(result.halls || []);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Could not load booking records.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [date, hallId]);

  return (
    <PageContainer>
      <Header />
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-3 rounded-3xl bg-gradient-to-r from-[#542612] to-[#75432B] p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15"><ClipboardList className="h-5 w-5" /></div>
            <div>
              <h1 className="font-serif text-2xl font-bold">Hall booking records</h1>
              <p className="mt-1 text-xs text-white/75">{user?.community || 'Your community'} · Monitoring only</p>
            </div>
          </div>
          <span className="rounded-full border border-white/25 px-3 py-1.5 text-xs font-bold">No approval actions</span>
        </div>

        <div className="grid gap-3 rounded-2xl border border-[#542612]/10 bg-white p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="text-xs font-bold text-[#542612]">Booking date
            <input type="date" value={date} onChange={(event) => { setDate(event.target.value); setLoading(true); setError(''); }} className="mt-1.5 w-full rounded-xl border border-[#542612]/20 px-3 py-2.5 text-sm" />
          </label>
          <label className="text-xs font-bold text-[#542612]">Hall
            <select value={hallId} onChange={(event) => { setHallId(event.target.value); setLoading(true); setError(''); }} className="mt-1.5 w-full rounded-xl border border-[#542612]/20 bg-white px-3 py-2.5 text-sm">
              <option value="">All halls</option>
              {halls.map((hall) => <option key={hall._id} value={hall._id}>{hall.name}{hall.isActive ? '' : ' (inactive)'}</option>)}
            </select>
          </label>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#542612]/60"><Filter className="h-4 w-4" /> Filters apply automatically</div>
        </div>

        {error && <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
        {loading ? (
          <div className="rounded-2xl bg-white p-8 text-center text-sm text-[#542612]/60">Loading records…</div>
        ) : bookings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#542612]/20 bg-white p-10 text-center text-sm text-[#542612]/65">No booking records match these filters.</div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#542612]/10 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead className="bg-[#F7F0DF] text-[11px] uppercase tracking-wide text-[#542612]/75">
                  <tr>
                    <th className="px-4 py-3">Resident / Event</th><th className="px-4 py-3">Flat</th><th className="px-4 py-3">Hall</th>
                    <th className="px-4 py-3">Date</th><th className="px-4 py-3">Time</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Booked at</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#542612]/10">
                  {bookings.map((booking) => (
                    <tr key={booking.id} className="text-[#542612]">
                      <td className="px-4 py-3 font-semibold">{booking.eventTitle ? `Event: ${booking.eventTitle}` : booking.residentName}</td>
                      <td className="px-4 py-3">{booking.bookingType === 'EVENT' ? '—' : booking.flatNumber}</td>
                      <td className="px-4 py-3">{booking.hallName}</td>
                      <td className="px-4 py-3"><span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />{booking.bookingDate}</span></td>
                      <td className="px-4 py-3">{booking.inTime}–{booking.outTime}</td>
                      <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${booking.status === 'CONFIRMED' ? 'bg-emerald-50 text-emerald-800' : 'bg-[#F7F0DF] text-[#542612]/65'}`}>{booking.status}</span></td>
                      <td className="px-4 py-3 text-xs text-[#542612]/65">{booking.bookedAt ? new Date(booking.bookedAt).toLocaleString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
};

export default HallBookingRecords;
