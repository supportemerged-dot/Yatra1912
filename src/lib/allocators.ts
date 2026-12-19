import type {
  Bus,
  BusSeat,
  Dharmashala,
  Group,
  Pilgrim,
  Room,
} from '@/types/yatra';

export function getPilgrimPriorityScore(p: Pilgrim): number {
  let score = p.age;
  if (p.mobilityFlag === 'wheelchair') score += 1200;
  else if (p.mobilityFlag === 'medical') score += 1000;
  else if (p.mobilityFlag === 'walking_difficulty') score += 750;

  if (p.age >= 75) score += 600;
  else if (p.age >= 65) score += 450;
  else if (p.age >= 60) score += 320;
  else if (p.age >= 50) score += 120;

  if (p.berthPref === 'front_lower') score += 260;
  else if (p.berthPref === 'lower') score += 160;
  else if (p.berthPref === 'upper') score -= 220;

  return score;
}

export function isSeniorOrMobilityNeed(p: Pilgrim): boolean {
  return (
    p.age >= 60 ||
    p.mobilityFlag === 'wheelchair' ||
    p.mobilityFlag === 'walking_difficulty' ||
    p.mobilityFlag === 'medical'
  );
}

export interface BusAllocationResult {
  pilgrims: Pilgrim[];
  assignedCount: number;
  unassignedCount: number;
  seniorsTotal: number;
  seniorsOnLower: number;
  seniorsOnFrontLower: number;
  groupsKeptTogether: number;
  totalGroupsWithMembers: number;
}

/**
 * Smart Sleeper Bus Auto-Allocator:
 * 1. Keeps each group together on the same bus whenever capacity permits.
 * 2. Prioritizes groups with seniors / mobility flags first so they get best buses.
 * 3. Within every bus, assigns highest-priority pilgrims (mobility flags, 60+, lower pref)
 *    to LOWER deck + FRONT rows first!
 */
