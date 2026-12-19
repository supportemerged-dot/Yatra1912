import { createClient } from './client';
import { GROUP_COLORS } from '@/lib/format';
import { BUS_LAYOUT_META, generateSeatsForBus } from '@/lib/bus-templates';
import type {
  Bus,
  BusLayoutType,
  BusSeat,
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
import type { ParsedImportGroup } from '@/lib/csv-import';

const CHUNK_SIZE = 500;

function chunk<T>(arr: T[], size = CHUNK_SIZE): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function normalizeRole(raw: unknown): UserRole {
  if (raw === 'admin' || raw === 'coordinator' || raw === 'accounts' || raw === 'group_head') {
    return raw;
  }
  return 'coordinator';
}

/**
 * Fetches all rows of a Supabase table using range pagination (bypasses default 1,000 row cap)
 * so 5,000+ pilgrims load completely.
 */
async function fetchAllRows<T>(
  table: string,
  orderBy: string,
  filter?: { column: string; value: string }
): Promise<T[]> {
  const supabase = createClient();
  const pageSize = 1000;
  let from = 0;
  const all: T[] = [];

  while (true) {
    let query = supabase.from(table).select('*').order(orderBy, { ascending: true });
    if (filter) query = query.eq(filter.column, filter.value);
    const { data, error } = await query.range(from, from + pageSize - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    const rows = (data || []) as T[];
    all.push(...rows);
    if (rows.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

export async function getCurrentSupabaseSession(): Promise<{
  userId: string;
  email: string;
  role: UserRole;
} | null> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const role = normalizeRole(data.user.app_metadata?.role);
  return {
    userId: data.user.id,
    email: data.user.email || '',
    role,
  };
}

export async function ensureActiveTrip(): Promise<Trip> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('trips')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1);

  if (error) throw new Error(`trips: ${error.message}`);
  if (data && data.length > 0) {
    const t = data[0];
    return {
      id: t.id,
      name: t.name,
      destination: t.destination,
      startDate: t.start_date,
      endDate: t.end_date,
      defaultFeePerPerson: Number(t.default_fee_per_person || 0),
      currency: t.currency || 'INR',
      status: t.status || 'active',
    };
  }

  // Create default starter trip if none exists yet (requires admin role under RLS)
  const { data: created, error: insertErr } = await supabase
    .from('trips')
    .insert({
      name: 'Kashi & Ayodhya Maha Yatra 2027',
      destination: 'Varanasi • Ayodhya • Prayagraj',
      start_date: '2027-01-18',
      end_date: '2027-01-25',
      default_fee_per_person: 8500,
      currency: 'INR',
      status: 'active',
    })
    .select('*')
    .single();

  if (insertErr) {
    throw new Error(
      `No active trip found. Ask an Admin to create one in Supabase trips table. (${insertErr.message})`
    );
  }

  return {
    id: created.id,
    name: created.name,
    destination: created.destination,
    startDate: created.start_date,
    endDate: created.end_date,
    defaultFeePerPerson: Number(created.default_fee_per_person || 0),
    currency: created.currency || 'INR',
    status: created.status || 'active',
  };
}

export async function loadYatraStateFromSupabase(role: UserRole): Promise<YatraState> {
  const trip = await ensureActiveTrip();
  const tripFilter = { column: 'trip_id', value: trip.id };

  const [rawGroups, rawPilgrims, rawBuses, rawDhar, rawPayments, rawExpenses, rawPoojaSlots, rawPoojaRegs] =
    await Promise.all([
      fetchAllRows<Record<string, unknown>>('groups', 'created_at', tripFilter),
      fetchAllRows<Record<string, unknown>>('pilgrims', 'created_at', tripFilter),
      fetchAllRows<Record<string, unknown>>('buses', 'bus_number', tripFilter),
      fetchAllRows<Record<string, unknown>>('dharmashalas', 'distance_to_temple_m', tripFilter),
      role === 'coordinator'
        ? Promise.resolve([] as Record<string, unknown>[])
        : fetchAllRows<Record<string, unknown>>('payments', 'created_at', tripFilter),
      role === 'coordinator' || role === 'group_head'
        ? Promise.resolve([] as Record<string, unknown>[])
        : fetchAllRows<Record<string, unknown>>('expenses', 'created_at', tripFilter),
      fetchAllRows<Record<string, unknown>>('pooja_slots', 'pooja_date', tripFilter),
      fetchAllRows<Record<string, unknown>>('pooja_registrations', 'created_at', tripFilter),
    ]);

  const supabase = createClient();
  const busIds = rawBuses.map((b) => String(b.id));
  const dharIds = rawDhar.map((d) => String(d.id));

  let rawSeats: Record<string, unknown>[] = [];
  if (busIds.length > 0) {
    const res = await supabase
      .from('bus_seats')
      .select('*')
      .in('bus_id', busIds)
      .order('priority_rank', { ascending: true });
    if (res.error) throw new Error(`bus_seats: ${res.error.message}`);
    rawSeats = (res.data || []) as Record<string, unknown>[];
  }

  let rawRooms: Record<string, unknown>[] = [];
  if (dharIds.length > 0) {
    const res = await supabase
      .from('rooms')
      .select('*')
      .in('dharmashala_id', dharIds)
      .order('floor_number', { ascending: true });
    if (res.error) throw new Error(`rooms: ${res.error.message}`);
    rawRooms = (res.data || []) as Record<string, unknown>[];
  }

  const groups: Group[] = rawGroups.map((g, idx) => ({
    id: String(g.id),
    tripId: String(g.trip_id),
    groupCode: String(g.group_code),
    title: String(g.title || `${g.head_name} Group`),
    headName: String(g.head_name),
    headPhone: String(g.head_phone),
    villageCity: String(g.village_city || ''),
    expectedCount: Number(g.expected_count || 1),
    feePerPersonOverride:
      g.fee_per_person_override != null ? Number(g.fee_per_person_override) : null,
    preferredNotes: g.preferred_notes ? String(g.preferred_notes) : undefined,
    color: GROUP_COLORS[idx % GROUP_COLORS.length],
    createdAt: String(g.created_at || '').slice(0, 10),
  }));

  const pilgrims: Pilgrim[] = rawPilgrims.map((p) => ({
    id: String(p.id),
    tripId: String(p.trip_id),
    groupId: String(p.group_id),
    fullName: String(p.full_name),
    age: Number(p.age || 0),
    gender: (p.gender as Pilgrim['gender']) || 'M',
    phone: p.phone ? String(p.phone) : undefined,
    idLast4: p.id_last4 ? String(p.id_last4) : undefined,
    isHead: Boolean(p.is_head),
    mobilityFlag: (p.mobility_flag as Pilgrim['mobilityFlag']) || 'none',
    berthPref: (p.berth_pref as Pilgrim['berthPref']) || 'auto',
    emergencyPhone: p.emergency_phone ? String(p.emergency_phone) : undefined,
    busId: p.bus_id ? String(p.bus_id) : null,
    seatId: p.seat_id ? String(p.seat_id) : null,
    roomId: p.room_id ? String(p.room_id) : null,
    notes: p.notes ? String(p.notes) : undefined,
  }));

  const buses: Bus[] = rawBuses.map((b) => ({
    id: String(b.id),
    tripId: String(b.trip_id),
    busNumber: String(b.bus_number),
    regPlate: String(b.reg_plate || ''),
    layoutType: (b.layout_type as BusLayoutType) || 'sleeper_2x1_30',
    totalBerths: Number(b.total_berths || 30),
    driverName: String(b.driver_name || ''),
    driverPhone: String(b.driver_phone || ''),
    coordinatorName: String(b.coordinator_name || ''),
    coordinatorPhone: String(b.coordinator_phone || ''),
    departurePoint: String(b.departure_point || ''),
    status: (b.status as Bus['status']) || 'active',
  }));

  const seats: BusSeat[] = rawSeats.map((s) => ({
    id: String(s.id),
    busId: String(s.bus_id),
    seatLabel: String(s.seat_label),
    deck: s.deck as BusSeat['deck'],
    rowNum: Number(s.row_num),
    colPos: s.col_pos as BusSeat['colPos'],
    zone: s.zone as BusSeat['zone'],
    isLadiesOnly: Boolean(s.is_ladies_only),
    isBlocked: Boolean(s.is_blocked),
    priorityRank: Number(s.priority_rank || 100),
  }));

  const dharmashalas: Dharmashala[] = rawDhar.map((d) => ({
    id: String(d.id),
    tripId: String(d.trip_id),
    name: String(d.name),
    address: String(d.address || ''),
    distanceToTempleM: Number(d.distance_to_temple_m || 0),
    hasLift: Boolean(d.has_lift),
    elderlyFriendly: Boolean(d.elderly_friendly),
    contactPerson: String(d.contact_person || ''),
    contactPhone: String(d.contact_phone || ''),
    totalBookingCost: Number(d.total_booking_cost || 0),
    notes: d.notes ? String(d.notes) : undefined,
  }));

  const rooms: Room[] = rawRooms.map((r) => ({
    id: String(r.id),
    dharmashalaId: String(r.dharmashala_id),
    roomNumber: String(r.room_number),
    floorNumber: Number(r.floor_number || 0),
    roomType: (r.room_type as Room['roomType']) || 'shared',
    capacity: Number(r.capacity || 1),
    hasAttachedBath: Boolean(r.has_attached_bath),
    isAc: Boolean(r.is_ac),
    elderlyFriendly: Boolean(r.elderly_friendly),
    notes: r.notes ? String(r.notes) : undefined,
  }));

  const payments: Payment[] = rawPayments
    .map((p) => ({
      id: String(p.id),
      tripId: String(p.trip_id),
      groupId: String(p.group_id),
      receiptNo: String(p.receipt_no),
      amount: Number(p.amount || 0),
      paymentDate: String(p.payment_date || ''),
      mode: p.mode as Payment['mode'],
      referenceNo: p.reference_no ? String(p.reference_no) : undefined,
      notes: p.notes ? String(p.notes) : undefined,
      createdAt: String(p.created_at || '').slice(0, 10),
    }))
    .reverse();

  const expenses: Expense[] = rawExpenses
    .map((e) => ({
      id: String(e.id),
      tripId: String(e.trip_id),
      category: e.category as Expense['category'],
      vendorName: String(e.vendor_name),
      description: String(e.description),
      amount: Number(e.amount || 0),
      expenseDate: String(e.expense_date || ''),
      mode: e.mode as Expense['mode'],
      referenceNo: e.reference_no ? String(e.reference_no) : undefined,
      createdAt: String(e.created_at || '').slice(0, 10),
    }))
    .reverse();

  const poojaSlots: PoojaSlot[] = rawPoojaSlots.map((s) => ({
    id: String(s.id),
    tripId: String(s.trip_id),
    title: String(s.title),
    templeName: String(s.temple_name),
    poojaDate: String(s.pooja_date),
    timeSlot: String(s.time_slot),
    capacity: Number(s.capacity || 1),
    feePerPerson: Number(s.fee_per_person || 0),
    priestName: s.priest_name ? String(s.priest_name) : undefined,
    notes: s.notes ? String(s.notes) : undefined,
  }));

  const poojaRegistrations: PoojaRegistration[] = rawPoojaRegs
    .map((r) => ({
      id: String(r.id),
      tripId: String(r.trip_id),
      slotId: String(r.slot_id),
      groupId: String(r.group_id),
      participantCount: Number(r.participant_count || 1),
      sankalpName: String(r.sankalp_name),
      gotra: r.gotra ? String(r.gotra) : undefined,
      status: (r.status as PoojaRegistration['status']) || 'confirmed',
      notes: r.notes ? String(r.notes) : undefined,
      createdAt: String(r.created_at || '').slice(0, 10),
    }))
    .reverse();

  return {
    trip,
    groups,
    pilgrims,
    buses,
    seats,
    dharmashalas,
    rooms,
    payments,
    expenses,
    poojaSlots,
    poojaRegistrations,
    activeRole: role,
    activeGroupId: role === 'group_head' ? groups[0]?.id || null : null,
  };
}

export async function dbUpdateTrip(tripId: string, patch: Partial<Trip>) {
  const supabase = createClient();
  const payload: Record<string, unknown> = {};
  if (patch.name !== undefined) payload.name = patch.name;
  if (patch.destination !== undefined) payload.destination = patch.destination;
  if (patch.defaultFeePerPerson !== undefined) {
    payload.default_fee_per_person = patch.defaultFeePerPerson;
  }
  const { error } = await supabase.from('trips').update(payload).eq('id', tripId);
  if (error) throw new Error(error.message);
}

export async function dbCreateGroupWithMembers(
  tripId: string,
  groupCode: string,
  group: Omit<Group, 'id' | 'tripId' | 'groupCode' | 'color' | 'createdAt'>,
  members: Array<Omit<Pilgrim, 'id' | 'tripId' | 'groupId' | 'busId' | 'seatId' | 'roomId'>>
) {
  const supabase = createClient();
  const { data: gRow, error: gErr } = await supabase
    .from('groups')
    .insert({
      trip_id: tripId,
      group_code: groupCode,
      title: group.title || `${group.headName} Group`,
      head_name: group.headName,
      head_phone: group.headPhone,
      village_city: group.villageCity,
      expected_count: Math.max(1, members.length),
      preferred_notes: group.preferredNotes || null,
    })
    .select('id')
    .single();
  if (gErr) throw new Error(gErr.message);

  if (members.length > 0) {
    const pRows = members.map((m) => ({
      trip_id: tripId,
      group_id: gRow.id,
      full_name: m.fullName,
      age: m.age,
      gender: m.gender,
      phone: m.phone || null,
      is_head: m.isHead,
      mobility_flag: m.mobilityFlag,
      berth_pref: m.berthPref,
    }));
    const { error: pErr } = await supabase.from('pilgrims').insert(pRows);
    if (pErr) throw new Error(pErr.message);
  }
}

export async function dbBulkImportGroups(
  tripId: string,
  startingGroupNumber: number,
  parsedGroups: ParsedImportGroup[]
) {
  const supabase = createClient();
  const groupPayloads = parsedGroups.map((g, i) => ({
    trip_id: tripId,
    group_code: `GRP-${String(startingGroupNumber + i).padStart(4, '0')}`,
    title: g.title || `${g.headName} Group`,
    head_name: g.headName,
    head_phone: g.headPhone,
    village_city: g.villageCity,
    expected_count: Math.max(1, g.members.length),
    preferred_notes: g.preferredNotes || null,
  }));

  const insertedGroupIds: string[] = [];
  for (const part of chunk(groupPayloads, CHUNK_SIZE)) {
    const { data, error } = await supabase.from('groups').insert(part).select('id');
    if (error) throw new Error(error.message);
    for (const row of data || []) insertedGroupIds.push(String(row.id));
  }

  const pilgrimPayloads: Record<string, unknown>[] = [];
  parsedGroups.forEach((g, idx) => {
    const groupId = insertedGroupIds[idx];
    if (!groupId) return;
    for (const m of g.members) {
      pilgrimPayloads.push({
        trip_id: tripId,
        group_id: groupId,
        full_name: m.fullName,
        age: m.age,
        gender: m.gender,
        phone: m.phone || null,
        is_head: m.isHead,
        mobility_flag: m.mobilityFlag,
        berth_pref: m.berthPref,
      });
    }
  });

  for (const part of chunk(pilgrimPayloads, CHUNK_SIZE)) {
    const { error } = await supabase.from('pilgrims').insert(part);
    if (error) throw new Error(error.message);
  }
}

export async function dbAddPilgrim(
  tripId: string,
  groupId: string,
  m: Omit<Pilgrim, 'id' | 'tripId' | 'groupId' | 'busId' | 'seatId' | 'roomId'>
) {
  const supabase = createClient();
  const { error } = await supabase.from('pilgrims').insert({
    trip_id: tripId,
    group_id: groupId,
    full_name: m.fullName,
    age: m.age,
    gender: m.gender,
    phone: m.phone || null,
    is_head: m.isHead,
    mobility_flag: m.mobilityFlag,
    berth_pref: m.berthPref,
  });
  if (error) throw new Error(error.message);
}

export async function dbDeletePilgrim(pilgrimId: string) {
  const supabase = createClient();
  const { error } = await supabase.from('pilgrims').delete().eq('id', pilgrimId);
  if (error) throw new Error(error.message);
}

export async function dbDeleteGroup(groupId: string) {
  const supabase = createClient();
  const { error } = await supabase.from('groups').delete().eq('id', groupId);
  if (error) throw new Error(error.message);
}

export async function dbCreateBusWithSeats(
  tripId: string,
  input: {
    busNumber: string;
    regPlate: string;
    layoutType: BusLayoutType;
    driverName: string;
    driverPhone: string;
    coordinatorName: string;
    coordinatorPhone: string;
    departurePoint: string;
  }
) {
  const supabase = createClient();
  const meta = BUS_LAYOUT_META[input.layoutType];
  const { data: busRow, error: busErr } = await supabase
    .from('buses')
    .insert({
      trip_id: tripId,
      bus_number: input.busNumber,
      reg_plate: input.regPlate,
      layout_type: input.layoutType,
      total_berths: meta.totalBerths,
      driver_name: input.driverName || null,
      driver_phone: input.driverPhone || null,
      coordinator_name: input.coordinatorName || null,
      coordinator_phone: input.coordinatorPhone || null,
      departure_point: input.departurePoint || null,
      status: 'active',
    })
    .select('id')
    .single();
  if (busErr) throw new Error(busErr.message);

  const generated = generateSeatsForBus(String(busRow.id), input.layoutType);
  const seatRows = generated.map((s) => ({
    bus_id: busRow.id,
    seat_label: s.seatLabel,
    deck: s.deck,
    row_num: s.rowNum,
    col_pos: s.colPos,
    zone: s.zone,
    is_ladies_only: s.isLadiesOnly,
    is_blocked: s.isBlocked,
    priority_rank: s.priorityRank,
  }));
  const { error: seatErr } = await supabase.from('bus_seats').insert(seatRows);
  if (seatErr) throw new Error(seatErr.message);
}

export async function dbToggleSeatBlocked(seatId: string, nextBlocked: boolean) {
  const supabase = createClient();
  const { error } = await supabase
    .from('bus_seats')
    .update({ is_blocked: nextBlocked })
    .eq('id', seatId);
  if (error) throw new Error(error.message);

  if (nextBlocked) {
    const { error: unseatErr } = await supabase
      .from('pilgrims')
      .update({ bus_id: null, seat_id: null })
      .eq('seat_id', seatId);
    if (unseatErr) throw new Error(unseatErr.message);
  }
}

export async function dbAssignOrSwapSeat(pilgrimId: string, targetSeatId: string | null) {
  const supabase = createClient();
  const { error } = await supabase.rpc('assign_or_swap_seat', {
    p_pilgrim_id: pilgrimId,
    p_target_seat_id: targetSeatId,
  });
  if (error) throw new Error(error.message);
}

export async function dbPersistBusAllocations(tripId: string, pilgrims: Pilgrim[]) {
  const supabase = createClient();
  // First clear seat_id for all trip pilgrims so UNIQUE(seat_id) never conflicts during batch re-allocation
  const { error: clearErr } = await supabase
    .from('pilgrims')
    .update({ bus_id: null, seat_id: null })
    .eq('trip_id', tripId);
  if (clearErr) throw new Error(clearErr.message);

  const assigned = pilgrims.filter((p) => p.busId && p.seatId);
  for (const part of chunk(assigned, 100)) {
    await Promise.all(
      part.map(async (p) => {
        const { error } = await supabase
          .from('pilgrims')
          .update({ bus_id: p.busId, seat_id: p.seatId })
          .eq('id', p.id);
        if (error) throw new Error(error.message);
      })
    );
  }
}

export async function dbAddDharmashala(
  tripId: string,
  d: Omit<Dharmashala, 'id' | 'tripId'>
) {
  const supabase = createClient();
  const { error } = await supabase.from('dharmashalas').insert({
    trip_id: tripId,
    name: d.name,
    address: d.address,
    distance_to_temple_m: d.distanceToTempleM,
    has_lift: d.hasLift,
    elderly_friendly: d.elderlyFriendly,
    contact_person: d.contactPerson || null,
    contact_phone: d.contactPhone || null,
    total_booking_cost: d.totalBookingCost,
    notes: d.notes || null,
  });
  if (error) throw new Error(error.message);
}

export async function dbAddRoom(r: Omit<Room, 'id'>) {
  const supabase = createClient();
  const { error } = await supabase.from('rooms').insert({
    dharmashala_id: r.dharmashalaId,
    room_number: r.roomNumber,
    floor_number: r.floorNumber,
    room_type: r.roomType,
    capacity: r.capacity,
    has_attached_bath: r.hasAttachedBath,
    is_ac: r.isAc,
    elderly_friendly: r.elderlyFriendly,
    notes: r.notes || null,
  });
  if (error) throw new Error(error.message);
}

export async function dbAssignPilgrimRoom(pilgrimId: string, roomId: string | null) {
  const supabase = createClient();
  const { error } = await supabase
    .from('pilgrims')
    .update({ room_id: roomId })
    .eq('id', pilgrimId);
  if (error) throw new Error(error.message);
}

export async function dbAssignGroupRoom(groupId: string, roomId: string | null) {
  const supabase = createClient();
  const { error } = await supabase
    .from('pilgrims')
    .update({ room_id: roomId })
    .eq('group_id', groupId);
  if (error) throw new Error(error.message);
}

export async function dbPersistRoomAllocations(pilgrims: Pilgrim[]) {
  const supabase = createClient();
  for (const part of chunk(pilgrims, 100)) {
    await Promise.all(
      part.map(async (p) => {
        const { error } = await supabase
          .from('pilgrims')
          .update({ room_id: p.roomId })
          .eq('id', p.id);
        if (error) throw new Error(error.message);
      })
    );
  }
}

export async function dbAddPayment(
  tripId: string,
  receiptNo: string,
  p: Omit<Payment, 'id' | 'tripId' | 'receiptNo' | 'createdAt'>
): Promise<Payment> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('payments')
    .insert({
      trip_id: tripId,
      group_id: p.groupId,
      receipt_no: receiptNo,
      amount: p.amount,
      payment_date: p.paymentDate,
      mode: p.mode,
      reference_no: p.referenceNo || null,
      notes: p.notes || null,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);

  return {
    id: String(data.id),
    tripId: String(data.trip_id),
    groupId: String(data.group_id),
    receiptNo: String(data.receipt_no),
    amount: Number(data.amount),
    paymentDate: String(data.payment_date),
    mode: data.mode as Payment['mode'],
    referenceNo: data.reference_no ? String(data.reference_no) : undefined,
    notes: data.notes ? String(data.notes) : undefined,
    createdAt: String(data.created_at || '').slice(0, 10),
  };
}

export async function dbDeletePayment(paymentId: string) {
  const supabase = createClient();
  const { error } = await supabase.from('payments').delete().eq('id', paymentId);
  if (error) throw new Error(error.message);
}

export async function dbAddExpense(
  tripId: string,
  e: Omit<Expense, 'id' | 'tripId' | 'createdAt'>
) {
  const supabase = createClient();
  const { error } = await supabase.from('expenses').insert({
    trip_id: tripId,
    category: e.category,
    vendor_name: e.vendorName,
    description: e.description,
    amount: e.amount,
    expense_date: e.expenseDate,
    mode: e.mode,
    reference_no: e.referenceNo || null,
  });
  if (error) throw new Error(error.message);
}

export async function dbDeleteExpense(expenseId: string) {
  const supabase = createClient();
  const { error } = await supabase.from('expenses').delete().eq('id', expenseId);
  if (error) throw new Error(error.message);
}

export async function dbAddPoojaSlot(
  tripId: string,
  slot: Omit<PoojaSlot, 'id' | 'tripId'>
) {
  const supabase = createClient();
  const { error } = await supabase.from('pooja_slots').insert({
    trip_id: tripId,
    title: slot.title,
    temple_name: slot.templeName,
    pooja_date: slot.poojaDate,
    time_slot: slot.timeSlot,
    capacity: slot.capacity,
    fee_per_person: slot.feePerPerson,
    priest_name: slot.priestName || null,
    notes: slot.notes || null,
  });
  if (error) throw new Error(error.message);
}

export async function dbAddPoojaRegistration(
  tripId: string,
  reg: Omit<PoojaRegistration, 'id' | 'tripId' | 'createdAt'>
) {
  const supabase = createClient();
  const { error } = await supabase.from('pooja_registrations').insert({
    trip_id: tripId,
    slot_id: reg.slotId,
    group_id: reg.groupId,
    participant_count: reg.participantCount,
    sankalp_name: reg.sankalpName,
    gotra: reg.gotra || null,
    status: reg.status,
    notes: reg.notes || null,
  });
  if (error) throw new Error(error.message);
}

export async function dbDeletePoojaRegistration(regId: string) {
  const supabase = createClient();
  const { error } = await supabase.from('pooja_registrations').delete().eq('id', regId);
  if (error) throw new Error(error.message);
}

export async function dbSignOut() {
  const supabase = createClient();
  await supabase.auth.signOut();
}
