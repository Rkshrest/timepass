import { FloorDefinition, FloorId, RoomConfig } from '../types';

export const DEFAULT_ROOM_CATEGORIES = [
  'Standard Room',
  'Deluxe Room',
  'Premium Room',
  'Executive Room',
  'Suite',
  'Family Room',
];

export const FLOORS: FloorDefinition[] = [
  {
    id: 'ground',
    name: 'Ground Floor',
    shortName: 'Ground',
    description: 'Rooms 101–112, 113–124 & 127–129',
    sections: [
      {
        id: 'gf-west',
        title: 'Wing A (101–112)',
        slots: [
          { type: 'lift_stairs', label: 'LIFT / ST' },
          ...['101', '102', '103', '104', '105', '106', '107', '108', '109', '110', '111', '112'].map(
            (roomNumber) => ({ type: 'room' as const, roomNumber })
          ),
        ],
      },
      {
        id: 'gf-center',
        title: 'Wing B (113–124)',
        slots: [
          { type: 'lift_stairs', label: 'LIFT / ST' },
          ...['113', '114', '115', '116', '117', '118', '119', '120', '121', '122', '123', '124'].map(
            (roomNumber) => ({ type: 'room' as const, roomNumber })
          ),
        ],
      },
      {
        id: 'gf-east',
        title: 'Wing C (127–129)',
        slots: [
          { type: 'lift_stairs', label: 'STAIRS' },
          ...['127', '128', '129'].map((roomNumber) => ({ type: 'room' as const, roomNumber })),
        ],
      },
    ],
  },
  {
    id: 'first',
    name: 'First Floor',
    shortName: '1st Floor',
    description: 'Rooms 201–212, 213–224 & 226–232',
    sections: [
      {
        id: 'ff-west',
        title: 'Wing A (201–212)',
        slots: [
          { type: 'lift_stairs', label: 'LIFT / ST' },
          ...['201', '202', '203', '204', '205', '206', '207', '208', '209', '210', '211', '212'].map(
            (roomNumber) => ({ type: 'room' as const, roomNumber })
          ),
        ],
      },
      {
        id: 'ff-center',
        title: 'Wing B (213–224)',
        slots: [
          { type: 'lift_stairs', label: 'LIFT / ST' },
          ...['213', '214', '215', '216', '217', '218', '219', '220', '221', '222', '223', '224'].map(
            (roomNumber) => ({ type: 'room' as const, roomNumber })
          ),
        ],
      },
      {
        id: 'ff-east',
        title: 'Wing C (226–232)',
        slots: [
          { type: 'lift_stairs', label: 'STAIRS' },
          ...['226', '227', '228', '229', '230', '231', '232'].map((roomNumber) => ({
            type: 'room' as const,
            roomNumber,
          })),
        ],
      },
    ],
  },
  {
    id: 'second',
    name: 'Second Floor',
    shortName: '2nd Floor',
    description: 'Rooms 301–312 (with NIL, no 309), 313–324 & 325–332',
    sections: [
      {
        id: 'sf-west',
        title: 'Wing A (301–312)',
        slots: [
          { type: 'lift_stairs', label: 'LIFT / ST' },
          { type: 'room', roomNumber: '301' },
          { type: 'room', roomNumber: '302' },
          { type: 'nil', label: 'NIL' },
          { type: 'room', roomNumber: '303' },
          { type: 'room', roomNumber: '304' },
          { type: 'room', roomNumber: '305' },
          { type: 'room', roomNumber: '306' },
          { type: 'room', roomNumber: '307' },
          { type: 'room', roomNumber: '308' },
          { type: 'room', roomNumber: '310' },
          { type: 'room', roomNumber: '311' },
          { type: 'room', roomNumber: '312' },
        ],
      },
      {
        id: 'sf-center',
        title: 'Wing B (313–324)',
        slots: [
          { type: 'lift_stairs', label: 'LIFT / ST' },
          ...['313', '314', '315', '316', '317', '318', '319', '320', '321', '322', '323', '324'].map(
            (roomNumber) => ({ type: 'room' as const, roomNumber })
          ),
        ],
      },
      {
        id: 'sf-east',
        title: 'Wing C (325–332)',
        slots: [
          { type: 'lift_stairs', label: 'STAIRS' },
          ...['325', '326', '327', '328', '329', '330', '331', '332'].map((roomNumber) => ({
            type: 'room' as const,
            roomNumber,
          })),
        ],
      },
    ],
  },
  {
    id: 'third',
    name: 'Third Floor',
    shortName: '3rd Floor',
    description: 'Rooms 413–421, 423–424 (no 422) & 425–432',
    sections: [
      {
        id: 'tf-center',
        title: 'Wing B (413–424)',
        slots: [
          { type: 'lift_stairs', label: 'LIFT / ST' },
          { type: 'room', roomNumber: '413' },
          { type: 'room', roomNumber: '414' },
          { type: 'room', roomNumber: '415' },
          { type: 'room', roomNumber: '416' },
          { type: 'room', roomNumber: '417' },
          { type: 'room', roomNumber: '418' },
          { type: 'room', roomNumber: '419' },
          { type: 'room', roomNumber: '420' },
          { type: 'room', roomNumber: '421' },
          { type: 'gap', label: '—' },
          { type: 'room', roomNumber: '423' },
          { type: 'room', roomNumber: '424' },
        ],
      },
      {
        id: 'tf-east',
        title: 'Wing C (425–432)',
        slots: [
          { type: 'lift_stairs', label: 'LIFT / ST' },
          ...['425', '426', '427', '428', '429', '430', '431', '432'].map((roomNumber) => ({
            type: 'room' as const,
            roomNumber,
          })),
        ],
      },
    ],
  },
];

