import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BedDouble,
  Copy,
  Crown,
  Edit3,
  Heart,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import { DEFAULT_ROOM_CATEGORIES, getFloorName } from '../data/floorPlan';
import {
  FamilySide,
  Guest,
  RoomConfig,
  RoughEntry,
  RoughPriority,
  RoughStatus,
} from '../types';
import {
  getCategoryStyle,
  getGuestHeadcount,
  getRoomOccupancy,
} from '../utils/roomHelpers';

interface RoughPlannerViewProps {
  entries: RoughEntry[];
  rooms: Record<string, RoomConfig>;
  guests: Guest[];
  customCategories: string[];
  onOpenNewEntry: () => void;
  onEditEntry: (entry: RoughEntry) => void;
  onDuplicateEntry: (entry: RoughEntry) => void;
  onDeleteEntry: (entry: RoughEntry) => void;
  onReorderEntry: (entryId: string, direction: 'up' | 'down') => void;
  onManualAllocate: (entry: RoughEntry) => void;
  onOpenAutoAllocate: () => void;
  onOpenRoom: (roomNumber: string) => void;
}

const STATUS_META: Record<
  RoughStatus,
  { label: string; badgeClass: string }
> = {
  not_allocated: {
    label: 'Not Allocated',
    badgeClass: 'bg-[#F2ECE1] text-[#57524A] border-[#DDD4C3]',
  },
  partially_allocated: {
    label: 'Partially Allocated',
    badgeClass: 'bg-[#FDF6E7] text-[#8A661B] border-[#D9B664]',
  },
  allocated: {
    label: 'Allocated',
    badgeClass: 'bg-[#EDF6F1] text-[#1F513F] border-[#88B8A2]',
  },
  needs_review: {
    label: 'Needs Review',
    badgeClass: 'bg-[#F9EBEE] text-[#7A2E3B] border-[#B86A78]',
  },
};

const PRIORITY_META: Record<RoughPriority, { label: string; className: string }> = {
  high: {
    label: 'High',
    className: 'bg-[#FEE2E2] text-[#991B1B]',
  },
  medium: {
    label: 'Medium',
    className: 'bg-[#FDF6E7] text-[#8A661B]',
  },
  low: {
    label: 'Low',
    className: 'bg-[#EFF5FB] text-[#1D3E63]',
  },
};

