import * as XLSX from 'xlsx';
import {
  FLOOR_OPTIONS,
  getFloorName,
  getSortedRoomNumbers,
} from '../data/floorPlan';
import { FamilySide, FloorId, Guest, RoomConfig } from '../types';
import {
  getEffectiveCapacity,
  getGuestHeadcount,
  getRoomGuests,
  getRoomOccupancy,
  getRoomSideSummary,
  getRoomStatus,
  getSideLabel,
} from './roomHelpers';

export type ExportCategoryId =
  | 'complete_allocation'
  | 'all_guests'
  | 'room_summary'
  | 'bride_guests'
  | 'groom_guests'
  | 'available_rooms'
  | 'occupied_rooms'
  | 'unallocated_guests'
  | 'custom_rooms';

export interface ExportCategoryMeta {
  id: ExportCategoryId;
  label: string;
  sheetName: string;
  description: string;
}

export const EXPORT_CATEGORIES: ExportCategoryMeta[] = [
  {
    id: 'complete_allocation',
    label: 'Complete Room Allocation',
    sheetName: 'Complete Room Allocation',
    description: 'Room-by-room occupancy, categories, sides & guest names',
  },
  {
    id: 'all_guests',
    label: 'All Guests',
    sheetName: 'All Guests',
    description: 'Complete guest directory with assigned rooms & notes',
  },
  {
    id: 'room_summary',
    label: 'Room Summary',
    sheetName: 'Room Summary',
    description: 'Floor-wise counts of available, partial & full rooms',
  },
  {
    id: 'bride_guests',
    label: "Bride's Side Guest List",
    sheetName: "Bride's Side",
    description: "All Bride's Side guests and their room assignments",
  },
  {
    id: 'groom_guests',
    label: "Groom's Side Guest List",
    sheetName: "Groom's Side",
    description: "All Groom's Side guests and their room assignments",
  },
  {
    id: 'available_rooms',
    label: 'Available Rooms',
    sheetName: 'Available Rooms',
    description: 'Rooms with remaining capacity (open or partially used)',
  },
  {
    id: 'occupied_rooms',
    label: 'Occupied Rooms',
    sheetName: 'Occupied Rooms',
    description: 'Rooms that currently have guests assigned',
  },
  {
    id: 'unallocated_guests',
    label: 'Unallocated Guests',
    sheetName: 'Unallocated Guests',
    description: 'Guests who have not yet been assigned a room',
  },
  {
    id: 'custom_rooms',
    label: 'Custom Room Details',
    sheetName: 'Custom Rooms',
    description: 'Rooms created manually by the organisers',
  },
];

export interface ExportOptions {
  categories: ExportCategoryId[];
  side: 'all' | FamilySide;
  floor: 'all' | FloorId;
  format: 'xlsx' | 'csv';
}

interface BuiltSheet {
  id: ExportCategoryId;
  sheetName: string;
  rows: Record<string, unknown>[];
}

function autoFitColumns(rows: Record<string, unknown>[], minWidth = 12, maxWidth = 42) {
  if (rows.length === 0) return [];
  const headers = Object.keys(rows[0]);
  return headers.map((header) => {
    let longest = header.length;
    for (const row of rows) {
      const val = row[header];
      const str = val === null || val === undefined ? '' : String(val);
      if (str.length > longest) longest = str.length;
    }
    return { wch: Math.min(Math.max(longest + 3, minWidth), maxWidth) };
  });
}

function applySheetFormatting(ws: XLSX.WorkSheet, rows: Record<string, unknown>[]) {
  if (rows.length === 0) return;
  ws['!cols'] = autoFitColumns(rows);
  const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
  ws['!autofilter'] = {
    ref: XLSX.utils.encode_range({
      s: { r: 0, c: 0 },
      e: { r: range.e.r, c: range.e.c },
    }),
  };
}

function formatGuestList(list: Guest[]): string {
  return list
    .map((g) =>
      g.accompanyingCount > 0
        ? `${g.fullName} (+${g.accompanyingCount})`
        : g.fullName
    )
    .join(', ');
}

