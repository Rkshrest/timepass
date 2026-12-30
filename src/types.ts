export type FloorId = 'ground' | 'first' | 'second' | 'third' | 'custom';

export type FamilySide = 'bride' | 'groom';

export type RoomStatus = 'available' | 'partial' | 'occupied' | 'blocked';

export interface Guest {
  id: string;
  fullName: string;
  mobile: string;
  accompanyingCount: number; // 0 means just the guest (1 person total)
  side: FamilySide;
  notes: string;
  roomNumber: string | null;
  createdAt: number;
}

export interface RoomConfig {
  roomNumber: string;
  floor: FloorId;
  category: string;
  maxCapacity: number;
  isBlocked: boolean;
  notes: string;
  isCustom?: boolean;
}

export type FloorSlot =
  | { type: 'room'; roomNumber: string }
  | { type: 'lift_stairs'; label: 'LIFT / ST' | 'STAIRS' }
  | { type: 'nil'; label: 'NIL' }
  | { type: 'gap'; label?: string };

export interface FloorSection {
  id: string;
  title: string;
  slots: FloorSlot[];
}

export interface FloorDefinition {
  id: FloorId;
  name: string;
  shortName: string;
  description: string;
  sections: FloorSection[];
}

export interface AppBackupData {
  version: number;
  exportedAt: string;
  hotelName: string;
  rooms: Record<string, RoomConfig>;
  guests: Guest[];
  customCategories: string[];
  deletedRooms?: string[];
}
