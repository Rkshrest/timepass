import { ArrowUpDown, Ban, AlertCircle, Plus, Users } from 'lucide-react';
import { FLOORS } from '../data/floorPlan';
import { FloorId, Guest, RoomConfig } from '../types';
import {
  getCategoryStyle,
  getRoomGuests,
  getRoomOccupancy,
  getRoomSideSummary,
  getRoomStatus,
} from '../utils/roomHelpers';

interface FloorPlanViewProps {
  activeFloor: FloorId;
  onSelectFloor: (floor: FloorId) => void;
  rooms: Record<string, RoomConfig>;
  guests: Guest[];
  selectedRoomNumber: string | null;
  onSelectRoom: (roomNumber: string) => void;
  onOpenAddRoom: () => void;
  searchQuery: string;
}

export function FloorPlanView({
  activeFloor,
  onSelectFloor,
  rooms,
  guests,
  selectedRoomNumber,
  onSelectRoom,
  onOpenAddRoom,
  searchQuery,
}: FloorPlanViewProps) {
  const customFloorRooms = Object.values(rooms)
    .filter((r) => r.floor === 'custom')
    .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }));

  const currentFloor = FLOORS.find((f) => f.id === activeFloor);
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesSearch = (roomNumber: string): boolean => {
    if (!normalizedQuery) return true;
    const room = rooms[roomNumber];
    if (roomNumber.toLowerCase().includes(normalizedQuery)) return true;
    if (room?.category.toLowerCase().includes(normalizedQuery)) return true;
    const roomGuests = getRoomGuests(guests, roomNumber);
    return roomGuests.some(
      (g) =>
        g.fullName.toLowerCase().includes(normalizedQuery) ||
        (g.mobile && g.mobile.toLowerCase().includes(normalizedQuery)) ||
        (g.side === 'bride' && 'bride'.includes(normalizedQuery)) ||
        (g.side === 'groom' && 'groom'.includes(normalizedQuery))
    );
  };

  const renderRoomTile = (room: RoomConfig) => {
    const roomGuests = getRoomGuests(guests, room.roomNumber);
    const occupancy = getRoomOccupancy(guests, room.roomNumber);
    const status = getRoomStatus(room, occupancy);
    const sideSummary = getRoomSideSummary(roomGuests);
    const isOverCapacity = !room.isBlocked && occupancy > room.maxCapacity;
    const isSelected = selectedRoomNumber === room.roomNumber;
    const isMatch = matchesSearch(room.roomNumber);
    const catStyle = getCategoryStyle(room.category);

    const statusLabel = room.isBlocked
      ? 'Blocked'
      : isOverCapacity
      ? 'Over Cap'
      : status === 'occupied'
      ? 'Full'
      : status === 'partial'
      ? 'Partial'
      : 'Available';

    const statusBadgeClass = room.isBlocked
      ? 'bg-[#6B6760]/15 text-[#57534E]'
      : isOverCapacity
      ? 'bg-[#DC2626] text-white'
      : status === 'occupied'
      ? 'bg-[#1F2421]/85 text-white'
      : status === 'partial'
      ? 'bg-[#1F2421]/15 text-[#1F2421]'
      : 'bg-white/75 text-[#1F513F]';

    return (
      <button
        key={room.roomNumber}
        type="button"
        onClick={() => onSelectRoom(room.roomNumber)}
        title={
          room.isBlocked
            ? `Room ${room.roomNumber} (${room.category}) — Unavailable / Blocked`
            : `Room ${room.roomNumber} (${room.category}) · ${statusLabel} · ${occupancy}/${room.maxCapacity} guests`
        }
        className={`group relative flex w-[104px] shrink-0 flex-col justify-between rounded-xl border p-2.5 text-left transition-all duration-150 ${
          catStyle.card
        } ${room.isBlocked ? 'opacity-65 border-dashed' : ''} ${
          isSelected
            ? 'ring-2 ring-[#1F513F] ring-offset-2 ring-offset-[#F8F4EC] shadow-md scale-[1.02]'
            : 'shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-sm'
        } ${!isMatch ? 'opacity-25' : ''}`}
      >
        <div className="flex items-start justify-between gap-1">
          <span className="truncate text-base font-bold tracking-tight">
            {room.roomNumber}
          </span>
          {isOverCapacity ? (
            <span
              className="inline-flex items-center gap-0.5 rounded-full bg-[#B91C1C] px-1.5 py-0.5 text-[10px] font-bold text-white"
              title="Capacity exceeded"
            >
              <AlertCircle className="h-2.5 w-2.5" />
              {occupancy}/{room.maxCapacity}
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${catStyle.badge}`}
            >
              <Users className="h-2.5 w-2.5" />
              {occupancy}/{room.maxCapacity}
            </span>
          )}
        </div>

        <div className="mt-1.5 space-y-1">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate text-[10px] font-semibold opacity-90">
              {room.category}
            </span>
            {room.isCustom && (
              <span className="shrink-0 rounded bg-[#1F2421]/10 px-1 text-[8px] font-bold uppercase tracking-wider">
                Custom
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-1">
            <span
              className={`inline-block rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${statusBadgeClass}`}
            >
              {statusLabel}
            </span>

            {roomGuests.length > 0 && (
              <span
                className={`inline-block truncate rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                  sideSummary.mixed
                    ? 'bg-[#6D28D9]/15 text-[#5B21B6]'
                    : sideSummary.hasBride
                    ? 'bg-[#9D174D]/15 text-[#831843]'
                    : 'bg-[#1E40AF]/15 text-[#1E3A8A]'
                }`}
                title={roomGuests.map((g) => g.fullName).join(', ')}
              >
                {sideSummary.mixed
                  ? 'B+G'
                  : sideSummary.hasBride
                  ? 'Bride'
                  : 'Groom'}
              </span>
            )}
          </div>
        </div>
      </button>
    );
  };

  // Rooms on activeFloor that are NOT in the original floor sections (newly created or moved here)
  const originalFloorRoomNumbers = new Set<string>(
    currentFloor
      ? currentFloor.sections.flatMap((s) =>
          s.slots.filter((sl) => sl.type === 'room').map((sl) => sl.roomNumber)
        )
      : []
  );

  const extraRoomsOnActiveFloor = Object.values(rooms)
    .filter(
      (r) =>
        r.floor === activeFloor &&
        (activeFloor === 'custom' || !originalFloorRoomNumbers.has(r.roomNumber))
    )
    .sort((a, b) =>
      a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true })
    );

  return (
    <div className="space-y-5">
      {/* Floor Tabs + Add Room + Legend */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-[#F2ECE1] p-1.5 border border-[#E5DEC9]">
            {FLOORS.map((floor) => {
              const isActive = floor.id === activeFloor;
              const floorRooms = Object.values(rooms).filter(
                (r) => r.floor === floor.id
              );
              const floorOccupiedCount = floorRooms.filter(
                (r) => getRoomOccupancy(guests, r.roomNumber) > 0
              ).length;

              return (
                <button
                  key={floor.id}
                  onClick={() => onSelectFloor(floor.id)}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-[#1F513F] text-white shadow-sm'
                      : 'text-[#4F4A42] hover:bg-white/70 hover:text-[#1F2421]'
                  }`}
                >
                  <span>{floor.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#E5DEC9]/80 text-[#5D574E]'
                    }`}
                  >
                    {floorOccupiedCount}/{floorRooms.length}
                  </span>
                </button>
              );
            })}

            {customFloorRooms.length > 0 && (
              <button
                onClick={() => onSelectFloor('custom')}
                className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all ${
                  activeFloor === 'custom'
                    ? 'bg-[#1F513F] text-white shadow-sm'
                    : 'text-[#4F4A42] hover:bg-white/70 hover:text-[#1F2421]'
                }`}
              >
                <span>Custom Floor</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    activeFloor === 'custom'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#E5DEC9]/80 text-[#5D574E]'
                  }`}
                >
                  {
                    customFloorRooms.filter(
                      (r) => getRoomOccupancy(guests, r.roomNumber) > 0
                    ).length
                  }
                  /{customFloorRooms.length}
                </span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenAddRoom}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C69C46] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#B28935] transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Room
          </button>
        </div>

        {/* Room Category Colour Legend */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#4F4A42]">
          {Array.from(
            new Set([
              'Standard Room',
              'Deluxe Room',
              'Premium Room',
              'Suite',
              ...Object.values(rooms).map((r) => r.category),
            ])
          ).map((category) => {
            const style = getCategoryStyle(category);
            return (
              <span
                key={category}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 border border-[#E5DEC9]"
              >
                <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                {category}
              </span>
            );
          })}
        </div>
      </div>

      {/* Floor Plan Canvas */}
      <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE8DA] pb-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#1F2421]">
              {currentFloor ? `${currentFloor.name} Map` : 'Custom Floor Map'}
            </h2>
            <p className="text-xs text-[#6F6A61]">
              {currentFloor
                ? currentFloor.description
                : 'Custom added rooms outside the main hotel floors'}{' '}
              · Click any room tile to view, edit, or assign guests
            </p>
          </div>
          {normalizedQuery && (
            <span className="rounded-full bg-[#C69C46]/15 px-3 py-1 text-xs font-medium text-[#8A661B]">
              Highlighting matches for “{searchQuery}”
            </span>
          )}
        </div>

        {/* Horizontal scrollable corridor wings */}
        <div className="floor-scroll overflow-x-auto pb-2">
          <div className="inline-flex min-w-full flex-col gap-5">
            {currentFloor &&
              currentFloor.sections.map((section) => (
                <div
                  key={section.id}
                  className="rounded-xl border border-[#EAE2D3] bg-[#F8F4EC] p-3.5"
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7A7367]">
                      {section.title}
                    </span>
                  </div>

                  <div className="flex items-stretch gap-2.5">
                    {section.slots.map((slot, idx) => {
                      if (slot.type === 'lift_stairs') {
                        return (
                          <div
                            key={`${section.id}-lift-${idx}`}
                            className="flex w-[64px] shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-[#CFC5B4] bg-[#EFE9DD] px-2 py-3 text-center text-[#6F6A61] select-none"
                            title="Lift / Staircase"
                          >
                            <ArrowUpDown className="mb-1 h-4 w-4 text-[#8C8375]" />
                            <span className="text-[10px] font-bold tracking-wider leading-tight">
                              {slot.label}
                            </span>
                          </div>
                        );
                      }

                      if (slot.type === 'nil') {
                        return (
                          <div
                            key={`${section.id}-nil-${idx}`}
                            className="flex w-[86px] shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-[#D6CEC0] bg-[#EAE4D8] px-2 py-3 text-center text-[#8B8479] select-none"
                            title="NIL — Not a bookable room"
                          >
                            <Ban className="mb-1 h-4 w-4 opacity-70" />
                            <span className="text-xs font-semibold tracking-wide">
                              NIL
                            </span>
                            <span className="text-[10px] opacity-80">Non-Room</span>
                          </div>
                        );
                      }

                      if (slot.type === 'gap') {
                        return (
                          <div
                            key={`${section.id}-gap-${idx}`}
                            className="flex w-[86px] shrink-0 flex-col items-center justify-center rounded-xl border border-dotted border-[#DDD5C7] bg-transparent px-2 py-3 text-center text-[#B0A89B] select-none"
                            title="No Room 422"
                          >
                            <span className="text-xs font-medium">—</span>
                          </div>
                        );
                      }

                      const room = rooms[slot.roomNumber];
                      // Skip if original room was deleted or moved to another floor
                      if (!room || room.floor !== activeFloor) return null;
                      return renderRoomTile(room);
                    })}
                  </div>
                </div>
              ))}

            {/* Additional / Custom Rooms on this floor */}
            {extraRoomsOnActiveFloor.length > 0 && (
              <div className="rounded-xl border border-[#DFD4BE] bg-[#F8F4EC] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7A7367]">
                    {activeFloor === 'custom'
                      ? 'Custom Floor Rooms'
                      : 'Added / Custom Rooms on this Floor'}
                  </span>
                </div>
                <div className="flex flex-wrap items-stretch gap-2.5">
                  {extraRoomsOnActiveFloor.map((room) => renderRoomTile(room))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