function buildGuestRows(
  guests: Guest[],
  rooms: Record<string, RoomConfig>
): Record<string, unknown>[] {
  return [...guests]
    .sort((a, b) => (a.roomNumber || 'ZZZ').localeCompare(b.roomNumber || 'ZZZ'))
    .map((g) => {
      const room = g.roomNumber ? rooms[g.roomNumber] : undefined;
      return {
        'Guest Name': g.fullName,
        'Family Side': getSideLabel(g.side),
        'Mobile Number': g.mobile || '-',
        'Accompanying People': g.accompanyingCount,
        'Total Headcount': getGuestHeadcount(g),
        'Assigned Room': g.roomNumber || 'Unallocated',
        Floor: room ? getFloorName(room.floor) : '-',
        'Room Category': room ? room.category : '-',
        Notes: g.notes || '',
      };
    });
}

export function buildExportSheets(
  rooms: Record<string, RoomConfig>,
  guests: Guest[],
  options: ExportOptions
): BuiltSheet[] {
  const sortedRoomNumbers = getSortedRoomNumbers(rooms);
  const filteredRoomNumbers = sortedRoomNumbers.filter((rn) => {
    const r = rooms[rn];
    if (!r) return false;
    if (options.floor !== 'all' && r.floor !== options.floor) return false;
    return true;
  });

  const matchesFloorGuest = (g: Guest): boolean => {
    if (options.floor === 'all') return true;
    if (!g.roomNumber) return false;
    return rooms[g.roomNumber]?.floor === options.floor;
  };

  const matchesSideGuest = (g: Guest): boolean => {
    if (options.side === 'all') return true;
    return g.side === options.side;
  };

  const sheets: BuiltSheet[] = [];

  for (const catId of options.categories) {
    if (catId === 'complete_allocation') {
      const rows: Record<string, unknown>[] = [];
      for (const rn of filteredRoomNumbers) {
        const room = rooms[rn];
        if (!room) continue;
        const allRoomGuests = getRoomGuests(guests, rn);
        const sideRoomGuests =
          options.side === 'all'
            ? allRoomGuests
            : allRoomGuests.filter((g) => g.side === options.side);

        // When filtering by a specific side, only include rooms relevant to that side
        if (options.side !== 'all' && sideRoomGuests.length === 0) {
          continue;
        }

        const totalOccupancy = getRoomOccupancy(guests, rn);
        const effectiveCap = getEffectiveCapacity(room);
        const extraCots = Math.max(0, room.extraCots || 0);
        const sideOccupancy = sideRoomGuests.reduce(
          (sum, g) => sum + getGuestHeadcount(g),
          0
        );
        const status = getRoomStatus(room, totalOccupancy);
        const sideSummary = getRoomSideSummary(allRoomGuests);

        const statusLabel =
          status === 'blocked'
            ? 'Unavailable / Blocked'
            : status === 'occupied'
            ? totalOccupancy > effectiveCap
              ? 'Over Capacity'
              : 'Full'
            : status === 'partial'
            ? 'Partially Occupied'
            : 'Available';

        rows.push({
          Floor: getFloorName(room.floor),
          'Room Number': room.roomNumber,
          'Room Type': room.isCustom ? 'Custom' : 'Original',
          'Room Category': room.category,
          'Normal Capacity': room.maxCapacity,
          'Extra Cots': extraCots,
          'Effective Capacity': effectiveCap,
          'Total Room Occupancy': totalOccupancy,
          ...(options.side !== 'all'
            ? { [`${getSideLabel(options.side)} Headcount`]: sideOccupancy }
            : {}),
          Status: statusLabel,
          'Family Side(s)': allRoomGuests.length > 0 ? sideSummary.label : '-',
          'Guest Names': formatGuestList(sideRoomGuests) || '-',
          'Room Notes': room.notes || '',
        });
      }
      if (rows.length > 0) {
        sheets.push({
          id: catId,
          sheetName: 'Complete Room Allocation',
          rows,
        });
      }
    } else if (catId === 'all_guests') {
      const matching = guests.filter(
        (g) => matchesSideGuest(g) && matchesFloorGuest(g)
      );
      const rows = buildGuestRows(matching, rooms);
      if (rows.length > 0) {
        sheets.push({ id: catId, sheetName: 'All Guests', rows });
      }
    } else if (catId === 'bride_guests') {
      if (options.side === 'groom') continue;
      const matching = guests.filter(
        (g) => g.side === 'bride' && matchesFloorGuest(g)
      );
      const rows = buildGuestRows(matching, rooms);
      if (rows.length > 0) {
        sheets.push({ id: catId, sheetName: "Bride's Side", rows });
      }
    } else if (catId === 'groom_guests') {
      if (options.side === 'bride') continue;
      const matching = guests.filter(
        (g) => g.side === 'groom' && matchesFloorGuest(g)
      );
      const rows = buildGuestRows(matching, rooms);
      if (rows.length > 0) {
        sheets.push({ id: catId, sheetName: "Groom's Side", rows });
      }
    } else if (catId === 'available_rooms') {
      const rows: Record<string, unknown>[] = [];
      for (const rn of filteredRoomNumbers) {
        const room = rooms[rn];
        if (!room || room.isBlocked) continue;
        const occ = getRoomOccupancy(guests, rn);
        if (occ >= room.maxCapacity) continue;
        const roomGuests = getRoomGuests(guests, rn);
        if (
          options.side !== 'all' &&
          roomGuests.length > 0 &&
          !roomGuests.some((g) => g.side === options.side)
        ) {
          continue;
        }
        rows.push({
          Floor: getFloorName(room.floor),
          'Room Number': room.roomNumber,
          'Room Category': room.category,
          'Max Capacity': room.maxCapacity,
          'Current Occupancy': occ,
          'Available Beds': room.maxCapacity - occ,
          Status: occ === 0 ? 'Available' : 'Partially Occupied',
          'Current Guests': formatGuestList(roomGuests) || '-',
        });
      }
      if (rows.length > 0) {
        sheets.push({ id: catId, sheetName: 'Available Rooms', rows });
      }
    } else if (catId === 'occupied_rooms') {
      const rows: Record<string, unknown>[] = [];
      for (const rn of filteredRoomNumbers) {
        const room = rooms[rn];
        if (!room) continue;
        const allRoomGuests = getRoomGuests(guests, rn);
        if (allRoomGuests.length === 0) continue;
        const sideGuests =
          options.side === 'all'
            ? allRoomGuests
            : allRoomGuests.filter((g) => g.side === options.side);
        if (options.side !== 'all' && sideGuests.length === 0) continue;

        const totalOcc = getRoomOccupancy(guests, rn);
        const sideSummary = getRoomSideSummary(allRoomGuests);
        rows.push({
          Floor: getFloorName(room.floor),
          'Room Number': room.roomNumber,
          'Room Category': room.category,
          'Max Capacity': room.maxCapacity,
          'Total Occupancy': totalOcc,
          Status:
            totalOcc > room.maxCapacity
              ? 'Over Capacity'
              : totalOcc >= room.maxCapacity
              ? 'Full'
              : 'Partially Occupied',
          'Family Side(s)': sideSummary.label,
          'Guest Names': formatGuestList(sideGuests),
        });
      }
      if (rows.length > 0) {
        sheets.push({ id: catId, sheetName: 'Occupied Rooms', rows });
      }
    } else if (catId === 'unallocated_guests') {
      // Unallocated guests don't have a floor yet
      const matching = guests.filter(
        (g) => g.roomNumber === null && matchesSideGuest(g)
      );
      const rows = buildGuestRows(matching, rooms);
      if (rows.length > 0) {
        sheets.push({ id: catId, sheetName: 'Unallocated Guests', rows });
      }
    } else if (catId === 'custom_rooms') {
      const rows: Record<string, unknown>[] = [];
      for (const rn of filteredRoomNumbers) {
        const room = rooms[rn];
        if (!room || !room.isCustom) continue;
        const allRoomGuests = getRoomGuests(guests, rn);
        const sideGuests =
          options.side === 'all'
            ? allRoomGuests
            : allRoomGuests.filter((g) => g.side === options.side);
        if (options.side !== 'all' && sideGuests.length === 0) continue;
        const occ = getRoomOccupancy(guests, rn);
        rows.push({
          Floor: getFloorName(room.floor),
          'Room Number': room.roomNumber,
          'Room Category': room.category,
          'Max Capacity': room.maxCapacity,
          'Current Occupancy': occ,
          Status: room.isBlocked
            ? 'Blocked'
            : occ >= room.maxCapacity
            ? 'Full'
            : occ > 0
            ? 'Partially Occupied'
            : 'Available',
          'Guest Names': formatGuestList(sideGuests) || '-',
          Notes: room.notes || '',
        });
      }
      if (rows.length > 0) {
        sheets.push({ id: catId, sheetName: 'Custom Rooms', rows });
      }
    } else if (catId === 'room_summary') {
      const hasCustomFloor = Object.values(rooms).some((r) => r.floor === 'custom');
      const targetFloors = FLOOR_OPTIONS.filter(
        (f) =>
          (options.floor === 'all' && (f.id !== 'custom' || hasCustomFloor)) ||
          f.id === options.floor
      );
      const summaryRows = targetFloors.map((floor) => {
        const floorRooms = Object.values(rooms).filter((r) => r.floor === floor.id);
        let totalRooms = 0;
        let available = 0;
        let partial = 0;
        let occupied = 0;
        let blocked = 0;
        let headcount = 0;
        let extraCotsTotal = 0;

        for (const room of floorRooms) {
          const roomGuests = getRoomGuests(guests, room.roomNumber);
          if (
            options.side !== 'all' &&
            !roomGuests.some((g) => g.side === options.side)
          ) {
            continue;
          }
          totalRooms++;
          extraCotsTotal += Math.max(0, room.extraCots || 0);
          const occ = getRoomOccupancy(guests, room.roomNumber);
          const relevantOcc =
            options.side === 'all'
              ? occ
              : roomGuests
                  .filter((g) => g.side === options.side)
                  .reduce((s, g) => s + getGuestHeadcount(g), 0);
          headcount += relevantOcc;
          const st = getRoomStatus(room, occ);
          if (st === 'blocked') blocked++;
          else if (st === 'available') available++;
          else if (st === 'partial') partial++;
          else occupied++;
        }

        return {
          Floor: floor.name,
          'Total Rooms': totalRooms,
          Available: available,
          'Partially Occupied': partial,
          Full: occupied,
          'Unavailable / Blocked': blocked,
          'Extra Cots': extraCotsTotal,
          'Total Guests (Headcount)': headcount,
        };
      });

      if (summaryRows.length > 0) {
        sheets.push({ id: catId, sheetName: 'Room Summary', rows: summaryRows });
      }
    }
  }

  return sheets;
}

