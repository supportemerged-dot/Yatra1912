'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  Bus,
  BusLayoutType,
  Dharmashala,
  Expense,
  Group,
  Payment,
  Pilgrim,
  PoojaRegistration,
  PoojaSlot,
  Room,
  Trip,
  UserRole,
  YatraState,
} from '@/types/yatra';
import { buildSeedState } from './seed-data';
import { BUS_LAYOUT_META, generateSeatsForBus } from './bus-templates';
import {
  assignOrSwapSeat,
  autoAllocateBuses,
  autoAllocateRooms,
  type BusAllocationResult,
  type RoomAllocationResult,
} from './allocators';
import { GROUP_COLORS } from './format';
import { getSupabaseEnv } from './supabase/config';
import type { ParsedImportGroup } from './csv-import';
import {
  dbAddDharmashala,
  dbAddExpense,
  dbAddPayment,
  dbAddPilgrim,
  dbAddPoojaRegistration,
  dbAddPoojaSlot,
  dbAddRoom,
  dbAssignGroupRoom,
  dbAssignOrSwapSeat,
  dbAssignPilgrimRoom,
  dbBulkImportGroups,
  dbCreateBusWithSeats,
  dbCreateGroupWithMembers,
  dbDeleteExpense,
  dbDeleteGroup,
  dbDeletePayment,
  dbDeletePilgrim,
  dbDeletePoojaRegistration,
  dbPersistBusAllocations,
  dbPersistRoomAllocations,
  dbSignOut,
  dbToggleSeatBlocked,
  dbUpdateTrip,
  getCurrentSupabaseSession,
  loadYatraStateFromSupabase,
} from './supabase/yatra-api';

const STORAGE_KEY = 'yatra-manager-state-v1';
const SESSION_KEY = 'yatra-manager-session-v1';

export type SyncMode = 'local' | 'supabase';

interface LocalSession {
  name: string;
  email: string;
  role: UserRole;
  groupId?: string | null;
}

interface YatraContextValue {
  state: YatraState;
  hydrated: boolean;
  syncMode: SyncMode;
  supabaseConfigured: boolean;
  isAuthenticated: boolean;
  userName: string | null;
  userEmail: string | null;
  syncBusy: boolean;
  syncError: string | null;
  clearSyncError: () => void;
  refreshFromServer: () => Promise<void>;
  localLogin: (session: LocalSession) => void;
  signOut: () => Promise<void>;
  setActiveRole: (role: UserRole) => void;
  updateTrip: (patch: Partial<Trip>) => void;
  addGroupWithMembers: (
    group: Omit<Group, 'id' | 'tripId' | 'groupCode' | 'color' | 'createdAt'>,
    members: Array<Omit<Pilgrim, 'id' | 'tripId' | 'groupId' | 'busId' | 'seatId' | 'roomId'>>
  ) => void;
  bulkImportGroups: (parsedGroups: ParsedImportGroup[]) => Promise<void>;
  addPilgrimToGroup: (
    groupId: string,
    member: Omit<Pilgrim, 'id' | 'tripId' | 'groupId' | 'busId' | 'seatId' | 'roomId'>
  ) => void;
  deletePilgrim: (pilgrimId: string) => void;
  deleteGroup: (groupId: string) => void;
  addBus: (bus: {
    busNumber: string;
    regPlate: string;
    layoutType: BusLayoutType;
    driverName: string;
    driverPhone: string;
    coordinatorName: string;
    coordinatorPhone: string;
    departurePoint: string;
  }) => void;
  toggleSeatBlocked: (seatId: string) => void;
  moveOrSwapSeat: (pilgrimId: string, targetSeatId: string | null) => void;
  runBusAutoAllocation: (options?: {
    preserveExisting?: boolean;
    onlyBusId?: string | null;
  }) => BusAllocationResult;
  addDharmashala: (d: Omit<Dharmashala, 'id' | 'tripId'>) => void;
  addRoom: (r: Omit<Room, 'id'>) => void;
  assignPilgrimRoom: (pilgrimId: string, roomId: string | null) => void;
  assignGroupRoom: (groupId: string, roomId: string | null) => void;
  runRoomAutoAllocation: (options?: { preserveExisting?: boolean }) => RoomAllocationResult;
  addPayment: (p: Omit<Payment, 'id' | 'tripId' | 'receiptNo' | 'createdAt'>) => Payment;
  deletePayment: (paymentId: string) => void;
  addExpense: (e: Omit<Expense, 'id' | 'tripId' | 'createdAt'>) => void;
  deleteExpense: (expenseId: string) => void;
  addPoojaSlot: (slot: Omit<PoojaSlot, 'id' | 'tripId'>) => void;
  addPoojaRegistration: (reg: Omit<PoojaRegistration, 'id' | 'tripId' | 'createdAt'>) => void;
  deletePoojaRegistration: (regId: string) => void;
  generateScaleSample: (additionalGroups: number) => void;
  resetDemoData: () => void;
}

