import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BedDouble,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Heart,
  Hotel,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { AddRoomModal } from './components/AddRoomModal';
import { AllRoomsView } from './components/AllRoomsView';
import { AutoAllocateModal } from './components/AutoAllocateModal';
import { BackupModal } from './components/BackupModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ExportModal } from './components/ExportModal';
import { FloorPlanView } from './components/FloorPlanView';
import { GuestDirectoryView } from './components/GuestDirectoryView';
import {
  ManualAllocateModal,
  ManualRoomSplit,
} from './components/ManualAllocateModal';
import { RoomDrawer } from './components/RoomDrawer';
import { RoughEntryModal } from './components/RoughEntryModal';
import { RoughPlannerView } from './components/RoughPlannerView';
import {
  createInitialRooms,
  getSortedRoomNumbers,
  ORIGINAL_ROOM_NUMBERS,
} from './data/floorPlan';
import {
  AppBackupData,
  FamilySide,
  FloorId,
  Guest,
  RoomConfig,
  RoughEntry,
  RoughPriority,
} from './types';
import { AutoSuggestion } from './utils/autoAllocator';
import {
  createDemoData,
  getGuestHeadcount,
  getRoomOccupancy,
  getRoomStatus,
} from './utils/roomHelpers';
import {
  loadFromIndexedDB,
  loadFromLocalStorage,
  PersistedState,
  saveToIndexedDB,
  saveToLocalStorage,
} from './utils/storage';

type ActiveTab =
  | 'floorplan'
  | 'all_rooms'
  | 'rough_planner'
  | 'bride'
  | 'groom'
  | 'all_guests';

function loadInitialState(): PersistedState & { hadLocalData: boolean } {
  const saved = loadFromLocalStorage();
  if (saved) {
    return { ...saved, hadLocalData: true };
  }
  return {
    rooms: createInitialRooms(),
    guests: [],
    customCategories: [],
    deletedRooms: [],
    roughEntries: [],
    hadLocalData: false,
  };
}

