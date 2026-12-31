import { FamilySide, Guest, RoomConfig, RoomStatus } from '../types';
import { createInitialRooms } from '../data/floorPlan';

export const STORAGE_KEY = 'sonar_bangla_wedding_allocation_v1';

export function getGuestHeadcount(guest: Guest): number {
  return 1 + Math.max(0, guest.accompanyingCount || 0);
}

export function getRoomGuests(guests: Guest[], roomNumber: string): Guest[] {
  return guests.filter((g) => g.roomNumber === roomNumber);
}

export function getRoomOccupancy(guests: Guest[], roomNumber: string): number {
  return getRoomGuests(guests, roomNumber).reduce(
    (sum, g) => sum + getGuestHeadcount(g),
    0
  );
}

export function getEffectiveCapacity(room: RoomConfig): number {
  return room.maxCapacity + Math.max(0, room.extraCots || 0);
}

export function getRoomStatus(room: RoomConfig, occupancy: number): RoomStatus {
  if (room.isBlocked) return 'blocked';
  if (occupancy <= 0) return 'available';
  if (occupancy >= getEffectiveCapacity(room)) return 'occupied';
  return 'partial';
}

export function getRoomSideSummary(
  roomGuests: Guest[]
): { hasBride: boolean; hasGroom: boolean; label: string; mixed: boolean } {
  const hasBride = roomGuests.some((g) => g.side === 'bride');
  const hasGroom = roomGuests.some((g) => g.side === 'groom');
  if (hasBride && hasGroom) {
    return { hasBride, hasGroom, label: 'Both Sides', mixed: true };
  }
  if (hasBride) {
    return { hasBride, hasGroom, label: "Bride's Side", mixed: false };
  }
  if (hasGroom) {
    return { hasBride, hasGroom, label: "Groom's Side", mixed: false };
  }
  return { hasBride: false, hasGroom: false, label: 'Unassigned', mixed: false };
}

export function getSideLabel(side: FamilySide): string {
  return side === 'bride' ? "Bride's Side" : "Groom's Side";
}

export interface CategoryStyle {
  card: string;
  dot: string;
  badge: string;
}

const KNOWN_CATEGORY_STYLES: Record<string, CategoryStyle> = {
  'standard room': {
    card: 'bg-[#EFF5FB] border-[#93B8DC] text-[#1D3E63] hover:border-[#3B73A8] hover:bg-[#E5EFF9]',
    dot: 'bg-[#3B73A8]',
    badge: 'bg-[#3B73A8]/12 text-[#1D3E63]',
  },
  'deluxe room': {
    card: 'bg-[#EDF6F1] border-[#88B8A2] text-[#173E30] hover:border-[#1F513F] hover:bg-[#E2F1E9]',
    dot: 'bg-[#2E7D5B]',
    badge: 'bg-[#1F513F]/12 text-[#173E30]',
  },
  'premium room': {
    card: 'bg-[#FDF6E7] border-[#D9B664] text-[#5C430D] hover:border-[#B68928] hover:bg-[#FBF0D6]',
    dot: 'bg-[#C69C46]',
    badge: 'bg-[#C69C46]/20 text-[#5C430D]',
  },
  suite: {
    card: 'bg-[#F9EBEE] border-[#B86A78] text-[#5B1E29] hover:border-[#7A2E3B] hover:bg-[#F5DFE4]',
    dot: 'bg-[#7A2E3B]',
    badge: 'bg-[#7A2E3B]/15 text-[#5B1E29]',
  },
  'executive room': {
    card: 'bg-[#ECF7F7] border-[#7AB8B8] text-[#184447] hover:border-[#2C7A7B] hover:bg-[#E0F2F2]',
    dot: 'bg-[#2C7A7B]',
    badge: 'bg-[#2C7A7B]/12 text-[#184447]',
  },
  'family room': {
    card: 'bg-[#F5EFF8] border-[#B998CE] text-[#47255C] hover:border-[#7E4FA0] hover:bg-[#EDE3F3]',
    dot: 'bg-[#7E4FA0]',
    badge: 'bg-[#7E4FA0]/12 text-[#47255C]',
  },
};

