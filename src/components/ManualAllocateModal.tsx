import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BedDouble,
  Check,
  Crown,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  FLOOR_OPTIONS,
  getFloorName,
  getSortedRoomNumbers,
} from '../data/floorPlan';
import { FloorId, Guest, RoomConfig, RoughEntry } from '../types';
import {
  getCategoryStyle,
  getEffectiveCapacity,
  getRoomGuests,
  getRoomOccupancy,
} from '../utils/roomHelpers';

export interface ManualRoomSplit {
  roomNumber: string;
  assignedCount: number;
  extraCotsUsed: number;
}

interface ManualAllocateModalProps {
  open: boolean;
  entry: RoughEntry | null;
  rooms: Record<string, RoomConfig>;
  guests: Guest[];
  onClose: () => void;
  onConfirm: (entry: RoughEntry, splits: ManualRoomSplit[]) => void;
}

export function ManualAllocateModal({
  open,
  entry,
  rooms,
  guests,
  onClose,
  onConfirm,
}: ManualAllocateModalProps) {
  const [floorFilter, setFloorFilter] = useState<'all' | FloorId>('all');
  const [onlyPreferred, setOnlyPreferred] = useState(false);
  const [selectedSplits, setSelectedSplits] = useState<
    Record<string, ManualRoomSplit>
  >({});

  useEffect(() => {
    if (open && entry) {
      setFloorFilter(
        entry.preferredFloor !== 'any' ? entry.preferredFloor : 'all'
      );
      setOnlyPreferred(false);
      setSelectedSplits({});
    }
  }, [open, entry]);

  const sortedRoomNumbers = useMemo(() => getSortedRoomNumbers(rooms), [rooms]);

  const hasCustomFloor = useMemo(
    () => Object.values(rooms).some((r) => r.floor === 'custom'),
    [rooms]
  );

  const visibleFloors = useMemo(
    () => FLOOR_OPTIONS.filter((f) => f.id !== 'custom' || hasCustomFloor),
    [hasCustomFloor]
  );

  const filteredRooms = useMemo(() => {
    if (!entry) return [];
    return sortedRoomNumbers
      .map((rn) => rooms[rn])
      .filter((r): r is RoomConfig => {
        if (!r || r.isBlocked) return false;
        if (floorFilter !== 'all' && r.floor !== floorFilter) return false;
        if (
          onlyPreferred &&
          r.category.toLowerCase() !== entry.preferredCategory.toLowerCase()
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Put matching preferred category first
        const aMatch =
          a.category.toLowerCase() === entry.preferredCategory.toLowerCase()
            ? 0
            : 1;
        const bMatch =
          b.category.toLowerCase() === entry.preferredCategory.toLowerCase()
            ? 0
            : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
        return 0;
      });
  }, [sortedRoomNumbers, rooms, floorFilter, onlyPreferred, entry]);

  const duplicateNames = useMemo(() => {
    if (!entry) return [];
    const entryNames = [entry.roomHeadName, ...entry.otherGuestNames]
      .map((n) => n.trim())
      .filter(Boolean);
    const existingSet = new Set(
      guests.map((g) => g.fullName.trim().toLowerCase())
    );
    return entryNames.filter((n) => existingSet.has(n.toLowerCase()));
  }, [entry, guests]);

  if (!open || !entry) return null;

  const alreadyAssigned = entry.allocations.reduce(
    (s, a) => s + a.assignedCount,
    0
  );
  const remainingNeeded = Math.max(1, entry.estimatedHeadcount - alreadyAssigned);

  const splitsList = Object.values(selectedSplits);
  const totalSelectedPeople = splitsList.reduce(
    (sum, s) => sum + s.assignedCount,
    0
  );

  const toggleRoom = (room: RoomConfig) => {
    setSelectedSplits((prev) => {
      if (prev[room.roomNumber]) {
        const next = { ...prev };
        delete next[room.roomNumber];
        return next;
      }
      const currentOcc = getRoomOccupancy(guests, room.roomNumber);
      const normalAvail = Math.max(0, room.maxCapacity - currentOcc);
      const currentlyPicked = Object.values(prev).reduce(
        (s, x) => s + x.assignedCount,
        0
      );
      const stillNeeded = Math.max(1, remainingNeeded - currentlyPicked);
      const defaultAssign = Math.min(
        stillNeeded,
        Math.max(1, normalAvail || remainingNeeded)
      );
      const extraNeeded = Math.max(0, defaultAssign - normalAvail);
      const maxExtra = Math.max(0, room.maxExtraCots ?? 2);
      return {
        ...prev,
        [room.roomNumber]: {
          roomNumber: room.roomNumber,
          assignedCount: defaultAssign,
          extraCotsUsed: Math.min(extraNeeded, maxExtra),
        },
      };
    });
  };

  const updateSplit = (
    roomNumber: string,
    updates: Partial<ManualRoomSplit>
  ) => {
    setSelectedSplits((prev) => ({
      ...prev,
      [roomNumber]: {
        ...prev[roomNumber],
        ...updates,
      },
    }));
  };

  const hasCapacityWarnings = splitsList.some((s) => {
    const room = rooms[s.roomNumber];
    if (!room) return false;
    const occ = getRoomOccupancy(guests, s.roomNumber);
    const effective = room.maxCapacity + (room.extraCots || 0) + s.extraCotsUsed;
    return occ + s.assignedCount > effective;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 backdrop-blur-[2px] p-4">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EAE2D3] bg-[#F8F4EC] px-6 py-4">
          <div>
            <h3 className="font-display text-xl font-bold text-[#1F2421]">
              Allocate Rooms — {entry.referenceName}
            </h3>
            <p className="text-xs text-[#6F6A61]">
              Need placement for <strong>{remainingNeeded}</strong>{' '}
              {remainingNeeded === 1 ? 'person' : 'people'} · Preferred:{' '}
              <strong>{entry.preferredCategory}</strong> ·{' '}
              {entry.side === 'bride' ? "Bride's Side" : "Groom's Side"}
              {entry.extraCotsRequired > 0
                ? ` · +${entry.extraCotsRequired} extra cot(s) requested`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6F6A61] hover:bg-[#EAE2D3]/70"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Entry Summary & Duplicate Notice */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAE2D3] bg-[#FAF7F2] px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 font-semibold text-[#1F2421]">
                <Crown className="h-3.5 w-3.5 text-[#C69C46]" />
                {entry.roomHeadName || 'Room Head TBD'}
              </span>
              {entry.otherGuestNames.length > 0 && (
                <span className="text-[#6F6A61]">
                  + {entry.otherGuestNames.join(', ')}
                </span>
              )}
            </div>
            <span className="font-semibold text-[#1F513F]">
              Selected: {totalSelectedPeople} / {remainingNeeded} people (
              {splitsList.length} {splitsList.length === 1 ? 'room' : 'rooms'})
            </span>
          </div>

          {duplicateNames.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#F5D08A] bg-[#FDF6E7] p-3 text-xs text-[#7A5912]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Possible duplicate guest(s) already in Guest Directory:{' '}
                <strong>{duplicateNames.join(', ')}</strong>. Confirming will
                skip creating duplicate guest entries for exact matches or you can
                review them in the Guest Directory.
              </span>
            </div>
          )}

          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={floorFilter}
                onChange={(e) =>
                  setFloorFilter(e.target.value as 'all' | FloorId)
                }
                className="rounded-xl border border-[#DDD4C3] bg-white px-3 py-1.5 text-xs font-medium text-[#1F2421]"
              >
                <option value="all">All Floors</option>
                {visibleFloors.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>

              <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD4C3] bg-white px-3 py-1.5 text-xs font-medium text-[#57524A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyPreferred}
                  onChange={(e) => setOnlyPreferred(e.target.checked)}
                  className="rounded border-[#CFC5B4] text-[#1F513F]"
                />
                Only {entry.preferredCategory}
              </label>
            </div>

            <span className="text-xs text-[#7A7367]">
              Click one or more rooms to assign (supports splitting across rooms)
            </span>
          </div>

          {/* Room Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRooms.map((room) => {
              const occ = getRoomOccupancy(guests, room.roomNumber);
              const existingGuests = getRoomGuests(guests, room.roomNumber);
              const effCap = getEffectiveCapacity(room);
              const avail = Math.max(0, effCap - occ);
              const isPreferred =
                room.category.toLowerCase() ===
                entry.preferredCategory.toLowerCase();
              const split = selectedSplits[room.roomNumber];
              const isSelected = Boolean(split);
              const catStyle = getCategoryStyle(room.category);
              const maxExtra = Math.max(0, room.maxExtraCots ?? 2);

              const exceedsNormal =
                isSelected && occ + split.assignedCount > room.maxCapacity;
              const exceedsEffective =
                isSelected &&
                occ + split.assignedCount >
                  room.maxCapacity + (room.extraCots || 0) + split.extraCotsUsed;

              return (
                <div
                  key={room.roomNumber}
                  className={`rounded-2xl border p-3.5 transition-all ${
                    catStyle.card
                  } ${
                    isSelected
                      ? 'ring-2 ring-[#1F513F] shadow-md'
                      : 'hover:shadow-sm'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleRoom(room)}
                    className="w-full text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-base font-bold">
                            Room {room.roomNumber}
                          </span>
                          {isPreferred && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#1F513F] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                              <Sparkles className="h-2.5 w-2.5" />
                              Match
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] opacity-80">
                          {getFloorName(room.floor)} · {room.category}
                        </p>
                      </div>

                      <div
                        className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                          isSelected
                            ? 'border-[#1F513F] bg-[#1F513F] text-white'
                            : 'border-black/20 bg-white/70'
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Users className="h-3.5 w-3.5" />
                        {occ}/{room.maxCapacity} normal
                        {(room.extraCots || 0) > 0
                          ? ` (+${room.extraCots} cot)`
                          : ''}
                      </span>
                      <span className="font-semibold">{avail} open</span>
                    </div>

                    {existingGuests.length > 0 && (
                      <p className="mt-1 truncate text-[11px] opacity-80">
                        Occupied by:{' '}
                        {existingGuests.map((g) => g.fullName).join(', ')}
                      </p>
                    )}
                  </button>

                  {/* Split & Extra Cot Controls when selected */}
                  {isSelected && (
                    <div className="mt-3 space-y-2 border-t border-black/10 pt-2.5 text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold opacity-80">
                            People Here
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={split.assignedCount}
                            onChange={(e) =>
                              updateSplit(room.roomNumber, {
                                assignedCount: Math.max(
                                  1,
                                  Number(e.target.value) || 1
                                ),
                              })
                            }
                            className="mt-0.5 w-full rounded-lg border border-black/15 bg-white px-2 py-1 text-xs font-bold text-[#1F2421]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold opacity-80">
                            Extra Cots (Max {maxExtra})
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={maxExtra}
                            value={split.extraCotsUsed}
                            onChange={(e) =>
                              updateSplit(room.roomNumber, {
                                extraCotsUsed: Math.min(
                                  maxExtra,
                                  Math.max(0, Number(e.target.value) || 0)
                                ),
                              })
                            }
                            className="mt-0.5 w-full rounded-lg border border-black/15 bg-white px-2 py-1 text-xs font-bold text-[#1F2421]"
                          />
                        </div>
                      </div>

                      {exceedsNormal && (
                        <p
                          className={`rounded-lg px-2 py-1 text-[10px] font-semibold ${
                            exceedsEffective
                              ? 'bg-[#FEE2E2] text-[#991B1B]'
                              : 'bg-[#FDF6E7] text-[#8A661B]'
                          }`}
                        >
                          {exceedsEffective
                            ? `Warning: Exceeds room + extra cot limit (${
                                room.maxCapacity +
                                (room.extraCots || 0) +
                                split.extraCotsUsed
                              }).`
                            : `Uses extra cot(s) beyond normal capacity (${room.maxCapacity}).`}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAE2D3] bg-[#F8F4EC] px-6 py-4">
          <div className="text-xs text-[#57524A]">
            {hasCapacityWarnings && (
              <span className="inline-flex items-center gap-1 font-semibold text-[#991B1B]">
                <AlertTriangle className="h-3.5 w-3.5" />
                One or more rooms exceed effective capacity — review before confirming.
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#DDD4C3] bg-white px-4 py-2 text-sm font-medium text-[#4A463F]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={splitsList.length === 0}
              onClick={() => {
                onConfirm(entry, splitsList);
                onClose();
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1F513F] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#173E30] disabled:opacity-45"
            >
              <BedDouble className="h-4 w-4" />
              Confirm Allocation
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
