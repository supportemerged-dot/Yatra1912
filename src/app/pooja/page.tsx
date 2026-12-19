'use client';

import { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Flame,
  Plus,
  Printer,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useYatra } from '@/lib/store';
import { formatCurrency, formatDate } from '@/lib/format';

export default function PoojaPage() {
  const {
    state,
    hydrated,
    addPoojaSlot,
    addPoojaRegistration,
    deletePoojaRegistration,
  } = useYatra();

  const isGroupHead = state.activeRole === 'group_head';
  const canManageSlots =
    state.activeRole === 'admin' || state.activeRole === 'coordinator';

  const [toast, setToast] = useState<string | null>(null);
  const [showAddSlot, setShowAddSlot] = useState(false);
  const [bookingSlotId, setBookingSlotId] = useState<string | null>(null);

  const [newSlot, setNewSlot] = useState({
    title: '',
    templeName: '',
    poojaDate: state.trip.startDate || '',
    timeSlot: '07:00 AM – 09:00 AM',
    capacity: '30',
    feePerPerson: '300',
    priestName: '',
    notes: '',
  });

  const [booking, setBooking] = useState({
    groupId: state.activeGroupId || state.groups[0]?.id || '',
    participantCount: '4',
    sankalpName: '',
    gotra: '',
    notes: '',
  });

  const notify = (text: string) => {
    setToast(text);
    setTimeout(() => setToast(null), 4500);
  };

  const groupMap = useMemo(
    () => new Map(state.groups.map((g) => [g.id, g])),
    [state.groups]
  );

  const sortedSlots = useMemo(
    () =>
      [...state.poojaSlots].sort(
        (a, b) =>
          a.poojaDate.localeCompare(b.poojaDate) ||
          a.timeSlot.localeCompare(b.timeSlot)
      ),
    [state.poojaSlots]
  );

  const bookedCountBySlot = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of state.poojaRegistrations) {
      if (r.status === 'cancelled') continue;
      map.set(r.slotId, (map.get(r.slotId) || 0) + r.participantCount);
    }
    return map;
  }, [state.poojaRegistrations]);

  const activeBookingSlot = bookingSlotId
    ? state.poojaSlots.find((s) => s.id === bookingSlotId) || null
    : null;

  if (!hydrated) {
    return (
      <div className="py-12 text-center text-sm text-stone-500">
        Loading pooja slots...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-stone-900">
            Pooja Registration &amp; Time Slots
          </h2>
          <p className="text-sm text-stone-600">
            Book temple pooja, abhishek &amp; aarti slots with date, time, sankalp name &amp; gotra.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canManageSlots && (
            <button
              type="button"
              onClick={() => setShowAddSlot(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <Plus className="h-4 w-4" />
              Create Pooja Slot
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          >
            <Printer className="h-4 w-4" />
            Print Pooja Chart
          </button>
        </div>
      </div>

      {toast && (
        <div className="no-print flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Pooja Slots Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {sortedSlots.map((slot) => {
          const booked = bookedCountBySlot.get(slot.id) || 0;
          const remaining = slot.capacity - booked;
          const slotRegs = state.poojaRegistrations.filter((r) => {
            if (r.slotId !== slot.id) return false;
            if (isGroupHead && state.activeGroupId) {
              return r.groupId === state.activeGroupId;
            }
            return true;
          });

          return (
            <div
              key={slot.id}
              className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-xs flex flex-col"
            >
              <div className="border-b border-stone-100 bg-amber-50/60 px-5 py-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Flame className="h-4 w-4 text-amber-600 shrink-0" />
                    <h3 className="text-base font-bold text-stone-900 truncate">
                      {slot.title}
                    </h3>
                  </div>
                  <p className="text-xs font-medium text-amber-900 mt-0.5">
                    {slot.templeName}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-stone-600">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3.5 w-3.5 text-stone-400" />
                      {formatDate(slot.poojaDate)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-stone-800">
                      <Clock className="h-3.5 w-3.5 text-amber-600" />
                      {slot.timeSlot}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-stone-400" />
                      {formatCurrency(slot.feePerPerson)} / person
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      remaining <= 0
                        ? 'bg-rose-100 text-rose-800'
                        : remaining <= 6
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {booked}/{slot.capacity}
                  </span>
                  <p className="text-[10px] text-stone-500 mt-1">
                    {remaining > 0 ? `${remaining} left` : 'Slot full'}
                  </p>
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  {slot.priestName && (
                    <p className="text-xs text-stone-600">
                      <strong>Priest / Coordinator:</strong> {slot.priestName}
                    </p>
                  )}
                  {slot.notes && (
                    <p className="text-xs text-stone-500 italic">{slot.notes}</p>
                  )}

                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-stone-400">
                      {isGroupHead ? 'Your Group Booking' : 'Registered Groups'}
                    </p>
                    {slotRegs.length === 0 ? (
                      <p className="text-xs text-stone-400 italic">
                        No registrations yet for this slot.
                      </p>
                    ) : (
                      slotRegs.map((reg) => {
                        const g = groupMap.get(reg.groupId);
                        return (
                          <div
                            key={reg.id}
                            className="flex items-start justify-between gap-2 rounded-lg bg-stone-50 border border-stone-100 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-stone-900 truncate">
                                {g?.title || g?.headName || 'Group'}{' '}
                                <span className="font-normal text-stone-500">
                                  ({g?.groupCode}) • {reg.participantCount} people
                                </span>
                              </p>
                              <p className="text-[11px] text-stone-600">
                                Sankalp: <strong>{reg.sankalpName}</strong>
                                {reg.gotra ? ` • Gotra: ${reg.gotra}` : ''}
                              </p>
                              {reg.notes && (
                                <p className="text-[10px] text-stone-500">{reg.notes}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                                  reg.status === 'confirmed'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : reg.status === 'pending'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-stone-200 text-stone-600'
                                }`}
                              >
                                {reg.status}
                              </span>
                              {(canManageSlots ||
                                (isGroupHead && reg.groupId === state.activeGroupId)) && (
                                <button
                                  type="button"
                                  onClick={() => deletePoojaRegistration(reg.id)}
                                  className="no-print text-stone-400 hover:text-rose-600"
                                  title="Cancel booking"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="no-print pt-3 border-t border-stone-100 flex justify-end">
                  <button
                    type="button"
                    disabled={remaining <= 0}
                    onClick={() => {
                      const defaultGroupId =
                        isGroupHead && state.activeGroupId
                          ? state.activeGroupId
                          : state.groups[0]?.id || '';
                      const g = groupMap.get(defaultGroupId);
                      const count = state.pilgrims.filter(
                        (p) => p.groupId === defaultGroupId
                      ).length;
                      setBooking({
                        groupId: defaultGroupId,
                        participantCount: String(Math.max(1, Math.min(remaining, count || 1))),
                        sankalpName: g ? `${g.headName} & Family` : '',
                        gotra: '',
                        notes: '',
                      });
                      setBookingSlotId(slot.id);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-40"
                  >
                    <Flame className="h-3.5 w-3.5" />
                    {remaining <= 0 ? 'Slot Full' : 'Register for Pooja'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Pooja Slot Modal */}
      {showAddSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newSlot.title.trim() || !newSlot.templeName.trim()) return;
              addPoojaSlot({
                title: newSlot.title.trim(),
                templeName: newSlot.templeName.trim(),
                poojaDate: newSlot.poojaDate,
                timeSlot: newSlot.timeSlot.trim(),
                capacity: Math.max(1, Number(newSlot.capacity) || 1),
                feePerPerson: Math.max(0, Number(newSlot.feePerPerson) || 0),
                priestName: newSlot.priestName.trim() || undefined,
                notes: newSlot.notes.trim() || undefined,
              });
              setShowAddSlot(false);
              setNewSlot({
                title: '',
                templeName: '',
                poojaDate: state.trip.startDate || '',
                timeSlot: '07:00 AM – 09:00 AM',
                capacity: '30',
                feePerPerson: '300',
                priestName: '',
                notes: '',
              });
              notify('New pooja slot created.');
            }}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">Create Pooja Time Slot</h3>
              <button
                type="button"
                onClick={() => setShowAddSlot(false)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="block text-xs">
              <span className="font-medium text-stone-600">Pooja / Aarti Title *</span>
              <input
                required
                value={newSlot.title}
                onChange={(e) => setNewSlot({ ...newSlot, title: e.target.value })}
                placeholder="e.g. Maha Rudrabhishek Pooja"
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-stone-600">Temple / Ghat Name *</span>
              <input
                required
                value={newSlot.templeName}
                onChange={(e) => setNewSlot({ ...newSlot, templeName: e.target.value })}
                placeholder="e.g. Kashi Vishwanath Temple"
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="font-medium text-stone-600">Date *</span>
                <input
                  required
                  type="date"
                  value={newSlot.poojaDate}
                  onChange={(e) => setNewSlot({ ...newSlot, poojaDate: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="font-medium text-stone-600">Time Slot *</span>
                <input
                  required
                  value={newSlot.timeSlot}
                  onChange={(e) => setNewSlot({ ...newSlot, timeSlot: e.target.value })}
                  placeholder="07:00 AM – 09:00 AM"
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="font-medium text-stone-600">Max Devotees</span>
                <input
                  type="number"
                  min={1}
                  value={newSlot.capacity}
                  onChange={(e) => setNewSlot({ ...newSlot, capacity: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="font-medium text-stone-600">Fee / Person (₹)</span>
                <input
                  type="number"
                  min={0}
                  value={newSlot.feePerPerson}
                  onChange={(e) => setNewSlot({ ...newSlot, feePerPerson: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <label className="block text-xs">
              <span className="font-medium text-stone-600">Priest / Coordinator</span>
              <input
                value={newSlot.priestName}
                onChange={(e) => setNewSlot({ ...newSlot, priestName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-stone-600">Instructions / Reporting Gate</span>
              <input
                value={newSlot.notes}
                onChange={(e) => setNewSlot({ ...newSlot, notes: e.target.value })}
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddSlot(false)}
                className="rounded-lg border border-stone-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Save Slot
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Book Pooja Modal */}
      {activeBookingSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!booking.groupId || !booking.sankalpName.trim()) return;
              const count = Math.max(1, Number(booking.participantCount) || 1);
              addPoojaRegistration({
                slotId: activeBookingSlot.id,
                groupId: booking.groupId,
                participantCount: count,
                sankalpName: booking.sankalpName.trim(),
                gotra: booking.gotra.trim() || undefined,
                status: isGroupHead ? 'pending' : 'confirmed',
                notes: booking.notes.trim() || undefined,
              });
              setBookingSlotId(null);
              notify(
                `Registered ${count} devotee(s) for ${activeBookingSlot.title} (${activeBookingSlot.timeSlot})`
              );
            }}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-3"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-stone-900">
                  Register for {activeBookingSlot.title}
                </h3>
                <p className="text-xs text-stone-500">
                  {formatDate(activeBookingSlot.poojaDate)} • {activeBookingSlot.timeSlot}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingSlotId(null)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!isGroupHead && (
              <label className="block text-xs">
                <span className="font-medium text-stone-600">Select Group *</span>
                <select
                  required
                  value={booking.groupId}
                  onChange={(e) => {
                    const g = groupMap.get(e.target.value);
                    setBooking({
                      ...booking,
                      groupId: e.target.value,
                      sankalpName: g ? `${g.headName} & Family` : booking.sankalpName,
                    });
                  }}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                >
                  {state.groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.groupCode} — {g.title || g.headName} ({g.headName})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="font-medium text-stone-600">Number of People *</span>
                <input
                  required
                  type="number"
                  min={1}
                  value={booking.participantCount}
                  onChange={(e) =>
                    setBooking({ ...booking, participantCount: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="font-medium text-stone-600">Gotra (optional)</span>
                <input
                  value={booking.gotra}
                  onChange={(e) => setBooking({ ...booking, gotra: e.target.value })}
                  placeholder="e.g. Kashyap"
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block text-xs">
              <span className="font-medium text-stone-600">Sankalp Name *</span>
              <input
                required
                value={booking.sankalpName}
                onChange={(e) => setBooking({ ...booking, sankalpName: e.target.value })}
                placeholder="Name to be recited during pooja"
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              />
            </label>

            <label className="block text-xs">
              <span className="font-medium text-stone-600">Special Note</span>
              <input
                value={booking.notes}
                onChange={(e) => setBooking({ ...booking, notes: e.target.value })}
                placeholder="e.g. Wheelchair chair needed"
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              />
            </label>

            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
              Estimated Pooja Fee:{' '}
              <strong>
                {formatCurrency(
                  activeBookingSlot.feePerPerson *
                    Math.max(1, Number(booking.participantCount) || 1)
                )}
              </strong>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBookingSlotId(null)}
                className="rounded-lg border border-stone-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Confirm Booking
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
