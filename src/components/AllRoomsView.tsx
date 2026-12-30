import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BedDouble,
  Plus,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import {
  FLOOR_OPTIONS,
  getFloorName,
  getSortedRoomNumbers,
} from '../data/floorPlan';
import { FamilySide, FloorId, Guest, RoomConfig } from '../types';
import {
  getCategoryStyle,
  getRoomGuests,
  getRoomOccupancy,
  getRoomSideSummary,
  getRoomStatus,
} from '../utils/roomHelpers';

interface AllRoomsViewProps {
  rooms: Record<string, RoomConfig>;
  guests: Guest[];
  selectedRoomNumber: string | null;
  onSelectRoom: (roomNumber: string) => void;
  onOpenAddRoom: () => void;
}

type AvailabilityFilter = 'all' | 'available' | 'partial' | 'occupied' | 'blocked';
type SideFilter = 'all' | FamilySide;

export function AllRoomsView({
  rooms,
  guests,
  selectedRoomNumber,
  onSelectRoom,
  onOpenAddRoom,
}: AllRoomsViewProps) {
  const [search, setSearch] = useState('');
  const [floorFilter, setFloorFilter] = useState<'all' | FloorId>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>('all');
  const [sideFilter, setSideFilter] = useState<SideFilter>('all');

  const sortedRoomNumbers = useMemo(() => getSortedRoomNumbers(rooms), [rooms]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const rn of sortedRoomNumbers) {
      if (rooms[rn]?.category) set.add(rooms[rn].category);
    }
    return Array.from(set).sort();
  }, [rooms, sortedRoomNumbers]);

  const hasCustomFloor = useMemo(
    () => Object.values(rooms).some((r) => r.floor === 'custom'),
    [rooms]
  );

  const visibleFloors = useMemo(
    () => FLOOR_OPTIONS.filter((f) => f.id !== 'custom' || hasCustomFloor),
    [hasCustomFloor]
  );

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedRoomNumbers
      .map((rn) => rooms[rn])
      .filter((room): room is RoomConfig => {
        if (!room) return false;
        if (floorFilter !== 'all' && room.floor !== floorFilter) return false;
        if (categoryFilter !== 'all' && room.category !== categoryFilter) {
          return false;
        }

        const roomGuests = getRoomGuests(guests, room.roomNumber);
        const occupancy = getRoomOccupancy(guests, room.roomNumber);
        const status = getRoomStatus(room, occupancy);

        if (availabilityFilter !== 'all' && status !== availabilityFilter) {
          return false;
        }

        if (sideFilter !== 'all') {
          const hasSide = roomGuests.some((g) => g.side === sideFilter);
          if (!hasSide) return false;
        }

        if (q) {
          const matchNumber = room.roomNumber.toLowerCase().includes(q);
          const matchCategory = room.category.toLowerCase().includes(q);
          const matchGuest = roomGuests.some((g) =>
            g.fullName.toLowerCase().includes(q)
          );
          if (!matchNumber && !matchCategory && !matchGuest) return false;
        }

        return true;
      });
  }, [
    sortedRoomNumbers,
    rooms,
    guests,
    floorFilter,
    categoryFilter,
    availabilityFilter,
    sideFilter,
    search,
  ]);

  const hasActiveFilters =
    search.trim() !== '' ||
    floorFilter !== 'all' ||
    categoryFilter !== 'all' ||
    availabilityFilter !== 'all' ||
    sideFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setFloorFilter('all');
    setCategoryFilter('all');
    setAvailabilityFilter('all');
    setSideFilter('all');
  };

  return (
    <div className="space-y-5">
      {/* Header & Add Room */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1F2421]">
            All Hotel Rooms
          </h2>
          <p className="text-sm text-[#6F6A61]">
            Showing <span className="font-semibold text-[#1F2421]">{filteredRooms.length}</span>{' '}
            of {sortedRoomNumbers.length} rooms across all floors · Colours represent room categories
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddRoom}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C69C46] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#B28935] transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Room
        </button>
      </div>

      {/* Category Colour Legend */}
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#4F4A42]">
        {Array.from(
          new Set([
            'Standard Room',
            'Deluxe Room',
            'Premium Room',
            'Suite',
            ...categories,
          ])
        ).map((category) => {
          const style = getCategoryStyle(category);
          return (
            <button
              key={category}
              type="button"
              onClick={() =>
                setCategoryFilter((prev) => (prev === category ? 'all' : category))
              }
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 border transition-all ${
                categoryFilter === category
                  ? 'border-[#1F513F] bg-[#1F513F] text-white'
                  : 'border-[#E5DEC9] bg-white hover:bg-[#FAF7F2]'
              }`}
              title={`Filter by ${category}`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  categoryFilter === category ? 'bg-white' : style.dot
                }`}
              />
              {category}
            </button>
          );
        })}
      </div>

      {/* Filters & Search Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8375]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by room number, category, or guest name..."
              className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] py-2 pl-9 pr-3 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={floorFilter}
              onChange={(e) => setFloorFilter(e.target.value as 'all' | FloorId)}
              className="rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
            >
              <option value="all">All Floors</option>
              {visibleFloors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={availabilityFilter}
              onChange={(e) =>
                setAvailabilityFilter(e.target.value as AvailabilityFilter)
              }
              className="rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
            >
              <option value="all">All Availability</option>
              <option value="available">Available</option>
              <option value="partial">Partially Occupied</option>
              <option value="occupied">Full</option>
              <option value="blocked">Unavailable / Blocked</option>
            </select>

            <select
              value={sideFilter}
              onChange={(e) => setSideFilter(e.target.value as SideFilter)}
              className="rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
            >
              <option value="all">All Sides</option>
              <option value="bride">Bride's Side</option>
              <option value="groom">Groom's Side</option>
            </select>

            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD4C3] bg-white px-3 py-2 text-xs font-semibold text-[#4A463F] hover:bg-[#F2ECE1] disabled:opacity-45 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              All Rooms
            </button>
          </div>
        </div>
      </div>

      {/* Rooms Grid */}
      {filteredRooms.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D8CFC0] bg-[#FFFDF9] px-6 py-12 text-center">
          <BedDouble className="mx-auto h-10 w-10 text-[#B8AE9E]" />
          <h3 className="mt-3 text-base font-semibold text-[#1F2421]">
            No rooms match these filters
          </h3>
          <p className="mt-1 text-sm text-[#7A7367]">
            Try clearing your filters or click "All Rooms" to view every room.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#1F513F] px-4 py-2 text-xs font-semibold text-white"
            >
              Reset to All Rooms
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filteredRooms.map((room) => {
            const roomGuests = getRoomGuests(guests, room.roomNumber);
            const occupancy = getRoomOccupancy(guests, room.roomNumber);
            const availableCap = Math.max(0, room.maxCapacity - occupancy);
            const status = getRoomStatus(room, occupancy);
            const sideSummary = getRoomSideSummary(roomGuests);
            const isOverCapacity = !room.isBlocked && occupancy > room.maxCapacity;
            const isSelected = selectedRoomNumber === room.roomNumber;
            const catStyle = getCategoryStyle(room.category);

            const statusLabel = room.isBlocked
              ? 'Blocked'
              : isOverCapacity
              ? 'Over Capacity'
              : status === 'occupied'
              ? 'Full'
              : status === 'partial'
              ? 'Partially Occupied'
              : 'Available';

            const statusBadgeClass = room.isBlocked
              ? 'bg-[#6B6760]/15 text-[#57534E]'
              : isOverCapacity
              ? 'bg-[#DC2626] text-white'
              : status === 'occupied'
              ? 'bg-[#1F2421]/85 text-white'
              : status === 'partial'
              ? 'bg-[#1F2421]/15 text-[#1F2421]'
              : 'bg-white/80 text-[#1F513F]';

            return (
              <button
                key={room.roomNumber}
                type="button"
                onClick={() => onSelectRoom(room.roomNumber)}
                className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-150 ${
                  catStyle.card
                } ${room.isBlocked ? 'opacity-70 border-dashed' : ''} ${
                  isSelected
                    ? 'ring-2 ring-[#1F513F] ring-offset-2 ring-offset-[#FAF7F2] shadow-md'
                    : 'shadow-sm hover:shadow'
                }`}
              >
                <div>
                  {/* Top Row: Room Number & Status Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-lg font-bold tracking-tight">
                          Room {room.roomNumber}
                        </span>
                        {room.isCustom && (
                          <span className="rounded bg-[#1F2421]/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider">
                            Custom
                          </span>
                        )}
                      </div>
                      <p className="text-xs opacity-80">{getFloorName(room.floor)}</p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${statusBadgeClass}`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  {/* Category Pill */}
                  <div className="mt-3 flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${catStyle.dot}`} />
                    <span className="text-xs font-semibold">{room.category}</span>
                  </div>
                </div>

                {/* Bottom Metrics: Capacity, Occupancy, Side */}
                <div className="mt-4 space-y-2 border-t border-black/10 pt-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 font-medium">
                      {isOverCapacity ? (
                        <AlertCircle className="h-3.5 w-3.5 text-[#DC2626]" />
                      ) : (
                        <Users className="h-3.5 w-3.5 opacity-80" />
                      )}
                      {occupancy} / {room.maxCapacity} occupied
                    </span>
                    <span className="font-semibold opacity-90">
                      {room.isBlocked ? 'Unavailable' : `${availableCap} left`}
                    </span>
                  </div>

                  {roomGuests.length > 0 && (
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          sideSummary.mixed
                            ? 'bg-[#6D28D9]/15 text-[#5B21B6]'
                            : sideSummary.hasBride
                            ? 'bg-[#9D174D]/15 text-[#831843]'
                            : 'bg-[#1E40AF]/15 text-[#1E3A8A]'
                        }`}
                      >
                        {sideSummary.label}
                      </span>
                      <span className="truncate text-[11px] opacity-85">
                        {roomGuests[0].fullName}
                        {roomGuests.length > 1
                          ? ` +${roomGuests.length - 1}`
                          : ''}
                      </span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