const YatraContext = createContext<YatraContextValue | null>(null);

function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function YatraProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<YatraState>(() => buildSeedState());
  const [hydrated, setHydrated] = useState(false);
  const [syncMode, setSyncMode] = useState<SyncMode>('local');
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [userName, setUserName] = useState<string | null>('Demo Admin');
  const [userEmail, setUserEmail] = useState<string | null>('admin@yatra.local');
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const supabaseConfigured = getSupabaseEnv().isConfigured;

  const clearSyncError = useCallback(() => setSyncError(null), []);

  const refreshFromServer = useCallback(async () => {
    if (!supabaseConfigured) return;
    setSyncBusy(true);
    setSyncError(null);
    try {
      const session = await getCurrentSupabaseSession();
      if (!session) {
        setSyncMode('local');
        setIsAuthenticated(false);
        setUserName(null);
        setUserEmail(null);
        return;
      }
      setIsAuthenticated(true);
      setUserName(session.email.split('@')[0]);
      setUserEmail(session.email);
      const remoteState = await loadYatraStateFromSupabase(session.role);
      setState(remoteState);
      setSyncMode('supabase');
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to load data from Supabase');
    } finally {
      setSyncBusy(false);
    }
  }, [supabaseConfigured]);

  useEffect(() => {
    let active = true;
    async function init() {
      if (supabaseConfigured) {
        try {
          const session = await getCurrentSupabaseSession();
          if (session && active) {
            setIsAuthenticated(true);
            setUserName(session.email.split('@')[0]);
            setUserEmail(session.email);
            const remote = await loadYatraStateFromSupabase(session.role);
            if (active) {
              setState(remote);
              setSyncMode('supabase');
              setHydrated(true);
              return;
            }
          } else if (active) {
            setIsAuthenticated(false);
            setUserName(null);
            setUserEmail(null);
          }
        } catch (err) {
          if (active) {
            setSyncError(err instanceof Error ? err.message : 'Supabase connection error');
          }
        }
      }

      // Fallback: Local Preview Mode stored in localStorage
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        const seed = buildSeedState();
        let parsedRole: UserRole | null = null;
        if (saved && active) {
          const parsed = JSON.parse(saved) as Partial<YatraState>;
          if (parsed && parsed.trip && Array.isArray(parsed.pilgrims)) {
            parsedRole = parsed.activeRole || 'admin';
            setState({
              ...seed,
              ...parsed,
              groups: (parsed.groups || seed.groups).map((g) => ({
                ...g,
                title: g.title || `${g.headName} Group`,
              })),
              poojaSlots: Array.isArray(parsed.poojaSlots)
                ? parsed.poojaSlots
                : seed.poojaSlots,
              poojaRegistrations: Array.isArray(parsed.poojaRegistrations)
                ? parsed.poojaRegistrations
                : seed.poojaRegistrations,
            });
          }
        }

        const rawSession = window.localStorage.getItem(SESSION_KEY);
        if (active) {
          if (rawSession === 'logged_out') {
            setIsAuthenticated(false);
            setUserName(null);
            setUserEmail(null);
          } else if (rawSession) {
            const parsedSession = JSON.parse(rawSession) as LocalSession;
            setIsAuthenticated(true);
            setUserName(parsedSession.name);
            setUserEmail(parsedSession.email);
            setState((prev) => ({
              ...prev,
              activeRole: parsedSession.role,
              activeGroupId: parsedSession.groupId ?? null,
            }));
          } else {
            const role = parsedRole || 'admin';
            setIsAuthenticated(true);
            setUserName(
              role === 'admin'
                ? 'Demo Admin'
                : role === 'coordinator'
                  ? 'Demo Coordinator'
                  : role === 'group_head'
                    ? 'Group Head'
                    : 'Demo Accounts'
            );
            setUserEmail(`${role}@yatra.local`);
          }
        }
      } catch {
        // ignore corrupted storage
      } finally {
        if (active) setHydrated(true);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [supabaseConfigured]);

  useEffect(() => {
    if (!hydrated || syncMode !== 'local') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors during huge scale tests
    }
  }, [state, hydrated, syncMode]);

  const runRemote = useCallback(
    (task: () => Promise<void>, refreshAfter = false) => {
      if (syncMode !== 'supabase') return;
      setSyncBusy(true);
      setSyncError(null);
      task()
        .then(async () => {
          if (refreshAfter) {
            const session = await getCurrentSupabaseSession();
            if (session) {
              const fresh = await loadYatraStateFromSupabase(session.role);
              setState(fresh);
            }
          }
        })
        .catch((err) => {
          setSyncError(err instanceof Error ? err.message : 'Supabase sync failed');
        })
        .finally(() => setSyncBusy(false));
    },
    [syncMode]
  );

  const localLogin = useCallback((session: LocalSession) => {
    setIsAuthenticated(true);
    setUserName(session.name);
    setUserEmail(session.email);
    setState((prev) => ({
      ...prev,
      activeRole: session.role,
      activeGroupId: session.groupId ?? null,
    }));
    try {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // ignore
    }
  }, []);

  const signOut = useCallback(async () => {
    if (syncMode === 'supabase' && supabaseConfigured) {
      await dbSignOut();
      setIsAuthenticated(false);
      setUserName(null);
      setUserEmail(null);
      window.location.href = '/login';
      return;
    }

    setIsAuthenticated(false);
    setUserName(null);
    setUserEmail(null);
    try {
      window.localStorage.setItem(SESSION_KEY, 'logged_out');
    } catch {
      // ignore
    }
    window.location.href = '/login';
  }, [syncMode, supabaseConfigured]);

  const setActiveRole = useCallback(
    (role: UserRole) => {
      // In live Supabase mode, role is strictly enforced via Auth JWT app_metadata.
      if (syncMode === 'supabase') return;
      setState((prev) => ({ ...prev, activeRole: role }));
      setUserEmail((prev) => (prev && prev.endsWith('@yatra.local') ? `${role}@yatra.local` : prev));
    },
    [syncMode]
  );

  const updateTrip = useCallback(
    (patch: Partial<Trip>) => {
      const tripId = state.trip.id;
      setState((prev) => ({ ...prev, trip: { ...prev.trip, ...patch } }));
      runRemote(() => dbUpdateTrip(tripId, patch));
    },
    [state.trip.id, runRemote]
  );

  const addGroupWithMembers = useCallback<YatraContextValue['addGroupWithMembers']>(
    (groupInput, membersInput) => {
      const nextIdx = state.groups.length + 1;
      const groupCode = `GRP-${String(nextIdx).padStart(4, '0')}`;
      const tripId = state.trip.id;

      if (syncMode === 'supabase') {
        runRemote(
          () => dbCreateGroupWithMembers(tripId, groupCode, groupInput, membersInput),
          true
        );
        return;
      }

      setState((prev) => {
        const groupId = makeId('grp');
        const newGroup: Group = {
          ...groupInput,
          id: groupId,
          tripId: prev.trip.id,
          groupCode,
          color: GROUP_COLORS[(nextIdx - 1) % GROUP_COLORS.length],
          createdAt: new Date().toISOString().slice(0, 10),
        };
        const newMembers: Pilgrim[] = membersInput.map((m) => ({
          ...m,
          id: makeId('p'),
          tripId: prev.trip.id,
          groupId,
          busId: null,
          seatId: null,
          roomId: null,
        }));
        return {
          ...prev,
          groups: [newGroup, ...prev.groups],
          pilgrims: [...newMembers, ...prev.pilgrims],
        };
      });
    },
    [state.groups.length, state.trip.id, syncMode, runRemote]
  );

  const bulkImportGroups = useCallback<YatraContextValue['bulkImportGroups']>(
    async (parsedGroups) => {
      if (parsedGroups.length === 0) return;
      const startNum = state.groups.length + 1;
      const tripId = state.trip.id;

      if (syncMode === 'supabase') {
        setSyncBusy(true);
        setSyncError(null);
        try {
          await dbBulkImportGroups(tripId, startNum, parsedGroups);
          await refreshFromServer();
        } catch (err) {
          setSyncError(err instanceof Error ? err.message : 'Bulk import failed');
          throw err;
        } finally {
          setSyncBusy(false);
        }
        return;
      }

      setState((prev) => {
        const addedGroups: Group[] = [];
        const addedPilgrims: Pilgrim[] = [];
        parsedGroups.forEach((g, idx) => {
          const groupId = makeId('grp');
          const codeNum = prev.groups.length + idx + 1;
          addedGroups.push({
            id: groupId,
            tripId: prev.trip.id,
            groupCode: `GRP-${String(codeNum).padStart(4, '0')}`,
            title: g.title || `${g.headName} Group`,
            headName: g.headName,
            headPhone: g.headPhone,
            villageCity: g.villageCity,
            expectedCount: Math.max(1, g.members.length),
            preferredNotes: g.preferredNotes || undefined,
            color: GROUP_COLORS[(codeNum - 1) % GROUP_COLORS.length],
            createdAt: new Date().toISOString().slice(0, 10),
          });
          for (const m of g.members) {
            addedPilgrims.push({
              id: makeId('p'),
              tripId: prev.trip.id,
              groupId,
              fullName: m.fullName,
              age: m.age,
              gender: m.gender,
              phone: m.phone,
              isHead: m.isHead,
              mobilityFlag: m.mobilityFlag,
              berthPref: m.berthPref,
              busId: null,
              seatId: null,
              roomId: null,
            });
          }
        });
        return {
          ...prev,
          groups: [...addedGroups, ...prev.groups],
          pilgrims: [...addedPilgrims, ...prev.pilgrims],
        };
      });
    },
    [state.groups.length, state.trip.id, syncMode, refreshFromServer]
  );

  const addPilgrimToGroup = useCallback<YatraContextValue['addPilgrimToGroup']>(
    (groupId, member) => {
      if (syncMode === 'supabase') {
        runRemote(() => dbAddPilgrim(state.trip.id, groupId, member), true);
        return;
      }
      setState((prev) => ({
        ...prev,
        pilgrims: [
          {
            ...member,
            id: makeId('p'),
            tripId: prev.trip.id,
            groupId,
            busId: null,
            seatId: null,
            roomId: null,
          },
          ...prev.pilgrims,
        ],
      }));
    },
    [state.trip.id, syncMode, runRemote]
  );

  const deletePilgrim = useCallback(
    (pilgrimId: string) => {
      setState((prev) => ({
        ...prev,
        pilgrims: prev.pilgrims.filter((p) => p.id !== pilgrimId),
      }));
      runRemote(() => dbDeletePilgrim(pilgrimId));
    },
    [runRemote]
  );

  const deleteGroup = useCallback(
    (groupId: string) => {
      setState((prev) => ({
        ...prev,
        groups: prev.groups.filter((g) => g.id !== groupId),
        pilgrims: prev.pilgrims.filter((p) => p.groupId !== groupId),
        payments: prev.payments.filter((pay) => pay.groupId !== groupId),
      }));
      runRemote(() => dbDeleteGroup(groupId));
    },
    [runRemote]
  );

  const addBus = useCallback<YatraContextValue['addBus']>(
    (input) => {
      if (syncMode === 'supabase') {
        runRemote(() => dbCreateBusWithSeats(state.trip.id, input), true);
        return;
      }
      setState((prev) => {
        const id = makeId('bus');
        const meta = BUS_LAYOUT_META[input.layoutType];
        const newBus: Bus = {
          id,
          tripId: prev.trip.id,
          busNumber: input.busNumber,
          regPlate: input.regPlate,
          layoutType: input.layoutType,
          totalBerths: meta.totalBerths,
          driverName: input.driverName,
          driverPhone: input.driverPhone,
          coordinatorName: input.coordinatorName,
          coordinatorPhone: input.coordinatorPhone,
          departurePoint: input.departurePoint,
          status: 'active',
        };
        const newSeats = generateSeatsForBus(id, input.layoutType);
        return {
          ...prev,
          buses: [...prev.buses, newBus],
          seats: [...prev.seats, ...newSeats],
        };
      });
    },
    [state.trip.id, syncMode, runRemote]
  );

  const toggleSeatBlocked = useCallback(
    (seatId: string) => {
      const target = state.seats.find((s) => s.id === seatId);
      if (!target) return;
      const nextBlocked = !target.isBlocked;
      setState((prev) => ({
        ...prev,
        seats: prev.seats.map((s) =>
          s.id === seatId ? { ...s, isBlocked: nextBlocked } : s
        ),
        pilgrims: nextBlocked
          ? prev.pilgrims.map((p) =>
              p.seatId === seatId ? { ...p, busId: null, seatId: null } : p
            )
          : prev.pilgrims,
      }));
      runRemote(() => dbToggleSeatBlocked(seatId, nextBlocked));
    },
    [state.seats, runRemote]
  );

  const moveOrSwapSeat = useCallback(
    (pilgrimId: string, targetSeatId: string | null) => {
      setState((prev) => ({
        ...prev,
        pilgrims: assignOrSwapSeat(prev.pilgrims, prev.seats, pilgrimId, targetSeatId),
      }));
      runRemote(() => dbAssignOrSwapSeat(pilgrimId, targetSeatId));
    },
    [runRemote]
  );

  const runBusAutoAllocation = useCallback<YatraContextValue['runBusAutoAllocation']>(
    (options) => {
      const computed = autoAllocateBuses(
        state.pilgrims,
        state.groups,
        state.buses,
        state.seats,
        options
      );
      setState((prev) => ({ ...prev, pilgrims: computed.pilgrims }));
      runRemote(() => dbPersistBusAllocations(state.trip.id, computed.pilgrims));
      return computed;
    },
    [state.pilgrims, state.groups, state.buses, state.seats, state.trip.id, runRemote]
  );

  const addDharmashala = useCallback<YatraContextValue['addDharmashala']>(
    (d) => {
      if (syncMode === 'supabase') {
        runRemote(() => dbAddDharmashala(state.trip.id, d), true);
        return;
      }
      setState((prev) => ({
        ...prev,
        dharmashalas: [
          ...prev.dharmashalas,
          { ...d, id: makeId('dh'), tripId: prev.trip.id },
        ],
      }));
    },
    [state.trip.id, syncMode, runRemote]
  );

  const addRoom = useCallback<YatraContextValue['addRoom']>(
    (r) => {
      if (syncMode === 'supabase') {
        runRemote(() => dbAddRoom(r), true);
        return;
      }
      setState((prev) => ({
        ...prev,
        rooms: [...prev.rooms, { ...r, id: makeId('rm') }],
      }));
    },
    [syncMode, runRemote]
  );

  const assignPilgrimRoom = useCallback(
    (pilgrimId: string, roomId: string | null) => {
      setState((prev) => ({
        ...prev,
        pilgrims: prev.pilgrims.map((p) =>
          p.id === pilgrimId ? { ...p, roomId } : p
        ),
      }));
      runRemote(() => dbAssignPilgrimRoom(pilgrimId, roomId));
    },
    [runRemote]
  );

  const assignGroupRoom = useCallback(
    (groupId: string, roomId: string | null) => {
      setState((prev) => ({
        ...prev,
        pilgrims: prev.pilgrims.map((p) =>
          p.groupId === groupId ? { ...p, roomId } : p
        ),
      }));
      runRemote(() => dbAssignGroupRoom(groupId, roomId));
    },
    [runRemote]
  );

  const runRoomAutoAllocation = useCallback<YatraContextValue['runRoomAutoAllocation']>(
    (options) => {
      const computed = autoAllocateRooms(
        state.pilgrims,
        state.groups,
        state.dharmashalas,
        state.rooms,
        options
      );
      setState((prev) => ({ ...prev, pilgrims: computed.pilgrims }));
      runRemote(() => dbPersistRoomAllocations(computed.pilgrims));
      return computed;
    },
    [state.pilgrims, state.groups, state.dharmashalas, state.rooms, runRemote]
  );

  const addPayment = useCallback<YatraContextValue['addPayment']>(
    (p) => {
      const receiptNo = `RCP-${new Date().getFullYear()}-${String(state.payments.length + 1).padStart(4, '0')}`;
      const optimistic: Payment = {
        ...p,
        id: makeId('pay'),
        tripId: state.trip.id,
        receiptNo,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setState((prev) => ({
        ...prev,
        payments: [optimistic, ...prev.payments],
      }));
      if (syncMode === 'supabase') {
        runRemote(async () => {
          await dbAddPayment(state.trip.id, receiptNo, p);
        }, true);
      }
      return optimistic;
    },
    [state.payments.length, state.trip.id, syncMode, runRemote]
  );

  const deletePayment = useCallback(
    (paymentId: string) => {
      setState((prev) => ({
        ...prev,
        payments: prev.payments.filter((p) => p.id !== paymentId),
      }));
      runRemote(() => dbDeletePayment(paymentId));
    },
    [runRemote]
  );

  const addExpense = useCallback<YatraContextValue['addExpense']>(
    (e) => {
      if (syncMode === 'supabase') {
        runRemote(() => dbAddExpense(state.trip.id, e), true);
        return;
      }
      setState((prev) => ({
        ...prev,
        expenses: [
          {
            ...e,
            id: makeId('exp'),
            tripId: prev.trip.id,
            createdAt: new Date().toISOString().slice(0, 10),
          },
          ...prev.expenses,
        ],
      }));
    },
    [state.trip.id, syncMode, runRemote]
  );

  const deleteExpense = useCallback(
    (expenseId: string) => {
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== expenseId),
      }));
      runRemote(() => dbDeleteExpense(expenseId));
    },
    [runRemote]
  );

  const generateScaleSample = useCallback((additionalGroups: number) => {
    const surnames = ['Patil', 'Joshi', 'Kulkarni', 'Deshmukh', 'Sharma', 'Verma', 'Gupta', 'Shinde', 'More', 'Sawant'];
    const cities = ['Pune', 'Mumbai', 'Nashik', 'Nagpur', 'Satara', 'Kolhapur', 'Solapur', 'Jalgaon'];
    const firstNamesM = ['Ramesh', 'Suresh', 'Mahesh', 'Vijay', 'Anil', 'Prakash', 'Ashok', 'Dinesh', 'Om', 'Rohan'];
    const firstNamesF = ['Sunita', 'Kavita', 'Meena', 'Rekha', 'Asha', 'Savita', 'Usha', 'Sneha', 'Pooja', 'Neha'];

    setState((prev) => {
      const addedGroups: Group[] = [];
      const addedPilgrims: Pilgrim[] = [];
      const startNum = prev.groups.length + 1;

      for (let i = 0; i < additionalGroups; i++) {
        const gIdx = startNum + i;
        const groupId = makeId('grp');
        const surname = surnames[i % surnames.length];
        const headName = `${firstNamesM[i % firstNamesM.length]} ${surname}`;
        const city = cities[i % cities.length];
        const count = 4 + (i % 4);
        addedGroups.push({
          id: groupId,
          tripId: prev.trip.id,
          groupCode: `GRP-${String(gIdx).padStart(4, '0')}`,
          title: `${surname} Family (${city})`,
          headName,
          headPhone: `98${String(10000000 + gIdx).slice(0, 8)}`,
          villageCity: city,
          expectedCount: count,
          color: GROUP_COLORS[gIdx % GROUP_COLORS.length],
          createdAt: new Date().toISOString().slice(0, 10),
        });

        for (let m = 0; m < count; m++) {
          const isFemale = m % 2 === 1;
          const age = m === 0 ? 64 + (i % 18) : m === 1 ? 60 + (i % 15) : 18 + ((i * 7 + m * 11) % 38);
          addedPilgrims.push({
            id: makeId('p'),
            tripId: prev.trip.id,
            groupId,
            fullName: `${isFemale ? firstNamesF[(i + m) % firstNamesF.length] : firstNamesM[(i + m) % firstNamesM.length]} ${surname}`,
            age,
            gender: isFemale ? 'F' : 'M',
            isHead: m === 2 || (count < 3 && m === 0),
            mobilityFlag: age >= 76 ? 'wheelchair' : age >= 70 ? 'walking_difficulty' : 'none',
            berthPref: age >= 65 ? 'front_lower' : age >= 60 ? 'lower' : 'auto',
            busId: null,
            seatId: null,
            roomId: null,
          });
        }
      }

      return {
        ...prev,
        groups: [...prev.groups, ...addedGroups],
        pilgrims: [...prev.pilgrims, ...addedPilgrims],
      };
    });
  }, []);

  const addPoojaSlot = useCallback<YatraContextValue['addPoojaSlot']>(
    (slot) => {
      if (syncMode === 'supabase') {
        runRemote(() => dbAddPoojaSlot(state.trip.id, slot), true);
        return;
      }
      setState((prev) => ({
        ...prev,
        poojaSlots: [
          ...prev.poojaSlots,
          { ...slot, id: makeId('pj'), tripId: prev.trip.id },
        ],
      }));
    },
    [state.trip.id, syncMode, runRemote]
  );

  const addPoojaRegistration = useCallback<YatraContextValue['addPoojaRegistration']>(
    (reg) => {
      if (syncMode === 'supabase') {
        runRemote(() => dbAddPoojaRegistration(state.trip.id, reg), true);
        return;
      }
      setState((prev) => ({
        ...prev,
        poojaRegistrations: [
          {
            ...reg,
            id: makeId('pjr'),
            tripId: prev.trip.id,
            createdAt: new Date().toISOString().slice(0, 10),
          },
          ...prev.poojaRegistrations,
        ],
      }));
    },
    [state.trip.id, syncMode, runRemote]
  );

  const deletePoojaRegistration = useCallback(
    (regId: string) => {
      setState((prev) => ({
        ...prev,
        poojaRegistrations: prev.poojaRegistrations.filter((r) => r.id !== regId),
      }));
      runRemote(() => dbDeletePoojaRegistration(regId));
    },
    [runRemote]
  );

  const resetDemoData = useCallback(() => {
    const fresh = buildSeedState();
    setState(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  }, []);

  return (
    <YatraContext.Provider
      value={{
        state,
        hydrated,
        syncMode,
        supabaseConfigured,
        isAuthenticated,
        userName,
        userEmail,
        syncBusy,
        syncError,
        clearSyncError,
        refreshFromServer,
        localLogin,
        signOut,
        setActiveRole,
        updateTrip,
        addGroupWithMembers,
        bulkImportGroups,
        addPilgrimToGroup,
        deletePilgrim,
        deleteGroup,
        addBus,
        toggleSeatBlocked,
        moveOrSwapSeat,
        runBusAutoAllocation,
        addDharmashala,
        addRoom,
        assignPilgrimRoom,
        assignGroupRoom,
        runRoomAutoAllocation,
        addPayment,
        deletePayment,
        addExpense,
        deleteExpense,
        addPoojaSlot,
        addPoojaRegistration,
        deletePoojaRegistration,
        generateScaleSample,
        resetDemoData,
      }}
    >
      {children}
    </YatraContext.Provider>
  );
}

export function useYatra() {
  const ctx = useContext(YatraContext);
  if (!ctx) throw new Error('useYatra must be used inside YatraProvider');
  return ctx;
}
