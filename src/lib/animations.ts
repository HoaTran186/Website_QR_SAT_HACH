"use client";

import { animate, stagger } from "animejs";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Staggered fade + slide-up entrance for cards, KPI tiles, or sections.
 */
export function animateEntrance(
  targets: string | Element | Element[] | NodeListOf<Element> | null,
  options?: { delayStep?: number; duration?: number; y?: number }
) {
  if (!targets || prefersReducedMotion()) return;
  const { delayStep = 55, duration = 520, y = 16 } = options || {};
  animate(targets, {
    opacity: [0, 1],
    translateY: [y, 0],
    duration,
    delay: stagger(delayStep),
    ease: "outExpo",
  });
}

/**
 * Crisp scale + fade pop animation for QR code switches, badges, or modals.
 */
export function animatePop(
  target: string | Element | null,
  options?: { duration?: number; fromScale?: number }
) {
  if (!target || prefersReducedMotion()) return;
  const { duration = 340, fromScale = 0.94 } = options || {};
  animate(target, {
    opacity: [0.4, 1],
    scale: [fromScale, 1],
    duration,
    ease: "outBack(1.3)",
  });
}

/**
 * Subtle horizontal shake for invalid search or failed login.
 */
export function animateShake(target: string | Element | null) {
  if (!target || prefersReducedMotion()) return;
  animate(target, {
    translateX: [0, -8, 8, -6, 6, -3, 3, 0],
    duration: 420,
    ease: "inOutSine",
  });
}

/**
 * Smooth number count-up animation for KPI counters.
 */
export function animateCountUp(
  element: HTMLElement | null,
  endValue: number,
  options?: { duration?: number; suffix?: string }
) {
  if (!element) return;
  const { duration = 700, suffix = "" } = options || {};
  if (prefersReducedMotion() || endValue === 0) {
    element.textContent = `${endValue.toLocaleString("vi-VN")}${suffix}`;
    return;
  }
  const counter = { val: 0 };
  animate(counter, {
    val: endValue,
    duration,
    ease: "outExpo",
    onUpdate: () => {
      element.textContent = `${Math.round(counter.val).toLocaleString("vi-VN")}${suffix}`;
    },
  });
}
