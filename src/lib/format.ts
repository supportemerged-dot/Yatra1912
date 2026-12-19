import type { ExpenseCategory, MobilityFlag, PaymentMode, UserRole } from '@/types/yatra';

export const GROUP_COLORS = [
  '#D97706', // amber
  '#0D9488', // teal
  '#2563EB', // blue
  '#9333EA', // purple
  '#E11D48', // rose
  '#16A34A', // green
  '#EA580C', // orange
  '#4F46E5', // indigo
  '#0891B2', // cyan
  '#65A30D', // lime
];

export function formatCurrency(amount: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount || 0);
  } catch {
    return `₹${Math.round(amount || 0).toLocaleString('en-IN')}`;
  }
}

export function formatDate(isoDate: string): string {
  if (!isoDate) return '—';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const MOBILITY_LABELS: Record<MobilityFlag, { label: string; short: string; tone: string }> = {
  none: { label: 'Normal Mobility', short: 'Normal', tone: 'bg-stone-100 text-stone-600' },
  walking_difficulty: {
    label: 'Walking Difficulty',
    short: 'Walk Assist',
    tone: 'bg-amber-100 text-amber-800',
  },
  wheelchair: {
    label: 'Wheelchair Needed',
    short: 'Wheelchair',
    tone: 'bg-rose-100 text-rose-800',
  },
  medical: {
    label: 'Medical Priority',
    short: 'Medical',
    tone: 'bg-red-100 text-red-800',
  },
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  bus: 'Bus / Coach Hire',
  dharmashala: 'Dharmashala & Rooms',
  food: 'Food / Prasad',
  temple_puja: 'Temple / Darshan Puja',
  medical: 'Medical & First Aid',
  staff: 'Volunteers / Staff',
  misc: 'Miscellaneous',
};

export const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  cash: 'Cash',
  upi: 'UPI',
  bank: 'Bank Transfer',
  cheque: 'Cheque',
};

export const ROLE_META: Record<UserRole, { label: string; description: string; badge: string }> = {
  admin: {
    label: 'Admin',
    description: 'Full access to registrations, buses, rooms, payments, expenses & settings',
    badge: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  coordinator: {
    label: 'Bus / Room Coordinator',
    description: 'Manage groups, sleeper bus drag-and-drop seats & dharmashala rooms',
    badge: 'bg-teal-100 text-teal-900 border-teal-300',
  },
  accounts: {
    label: 'Accounts',
    description: 'View groups, collect payments, issue receipts & record trip expenses',
    badge: 'bg-blue-100 text-blue-900 border-blue-300',
  },
  group_head: {
    label: 'Group Head',
    description: 'View own group members, bus berths, room, pooja slots & fee status',
    badge: 'bg-purple-100 text-purple-900 border-purple-300',
  },
};
