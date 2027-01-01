import React, { useEffect, useState } from 'react';
import { CalendarDays, Clock3, XCircle } from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Header from '../components/layout/Header';
import { hallService } from '../api/services';

const MyHallBookings = () => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    hallService.getMine()
      .then((result) => { if (active) setBookings(result); })
      .catch((err) => { if (active) setError(err.response?.data?.message || 'Could not load your bookings.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const cancelBooking = async (booking) => {
    if (!window.confirm(`Cancel your booking for ${booking.hall?.name} on ${booking.bookingDate}?`)) return;
    setError('');
    try {
      await hallService.cancel(booking.id);
      setBookings(await hallService.getMine());
    } catch (err) {
      setError(err.response?.data?.message || 'Could not cancel this booking.');
    }
  };

  return (
    <PageContainer>
      <Header />
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#542612] sm:text-3xl">My hall bookings</h1>
          <p className="mt-1 text-sm text-[#542612]/65">View or cancel your confirmed reservations.</p>
        </div>
        {error && <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
        {loading ? (
          <div className="rounded-2xl bg-white p-8 text-center text-sm text-[#542612]/60">Loading your bookings…</div>
        ) : bookings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#542612]/20 bg-white p-10 text-center text-sm text-[#542612]/65">You have no hall bookings yet.</div>
        ) : (
          <div className="space-y-3">
            {bookings.map((booking) => (
              <article key={booking.id} className="flex flex-col gap-4 rounded-2xl border border-[#542612]/10 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#542612]">{booking.hall?.name || 'Community hall'}</h2>
                  <p className="mt-1 flex items-center gap-2 text-sm text-[#542612]/70"><CalendarDays className="h-4 w-4" />{booking.bookingDate}</p>
                  <p className="mt-1 flex items-center gap-2 text-sm text-[#542612]/70"><Clock3 className="h-4 w-4" />{booking.inTime}–{booking.outTime}</p>
                  <p className={`mt-2 text-xs font-bold ${booking.status === 'CONFIRMED' ? 'text-emerald-700' : 'text-[#542612]/50'}`}>{booking.status}</p>
                </div>
                {booking.status === 'CONFIRMED' && (
                  <button
                    type="button"
                    onClick={() => cancelBooking(booking)}
                    className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50 sm:self-center"
                  >
                    <XCircle className="h-4 w-4" /> Cancel booking
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </PageContainer>
  );
};

export default MyHallBookings;
