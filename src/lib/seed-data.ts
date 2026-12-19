import type { YatraState } from '@/types/yatra';
import { generateSeatsForBus } from './bus-templates';
import { GROUP_COLORS } from './format';
import { autoAllocateBuses, autoAllocateRooms } from './allocators';

export function buildSeedState(): YatraState {
  const tripId = 'trip-kashi-2027';

  const buses = [
    {
      id: 'bus-01',
      tripId,
      busNumber: 'BUS-01',
      regPlate: 'MH-12-YQ-4501',
      layoutType: 'sleeper_2x1_30' as const,
      totalBerths: 30,
      driverName: 'Ramesh Yadav',
      driverPhone: '9822011001',
      coordinatorName: 'Suresh Kulkarni',
      coordinatorPhone: '9822022001',
      departurePoint: 'Main Temple Gate, Pune',
      status: 'active' as const,
    },
    {
      id: 'bus-02',
      tripId,
      busNumber: 'BUS-02',
      regPlate: 'MH-12-YQ-4502',
      layoutType: 'sleeper_2x1_30' as const,
      totalBerths: 30,
      driverName: 'Mahesh Patil',
      driverPhone: '9822011002',
      coordinatorName: 'Anil Deshmukh',
      coordinatorPhone: '9822022002',
      departurePoint: 'Main Temple Gate, Pune',
      status: 'active' as const,
    },
  ];

  const seats = buses.flatMap((b) => generateSeatsForBus(b.id, b.layoutType));

  const dharmashalas = [
    {
      id: 'dh-01',
      tripId,
      name: 'Shri Kashi Vishwanath Seva Sadan',
      address: 'Godowlia Main Road, Gate 4',
      distanceToTempleM: 180,
      hasLift: true,
      elderlyFriendly: true,
      contactPerson: 'Pt. Harishanker Mishra',
      contactPhone: '9415012345',
      totalBookingCost: 145000,
      notes: 'Closest to temple gate. E-rickshaw & wheelchair ramp available.',
    },
    {
      id: 'dh-02',
      tripId,
      name: 'Annapurna Bhakt Niwas',
      address: 'Dashashwamedh Lane, Block B',
      distanceToTempleM: 420,
      hasLift: false,
      elderlyFriendly: true,
      contactPerson: 'Govind Agrawal',
      contactPhone: '9415067890',
      totalBookingCost: 98000,
      notes: 'Ground floor rooms ideal for seniors. Dining hall attached.',
    },
    {
      id: 'dh-03',
      tripId,
      name: 'Shanti Yatri Dham',
      address: 'Sigra Crossing, Main Highway',
      distanceToTempleM: 920,
      hasLift: true,
      elderlyFriendly: false,
      contactPerson: 'Rajendra Tiwari',
      contactPhone: '9415099887',
      totalBookingCost: 72000,
      notes: 'Easy bus parking. Best for younger groups.',
    },
  ];

  const rooms = [
    // Closest dharmashala
    { id: 'rm-101', dharmashalaId: 'dh-01', roomNumber: 'G-01', floorNumber: 0, roomType: 'shared' as const, capacity: 6, hasAttachedBath: true, isAc: true, elderlyFriendly: true, notes: 'Wide door for wheelchair' },
    { id: 'rm-102', dharmashalaId: 'dh-01', roomNumber: 'G-02', floorNumber: 0, roomType: 'shared' as const, capacity: 6, hasAttachedBath: true, isAc: true, elderlyFriendly: true, notes: 'Near reception & ramp' },
    { id: 'rm-103', dharmashalaId: 'dh-01', roomNumber: '101', floorNumber: 1, roomType: 'shared' as const, capacity: 6, hasAttachedBath: true, isAc: true, elderlyFriendly: true, notes: 'Direct lift access' },
    { id: 'rm-104', dharmashalaId: 'dh-01', roomNumber: '102', floorNumber: 1, roomType: 'private' as const, capacity: 4, hasAttachedBath: true, isAc: false, elderlyFriendly: false },
    // Annapurna Bhakt Niwas (no lift)
    { id: 'rm-201', dharmashalaId: 'dh-02', roomNumber: 'G-11', floorNumber: 0, roomType: 'shared' as const, capacity: 6, hasAttachedBath: true, isAc: false, elderlyFriendly: true, notes: 'Ground floor, western toilet' },
    { id: 'rm-202', dharmashalaId: 'dh-02', roomNumber: 'G-12', floorNumber: 0, roomType: 'shared' as const, capacity: 8, hasAttachedBath: true, isAc: false, elderlyFriendly: true },
    { id: 'rm-203', dharmashalaId: 'dh-02', roomNumber: '104', floorNumber: 1, roomType: 'shared' as const, capacity: 8, hasAttachedBath: true, isAc: false, elderlyFriendly: false },
    // Shanti Yatri Dham (920m)
    { id: 'rm-301', dharmashalaId: 'dh-03', roomNumber: '201', floorNumber: 2, roomType: 'hall' as const, capacity: 12, hasAttachedBath: true, isAc: false, elderlyFriendly: false, notes: 'Good for youth / family group' },
    { id: 'rm-302', dharmashalaId: 'dh-03', roomNumber: '202', floorNumber: 2, roomType: 'shared' as const, capacity: 8, hasAttachedBath: true, isAc: false, elderlyFriendly: false },
  ];

  const groups = [
    { id: 'grp-1', tripId, groupCode: 'GRP-001', title: 'Joshi Family Group', headName: 'Prakash Joshi', headPhone: '9823011101', villageCity: 'Pune', expectedCount: 6, preferredNotes: 'Two parents aged 75+ need lower front berths', color: GROUP_COLORS[0], createdAt: '2026-11-10' },
    { id: 'grp-2', tripId, groupCode: 'GRP-002', title: 'Kolhapur Mahila Bhajan Mandal', headName: 'Sunita Patil', headPhone: '9823011102', villageCity: 'Kolhapur', expectedCount: 6, preferredNotes: 'Wheelchair mother-in-law; ground floor room near temple', color: GROUP_COLORS[1], createdAt: '2026-11-12' },
    { id: 'grp-3', tripId, groupCode: 'GRP-003', title: 'Sharma Parivar', headName: 'Rajesh Sharma', headPhone: '9823011103', villageCity: 'Nashik', expectedCount: 6, preferredNotes: 'Senior couple preferring front lower seats', color: GROUP_COLORS[2], createdAt: '2026-11-14' },
    { id: 'grp-4', tripId, groupCode: 'GRP-004', title: 'Deshpande Seniors Group', headName: 'Meena Deshpande', headPhone: '9823011104', villageCity: 'Nagpur', expectedCount: 5, preferredNotes: 'One member has knee pain', color: GROUP_COLORS[3], createdAt: '2026-11-16' },
    { id: 'grp-5', tripId, groupCode: 'GRP-005', title: 'Satara Yuva Seva Sangh', headName: 'Vinod Pawar', headPhone: '9823011105', villageCity: 'Satara', expectedCount: 7, preferredNotes: 'Mostly young adults, upper berths fine', color: GROUP_COLORS[4], createdAt: '2026-11-18' },
    { id: 'grp-6', tripId, groupCode: 'GRP-006', title: 'Bhosale Family', headName: 'Kiran Bhosale', headPhone: '9823011106', villageCity: 'Solapur', expectedCount: 6, preferredNotes: 'Keep family together', color: GROUP_COLORS[5], createdAt: '2026-11-20' },
    { id: 'grp-7', tripId, groupCode: 'GRP-007', title: 'Kulkarni Parivar', headName: 'Deepak Kulkarni', headPhone: '9823011107', villageCity: 'Sangli', expectedCount: 6, preferredNotes: 'Father is 78, diabetic', color: GROUP_COLORS[6], createdAt: '2026-11-22' },
    { id: 'grp-8', tripId, groupCode: 'GRP-008', title: 'Jadhav & Shinde Group', headName: 'Neha Jadhav', headPhone: '9823011108', villageCity: 'Aurangabad', expectedCount: 6, preferredNotes: 'Flexible seats and room floor', color: GROUP_COLORS[7], createdAt: '2026-11-25' },
  ];

  const rawPilgrims = [
    // GRP-1 (Joshi)
    { id: 'p-1', groupId: 'grp-1', fullName: 'Narayan Joshi', age: 78, gender: 'M' as const, isHead: false, mobilityFlag: 'walking_difficulty' as const, berthPref: 'front_lower' as const },
    { id: 'p-2', groupId: 'grp-1', fullName: 'Kamla Joshi', age: 74, gender: 'F' as const, isHead: false, mobilityFlag: 'walking_difficulty' as const, berthPref: 'front_lower' as const },
    { id: 'p-3', groupId: 'grp-1', fullName: 'Prakash Joshi', age: 52, gender: 'M' as const, isHead: true, phone: '9823011101', mobilityFlag: 'none' as const, berthPref: 'lower' as const },
    { id: 'p-4', groupId: 'grp-1', fullName: 'Archana Joshi', age: 48, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'auto' as const },
    { id: 'p-5', groupId: 'grp-1', fullName: 'Rohan Joshi', age: 25, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    { id: 'p-6', groupId: 'grp-1', fullName: 'Priya Joshi', age: 22, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    // GRP-2 (Patil)
    { id: 'p-7', groupId: 'grp-2', fullName: 'Gangubai Patil', age: 82, gender: 'F' as const, isHead: false, mobilityFlag: 'wheelchair' as const, berthPref: 'front_lower' as const },
    { id: 'p-8', groupId: 'grp-2', fullName: 'Dattatray Patil', age: 71, gender: 'M' as const, isHead: false, mobilityFlag: 'walking_difficulty' as const, berthPref: 'front_lower' as const },
    { id: 'p-9', groupId: 'grp-2', fullName: 'Sunita Patil', age: 49, gender: 'F' as const, isHead: true, phone: '9823011102', mobilityFlag: 'none' as const, berthPref: 'lower' as const },
    { id: 'p-10', groupId: 'grp-2', fullName: 'Sanjay Patil', age: 53, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'auto' as const },
    { id: 'p-11', groupId: 'grp-2', fullName: 'Akash Patil', age: 26, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    { id: 'p-12', groupId: 'grp-2', fullName: 'Snehal Patil', age: 24, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    // GRP-3 (Sharma)
    { id: 'p-13', groupId: 'grp-3', fullName: 'Ramprasad Sharma', age: 69, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'lower' as const },
    { id: 'p-14', groupId: 'grp-3', fullName: 'Savitri Sharma', age: 65, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'lower' as const },
    { id: 'p-15', groupId: 'grp-3', fullName: 'Rajesh Sharma', age: 44, gender: 'M' as const, isHead: true, phone: '9823011103', mobilityFlag: 'none' as const, berthPref: 'auto' as const },
    { id: 'p-16', groupId: 'grp-3', fullName: 'Kavita Sharma', age: 40, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'auto' as const },
    { id: 'p-17', groupId: 'grp-3', fullName: 'Aarav Sharma', age: 18, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    { id: 'p-18', groupId: 'grp-3', fullName: 'Diya Sharma', age: 15, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    // GRP-4 (Deshpande)
    { id: 'p-19', groupId: 'grp-4', fullName: 'Lata Deshpande', age: 67, gender: 'F' as const, isHead: false, mobilityFlag: 'walking_difficulty' as const, berthPref: 'front_lower' as const },
    { id: 'p-20', groupId: 'grp-4', fullName: 'Meena Deshpande', age: 46, gender: 'F' as const, isHead: true, phone: '9823011104', mobilityFlag: 'none' as const, berthPref: 'lower' as const },
    { id: 'p-21', groupId: 'grp-4', fullName: 'Milind Deshpande', age: 49, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'auto' as const },
    { id: 'p-22', groupId: 'grp-4', fullName: 'Tanvi Deshpande', age: 21, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    { id: 'p-23', groupId: 'grp-4', fullName: 'Omkar Deshpande', age: 19, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    // GRP-5 (Pawar)
    { id: 'p-24', groupId: 'grp-5', fullName: 'Vinod Pawar', age: 39, gender: 'M' as const, isHead: true, phone: '9823011105', mobilityFlag: 'none' as const, berthPref: 'auto' as const },
    { id: 'p-25', groupId: 'grp-5', fullName: 'Rupali Pawar', age: 36, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'auto' as const },
    { id: 'p-26', groupId: 'grp-5', fullName: 'Sagar Pawar', age: 32, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    { id: 'p-27', groupId: 'grp-5', fullName: 'Pooja Pawar', age: 29, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    { id: 'p-28', groupId: 'grp-5', fullName: 'Nitin More', age: 31, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    { id: 'p-29', groupId: 'grp-5', fullName: 'Swapnil Kale', age: 28, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    { id: 'p-30', groupId: 'grp-5', fullName: 'Rutuja Kale', age: 26, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    // GRP-6 (Bhosale)
    { id: 'p-31', groupId: 'grp-6', fullName: 'Shankar Bhosale', age: 62, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'lower' as const },
    { id: 'p-32', groupId: 'grp-6', fullName: 'Vandana Bhosale', age: 58, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'lower' as const },
    { id: 'p-33', groupId: 'grp-6', fullName: 'Kiran Bhosale', age: 37, gender: 'M' as const, isHead: true, phone: '9823011106', mobilityFlag: 'none' as const, berthPref: 'auto' as const },
    { id: 'p-34', groupId: 'grp-6', fullName: 'Pallavi Bhosale', age: 34, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'auto' as const },
    { id: 'p-35', groupId: 'grp-6', fullName: 'Siddharth Bhosale', age: 12, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    { id: 'p-36', groupId: 'grp-6', fullName: 'Ananya Bhosale', age: 9, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    // GRP-7 (Kulkarni)
    { id: 'p-37', groupId: 'grp-7', fullName: 'Vishwanath Kulkarni', age: 76, gender: 'M' as const, isHead: false, mobilityFlag: 'medical' as const, berthPref: 'front_lower' as const },
    { id: 'p-38', groupId: 'grp-7', fullName: 'Nirmala Kulkarni', age: 70, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'lower' as const },
    { id: 'p-39', groupId: 'grp-7', fullName: 'Deepak Kulkarni', age: 48, gender: 'M' as const, isHead: true, phone: '9823011107', mobilityFlag: 'none' as const, berthPref: 'auto' as const },
    { id: 'p-40', groupId: 'grp-7', fullName: 'Vaishali Kulkarni', age: 44, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'auto' as const },
    { id: 'p-41', groupId: 'grp-7', fullName: 'Aditya Kulkarni', age: 20, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    { id: 'p-42', groupId: 'grp-7', fullName: 'Gauri Kulkarni', age: 17, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    // GRP-8 (Jadhav) — kept partially unassigned intentionally so drag-and-drop is immediately fun to try!
    { id: 'p-43', groupId: 'grp-8', fullName: 'Neha Jadhav', age: 35, gender: 'F' as const, isHead: true, phone: '9823011108', mobilityFlag: 'none' as const, berthPref: 'auto' as const },
    { id: 'p-44', groupId: 'grp-8', fullName: 'Rohit Jadhav', age: 38, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'auto' as const },
    { id: 'p-45', groupId: 'grp-8', fullName: 'Sharda Jadhav', age: 66, gender: 'F' as const, isHead: false, mobilityFlag: 'walking_difficulty' as const, berthPref: 'front_lower' as const },
    { id: 'p-46', groupId: 'grp-8', fullName: 'Atharva Jadhav', age: 14, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    { id: 'p-47', groupId: 'grp-8', fullName: 'Manoj Shinde', age: 41, gender: 'M' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'upper' as const },
    { id: 'p-48', groupId: 'grp-8', fullName: 'Swati Shinde', age: 37, gender: 'F' as const, isHead: false, mobilityFlag: 'none' as const, berthPref: 'auto' as const },
  ];

  const basePilgrims = rawPilgrims.map((p) => ({
    ...p,
    tripId,
    busId: null,
    seatId: null,
    roomId: null,
  }));

  // Auto-allocate groups 1-7 on startup so the sleeper seat map & rooms look alive,
  // while leaving GRP-8 unassigned so users can test dragging them onto seats!
  const grp1to7 = basePilgrims.filter((p) => p.groupId !== 'grp-8');
  const grp8 = basePilgrims.filter((p) => p.groupId === 'grp-8');

  const busAllocated = autoAllocateBuses(grp1to7, groups, buses, seats).pilgrims;
  const roomAllocated = autoAllocateRooms(busAllocated, groups, dharmashalas, rooms).pilgrims;

  const pilgrims = [...roomAllocated, ...grp8];

  const fee = 8500;
  const payments = [
    { id: 'pay-1', tripId, groupId: 'grp-1', receiptNo: 'RCP-2027-001', amount: 51000, paymentDate: '2026-11-11', mode: 'upi' as const, referenceNo: 'UPI442019182', notes: 'Full payment (6 × ₹8,500)', createdAt: '2026-11-11' },
    { id: 'pay-2', tripId, groupId: 'grp-2', receiptNo: 'RCP-2027-002', amount: 30000, paymentDate: '2026-11-14', mode: 'bank' as const, referenceNo: 'NEFT8821034', notes: 'Advance installment', createdAt: '2026-11-14' },
    { id: 'pay-3', tripId, groupId: 'grp-3', receiptNo: 'RCP-2027-003', amount: 51000, paymentDate: '2026-11-16', mode: 'cash' as const, notes: 'Paid at Pune office', createdAt: '2026-11-16' },
    { id: 'pay-4', tripId, groupId: 'grp-4', receiptNo: 'RCP-2027-004', amount: 25000, paymentDate: '2026-11-19', mode: 'upi' as const, referenceNo: 'UPI773120984', notes: 'Part payment', createdAt: '2026-11-19' },
    { id: 'pay-5', tripId, groupId: 'grp-5', receiptNo: 'RCP-2027-005', amount: 40000, paymentDate: '2026-11-22', mode: 'bank' as const, referenceNo: 'IMPS3320188', notes: 'Group advance', createdAt: '2026-11-22' },
    { id: 'pay-6', tripId, groupId: 'grp-6', receiptNo: 'RCP-2027-006', amount: 51000, paymentDate: '2026-11-24', mode: 'upi' as const, referenceNo: 'UPI991234510', notes: 'Full payment', createdAt: '2026-11-24' },
    { id: 'pay-7', tripId, groupId: 'grp-7', receiptNo: 'RCP-2027-007', amount: 20000, paymentDate: '2026-11-26', mode: 'cash' as const, notes: 'Token booking amount', createdAt: '2026-11-26' },
  ];

  const expenses = [
    { id: 'exp-1', tripId, category: 'bus' as const, vendorName: 'Shree Sai Travels', description: 'Advance for 2 AC Sleeper Coaches (BUS-01, BUS-02)', amount: 95000, expenseDate: '2026-11-12', mode: 'bank' as const, referenceNo: 'RTGS1100234', createdAt: '2026-11-12' },
    { id: 'exp-2', tripId, category: 'dharmashala' as const, vendorName: 'Shri Kashi Vishwanath Seva Sadan', description: 'Room block booking advance (180m from temple)', amount: 65000, expenseDate: '2026-11-15', mode: 'bank' as const, referenceNo: 'NEFT5521009', createdAt: '2026-11-15' },
    { id: 'exp-3', tripId, category: 'dharmashala' as const, vendorName: 'Annapurna Bhakt Niwas', description: 'Ground floor rooms advance', amount: 35000, expenseDate: '2026-11-18', mode: 'upi' as const, referenceNo: 'UPI662019283', createdAt: '2026-11-18' },
    { id: 'exp-4', tripId, category: 'food' as const, vendorName: 'Mahaprasad Caterers', description: 'Kitchen & dry ration advance (sattvik meals)', amount: 28000, expenseDate: '2026-11-25', mode: 'cash' as const, createdAt: '2026-11-25' },
    { id: 'exp-5', tripId, category: 'medical' as const, vendorName: 'CityCare Pharmacy', description: 'First-aid kits, BP monitor, ORS & senior care supplies', amount: 8500, expenseDate: '2026-11-28', mode: 'upi' as const, referenceNo: 'UPI112938475', createdAt: '2026-11-28' },
  ];

  const poojaSlots = [
    {
      id: 'pj-1',
      tripId,
      title: 'Mangala Aarti & Special Darshan',
      templeName: 'Kashi Vishwanath Temple',
      poojaDate: '2027-01-20',
      timeSlot: '04:00 AM – 05:30 AM',
      capacity: 30,
      feePerPerson: 350,
      priestName: 'Pt. Harishanker Mishra',
      notes: 'Report at Gate 4 by 03:30 AM. Wheelchair escort available.',
    },
    {
      id: 'pj-2',
      tripId,
      title: 'Laghu Rudrabhishek Pooja',
      templeName: 'Kashi Vishwanath Temple',
      poojaDate: '2027-01-20',
      timeSlot: '07:00 AM – 09:00 AM',
      capacity: 24,
      feePerPerson: 750,
      priestName: 'Acharya Devendra Shastri',
      notes: 'Sankalp prasad & rudraksha included. Keep gotra ready.',
    },
    {
      id: 'pj-3',
      tripId,
      title: 'Reserved Ganga Aarti Seating',
      templeName: 'Dashashwamedh Ghat',
      poojaDate: '2027-01-20',
      timeSlot: '06:00 PM – 07:30 PM',
      capacity: 60,
      feePerPerson: 200,
      priestName: 'Ghat Seva Samiti',
      notes: 'Front-row chairs reserved for senior citizens.',
    },
    {
      id: 'pj-4',
      tripId,
      title: 'Shree Ram Lalla Shringar Darshan',
      templeName: 'Ayodhya Dham Temple',
      poojaDate: '2027-01-22',
      timeSlot: '08:00 AM – 10:00 AM',
      capacity: 50,
      feePerPerson: 250,
      priestName: 'Temple Trust Coordinator',
      notes: 'Group entry pass will be issued to Group Head.',
    },
  ];

  const poojaRegistrations = [
    {
      id: 'pjr-1',
      tripId,
      slotId: 'pj-2',
      groupId: 'grp-1',
      participantCount: 6,
      sankalpName: 'Narayan Joshi & Family',
      gotra: 'Kashyap',
      status: 'confirmed' as const,
      notes: 'Chairs requested for 2 senior members',
      createdAt: '2026-11-15',
    },
    {
      id: 'pjr-2',
      tripId,
      slotId: 'pj-1',
      groupId: 'grp-2',
      participantCount: 6,
      sankalpName: 'Sunita Patil & Group',
      gotra: 'Bharadwaj',
      status: 'confirmed' as const,
      notes: '1 wheelchair pass needed',
      createdAt: '2026-11-17',
    },
    {
      id: 'pjr-3',
      tripId,
      slotId: 'pj-3',
      groupId: 'grp-3',
      participantCount: 6,
      sankalpName: 'Rajesh Sharma Parivar',
      gotra: 'Vashistha',
      status: 'confirmed' as const,
      createdAt: '2026-11-20',
    },
    {
      id: 'pjr-4',
      tripId,
      slotId: 'pj-4',
      groupId: 'grp-7',
      participantCount: 6,
      sankalpName: 'Vishwanath Kulkarni Parivar',
      gotra: 'Atri',
      status: 'pending' as const,
      createdAt: '2026-11-26',
    },
  ];

  return {
    trip: {
      id: tripId,
      name: 'Kashi & Ayodhya Maha Yatra 2027',
      destination: 'Varanasi • Ayodhya • Prayagraj',
      startDate: '2027-01-18',
      endDate: '2027-01-25',
      defaultFeePerPerson: fee,
      currency: 'INR',
      status: 'active',
    },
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
    activeRole: 'admin',
    activeGroupId: null,
  };
}
