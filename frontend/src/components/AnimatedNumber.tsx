"use client";

import { useEffect, useRef, useState } from "react";
import { formatBRL } from "@/lib/format";

interface AnimatedNumberProps {
  value: number;
  currency?: boolean;
  durationMs?: number;
  className?: string;
}

/**
 * Smoothly animates numeric KPI values from the previous value to the target.
 */
export function AnimatedNumber({
  value,
  currency = false,
  durationMs = 550,
  className = "",
}: AnimatedNumberProps) {
  const [animatedValue, setAnimatedValue] = useState(value);
  const previousRef = useRef(value);
  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    const startValue = previousRef.current;
    previousRef.current = value;

    if (prefersReducedMotion || startValue === value) {
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startValue + (value - startValue) * eased;
      setAnimatedValue(progress >= 1 ? value : next);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, durationMs, prefersReducedMotion]);

  const shown = prefersReducedMotion ? value : animatedValue;

  return (
    <span className={className}>
      {currency ? formatBRL(shown) : Math.round(shown)}
    </span>
  );
}
