"use client";

/* Lucian UX/UI Prompt #416 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#416 */
import React, { useEffect, useRef } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export interface NavTabItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

interface LucianNavTabsProps {
  items: NavTabItem[];
  activeHref: string;
}

export function LucianNavTabs({ items, activeHref }: LucianNavTabsProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const prevIndexRef = useRef<number>(-1);

  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.href === activeHref)
  );

  useEffect(() => {
    const list = listRef.current;
    const thumb = thumbRef.current;
    if (!list || !thumb) return;

    const updateThumb = (instant: boolean) => {
      const links = list.querySelectorAll<HTMLElement>("[data-nav-tab]");
      const activeEl = links[activeIndex];
      if (!activeEl) return;

      const dir = prevIndexRef.current === -1 ? 1 : activeIndex >= prevIndexRef.current ? 1 : -1;
      const w = list.clientWidth;

      if (instant) {
        thumb.style.transition = "none";
      } else {
        thumb.style.transition = "";
      }
      thumb.style.setProperty("--tl", dir > 0 ? "0.52s" : "0.32s");
      thumb.style.setProperty("--tr", dir > 0 ? "0.32s" : "0.52s");
      thumb.style.setProperty("--l", `${activeEl.offsetLeft}px`);
      thumb.style.setProperty("--r", `${w - activeEl.offsetLeft - activeEl.offsetWidth}px`);

      if (instant) {
        void thumb.offsetWidth;
        thumb.style.transition = "";
      }
      prevIndexRef.current = activeIndex;
    };

    updateThumb(prevIndexRef.current === -1);
    const onResize = () => updateThumb(true);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [activeIndex, items.length]);

  return (
    <div ref={listRef} className="u416-tl" role="navigation" aria-label="Điều hướng chính">
      <span ref={thumbRef} className="u416-th" aria-hidden="true" />
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.href === activeHref;
        return (
          <Link
            key={item.href}
            href={item.href}
            data-nav-tab
            className={`relative z-10 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[10px] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              active ? "text-[#0b2f5e]" : "text-sky-100 hover:text-white"
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
