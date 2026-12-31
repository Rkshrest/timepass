import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { AppBackupData } from '../types';
import { isIndexedDBSupported, validateBackupData } from '../utils/storage';

interface BackupModalProps {
  open: boolean;
  roomCount: number;
  guestCount: number;
  lastSavedAt: string | null;
  storageError: string | null;
  onClose: () => void;
  onDownloadBackup: () => void;
  onRestoreBackup: (data: AppBackupData) => void;
  onRequestReset: () => void;
}

export function BackupModal({
  open,
  roomCount,
  guestCount,
  lastSavedAt,
  storageError,
  onClose,
  onDownloadBackup,
  onRestoreBackup,
  onRequestReset,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<{
    data: AppBackupData;
    summary: {
      roomCount: number;
      guestCount: number;
      roughCount: number;
      exportedAt: string;
    };
  } | null>(null);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const result = validateBackupData(String(reader.result));
      if (!result.valid) {
        setRestoreError(result.error);
        setPendingRestore(null);
      } else {
        setPendingRestore({ data: result.data, summary: result.summary });
      }
    };
    reader.onerror = () => {
      setRestoreError('Failed to read the selected file.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EAE2D3] bg-[#F8F4EC] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1F513F]/10 text-[#1F513F]">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold text-[#1F2421]">
                Backup & Recovery
              </h3>
              <p className="text-xs text-[#6F6A61]">
                Local storage status, JSON backup & data restore
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPendingRestore(null);
              setRestoreError(null);
              onClose();
            }}
            className="rounded-lg p-1.5 text-[#6F6A61] hover:bg-[#EAE2D3]/70"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[80vh] overflow-y-auto p-6 space-y-5">
          {/* Storage Status */}
          <div className="rounded-2xl border border-[#EAE2D3] bg-[#FAF7F2] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6F6A61]">
                <HardDrive className="h-3.5 w-3.5 text-[#1F513F]" />
                Local Storage Status
              </span>
              {storageError ? (
                <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#991B1B]">
                  Storage Error
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EDF6F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F513F]">
                  <CheckCircle2 className="h-3 w-3" />
                  Active & Autosaving
                </span>
              )}
            </div>

            {storageError && (
              <p className="rounded-xl bg-[#FEF2F2] p-2.5 text-xs text-[#991B1B]">
                {storageError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs text-[#57524A]">
              <div className="rounded-xl bg-white px-3 py-2 border border-[#EAE2D3]">
                <div className="text-[11px] text-[#7A7367]">Saved Data</div>
                <div className="font-semibold text-[#1F2421]">
                  {roomCount} rooms · {guestCount} guests
                </div>
              </div>
              <div className="rounded-xl bg-white px-3 py-2 border border-[#EAE2D3]">
                <div className="text-[11px] text-[#7A7367]">IndexedDB Mirror</div>
                <div className="font-semibold text-[#1F2421]">
                  {isIndexedDBSupported() ? 'Enabled (Synced)' : 'Unavailable'}
                </div>
              </div>
            </div>

            {lastSavedAt && (
              <p className="text-[11px] text-[#7A7367]">
                Last saved: {new Date(lastSavedAt).toLocaleString()}
              </p>
            )}
          </div>

          {/* Download & Restore */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={onDownloadBackup}
              className="flex flex-col items-start gap-1.5 rounded-2xl border border-[#DDD4C3] bg-white p-4 text-left hover:border-[#1F513F] hover:bg-[#FAF7F2] transition-colors"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1F2421]">
                <Download className="h-4 w-4 text-[#1F513F]" />
                Download Backup
              </div>
              <p className="text-xs text-[#6F6A61]">
                Save all rooms, guests & settings as a `.json` file.
              </p>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-start gap-1.5 rounded-2xl border border-[#DDD4C3] bg-white p-4 text-left hover:border-[#C69C46] hover:bg-[#FAF7F2] transition-colors"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1F2421]">
                <Upload className="h-4 w-4 text-[#C69C46]" />
                Restore from Backup
              </div>
              <p className="text-xs text-[#6F6A61]">
                Load a previously downloaded `.json` backup file.
              </p>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {restoreError && (
            <div className="flex items-start gap-2 rounded-xl border border-[#F5B7B1] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{restoreError}</span>
            </div>
          )}

          {/* Pending Restore Confirmation */}
          {pendingRestore && (
            <div className="rounded-2xl border border-[#D9B664] bg-[#FDF6E7] p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#8A661B]" />
                <div>
                  <h4 className="text-sm font-semibold text-[#5C430D]">
                    Confirm Backup Restore
                  </h4>
                  <p className="mt-0.5 text-xs text-[#7A5912]">
                    This backup contains{' '}
                    <strong>{pendingRestore.summary.roomCount} rooms</strong>,{' '}
                    <strong>{pendingRestore.summary.guestCount} guests</strong>, and{' '}
                    <strong>{pendingRestore.summary.roughCount} rough planner entries</strong>{' '}
                    (exported{' '}
                    {new Date(pendingRestore.summary.exportedAt).toLocaleString()}).
                    Restoring will replace your current data.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingRestore(null)}
                  className="rounded-xl border border-[#DDD4C3] bg-white px-3 py-1.5 text-xs font-medium text-[#57524A]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRestoreBackup(pendingRestore.data);
                    setPendingRestore(null);
                    onClose();
                  }}
                  className="rounded-xl bg-[#1F513F] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#173E30]"
                >
                  Replace & Restore
                </button>
              </div>
            </div>
          )}

          {/* Reset Section */}
          <div className="rounded-2xl border border-[#F2D5D9] bg-[#FDF8F9] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold text-[#7A2E3B]">
                  Reset All Wedding Data
                </h4>
                <p className="mt-0.5 text-xs text-[#6F6A61]">
                  Clears all guests, assignments, and custom rooms. We recommend
                  downloading a backup before resetting.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onDownloadBackup}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD4C3] bg-white px-3 py-1.5 text-xs font-semibold text-[#4A463F] hover:bg-[#FAF7F2]"
              >
                <Download className="h-3.5 w-3.5" />
                Download Backup First
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestReset();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#7A2E3B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#64232E]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Everything
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
