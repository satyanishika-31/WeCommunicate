import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Check, Clock3, Users, X } from 'lucide-react';
import Button from '../components/common/Button';
import Header from '../components/layout/Header';
import PageContainer from '../components/layout/PageContainer';
import { eventService } from '../api/services';

const formatDate = (value) => value
  ? new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' })
  : 'Date unavailable';

const formatDateTime = (value) => value
  ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  : '—';

const EventAttendance = () => {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const [attendanceResult, setAttendanceResult] = useState(null);
  const [updatingResidentId, setUpdatingResidentId] = useState('');
  const [actionError, setActionError] = useState({ eventId: '', message: '' });

  useEffect(() => {
    let active = true;
    eventService.getAttendance(eventId)
      .then((data) => {
        if (active) setAttendanceResult({ eventId, data });
      })
      .catch((requestError) => {
        if (active) {
          setAttendanceResult({
            eventId,
            error: requestError.response?.data?.message || 'Could not load attendance records.',
          });
        }
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  const currentResult = attendanceResult?.eventId === eventId ? attendanceResult : null;
  const attendanceData = currentResult?.data;
  const error = currentResult?.error ||
    (actionError.eventId === eventId ? actionError.message : '');
  const isLoading = !currentResult;

  const setResidentStatus = async (residentId, status) => {
    setUpdatingResidentId(residentId);
    setActionError({ eventId, message: '' });
    try {
      const result = await eventService.updateAttendance(eventId, residentId, status);
      const checkedInAt = result.attendance.checkedInAt;
      setAttendanceResult((current) => {
        if (current?.eventId !== eventId || !current.data) return current;
        const records = current.data.records.map((record) => (
          record.resident._id === residentId
            ? { ...record, status, checkedInAt }
            : record
        ));
        const present = records.filter((record) => record.status === 'PRESENT').length;
        return {
          ...current,
          data: {
            ...current.data,
            records,
            totals: {
            registered: records.length,
            present,
            absent: records.length - present,
            },
          },
        };
      });
    } catch (requestError) {
      setActionError({
        eventId,
        message: requestError.response?.data?.message || 'Could not update this attendance record.',
      });
    } finally {
      setUpdatingResidentId('');
    }
  };

  const event = attendanceData?.event;
  const totals = attendanceData?.totals;

  return (
    <PageContainer>
      <Header />
      <div className="mx-auto max-w-6xl space-y-6">
        <button
          type="button"
          onClick={() => navigate('/events')}
          className="inline-flex items-center gap-2 text-sm font-bold text-[#542612] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Events
        </button>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="rounded-2xl bg-white p-8 text-center text-sm text-[#542612]/60">
            Loading attendance…
          </div>
        ) : event && (
          <>
            <header className="rounded-3xl bg-gradient-to-r from-[#542612] to-[#63351E] p-6 text-white shadow-lg">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-white/70">
                    {attendanceData.canManage ? 'Event Host Dashboard' : 'Community Head · View Only'}
                  </p>
                  <h1 className="mt-1 font-serif text-2xl font-extrabold">{event.title}</h1>
                  <p className="mt-2 flex items-center gap-2 text-sm text-white/80">
                    <Calendar className="h-4 w-4" /> {formatDate(event.date)}
                  </p>
                </div>
                <p className="flex items-center gap-2 text-xs font-semibold text-white/75">
                  <Clock3 className="h-4 w-4" /> Registration and attendance are tracked separately
                </p>
              </div>
            </header>

            <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { label: 'Registered', value: totals?.registered || 0, icon: Users },
                { label: 'Present', value: totals?.present || 0, icon: Check },
                { label: 'Absent', value: totals?.absent || 0, icon: X },
              ].map(({ label, value, icon: Icon }) => (
                <div key={label} className="rounded-2xl border border-[#542612]/10 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between text-[#542612]/60">
                    <span className="text-xs font-extrabold uppercase tracking-wider">{label}</span>
                    <Icon className="h-4 w-4 text-[#542612]" />
                  </div>
                  <p className="mt-2 font-serif text-3xl font-extrabold text-[#542612]">{value}</p>
                </div>
              ))}
            </section>

            <section className="overflow-hidden rounded-2xl border border-[#542612]/10 bg-white shadow-sm">
              <div className="border-b border-[#542612]/10 px-5 py-4">
                <h2 className="font-serif text-lg font-bold text-[#542612]">Registered residents</h2>
                <p className="mt-1 text-xs text-[#542612]/60">
                  {attendanceData.canManage
                    ? 'Mark each registered resident present or absent. Present marks record a check-in time.'
                    : 'Attendance records are visible to the Community Head but can only be changed by the event host.'}
                </p>
              </div>
              {attendanceData.records.length === 0 ? (
                <p className="p-8 text-center text-sm text-[#542612]/60">No residents registered for this event.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-sm">
                    <thead className="bg-[#F7F0DF] text-[10px] uppercase tracking-wider text-[#542612]/70">
                      <tr>
                        <th className="px-5 py-3">Resident</th>
                        <th className="px-5 py-3">Flat</th>
                        <th className="px-5 py-3">Registered</th>
                        <th className="px-5 py-3">Attendance</th>
                        <th className="px-5 py-3">Check-in time</th>
                        {attendanceData.canManage && <th className="px-5 py-3">Update</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#542612]/10">
                      {attendanceData.records.map((record) => {
                        const residentId = record.resident._id;
                        const flat = record.resident.houseNumber || record.resident.flatNumber || '—';
                        const block = record.resident.block?.name || record.resident.block?.blockNumber;
                        return (
                          <tr key={residentId} className="text-[#542612]">
                            <td className="px-5 py-4 font-bold">{record.resident.name}</td>
                            <td className="px-5 py-4">{block ? `${block} · ${flat}` : flat}</td>
                            <td className="px-5 py-4 text-xs">{formatDateTime(record.registeredAt)}</td>
                            <td className="px-5 py-4">
                              <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                                record.status === 'PRESENT'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-700'
                              }`}>
                                {record.status}
                              </span>
                            </td>
                            <td className="px-5 py-4 text-xs">{formatDateTime(record.checkedInAt)}</td>
                            {attendanceData.canManage && (
                              <td className="px-5 py-4">
                                <div className="flex gap-1.5">
                                  {['PRESENT', 'ABSENT'].map((status) => (
                                    <Button
                                      key={status}
                                      size="sm"
                                      variant={record.status === status ? 'secondary' : 'outline'}
                                      loading={updatingResidentId === residentId}
                                      disabled={
                                        record.status === status ||
                                        Boolean(updatingResidentId && updatingResidentId !== residentId)
                                      }
                                      onClick={() => setResidentStatus(residentId, status)}
                                    >
                                      {status === 'PRESENT' ? 'Present' : 'Absent'}
                                    </Button>
                                  ))}
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </PageContainer>
  );
};

export default EventAttendance;