const CUSTOM_CATEGORY_PALETTE: CategoryStyle[] = [
  {
    card: 'bg-[#FDF0EC] border-[#DC9F8D] text-[#662D1D] hover:border-[#B45339] hover:bg-[#FAE6DF]',
    dot: 'bg-[#B45339]',
    badge: 'bg-[#B45339]/12 text-[#662D1D]',
  },
  {
    card: 'bg-[#F1F5EC] border-[#A4B98A] text-[#354621] hover:border-[#5D7A39] hover:bg-[#E8EFE0]',
    dot: 'bg-[#5D7A39]',
    badge: 'bg-[#5D7A39]/12 text-[#354621]',
  },
  {
    card: 'bg-[#EEF1FA] border-[#96A5D9] text-[#223163] hover:border-[#4459A6] hover:bg-[#E4E9F7]',
    dot: 'bg-[#4459A6]',
    badge: 'bg-[#4459A6]/12 text-[#223163]',
  },
  {
    card: 'bg-[#FCEFF5] border-[#D696B4] text-[#632242] hover:border-[#A44270] hover:bg-[#F9E4EE]',
    dot: 'bg-[#A44270]',
    badge: 'bg-[#A44270]/12 text-[#632242]',
  },
  {
    card: 'bg-[#ECF6FA] border-[#87BED3] text-[#1A4759] hover:border-[#2E7E9C] hover:bg-[#E1F0F6]',
    dot: 'bg-[#2E7E9C]',
    badge: 'bg-[#2E7E9C]/12 text-[#1A4759]',
  },
];

export function getCategoryStyle(category: string): CategoryStyle {
  const key = (category || 'Deluxe Room').trim().toLowerCase();
  if (KNOWN_CATEGORY_STYLES[key]) {
    return KNOWN_CATEGORY_STYLES[key];
  }
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return CUSTOM_CATEGORY_PALETTE[hash % CUSTOM_CATEGORY_PALETTE.length];
}

export function createDemoData(): {
  rooms: Record<string, RoomConfig>;
  guests: Guest[];
} {
  const rooms = createInitialRooms();
  rooms['101'].category = 'Suite';
  rooms['101'].maxCapacity = 3;
  rooms['102'].category = 'Deluxe Room';
  rooms['102'].maxCapacity = 2;
  rooms['201'].category = 'Family Room';
  rooms['201'].maxCapacity = 4;
  rooms['205'].isBlocked = true;
  rooms['205'].notes = 'Hotel staff / storage room';
  rooms['305'].category = 'Deluxe Room';
  rooms['305'].maxCapacity = 3;

  const now = Date.now();
  const guests: Guest[] = [
    {
      id: 'demo-1',
      fullName: 'Anirban Chatterjee',
      mobile: '98300 11223',
      accompanyingCount: 1,
      side: 'bride',
      notes: 'Bride’s Uncle & Aunt (Demo)',
      roomNumber: '101',
      createdAt: now - 5000,
    },
    {
      id: 'demo-2',
      fullName: 'Subhashis Sen',
      mobile: '98311 44556',
      accompanyingCount: 0,
      side: 'bride',
      notes: 'Arriving morning (Demo)',
      roomNumber: '102',
      createdAt: now - 4000,
    },
    {
      id: 'demo-3',
      fullName: 'Vikramaditya Roy',
      mobile: '98740 99887',
      accompanyingCount: 2,
      side: 'groom',
      notes: 'Groom’s Cousin & Family (Demo)',
      roomNumber: '201',
      createdAt: now - 3000,
    },
    {
      id: 'demo-4',
      fullName: 'Rohan & Meera Kapoor',
      mobile: '98201 77665',
      accompanyingCount: 1,
      side: 'groom',
      notes: 'College friends (Demo)',
      roomNumber: '305',
      createdAt: now - 2000,
    },
    {
      id: 'demo-5',
      fullName: 'Debolina Mukherjee',
      mobile: '98305 22334',
      accompanyingCount: 0,
      side: 'bride',
      notes: 'Needs ground or 1st floor near lift (Demo)',
      roomNumber: null,
      createdAt: now - 1000,
    },
  ];

  return { rooms, guests };
}
