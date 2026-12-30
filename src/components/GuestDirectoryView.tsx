import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  BedDouble,
  Check,
  Edit3,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  FLOOR_OPTIONS,
  getFloorName,
  getSortedRoomNumbers,
} from '../data/floorPlan';
import { FamilySide, FloorId, Guest, RoomConfig } from '../types';
import {
  getGuestHeadcount,
  getRoomGuests,
  getRoomOccupancy,
  getRoomSideSummary,
} from '../utils/roomHelpers';

interface GuestDirectoryViewProps {
  mode: 'all' | 'bride' | 'groom';
  rooms: Record<string, RoomConfig>;
  guests: Guest[];
  onAddGuest: (guest: {
    fullName: string;
    mobile: string;
    accompanyingCount: number;
    side: FamilySide;
    notes: string;
    roomNumber: string | null;
  }) => void;
  onUpdateGuest: (guestId: string, updates: Partial<Guest>) => void;
  onUnassignGuest: (guestId: string) => void;
  onRequestDeleteGuest: (guest: Guest) => void;
  onOpenRoom: (roomNumber: string) => void;
}

export function GuestDirectoryView({
  mode,
  rooms,
  guests,
  onAddGuest,
  onUpdateGuest,
  onUnassignGuest,
  onRequestDeleteGuest,
  onOpenRoom,
}: GuestDirectoryViewProps) {
  const [search, setSearch] = useState('');
  const [sideFilter, setSideFilter] = useState<'all' | FamilySide>(
    mode === 'all' ? 'all' : mode
  );
  const [floorFilter, setFloorFilter] = useState<'all' | FloorId>('all');
  const [roomFilter, setRoomFilter] = useState<string>('all'); // 'all' | 'unallocated' | roomNumber
  const [showAddModal, setShowAddModal] = useState(false);

  // Add Guest Form
  const [newName, setNewName] = useState('');
  const [newMobile, setNewMobile] = useState('');
  const [newAccomp, setNewAccomp] = useState(0);
  const [newSide, setNewSide] = useState<FamilySide>(
    mode === 'groom' ? 'groom' : 'bride'
  );
  const [newRoom, setNewRoom] = useState<string>('');
  const [newNotes, setNewNotes] = useState('');

  // Edit Guest State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    fullName: string;
    mobile: string;
    accompanyingCount: number;
    side: FamilySide;
    notes: string;
    roomNumber: string;
  } | null>(null);

  const allRoomNumbers = useMemo(() => getSortedRoomNumbers(rooms), [rooms]);

  const effectiveSideFilter = mode === 'all' ? sideFilter : mode;

  // Side-level stats
  const scopedGuests = useMemo(() => {
    if (mode === 'all') return guests;
    return guests.filter((g) => g.side === mode);
  }, [guests, mode]);

  const totalHeadcount = useMemo(
    () => scopedGuests.reduce((sum, g) => sum + getGuestHeadcount(g), 0),
    [scopedGuests]
  );

  const occupiedRoomNumbers = useMemo(() => {
    const set = new Set<string>();
    for (const g of scopedGuests) {
      if (g.roomNumber) set.add(g.roomNumber);
    }
    return Array.from(set).sort();
  }, [scopedGuests]);

  const hasCustomFloorRooms = useMemo(
    () => Object.values(rooms).some((r) => r.floor === 'custom'),
    [rooms]
  );

  const visibleFloorOptions = useMemo(
    () =>
      FLOOR_OPTIONS.filter(
        (f) => f.id !== 'custom' || hasCustomFloorRooms
      ),
    [hasCustomFloorRooms]
  );

  const floorDistribution = useMemo(() => {
    return visibleFloorOptions.map((floor) => {
      const floorRooms = occupiedRoomNumbers.filter(
        (rn) => rooms[rn]?.floor === floor.id
      );
      const floorGuests = scopedGuests.filter(
        (g) => g.roomNumber && rooms[g.roomNumber]?.floor === floor.id
      );
      const headcount = floorGuests.reduce(
        (sum, g) => sum + getGuestHeadcount(g),
        0
      );
      return {
        floorId: floor.id,
        floorName: floor.name,
        roomCount: floorRooms.length,
        roomNumbers: floorRooms,
        headcount,
      };
    });
  }, [occupiedRoomNumbers, rooms, scopedGuests, visibleFloorOptions]);

  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      if (effectiveSideFilter !== 'all' && g.side !== effectiveSideFilter) {
        return false;
      }
      if (floorFilter !== 'all') {
        if (!g.roomNumber || rooms[g.roomNumber]?.floor !== floorFilter) {
          return false;
        }
      }
      if (roomFilter === 'unallocated') {
        if (g.roomNumber !== null) return false;
      } else if (roomFilter !== 'all') {
        if (g.roomNumber !== roomFilter) return false;
      }
      if (q) {
        const matchName = g.fullName.toLowerCase().includes(q);
        const matchMobile = g.mobile.toLowerCase().includes(q);
        const matchRoom = (g.roomNumber || '').toLowerCase().includes(q);
        const matchNotes = g.notes.toLowerCase().includes(q);
        if (!matchName && !matchMobile && !matchRoom && !matchNotes) return false;
      }
      return true;
    });
  }, [guests, effectiveSideFilter, floorFilter, roomFilter, search, rooms]);

  const duplicateMatch = useMemo(() => {
    const trimmed = newName.trim().toLowerCase();
    if (!trimmed) return null;
    return guests.find((g) => g.fullName.trim().toLowerCase() === trimmed) || null;
  }, [newName, guests]);

  const handleCreateGuest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddGuest({
      fullName: newName.trim(),
      mobile: newMobile.trim(),
      accompanyingCount: Math.max(0, Number(newAccomp) || 0),
      side: newSide,
      notes: newNotes.trim(),
      roomNumber: newRoom || null,
    });
    setNewName('');
    setNewMobile('');
    setNewAccomp(0);
    setNewNotes('');
    setNewRoom('');
    setShowAddModal(false);
  };

  const title =
    mode === 'bride'
      ? "Bride's Side Guests & Rooms"
      : mode === 'groom'
      ? "Groom's Side Guests & Rooms"
      : 'All Guests Directory';

  return (
    <div className="space-y-6">
      {/* Header & Quick Add */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1F2421]">
            {title}
          </h2>
          <p className="text-sm text-[#6F6A61]">
            {scopedGuests.length} guest{' '}
            {scopedGuests.length === 1 ? 'entry' : 'entries'} · {totalHeadcount}{' '}
            total people · {occupiedRoomNumbers.length} rooms occupied
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setNewSide(mode === 'groom' ? 'groom' : 'bride');
            setShowAddModal(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F513F] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#173E30] transition-colors"
        >
          <UserPlus className="h-4 w-4" />
          Quick Add Guest
        </button>
      </div>

      {/* Floor-wise distribution summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {floorDistribution.map((fd) => (
          <div
            key={fd.floorId}
            className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#7A7367]">
                {fd.floorName}
              </span>
              <span className="rounded-full bg-[#F2ECE1] px-2 py-0.5 text-xs font-semibold text-[#1F2421]">
                {fd.headcount}p
              </span>
            </div>
            <div className="mt-2 text-lg font-bold text-[#1F2421]">
              {fd.roomCount} {fd.roomCount === 1 ? 'Room' : 'Rooms'}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {fd.roomNumbers.length === 0 ? (
                <span className="text-xs text-[#9A958E]">No rooms assigned</span>
              ) : (
                fd.roomNumbers.map((rn) => {
                  const rGuests = getRoomGuests(guests, rn);
                  const sideInfo = getRoomSideSummary(rGuests);
                  return (
                    <button
                      key={rn}
                      type="button"
                      onClick={() => onOpenRoom(rn)}
                      className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold transition-colors ${
                        sideInfo.mixed
                          ? 'bg-[#6D28D9]/15 text-[#5B21B6] hover:bg-[#6D28D9]/25'
                          : 'bg-[#F2ECE1] text-[#4A463F] hover:bg-[#E5DEC9]'
                      }`}
                      title={
                        sideInfo.mixed
                          ? `Room ${rn} (Shared: Bride + Groom)`
                          : `Open Room ${rn}`
                      }
                    >
                      {rn}
                      {sideInfo.mixed ? '*' : ''}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-4 shadow-sm lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8375]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by guest name, mobile, room number, or notes..."
            className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] py-2 pl-9 pr-3 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {mode === 'all' && (
            <select
              value={sideFilter}
              onChange={(e) => setSideFilter(e.target.value as 'all' | FamilySide)}
              className="rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
            >
              <option value="all">All Sides</option>
              <option value="bride">Bride's Side</option>
              <option value="groom">Groom's Side</option>
            </select>
          )}

          <select
            value={floorFilter}
            onChange={(e) => setFloorFilter(e.target.value as 'all' | FloorId)}
            className="rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
          >
            <option value="all">All Floors</option>
            {visibleFloorOptions.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <select
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            className="rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
          >
            <option value="all">All Rooms</option>
            <option value="unallocated">Unallocated Only</option>
            {allRoomNumbers.map((rn) => (
              <option key={rn} value={rn}>
                Room {rn}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Guest List */}
      {filteredGuests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D8CFC0] bg-[#FFFDF9] px-6 py-12 text-center">
          <Users className="mx-auto h-10 w-10 text-[#B8AE9E]" />
          <h3 className="mt-3 text-base font-semibold text-[#1F2421]">
            No matching guests found
          </h3>
          <p className="mt-1 text-sm text-[#7A7367]">
            {guests.length === 0
              ? 'Click "Quick Add Guest" or select any room on the Floor Plan to start adding guests.'
              : 'Try adjusting your search or filter criteria.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#EAE2D3] bg-[#F8F4EC] text-xs font-semibold uppercase tracking-wider text-[#6F6A61]">
                  <th className="px-4 py-3">Guest Name</th>
                  <th className="px-4 py-3">Side</th>
                  <th className="px-4 py-3">Headcount</th>
                  <th className="px-4 py-3">Assigned Room</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DA]">
                {filteredGuests.map((guest) => {
                  const isEditing = editingId === guest.id && editDraft !== null;
                  const room = guest.roomNumber ? rooms[guest.roomNumber] : null;
                  const roomSide = guest.roomNumber
                    ? getRoomSideSummary(getRoomGuests(guests, guest.roomNumber))
                    : null;

                  if (isEditing && editDraft) {
                    return (
                      <tr key={guest.id} className="bg-[#FAF7F2]">
                        <td className="px-4 py-3 space-y-1.5">
                          <input
                            type="text"
                            value={editDraft.fullName}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, fullName: e.target.value })
                            }
                            className="w-full rounded-lg border border-[#DDD4C3] bg-white px-2.5 py-1 text-sm"
                          />
                          <input
                            type="text"
                            value={editDraft.mobile}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, mobile: e.target.value })
                            }
                            placeholder="Mobile"
                            className="w-full rounded-lg border border-[#DDD4C3] bg-white px-2.5 py-1 text-xs"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={editDraft.side}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                side: e.target.value as FamilySide,
                              })
                            }
                            className="rounded-lg border border-[#DDD4C3] bg-white px-2 py-1 text-xs"
                          >
                            <option value="bride">Bride's Side</option>
                            <option value="groom">Groom's Side</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <span className="text-xs text-[#6F6A61]">1 +</span>
                            <input
                              type="number"
                              min={0}
                              max={15}
                              value={editDraft.accompanyingCount}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  accompanyingCount: Math.max(
                                    0,
                                    Number(e.target.value) || 0
                                  ),
                                })
                              }
                              className="w-14 rounded-lg border border-[#DDD4C3] bg-white px-2 py-1 text-xs"
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={editDraft.roomNumber}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, roomNumber: e.target.value })
                            }
                            className="rounded-lg border border-[#DDD4C3] bg-white px-2 py-1 text-xs"
                          >
                            <option value="">Unallocated</option>
                            {allRoomNumbers.map((rn) => {
                              const r = rooms[rn];
                              const occ = getRoomOccupancy(guests, rn);
                              return (
                                <option key={rn} value={rn}>
                                  Room {rn} ({occ}/{r.maxCapacity})
                                </option>
                              );
                            })}
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            value={editDraft.notes}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, notes: e.target.value })
                            }
                            placeholder="Notes"
                            className="w-full rounded-lg border border-[#DDD4C3] bg-white px-2.5 py-1 text-xs"
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (!editDraft.fullName.trim()) return;
                                onUpdateGuest(guest.id, {
                                  fullName: editDraft.fullName.trim(),
                                  mobile: editDraft.mobile.trim(),
                                  accompanyingCount: editDraft.accompanyingCount,
                                  side: editDraft.side,
                                  notes: editDraft.notes.trim(),
                                  roomNumber: editDraft.roomNumber || null,
                                });
                                setEditingId(null);
                                setEditDraft(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#1F513F] px-2.5 py-1 text-xs font-medium text-white"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setEditDraft(null);
                              }}
                              className="rounded-lg border border-[#DDD4C3] bg-white px-2 py-1 text-xs text-[#57524A]"
                            >
                              Cancel
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr
                      key={guest.id}
                      className="hover:bg-[#FAF7F2]/80 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#1F2421]">
                          {guest.fullName}
                        </div>
                        {guest.mobile && (
                          <div className="mt-0.5 flex items-center gap-1 text-xs text-[#6F6A61]">
                            <Phone className="h-3 w-3" />
                            {guest.mobile}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            guest.side === 'bride'
                              ? 'bg-[#9D174D]/10 text-[#831843]'
                              : 'bg-[#1E40AF]/10 text-[#1E3A8A]'
                          }`}
                        >
                          {guest.side === 'bride' ? "Bride's Side" : "Groom's Side"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#4A463F]">
                        <span className="font-medium">
                          {getGuestHeadcount(guest)}
                        </span>
                        {guest.accompanyingCount > 0 && (
                          <span className="ml-1 text-xs text-[#7A7367]">
                            (1+{guest.accompanyingCount})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {guest.roomNumber && room ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenRoom(guest.roomNumber!)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD4C3] bg-[#F8F4EC] px-2.5 py-1 text-xs font-semibold text-[#1F2421] hover:border-[#1F513F]"
                            >
                              <BedDouble className="h-3.5 w-3.5 text-[#1F513F]" />
                              Room {guest.roomNumber}
                            </button>
                            <span className="text-xs text-[#7A7367]">
                              {getFloorName(room.floor)}
                            </span>
                            {roomSide?.mixed && (
                              <span
                                className="rounded bg-[#6D28D9]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#5B21B6]"
                                title="Both Bride's & Groom's side guests in this room"
                              >
                                Shared Room
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex rounded-full bg-[#FDF6E7] px-2.5 py-0.5 text-xs font-medium text-[#8A661B]">
                            Unallocated
                          </span>
                        )}
                      </td>
                      <td className="max-w-[220px] truncate px-4 py-3 text-xs text-[#6F6A61]">
                        {guest.notes || '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(guest.id);
                              setEditDraft({
                                fullName: guest.fullName,
                                mobile: guest.mobile,
                                accompanyingCount: guest.accompanyingCount,
                                side: guest.side,
                                notes: guest.notes,
                                roomNumber: guest.roomNumber || '',
                              });
                            }}
                            title="Edit or move guest"
                            className="rounded-lg p-1.5 text-[#6F6A61] hover:bg-[#F2ECE1] hover:text-[#1F2421]"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          {guest.roomNumber && (
                            <button
                              type="button"
                              onClick={() => onUnassignGuest(guest.id)}
                              title="Remove room allocation (keep guest)"
                              className="rounded-lg p-1.5 text-[#8A661B] hover:bg-[#FDF6E7]"
                            >
                              <ArrowRightLeft className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRequestDeleteGuest(guest)}
                            title="Delete guest"
                            className="rounded-lg p-1.5 text-[#7A2E3B] hover:bg-[#F9EBEE]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Quick Add Guest Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#EAE2D3] bg-[#F8F4EC] px-6 py-4">
              <h3 className="font-display text-xl font-bold text-[#1F2421]">
                Add Wedding Guest
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1.5 text-[#6F6A61] hover:bg-[#EAE2D3]/70"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateGuest} className="p-6 space-y-4">
              {duplicateMatch && (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#F5D08A] bg-[#FDF6E7] p-3 text-xs text-[#7A5912]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    A guest named <strong>{duplicateMatch.fullName}</strong> already
                    exists
                    {duplicateMatch.roomNumber
                      ? ` (Room ${duplicateMatch.roomNumber})`
                      : ' (Unallocated)'}
                    .
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#57524A]">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Subhashis Sen"
                    className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#57524A]">
                    Mobile Number (optional)
                  </label>
                  <input
                    type="tel"
                    value={newMobile}
                    onChange={(e) => setNewMobile(e.target.value)}
                    placeholder="e.g. 98300 12345"
                    className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#57524A]">
                    Family Side *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setNewSide('bride')}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                        newSide === 'bride'
                          ? 'border-[#831843] bg-[#9D174D] text-white'
                          : 'border-[#DDD4C3] bg-[#FAF7F2] text-[#57524A]'
                      }`}
                    >
                      Bride's Side
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewSide('groom')}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                        newSide === 'groom'
                          ? 'border-[#1E3A8A] bg-[#1E40AF] text-white'
                          : 'border-[#DDD4C3] bg-[#FAF7F2] text-[#57524A]'
                      }`}
                    >
                      Groom's Side
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#57524A]">
                    Accompanying People
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    value={newAccomp}
                    onChange={(e) =>
                      setNewAccomp(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#57524A]">
                  Assign Room (optional)
                </label>
                <select
                  value={newRoom}
                  onChange={(e) => setNewRoom(e.target.value)}
                  className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
                >
                  <option value="">Leave Unallocated for now</option>
                  {allRoomNumbers.map((rn) => {
                    const r = rooms[rn];
                    const occ = getRoomOccupancy(guests, rn);
                    if (r.isBlocked) return null;
                    return (
                      <option key={rn} value={rn}>
                        Room {rn} · {getFloorName(r.floor)} ({r.category}, {occ}/
                        {r.maxCapacity} occupied)
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#57524A]">
                  Notes (optional)
                </label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Arrival details, special requests..."
                  className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-[#DDD4C3] bg-white px-4 py-2 text-sm font-medium text-[#57524A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1F513F] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#173E30]"
                >
                  <Plus className="h-4 w-4" />
                  Save Guest
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
