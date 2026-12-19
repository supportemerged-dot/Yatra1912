'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Bus,
  HeartHandshake,
  IndianRupee,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useYatra } from '@/lib/store';
import { formatCurrency } from '@/lib/format';
import { isSeniorOrMobilityNeed } from '@/lib/allocators';

export default function DashboardPage() {
  const { state, hydrated } = useYatra();

  if (!hydrated) {
    return (
      <div className="py-12 text-center text-sm text-stone-500">
        Loading YatraManager...
      </div>
    );
  }

  if (state.activeRole === 'group_head') {
    const myGroup =
      state.groups.find((g) => g.id === state.activeGroupId) || state.groups[0];
    if (!myGroup) {
      return (
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          No group linked to this login yet.
        </div>
      );
    }
    const myMembers = state.pilgrims.filter((p) => p.groupId === myGroup.id);
    const busMap = new Map(state.buses.map((b) => [b.id, b]));
    const seatMapLocal = new Map(state.seats.map((s) => [s.id, s]));
    const roomMap = new Map(state.rooms.map((r) => [r.id, r]));
    const dharMap = new Map(state.dharmashalas.map((d) => [d.id, d]));
    const myPayments = state.payments.filter((p) => p.groupId === myGroup.id);
    const myPaid = myPayments.reduce((sum, p) => sum + p.amount, 0);
    const myFee = myGroup.feePerPersonOverride ?? state.trip.defaultFeePerPerson;
    const myDue = myMembers.length * myFee;
    const myBalance = myDue - myPaid;
    const myPoojas = state.poojaRegistrations.filter((r) => r.groupId === myGroup.id);
    const slotMap = new Map(state.poojaSlots.map((s) => [s.id, s]));

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <span className="inline-block rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-semibold text-purple-900 mb-1.5">
              {myGroup.groupCode} • Group Head Portal
            </span>
            <h2 className="text-2xl font-bold text-stone-900">
              {myGroup.title || `${myGroup.headName} Group`}
            </h2>
            <p className="text-sm text-stone-600">
              Head: {myGroup.headName} ({myGroup.headPhone}) • {myGroup.villageCity || '—'}
            </p>
          </div>
          <Link
            href="/pooja"
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
          >
            Book Pooja Slot <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase text-stone-500">Group Members</p>
            <p className="mt-2 text-3xl font-bold text-stone-900">{myMembers.length}</p>
            <p className="text-xs text-stone-500 mt-1">
              {myMembers.filter(isSeniorOrMobilityNeed).length} senior / mobility care
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5">
            <p className="text-xs font-semibold uppercase text-emerald-800">Amount Paid</p>
            <p className="mt-2 text-3xl font-bold text-emerald-950">{formatCurrency(myPaid)}</p>
            <p className="text-xs text-emerald-800 mt-1">
              {myBalance <= 0 ? 'Paid in full' : `Balance due: ${formatCurrency(myBalance)}`}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-5">
            <p className="text-xs font-semibold uppercase text-amber-800">Pooja Bookings</p>
            <p className="mt-2 text-3xl font-bold text-amber-950">{myPoojas.length}</p>
            <p className="text-xs text-amber-800 mt-1">
              {myPoojas.length === 0 ? 'No pooja slots booked yet' : 'Confirmed / pending slots'}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white overflow-x-auto">
          <div className="px-5 py-3.5 border-b border-stone-100">
            <h3 className="font-semibold text-stone-900">Your Members — Bus Berths &amp; Room Allocation</h3>
          </div>
          <table className="w-full text-xs">
            <thead className="bg-stone-50 text-stone-500 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-2 text-left">Name</th>
                <th className="px-3 py-2 text-left">Age / Gender</th>
                <th className="px-3 py-2 text-left">Bus Berth</th>
                <th className="px-4 py-2 text-left">Dharmashala &amp; Room</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {myMembers.map((m) => {
                const b = m.busId ? busMap.get(m.busId) : undefined;
                const s = m.seatId ? seatMapLocal.get(m.seatId) : undefined;
                const r = m.roomId ? roomMap.get(m.roomId) : undefined;
                const d = r ? dharMap.get(r.dharmashalaId) : undefined;
                return (
                  <tr key={m.id}>
                    <td className="px-4 py-2.5 font-semibold text-stone-900">{m.fullName}</td>
                    <td className="px-3 py-2.5 text-stone-600">{m.age}y • {m.gender}</td>
                    <td className="px-3 py-2.5 text-teal-800 font-medium">
                      {b && s ? `${b.busNumber} • ${s.seatLabel} (${s.deck})` : 'Pending allocation'}
                    </td>
                    <td className="px-4 py-2.5 text-stone-700">
                      {r && d ? `${d.name} • Room ${r.roomNumber} (Floor ${r.floorNumber}, ${d.distanceToTempleM}m)` : 'Pending allocation'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {myPoojas.length > 0 && (
          <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-2.5">
            <h3 className="font-semibold text-stone-900">Your Registered Pooja Slots</h3>
            {myPoojas.map((reg) => {
              const slot = slotMap.get(reg.slotId);
              return (
                <div key={reg.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-stone-50 px-4 py-2.5 text-xs">
                  <div>
                    <p className="font-bold text-stone-900">{slot?.title || 'Pooja Slot'}</p>
                    <p className="text-stone-600">
                      {slot?.templeName} • {slot?.poojaDate} • {slot?.timeSlot} • Sankalp: {reg.sankalpName}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800 capitalize self-center">
                    {reg.status} ({reg.participantCount} people)
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const totalPilgrims = state.pilgrims.length;
  const seniors = state.pilgrims.filter(isSeniorOrMobilityNeed);
  const busAssigned = state.pilgrims.filter((p) => p.seatId).length;
  const roomAssigned = state.pilgrims.filter((p) => p.roomId).length;

  const seatMap = new Map(state.seats.map((s) => [s.id, s]));
  const seniorsOnLower = seniors.filter((p) => {
    const s = p.seatId ? seatMap.get(p.seatId) : undefined;
    return s?.deck === 'lower';
  }).length;
  const seniorsOnUpper = seniors.filter((p) => {
    const s = p.seatId ? seatMap.get(p.seatId) : undefined;
    return s?.deck === 'upper';
  }).length;

  const totalSeats = state.seats.filter((s) => !s.isBlocked).length;
  const totalBeds = state.rooms.reduce((sum, r) => sum + r.capacity, 0);

  // Financials
  const totalDue = state.groups.reduce((sum, g) => {
    const count = state.pilgrims.filter((p) => p.groupId === g.id).length;
    const fee = g.feePerPersonOverride ?? state.trip.defaultFeePerPerson;
    return sum + count * fee;
  }, 0);
  const totalPaid = state.payments.reduce((sum, p) => sum + p.amount, 0);
  const totalExpenses = state.expenses.reduce((sum, e) => sum + e.amount, 0);
  const netBalance = totalPaid - totalExpenses;
  const pendingDues = Math.max(0, totalDue - totalPaid);

  const canSeeFinance = state.activeRole === 'admin' || state.activeRole === 'accounts';
  const canSeeOps = state.activeRole === 'admin' || state.activeRole === 'coordinator';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-stone-900">
            Yatra Operations Overview
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            {state.trip.startDate} to {state.trip.endDate} • Default fee{' '}
            {formatCurrency(state.trip.defaultFeePerPerson)} / pilgrim
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/groups"
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50"
          >
            <Users className="h-4 w-4 text-amber-600" />
            Manage Groups
          </Link>
          {canSeeOps && (
            <Link
              href="/buses"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-amber-700 shadow-sm"
            >
              <Bus className="h-4 w-4" />
              Open Sleeper Seat Map
            </Link>
          )}
        </div>
      </div>

      {/* Senior Alert Banner */}
      {seniorsOnUpper > 0 && canSeeOps && (
        <div className="flex items-start sm:items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-900">
          <div className="flex items-start gap-2.5 text-sm">
            <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong>{seniorsOnUpper}</strong> senior/mobility-need pilgrim(s) are currently placed on an{' '}
              <strong>Upper Berth</strong>. Reassign them via drag-and-drop or run Auto-Allocate.
            </span>
          </div>
          <Link
            href="/buses"
            className="shrink-0 text-xs font-semibold text-rose-800 underline hover:text-rose-950"
          >
            Fix now
          </Link>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between text-stone-500 text-xs font-medium uppercase">
            <span>Total Pilgrims</span>
            <Users className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-stone-900">
            {totalPilgrims.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Across {state.groups.length.toLocaleString('en-IN')} registered groups
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between text-stone-500 text-xs font-medium uppercase">
            <span>Senior / Priority Care</span>
            <HeartHandshake className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-stone-900">
            {seniors.length.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {seniorsOnLower} on lower berths •{' '}
            {seniors.length - seniorsOnLower - seniorsOnUpper} awaiting seat
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between text-stone-500 text-xs font-medium uppercase">
            <span>Bus Berths Filled</span>
            <Bus className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-stone-900">
            {busAssigned}
            <span className="text-lg font-medium text-stone-400"> / {totalSeats}</span>
          </p>
          <div className="mt-2 h-2 w-full rounded-full bg-stone-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-teal-600"
              style={{
                width: `${totalSeats > 0 ? Math.min(100, (busAssigned / totalSeats) * 100) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between text-stone-500 text-xs font-medium uppercase">
            <span>Dharmashala Beds Filled</span>
            <Building2 className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-stone-900">
            {roomAssigned}
            <span className="text-lg font-medium text-stone-400"> / {totalBeds}</span>
          </p>
          <div className="mt-2 h-2 w-full rounded-full bg-stone-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-blue-600"
              style={{
                width: `${totalBeds > 0 ? Math.min(100, (roomAssigned / totalBeds) * 100) : 0}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Finance Snapshot */}
      {canSeeFinance && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5">
            <div className="flex items-center gap-2 text-emerald-800 text-xs font-semibold uppercase">
              <TrendingUp className="h-4 w-4" />
              Payments Received
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-950">
              {formatCurrency(totalPaid)}
            </p>
            <p className="text-xs text-emerald-800 mt-1">
              Pending Dues: {formatCurrency(pendingDues)} (of {formatCurrency(totalDue)})
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-5">
            <div className="flex items-center gap-2 text-amber-800 text-xs font-semibold uppercase">
              <TrendingDown className="h-4 w-4" />
              Expenses Done
            </div>
            <p className="mt-2 text-2xl font-bold text-amber-950">
              {formatCurrency(totalExpenses)}
            </p>
            <p className="text-xs text-amber-800 mt-1">
              Across {state.expenses.length} recorded vendor entries
            </p>
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <div className="flex items-center gap-2 text-stone-600 text-xs font-semibold uppercase">
              <IndianRupee className="h-4 w-4" />
              Cash-in-Hand Balance
            </div>
            <p
              className={`mt-2 text-2xl font-bold ${
                netBalance >= 0 ? 'text-stone-900' : 'text-rose-700'
              }`}
            >
              {formatCurrency(netBalance)}
            </p>
            <Link
              href="/finance"
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800 mt-1"
            >
              Open ledger & receipts <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* Fleet & Dharmashala Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-stone-900">Sleeper Coach Fleet</h3>
            {canSeeOps && (
              <Link
                href="/buses"
                className="text-xs font-medium text-amber-700 hover:underline inline-flex items-center gap-1"
              >
                Open seat map <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
          <div className="space-y-3">
            {state.buses.map((bus) => {
              const busSeats = state.seats.filter((s) => s.busId === bus.id && !s.isBlocked);
              const assigned = state.pilgrims.filter((p) => p.busId === bus.id && p.seatId);
              const busSeniors = assigned.filter(isSeniorOrMobilityNeed).length;
              return (
                <div
                  key={bus.id}
                  className="flex items-center justify-between rounded-lg border border-stone-100 bg-stone-50 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-stone-900">
                      {bus.busNumber}{' '}
                      <span className="font-normal text-stone-500">({bus.regPlate || 'No plate'})</span>
                    </p>
                    <p className="text-xs text-stone-500">
                      Coordinator: {bus.coordinatorName || 'Unassigned'} • {busSeniors} seniors (60+/mobility)
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-stone-900">
                      {assigned.length}/{busSeats.length}
                    </p>
                    <p className="text-[11px] text-stone-500">berths filled</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-stone-900">Dharmashalas by Temple Distance</h3>
            {canSeeOps && (
              <Link
                href="/rooms"
                className="text-xs font-medium text-amber-700 hover:underline inline-flex items-center gap-1"
              >
                Allocate rooms <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
          <div className="space-y-3">
            {[...state.dharmashalas]
              .sort((a, b) => a.distanceToTempleM - b.distanceToTempleM)
              .map((d) => {
                const dRooms = state.rooms.filter((r) => r.dharmashalaId === d.id);
                const cap = dRooms.reduce((sum, r) => sum + r.capacity, 0);
                const roomIds = new Set(dRooms.map((r) => r.id));
                const filled = state.pilgrims.filter((p) => p.roomId && roomIds.has(p.roomId)).length;
                return (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-lg border border-stone-100 bg-stone-50 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-stone-900 truncate">{d.name}</p>
                      <p className="text-xs text-stone-500">
                        <strong className="text-teal-700">{d.distanceToTempleM}m</strong> from temple •{' '}
                        {d.hasLift ? 'Lift Available' : 'Stairs Only'} • {dRooms.length} rooms
                      </p>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <p className="text-sm font-bold text-stone-900">
                        {filled}/{cap}
                      </p>
                      <p className="text-[11px] text-stone-500">beds filled</p>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
}