export function App() {
  const [initial] = useState(() => loadInitialState());
  const [rooms, setRooms] = useState<Record<string, RoomConfig>>(initial.rooms);
  const [guests, setGuests] = useState<Guest[]>(initial.guests);
  const [customCategories, setCustomCategories] = useState<string[]>(
    initial.customCategories
  );
  const [deletedRooms, setDeletedRooms] = useState<string[]>(
    initial.deletedRooms
  );
  const [roughEntries, setRoughEntries] = useState<RoughEntry[]>(
    initial.roughEntries
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('floorplan');
  const [activeFloor, setActiveFloor] = useState<FloorId>('ground');
  const [selectedRoomNumber, setSelectedRoomNumber] = useState<string | null>(null);
  const [showAddRoomModal, setShowAddRoomModal] = useState(false);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showRoughEntryModal, setShowRoughEntryModal] = useState(false);
  const [editingRoughEntry, setEditingRoughEntry] = useState<RoughEntry | null>(
    null
  );
  const [manualAllocateEntry, setManualAllocateEntry] =
    useState<RoughEntry | null>(null);
  const [showAutoAllocateModal, setShowAutoAllocateModal] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [saveIndicator, setSaveIndicator] = useState<'saved' | 'saving' | 'error'>(
    'saved'
  );
  const [storageError, setStorageError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(
    initial.updatedAt ?? null
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isHydratingRef = useRef(true);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    danger: boolean;
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    message: '',
    confirmLabel: 'Confirm',
    danger: true,
    onConfirm: () => {},
  });

  // Recover from IndexedDB only if LocalStorage had no saved data
  useEffect(() => {
    let cancelled = false;
    async function checkIndexedDB() {
      if (!initial.hadLocalData) {
        const idbState = await loadFromIndexedDB();
        if (
          !cancelled &&
          idbState &&
          (idbState.guests.length > 0 ||
            idbState.deletedRooms.length > 0 ||
            idbState.roughEntries.length > 0)
        ) {
          setRooms(idbState.rooms);
          setGuests(idbState.guests);
          setCustomCategories(idbState.customCategories);
          setDeletedRooms(idbState.deletedRooms);
          setRoughEntries(idbState.roughEntries);
          setLastSavedAt(idbState.updatedAt ?? null);
        }
      }
      isHydratingRef.current = false;
    }
    checkIndexedDB();
    return () => {
      cancelled = true;
    };
  }, [initial.hadLocalData]);

  // Autosave to LocalStorage + IndexedDB immediately on every change
  useEffect(() => {
    if (isHydratingRef.current) return;
    setSaveIndicator('saving');
    const payload: PersistedState = {
      rooms,
      guests,
      customCategories,
      deletedRooms,
      roughEntries,
    };
    const res = saveToLocalStorage(payload);
    if (res.ok) {
      setStorageError(null);
      setLastSavedAt(new Date().toISOString());
      void saveToIndexedDB(payload);
      const timer = setTimeout(() => setSaveIndicator('saved'), 250);
      return () => clearTimeout(timer);
    } else {
      setStorageError(res.error);
      setSaveIndicator('error');
    }
  }, [rooms, guests, customCategories, deletedRooms, roughEntries]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const allRoomNumbers = useMemo(() => getSortedRoomNumbers(rooms), [rooms]);

  // Dashboard Metrics
  const stats = useMemo(() => {
    const totalRooms = allRoomNumbers.length;
    let availableRooms = 0;
    let partialRooms = 0;
    let fullRooms = 0;
    let blockedRooms = 0;

    for (const rn of allRoomNumbers) {
      const room = rooms[rn];
      if (!room) continue;
      const occ = getRoomOccupancy(guests, rn);
      const st = getRoomStatus(room, occ);
      if (st === 'blocked') blockedRooms++;
      else if (st === 'available') availableRooms++;
      else if (st === 'partial') partialRooms++;
      else fullRooms++;
    }

    const occupiedRooms = partialRooms + fullRooms;

    const allocatedGuests = guests.filter((g) => g.roomNumber !== null);
    const totalGuestsAllocated = allocatedGuests.reduce(
      (sum, g) => sum + getGuestHeadcount(g),
      0
    );
    const unallocatedCount = guests.filter((g) => g.roomNumber === null).length;

    const brideRoomSet = new Set(
      allocatedGuests.filter((g) => g.side === 'bride').map((g) => g.roomNumber!)
    );
    const groomRoomSet = new Set(
      allocatedGuests.filter((g) => g.side === 'groom').map((g) => g.roomNumber!)
    );

    const brideHeadcount = guests
      .filter((g) => g.side === 'bride')
      .reduce((sum, g) => sum + getGuestHeadcount(g), 0);
    const groomHeadcount = guests
      .filter((g) => g.side === 'groom')
      .reduce((sum, g) => sum + getGuestHeadcount(g), 0);

    return {
      totalRooms,
      availableRooms,
      partialRooms,
      fullRooms,
      occupiedRooms,
      blockedRooms,
      totalGuestsAllocated,
      unallocatedCount,
      brideRoomsCount: brideRoomSet.size,
      groomRoomsCount: groomRoomSet.size,
      brideHeadcount,
      groomHeadcount,
    };
  }, [allRoomNumbers, rooms, guests]);

  const unallocatedGuests = useMemo(
    () => guests.filter((g) => g.roomNumber === null),
    [guests]
  );

  const selectedRoom = selectedRoomNumber ? rooms[selectedRoomNumber] ?? null : null;
  const selectedRoomGuests = useMemo(
    () =>
      selectedRoomNumber
        ? guests.filter((g) => g.roomNumber === selectedRoomNumber)
        : [],
    [guests, selectedRoomNumber]
  );

  // Handlers
  const handleUpdateRoom = (roomNumber: string, updates: Partial<RoomConfig>) => {
    setRooms((prev) => ({
      ...prev,
      [roomNumber]: {
        ...prev[roomNumber],
        ...updates,
      },
    }));
  };

  const handleAddRoom = (newRoomData: {
    roomNumber: string;
    floor: FloorId;
    category: string;
    maxCapacity: number;
    notes: string;
  }) => {
    const rn = newRoomData.roomNumber.trim();
    setRooms((prev) => ({
      ...prev,
      [rn]: {
        roomNumber: rn,
        floor: newRoomData.floor,
        category: newRoomData.category,
        maxCapacity: newRoomData.maxCapacity,
        isBlocked: false,
        notes: newRoomData.notes,
        isCustom: true,
      },
    }));
    setDeletedRooms((prev) => prev.filter((id) => id !== rn));
    setActiveFloor(newRoomData.floor);
    showToast(`Room ${rn} added`);
  };

  const handleRenameRoom = (oldRoomNumber: string, newRoomNumber: string): boolean => {
    const trimmed = newRoomNumber.trim();
    if (!trimmed) return false;
    const duplicate = Object.keys(rooms).some(
      (rn) => rn !== oldRoomNumber && rn.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) return false;

    const existing = rooms[oldRoomNumber];
    if (!existing) return false;

    setRooms((prev) => {
      const next = { ...prev };
      delete next[oldRoomNumber];
      next[trimmed] = {
        ...existing,
        roomNumber: trimmed,
      };
      return next;
    });

    if (ORIGINAL_ROOM_NUMBERS.has(oldRoomNumber)) {
      setDeletedRooms((prev) =>
        prev.includes(oldRoomNumber) ? prev : [...prev, oldRoomNumber]
      );
    }
    setDeletedRooms((prev) => prev.filter((id) => id !== trimmed));

    setGuests((prev) =>
      prev.map((g) =>
        g.roomNumber === oldRoomNumber ? { ...g, roomNumber: trimmed } : g
      )
    );
    setSelectedRoomNumber(trimmed);
    showToast(`Room ${oldRoomNumber} renamed to ${trimmed}`);
    return true;
  };

  const handleRequestDeleteRoom = (room: RoomConfig, assignedCount: number) => {
    if (assignedCount > 0) {
      setConfirmState({
        open: true,
        title: `Cannot Delete Room ${room.roomNumber}`,
        message: `Room ${room.roomNumber} currently has ${assignedCount} assigned guest ${
          assignedCount === 1 ? 'entry' : 'entries'
        }. Please move or unassign all guests from this room before deleting it.`,
        confirmLabel: 'OK, Got It',
        danger: false,
        onConfirm: () => {
          setConfirmState((s) => ({ ...s, open: false }));
        },
      });
      return;
    }

    const isOriginal = !room.isCustom && ORIGINAL_ROOM_NUMBERS.has(room.roomNumber);
    setConfirmState({
      open: true,
      title: isOriginal
        ? `Delete Original Hotel Room ${room.roomNumber}?`
        : `Delete Custom Room ${room.roomNumber}?`,
      message: isOriginal
        ? `Warning: Room ${room.roomNumber} is part of the original Hotel Sonar Bangla floor plan. Are you sure you want to remove it from the layout?`
        : `Are you sure you want to delete Room ${room.roomNumber}?`,
      confirmLabel: 'Delete Room',
      danger: true,
      onConfirm: () => {
        setRooms((prev) => {
          const next = { ...prev };
          delete next[room.roomNumber];
          return next;
        });
        if (ORIGINAL_ROOM_NUMBERS.has(room.roomNumber)) {
          setDeletedRooms((prev) =>
            prev.includes(room.roomNumber) ? prev : [...prev, room.roomNumber]
          );
        }
        setSelectedRoomNumber(null);
        setConfirmState((s) => ({ ...s, open: false }));
        showToast(`Room ${room.roomNumber} deleted`);
      },
    });
  };

  const handleAddCustomCategory = (category: string) => {
    setCustomCategories((prev) =>
      prev.includes(category) ? prev : [...prev, category]
    );
  };

  const handleAddGuest = (guestData: {
    fullName: string;
    mobile: string;
    accompanyingCount: number;
    side: FamilySide;
    notes: string;
    roomNumber: string | null;
  }) => {
    const newGuest: Guest = {
      id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fullName: guestData.fullName,
      mobile: guestData.mobile,
      accompanyingCount: guestData.accompanyingCount,
      side: guestData.side,
      notes: guestData.notes,
      roomNumber: guestData.roomNumber,
      createdAt: Date.now(),
    };
    setGuests((prev) => [newGuest, ...prev]);
    showToast(
      guestData.roomNumber
        ? `${guestData.fullName} assigned to Room ${guestData.roomNumber}`
        : `${guestData.fullName} added to Guest Directory`
    );
  };

  const handleAddGuestToRoom = (
    roomNumber: string,
    guestData: {
      fullName: string;
      mobile: string;
      accompanyingCount: number;
      side: FamilySide;
      notes: string;
    }
  ) => {
    handleAddGuest({ ...guestData, roomNumber });
  };

  const handleAssignExistingGuest = (guestId: string, roomNumber: string) => {
    setGuests((prev) =>
      prev.map((g) => (g.id === guestId ? { ...g, roomNumber } : g))
    );
    showToast(`Guest assigned to Room ${roomNumber}`);
  };

  const handleUpdateGuest = (guestId: string, updates: Partial<Guest>) => {
    setGuests((prev) =>
      prev.map((g) => (g.id === guestId ? { ...g, ...updates } : g))
    );
    showToast('Guest details updated');
  };

  const handleUnassignGuest = (guestId: string) => {
    setGuests((prev) =>
      prev.map((g) => (g.id === guestId ? { ...g, roomNumber: null } : g))
    );
    showToast('Guest removed from room (kept in directory)');
  };

  const handleRequestDeleteGuest = (guest: Guest) => {
    setConfirmState({
      open: true,
      title: 'Delete Guest',
      message: `Are you sure you want to permanently remove "${guest.fullName}" from the guest list?`,
      confirmLabel: 'Delete Guest',
      danger: true,
      onConfirm: () => {
        setGuests((prev) => prev.filter((g) => g.id !== guest.id));
        setConfirmState((s) => ({ ...s, open: false }));
        showToast(`${guest.fullName} deleted`);
      },
    });
  };

  const handleRequestClearRoom = (roomNumber: string) => {
    setConfirmState({
      open: true,
      title: `Clear Room ${roomNumber}`,
      message: `Remove all guests currently assigned to Room ${roomNumber}? Guests will remain in the Guest Directory as Unallocated.`,
      confirmLabel: 'Clear Room',
      danger: true,
      onConfirm: () => {
        setGuests((prev) =>
          prev.map((g) =>
            g.roomNumber === roomNumber ? { ...g, roomNumber: null } : g
          )
        );
        setConfirmState((s) => ({ ...s, open: false }));
        showToast(`Room ${roomNumber} cleared`);
      },
    });
  };

  const handleLoadDemoData = () => {
    const demo = createDemoData();
    setRooms(demo.rooms);
    setGuests(demo.guests);
    setDeletedRooms([]);
    showToast('Sample wedding demo data loaded');
  };

  const handleResetAll = () => {
    setConfirmState({
      open: true,
      title: 'Reset All Allocations',
      message:
        'This will clear all guest entries, room assignments, and custom room settings. You may want to export an Excel or JSON backup first.',
      confirmLabel: 'Reset Everything',
      danger: true,
      onConfirm: () => {
        setRooms(createInitialRooms());
        setGuests([]);
        setCustomCategories([]);
        setDeletedRooms([]);
        setRoughEntries([]);
        setSelectedRoomNumber(null);
        setActiveFloor('ground');
        setConfirmState((s) => ({ ...s, open: false }));
        showToast('All allocations reset');
      },
    });
  };

  const handleDownloadJsonBackup = () => {
    const backup: AppBackupData = {
      version: 1,
      exportedAt: new Date().toISOString(),
      hotelName: 'Hotel Sonar Bangla',
      rooms,
      guests,
      customCategories,
      deletedRooms,
      roughEntries,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sonar-bangla-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('JSON backup downloaded');
  };

  const handleRestoreValidatedBackup = (data: AppBackupData) => {
    setRooms(data.rooms);
    setGuests(data.guests);
    setCustomCategories(data.customCategories);
    setDeletedRooms(data.deletedRooms ?? []);
    setRoughEntries(data.roughEntries ?? []);
    setSelectedRoomNumber(null);
    showToast('Backup restored successfully');
  };

  // Rough Guest Planner Handlers
  const handleSaveRoughEntry = (data: {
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
  }) => {
    const now = Date.now();
    if (editingRoughEntry) {
      setRoughEntries((prev) =>
        prev.map((e) =>
          e.id === editingRoughEntry.id
            ? { ...e, ...data, updatedAt: now }
            : e
        )
      );
      setEditingRoughEntry(null);
      showToast(`Updated "${data.referenceName}"`);
    } else {
      const nextOrder =
        roughEntries.length > 0
          ? Math.max(...roughEntries.map((e) => e.order)) + 1
          : 0;
      const newEntry: RoughEntry = {
        id: `rough-${now}-${Math.random().toString(36).slice(2, 6)}`,
        ...data,
        status: 'not_allocated',
        allocations: [],
        order: nextOrder,
        createdAt: now,
        updatedAt: now,
      };
      setRoughEntries((prev) => [...prev, newEntry]);
      showToast(`Added "${data.referenceName}" to Rough Planner`);
    }
  };

  const handleDuplicateRoughEntry = (entry: RoughEntry) => {
    const now = Date.now();
    const nextOrder =
      roughEntries.length > 0
        ? Math.max(...roughEntries.map((e) => e.order)) + 1
        : 0;
    const copy: RoughEntry = {
      ...entry,
      id: `rough-${now}-${Math.random().toString(36).slice(2, 6)}`,
      referenceName: `${entry.referenceName} (Copy)`,
      status: 'not_allocated',
      allocations: [],
      order: nextOrder,
      createdAt: now,
      updatedAt: now,
    };
    setRoughEntries((prev) => [...prev, copy]);
    showToast(`Duplicated "${entry.referenceName}"`);
  };

  const handleDeleteRoughEntry = (entry: RoughEntry) => {
    setConfirmState({
      open: true,
      title: 'Delete Planning Entry',
      message: `Remove "${entry.referenceName}" from the Rough Guest Planner? Any guests already confirmed in real rooms will remain untouched.`,
      confirmLabel: 'Delete Entry',
      danger: true,
      onConfirm: () => {
        setRoughEntries((prev) => prev.filter((e) => e.id !== entry.id));
        setConfirmState((s) => ({ ...s, open: false }));
        showToast(`Deleted "${entry.referenceName}"`);
      },
    });
  };

  const handleReorderRoughEntry = (entryId: string, direction: 'up' | 'down') => {
    setRoughEntries((prev) => {
      const sorted = [...prev].sort((a, b) => a.order - b.order);
      const idx = sorted.findIndex((e) => e.id === entryId);
      if (idx === -1) return prev;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= sorted.length) return prev;
      const tempOrder = sorted[idx].order;
      sorted[idx] = { ...sorted[idx], order: sorted[swapIdx].order };
      sorted[swapIdx] = { ...sorted[swapIdx], order: tempOrder };
      return sorted;
    });
  };

  const confirmAllocationSplits = (
    entry: RoughEntry,
    splits: ManualRoomSplit[],
    existingGuests: Guest[],
    existingRooms: Record<string, RoomConfig>
  ): {
    newGuests: Guest[];
    roomUpdates: Record<string, Partial<RoomConfig>>;
    updatedEntry: RoughEntry;
  } => {
    const now = Date.now();
    const existingNamesLower = new Set(
      existingGuests.map((g) => g.fullName.trim().toLowerCase())
    );

    // Build ordered pool of names: Room Head first, then otherGuestNames
    const alreadyAssignedNames = new Set(
      entry.allocations.flatMap((a) => a.assignedNames.map((n) => n.toLowerCase()))
    );
    const pendingNamedList: { name: string; isHead: boolean }[] = [];
    if (
      entry.roomHeadName.trim() &&
      !alreadyAssignedNames.has(entry.roomHeadName.trim().toLowerCase())
    ) {
      pendingNamedList.push({ name: entry.roomHeadName.trim(), isHead: true });
    }
    for (const n of entry.otherGuestNames) {
      if (n.trim() && !alreadyAssignedNames.has(n.trim().toLowerCase())) {
        pendingNamedList.push({ name: n.trim(), isHead: false });
      }
    }

    let nameCursor = 0;
    const newGuests: Guest[] = [];
    const roomUpdates: Record<string, Partial<RoomConfig>> = {};
    const newAllocRecords = [...entry.allocations];

    for (const split of splits) {
      const targetRoom = existingRooms[split.roomNumber];
      if (!targetRoom) continue;

      if (split.extraCotsUsed > 0) {
        const currentExtra = Math.max(0, targetRoom.extraCots || 0);
        const maxExtra = Math.max(0, targetRoom.maxExtraCots ?? 2);
        roomUpdates[split.roomNumber] = {
          extraCots: Math.min(maxExtra, currentExtra + split.extraCotsUsed),
        };
      }

      const assignedNamesHere: string[] = [];
      let countRemaining = split.assignedCount;

      while (countRemaining > 0 && nameCursor < pendingNamedList.length) {
        const person = pendingNamedList[nameCursor++];
        assignedNamesHere.push(person.name);
        if (!existingNamesLower.has(person.name.toLowerCase())) {
          existingNamesLower.add(person.name.toLowerCase());
          newGuests.push({
            id: `g-${now}-${Math.random().toString(36).slice(2, 7)}`,
            fullName: person.name,
            mobile: '',
            accompanyingCount: 0,
            side: entry.side,
            notes: entry.notes
              ? `${entry.referenceName}: ${entry.notes}`
              : `From Rough Planner: ${entry.referenceName}`,
            roomNumber: split.roomNumber,
            createdAt: now,
            isRoomHead: person.isHead,
            sourceRoughEntryId: entry.id,
          });
        }
        countRemaining--;
      }

      // If headcount is larger than listed names (incomplete list), add a single grouped placeholder
      if (countRemaining > 0) {
        const placeholderName = `${entry.referenceName} Guest`;
        assignedNamesHere.push(`${placeholderName} (${countRemaining})`);
        newGuests.push({
          id: `g-${now}-${Math.random().toString(36).slice(2, 7)}`,
          fullName: placeholderName,
          mobile: '',
          accompanyingCount: Math.max(0, countRemaining - 1),
          side: entry.side,
          notes: entry.notes
            ? `${entry.referenceName}: ${entry.notes}`
            : `From Rough Planner: ${entry.referenceName}`,
          roomNumber: split.roomNumber,
          createdAt: now,
          isRoomHead: assignedNamesHere.length === 1 && !entry.roomHeadName,
          sourceRoughEntryId: entry.id,
        });
      }

      newAllocRecords.push({
        roomNumber: split.roomNumber,
        assignedCount: split.assignedCount,
        extraCotsUsed: split.extraCotsUsed,
        assignedNames: assignedNamesHere,
        confirmedAt: now,
      });
    }

    const totalAssignedNow = newAllocRecords.reduce(
      (s, a) => s + a.assignedCount,
      0
    );

    const updatedEntry: RoughEntry = {
      ...entry,
      allocations: newAllocRecords,
      status:
        totalAssignedNow >= entry.estimatedHeadcount
          ? 'allocated'
          : 'partially_allocated',
      updatedAt: now,
    };

    return { newGuests, roomUpdates, updatedEntry };
  };

  const handleConfirmManualAllocation = (
    entry: RoughEntry,
    splits: ManualRoomSplit[]
  ) => {
    const { newGuests, roomUpdates, updatedEntry } = confirmAllocationSplits(
      entry,
      splits,
      guests,
      rooms
    );

    if (newGuests.length > 0) {
      setGuests((prev) => [...newGuests, ...prev]);
    }
    if (Object.keys(roomUpdates).length > 0) {
      setRooms((prev) => {
        const next = { ...prev };
        for (const [rn, upd] of Object.entries(roomUpdates)) {
          if (next[rn]) next[rn] = { ...next[rn], ...upd };
        }
        return next;
      });
    }
    setRoughEntries((prev) =>
      prev.map((e) => (e.id === updatedEntry.id ? updatedEntry : e))
    );
    showToast(
      `Confirmed allocation for "${entry.referenceName}" into ${splits
        .map((s) => `Room ${s.roomNumber}`)
        .join(', ')}`
    );
  };

  const handleApplyAutoSuggestions = (suggestions: AutoSuggestion[]) => {
    let runningGuests = [...guests];
    let runningRooms = { ...rooms };
    const updatedMap = new Map<string, RoughEntry>();
    let appliedCount = 0;

    for (const s of suggestions) {
      if (s.status === 'accepted' && s.suggestedRoomNumber) {
        const alreadyAssigned = s.entry.allocations.reduce(
          (sum, a) => sum + a.assignedCount,
          0
        );
        const needed = Math.max(1, s.entry.estimatedHeadcount - alreadyAssigned);
        const { newGuests, roomUpdates, updatedEntry } = confirmAllocationSplits(
          s.entry,
          [
            {
              roomNumber: s.suggestedRoomNumber,
              assignedCount: needed,
              extraCotsUsed: s.extraCotsUsed,
            },
          ],
          runningGuests,
          runningRooms
        );
        runningGuests = [...newGuests, ...runningGuests];
        for (const [rn, upd] of Object.entries(roomUpdates)) {
          if (runningRooms[rn]) {
            runningRooms[rn] = { ...runningRooms[rn], ...upd };
          }
        }
        updatedMap.set(updatedEntry.id, updatedEntry);
        appliedCount++;
      } else if (s.status === 'needs_review') {
        updatedMap.set(s.entry.id, {
          ...s.entry,
          status: 'needs_review',
          updatedAt: Date.now(),
        });
      }
    }

    setGuests(runningGuests);
    setRooms(runningRooms);
    setRoughEntries((prev) => prev.map((e) => updatedMap.get(e.id) ?? e));
    showToast(
      `Applied ${appliedCount} automatic room ${
        appliedCount === 1 ? 'allocation' : 'allocations'
      }`
    );
  };

  const openRoomByNumber = (roomNumber: string) => {
    const room = rooms[roomNumber];
    if (room) {
      setActiveFloor(room.floor);
      setSelectedRoomNumber(roomNumber);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F2421]">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#E5DEC9] bg-[#FFFDF9]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1F513F] text-[#F4E7C5] shadow-sm">
              <Hotel className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#1F2421]">
                  Hotel Sonar Bangla
                </h1>
                <span
                  className={`hidden rounded-full border px-2.5 py-0.5 text-[11px] font-medium sm:inline-flex items-center gap-1 ${
                    saveIndicator === 'error'
                      ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                      : 'border-[#E5DEC9] bg-[#F8F4EC] text-[#6F6A61]'
                  }`}
                  title={storageError ?? 'All changes are saved automatically in your browser'}
                >
                  {saveIndicator === 'error' ? (
                    <AlertTriangle className="h-3 w-3 text-[#DC2626]" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3 text-[#1F513F]" />
                  )}
                  {saveIndicator === 'saving'
                    ? 'Saving...'
                    : saveIndicator === 'error'
                    ? 'Save failed'
                    : 'Saved locally'}
                </span>
              </div>
              <p className="text-xs font-medium text-[#7A7367]">
                Wedding Room Allocation & Guest Management
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {guests.length === 0 && (
              <button
                type="button"
                onClick={handleLoadDemoData}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD4C3] bg-white px-3 py-2 text-xs font-semibold text-[#57524A] hover:bg-[#F8F4EC] transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#C69C46]" />
                Load Demo Data
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowBackupModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD4C3] bg-white px-3.5 py-2 text-xs font-semibold text-[#4A463F] hover:bg-[#F8F4EC] transition-colors"
              title="Backup, Restore & Storage Settings"
            >
              <Database className="h-3.5 w-3.5 text-[#1F513F]" />
              Backup & Settings
            </button>

            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1F513F] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#173E30] transition-colors"
            >
              <FileSpreadsheet className="h-4 w-4 text-[#E6C77A]" />
              Export Data
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Dashboard Stats */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-[#7A7367]">
              <span>Total Rooms</span>
              <BedDouble className="h-4 w-4 text-[#8C8375]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-[#1F2421]">
              {stats.totalRooms}
            </div>
            <div className="mt-0.5 text-[11px] text-[#7A7367]">
              {stats.blockedRooms > 0
                ? `${stats.blockedRooms} blocked`
                : 'Across 4 floors'}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-[#7A7367]">
              <span>Occupied Rooms</span>
              <span className="h-2.5 w-2.5 rounded-full bg-[#7A2E3B]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-[#7A2E3B]">
              {stats.occupiedRooms}
            </div>
            <div className="mt-0.5 text-[11px] text-[#7A7367]">
              {stats.fullRooms} full · {stats.partialRooms} partial
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-[#7A7367]">
              <span>Available Rooms</span>
              <span className="h-2.5 w-2.5 rounded-full bg-[#2E7D5B]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-[#1F513F]">
              {stats.availableRooms}
            </div>
            <div className="mt-0.5 text-[11px] text-[#7A7367]">Ready to assign</div>
          </div>

          <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-[#7A7367]">
              <span>Guests Allocated</span>
              <Users className="h-4 w-4 text-[#C69C46]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-[#1F2421]">
              {stats.totalGuestsAllocated}
            </div>
            <div className="mt-0.5 text-[11px] text-[#7A7367]">
              {stats.unallocatedCount > 0
                ? `${stats.unallocatedCount} unallocated`
                : 'All guests placed'}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('bride')}
            className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-4 text-left shadow-sm hover:border-[#9D174D]/40 transition-colors"
          >
            <div className="flex items-center justify-between text-xs font-medium text-[#831843]">
              <span>Bride's Side</span>
              <Heart className="h-4 w-4 text-[#9D174D]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-[#1F2421]">
              {stats.brideRoomsCount}{' '}
              <span className="text-xs font-medium text-[#7A7367]">rooms</span>
            </div>
            <div className="mt-0.5 text-[11px] text-[#7A7367]">
              {stats.brideHeadcount} total guests
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('groom')}
            className="rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-4 text-left shadow-sm hover:border-[#1E40AF]/40 transition-colors"
          >
            <div className="flex items-center justify-between text-xs font-medium text-[#1E3A8A]">
              <span>Groom's Side</span>
              <Heart className="h-4 w-4 text-[#1E40AF]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-[#1F2421]">
              {stats.groomRoomsCount}{' '}
              <span className="text-xs font-medium text-[#7A7367]">rooms</span>
            </div>
            <div className="mt-0.5 text-[11px] text-[#7A7367]">
              {stats.groomHeadcount} total guests
            </div>
          </button>
        </section>

        {/* Visual Allocation Bar & Quick Search */}
        <section className="flex flex-col gap-3 rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-[#57524A]">
              <span>Room Allocation Progress</span>
              <span>
                {stats.occupiedRooms} of {stats.totalRooms - stats.blockedRooms}{' '}
                bookable rooms used
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#EFE9DD]">
              <div
                style={{
                  width: `${(stats.fullRooms / stats.totalRooms) * 100}%`,
                }}
                className="bg-[#7A2E3B] transition-all duration-300"
                title={`Occupied: ${stats.fullRooms}`}
              />
              <div
                style={{
                  width: `${(stats.partialRooms / stats.totalRooms) * 100}%`,
                }}
                className="bg-[#C69C46] transition-all duration-300"
                title={`Partially Allocated: ${stats.partialRooms}`}
              />
              <div
                style={{
                  width: `${(stats.availableRooms / stats.totalRooms) * 100}%`,
                }}
                className="bg-[#2E7D5B]/75 transition-all duration-300"
                title={`Available: ${stats.availableRooms}`}
              />
            </div>
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8375]" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Quick search room, guest, or side..."
              className="w-full rounded-xl border border-[#DDD4C3] bg-[#FAF7F2] py-2 pl-9 pr-8 text-sm focus:border-[#1F513F] focus:bg-white focus:outline-none"
            />
            {globalSearch && (
              <button
                type="button"
                onClick={() => setGlobalSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#8C8375] hover:text-[#1F2421]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </section>

        {/* Primary View Tabs */}
        <nav className="flex flex-wrap items-center gap-2 border-b border-[#E5DEC9] pb-3">
          {(
            [
              { id: 'floorplan', label: 'Floor Plan' },
              {
                id: 'all_rooms',
                label: `All Rooms (${stats.totalRooms})`,
              },
              {
                id: 'rough_planner',
                label: `Rough Guest Planner (${roughEntries.length})`,
              },
              {
                id: 'bride',
                label: `Bride's Side (${stats.brideHeadcount})`,
              },
              {
                id: 'groom',
                label: `Groom's Side (${stats.groomHeadcount})`,
              },
              {
                id: 'all_guests',
                label: `All Guests (${guests.length})`,
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                  active
                    ? 'bg-[#1F2421] text-[#FAF7F2] shadow-sm'
                    : 'bg-white text-[#57524A] border border-[#E5DEC9] hover:bg-[#F2ECE1]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Active View */}
        {activeTab === 'floorplan' && (
          <FloorPlanView
            activeFloor={activeFloor}
            onSelectFloor={setActiveFloor}
            rooms={rooms}
            guests={guests}
            selectedRoomNumber={selectedRoomNumber}
            onSelectRoom={(rn) => setSelectedRoomNumber(rn)}
            onOpenAddRoom={() => setShowAddRoomModal(true)}
            searchQuery={globalSearch}
          />
        )}

        {activeTab === 'all_rooms' && (
          <AllRoomsView
            rooms={rooms}
            guests={guests}
            selectedRoomNumber={selectedRoomNumber}
            onSelectRoom={(rn) => setSelectedRoomNumber(rn)}
            onOpenAddRoom={() => setShowAddRoomModal(true)}
          />
        )}

        {activeTab === 'rough_planner' && (
          <RoughPlannerView
            entries={roughEntries}
            rooms={rooms}
            guests={guests}
            customCategories={customCategories}
            onOpenNewEntry={() => {
              setEditingRoughEntry(null);
              setShowRoughEntryModal(true);
            }}
            onEditEntry={(entry) => {
              setEditingRoughEntry(entry);
              setShowRoughEntryModal(true);
            }}
            onDuplicateEntry={handleDuplicateRoughEntry}
            onDeleteEntry={handleDeleteRoughEntry}
            onReorderEntry={handleReorderRoughEntry}
            onManualAllocate={(entry) => setManualAllocateEntry(entry)}
            onOpenAutoAllocate={() => setShowAutoAllocateModal(true)}
            onOpenRoom={openRoomByNumber}
          />
        )}

        {activeTab === 'bride' && (
          <GuestDirectoryView
            mode="bride"
            rooms={rooms}
            guests={guests}
            onAddGuest={handleAddGuest}
            onUpdateGuest={handleUpdateGuest}
            onUnassignGuest={handleUnassignGuest}
            onRequestDeleteGuest={handleRequestDeleteGuest}
            onOpenRoom={openRoomByNumber}
          />
        )}

        {activeTab === 'groom' && (
          <GuestDirectoryView
            mode="groom"
            rooms={rooms}
            guests={guests}
            onAddGuest={handleAddGuest}
            onUpdateGuest={handleUpdateGuest}
            onUnassignGuest={handleUnassignGuest}
            onRequestDeleteGuest={handleRequestDeleteGuest}
            onOpenRoom={openRoomByNumber}
          />
        )}

        {activeTab === 'all_guests' && (
          <GuestDirectoryView
            mode="all"
            rooms={rooms}
            guests={guests}
            onAddGuest={handleAddGuest}
            onUpdateGuest={handleUpdateGuest}
            onUnassignGuest={handleUnassignGuest}
            onRequestDeleteGuest={handleRequestDeleteGuest}
            onOpenRoom={openRoomByNumber}
          />
        )}
      </main>

      {/* Room Side Panel */}
      <RoomDrawer
        room={selectedRoom}
        roomGuests={selectedRoomGuests}
        unallocatedGuests={unallocatedGuests}
        allRoomNumbers={allRoomNumbers}
        customCategories={customCategories}
        onClose={() => setSelectedRoomNumber(null)}
        onUpdateRoom={handleUpdateRoom}
        onRenameRoom={handleRenameRoom}
        onRequestDeleteRoom={handleRequestDeleteRoom}
        onAddCustomCategory={handleAddCustomCategory}
        onAddGuestToRoom={handleAddGuestToRoom}
        onAssignExistingGuest={handleAssignExistingGuest}
        onUpdateGuest={handleUpdateGuest}
        onUnassignGuest={handleUnassignGuest}
        onRequestDeleteGuest={handleRequestDeleteGuest}
        onRequestClearRoom={handleRequestClearRoom}
      />

      {/* Add Room Modal */}
      <AddRoomModal
        open={showAddRoomModal}
        defaultFloor={activeFloor}
        existingRoomNumbers={allRoomNumbers}
        customCategories={customCategories}
        onClose={() => setShowAddRoomModal(false)}
        onAddRoom={handleAddRoom}
        onAddCustomCategory={handleAddCustomCategory}
      />

      {/* Backup & Recovery Modal */}
      <BackupModal
        open={showBackupModal}
        roomCount={allRoomNumbers.length}
        guestCount={guests.length}
        lastSavedAt={lastSavedAt}
        storageError={storageError}
        onClose={() => setShowBackupModal(false)}
        onDownloadBackup={handleDownloadJsonBackup}
        onRestoreBackup={handleRestoreValidatedBackup}
        onRequestReset={handleResetAll}
      />

      {/* Customised Export Modal */}
      <ExportModal
        open={showExportModal}
        rooms={rooms}
        guests={guests}
        onClose={() => setShowExportModal(false)}
        onExportComplete={(msg) => showToast(msg)}
      />

      {/* Rough Guest Planner Modals */}
      <RoughEntryModal
        open={showRoughEntryModal}
        editingEntry={editingRoughEntry}
        customCategories={customCategories}
        onClose={() => {
          setShowRoughEntryModal(false);
          setEditingRoughEntry(null);
        }}
        onSave={handleSaveRoughEntry}
      />

      <ManualAllocateModal
        open={manualAllocateEntry !== null}
        entry={manualAllocateEntry}
        rooms={rooms}
        guests={guests}
        onClose={() => setManualAllocateEntry(null)}
        onConfirm={handleConfirmManualAllocation}
      />

      <AutoAllocateModal
        open={showAutoAllocateModal}
        entries={roughEntries}
        rooms={rooms}
        guests={guests}
        onClose={() => setShowAutoAllocateModal(false)}
        onApplySuggestions={handleApplyAutoSuggestions}
      />

      {/* Confirmation Modal */}
      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        danger={confirmState.danger}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
      />

      {/* Subtle Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-[#1F2421] px-4 py-2.5 text-sm font-medium text-[#FAF7F2] shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-[#C69C46]" />
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
