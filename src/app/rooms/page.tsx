'use client';

import { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  MapPin,
  Plus,
  Printer,
  Sparkles,
  UserMinus,
  X,
} from 'lucide-react';
import { useYatra } from '@/lib/store';
import { formatCurrency, MOBILITY_LABELS } from '@/lib/format';
import { isSeniorOrMobilityNeed } from '@/lib/allocators';

export default function RoomsPage() {
  const {
    state,
    hydrated,
    addDharmashala,
    addRoom,
    assignPilgrimRoom,
    assignGroupRoom,
    runRoomAutoAllocation,
  } = useYatra();

  const [toast, setToast] = useState<string | null>(null);
  const [showAddDhar, setShowAddDhar] = useState(false);
  const [addRoomDharId, setAddRoomDharId] = useState<string | null>(null);
  const [assignModalRoomId, setAssignModalRoomId] = useState<string | null>(null);

  const [newDhar, setNewDhar] = useState({
    name: '',
    address: '',
    distanceToTempleM: '250',
    hasLift: true,
    elderlyFriendly: true,
    contactPerson: '',
    contactPhone: '',
    totalBookingCost: '0',
    notes: '',
  });

  const [newRoom, setNewRoom] = useState({
    roomNumber: '',
    floorNumber: '0',
    roomType: 'shared' as 'private' | 'shared' | 'hall',
    capacity: '6',
    hasAttachedBath: true,
    isAc: false,
    elderlyFriendly: true,
    notes: '',
  });

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const groupMap = useMemo(() => new Map(state.groups.map((g) => [g.id, g])), [state.groups]);

  const sortedDharmashalas = useMemo(
    () => [...state.dharmashalas].sort((a, b) => a.distanceToTempleM - b.distanceToTempleM),
    [state.dharmashalas]
  );

  const unassignedPilgrims = useMemo(
    () => state.pilgrims.filter((p) => !p.roomId),
    [state.pilgrims]
  );

  if (!hydrated) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading rooms...</div>;
  }

  if (state.activeRole === 'accounts') {
    return (
      <div className="rounded-xl border border-stone-200 bg-white p-8 text-center">
        <p className="text-base font-semibold text-stone-900">Restricted to Admin & Coordinator</p>
        <p className="text-sm text-stone-500 mt-1">
          Switch the Active Role Preview in the sidebar to manage dharmashala room allocations.
        </p>
      </div>
    );
  }

  const handleAutoAllocateAll = () => {
    const res = runRoomAutoAllocation({ preserveExisting: false });
    showNotice(
      `Allocated ${res.assignedCount}/${state.pilgrims.length} pilgrims • ${res.seniorGroupsNearTemple}/${res.totalSeniorGroups} senior groups within 500m of temple • ${res.seniorGroupsOnGroundOrLift}/${res.totalSeniorGroups} on Ground Floor/Lift`
    );
  };

  const handleFillUnassigned = () => {
    const res = runRoomAutoAllocation({ preserveExisting: true });
    showNotice(
      `Filled unassigned pilgrims • ${res.assignedCount} total assigned • ${res.unassignedCount} still needing beds`
    );
  };

  const activeAssignRoom = assignModalRoomId
    ? state.rooms.find((r) => r.id === assignModalRoomId) || null
    : null;

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-stone-900">Dharmashala &amp; Room Allocation</h2>
          <p className="text-sm text-stone-600">
            Sorted nearest-to-temple first. Smart allocation places senior &amp; wheelchair groups on ground floor / lift buildings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowAddDhar(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          >
            <Plus className="h-4 w-4" />
            Add Dharmashala
          </button>
          <button
            type="button"
            onClick={handleFillUnassigned}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100"
          >
            <Sparkles className="h-4 w-4" />
            Fill Unassigned ({unassignedPilgrims.length})
          </button>
          <button
            type="button"
            onClick={handleAutoAllocateAll}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
          >
            <Sparkles className="h-4 w-4" />
            Auto-Allocate Near Temple
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          >
            <Printer className="h-4 w-4" />
            Print Room Chart
          </button>
        </div>
      </div>

      {toast && (
        <div className="no-print flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Unassigned Pilgrims Strip */}
      {unassignedPilgrims.length > 0 && (
        <div className="no-print rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950">
          <strong>{unassignedPilgrims.length} pilgrim(s)</strong> currently do not have a room assigned. Click{' '}
          <strong>Fill Unassigned</strong> or open any room&apos;s <strong>Assign</strong> button below.
        </div>
      )}

      {/* Dharmashala Cards */}
      <div className="space-y-6">
        {sortedDharmashalas.map((d) => {
          const dRooms = state.rooms
            .filter((r) => r.dharmashalaId === d.id)
            .sort((a, b) => a.floorNumber - b.floorNumber || a.roomNumber.localeCompare(b.roomNumber));
          const totalCap = dRooms.reduce((sum, r) => sum + r.capacity, 0);
          const roomIds = new Set(dRooms.map((r) => r.id));
          const occupiedCount = state.pilgrims.filter((p) => p.roomId && roomIds.has(p.roomId)).length;

          return (
            <div
              key={d.id}
              className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-xs"
            >
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 bg-stone-50 border-b border-stone-200 px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Building2 className="h-5 w-5 text-amber-600" />
                    <h3 className="text-base font-bold text-stone-900">{d.name}</h3>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        d.distanceToTempleM <= 300
                          ? 'bg-emerald-100 text-emerald-800'
                          : d.distanceToTempleM <= 600
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-stone-200 text-stone-700'
                      }`}
                    >
                      <MapPin className="h-3 w-3" />
                      {d.distanceToTempleM}m to temple
                    </span>
                    <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                      {d.hasLift ? 'Lift Available' : 'Stairs Only'}
                    </span>
                    {d.elderlyFriendly && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                        Elderly Friendly
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500 mt-1">
                    {d.address} • Contact: {d.contactPerson || '—'} ({d.contactPhone || '—'}) • Booking Cost:{' '}
                    {formatCurrency(d.totalBookingCost)}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <p className="text-sm font-bold text-stone-900">
                      {occupiedCount}/{totalCap} beds
                    </p>
                    <p className="text-[11px] text-stone-500">{dRooms.length} rooms</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddRoomDharId(d.id)}
                    className="no-print inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Room
                  </button>
                </div>
              </div>

              <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {dRooms.map((r) => {
                  const occupants = state.pilgrims.filter((p) => p.roomId === r.id);
                  const remaining = r.capacity - occupants.length;
                  const seniorCount = occupants.filter(isSeniorOrMobilityNeed).length;
                  return (
                    <div
                      key={r.id}
                      className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                        remaining < 0
                          ? 'border-rose-300 bg-rose-50/40'
                          : occupants.length > 0
                            ? 'border-stone-200 bg-white'
                            : 'border-dashed border-stone-300 bg-stone-50/50'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-stone-900">
                              Room {r.roomNumber}{' '}
                              <span className="text-xs font-medium text-stone-500">
                                ({r.floorNumber === 0 ? 'Ground Floor' : `Floor ${r.floorNumber}`})
                              </span>
                            </p>
                            <p className="text-[11px] text-stone-500 capitalize">
                              {r.roomType} • {r.capacity} beds • {r.isAc ? 'AC' : 'Non-AC'}
                              {r.hasAttachedBath ? ' • Attached Bath' : ''}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              remaining < 0
                                ? 'bg-rose-100 text-rose-800'
                                : remaining === 0
                                  ? 'bg-stone-200 text-stone-700'
                                  : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {occupants.length}/{r.capacity}
                          </span>
                        </div>

                        {seniorCount > 0 && r.floorNumber > 0 && !d.hasLift && (
                          <p className="mt-1.5 text-[10px] font-semibold text-rose-700">
                            ⚠ {seniorCount} senior(s) assigned on floor {r.floorNumber} without lift
                          </p>
                        )}

                        <div className="mt-2.5 space-y-1">
                          {occupants.length === 0 ? (
                            <p className="text-xs text-stone-400 italic">No pilgrims assigned yet</p>
                          ) : (
                            occupants.map((occ) => {
                              const g = groupMap.get(occ.groupId);
                              return (
                                <div
                                  key={occ.id}
                                  className="flex items-center justify-between gap-2 rounded-md bg-stone-50 px-2 py-1 text-[11px]"
                                >
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span
                                      className="h-2 w-2 rounded-full shrink-0"
                                      style={{ backgroundColor: g?.color || '#78716c' }}
                                    />
                                    <span className="truncate font-medium text-stone-800">
                                      {occ.fullName}
                                    </span>
                                    <span className={occ.age >= 60 ? 'text-rose-700 font-semibold' : 'text-stone-500'}>
                                      {occ.age}y
                                    </span>
                                    {occ.mobilityFlag !== 'none' && (
                                      <span className="rounded bg-amber-100 px-1 text-[9px] font-bold text-amber-800">
                                        {MOBILITY_LABELS[occ.mobilityFlag].short}
                                      </span>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => assignPilgrimRoom(occ.id, null)}
                                    className="no-print text-stone-400 hover:text-rose-600 shrink-0"
                                    title="Remove from room"
                                  >
                                    <UserMinus className="h-3 w-3" />
                                  </button>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>

                      <div className="no-print flex justify-between items-center pt-2 border-t border-stone-100">
                        <span className="text-[11px] text-stone-500">
                          {remaining >= 0 ? `${remaining} bed(s) free` : `${Math.abs(remaining)} over capacity`}
                        </span>
                        <button
                          type="button"
                          onClick={() => setAssignModalRoomId(r.id)}
                          className="text-xs font-semibold text-amber-700 hover:text-amber-800"
                        >
                          + Assign
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Assign Group / Pilgrim to Room Modal */}
      {activeAssignRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4">
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-stone-900">
                  Assign to Room {activeAssignRoom.roomNumber}
                </h3>
                <p className="text-xs text-stone-500">
                  Capacity: {activeAssignRoom.capacity} beds • Floor {activeAssignRoom.floorNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalRoomId(null)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <p className="text-xs font-bold uppercase text-stone-500 mb-2">Assign Whole Group</p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {state.groups.map((g) => {
                  const cnt = state.pilgrims.filter((p) => p.groupId === g.id).length;
                  return (
                    <div
                      key={g.id}
                      className="flex items-center justify-between rounded-lg border border-stone-200 px-3 py-2 text-xs"
                    >
                      <span>
                        <strong>{g.groupCode}</strong> — {g.headName} ({cnt} people)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          assignGroupRoom(g.id, activeAssignRoom.id);
                          setAssignModalRoomId(null);
                          showNotice(`Assigned ${g.headName}'s group to Room ${activeAssignRoom.roomNumber}`);
                        }}
                        className="rounded bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700"
                      >
                        Assign Group
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase text-stone-500 mb-2">
                Assign Unassigned Pilgrim ({unassignedPilgrims.length})
              </p>
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {unassignedPilgrims.slice(0, 50).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-stone-100 bg-stone-50 px-3 py-1.5 text-xs"
                  >
                    <span>
                      {p.fullName} ({p.age}y {p.gender})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        assignPilgrimRoom(p.id, activeAssignRoom.id);
                        showNotice(`Assigned ${p.fullName} to Room ${activeAssignRoom.roomNumber}`);
                      }}
                      className="text-teal-700 font-semibold hover:underline"
                    >
                      + Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Dharmashala Modal */}
      {showAddDhar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newDhar.name.trim()) return;
              addDharmashala({
                name: newDhar.name.trim(),
                address: newDhar.address.trim(),
                distanceToTempleM: Math.max(0, Number(newDhar.distanceToTempleM) || 0),
                hasLift: newDhar.hasLift,
                elderlyFriendly: newDhar.elderlyFriendly,
                contactPerson: newDhar.contactPerson.trim(),
                contactPhone: newDhar.contactPhone.trim(),
                totalBookingCost: Math.max(0, Number(newDhar.totalBookingCost) || 0),
                notes: newDhar.notes.trim(),
              });
              setShowAddDhar(false);
              setNewDhar({
                name: '',
                address: '',
                distanceToTempleM: '250',
                hasLift: true,
                elderlyFriendly: true,
                contactPerson: '',
                contactPhone: '',
                totalBookingCost: '0',
                notes: '',
              });
            }}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">Add Dharmashala</h3>
              <button type="button" onClick={() => setShowAddDhar(false)} className="text-stone-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="block text-xs">
              <span className="font-medium text-stone-600">Name *</span>
              <input
                required
                value={newDhar.name}
                onChange={(e) => setNewDhar({ ...newDhar, name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-stone-600">Address / Gate</span>
              <input
                value={newDhar.address}
                onChange={(e) => setNewDhar({ ...newDhar, address: e.target.value })}
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="font-medium text-stone-600">Distance to Temple (m)</span>
                <input
                  type="number"
                  min={0}
                  value={newDhar.distanceToTempleM}
                  onChange={(e) => setNewDhar({ ...newDhar, distanceToTempleM: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="font-medium text-stone-600">Booking Cost (₹)</span>
                <input
                  type="number"
                  min={0}
                  value={newDhar.totalBookingCost}
                  onChange={(e) => setNewDhar({ ...newDhar, totalBookingCost: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="font-medium text-stone-600">Contact Person</span>
                <input
                  value={newDhar.contactPerson}
                  onChange={(e) => setNewDhar({ ...newDhar, contactPerson: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="font-medium text-stone-600">Contact Phone</span>
                <input
                  value={newDhar.contactPhone}
                  onChange={(e) => setNewDhar({ ...newDhar, contactPhone: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div className="flex gap-4 text-xs pt-1">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={newDhar.hasLift}
                  onChange={(e) => setNewDhar({ ...newDhar, hasLift: e.target.checked })}
                />
                Has Lift / Elevator
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={newDhar.elderlyFriendly}
                  onChange={(e) => setNewDhar({ ...newDhar, elderlyFriendly: e.target.checked })}
                />
                Elderly Friendly
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddDhar(false)}
                className="rounded-lg border border-stone-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Save Dharmashala
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Room Modal */}
      {addRoomDharId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newRoom.roomNumber.trim()) return;
              addRoom({
                dharmashalaId: addRoomDharId,
                roomNumber: newRoom.roomNumber.trim(),
                floorNumber: Math.max(0, Number(newRoom.floorNumber) || 0),
                roomType: newRoom.roomType,
                capacity: Math.max(1, Number(newRoom.capacity) || 1),
                hasAttachedBath: newRoom.hasAttachedBath,
                isAc: newRoom.isAc,
                elderlyFriendly: newRoom.elderlyFriendly,
                notes: newRoom.notes.trim(),
              });
              setAddRoomDharId(null);
              setNewRoom({
                roomNumber: '',
                floorNumber: '0',
                roomType: 'shared',
                capacity: '6',
                hasAttachedBath: true,
                isAc: false,
                elderlyFriendly: true,
                notes: '',
              });
            }}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">Add Room / Hall</h3>
              <button type="button" onClick={() => setAddRoomDharId(null)} className="text-stone-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="font-medium text-stone-600">Room Number *</span>
                <input
                  required
                  value={newRoom.roomNumber}
                  onChange={(e) => setNewRoom({ ...newRoom, roomNumber: e.target.value })}
                  placeholder="G-05 or 101"
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="font-medium text-stone-600">Floor (0 = Ground)</span>
                <input
                  type="number"
                  min={0}
                  value={newRoom.floorNumber}
                  onChange={(e) => setNewRoom({ ...newRoom, floorNumber: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="font-medium text-stone-600">Type</span>
                <select
                  value={newRoom.roomType}
                  onChange={(e) =>
                    setNewRoom({
                      ...newRoom,
                      roomType: e.target.value as 'private' | 'shared' | 'hall',
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                >
                  <option value="private">Private Room</option>
                  <option value="shared">Shared Room</option>
                  <option value="hall">Hall / Dormitory</option>
                </select>
              </label>
              <label className="block">
                <span className="font-medium text-stone-600">Bed Capacity</span>
                <input
                  type="number"
                  min={1}
                  value={newRoom.capacity}
                  onChange={(e) => setNewRoom({ ...newRoom, capacity: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-4 text-xs pt-1">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={newRoom.hasAttachedBath}
                  onChange={(e) => setNewRoom({ ...newRoom, hasAttachedBath: e.target.checked })}
                />
                Attached Bath
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={newRoom.isAc}
                  onChange={(e) => setNewRoom({ ...newRoom, isAc: e.target.checked })}
                />
                AC Room
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={newRoom.elderlyFriendly}
                  onChange={(e) => setNewRoom({ ...newRoom, elderlyFriendly: e.target.checked })}
                />
                Elderly Friendly
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddRoomDharId(null)}
                className="rounded-lg border border-stone-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Save Room
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