export function autoAllocateBuses(
  pilgrims: Pilgrim[],
  groups: Group[],
  buses: Bus[],
  seats: BusSeat[],
  options: { preserveExisting?: boolean; onlyBusId?: string | null } = {}
): BusAllocationResult {
  const activeBuses = buses.filter(
    (b) => b.status !== 'maintenance' && (!options.onlyBusId || b.id === options.onlyBusId)
  );
  const seatsByBus = new Map<string, BusSeat[]>();
  for (const bus of activeBuses) {
    const busSeats = seats
      .filter((s) => s.busId === bus.id && !s.isBlocked)
      .sort((a, b) => a.priorityRank - b.priorityRank);
    seatsByBus.set(bus.id, busSeats);
  }

  // Clone pilgrims list
  const nextPilgrims: Pilgrim[] = pilgrims.map((p) => {
    if (options.onlyBusId) {
      // Only re-optimize pilgrims currently on this bus + unassigned
      if (p.busId === options.onlyBusId) {
        return options.preserveExisting ? { ...p } : { ...p, busId: null, seatId: null };
      }
      return { ...p };
    }
    return options.preserveExisting ? { ...p } : { ...p, busId: null, seatId: null };
  });

  const occupiedSeatIds = new Set<string>(
    nextPilgrims.filter((p) => p.seatId).map((p) => p.seatId as string)
  );

  // Group unassigned pilgrims
  const unassignedByGroup = new Map<string, Pilgrim[]>();
  for (const p of nextPilgrims) {
    if (p.seatId) continue;
    const list = unassignedByGroup.get(p.groupId) || [];
    list.push(p);
    unassignedByGroup.set(p.groupId, list);
  }

  // Sort groups by highest member priority + size so senior-heavy families get front-lower seats first
  const groupPriorityList = Array.from(unassignedByGroup.entries())
    .map(([groupId, members]) => ({
      groupId,
      members: members.sort(
        (a, b) => getPilgrimPriorityScore(b) - getPilgrimPriorityScore(a)
      ),
      maxPriority: Math.max(...members.map(getPilgrimPriorityScore)),
      seniorCount: members.filter(isSeniorOrMobilityNeed).length,
    }))
    .sort((a, b) => {
      if (b.seniorCount !== a.seniorCount) return b.seniorCount - a.seniorCount;
      if (b.maxPriority !== a.maxPriority) return b.maxPriority - a.maxPriority;
      return b.members.length - a.members.length;
    });

  // Track remaining seat counts per bus explicitly
  const freeCountByBus = new Map<string, number>();
  const freeLowerCountByBus = new Map<string, number>();
  for (const bus of activeBuses) {
    const busFree = (seatsByBus.get(bus.id) || []).filter((s) => !occupiedSeatIds.has(s.id));
    freeCountByBus.set(bus.id, busFree.length);
    freeLowerCountByBus.set(
      bus.id,
      busFree.filter((s) => s.deck === 'lower').length
    );
  }

  // Pack groups onto buses keeping each group together when possible
  const busAssignedMembers = new Map<string, Pilgrim[]>();
  for (const bus of activeBuses) busAssignedMembers.set(bus.id, []);

  for (const entry of groupPriorityList) {
    const count = entry.members.length;
    const chosenBus = activeBuses
      .filter((b) => (freeCountByBus.get(b.id) || 0) >= count)
      .sort((a, b) => {
        const aLower = freeLowerCountByBus.get(a.id) || 0;
        const bLower = freeLowerCountByBus.get(b.id) || 0;
        if (entry.seniorCount > 0 && bLower !== aLower) return bLower - aLower;
        return (freeCountByBus.get(a.id) || 0) - (freeCountByBus.get(b.id) || 0);
      })[0];

    if (chosenBus) {
      busAssignedMembers.get(chosenBus.id)!.push(...entry.members);
      freeCountByBus.set(chosenBus.id, (freeCountByBus.get(chosenBus.id) || 0) - count);
      freeLowerCountByBus.set(
        chosenBus.id,
        Math.max(0, (freeLowerCountByBus.get(chosenBus.id) || 0) - entry.seniorCount)
      );
      continue;
    }

    // Spill gracefully across buses with space
    let idx = 0;
    for (const bus of activeBuses) {
      const avail = freeCountByBus.get(bus.id) || 0;
      if (avail <= 0) continue;
      const take = entry.members.slice(idx, idx + avail);
      if (take.length === 0) break;
      busAssignedMembers.get(bus.id)!.push(...take);
      freeCountByBus.set(bus.id, avail - take.length);
      const takenSeniors = take.filter(isSeniorOrMobilityNeed).length;
      freeLowerCountByBus.set(
        bus.id,
        Math.max(0, (freeLowerCountByBus.get(bus.id) || 0) - takenSeniors)
      );
      idx += take.length;
      if (idx >= entry.members.length) break;
    }
  }

  // Now, inside EACH bus, sort all newly assigned pilgrims by priority score
  // and match them against actual available seats sorted by priorityRank (Lower + Front first!)
  const pilgrimMap = new Map(nextPilgrims.map((p) => [p.id, p]));
  for (const bus of activeBuses) {
    const actualFreeSeats = (seatsByBus.get(bus.id) || []).filter(
      (s) => !occupiedSeatIds.has(s.id)
    );
    const toPlace = (busAssignedMembers.get(bus.id) || []).sort((a, b) => {
      const diff = getPilgrimPriorityScore(b) - getPilgrimPriorityScore(a);
      if (diff !== 0) return diff;
      // Keep same group adjacent after priority ordering
      return a.groupId.localeCompare(b.groupId);
    });

    // Prefer matching explicit upper preference to upper deck if available
    const usedSeats = new Set<string>();
    const lowerFrontPool = actualFreeSeats.filter((s) => s.deck === 'lower');
    const upperPool = actualFreeSeats.filter((s) => s.deck === 'upper');

    for (const member of toPlace) {
      let chosenSeat: BusSeat | undefined;
      if (member.berthPref === 'upper') {
        chosenSeat = upperPool.find((s) => !usedSeats.has(s.id));
      }
      if (!chosenSeat) {
        chosenSeat = lowerFrontPool.find((s) => !usedSeats.has(s.id));
      }
      if (!chosenSeat) {
        chosenSeat = upperPool.find((s) => !usedSeats.has(s.id));
      }
      if (chosenSeat) {
        usedSeats.add(chosenSeat.id);
        const target = pilgrimMap.get(member.id);
        if (target) {
          target.busId = bus.id;
          target.seatId = chosenSeat.id;
        }
      }
    }
  }

  return computeBusAllocationStats(nextPilgrims, groups, seats);
}

