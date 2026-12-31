import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  RefreshCw,
  Wand2,
  X,
} from 'lucide-react';
import { getFloorName, getSortedRoomNumbers } from '../data/floorPlan';
import { Guest, RoomConfig, RoughEntry } from '../types';
import { AutoSuggestion, runAutoAllocator } from '../utils/autoAllocator';
import { getRoomOccupancy } from '../utils/roomHelpers';

interface AutoAllocateModalProps {
  open: boolean;
  entries: RoughEntry[];
  rooms: Record<string, RoomConfig>;
  guests: Guest[];
  onClose: () => void;
  onApplySuggestions: (suggestions: AutoSuggestion[]) => void;
}

export function AutoAllocateModal({
  open,
  entries,
  rooms,
  guests,
  onClose,
  onApplySuggestions,
}: AutoAllocateModalProps) {
  const [suggestions, setSuggestions] = useState<AutoSuggestion[]>([]);

  const sortedRoomNumbers = useMemo(() => getSortedRoomNumbers(rooms), [rooms]);

  const computeSuggestions = () => {
    const result = runAutoAllocator(entries, rooms, guests);
    setSuggestions(result);
  };

  useEffect(() => {
    if (open) {
      computeSuggestions();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const acceptedCount = suggestions.filter(
    (s) => s.status === 'accepted' && s.suggestedRoomNumber
  ).length;
  const reviewCount = suggestions.filter(
    (s) => s.status === 'needs_review' || !s.suggestedRoomNumber
  ).length;

  const handleToggleAccept = (entryId: string) => {
    setSuggestions((prev) =>
      prev.map((s) => {
        if (s.entryId !== entryId) return s;
        if (!s.suggestedRoomNumber) return s;
        return {
          ...s,
          status: s.status === 'accepted' ? 'rejected' : 'accepted',
        };
      })
    );
  };

  const handleChangeRoom = (entryId: string, newRoomNumber: string) => {
    setSuggestions((prev) =>
      prev.map((s) => {
        if (s.entryId !== entryId) return s;
        if (!newRoomNumber) {
          return {
            ...s,
            suggestedRoomNumber: null,
            status: 'needs_review',
            warnings: ['Manually cleared room suggestion'],
          };
        }
        const room = rooms[newRoomNumber];
        if (!room) return s;
        const alreadyAssigned = s.entry.allocations.reduce(
          (sum, a) => sum + a.assignedCount,
          0
        );
        const needed = Math.max(1, s.entry.estimatedHeadcount - alreadyAssigned);
        const existingOcc = getRoomOccupancy(guests, newRoomNumber);
        const proposedOcc = existingOcc + needed;
        const maxExtra = Math.max(0, room.maxExtraCots ?? 2);
        const requestedExtra = Math.max(0, s.entry.extraCotsRequired || 0);
        const normalAvail = Math.max(0, room.maxCapacity - existingOcc);
        const extraUsed = Math.min(
          maxExtra,
          Math.max(0, needed - normalAvail)
        );
        const effectiveCap =
          room.maxCapacity + Math.max(room.extraCots || 0, extraUsed);

        const warnings: string[] = [];
        if (
          room.category.toLowerCase() !==
          s.entry.preferredCategory.toLowerCase()
        ) {
          warnings.push(
            `Category mismatch: ${room.category} (preferred ${s.entry.preferredCategory})`
          );
        }
        if (proposedOcc > effectiveCap) {
          warnings.push(
            `Capacity warning: ${proposedOcc} proposed exceeds effective capacity (${effectiveCap})`
          );
        } else if (extraUsed > requestedExtra) {
          warnings.push(
            `Uses ${extraUsed} extra cot(s) beyond normal capacity (${room.maxCapacity})`
          );
        }

        return {
          ...s,
          suggestedRoomNumber: newRoomNumber,
          extraCotsUsed: extraUsed,
          proposedOccupancy: proposedOcc,
          warnings,
          reasonIfUnallocated: null,
          status: 'accepted',
        };
      })
    );
  };

  const handleAcceptAllValid = () => {
    setSuggestions((prev) =>
      prev.map((s) =>
        s.suggestedRoomNumber ? { ...s, status: 'accepted' } : s
      )
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 backdrop-blur-[2px] p-4">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EAE2D3] bg-[#F8F4EC] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C69C46] text-white">
              <Wand2 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold text-[#1F2421]">
                Automatic Room Allocator — Preview
              </h3>
              <p className="text-xs text-[#6F6A61]">
                Review suggested room assignments before applying them to real
                hotel rooms.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6F6A61] hover:bg-[#EAE2D3]/70"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE8DA] bg-[#FAF7F2] px-6 py-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold text-[#1F513F]">
              {acceptedCount} ready to apply
            </span>
            {reviewCount > 0 && (
              <span className="font-semibold text-[#7A2E3B]">
                {reviewCount} need manual review
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={computeSuggestions}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD4C3] bg-white px-3 py-1.5 text-xs font-semibold text-[#4A463F] hover:bg-[#F2ECE1]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Run Again
            </button>
            <button
              type="button"
              onClick={handleAcceptAllValid}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#1F513F] bg-white px-3 py-1.5 text-xs font-semibold text-[#1F513F] hover:bg-[#EDF6F1]"
            >
              <Check className="h-3.5 w-3.5" />
              Accept All Valid
            </button>
          </div>
        </div>

        {/* Suggestions List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {suggestions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D8CFC0] bg-[#FAF7F2] p-10 text-center text-sm text-[#6F6A61]">
              All rough planning entries are already allocated!
            </div>
          ) : (
            suggestions.map((s) => {
              const room = s.suggestedRoomNumber
                ? rooms[s.suggestedRoomNumber]
                : null;
              const isAccepted =
                s.status === 'accepted' && Boolean(s.suggestedRoomNumber);

              return (
                <div
                  key={s.entryId}
                  className={`rounded-2xl border p-4 transition-all ${
                    isAccepted
                      ? 'border-[#88B8A2] bg-[#EDF6F1]/40'
                      : s.status === 'needs_review'
                      ? 'border-[#E5B8C0] bg-[#FDF8F9]'
                      : 'border-[#E5DEC9] bg-white opacity-70'
                  }`}
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    {/* Entry Info */}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#1F2421]">
                          {s.entry.referenceName}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            s.entry.side === 'bride'
                              ? 'bg-[#9D174D]/10 text-[#831843]'
                              : 'bg-[#1E40AF]/10 text-[#1E3A8A]'
                          }`}
                        >
                          {s.entry.side === 'bride'
                            ? "Bride's Side"
                            : "Groom's Side"}
                        </span>
                        <span className="rounded-full bg-[#F2ECE1] px-2 py-0.5 text-[11px] font-semibold text-[#57524A]">
                          {s.entry.estimatedHeadcount} expected · Prefers{' '}
                          {s.entry.preferredCategory}
                        </span>
                      </div>

                      <div className="text-xs text-[#6F6A61]">
                        Head: <strong>{s.entry.roomHeadName || 'TBD'}</strong>
                        {s.entry.otherGuestNames.length > 0
                          ? ` · Guests: ${s.entry.otherGuestNames.join(', ')}`
                          : ''}
                      </div>

                      {s.warnings.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {s.warnings.map((w, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#FDF6E7] px-2 py-0.5 text-[11px] font-medium text-[#8A661B] border border-[#F5D08A]"
                            >
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              {w}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Room Selector & Metrics */}
                    <div className="flex flex-wrap items-center gap-3">
                      <div>
                        <label className="mb-0.5 block text-[10px] font-semibold uppercase text-[#7A7367]">
                          Suggested Room
                        </label>
                        <select
                          value={s.suggestedRoomNumber || ''}
                          onChange={(e) =>
                            handleChangeRoom(s.entryId, e.target.value)
                          }
                          className="rounded-xl border border-[#DDD4C3] bg-white px-3 py-1.5 text-xs font-semibold text-[#1F2421]"
                        >
                          <option value="">— Needs Review (Unassigned) —</option>
                          {sortedRoomNumbers.map((rn) => {
                            const r = rooms[rn];
                            if (!r || r.isBlocked) return null;
                            const occ = getRoomOccupancy(guests, rn);
                            return (
                              <option key={rn} value={rn}>
                                Room {rn} ({r.category}, {getFloorName(r.floor)},{' '}
                                {occ}/{r.maxCapacity})
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      {room && (
                        <div className="rounded-xl border border-[#EAE2D3] bg-white px-3 py-1.5 text-xs">
                          <div className="font-semibold text-[#1F2421]">
                            {s.proposedOccupancy}/{room.maxCapacity}
                            {s.extraCotsUsed > 0
                              ? ` (+${s.extraCotsUsed} cot)`
                              : ''}
                          </div>
                          <div className="text-[10px] text-[#7A7367]">
                            Proposed Occ.
                          </div>
                        </div>
                      )}

                      {s.suggestedRoomNumber && (
                        <button
                          type="button"
                          onClick={() => handleToggleAccept(s.entryId)}
                          className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                            isAccepted
                              ? 'bg-[#1F513F] text-white'
                              : 'border border-[#DDD4C3] bg-white text-[#57524A] hover:bg-[#F2ECE1]'
                          }`}
                        >
                          {isAccepted ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Accepted
                            </>
                          ) : (
                            'Accept'
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#EAE2D3] bg-[#F8F4EC] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#DDD4C3] bg-white px-4 py-2 text-sm font-medium text-[#4A463F]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={suggestions.length === 0}
            onClick={() => {
              onApplySuggestions(suggestions);
              onClose();
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1F513F] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#173E30] disabled:opacity-45"
          >
            <Check className="h-4 w-4" />
            Confirm & Apply ({acceptedCount} Accepted)
          </button>
        </div>
      </div>
    </div>
  );
}
