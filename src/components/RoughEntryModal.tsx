import { useEffect, useState } from 'react';
import { Crown, Plus, UserPlus, X } from 'lucide-react';
import { DEFAULT_ROOM_CATEGORIES, FLOOR_OPTIONS } from '../data/floorPlan';
import { FamilySide, FloorId, RoughEntry, RoughPriority } from '../types';

interface RoughEntryModalProps {
  open: boolean;
  editingEntry: RoughEntry | null;
  customCategories: string[];
  onClose: () => void;
  onSave: (data: {
    referenceName: string;
    preferredCategory: string;
    side: FamilySide;
    roomHeadName: string;
    otherGuestNames: string[];
    estimatedHeadcount: number;
    useManualHeadcount: boolean;
    extraCotsRequired: number;
    preferredFloor: FloorId | 'any';
    notes: string;
    priority: RoughPriority;
  }) => void;
}

export function RoughEntryModal({
  open,
  editingEntry,
  customCategories,
  onClose,
  onSave,
}: RoughEntryModalProps) {
  const [referenceName, setReferenceName] = useState('');
  const [preferredCategory, setPreferredCategory] = useState('Deluxe Room');
  const [side, setSide] = useState<FamilySide>('bride');
  const [roomHeadName, setRoomHeadName] = useState('');
  const [otherGuestNames, setOtherGuestNames] = useState<string[]>([]);
  const [newGuestInput, setNewGuestInput] = useState('');
  const [useManualHeadcount, setUseManualHeadcount] = useState(false);
  const [manualHeadcount, setManualHeadcount] = useState(2);
  const [extraCotsRequired, setExtraCotsRequired] = useState(0);
  const [preferredFloor, setPreferredFloor] = useState<FloorId | 'any'>('any');
  const [priority, setPriority] = useState<RoughPriority>('medium');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (editingEntry) {
      setReferenceName(editingEntry.referenceName);
      setPreferredCategory(editingEntry.preferredCategory);
      setSide(editingEntry.side);
      setRoomHeadName(editingEntry.roomHeadName);
      setOtherGuestNames(editingEntry.otherGuestNames);
      setUseManualHeadcount(editingEntry.useManualHeadcount);
      setManualHeadcount(editingEntry.estimatedHeadcount);
      setExtraCotsRequired(editingEntry.extraCotsRequired);
      setPreferredFloor(editingEntry.preferredFloor);
      setPriority(editingEntry.priority);
      setNotes(editingEntry.notes);
    } else {
      setReferenceName('');
      setPreferredCategory('Deluxe Room');
      setSide('bride');
      setRoomHeadName('');
      setOtherGuestNames([]);
      setNewGuestInput('');
      setUseManualHeadcount(false);
      setManualHeadcount(2);
      setExtraCotsRequired(0);
      setPreferredFloor('any');
      setPriority('medium');
      setNotes('');
    }
  }, [editingEntry, open]);

  if (!open) return null;

  const allCategories = Array.from(
    new Set([...DEFAULT_ROOM_CATEGORIES, ...customCategories])
  );

  const autoHeadcount =
    (roomHeadName.trim() ? 1 : 0) + otherGuestNames.length;
  const effectiveEstimated = useManualHeadcount
    ? Math.max(1, manualHeadcount)
    : Math.max(1, autoHeadcount);

  const handleAddOtherName = () => {
    const trimmed = newGuestInput.trim();
    if (!trimmed) return;
    setOtherGuestNames((prev) => [...prev, trimmed]);
    setNewGuestInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!referenceName.trim() && !roomHeadName.trim()) return;
    onSave({
      referenceName: referenceName.trim() || `${roomHeadName.trim()}'s Group`,
      preferredCategory,
      side,
      roomHeadName: roomHeadName.trim(),
      otherGuestNames,
      estimatedHeadcount: effectiveEstimated,
      useManualHeadcount,
      extraCotsRequired: Math.max(0, Number(extraCotsRequired) || 0),
      preferredFloor,
      notes: notes.trim(),
      priority,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 backdrop-blur-[2px] p-4">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EAE2D3] bg-[#F8F4EC] px-6 py-4">
          <div>
            <h3 className="font-display text-xl font-bold text-[#1F2421]">
              {editingEntry ? 'Edit Planning Entry' : 'New Rough Planning Entry'}
            </h3>
            <p className="text-xs text-[#6F6A61]">
              Plan approximate family & guest groups before assigning real hotel rooms
            </p>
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

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Reference & Side */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57524A]">
                Planning Room Name / Reference *
              </label>
              <input
                type="text"
                required
                value={referenceName}
                onChange={(e) => setReferenceName(e.target.value)}
                placeholder="e.g. Sharma Family, College Friends"
                className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
              />
            </div>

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
                      ? 'border-[#831843] bg-[#9D174D] text-white'
                      : 'border-[#DDD4C3] bg-[#FAF7F2] text-[#57524A]'
                  }`}
                >
                  Bride's Side
                </button>
                <button
                  type="button"
                  onClick={() => setSide('groom')}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                    side === 'groom'
                      ? 'border-[#1E3A8A] bg-[#1E40AF] text-white'
                      : 'border-[#DDD4C3] bg-[#FAF7F2] text-[#57524A]'
                  }`}
                >
                  Groom's Side
                </button>
              </div>
            </div>
          </div>

          {/* Room Head & Other Names */}
          <div className="rounded-2xl border border-[#EAE2D3] bg-[#FAF7F2] p-4 space-y-3">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#57524A]">
                <Crown className="h-3.5 w-3.5 text-[#C69C46]" />
                Room Head / Primary Guest Name
              </label>
              <input
                type="text"
                value={roomHeadName}
                onChange={(e) => setRoomHeadName(e.target.value)}
                placeholder="Primary person responsible for this room"
                className="w-full rounded-xl border border-[#DDD4C3] bg-white px-3 py-2 text-sm focus:border-[#1F513F] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#57524A]">
                Other Expected Guests (First Names)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newGuestInput}
                  onChange={(e) => setNewGuestInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddOtherName();
                    }
                  }}
                  placeholder="Type a name and press Add..."
                  className="flex-1 rounded-xl border border-[#DDD4C3] bg-white px-3 py-2 text-sm focus:border-[#1F513F] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddOtherName}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#1F513F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#173E30]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>

              {otherGuestNames.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {otherGuestNames.map((name, idx) => (
                    <span
                      key={`${name}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD4C3] bg-white px-3 py-1 text-xs font-medium text-[#1F2421]"
                    >
                      {name}
                      <button
                        type="button"
                        onClick={() =>
                          setOtherGuestNames((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="rounded-full p-0.5 text-[#7A7367] hover:bg-[#F9EBEE] hover:text-[#7A2E3B]"
                        aria-label={`Remove ${name}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Estimated Headcount */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5DEC9] pt-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#57524A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={useManualHeadcount}
                  onChange={(e) => setUseManualHeadcount(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CFC5B4] text-[#1F513F]"
                />
                Enter estimated headcount manually (list incomplete)
              </label>

              <div className="flex items-center gap-2">
                <span className="text-xs text-[#6F6A61]">Estimated People:</span>
                {useManualHeadcount ? (
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={manualHeadcount}
                    onChange={(e) =>
                      setManualHeadcount(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-20 rounded-xl border border-[#DDD4C3] bg-white px-2.5 py-1 text-center text-sm font-bold text-[#1F2421]"
                  />
                ) : (
                  <span className="rounded-xl bg-[#1F513F]/10 px-3 py-1 text-sm font-bold text-[#1F513F]">
                    {effectiveEstimated}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Room Preferences, Extra Cots, Floor, Priority */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57524A]">
                Preferred Room Type
              </label>
              <select
                value={preferredCategory}
                onChange={(e) => setPreferredCategory(e.target.value)}
                className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
              >
                {allCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#57524A]">
                Extra Cots Required
              </label>
              <input
                type="number"
                min={0}
                max={6}
                value={extraCotsRequired}
                onChange={(e) =>
                  setExtraCotsRequired(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#57524A]">
                Preferred Floor
              </label>
              <select
                value={preferredFloor}
                onChange={(e) =>
                  setPreferredFloor(e.target.value as FloorId | 'any')
                }
                className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
              >
                <option value="any">Any Floor</option>
                {FLOOR_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#57524A]">
                Allocation Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as RoughPriority)}
                className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
              >
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#57524A]">
              Special Preferences / Notes (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Elderly parents need room near lift, arriving night before..."
              className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[#EAE2D3] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#DDD4C3] bg-white px-4 py-2 text-sm font-medium text-[#57524A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F513F] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#173E30]"
            >
              <Plus className="h-4 w-4" />
              {editingEntry ? 'Save Changes' : 'Add to Rough Planner'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