export function RoughPlannerView({
  entries,
  rooms,
  guests,
  customCategories,
  onOpenNewEntry,
  onEditEntry,
  onDuplicateEntry,
  onDeleteEntry,
  onReorderEntry,
  onManualAllocate,
  onOpenAutoAllocate,
  onOpenRoom,
}: RoughPlannerViewProps) {
  const [search, setSearch] = useState('');
  const [sideFilter, setSideFilter] = useState<'all' | FamilySide>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | RoughStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | RoughPriority>(
    'all'
  );

  const allCategories = useMemo(
    () =>
      Array.from(
        new Set([
          ...DEFAULT_ROOM_CATEGORIES,
          ...customCategories,
          ...entries.map((e) => e.preferredCategory),
        ])
      ),
    [customCategories, entries]
  );

  // Dashboard & Comparison Metrics
  const summary = useMemo(() => {
    const totalEntries = entries.length;
    const estimatedGuests = entries.reduce(
      (sum, e) => sum + e.estimatedHeadcount,
      0
    );
    const brideEstimated = entries
      .filter((e) => e.side === 'bride')
      .reduce((sum, e) => sum + e.estimatedHeadcount, 0);
    const groomEstimated = entries
      .filter((e) => e.side === 'groom')
      .reduce((sum, e) => sum + e.estimatedHeadcount, 0);
    const extraCotsNeeded = entries.reduce(
      (sum, e) => sum + (e.extraCotsRequired || 0),
      0
    );
    const notAllocatedCount = entries.filter(
      (e) => e.status === 'not_allocated' || e.status === 'needs_review'
    ).length;
    const allocatedCount = entries.filter(
      (e) => e.status === 'allocated' || e.status === 'partially_allocated'
    ).length;

    const pendingEstimatedGuests = entries
      .filter((e) => e.status !== 'allocated')
      .reduce((sum, e) => {
        const assigned = e.allocations.reduce((s, a) => s + a.assignedCount, 0);
        return sum + Math.max(0, e.estimatedHeadcount - assigned);
      }, 0);

    const roomsList = Object.values(rooms);
    const availableRoomsCount = roomsList.filter(
      (r) => !r.isBlocked && getRoomOccupancy(guests, r.roomNumber) === 0
    ).length;
    const confirmedAllocatedGuests = guests
      .filter((g) => g.roomNumber !== null)
      .reduce((sum, g) => sum + getGuestHeadcount(g), 0);

    return {
      totalEntries,
      estimatedGuests,
      brideEstimated,
      groomEstimated,
      extraCotsNeeded,
      notAllocatedCount,
      allocatedCount,
      pendingEstimatedGuests,
      availableRoomsCount,
      confirmedAllocatedGuests,
      roomsRequiredEst: totalEntries,
    };
  }, [entries, rooms, guests]);

  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => a.order - b.order),
    [entries]
  );

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedEntries.filter((e) => {
      if (sideFilter !== 'all' && e.side !== sideFilter) return false;
      if (categoryFilter !== 'all' && e.preferredCategory !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && e.priority !== priorityFilter) return false;
      if (q) {
        const matchRef = e.referenceName.toLowerCase().includes(q);
        const matchHead = e.roomHeadName.toLowerCase().includes(q);
        const matchNames = e.otherGuestNames.some((n) =>
          n.toLowerCase().includes(q)
        );
        const matchNotes = e.notes.toLowerCase().includes(q);
        if (!matchRef && !matchHead && !matchNames && !matchNotes) return false;
      }
      return true;
    });
  }, [
    sortedEntries,
    search,
    sideFilter,
    categoryFilter,
    statusFilter,
    priorityFilter,
  ]);

  return (
    <div className="space-y-6">
      {/* Header & Primary Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-2xl font-bold text-[#1F2421]">
              Rough Guest Planner
            </h2>
            <span className="rounded-full border border-[#E5DEC9] bg-[#F8F4EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#7A7367]">
              Draft Workspace
            </span>
          </div>
          <p className="text-sm text-[#6F6A61]">
            Plan approximate family groups & preferences here — nothing affects
            real hotel rooms until you confirm an allocation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenAutoAllocate}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C69C46] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#B28935] disabled:opacity-45 transition-colors"
          >
            <Wand2 className="h-4 w-4" />
            Auto Allocate
          </button>

          <button
            type="button"
            onClick={onOpenNewEntry}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1F513F] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#173E30] transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Planning Entry
          </button>
        </div>
      </div>

      {/* Planning Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-3.5 shadow-sm">
          <div className="text-[11px] font-medium text-[#7A7367]">Entries</div>
          <div className="mt-1 text-xl font-bold text-[#1F2421]">
            {summary.totalEntries}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-3.5 shadow-sm">
          <div className="text-[11px] font-medium text-[#7A7367]">Est. Guests</div>
          <div className="mt-1 text-xl font-bold text-[#1F2421]">
            {summary.estimatedGuests}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#831843]">
            <span>Bride Est.</span>
            <Heart className="h-3 w-3" />
          </div>
          <div className="mt-1 text-xl font-bold text-[#1F2421]">
            {summary.brideEstimated}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#1E3A8A]">
            <span>Groom Est.</span>
            <Heart className="h-3 w-3" />
          </div>
          <div className="mt-1 text-xl font-bold text-[#1F2421]">
            {summary.groomEstimated}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-3.5 shadow-sm">
          <div className="text-[11px] font-medium text-[#7A7367]">Rooms Req.</div>
          <div className="mt-1 text-xl font-bold text-[#1F2421]">
            {summary.roomsRequiredEst}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-3.5 shadow-sm">
          <div className="text-[11px] font-medium text-[#7A7367]">Extra Cots</div>
          <div className="mt-1 text-xl font-bold text-[#8A661B]">
            {summary.extraCotsNeeded}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-3.5 shadow-sm">
          <div className="text-[11px] font-medium text-[#7A7367]">Pending</div>
          <div className="mt-1 text-xl font-bold text-[#7A2E3B]">
            {summary.notAllocatedCount}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-3.5 shadow-sm">
          <div className="text-[11px] font-medium text-[#7A7367]">Allocated</div>
          <div className="mt-1 text-xl font-bold text-[#1F513F]">
            {summary.allocatedCount}
          </div>
        </div>
      </div>

      {/* Estimated vs Confirmed Comparison */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-4 shadow-sm sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl bg-[#FAF7F2] px-4 py-3 border border-[#EAE2D3]">
          <Users className="h-5 w-5 shrink-0 text-[#C69C46]" />
          <div className="text-xs">
            <div className="font-semibold text-[#1F2421]">
              Planner vs Confirmed Guests
            </div>
            <div className="mt-0.5 text-[#6F6A61]">
              <strong>{summary.estimatedGuests}</strong> est. in planner ·{' '}
              <strong className="text-[#1F513F]">
                {summary.confirmedAllocatedGuests}
              </strong>{' '}
              confirmed in rooms ·{' '}
              <strong className="text-[#7A2E3B]">
                {summary.pendingEstimatedGuests}
              </strong>{' '}
              pending
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl bg-[#FAF7F2] px-4 py-3 border border-[#EAE2D3]">
          <BedDouble className="h-5 w-5 shrink-0 text-[#1F513F]" />
          <div className="text-xs">
            <div className="font-semibold text-[#1F2421]">
              Rooms Required vs Available
            </div>
            <div className="mt-0.5 text-[#6F6A61]">
              <strong>{summary.notAllocatedCount}</strong> pending entries ·{' '}
              <strong className="text-[#1F513F]">
                {summary.availableRoomsCount}
              </strong>{' '}
              completely open rooms
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl bg-[#FAF7F2] px-4 py-3 border border-[#EAE2D3]">
          <Layers className="h-5 w-5 shrink-0 text-[#8A661B]" />
          <div className="text-xs">
            <div className="font-semibold text-[#1F2421]">
              Estimated Extra Cots Needed
            </div>
            <div className="mt-0.5 text-[#6F6A61]">
              <strong>{summary.extraCotsNeeded}</strong> extra cots requested in
              rough plans
            </div>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-4 shadow-sm lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8375]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference name, room head, guest names, or notes..."
            className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] py-2 pl-9 pr-3 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sideFilter}
            onChange={(e) => setSideFilter(e.target.value as 'all' | FamilySide)}
            className="rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421]"
          >
            <option value="all">All Sides</option>
            <option value="bride">Bride's Side</option>
            <option value="groom">Groom's Side</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421]"
          >
            <option value="all">All Room Types</option>
            {allCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | RoughStatus)}
            className="rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421]"
          >
            <option value="all">All Statuses</option>
            <option value="not_allocated">Not Allocated</option>
            <option value="partially_allocated">Partially Allocated</option>
            <option value="allocated">Allocated</option>
            <option value="needs_review">Needs Review</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as 'all' | RoughPriority)
            }
            className="rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] px-3 py-2 text-sm text-[#1F2421]"
          >
            <option value="all">All Priorities</option>
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>
        </div>
      </div>

      {/* Planning Cards */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D8CFC0] bg-[#FFFDF9] px-6 py-12 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-[#C69C46]" />
          <h3 className="mt-3 text-base font-semibold text-[#1F2421]">
            {entries.length === 0
              ? 'Your Rough Guest Planner is empty'
              : 'No planning entries match these filters'}
          </h3>
          <p className="mt-1 text-sm text-[#7A7367]">
            {entries.length === 0
              ? 'Add approximate family groups, room heads, and preferences before assigning real rooms.'
              : 'Try adjusting your search or filter criteria.'}
          </p>
          {entries.length === 0 && (
            <button
              type="button"
              onClick={onOpenNewEntry}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#1F513F] px-4 py-2 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              Add First Planning Entry
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredEntries.map((entry, idx) => {
            const catStyle = getCategoryStyle(entry.preferredCategory);
            const statusMeta = STATUS_META[entry.status];
            const priorityMeta = PRIORITY_META[entry.priority];

            return (
              <div
                key={entry.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-5 shadow-sm hover:shadow transition-shadow"
              >
                <div className="space-y-3">
                  {/* Top Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-[#1F2421]">
                        {entry.referenceName}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            entry.side === 'bride'
                              ? 'bg-[#9D174D]/10 text-[#831843]'
                              : 'bg-[#1E40AF]/10 text-[#1E3A8A]'
                          }`}
                        >
                          {entry.side === 'bride' ? "Bride's Side" : "Groom's Side"}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${priorityMeta.className}`}
                        >
                          {priorityMeta.label}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  {/* Room Head & Guests */}
                  <div className="rounded-xl bg-[#FAF7F2] p-3 border border-[#EAE2D3] space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F2421]">
                        <Crown className="h-3.5 w-3.5 text-[#C69C46]" />
                        {entry.roomHeadName || 'Room Head TBD'}
                      </span>
                      <span className="rounded-full bg-[#1F513F]/10 px-2 py-0.5 text-[11px] font-bold text-[#1F513F]">
                        {entry.estimatedHeadcount}{' '}
                        {entry.estimatedHeadcount === 1 ? 'person' : 'people'}
                      </span>
                    </div>

                    {entry.otherGuestNames.length > 0 && (
                      <p className="text-xs text-[#6F6A61]">
                        With: {entry.otherGuestNames.join(', ')}
                      </p>
                    )}
                  </div>

                  {/* Preferences */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#57524A]">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${catStyle.badge}`}
                    >
                      <span className={`h-2 w-2 rounded-full ${catStyle.dot}`} />
                      {entry.preferredCategory}
                    </span>
                    {entry.preferredFloor !== 'any' && (
                      <span className="rounded-lg bg-[#F2ECE1] px-2 py-1 text-[11px] font-medium">
                        {getFloorName(entry.preferredFloor)}
                      </span>
                    )}
                    {entry.extraCotsRequired > 0 && (
                      <span className="rounded-lg bg-[#FDF6E7] px-2 py-1 text-[11px] font-semibold text-[#8A661B]">
                        +{entry.extraCotsRequired} Extra{' '}
                        {entry.extraCotsRequired === 1 ? 'Cot' : 'Cots'}
                      </span>
                    )}
                  </div>

                  {entry.notes && (
                    <p className="text-xs text-[#6F6A61] italic">{entry.notes}</p>
                  )}

                  {/* Confirmed Room Allocations */}
                  {entry.allocations.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[11px] font-medium text-[#6F6A61]">
                        Assigned:
                      </span>
                      {entry.allocations.map((alloc) => (
                        <button
                          key={alloc.roomNumber}
                          type="button"
                          onClick={() => onOpenRoom(alloc.roomNumber)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#88B8A2] bg-[#EDF6F1] px-2 py-0.5 text-[11px] font-semibold text-[#1F513F] hover:bg-[#E2F1E9]"
                        >
                          <BedDouble className="h-3 w-3" />
                          Room {alloc.roomNumber} ({alloc.assignedCount}p)
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#EFE8DA] pt-3">
                  <button
                    type="button"
                    onClick={() => onManualAllocate(entry)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F513F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#173E30] transition-colors"
                  >
                    <BedDouble className="h-3.5 w-3.5" />
                    {entry.status === 'allocated'
                      ? 'Allocate More'
                      : 'Allocate Manually'}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onReorderEntry(entry.id, 'up')}
                      title="Move Up"
                      className="rounded-lg p-1.5 text-[#6F6A61] hover:bg-[#F2ECE1] disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === filteredEntries.length - 1}
                      onClick={() => onReorderEntry(entry.id, 'down')}
                      title="Move Down"
                      className="rounded-lg p-1.5 text-[#6F6A61] hover:bg-[#F2ECE1] disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateEntry(entry)}
                      title="Duplicate entry"
                      className="rounded-lg p-1.5 text-[#6F6A61] hover:bg-[#F2ECE1] hover:text-[#1F2421]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditEntry(entry)}
                      title="Edit entry"
                      className="rounded-lg p-1.5 text-[#6F6A61] hover:bg-[#F2ECE1] hover:text-[#1F2421]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry)}
                      title="Delete entry"
                      className="rounded-lg p-1.5 text-[#7A2E3B] hover:bg-[#F9EBEE]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