export function computeBusAllocationStats(
  pilgrims: Pilgrim[],
  groups: Group[],
  seats: BusSeat[]
): BusAllocationResult {
  const seatMap = new Map(seats.map((s) => [s.id, s]));
  let assignedCount = 0;
  let seniorsTotal = 0;
  let seniorsOnLower = 0;
  let seniorsOnFrontLower = 0;

  const groupBuses = new Map<string, Set<string>>();
  for (const p of pilgrims) {
    if (p.seatId) assignedCount++;
    if (isSeniorOrMobilityNeed(p)) {
      seniorsTotal++;
      if (p.seatId) {
        const seat = seatMap.get(p.seatId);
        if (seat?.deck === 'lower') {
          seniorsOnLower++;
          if (seat.zone === 'front') seniorsOnFrontLower++;
        }
      }
    }
    if (!groupBuses.has(p.groupId)) groupBuses.set(p.groupId, new Set());
    if (p.busId) groupBuses.get(p.groupId)!.add(p.busId);
  }

  let groupsKeptTogether = 0;
  let totalGroupsWithMembers = 0;
  for (const g of groups) {
    const memberCount = pilgrims.filter((p) => p.groupId === g.id).length;
    if (memberCount === 0) continue;
    totalGroupsWithMembers++;
    const busSet = groupBuses.get(g.id);
    if (busSet && busSet.size === 1) {
      const assignedInGroup = pilgrims.filter(
        (p) => p.groupId === g.id && p.seatId
      ).length;
      if (assignedInGroup === memberCount) groupsKeptTogether++;
    }
  }

  return {
    pilgrims,
    assignedCount,
    unassignedCount: pilgrims.length - assignedCount,
    seniorsTotal,
    seniorsOnLower,
    seniorsOnFrontLower,
    groupsKeptTogether,
    totalGroupsWithMembers,
  };
}

/**
 * Atomic in-memory drag-and-drop seat assign or swap.
 * Works identically to the Postgres RPC `public.assign_or_swap_seat`.
 */
export function assignOrSwapSeat(
  pilgrims: Pilgrim[],
  seats: BusSeat[],
  pilgrimId: string,
  targetSeatId: string | null
): Pilgrim[] {
  const dragged = pilgrims.find((p) => p.id === pilgrimId);
  if (!dragged) return pilgrims;

  if (targetSeatId === null) {
    return pilgrims.map((p) =>
      p.id === pilgrimId ? { ...p, busId: null, seatId: null } : p
    );
  }

  const targetSeat = seats.find((s) => s.id === targetSeatId && !s.isBlocked);
  if (!targetSeat) return pilgrims;

  const occupant = pilgrims.find((p) => p.seatId === targetSeatId);
  if (occupant?.id === dragged.id) return pilgrims;

  const sourceBusId = dragged.busId;
  const sourceSeatId = dragged.seatId;

  return pilgrims.map((p) => {
    if (p.id === dragged.id) {
      return { ...p, busId: targetSeat.busId, seatId: targetSeat.id };
    }
    if (occupant && p.id === occupant.id) {
      return {
        ...p,
        busId: sourceSeatId ? sourceBusId : null,
        seatId: sourceSeatId,
      };
    }
    return p;
  });
}

export interface RoomAllocationResult {
  pilgrims: Pilgrim[];
  assignedCount: number;
  unassignedCount: number;
  seniorGroupsNearTemple: number;
  seniorGroupsOnGroundOrLift: number;
  totalSeniorGroups: number;
}

/**
 * Smart Dharmashala Room Allocator:
 * - Ranks rooms by closeness to temple, ground floor / lift access, and elderly-friendly flag.
 * - Assigns groups with elderly or mobility-restricted pilgrims FIRST so they stay close
 *   to the temple and on Ground Floor (or Lift buildings).
 * - Keeps families/groups together inside the same dharmashala/room whenever capacity fits.
 */
