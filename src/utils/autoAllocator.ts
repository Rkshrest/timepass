import { getFloorName, getSortedRoomNumbers } from '../data/floorPlan';
import { Guest, RoomConfig, RoughEntry, RoughPriority } from '../types';
import { getEffectiveCapacity, getRoomOccupancy } from './roomHelpers';

export interface AutoSuggestion {
  entryId: string;
  entry: RoughEntry;
  suggestedRoomNumber: string | null;
  extraCotsUsed: number;
  proposedOccupancy: number;
  warnings: string[];
  reasonIfUnallocated: string | null;
  status: 'accepted' | 'rejected' | 'needs_review';
}

const PRIORITY_WEIGHT: Record<RoughPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function runAutoAllocator(
  entries: RoughEntry[],
  rooms: Record<string, RoomConfig>,
  guests: Guest[]
): AutoSuggestion[] {
  // Only process entries that are not yet fully allocated
  const pending = entries
    .filter((e) => e.status !== 'allocated')
    .sort((a, b) => {
      const pDiff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
      if (pDiff !== 0) return pDiff;
      return a.order - b.order;
    });

  const sortedRoomNumbers = getSortedRoomNumbers(rooms);

  // Track virtual occupancy and extra cots during this simulation so we never assign a room twice
  // or overwrite existing confirmed allocations
  const virtualOccupancy: Record<string, number> = {};
  const virtualExtraCots: Record<string, number> = {};
  const assignedInBatch = new Set<string>();

  for (const rn of sortedRoomNumbers) {
    virtualOccupancy[rn] = getRoomOccupancy(guests, rn);
    virtualExtraCots[rn] = Math.max(0, rooms[rn]?.extraCots || 0);
  }

  const suggestions: AutoSuggestion[] = [];

  for (const entry of pending) {
    const alreadyAssignedCount = entry.allocations.reduce(
      (s, a) => s + a.assignedCount,
      0
    );
    const neededHeadcount = Math.max(
      1,
      entry.estimatedHeadcount - alreadyAssignedCount
    );
    const requestedExtraCots = Math.max(0, entry.extraCotsRequired || 0);

    // Score candidate rooms
    interface Candidate {
      roomNumber: string;
      score: number;
      extraCotsNeeded: number;
      warnings: string[];
    }

    const candidates: Candidate[] = [];

    for (const rn of sortedRoomNumbers) {
      const room = rooms[rn];
      if (!room || room.isBlocked) continue;
      if (assignedInBatch.has(rn)) continue;

      const currentOcc = virtualOccupancy[rn];
      // Prefer empty rooms so we don't mix families unexpectedly unless needed,
      // and never exceed usable capacity
      const maxExtraAllowed = Math.max(0, room.maxExtraCots ?? 2);
      const currentExtra = virtualExtraCots[rn];

      // Usable capacity: normal capacity + extra cots only when explicitly requested
      // (and within room's configurable maxExtraCots)
      const usableExtra = Math.min(
        maxExtraAllowed,
        currentExtra + requestedExtraCots
      );
      const usableCap = room.maxCapacity + usableExtra;
      const availableCap = usableCap - currentOcc;

      if (availableCap < neededHeadcount) {
        continue;
      }

      // Calculate how many extra cots this placement would require
      const normalRemaining = Math.max(0, room.maxCapacity - currentOcc);
      const extraNeededHere = Math.max(0, neededHeadcount - normalRemaining);

      // If extra cots are needed beyond what was requested, skip (don't assume unlimited extra cots)
      if (extraNeededHere > requestedExtraCots) {
        continue;
      }
      if (currentExtra + extraNeededHere > maxExtraAllowed) {
        continue;
      }

      let score = 0;
      const warnings: string[] = [];

      // 1. Exact room category match
      if (
        room.category.toLowerCase() === entry.preferredCategory.toLowerCase()
      ) {
        score += 100;
      } else {
        warnings.push(
          `Category mismatch: ${room.category} (preferred ${entry.preferredCategory})`
        );
      }

      // 2. Preferred floor match
      if (entry.preferredFloor !== 'any') {
        if (room.floor === entry.preferredFloor) {
          score += 40;
        } else {
          warnings.push(
            `Floor mismatch: ${getFloorName(room.floor)} (preferred ${getFloorName(
              entry.preferredFloor
            )})`
          );
        }
      }

      // 3. Prefer completely empty rooms over sharing
      if (currentOcc === 0) {
        score += 50;
      } else {
        warnings.push(`Room already has ${currentOcc} confirmed occupant(s)`);
      }

      // 4. Prefer tight capacity fit (don't waste a 6-bed suite on 2 people if a 2-bed works)
      const waste = availableCap - neededHeadcount;
      score -= waste * 5;

      // 5. Slight preference for not needing extra cots if normal capacity fits
      score -= extraNeededHere * 3;

      if (extraNeededHere > 0) {
        warnings.push(
          `Uses ${extraNeededHere} extra ${
            extraNeededHere === 1 ? 'cot' : 'cots'
          } (Normal capacity: ${room.maxCapacity})`
        );
      }

      candidates.push({
        roomNumber: rn,
        score,
        extraCotsNeeded: extraNeededHere,
        warnings,
      });
    }

    candidates.sort((a, b) => b.score - a.score);

    if (candidates.length > 0) {
      const best = candidates[0];
      const room = rooms[best.roomNumber];
      const newExtra = Math.max(
        virtualExtraCots[best.roomNumber],
        best.extraCotsNeeded + virtualExtraCots[best.roomNumber]
      );
      virtualOccupancy[best.roomNumber] += neededHeadcount;
      virtualExtraCots[best.roomNumber] = newExtra;
      assignedInBatch.add(best.roomNumber);

      const effectiveCap = getEffectiveCapacity({
        ...room,
        extraCots: newExtra,
      });
      if (virtualOccupancy[best.roomNumber] > effectiveCap) {
        best.warnings.push('Exceeds effective capacity');
      }

      suggestions.push({
        entryId: entry.id,
        entry,
        suggestedRoomNumber: best.roomNumber,
        extraCotsUsed: best.extraCotsNeeded,
        proposedOccupancy: virtualOccupancy[best.roomNumber],
        warnings: best.warnings,
        reasonIfUnallocated: null,
        status: 'accepted',
      });
    } else {
      // No suitable single room found -> mark as Needs Review with clear explanation
      const maxSingleRoomCap = Math.max(
        0,
        ...sortedRoomNumbers
          .filter((rn) => !rooms[rn]?.isBlocked && !assignedInBatch.has(rn))
          .map((rn) => {
            const r = rooms[rn];
            const maxExtra = Math.min(
              requestedExtraCots,
              Math.max(0, r.maxExtraCots ?? 2)
            );
            return r.maxCapacity + maxExtra - virtualOccupancy[rn];
          })
      );

      const reason =
        maxSingleRoomCap < neededHeadcount
          ? `Needs ${neededHeadcount} beds, but largest available room capacity is ${maxSingleRoomCap}. Try splitting across multiple rooms or adding extra cots.`
          : `No available room matches constraints (${entry.preferredCategory}). Review manually.`;

      suggestions.push({
        entryId: entry.id,
        entry,
        suggestedRoomNumber: null,
        extraCotsUsed: 0,
        proposedOccupancy: 0,
        warnings: [reason],
        reasonIfUnallocated: reason,
        status: 'needs_review',
      });
    }
  }

  return suggestions;
}
