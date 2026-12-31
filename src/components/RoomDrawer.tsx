import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  Crown,
  Edit3,
  Phone,
  Plus,
  Trash2,
  UserPlus,
  Users,
  X,
  ArrowRightLeft,
} from 'lucide-react';
import {
  DEFAULT_ROOM_CATEGORIES,
  FLOOR_OPTIONS,
  getFloorName,
} from '../data/floorPlan';
import { FamilySide, FloorId, Guest, RoomConfig } from '../types';
import {
  getEffectiveCapacity,
  getGuestHeadcount,
  getRoomOccupancy,
  getRoomStatus,
} from '../utils/roomHelpers';

interface RoomDrawerProps {
  room: RoomConfig | null;
  roomGuests: Guest[];
  unallocatedGuests: Guest[];
  allRoomNumbers: string[];
  customCategories: string[];
  onClose: () => void;
  onUpdateRoom: (roomNumber: string, updates: Partial<RoomConfig>) => void;
  onRenameRoom: (oldRoomNumber: string, newRoomNumber: string) => boolean;
  onRequestDeleteRoom: (room: RoomConfig, assignedCount: number) => void;
  onAddCustomCategory: (category: string) => void;
  onAddGuestToRoom: (
    roomNumber: string,
    guestData: {
      fullName: string;
      mobile: string;
      accompanyingCount: number;
      side: FamilySide;
      notes: string;
    }
  ) => void;
  onAssignExistingGuest: (guestId: string, roomNumber: string) => void;
  onUpdateGuest: (guestId: string, updates: Partial<Guest>) => void;
  onUnassignGuest: (guestId: string) => void;
  onRequestDeleteGuest: (guest: Guest) => void;
  onRequestClearRoom: (roomNumber: string) => void;
}

