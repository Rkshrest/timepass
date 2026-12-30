import { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  FileSpreadsheet,
  FileText,
  Square,
  X,
} from 'lucide-react';
import { FLOOR_OPTIONS, getFloorName } from '../data/floorPlan';
import { FamilySide, FloorId, Guest, RoomConfig } from '../types';
import {
  buildExportSheets,
  EXPORT_CATEGORIES,
  ExportCategoryId,
  ExportOptions,
  getExportFilename,
  runCustomExport,
} from '../utils/excelExport';

interface ExportModalProps {
  open: boolean;
  rooms: Record<string, RoomConfig>;
  guests: Guest[];
  onClose: () => void;
  onExportComplete: (message: string) => void;
}

const DEFAULT_SELECTED: ExportCategoryId[] = [
  'complete_allocation',
  'bride_guests',
  'groom_guests',
  'unallocated_guests',
  'room_summary',
];

export function ExportModal({
  open,
  rooms,
  guests,
  onClose,
  onExportComplete,
}: ExportModalProps) {
  const [selectedCategories, setSelectedCategories] =
    useState<ExportCategoryId[]>(DEFAULT_SELECTED);
  const [side, setSide] = useState<'all' | FamilySide>('all');
  const [floor, setFloor] = useState<'all' | FloorId>('all');
  const [format, setFormat] = useState<'xlsx' | 'csv'>('xlsx');

  const hasCustomFloor = useMemo(
    () => Object.values(rooms).some((r) => r.floor === 'custom'),
    [rooms]
  );

  const visibleFloors = useMemo(
    () => FLOOR_OPTIONS.filter((f) => f.id !== 'custom' || hasCustomFloor),
    [hasCustomFloor]
  );

  const options: ExportOptions = useMemo(
    () => ({
      categories: selectedCategories,
      side,
      floor,
      format,
    }),
    [selectedCategories, side, floor, format]
  );

  const previewSheets = useMemo(
    () => buildExportSheets(rooms, guests, options),
    [rooms, guests, options]
  );

  const totalRecords = useMemo(
    () => previewSheets.reduce((sum, s) => sum + s.rows.length, 0),
    [previewSheets]
  );

  const filename = useMemo(() => getExportFilename(options), [options]);

  if (!open) return null;

  const toggleCategory = (id: ExportCategoryId) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const selectAll = () => {
    setSelectedCategories(EXPORT_CATEGORIES.map((c) => c.id));
  };

  const clearAll = () => {
    setSelectedCategories([]);
  };

  const handleDownload = () => {
    const result = runCustomExport(rooms, guests, options);
    if (result.exportedSheets === 0) {
      onExportComplete('No matching records to export for the selected filters.');
      return;
    }
    onExportComplete(
      `Exported ${result.totalRows} records across ${result.exportedSheets} ${
        result.exportedSheets === 1 ? 'sheet' : 'sheets'
      }`
    );
    onClose();
  };

  const sideLabel =
    side === 'all'
      ? 'All Sides'
      : side === 'bride'
      ? "Bride's Side"
      : "Groom's Side";
  const floorLabel = floor === 'all' ? 'All Floors' : getFloorName(floor);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 backdrop-blur-[2px] p-4">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-2xl border border-[#E5DEC9] bg-[#FFFDF9] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EAE2D3] bg-[#F8F4EC] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1F513F] text-[#E6C77A]">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold text-[#1F2421]">
                Export Wedding Data
              </h3>
              <p className="text-xs text-[#6F6A61]">
                Choose exactly which sheets, family side, floor & format to export
              </p>
            </div>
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* A. Choose what to export */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#6F6A61]">
                1. Choose What to Export
              </h4>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={selectAll}
                  className="font-semibold text-[#1F513F] hover:underline"
                >
                  Select All
                </button>
                <span className="text-[#CFC5B4]">·</span>
                <button
                  type="button"
                  onClick={clearAll}
                  className="font-semibold text-[#7A2E3B] hover:underline"
                >
                  Clear All
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {EXPORT_CATEGORIES.map((cat) => {
                const checked = selectedCategories.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategory(cat.id)}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all ${
                      checked
                        ? 'border-[#1F513F] bg-[#EDF6F1]/70 text-[#1F2421]'
                        : 'border-[#E5DEC9] bg-white text-[#57524A] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#1F513F]" />
                    ) : (
                      <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#B0A89B]" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold">{cat.label}</div>
                      <div className="mt-0.5 text-[11px] leading-snug text-[#7A7367]">
                        {cat.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* B, C, D: Side, Floor & Format */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {/* Family Side */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#6F6A61]">
                2. Family Side
              </label>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#F8F4EC] p-1">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'bride', label: 'Bride' },
                    { id: 'groom', label: 'Groom' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSide(item.id)}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition-all ${
                      side === item.id
                        ? 'bg-[#1F513F] text-white shadow-sm'
                        : 'text-[#57524A] hover:bg-white/60'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Floor */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#6F6A61]">
                3. Floor Filter
              </label>
              <select
                value={floor}
                onChange={(e) => setFloor(e.target.value as 'all' | FloorId)}
                className="w-full rounded-xl border border-[#DDD4C3] bg-white px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F513F] focus:outline-none"
              >
                <option value="all">All Floors</option>
                {visibleFloors.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Format */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#6F6A61]">
                4. File Format
              </label>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#F8F4EC] p-1">
                <button
                  type="button"
                  onClick={() => setFormat('xlsx')}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition-all ${
                    format === 'xlsx'
                      ? 'bg-[#1F513F] text-white shadow-sm'
                      : 'text-[#57524A] hover:bg-white/60'
                  }`}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Excel (.xlsx)
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('csv')}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition-all ${
                    format === 'csv'
                      ? 'bg-[#1F513F] text-white shadow-sm'
                      : 'text-[#57524A] hover:bg-white/60'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  CSV (.csv)
                </button>
              </div>
            </div>
          </section>

          {/* E. Live Export Preview */}
          <section className="rounded-2xl border border-[#E5DEC9] bg-[#FAF7F2] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#6F6A61]">
                Export Preview
              </h4>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#1F2421] border border-[#E5DEC9]">
                {filename}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <div className="rounded-xl bg-white p-2.5 border border-[#EAE2D3]">
                <div className="text-[11px] text-[#7A7367]">Categories</div>
                <div className="font-semibold text-[#1F2421]">
                  {selectedCategories.length} selected
                </div>
              </div>
              <div className="rounded-xl bg-white p-2.5 border border-[#EAE2D3]">
                <div className="text-[11px] text-[#7A7367]">Family Side</div>
                <div className="font-semibold text-[#1F2421]">{sideLabel}</div>
              </div>
              <div className="rounded-xl bg-white p-2.5 border border-[#EAE2D3]">
                <div className="text-[11px] text-[#7A7367]">Floor</div>
                <div className="font-semibold text-[#1F2421]">{floorLabel}</div>
              </div>
              <div className="rounded-xl bg-white p-2.5 border border-[#EAE2D3]">
                <div className="text-[11px] text-[#7A7367]">Est. Records</div>
                <div className="font-semibold text-[#1F513F]">
                  {totalRecords} rows ({previewSheets.length}{' '}
                  {previewSheets.length === 1 ? 'sheet' : 'sheets'})
                </div>
              </div>
            </div>

            {previewSheets.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {previewSheets.map((s) => (
                  <span
                    key={s.id}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-medium text-[#4A463F] border border-[#E5DEC9]"
                  >
                    <span>{s.sheetName}</span>
                    <span className="rounded bg-[#F2ECE1] px-1.5 py-0.2 text-[10px] font-bold text-[#1F513F]">
                      {s.rows.length}
                    </span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#8A661B]">
                No matching records for the current selection. Select at least one
                category with data to download.
              </p>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#EAE2D3] bg-[#F8F4EC] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#DDD4C3] bg-white px-4 py-2 text-sm font-medium text-[#4A463F] hover:bg-[#FAF7F2]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={previewSheets.length === 0}
            onClick={handleDownload}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1F513F] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#173E30] disabled:opacity-45 transition-colors"
          >
            <Download className="h-4 w-4 text-[#E6C77A]" />
            Download Export
          </button>
        </div>
      </div>
    </div>
  );
}
