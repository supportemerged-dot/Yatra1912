'use client';

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { useYatra } from '@/lib/store';
import { formatCurrency, MOBILITY_LABELS } from '@/lib/format';
import {
  parsePilgrimImportCsv,
  SAMPLE_CSV_CONTENT,
  type CsvImportPreview,
} from '@/lib/csv-import';
import type { BerthPref, Gender, MobilityFlag } from '@/types/yatra';

const PAGE_SIZE = 20;

export default function GroupsPage() {
  const {
    state,
    hydrated,
    addGroupWithMembers,
    bulkImportGroups,
    addPilgrimToGroup,
    deletePilgrim,
    deleteGroup,
  } = useYatra();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(
    state.groups[0]?.id || null
  );
  const [showAddGroup, setShowAddGroup] = useState(false);
  const [showImportCsv, setShowImportCsv] = useState(false);
  const [importPreview, setImportPreview] = useState<CsvImportPreview | null>(null);
  const [importing, setImporting] = useState(false);
  const [importToast, setImportToast] = useState<string | null>(null);
  const [addMemberGroupId, setAddMemberGroupId] = useState<string | null>(null);

  const [newGroup, setNewGroup] = useState({
    title: '',
    headName: '',
    headPhone: '',
    villageCity: '',
    preferredNotes: '',
  });
  const [draftMembers, setDraftMembers] = useState<
    Array<{
      fullName: string;
      age: string;
      gender: Gender;
      mobilityFlag: MobilityFlag;
      berthPref: BerthPref;
      isHead: boolean;
    }>
  >([
    { fullName: '', age: '55', gender: 'M', mobilityFlag: 'none', berthPref: 'auto', isHead: true },
  ]);

  const [singleMember, setSingleMember] = useState({
    fullName: '',
    age: '60',
    gender: 'M' as Gender,
    mobilityFlag: 'none' as MobilityFlag,
    berthPref: 'lower' as BerthPref,
    isHead: false,
  });

  const busMap = useMemo(() => new Map(state.buses.map((b) => [b.id, b])), [state.buses]);
  const seatMap = useMemo(() => new Map(state.seats.map((s) => [s.id, s])), [state.seats]);
  const roomMap = useMemo(() => new Map(state.rooms.map((r) => [r.id, r])), [state.rooms]);
  const dharMap = useMemo(
    () => new Map(state.dharmashalas.map((d) => [d.id, d])),
    [state.dharmashalas]
  );

  const membersByGroup = useMemo(() => {
    const map = new Map<string, typeof state.pilgrims>();
    for (const p of state.pilgrims) {
      const arr = map.get(p.groupId) || [];
      arr.push(p);
      map.set(p.groupId, arr);
    }
    return map;
  }, [state.pilgrims]);

  const paidByGroup = useMemo(() => {
    const map = new Map<string, number>();
    for (const pay of state.payments) {
      map.set(pay.groupId, (map.get(pay.groupId) || 0) + pay.amount);
    }
    return map;
  }, [state.payments]);

  const filteredGroups = useMemo(() => {
    const baseGroups =
      state.activeRole === 'group_head' && state.activeGroupId
        ? state.groups.filter((g) => g.id === state.activeGroupId)
        : state.groups;
    const q = search.trim().toLowerCase();
    if (!q) return baseGroups;
    return baseGroups.filter((g) => {
      if (
        (g.title || '').toLowerCase().includes(q) ||
        g.headName.toLowerCase().includes(q) ||
        g.headPhone.toLowerCase().includes(q) ||
        g.groupCode.toLowerCase().includes(q) ||
        g.villageCity.toLowerCase().includes(q)
      ) {
        return true;
      }
      const members = membersByGroup.get(g.id) || [];
      return members.some((m) => m.fullName.toLowerCase().includes(q));
    });
  }, [state.groups, state.activeRole, state.activeGroupId, search, membersByGroup]);

  const totalPages = Math.max(1, Math.ceil(filteredGroups.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageGroups = filteredGroups.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const canEdit = state.activeRole === 'admin' || state.activeRole === 'coordinator';

  if (!hydrated) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading groups...</div>;
  }

  const handleSaveGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroup.headName.trim() || !newGroup.headPhone.trim()) return;
    const validMembers = draftMembers
      .filter((m) => m.fullName.trim())
      .map((m) => ({
        fullName: m.fullName.trim(),
        age: Math.max(0, Math.min(120, Number(m.age) || 0)),
        gender: m.gender,
        mobilityFlag: m.mobilityFlag,
        berthPref: m.berthPref,
        isHead: m.isHead,
      }));
    addGroupWithMembers(
      {
        title: newGroup.title.trim() || `${newGroup.headName.trim()} Group`,
        headName: newGroup.headName.trim(),
        headPhone: newGroup.headPhone.trim(),
        villageCity: newGroup.villageCity.trim(),
        expectedCount: Math.max(1, validMembers.length),
        preferredNotes: newGroup.preferredNotes.trim(),
      },
      validMembers.length > 0
        ? validMembers
        : [
            {
              fullName: newGroup.headName.trim(),
              age: 45,
              gender: 'M',
              mobilityFlag: 'none',
              berthPref: 'auto',
              isHead: true,
            },
          ]
    );
    setShowAddGroup(false);
    setNewGroup({ title: '', headName: '', headPhone: '', villageCity: '', preferredNotes: '' });
    setDraftMembers([
      { fullName: '', age: '55', gender: 'M', mobilityFlag: 'none', berthPref: 'auto', isHead: true },
    ]);
  };

  const handleExportCsv = () => {
    const header = [
      'GroupCode',
      'GroupHead',
      'HeadPhone',
      'City',
      'PilgrimName',
      'Age',
      'Gender',
      'Mobility',
      'BerthPref',
      'Bus',
      'Seat',
      'Deck',
      'Dharmashala',
      'Room',
    ];
    const groupMap = new Map(state.groups.map((g) => [g.id, g]));
    const rows = state.pilgrims.map((p) => {
      const g = groupMap.get(p.groupId);
      const b = p.busId ? busMap.get(p.busId) : undefined;
      const s = p.seatId ? seatMap.get(p.seatId) : undefined;
      const r = p.roomId ? roomMap.get(p.roomId) : undefined;
      const d = r ? dharMap.get(r.dharmashalaId) : undefined;
      return [
        g?.groupCode || '',
        g?.headName || '',
        g?.headPhone || '',
        g?.villageCity || '',
        p.fullName,
        p.age,
        p.gender,
        p.mobilityFlag,
        p.berthPref,
        b?.busNumber || '',
        s?.seatLabel || '',
        s?.deck || '',
        d?.name || '',
        r?.roomNumber || '',
      ]
        .map((v) => `"${String(v).replaceAll('"', '""')}"`)
        .join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yatra-pilgrims-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV_CONTENT], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'yatra-import-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-stone-900">Groups &amp; Pilgrims</h2>
          <p className="text-sm text-stone-600">
            Showing {filteredGroups.length.toLocaleString('en-IN')} groups •{' '}
            {state.pilgrims.length.toLocaleString('en-IN')} registered pilgrims (paginated for 5,000+ scale)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => {
                  setImportPreview(null);
                  setShowImportCsv(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100"
              >
                <Upload className="h-4 w-4" />
                Import CSV
              </button>
              <button
                type="button"
                onClick={() => setShowAddGroup(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <Plus className="h-4 w-4" />
                Register Group
              </button>
            </>
          )}
        </div>
      </div>

      {importToast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{importToast}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="h-4 w-4 text-stone-400 absolute left-3 top-2.5" />
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search group head, phone, city, or pilgrim name..."
          className="w-full rounded-xl border border-stone-200 bg-white pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>

      {/* Groups Accordion List */}
      <div className="space-y-2.5">
        {pageGroups.map((g) => {
          const members = (membersByGroup.get(g.id) || []).sort((a, b) => b.age - a.age);
          const expanded = expandedGroupId === g.id;
          const seniorCount = members.filter((m) => m.age >= 60 || m.mobilityFlag !== 'none').length;
          const fee = g.feePerPersonOverride ?? state.trip.defaultFeePerPerson;
          const due = members.length * fee;
          const paid = paidByGroup.get(g.id) || 0;
          const balance = due - paid;

          return (
            <div key={g.id} className="rounded-xl border border-stone-200 bg-white overflow-hidden">
              <div
                onClick={() => setExpandedGroupId(expanded ? null : g.id)}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 cursor-pointer hover:bg-stone-50"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {expanded ? (
                    <ChevronDown className="h-4 w-4 text-stone-400 shrink-0" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-stone-400 shrink-0" />
                  )}
                  <span
                    className="h-3 w-3 rounded-full shrink-0"
                    style={{ backgroundColor: g.color }}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-stone-900 truncate">
                      {g.title || `${g.headName} Group`}
                      <span className="ml-2 rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-600">
                        {g.groupCode}
                      </span>
                    </p>
                    <p className="text-xs text-stone-500 truncate">
                      Head: <strong className="text-stone-700">{g.headName}</strong> ({g.headPhone}) •{' '}
                      {g.villageCity || '—'} • {members.length} members •{' '}
                      <strong className="text-rose-700">{seniorCount} senior/care</strong>
                      {g.preferredNotes ? ` • ${g.preferredNotes}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span
                    className={`rounded-full px-2.5 py-1 font-semibold ${
                      balance <= 0
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {balance <= 0 ? 'Paid' : `Due ${formatCurrency(balance)}`}
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAddMemberGroupId(g.id);
                      }}
                      className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100 inline-flex items-center gap-1"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Add Member
                    </button>
                  )}
                  {state.activeRole === 'admin' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm(`Delete group ${g.groupCode} and its ${members.length} members?`)) {
                          deleteGroup(g.id);
                        }
                      }}
                      className="rounded-lg p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete group"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {expanded && (
                <div className="border-t border-stone-100 overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-stone-50 text-stone-500 uppercase text-[11px]">
                      <tr>
                        <th className="px-4 py-2 text-left">Pilgrim</th>
                        <th className="px-3 py-2 text-left">Age / Gender</th>
                        <th className="px-3 py-2 text-left">Mobility / Pref</th>
                        <th className="px-3 py-2 text-left">Bus Seat</th>
                        <th className="px-3 py-2 text-left">Dharmashala / Room</th>
                        {state.activeRole === 'admin' && <th className="px-3 py-2 text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {members.map((m) => {
                        const bus = m.busId ? busMap.get(m.busId) : undefined;
                        const seat = m.seatId ? seatMap.get(m.seatId) : undefined;
                        const room = m.roomId ? roomMap.get(m.roomId) : undefined;
                        const dhar = room ? dharMap.get(room.dharmashalaId) : undefined;
                        return (
                          <tr key={m.id} className="hover:bg-stone-50/70">
                            <td className="px-4 py-2.5 font-medium text-stone-900">
                              {m.fullName}
                              {m.isHead && (
                                <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                  HEAD
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              <span className={m.age >= 60 ? 'font-semibold text-rose-700' : 'text-stone-700'}>
                                {m.age} yrs • {m.gender}
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${MOBILITY_LABELS[m.mobilityFlag].tone}`}>
                                {MOBILITY_LABELS[m.mobilityFlag].short}
                              </span>
                              <span className="ml-1.5 text-stone-500 capitalize">
                                {m.berthPref.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              {bus && seat ? (
                                <span className="font-medium text-teal-800">
                                  {bus.busNumber} • {seat.seatLabel} ({seat.deck})
                                </span>
                              ) : (
                                <span className="text-stone-400">Unassigned</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              {room && dhar ? (
                                <span className="text-stone-800">
                                  {dhar.name.split(' ')[0]} • Rm {room.roomNumber} (F{room.floorNumber}, {dhar.distanceToTempleM}m)
                                </span>
                              ) : (
                                <span className="text-stone-400">Unassigned</span>
                              )}
                            </td>
                            {state.activeRole === 'admin' && (
                              <td className="px-3 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => deletePilgrim(m.id)}
                                  className="text-stone-400 hover:text-rose-600"
                                  title="Remove member"
                                >
                                  <Trash2 className="h-3.5 w-3.5 inline" />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-stone-600 pt-2">
          <span>
            Page {currentPage} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Register Group Modal */}
      {showAddGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4">
          <form
            onSubmit={handleSaveGroup}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">Register New Group</h3>
              <button
                type="button"
                onClick={() => setShowAddGroup(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-stone-600">Group Title *</span>
              <input
                required
                value={newGroup.title}
                onChange={(e) => setNewGroup({ ...newGroup, title: e.target.value })}
                placeholder="e.g. Joshi Family Group / Pune Bhajan Mandal"
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block">
                <span className="text-xs font-medium text-stone-600">Group Head Name *</span>
                <input
                  required
                  value={newGroup.headName}
                  onChange={(e) => setNewGroup({ ...newGroup, headName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-stone-600">Head Mobile *</span>
                <input
                  required
                  value={newGroup.headPhone}
                  onChange={(e) => setNewGroup({ ...newGroup, headPhone: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-stone-600">Village / City</span>
                <input
                  value={newGroup.villageCity}
                  onChange={(e) => setNewGroup({ ...newGroup, villageCity: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-stone-600">Notes (seating/room preference)</span>
              <input
                value={newGroup.preferredNotes}
                onChange={(e) => setNewGroup({ ...newGroup, preferredNotes: e.target.value })}
                placeholder="e.g. Aged parents need front lower berths & ground floor room"
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              />
            </label>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-stone-600">Group Members</span>
                <button
                  type="button"
                  onClick={() =>
                    setDraftMembers((prev) => [
                      ...prev,
                      {
                        fullName: '',
                        age: '30',
                        gender: 'F',
                        mobilityFlag: 'none',
                        berthPref: 'auto',
                        isHead: false,
                      },
                    ])
                  }
                  className="text-xs font-semibold text-amber-700 hover:underline"
                >
                  + Add Row
                </button>
              </div>
              {draftMembers.map((m, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    placeholder="Full name"
                    value={m.fullName}
                    onChange={(e) =>
                      setDraftMembers((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, fullName: e.target.value } : row))
                      )
                    }
                    className="col-span-4 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={m.age}
                    onChange={(e) =>
                      setDraftMembers((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, age: e.target.value } : row))
                      )
                    }
                    className="col-span-2 rounded-lg border border-stone-200 px-2 py-1.5 text-xs"
                  />
                  <select
                    value={m.gender}
                    onChange={(e) =>
                      setDraftMembers((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, gender: e.target.value as Gender } : row))
                      )
                    }
                    className="col-span-2 rounded-lg border border-stone-200 px-1.5 py-1.5 text-xs"
                  >
                    <option value="M">Male</option>
                    <option value="F">Female</option>
                    <option value="O">Other</option>
                  </select>
                  <select
                    value={m.mobilityFlag}
                    onChange={(e) =>
                      setDraftMembers((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, mobilityFlag: e.target.value as MobilityFlag } : row
                        )
                      )
                    }
                    className="col-span-3 rounded-lg border border-stone-200 px-1.5 py-1.5 text-xs"
                  >
                    <option value="none">Normal</option>
                    <option value="walking_difficulty">Walk Assist</option>
                    <option value="wheelchair">Wheelchair</option>
                    <option value="medical">Medical</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftMembers((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev))
                    }
                    className="col-span-1 text-stone-400 hover:text-rose-600 text-xs"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddGroup(false)}
                className="rounded-lg border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Save Group
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Member to Existing Group Modal */}
      {addMemberGroupId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!singleMember.fullName.trim()) return;
              addPilgrimToGroup(addMemberGroupId, {
                fullName: singleMember.fullName.trim(),
                age: Number(singleMember.age) || 0,
                gender: singleMember.gender,
                mobilityFlag: singleMember.mobilityFlag,
                berthPref: singleMember.berthPref,
                isHead: singleMember.isHead,
              });
              setAddMemberGroupId(null);
              setSingleMember({
                fullName: '',
                age: '60',
                gender: 'M',
                mobilityFlag: 'none',
                berthPref: 'lower',
                isHead: false,
              });
            }}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">Add Member to Group</h3>
              <button
                type="button"
                onClick={() => setAddMemberGroupId(null)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="block text-sm">
              <span className="text-xs font-medium text-stone-600">Full Name *</span>
              <input
                required
                value={singleMember.fullName}
                onChange={(e) => setSingleMember({ ...singleMember, fullName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <label className="block">
                <span className="text-xs font-medium text-stone-600">Age *</span>
                <input
                  type="number"
                  min={0}
                  max={120}
                  required
                  value={singleMember.age}
                  onChange={(e) => setSingleMember({ ...singleMember, age: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-stone-600">Gender</span>
                <select
                  value={singleMember.gender}
                  onChange={(e) =>
                    setSingleMember({ ...singleMember, gender: e.target.value as Gender })
                  }
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                >
                  <option value="M">Male</option>
                  <option value="F">Female</option>
                  <option value="O">Other</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-stone-600">Mobility / Care</span>
                <select
                  value={singleMember.mobilityFlag}
                  onChange={(e) =>
                    setSingleMember({
                      ...singleMember,
                      mobilityFlag: e.target.value as MobilityFlag,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                >
                  <option value="none">Normal</option>
                  <option value="walking_difficulty">Walking Difficulty</option>
                  <option value="wheelchair">Wheelchair Needed</option>
                  <option value="medical">Medical Priority</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-stone-600">Berth Preference</span>
                <select
                  value={singleMember.berthPref}
                  onChange={(e) =>
                    setSingleMember({ ...singleMember, berthPref: e.target.value as BerthPref })
                  }
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                >
                  <option value="auto">Auto</option>
                  <option value="front_lower">Front Lower</option>
                  <option value="lower">Lower</option>
                  <option value="upper">Upper</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddMemberGroupId(null)}
                className="rounded-lg border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Add Member
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Bulk Import CSV Modal */}
      {showImportCsv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-teal-600" />
                <h3 className="text-lg font-bold text-stone-900">Bulk Import Pilgrims (CSV)</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowImportCsv(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              Export your Excel sheet as <strong>.csv</strong> (UTF-8) with columns like{' '}
              <code className="rounded bg-stone-100 px-1 py-0.5 font-mono">GroupCode</code>,{' '}
              <code className="rounded bg-stone-100 px-1 py-0.5 font-mono">GroupHead</code>,{' '}
              <code className="rounded bg-stone-100 px-1 py-0.5 font-mono">HeadPhone</code>,{' '}
              <code className="rounded bg-stone-100 px-1 py-0.5 font-mono">PilgrimName</code>,{' '}
              <code className="rounded bg-stone-100 px-1 py-0.5 font-mono">Age</code>,{' '}
              <code className="rounded bg-stone-100 px-1 py-0.5 font-mono">Gender</code>,{' '}
              <code className="rounded bg-stone-100 px-1 py-0.5 font-mono">Mobility</code>. Rows sharing the same GroupCode or HeadPhone are grouped automatically.
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-stone-300 bg-stone-50 p-4">
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const text = await file.text();
                  setImportPreview(parsePilgrimImportCsv(text));
                }}
                className="text-xs text-stone-700 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-teal-700"
              />
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="text-xs font-semibold text-amber-700 hover:underline"
              >
                Download Sample CSV
              </button>
            </div>

            {importPreview && (
              <div className="space-y-2 text-xs">
                {importPreview.errors.length > 0 ? (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800 space-y-1">
                    {importPreview.errors.map((err, i) => (
                      <p key={i}>• {err}</p>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 space-y-1">
                    <p className="font-semibold">
                      Ready to import {importPreview.groups.length.toLocaleString('en-IN')} groups (
                      {importPreview.totalPilgrims.toLocaleString('en-IN')} pilgrims)
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      Detected <strong>{importPreview.seniorCount}</strong> senior / mobility-care pilgrims
                      {importPreview.skippedRows > 0
                        ? ` • Skipped ${importPreview.skippedRows} blank rows`
                        : ''}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowImportCsv(false)}
                className="rounded-lg border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  importing ||
                  !importPreview ||
                  importPreview.errors.length > 0 ||
                  importPreview.groups.length === 0
                }
                onClick={async () => {
                  if (!importPreview) return;
                  setImporting(true);
                  try {
                    await bulkImportGroups(importPreview.groups);
                    setImportToast(
                      `Imported ${importPreview.groups.length.toLocaleString('en-IN')} groups (${importPreview.totalPilgrims.toLocaleString('en-IN')} pilgrims). Open Bus Seat Map or Rooms to auto-allocate them!`
                    );
                    setShowImportCsv(false);
                    setImportPreview(null);
                    setTimeout(() => setImportToast(null), 6000);
                  } catch {
                    // syncError banner already explains the failure
                  } finally {
                    setImporting(false);
                  }
                }}
                className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-40"
              >
                {importing ? 'Importing…' : 'Confirm Import'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
