import { useState } from 'react';
import { AlertCircle, BedDouble, Plus, X } from 'lucide-react';
import { DEFAULT_ROOM_CATEGORIES, FLOOR_OPTIONS } from '../data/floorPlan';
import { FloorId } from '../types';

interface AddRoomModalProps {
  open: boolean;
  defaultFloor: FloorId;
  existingRoomNumbers: string[];
  customCategories: string[];
  onClose: () => void;
  onAddRoom: (room: {
    roomNumber: string;
    floor: FloorId;
    category: string;
    maxCapacity: number;
    notes: string;
  }) => void;
  onAddCustomCategory: (category: string) => void;
}

export function AddRoomModal({
  open,
  defaultFloor,
  existingRoomNumbers,
  customCategories,
  onClose,
  onAddRoom,
  onAddCustomCategory,
}: AddRoomModalProps) {
  const [roomNumber, setRoomNumber] = useState('');
  const [floor, setFloor] = useState<FloorId>(defaultFloor);
  const [category, setCategory] = useState('Deluxe Room');
  const [isCustomCat, setIsCustomCat] = useState(false);
  const [customCatInput, setCustomCatInput] = useState('');
  const [maxCapacity, setMaxCapacity] = useState(2);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const allCategories = Array.from(
    new Set([...DEFAULT_ROOM_CATEGORIES, ...customCategories])
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = roomNumber.trim();
    if (!trimmed) {
      setError('Room number is required.');
      return;
    }
    const isDuplicate = existingRoomNumbers.some(
      (rn) => rn.toLowerCase() === trimmed.toLowerCase()
    );
    if (isDuplicate) {
      setError(`Room "${trimmed}" already exists. Please use a unique room number.`);
      return;
    }

    let finalCategory = category;
    if (isCustomCat && customCatInput.trim()) {
      finalCategory = customCatInput.trim();
      onAddCustomCategory(finalCategory);
    }

    onAddRoom({
      roomNumber: trimmed,
      floor,
      category: finalCategory || 'Deluxe Room',
      maxCapacity: Math.max(1, Number(maxCapacity) || 1),
      notes: notes.trim(),
    });

    setRoomNumber('');
    setNotes('');
    setMaxCapacity(2);
    setError(null);
    setIsCustomCat(false);
    setCustomCatInput('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EAE2D3] bg-[#F8F4EC] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1F513F]/10 text-[#1F513F]">
              <BedDouble className="h-4 w-4" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#1F2421]">
              Add New Room
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6F6A61] hover:bg-[#EAE2D3]/70"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-[#F5B7B1] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57524A]">
                Room Number *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={roomNumber}
                onChange={(e) => {
                  setRoomNumber(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. 130, G-01, Villa 1"
                className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#57524A]">
                Floor *
              </label>
              <select
                value={floor}
                onChange={(e) => setFloor(e.target.value as FloorId)}
                className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:bg-white focus:outline-none"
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
                Room Category (optional)
              </label>
              {!isCustomCat ? (
                <select
                  value={category}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setIsCustomCat(true);
                    } else {
                      setCategory(e.target.value);
                    }
                  }}
                  className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:bg-white focus:outline-none"
                >
                  {allCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value="__custom__">+ Custom Category...</option>
                </select>
              ) : (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={customCatInput}
                    onChange={(e) => setCustomCatInput(e.target.value)}
                    placeholder="Category name"
                    className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setIsCustomCat(false)}
                    className="rounded-xl border border-[#DDD4C3] px-2 text-xs text-[#6F6A61]"
                  >
                    Back
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#57524A]">
                Maximum Capacity *
              </label>
              <input
                type="number"
                required
                min={1}
                max={20}
                value={maxCapacity}
                onChange={(e) =>
                  setMaxCapacity(Math.max(1, Number(e.target.value) || 1))
                }
                className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
              />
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
              placeholder="e.g. Extra bed available, near banquet hall..."
              className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#DDD4C3] bg-white px-4 py-2 text-sm font-medium text-[#57524A] hover:bg-[#FAF7F2]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F513F] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#173E30]"
            >
              <Plus className="h-4 w-4" />
              Create Room
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