export const FLOOR_ORDER: Record<FloorId, number> = {
  ground: 0,
  first: 1,
  second: 2,
  third: 3,
  custom: 4,
};

export const FLOOR_OPTIONS: { id: FloorId; name: string }[] = [
  { id: 'ground', name: 'Ground Floor' },
  { id: 'first', name: 'First Floor' },
  { id: 'second', name: 'Second Floor' },
  { id: 'third', name: 'Third Floor' },
  { id: 'custom', name: 'Custom Floor' },
];

export const ORIGINAL_ROOM_NUMBERS: Set<string> = new Set(
  FLOORS.flatMap((f) =>
    f.sections.flatMap((s) =>
      s.slots.filter((sl) => sl.type === 'room').map((sl) => sl.roomNumber)
    )
  )
);

export function createInitialRooms(): Record<string, RoomConfig> {
  const rooms: Record<string, RoomConfig> = {};
  for (const floor of FLOORS) {
    for (const section of floor.sections) {
      for (const slot of section.slots) {
        if (slot.type === 'room') {
          rooms[slot.roomNumber] = {
            roomNumber: slot.roomNumber,
            floor: floor.id,
            category: 'Deluxe Room',
            maxCapacity: 2,
            isBlocked: false,
            notes: '',
            isCustom: false,
          };
        }
      }
    }
  }
  return rooms;
}

export function getFloorName(floorId: FloorId): string {
  if (floorId === 'custom') return 'Custom Floor';
  return FLOORS.find((f) => f.id === floorId)?.name ?? floorId;
}

export function getSortedRoomNumbers(rooms: Record<string, RoomConfig>): string[] {
  return Object.values(rooms)
    .sort((a, b) => {
      const floorDiff = (FLOOR_ORDER[a.floor] ?? 99) - (FLOOR_ORDER[b.floor] ?? 99);
      if (floorDiff !== 0) return floorDiff;
      return a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true });
    })
    .map((r) => r.roomNumber);
}

export function getAllRoomNumbers(): string[] {
  const list: string[] = [];
  for (const floor of FLOORS) {
    for (const section of floor.sections) {
      for (const slot of section.slots) {
        if (slot.type === 'room') {
          list.push(slot.roomNumber);
        }
      }
    }
  }
  return list;
}
