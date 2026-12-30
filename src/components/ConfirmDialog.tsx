import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#FFFDF9] border border-[#E5DEC9] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                danger ? 'bg-[#7A2E3B]/10 text-[#7A2E3B]' : 'bg-[#C69C46]/15 text-[#9A7422]'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-semibold text-[#1F2421]">{title}</h3>
          </div>
          <button
            onClick={onCancel}
            className="rounded-lg p-1.5 text-[#6F6A61] hover:bg-[#F3EDE2] hover:text-[#1F2421] transition-colors"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="px-6 pb-6 text-sm leading-relaxed text-[#57524A]">{message}</p>

        <div className="flex items-center justify-end gap-2.5 bg-[#F6F1E7] px-6 py-3.5 border-t border-[#EAE2D3]">
          <button
            onClick={onCancel}
            className="rounded-xl border border-[#DDD4C3] bg-white px-4 py-2 text-sm font-medium text-[#4A463F] hover:bg-[#FAF7F2] transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors ${
              danger
                ? 'bg-[#7A2E3B] hover:bg-[#64232E]'
                : 'bg-[#1F513F] hover:bg-[#173E30]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