export function getExportFilename(options: ExportOptions): string {
  const sidePart =
    options.side === 'bride'
      ? '_Bride_Side'
      : options.side === 'groom'
      ? '_Groom_Side'
      : '';
  const floorPart =
    options.floor !== 'all'
      ? `_${getFloorName(options.floor).replace(/\s+/g, '_')}`
      : '';
  const ext = options.format === 'csv' ? 'csv' : 'xlsx';

  if (
    options.categories.length === EXPORT_CATEGORIES.length &&
    options.side === 'all' &&
    options.floor === 'all'
  ) {
    return `Wedding_Complete_Report.${ext}`;
  }
  return `Wedding_Allocation${sidePart}${floorPart}.${ext}`;
}

export function runCustomExport(
  rooms: Record<string, RoomConfig>,
  guests: Guest[],
  options: ExportOptions
): { exportedSheets: number; totalRows: number } {
  const sheets = buildExportSheets(rooms, guests, options);
  if (sheets.length === 0) {
    return { exportedSheets: 0, totalRows: 0 };
  }

  const totalRows = sheets.reduce((sum, s) => sum + s.rows.length, 0);
  const filename = getExportFilename(options);

  if (options.format === 'xlsx') {
    const wb = XLSX.utils.book_new();
    for (const sheet of sheets) {
      const ws = XLSX.utils.json_to_sheet(sheet.rows);
      applySheetFormatting(ws, sheet.rows);
      XLSX.utils.book_append_sheet(wb, ws, sheet.sheetName.slice(0, 31));
    }
    XLSX.writeFile(wb, filename);
  } else {
    // CSV export
    const csvParts = sheets.map((sheet) => {
      const ws = XLSX.utils.json_to_sheet(sheet.rows);
      const csvBody = XLSX.utils.sheet_to_csv(ws);
      return sheets.length > 1 ? `=== ${sheet.sheetName} ===\n${csvBody}` : csvBody;
    });
    const blob = new Blob([csvParts.join('\n\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  return { exportedSheets: sheets.length, totalRows };
}
