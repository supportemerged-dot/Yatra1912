'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Ban,
  Bus as BusIcon,
  CheckCircle2,
  GripVertical,
  Plus,
  Printer,
  Search,
  Sparkles,
  UserMinus,
  X,
} from 'lucide-react';
import { useYatra } from '@/lib/store';
import { BUS_LAYOUT_META } from '@/lib/bus-templates';
import { isSeniorOrMobilityNeed } from '@/lib/allocators';
import { MOBILITY_LABELS } from '@/lib/format';
import type { BusLayoutType, BusSeat, DeckType, Pilgrim } from '@/types/yatra';

export default function BusesPage() {
  const {
    state,
    hydrated,
    addBus,
    toggleSeatBlocked,
    moveOrSwapSeat,
    runBusAutoAllocation,
  } = useYatra();

  const [selectedBusId, setSelectedBusId] = useState<string>(state.buses[0]?.id || '');
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'senior' | 'mobility'>('all');
  const [dragPilgrimId, setDragPilgrimId] = useState<string | null>(null);
  const [dragOverSeatId, setDragOverSeatId] = useState<string | null>(null);
  const [selectedPilgrimId, setSelectedPilgrimId] = useState<string | null>(null);
  const [activeSeatId, setActiveSeatId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showAddBus, setShowAddBus] = useState(false);

  const [newBus, setNewBus] = useState({
    busNumber: `BUS-${String(state.buses.length + 1).padStart(2, '0')}`,
    regPlate: '',
    layoutType: 'sleeper_2x1_30' as BusLayoutType,
    driverName: '',
    driverPhone: '',
    coordinatorName: '',
    coordinatorPhone: '',
    departurePoint: 'Main Temple Gate',
  });

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const activeBus =
    state.buses.find((b) => b.id === selectedBusId) || state.buses[0] || null;

  const groupMap = useMemo(
    () => new Map(state.groups.map((g) => [g.id, g])),
    [state.groups]
  );

  const seatOccupantMap = useMemo(() => {
    const map = new Map<string, Pilgrim>();
    for (const p of state.pilgrims) {
      if (p.seatId) map.set(p.seatId, p);
    }
    return map;
  }, [state.pilgrims]);

  const unassignedPilgrims = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.pilgrims
      .filter((p) => !p.seatId)
      .filter((p) => {
        if (filterMode === 'senior') return p.age >= 60;
        if (filterMode === 'mobility') return p.mobilityFlag !== 'none';
        return true;
      })
      .filter((p) => {
        if (!q) return true;
        const g = groupMap.get(p.groupId);
        return (
          p.fullName.toLowerCase().includes(q) ||
          (g?.headName.toLowerCase().includes(q) ?? false) ||
          (g?.groupCode.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.age - a.age)
      .slice(0, 120);
  }, [state.pilgrims, search, filterMode, groupMap]);

  const totalUnassigned = state.pilgrims.filter((p) => !p.seatId).length;

  const busSeats = useMemo(
    () => (activeBus ? state.seats.filter((s) => s.busId === activeBus.id) : []),
    [activeBus, state.seats]
  );

  const isSleeper = activeBus
    ? BUS_LAYOUT_META[activeBus.layoutType].isSleeper
    : true;

  const activeSeat = activeSeatId
    ? state.seats.find((s) => s.id === activeSeatId) || null
    : null;
  const activeSeatOccupant = activeSeat ? seatOccupantMap.get(activeSeat.id) || null : null;

  if (!hydrated) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading seat map...</div>;
  }

  if (state.activeRole === 'accounts') {
    return (
      <div className="rounded-xl border border-stone-200 bg-white p-8 text-center">
        <p className="text-base font-semibold text-stone-900">Restricted to Admin & Coordinator</p>
        <p className="text-sm text-stone-500 mt-1">
          Switch the Active Role Preview in the sidebar to view or edit bus seat allocations.
        </p>
      </div>
    );
  }

  const handleSeatDrop = (targetSeat: BusSeat) => {
    setDragOverSeatId(null);
    if (!dragPilgrimId) return;
    if (targetSeat.isBlocked) {
      showNotice(`Berth ${targetSeat.seatLabel} is blocked/unavailable.`);
      setDragPilgrimId(null);
      return;
    }
    const dragged = state.pilgrims.find((p) => p.id === dragPilgrimId);
    const occupant = seatOccupantMap.get(targetSeat.id);
    moveOrSwapSeat(dragPilgrimId, targetSeat.id);
    if (occupant && dragged) {
      showNotice(`Swapped ${dragged.fullName} ↔ ${occupant.fullName} (${targetSeat.seatLabel})`);
    } else if (dragged) {
      showNotice(`Assigned ${dragged.fullName} to ${activeBus?.busNumber} • ${targetSeat.seatLabel}`);
    }
    setDragPilgrimId(null);
    setSelectedPilgrimId(null);
  };

  const handleSeatClick = (seat: BusSeat) => {
    // Click-to-place/swap mode for touch devices
    if (selectedPilgrimId) {
      if (seat.isBlocked) {
        showNotice(`Berth ${seat.seatLabel} is blocked.`);
        return;
      }
      const moving = state.pilgrims.find((p) => p.id === selectedPilgrimId);
      const occupant = seatOccupantMap.get(seat.id);
      if (occupant?.id === selectedPilgrimId) {
        setSelectedPilgrimId(null);
        return;
      }
      moveOrSwapSeat(selectedPilgrimId, seat.id);
      if (occupant && moving) {
        showNotice(`Swapped ${moving.fullName} ↔ ${occupant.fullName}`);
      } else if (moving) {
        showNotice(`Placed ${moving.fullName} on ${seat.seatLabel}`);
      }
      setSelectedPilgrimId(null);
      return;
    }
    setActiveSeatId(seat.id);
  };

  const handleAutoAllocateAll = () => {
    const res = runBusAutoAllocation({ preserveExisting: false });
    showNotice(
      `Auto-allocated ${res.assignedCount}/${state.pilgrims.length} pilgrims • ${res.seniorsOnLower}/${res.seniorsTotal} seniors on Lower berths (${res.seniorsOnFrontLower} Front Lower) • ${res.groupsKeptTogether}/${res.totalGroupsWithMembers} groups together`
    );
  };

  const handleAutoFillUnassigned = () => {
    const res = runBusAutoAllocation({ preserveExisting: true });
    showNotice(
      `Filled unassigned pilgrims • ${res.assignedCount} total seated • ${res.unassignedCount} remaining unassigned`
    );
  };

  const handleMoveToOtherBus = (pilgrimId: string, targetBusId: string) => {
    const targetFreeSeat = state.seats
      .filter((s) => s.busId === targetBusId && !s.isBlocked && !seatOccupantMap.has(s.id))
      .sort((a, b) => a.priorityRank - b.priorityRank)[0];
    if (!targetFreeSeat) {
      showNotice('No empty berth left on that bus!');
      return;
    }
    const targetBus = state.buses.find((b) => b.id === targetBusId);
    moveOrSwapSeat(pilgrimId, targetFreeSeat.id);
    setActiveSeatId(null);
    showNotice(`Moved to ${targetBus?.busNumber} • berth ${targetFreeSeat.seatLabel}`);
  };

  const handleCreateBus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBus.busNumber.trim()) return;
    addBus(newBus);
    setShowAddBus(false);
    setNewBus({
      busNumber: `BUS-${String(state.buses.length + 2).padStart(2, '0')}`,
      regPlate: '',
      layoutType: 'sleeper_2x1_30',
      driverName: '',
      driverPhone: '',
      coordinatorName: '',
      coordinatorPhone: '',
      departurePoint: 'Main Temple Gate',
    });
    showNotice(`Added ${newBus.busNumber} to fleet.`);
  };

  const renderSeatCard = (seat: BusSeat) => {
    const occ = seatOccupantMap.get(seat.id);
    const group = occ ? groupMap.get(occ.groupId) : undefined;
    const isSenior = occ ? isSeniorOrMobilityNeed(occ) : false;
    const seniorOnUpperWarning = occ && isSenior && seat.deck === 'upper';
    const isOver = dragOverSeatId === seat.id;
    const isSelectedSeat = activeSeatId === seat.id;
    const isSelectedPilgrim = occ && selectedPilgrimId === occ.id;

    return (
      <div
        key={seat.id}
        draggable={Boolean(occ)}
        onDragStart={() => {
          if (occ) setDragPilgrimId(occ.id);
        }}
        onDragEnd={() => {
          setDragPilgrimId(null);
          setDragOverSeatId(null);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!seat.isBlocked) setDragOverSeatId(seat.id);
        }}
        onDragLeave={() => setDragOverSeatId(null)}
        onDrop={(e) => {
          e.preventDefault();
          handleSeatDrop(seat);
        }}
        onClick={() => handleSeatClick(seat)}
        className={`relative rounded-xl border-2 p-2.5 min-h-[76px] transition-all cursor-pointer select-none ${
          seat.isBlocked
            ? 'border-dashed border-stone-300 bg-stone-100 text-stone-400'
            : isOver
              ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-300 scale-[1.02]'
              : seniorOnUpperWarning
                ? 'border-rose-500 bg-rose-50'
                : isSelectedPilgrim
                  ? 'border-teal-600 bg-teal-50 ring-2 ring-teal-300'
                  : isSelectedSeat
                    ? 'border-amber-600 bg-amber-50/70'
                    : occ
                      ? 'border-stone-200 bg-white hover:border-amber-400 shadow-xs'
                      : 'border-dashed border-stone-300 bg-stone-50/80 hover:border-amber-400 hover:bg-amber-50/30'
        }`}
      >
        <div className="flex items-center justify-between gap-1 mb-1">
          <span className="text-[11px] font-bold text-stone-700 flex items-center gap-1">
            {seat.seatLabel}
            {seat.zone === 'front' && (
              <span className="rounded bg-amber-100 px-1 py-0.5 text-[9px] font-semibold text-amber-800">
                FRONT
              </span>
            )}
          </span>
          {seat.isBlocked ? (
            <Ban className="h-3.5 w-3.5 text-stone-400" />
          ) : occ && group ? (
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ backgroundColor: group.color }}
              title={`${group.groupCode} — ${group.headName}`}
            />
          ) : null}
        </div>

        {seat.isBlocked ? (
          <p className="text-[11px] font-medium text-stone-400">Blocked</p>
        ) : occ ? (
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-stone-900 leading-tight line-clamp-1">
              {occ.fullName}
            </p>
            <div className="flex flex-wrap items-center gap-1 text-[10px]">
              <span
                className={`rounded px-1.5 py-0.2 font-semibold ${
                  occ.age >= 60
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-stone-100 text-stone-600'
                }`}
              >
                {occ.age}y {occ.gender}
              </span>
              {occ.mobilityFlag !== 'none' && (
                <span className="rounded bg-amber-100 text-amber-900 px-1 font-semibold">
                  {occ.mobilityFlag === 'wheelchair' ? 'WC' : occ.mobilityFlag === 'medical' ? 'MED' : 'WA'}
                </span>
              )}
              {seniorOnUpperWarning && (
                <AlertTriangle className="h-3 w-3 text-rose-600" />
              )}
            </div>
            <p className="text-[10px] text-stone-500 truncate">{group?.groupCode}</p>
          </div>
        ) : (
          <p className="text-[11px] text-stone-400 italic mt-1">Empty — Drop here</p>
        )}
      </div>
    );
  };

  const renderDeck = (deck: DeckType) => {
    const deckSeats = busSeats.filter((s) => s.deck === deck);
    const maxRow = Math.max(0, ...deckSeats.map((s) => s.rowNum));
    const rows = Array.from({ length: maxRow }, (_, i) => i + 1);

    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-stone-100">
          <div>
            <h4 className="text-sm font-bold text-stone-900 uppercase tracking-wide">
              {deck === 'lower' ? 'Lower Deck (Senior Priority)' : 'Upper Deck'}
            </h4>
            <p className="text-[11px] text-stone-500">
              {deck === 'lower'
                ? 'Front rows reserved first for 60+ & mobility care'
                : 'Best for younger adults & flexible travelers'}
            </p>
          </div>
          <span className="rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-stone-700">
            Driver Front ↑
          </span>
        </div>

        <div className="space-y-2.5">
          {rows.map((r) => {
            const rowSeats = deckSeats.filter((s) => s.rowNum === r);
            if (isSleeper) {
              const single = rowSeats.find((s) => s.colPos === 'left_single');
              const aisle = rowSeats.find((s) => s.colPos === 'right_aisle');
              const win = rowSeats.find((s) => s.colPos === 'right_window');
              return (
                <div key={r} className="grid grid-cols-[1fr_24px_1fr_1fr] gap-2 items-stretch">
                  {single ? renderSeatCard(single) : <div />}
                  <div className="flex items-center justify-center text-[9px] font-semibold text-stone-300 uppercase">
                    {r === 1 ? '▲' : r}
                  </div>
                  {aisle ? renderSeatCard(aisle) : <div />}
                  {win ? renderSeatCard(win) : <div />}
                </div>
              );
            }
            // 2x2 seater
            const lw = rowSeats.find((s) => s.colPos === 'left_window');
            const la = rowSeats.find((s) => s.colPos === 'left_aisle');
            const ra = rowSeats.find((s) => s.colPos === 'right_aisle');
            const rw = rowSeats.find((s) => s.colPos === 'right_window');
            return (
              <div key={r} className="grid grid-cols-[1fr_1fr_20px_1fr_1fr] gap-1.5 items-stretch">
                {lw ? renderSeatCard(lw) : <div />}
                {la ? renderSeatCard(la) : <div />}
                <div className="flex items-center justify-center text-[9px] font-semibold text-stone-300">
                  {r}
                </div>
                {ra ? renderSeatCard(ra) : <div />}
                {rw ? renderSeatCard(rw) : <div />}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // Printable manifest rows for active bus
  const manifestRows = busSeats
    .map((seat) => ({ seat, occ: seatOccupantMap.get(seat.id) }))
    .filter((x) => x.occ);

  return (
    <div className="space-y-5">
      {/* Header Actions */}
      <div className="no-print flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-stone-900">Sleeper Bus Seat Allocation</h2>
          <p className="text-sm text-stone-600">
            Drag &amp; drop any pilgrim onto a berth to assign or swap — or click to select &amp; click a seat on touchscreens.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowAddBus(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          >
            <Plus className="h-4 w-4" />
            Add Bus
          </button>
          <button
            type="button"
            onClick={handleAutoFillUnassigned}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100"
          >
            <Sparkles className="h-4 w-4" />
            Fill Unassigned ({totalUnassigned})
          </button>
          <button
            type="button"
            onClick={handleAutoAllocateAll}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 shadow-xs"
          >
            <Sparkles className="h-4 w-4" />
            Re-Allocate All (Senior First)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          >
            <Printer className="h-4 w-4" />
            Print Manifest
          </button>
        </div>
      </div>

      {toast && (
        <div className="no-print flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Bus Selector Tabs */}
      <div className="no-print flex gap-2 overflow-x-auto pb-1">
        {state.buses.map((bus) => {
          const total = state.seats.filter((s) => s.busId === bus.id && !s.isBlocked).length;
          const filled = state.pilgrims.filter((p) => p.busId === bus.id && p.seatId).length;
          const selected = activeBus?.id === bus.id;
          return (
            <button
              key={bus.id}
              type="button"
              onClick={() => {
                setSelectedBusId(bus.id);
                setActiveSeatId(null);
              }}
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-left shrink-0 transition-colors ${
                selected
                  ? 'border-amber-500 bg-amber-50 text-amber-950 shadow-xs'
                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
              }`}
            >
              <BusIcon className={`h-4 w-4 ${selected ? 'text-amber-600' : 'text-stone-400'}`} />
              <div>
                <p className="text-xs font-bold">{bus.busNumber}</p>
                <p className="text-[11px] text-stone-500">
                  {filled}/{total} filled • {bus.regPlate || 'Coach'}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Drag-and-Drop Workspace */}
      <div className="no-print grid grid-cols-1 xl:grid-cols-[310px_1fr] gap-5 items-start">
        {/* Unassigned Pilgrims Tray */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (dragPilgrimId) {
              moveOrSwapSeat(dragPilgrimId, null);
              showNotice('Moved pilgrim back to Unassigned tray.');
              setDragPilgrimId(null);
            }
          }}
          className="rounded-2xl border border-stone-200 bg-white p-4 xl:sticky xl:top-20"
        >
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-stone-900">
              Unassigned ({totalUnassigned})
            </h3>
            <span className="text-[10px] font-medium text-stone-500">Drop here to unseat</span>
          </div>

          <div className="relative mb-2">
            <Search className="h-3.5 w-3.5 text-stone-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, group head..."
              className="w-full rounded-lg border border-stone-200 bg-stone-50 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="flex gap-1 mb-3">
            {(['all', 'senior', 'mobility'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setFilterMode(m)}
                className={`flex-1 rounded-md py-1 text-[11px] font-semibold capitalize transition-colors ${
                  filterMode === m
                    ? 'bg-amber-600 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {m === 'all' ? 'All' : m === 'senior' ? '60+' : 'Mobility'}
              </button>
            ))}
          </div>

          {selectedPilgrimId && (
            <div className="mb-2 flex items-center justify-between rounded-lg bg-teal-50 border border-teal-200 px-2.5 py-1.5 text-[11px] text-teal-900">
              <span className="font-medium truncate">
                Tap any berth to place/swap selected pilgrim
              </span>
              <button
                type="button"
                onClick={() => setSelectedPilgrimId(null)}
                className="ml-2 text-teal-700 hover:text-teal-950 font-bold"
              >
                ✕
              </button>
            </div>
          )}

          <div className="space-y-1.5 max-h-[460px] overflow-y-auto pr-1">
            {unassignedPilgrims.length === 0 ? (
              <p className="text-xs text-stone-400 text-center py-6">
                All matching pilgrims are seated!
              </p>
            ) : (
              unassignedPilgrims.map((p) => {
                const g = groupMap.get(p.groupId);
                const selected = selectedPilgrimId === p.id;
                return (
                  <div
                    key={p.id}
                    draggable
                    onDragStart={() => setDragPilgrimId(p.id)}
                    onDragEnd={() => setDragPilgrimId(null)}
                    onClick={() => setSelectedPilgrimId(selected ? null : p.id)}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 cursor-grab active:cursor-grabbing transition-colors ${
                      selected
                        ? 'border-teal-600 bg-teal-50'
                        : 'border-stone-200 bg-stone-50 hover:border-amber-400'
                    }`}
                  >
                    <GripVertical className="h-3.5 w-3.5 text-stone-400 shrink-0" />
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: g?.color || '#78716c' }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-stone-900 truncate">{p.fullName}</p>
                      <p className="text-[10px] text-stone-500 truncate">
                        {p.age}y {p.gender} • {g?.groupCode}
                        {p.mobilityFlag !== 'none' ? ` • ${MOBILITY_LABELS[p.mobilityFlag].short}` : ''}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Lower & Upper Deck Coach View */}
        <div className="space-y-4">
          {activeBus && (
            <div className="rounded-xl border border-stone-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-stone-600">
                <span>
                  <strong className="text-stone-900">{activeBus.busNumber}</strong> ({BUS_LAYOUT_META[activeBus.layoutType].label})
                </span>
                <span>Driver: {activeBus.driverName || '—'} {activeBus.driverPhone}</span>
                <span>Coordinator: {activeBus.coordinatorName || '—'} {activeBus.coordinatorPhone}</span>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded border border-rose-500 bg-rose-100" />
                  Senior on Upper (Alert)
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="rounded bg-amber-100 px-1 text-[9px] font-bold text-amber-800">WC</span>
                  Wheelchair
                </span>
              </div>
            </div>
          )}

          {activeBus && (
            <div className={`grid gap-4 ${isSleeper ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1 max-w-2xl'}`}>
              {renderDeck('lower')}
              {isSleeper && renderDeck('upper')}
            </div>
          )}

          {/* Selected Berth Inspector */}
          {activeSeat && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase text-amber-800">
                  Berth {activeSeat.seatLabel} • {activeSeat.deck} deck • {activeSeat.zone}
                </p>
                {activeSeatOccupant ? (
                  <p className="text-sm font-semibold text-stone-900 mt-0.5">
                    {activeSeatOccupant.fullName} ({activeSeatOccupant.age}y {activeSeatOccupant.gender}) •{' '}
                    {groupMap.get(activeSeatOccupant.groupId)?.headName} group •{' '}
                    {MOBILITY_LABELS[activeSeatOccupant.mobilityFlag].label}
                  </p>
                ) : (
                  <p className="text-sm text-stone-600 mt-0.5">
                    {activeSeat.isBlocked ? 'Currently blocked/unavailable.' : 'Empty berth ready for assignment.'}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {activeSeatOccupant && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPilgrimId(activeSeatOccupant.id);
                        setActiveSeatId(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-teal-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                      Swap Seat
                    </button>

                    {state.buses.length > 1 && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) handleMoveToOtherBus(activeSeatOccupant.id, e.target.value);
                        }}
                        className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800"
                      >
                        <option value="">Move to bus…</option>
                        {state.buses
                          .filter((b) => b.id !== activeBus?.id)
                          .map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.busNumber}
                            </option>
                          ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        moveOrSwapSeat(activeSeatOccupant.id, null);
                        setActiveSeatId(null);
                        showNotice(`Unseated ${activeSeatOccupant.fullName}`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                      Unseat
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => toggleSeatBlocked(activeSeat.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                >
                  <Ban className="h-3.5 w-3.5" />
                  {activeSeat.isBlocked ? 'Unblock' : 'Block Berth'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Print-only Bus Passenger Manifest */}
      <div className="hidden print:block space-y-4">
        <div className="border-b pb-3">
          <h2 className="text-xl font-bold">
            {state.trip.name} — {activeBus?.busNumber} Passenger Manifest
          </h2>
          <p className="text-xs text-stone-600">
            Reg: {activeBus?.regPlate} | Driver: {activeBus?.driverName} ({activeBus?.driverPhone}) | Coordinator: {activeBus?.coordinatorName} ({activeBus?.coordinatorPhone})
          </p>
        </div>
        <table className="w-full text-xs border-collapse border border-stone-400">
          <thead>
            <tr className="bg-stone-100">
              <th className="border border-stone-400 px-2 py-1 text-left">Berth</th>
              <th className="border border-stone-400 px-2 py-1 text-left">Deck / Zone</th>
              <th className="border border-stone-400 px-2 py-1 text-left">Pilgrim Name</th>
              <th className="border border-stone-400 px-2 py-1 text-left">Age / Gender</th>
              <th className="border border-stone-400 px-2 py-1 text-left">Group Head</th>
              <th className="border border-stone-400 px-2 py-1 text-left">Head Phone</th>
              <th className="border border-stone-400 px-2 py-1 text-left">Care Note</th>
            </tr>
          </thead>
          <tbody>
            {manifestRows.map(({ seat, occ }) => {
              if (!occ) return null;
              const g = groupMap.get(occ.groupId);
              return (
                <tr key={seat.id}>
                  <td className="border border-stone-400 px-2 py-1 font-bold">{seat.seatLabel}</td>
                  <td className="border border-stone-400 px-2 py-1 capitalize">{seat.deck} / {seat.zone}</td>
                  <td className="border border-stone-400 px-2 py-1">{occ.fullName}</td>
                  <td className="border border-stone-400 px-2 py-1">{occ.age} / {occ.gender}</td>
                  <td className="border border-stone-400 px-2 py-1">{g?.headName} ({g?.groupCode})</td>
                  <td className="border border-stone-400 px-2 py-1">{g?.headPhone}</td>
                  <td className="border border-stone-400 px-2 py-1">{occ.mobilityFlag === 'none' ? '' : MOBILITY_LABELS[occ.mobilityFlag].short}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add Bus Modal */}
      {showAddBus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4">
          <form
            onSubmit={handleCreateBus}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">Add New Bus / Coach</h3>
              <button
                type="button"
                onClick={() => setShowAddBus(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <label className="block">
                <span className="text-xs font-medium text-stone-600">Bus Number *</span>
                <input
                  required
                  value={newBus.busNumber}
                  onChange={(e) => setNewBus({ ...newBus, busNumber: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-stone-600">Registration Plate</span>
                <input
                  value={newBus.regPlate}
                  onChange={(e) => setNewBus({ ...newBus, regPlate: e.target.value })}
                  placeholder="MH-12-AB-1234"
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <label className="block text-sm">
              <span className="text-xs font-medium text-stone-600">Coach Layout</span>
              <select
                value={newBus.layoutType}
                onChange={(e) =>
                  setNewBus({ ...newBus, layoutType: e.target.value as BusLayoutType })
                }
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              >
                {Object.entries(BUS_LAYOUT_META).map(([k, meta]) => (
                  <option key={k} value={k}>
                    {meta.label} — {meta.description}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <label className="block">
                <span className="text-xs font-medium text-stone-600">Driver Name</span>
                <input
                  value={newBus.driverName}
                  onChange={(e) => setNewBus({ ...newBus, driverName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-stone-600">Driver Phone</span>
                <input
                  value={newBus.driverPhone}
                  onChange={(e) => setNewBus({ ...newBus, driverPhone: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-stone-600">Coordinator Name</span>
                <input
                  value={newBus.coordinatorName}
                  onChange={(e) => setNewBus({ ...newBus, coordinatorName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-stone-600">Coordinator Phone</span>
                <input
                  value={newBus.coordinatorPhone}
                  onChange={(e) => setNewBus({ ...newBus, coordinatorPhone: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddBus(false)}
                className="rounded-lg border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Create Bus
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
