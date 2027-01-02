"use client";

/* Lucian UX/UI Prompt #435 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#435 */
import React, { useState } from "react";
import { X } from "lucide-react";

export interface ToastItem {
  id: number;
  msg: string;
  type: "info" | "success" | "error";
  durationMs?: number;
}

interface LucianToastRegionProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export function LucianToastRegion({ toasts, onDismiss }: LucianToastRegionProps) {
  const [expanded, setExpanded] = useState(false);

  if (toasts.length === 0) return null;

  const visible = toasts.slice(-3);
  const n = visible.length;
  const height = expanded && n > 1 ? n * 62 + (n - 1) * 8 : 66 + (n - 1) * 10;

  return (
    <section
      className={`u435-rg ${expanded ? "is-paused" : ""}`}
      style={{ height }}
      aria-label="Thông báo"
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
    >
      {visible.map((t, k) => {
        const i = n - 1 - k; // 0 = front/newest
        const y = expanded ? -i * 66 : -i * 10;
        const s = expanded ? 1 : 1 - i * 0.05;
        const barColor =
          t.type === "success"
            ? "var(--ux-mint)"
            : t.type === "error"
              ? "var(--ux-danger)"
              : "var(--ux-accent)";

        return (
          <div
            key={t.id}
            role="status"
            className="u435-t"
            style={{
              transform: `translate3d(0, ${y}px, 0) scale(${s})`,
              zIndex: 20 - i,
              opacity: !expanded && i > 0 ? 0.88 : 1,
            }}
          >
            <span className={`u435-ic is-${t.type}`} aria-hidden="true">
              {t.type === "success" ? (
                <svg viewBox="0 0 24 24">
                  <path d="m6 12.5 4 4 8-9" />
                </svg>
              ) : t.type === "error" ? (
                <svg viewBox="0 0 24 24">
                  <path d="M12 8v5M12 16.5h.01" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24">
                  <path d="M12 11v5M12 7.5h.01" />
                </svg>
              )}
            </span>
            <span className="flex-1 min-w-0 text-[13.5px] font-semibold leading-snug break-words">
              {t.msg}
            </span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Đóng thông báo"
              className="flex-none w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <span className="u435-pb" aria-hidden="true">
              <i
                style={{
                  background: barColor,
                  animationDuration: `${t.durationMs ?? 3400}ms`,
                }}
              />
            </span>
          </div>
        );
      })}
    </section>
  );
}
