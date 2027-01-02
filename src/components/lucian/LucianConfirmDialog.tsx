"use client";

/* Lucian UX/UI Prompt #436 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#436 */
import React, { useEffect, useId, useState } from "react";

interface LucianConfirmDialogProps {
  open: boolean;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function LucianConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Xác nhận",
  cancelLabel = "Hủy bỏ",
  onConfirm,
  onCancel,
}: LucianConfirmDialogProps) {
  const uid = useId();
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    if (!open) {
      setAnimating(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !animating) {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, animating, onCancel]);

  if (!open) return null;

  const handleConfirm = () => {
    if (animating) return;
    setAnimating(true);
    setTimeout(() => {
      setAnimating(false);
      onConfirm();
    }, 520);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => !animating && onCancel()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${uid}-title`}
        aria-describedby={`${uid}-desc`}
        className={`u436-d ${animating ? "is-del" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="u436-ic mb-4" aria-hidden="true">
          <svg viewBox="0 0 32 32">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <rect x="-10" y="-30" width="52" height="40.5" />
              </clipPath>
            </defs>
            <g clipPath={`url(#${uid}-clip)`}>
              <g className="doc">
                <path d="M12.5 -1.5h5l3 3v8h-8z" />
                <path d="M14.5 3.5h3.5M14.5 6h3.5" strokeWidth="1.2" />
              </g>
            </g>
            <g className="lid">
              <path d="M5.5 9.5h21" />
              <path d="M12.5 9V7a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 19.5 7v2" />
            </g>
            <g className="bd">
              <path d="M8 10.5l1.3 14.6a2.4 2.4 0 0 0 2.4 2.2h8.6a2.4 2.4 0 0 0 2.4-2.2L24 10.5" />
              <path d="M13.5 15v7.5M18.5 15v7.5" />
            </g>
          </svg>
        </div>
        <h3 id={`${uid}-title`} className="text-lg font-extrabold tracking-tight">
          {title}
        </h3>
        <div id={`${uid}-desc`} className="mt-2 mb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {description}
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            disabled={animating}
            onClick={onCancel}
            className="flex-1 h-11 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={animating}
            onClick={handleConfirm}
            className="flex-1 h-11 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-sm transition-all active:scale-[0.97] disabled:opacity-80 cursor-pointer"
          >
            {animating ? "Đang xử lý..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