export function RoomDrawer({
  room,
  roomGuests,
  unallocatedGuests,
  allRoomNumbers,
  customCategories,
  onClose,
  onUpdateRoom,
  onRenameRoom,
  onRequestDeleteRoom,
  onAddCustomCategory,
  onAddGuestToRoom,
  onAssignExistingGuest,
  onUpdateGuest,
  onUnassignGuest,
  onRequestDeleteGuest,
  onRequestClearRoom,
}: RoomDrawerProps) {
  const [categoryInput, setCategoryInput] = useState('');
  const [isCustomCategory, setIsCustomCategory] = useState(false);

  // Room number rename state
  const [roomNumberInput, setRoomNumberInput] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);

  // New guest form state
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [accompanyingCount, setAccompanyingCount] = useState(0);
  const [side, setSide] = useState<FamilySide>('bride');
  const [notes, setNotes] = useState('');
  const [selectedExistingId, setSelectedExistingId] = useState('');

  // Inline edit guest state
  const [editingGuestId, setEditingGuestId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{
    fullName: string;
    mobile: string;
    accompanyingCount: number;
    side: FamilySide;
    notes: string;
    roomNumber: string;
  } | null>(null);

  useEffect(() => {
    setIsCustomCategory(false);
    setCategoryInput('');
    setRoomNumberInput(room?.roomNumber ?? '');
    setRenameError(null);
    setEditingGuestId(null);
    setEditForm(null);
    setFullName('');
    setMobile('');
    setAccompanyingCount(0);
    setNotes('');
    setSelectedExistingId('');
  }, [room?.roomNumber]);

  if (!room) return null;

  const occupancy = getRoomOccupancy(roomGuests, room.roomNumber);
  const extraCots = Math.max(0, room.extraCots || 0);
  const maxExtraCots = Math.max(0, room.maxExtraCots ?? 2);
  const effectiveCap = getEffectiveCapacity(room);
  const status = getRoomStatus(room, occupancy);
  const availableCap = Math.max(0, effectiveCap - occupancy);
  const isOverCapacity = !room.isBlocked && occupancy > effectiveCap;

  const allCategories = Array.from(
    new Set([...DEFAULT_ROOM_CATEGORIES, ...customCategories, room.category])
  );

  const statusMeta = {
    available: {
      label: 'Available',
      badge: 'bg-[#EDF6F1] text-[#1F513F] border-[#88B8A2]',
    },
    partial: {
      label: 'Partially Allocated',
      badge: 'bg-[#FDF6E7] text-[#8A661B] border-[#D9B664]',
    },
    occupied: {
      label: isOverCapacity ? 'Over Capacity' : 'Occupied',
      badge: isOverCapacity
        ? 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]'
        : 'bg-[#F9EBEE] text-[#7A2E3B] border-[#B86A78]',
    },
    blocked: {
      label: 'Unavailable / Blocked',
      badge: 'bg-[#ECEAE6] text-[#5F5B54] border-[#C5C0B8]',
    },
  }[status];

  const handleRenameSubmit = () => {
    const trimmed = roomNumberInput.trim();
    if (!trimmed) {
      setRenameError('Room number cannot be empty.');
      return;
    }
    if (trimmed === room.roomNumber) {
      setRenameError(null);
      return;
    }
    const ok = onRenameRoom(room.roomNumber, trimmed);
    if (!ok) {
      setRenameError(`Room "${trimmed}" already exists.`);
    } else {
      setRenameError(null);
    }
  };

  const handleAddGuest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    onAddGuestToRoom(room.roomNumber, {
      fullName: fullName.trim(),
      mobile: mobile.trim(),
      accompanyingCount: Math.max(0, Number(accompanyingCount) || 0),
      side,
      notes: notes.trim(),
    });
    setFullName('');
    setMobile('');
    setAccompanyingCount(0);
    setNotes('');
  };

  const startEditingGuest = (g: Guest) => {
    setEditingGuestId(g.id);
    setEditForm({
      fullName: g.fullName,
      mobile: g.mobile,
      accompanyingCount: g.accompanyingCount,
      side: g.side,
      notes: g.notes,
      roomNumber: g.roomNumber || room.roomNumber,
    });
  };

  const saveEditGuest = (guestId: string) => {
    if (!editForm || !editForm.fullName.trim()) return;
    onUpdateGuest(guestId, {
      fullName: editForm.fullName.trim(),
      mobile: editForm.mobile.trim(),
      accompanyingCount: Math.max(0, Number(editForm.accompanyingCount) || 0),
      side: editForm.side,
      notes: editForm.notes.trim(),
      roomNumber: editForm.roomNumber || null,
    });
    setEditingGuestId(null);
    setEditForm(null);
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#1F2421]/35 backdrop-blur-[1px]">
      <div
        className="flex h-full w-full max-w-xl flex-col bg-[#FFFDF9] shadow-2xl border-l border-[#E5DEC9]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#EAE2D3] bg-[#F8F4EC] px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-2xl font-bold text-[#1F2421]">
                Room {room.roomNumber}
              </h2>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badge}`}
              >
                {statusMeta.label}
              </span>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  room.isCustom
                    ? 'bg-[#C69C46]/20 text-[#7A5912]'
                    : 'bg-[#E5DEC9]/70 text-[#57524A]'
                }`}
              >
                {room.isCustom ? 'Custom Room' : 'Original Room'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#6F6A61]">
              {getFloorName(room.floor)} · {occupancy} of {effectiveCap} occupied
              {extraCots > 0
                ? ` (${room.maxCapacity} normal + ${extraCots} extra ${
                    extraCots === 1 ? 'cot' : 'cots'
                  })`
                : ''}
              {!room.isBlocked && availableCap > 0
                ? ` · ${availableCap} available`
                : ''}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-[#6F6A61] hover:bg-[#EAE2D3]/70 hover:text-[#1F2421] transition-colors"
            aria-label="Close panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Capacity Warning */}
          {isOverCapacity && (
            <div className="flex items-start gap-3 rounded-xl border border-[#F5B7B1] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
              <div>
                <p className="font-semibold">Room Capacity Exceeded</p>
                <p className="mt-0.5 text-xs text-[#B91C1C]">
                  This room currently has {occupancy} guests (including accompanying
                  people), which exceeds its effective capacity of {effectiveCap} (
                  {room.maxCapacity} normal + {extraCots} extra cots). Add an extra
                  cot or move a guest to another room.
                </p>
              </div>
            </div>
          )}

          {/* Room Configuration */}
          <section className="rounded-2xl border border-[#EAE2D3] bg-[#FAF7F2] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#6F6A61]">
                Room Details
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateRoom(room.roomNumber, { isBlocked: !room.isBlocked })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors ${
                    room.isBlocked
                      ? 'bg-[#1F513F] text-white border-[#1F513F]'
                      : 'bg-white text-[#5F5B54] border-[#D9D1C2] hover:bg-[#F2ECE1]'
                  }`}
                >
                  <Ban className="h-3.5 w-3.5" />
                  {room.isBlocked ? 'Unblock Room' : 'Mark Unavailable'}
                </button>
                <button
                  type="button"
                  onClick={() => onRequestDeleteRoom(room, roomGuests.length)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5B8C0] bg-white px-2.5 py-1 text-xs font-medium text-[#7A2E3B] hover:bg-[#F9EBEE] transition-colors"
                  title="Delete this room"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Room
                </button>
              </div>
            </div>

            {roomGuests.length > 0 && (
              <p className="text-[11px] text-[#7A7367]">
                Note: This room has {roomGuests.length} assigned guest{' '}
                {roomGuests.length === 1 ? 'entry' : 'entries'}. Move or unassign
                guests before deleting this room.
              </p>
            )}

            {/* Room Number & Floor */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57524A]">
                  Room Number
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={roomNumberInput}
                    onChange={(e) => {
                      setRoomNumberInput(e.target.value);
                      setRenameError(null);
                    }}
                    className="w-full rounded-xl border border-[#DDD4C3] bg-white px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
                  />
                  {roomNumberInput.trim() !== room.roomNumber && (
                    <button
                      type="button"
                      onClick={handleRenameSubmit}
                      className="rounded-xl bg-[#1F513F] px-3 py-2 text-xs font-semibold text-white hover:bg-[#173E30]"
                    >
                      Save
                    </button>
                  )}
                </div>
                {renameError && (
                  <p className="mt-1 text-[11px] font-medium text-[#B91C1C]">
                    {renameError}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#57524A]">
                  Floor
                </label>
                <select
                  value={room.floor}
                  onChange={(e) =>
                    onUpdateRoom(room.roomNumber, {
                      floor: e.target.value as FloorId,
                    })
                  }
                  className="w-full rounded-xl border border-[#DDD4C3] bg-white px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
                >
                  {FLOOR_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57524A]">
                  Room Category
                </label>
                {!isCustomCategory ? (
                  <div className="flex gap-1.5">
                    <select
                      value={room.category}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setIsCustomCategory(true);
                        } else {
                          onUpdateRoom(room.roomNumber, { category: e.target.value });
                        }
                      }}
                      className="w-full rounded-xl border border-[#DDD4C3] bg-white px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
                    >
                      {allCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                      <option value="__custom__">+ Custom Category...</option>
                    </select>
                  </div>
                ) : (
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={categoryInput}
                      onChange={(e) => setCategoryInput(e.target.value)}
                      placeholder="e.g. Maharaja Suite"
                      className="w-full rounded-xl border border-[#DDD4C3] bg-white px-3 py-2 text-sm focus:border-[#1F513F] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (categoryInput.trim()) {
                          const val = categoryInput.trim();
                          onAddCustomCategory(val);
                          onUpdateRoom(room.roomNumber, { category: val });
                        }
                        setIsCustomCategory(false);
                      }}
                      className="rounded-xl bg-[#1F513F] px-3 py-2 text-xs font-medium text-white"
                    >
                      Save
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#57524A]">
                  Maximum Capacity (People)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateRoom(room.roomNumber, {
                        maxCapacity: Math.max(1, room.maxCapacity - 1),
                      })
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DDD4C3] bg-white text-base font-semibold hover:bg-[#F2ECE1]"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={room.maxCapacity}
                    onChange={(e) =>
                      onUpdateRoom(room.roomNumber, {
                        maxCapacity: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full rounded-xl border border-[#DDD4C3] bg-white px-3 py-2 text-center text-sm font-semibold focus:border-[#1F513F] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateRoom(room.roomNumber, {
                        maxCapacity: room.maxCapacity + 1,
                      })
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DDD4C3] bg-white text-base font-semibold hover:bg-[#F2ECE1]"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Extra Cots & Effective Capacity */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E5DEC9] bg-white p-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#57524A]">
                  Extra Cots Used
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateRoom(room.roomNumber, {
                        extraCots: Math.max(0, extraCots - 1),
                      })
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DDD4C3] bg-[#FAF7F2] text-sm font-semibold hover:bg-[#F2ECE1]"
                  >
                    -
                  </button>
                  <span className="w-8 text-center text-sm font-bold text-[#1F2421]">
                    {extraCots}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateRoom(room.roomNumber, {
                        extraCots: Math.min(maxExtraCots, extraCots + 1),
                      })
                    }
                    disabled={extraCots >= maxExtraCots}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DDD4C3] bg-[#FAF7F2] text-sm font-semibold hover:bg-[#F2ECE1] disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#57524A]">
                  Max Extra Cots Allowed
                </label>
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={maxExtraCots}
                  onChange={(e) => {
                    const nextMax = Math.max(0, Number(e.target.value) || 0);
                    onUpdateRoom(room.roomNumber, {
                      maxExtraCots: nextMax,
                      extraCots: Math.min(extraCots, nextMax),
                    });
                  }}
                  className="h-8 w-full rounded-lg border border-[#DDD4C3] bg-[#FAF7F2] px-2.5 text-center text-sm font-semibold focus:border-[#1F513F] focus:outline-none"
                />
              </div>

              <div className="flex flex-col justify-center rounded-lg bg-[#FAF7F2] px-3 py-1.5">
                <span className="text-[11px] text-[#7A7367]">Effective Capacity</span>
                <span className="text-sm font-bold text-[#1F513F]">
                  {effectiveCap} ({room.maxCapacity} + {extraCots} cot
                  {extraCots === 1 ? '' : 's'})
                </span>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#57524A]">
                Room Notes
              </label>
              <input
                type="text"
                value={room.notes}
                onChange={(e) =>
                  onUpdateRoom(room.roomNumber, { notes: e.target.value })
                }
                placeholder="e.g. Near lift, extra mattress requested..."
                className="w-full rounded-xl border border-[#DDD4C3] bg-white px-3 py-2 text-sm text-[#1F2421] placeholder:text-[#A39C90] focus:border-[#1F513F] focus:outline-none"
              />
            </div>
          </section>

          {/* Current Occupants */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#1F2421]">
                <Users className="h-4 w-4 text-[#1F513F]" />
                Current Occupants ({occupancy} {occupancy === 1 ? 'person' : 'people'})
              </h3>
              {roomGuests.length > 0 && (
                <button
                  type="button"
                  onClick={() => onRequestClearRoom(room.roomNumber)}
                  className="text-xs font-medium text-[#7A2E3B] hover:underline"
                >
                  Clear Room
                </button>
              )}
            </div>

            {roomGuests.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DDD4C3] bg-[#FAF7F2] px-4 py-6 text-center text-sm text-[#7A7367]">
                No guests assigned to Room {room.roomNumber} yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {roomGuests.map((guest) => {
                  const isEditing = editingGuestId === guest.id;
                  const headcount = getGuestHeadcount(guest);

                  if (isEditing && editForm) {
                    return (
                      <div
                        key={guest.id}
                        className="rounded-2xl border border-[#1F513F]/40 bg-[#FAF7F2] p-3.5 space-y-3"
                      >
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <input
                            type="text"
                            value={editForm.fullName}
                            onChange={(e) =>
                              setEditForm({ ...editForm, fullName: e.target.value })
                            }
                            placeholder="Full Name"
                            className="rounded-xl border border-[#DDD4C3] bg-white px-3 py-1.5 text-sm"
                          />
                          <input
                            type="text"
                            value={editForm.mobile}
                            onChange={(e) =>
                              setEditForm({ ...editForm, mobile: e.target.value })
                            }
                            placeholder="Mobile (optional)"
                            className="rounded-xl border border-[#DDD4C3] bg-white px-3 py-1.5 text-sm"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                          <select
                            value={editForm.side}
                            onChange={(e) =>
                              setEditForm({
                                ...editForm,
                                side: e.target.value as FamilySide,
                              })
                            }
                            className="rounded-xl border border-[#DDD4C3] bg-white px-2.5 py-1.5 text-sm"
                          >
                            <option value="bride">Bride's Side</option>
                            <option value="groom">Groom's Side</option>
                          </select>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-[#6F6A61]">+Accomp:</span>
                            <input
                              type="number"
                              min={0}
                              max={15}
                              value={editForm.accompanyingCount}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  accompanyingCount: Math.max(
                                    0,
                                    Number(e.target.value) || 0
                                  ),
                                })
                              }
                              className="w-16 rounded-xl border border-[#DDD4C3] bg-white px-2 py-1.5 text-sm"
                            />
                          </div>
                          <select
                            value={editForm.roomNumber}
                            onChange={(e) =>
                              setEditForm({ ...editForm, roomNumber: e.target.value })
                            }
                            className="rounded-xl border border-[#DDD4C3] bg-white px-2.5 py-1.5 text-sm"
                          >
                            {allRoomNumbers.map((rn) => (
                              <option key={rn} value={rn}>
                                Room {rn}
                              </option>
                            ))}
                          </select>
                        </div>
                        <input
                          type="text"
                          value={editForm.notes}
                          onChange={(e) =>
                            setEditForm({ ...editForm, notes: e.target.value })
                          }
                          placeholder="Notes (optional)"
                          className="w-full rounded-xl border border-[#DDD4C3] bg-white px-3 py-1.5 text-sm"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingGuestId(null);
                              setEditForm(null);
                            }}
                            className="rounded-lg border border-[#DDD4C3] bg-white px-3 py-1 text-xs font-medium text-[#57524A]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEditGuest(guest.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#1F513F] px-3 py-1 text-xs font-medium text-white"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Save
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={guest.id}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-[#EAE2D3] bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#1F2421]">
                            {guest.fullName}
                          </span>
                          {guest.isRoomHead && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#C69C46]/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#7A5912]">
                              <Crown className="h-2.5 w-2.5" />
                              Room Head
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                              guest.side === 'bride'
                                ? 'bg-[#9D174D]/10 text-[#831843]'
                                : 'bg-[#1E40AF]/10 text-[#1E3A8A]'
                            }`}
                          >
                            {guest.side === 'bride' ? "Bride's Side" : "Groom's Side"}
                          </span>
                          <span className="rounded-full bg-[#F2ECE1] px-2 py-0.5 text-[11px] font-medium text-[#57524A]">
                            {headcount} {headcount === 1 ? 'person' : 'people'}
                            {guest.accompanyingCount > 0
                              ? ` (1 + ${guest.accompanyingCount})`
                              : ''}
                          </span>
                        </div>
                        {guest.mobile && (
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-[#6F6A61]">
                            <Phone className="h-3 w-3" />
                            {guest.mobile}
                          </div>
                        )}
                        {guest.notes && (
                          <p className="mt-1 text-xs text-[#6F6A61]">{guest.notes}</p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditingGuest(guest)}
                          title="Edit or move guest"
                          className="rounded-lg p-1.5 text-[#6F6A61] hover:bg-[#F2ECE1] hover:text-[#1F2421]"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onUnassignGuest(guest.id)}
                          title="Remove from room (keep in Guest Directory)"
                          className="rounded-lg p-1.5 text-[#8A661B] hover:bg-[#FDF6E7]"
                        >
                          <ArrowRightLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteGuest(guest)}
                          title="Delete guest"
                          className="rounded-lg p-1.5 text-[#7A2E3B] hover:bg-[#F9EBEE]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Assign Existing Unallocated Guest */}
          {unallocatedGuests.length > 0 && !room.isBlocked && (
            <section className="rounded-2xl border border-[#EAE2D3] bg-[#FAF7F2] p-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#6F6A61]">
                Assign Existing Unallocated Guest
              </h3>
              <div className="flex gap-2">
                <select
                  value={selectedExistingId}
                  onChange={(e) => setSelectedExistingId(e.target.value)}
                  className="flex-1 rounded-xl border border-[#DDD4C3] bg-white px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
                >
                  <option value="">Select an unallocated guest...</option>
                  {unallocatedGuests.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.fullName} ({g.side === 'bride' ? 'Bride' : 'Groom'},{' '}
                      {getGuestHeadcount(g)}p)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedExistingId}
                  onClick={() => {
                    if (selectedExistingId) {
                      onAssignExistingGuest(selectedExistingId, room.roomNumber);
                      setSelectedExistingId('');
                    }
                  }}
                  className="rounded-xl bg-[#1F513F] px-4 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-[#173E30] transition-colors"
                >
                  Assign
                </button>
              </div>
            </section>
          )}

          {/* Add New Guest Form */}
          <section className="rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-sm space-y-3.5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#1F2421]">
              <UserPlus className="h-4 w-4 text-[#C69C46]" />
              Add New Guest to Room {room.roomNumber}
            </h3>

            {room.isBlocked && (
              <p className="rounded-xl bg-[#F2ECE1] px-3 py-2 text-xs text-[#6F6A61]">
                Note: This room is currently marked as unavailable/blocked.
              </p>
            )}

            <form onSubmit={handleAddGuest} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#57524A]">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rajesh Sharma"
                    className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#57524A]">
                    Mobile Number (optional)
                  </label>
                  <input
                    type="tel"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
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
                      onClick={() => setSide('bride')}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                        side === 'bride'
                          ? 'border-[#831843] bg-[#9D174D] text-white shadow-sm'
                          : 'border-[#DDD4C3] bg-[#FAF7F2] text-[#57524A] hover:bg-[#F2ECE1]'
                      }`}
                    >
                      Bride's Side
                    </button>
                    <button
                      type="button"
                      onClick={() => setSide('groom')}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                        side === 'groom'
                          ? 'border-[#1E3A8A] bg-[#1E40AF] text-white shadow-sm'
                          : 'border-[#DDD4C3] bg-[#FAF7F2] text-[#57524A] hover:bg-[#F2ECE1]'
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
                    value={accompanyingCount}
                    onChange={(e) =>
                      setAccompanyingCount(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[#7A7367]">
                    Total headcount: {1 + (Number(accompanyingCount) || 0)}
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#57524A]">
                  Notes (optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Arrival time, relationship, special requests..."
                  className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1F513F] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#173E30] transition-colors"
              >
                <Plus className="h-4 w-4" />
                Save Guest to Room {room.roomNumber}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
