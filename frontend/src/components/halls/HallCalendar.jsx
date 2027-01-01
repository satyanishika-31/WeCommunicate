import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const toDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
const todayKey = toDateKey(new Date());

const HallCalendar = ({ month, selectedDate, availability, onMonthChange, onSelectDate }) => {
  const [year, monthNumber] = month.split('-').map(Number);
  const firstDay = new Date(year, monthNumber - 1, 1);
  const gridStart = new Date(year, monthNumber - 1, 1 - firstDay.getDay());
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return date;
  });
  const availabilityByDate = new Map(availability.map((item) => [item.bookingDate, item.slots]));

  return (
    <section className="rounded-3xl border border-[#542612]/10 bg-white/90 p-4 shadow-sm sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-serif text-lg font-bold text-[#542612]">
          {firstDay.toLocaleDateString([], { month: 'long', year: 'numeric' })}
        </h3>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => onMonthChange(-1)}
            className="rounded-xl border border-[#542612]/15 p-2 hover:bg-[#F7F0DF]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => onMonthChange(1)}
            className="rounded-xl border border-[#542612]/15 p-2 hover:bg-[#F7F0DF]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <span key={day} className="py-2 text-[10px] font-bold uppercase text-[#542612]/50 sm:text-xs">
            {day}
          </span>
        ))}
        {days.map((date) => {
          const dateKey = toDateKey(date);
          const isCurrentMonth = date.getMonth() === monthNumber - 1;
          const isPast = dateKey < todayKey;
          const slots = availabilityByDate.get(dateKey) || [];
          const hasBookings = slots.length > 0;
          const isSelected = dateKey === selectedDate;
          return (
            <button
              type="button"
              key={dateKey}
              disabled={!isCurrentMonth || isPast}
              onClick={() => onSelectDate(dateKey)}
              className={`min-h-16 rounded-xl border p-1 text-left transition-colors sm:min-h-20 sm:p-2 ${
                isSelected && hasBookings
                  ? 'border-red-700 bg-red-700 text-white'
                  : isSelected
                  ? 'border-[#542612] bg-[#542612] text-white'
                  : isCurrentMonth && !isPast && hasBookings
                    ? 'border-red-200 bg-red-50 text-red-800 hover:border-red-500'
                    : isCurrentMonth && !isPast
                    ? 'border-transparent bg-[#F7F0DF]/55 hover:border-[#542612]/30'
                    : 'border-transparent text-[#542612]/25'
              }`}
            >
              <span className="text-xs font-bold sm:text-sm">{date.getDate()}</span>
              {isCurrentMonth && !isPast && (
                <span className={`mt-1 block text-[9px] leading-tight sm:text-[10px] ${
                  isSelected ? 'text-white/80' : hasBookings ? 'text-red-700' : 'text-emerald-700'
                }`}>
                  {hasBookings ? `${slots.length} time${slots.length === 1 ? '' : 's'} booked` : 'Available'}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-[11px] font-semibold text-[#542612]/70">
        <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> No confirmed bookings</span>
        <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-red-600" /> Contains reserved time ranges</span>
      </div>
    </section>
  );
};

export default HallCalendar;
