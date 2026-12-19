export type UserRole = 'admin' | 'coordinator' | 'accounts' | 'group_head';

export type Gender = 'M' | 'F' | 'O';
export type MobilityFlag = 'none' | 'walking_difficulty' | 'wheelchair' | 'medical';
export type BerthPref = 'auto' | 'front_lower' | 'lower' | 'upper';
export type BusLayoutType = 'sleeper_2x1_30' | 'sleeper_2x1_36' | 'seater_2x2_40';
export type DeckType = 'lower' | 'upper';
export type SeatZone = 'front' | 'middle' | 'rear';
export type SeatColPos =
  | 'left_single'
  | 'right_window'
  | 'right_aisle'
  | 'left_window'
  | 'left_aisle'
  | 'back_center';

export type PaymentMode = 'cash' | 'upi' | 'bank' | 'cheque';
export type ExpenseCategory =
  | 'bus'
  | 'dharmashala'
  | 'food'
  | 'temple_puja'
  | 'medical'
  | 'staff'
  | 'misc';

export interface Trip {
  id: string;
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  defaultFeePerPerson: number;
  currency: string;
  status: 'draft' | 'active' | 'completed';
}

export interface Group {
  id: string;
  tripId: string;
  groupCode: string;
  title: string;
  headName: string;
  headPhone: string;
  villageCity: string;
  expectedCount: number;
  feePerPersonOverride?: number | null;
  preferredNotes?: string;
  color: string;
  createdAt: string;
}

export interface Pilgrim {
  id: string;
  tripId: string;
  groupId: string;
  fullName: string;
  age: number;
  gender: Gender;
  phone?: string;
  idLast4?: string;
  isHead: boolean;
  mobilityFlag: MobilityFlag;
  berthPref: BerthPref;
  emergencyPhone?: string;
  busId: string | null;
  seatId: string | null;
  roomId: string | null;
  notes?: string;
}

export interface Bus {
  id: string;
  tripId: string;
  busNumber: string;
  regPlate: string;
  layoutType: BusLayoutType;
  totalBerths: number;
  driverName: string;
  driverPhone: string;
  coordinatorName: string;
  coordinatorPhone: string;
  departurePoint: string;
  status: 'active' | 'maintenance' | 'departed';
}

export interface BusSeat {
  id: string;
  busId: string;
  seatLabel: string;
  deck: DeckType;
  rowNum: number;
  colPos: SeatColPos;
  zone: SeatZone;
  isLadiesOnly: boolean;
  isBlocked: boolean;
  priorityRank: number;
}

export interface Dharmashala {
  id: string;
  tripId: string;
  name: string;
  address: string;
  distanceToTempleM: number;
  hasLift: boolean;
  elderlyFriendly: boolean;
  contactPerson: string;
  contactPhone: string;
  totalBookingCost: number;
  notes?: string;
}

export interface Room {
  id: string;
  dharmashalaId: string;
  roomNumber: string;
  floorNumber: number;
  roomType: 'private' | 'shared' | 'hall';
  capacity: number;
  hasAttachedBath: boolean;
  isAc: boolean;
  elderlyFriendly: boolean;
  notes?: string;
}

export interface Payment {
  id: string;
  tripId: string;
  groupId: string;
  receiptNo: string;
  amount: number;
  paymentDate: string;
  mode: PaymentMode;
  referenceNo?: string;
  notes?: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  tripId: string;
  category: ExpenseCategory;
  vendorName: string;
  description: string;
  amount: number;
  expenseDate: string;
  mode: PaymentMode;
  referenceNo?: string;
  createdAt: string;
}

export interface PoojaSlot {
  id: string;
  tripId: string;
  title: string;
  templeName: string;
  poojaDate: string;
  timeSlot: string;
  capacity: number;
  feePerPerson: number;
  priestName?: string;
  notes?: string;
}

export interface PoojaRegistration {
  id: string;
  tripId: string;
  slotId: string;
  groupId: string;
  participantCount: number;
  sankalpName: string;
  gotra?: string;
  status: 'confirmed' | 'pending' | 'cancelled';
  notes?: string;
  createdAt: string;
}

export interface YatraState {
  trip: Trip;
  groups: Group[];
  pilgrims: Pilgrim[];
  buses: Bus[];
  seats: BusSeat[];
  dharmashalas: Dharmashala[];
  rooms: Room[];
  payments: Payment[];
  expenses: Expense[];
  poojaSlots: PoojaSlot[];
  poojaRegistrations: PoojaRegistration[];
  activeRole: UserRole;
  activeGroupId?: string | null;
}