export function autoAllocateRooms(
  pilgrims: Pilgrim[],
  groups: Group[],
  dharmashalas: Dharmashala[],
  rooms: Room[],
  options: { preserveExisting?: boolean } = {}
): RoomAllocationResult {
  const dharMap = new Map(dharmashalas.map((d) => [d.id, d]));

  const nextPilgrims = pilgrims.map((p) =>
    options.preserveExisting ? { ...p } : { ...p, roomId: null }
  );

  // Track occupied bed counts per room
  const usedBeds = new Map<string, number>();
  for (const r of rooms) usedBeds.set(r.id, 0);
  for (const p of nextPilgrims) {
    if (p.roomId) usedBeds.set(p.roomId, (usedBeds.get(p.roomId) || 0) + 1);
  }

  // Score every room (lower = better for elderly & easy travel)
  const rankedRooms = rooms
    .map((r) => {
      const d = dharMap.get(r.dharmashalaId);
      const dist = d?.distanceToTempleM ?? 9999;
      const floorPenalty = r.floorNumber === 0 ? 0 : d?.hasLift ? r.floorNumber * 80 : r.floorNumber * 450;
      const elderlyBonus = r.elderlyFriendly || d?.elderlyFriendly ? -120 : 0;
      const bathBonus = r.hasAttachedBath ? -60 : 0;
      return {
        room: r,
        dhar: d,
        accessibilityScore: dist + floorPenalty + elderlyBonus + bathBonus,
      };
    })
    .sort((a, b) => a.accessibilityScore - b.accessibilityScore);

  // Group unassigned pilgrims
  const byGroup = new Map<string, Pilgrim[]>();
  for (const p of nextPilgrims) {
    if (p.roomId) continue;
    const arr = byGroup.get(p.groupId) || [];
    arr.push(p);
    byGroup.set(p.groupId, arr);
  }

  const orderedGroups = Array.from(byGroup.entries())
    .map(([groupId, members]) => {
      const mobilityCount = members.filter((m) => m.mobilityFlag !== 'none').length;
      const seniorCount = members.filter((m) => m.age >= 60).length;
      const maxAge = Math.max(...members.map((m) => m.age));
      return {
        groupId,
        members,
        urgency: mobilityCount * 1000 + seniorCount * 200 + maxAge,
        hasSeniorOrMobility: mobilityCount > 0 || seniorCount > 0,
      };
    })
    .sort((a, b) => b.urgency - a.urgency);

  const pilgrimMap = new Map(nextPilgrims.map((p) => [p.id, p]));

  for (const entry of orderedGroups) {
    const need = entry.members.length;
    // 1. Try single room with enough beds (best accessibility + tightest fit)
    const singleFit = rankedRooms.find(
      (x) => x.room.capacity - (usedBeds.get(x.room.id) || 0) >= need
    );

    if (singleFit) {
      for (const m of entry.members) {
        const target = pilgrimMap.get(m.id);
        if (target) target.roomId = singleFit.room.id;
      }
      usedBeds.set(singleFit.room.id, (usedBeds.get(singleFit.room.id) || 0) + need);
      continue;
    }

    // 2. Otherwise keep the group inside the closest dharmashala that can fit most of them
    let remaining = [...entry.members];
    const sortedByDhar = [...rankedRooms];
    for (const candidate of sortedByDhar) {
      if (remaining.length === 0) break;
      const avail = candidate.room.capacity - (usedBeds.get(candidate.room.id) || 0);
      if (avail <= 0) continue;
      const slice = remaining.slice(0, avail);
      remaining = remaining.slice(avail);
      for (const m of slice) {
        const target = pilgrimMap.get(m.id);
        if (target) target.roomId = candidate.room.id;
      }
      usedBeds.set(
        candidate.room.id,
        (usedBeds.get(candidate.room.id) || 0) + slice.length
      );
    }
  }

  // Stats
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  let assignedCount = 0;
  let seniorGroupsNearTemple = 0;
  let seniorGroupsOnGroundOrLift = 0;
  let totalSeniorGroups = 0;

  for (const g of groups) {
    const members = nextPilgrims.filter((p) => p.groupId === g.id);
    if (members.length === 0) continue;
    const isSeniorGroup = members.some(isSeniorOrMobilityNeed);
    if (!isSeniorGroup) continue;
    totalSeniorGroups++;
    const seniorMembers = members.filter(isSeniorOrMobilityNeed);
    const allNear = seniorMembers.every((m) => {
      if (!m.roomId) return false;
      const room = roomMap.get(m.roomId);
      const d = room ? dharMap.get(room.dharmashalaId) : undefined;
      return d && d.distanceToTempleM <= 500;
    });
    const allAccessible = seniorMembers.every((m) => {
      if (!m.roomId) return false;
      const room = roomMap.get(m.roomId);
      const d = room ? dharMap.get(room.dharmashalaId) : undefined;
      return room && (room.floorNumber === 0 || Boolean(d?.hasLift));
    });
    if (allNear) seniorGroupsNearTemple++;
    if (allAccessible) seniorGroupsOnGroundOrLift++;
  }

  for (const p of nextPilgrims) {
    if (p.roomId) assignedCount++;
  }

  return {
    pilgrims: nextPilgrims,
    assignedCount,
    unassignedCount: nextPilgrims.length - assignedCount,
    seniorGroupsNearTemple,
    seniorGroupsOnGroundOrLift,
    totalSeniorGroups,
  };
}
