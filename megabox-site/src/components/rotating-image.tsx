"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";

export type RotatingImageItem = {
  src: string;
  alt: string;
  label?: string;
};

const uniqueBySrc = (items: RotatingImageItem[]) => {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (!item?.src) return false;
    if (seen.has(item.src)) return false;
    seen.add(item.src);
    return true;
  });
};

const prefersReducedMotion = () => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

export function RotatingImage({
  items,
  intervalMs = 4200,
  transitionMs = 700,
  sizes,
  className = "",
  priority = false,
}: {
  items: RotatingImageItem[];
  intervalMs?: number;
  transitionMs?: number;
  sizes?: string;
  className?: string;
  priority?: boolean;
}) {
  const safeItems = useMemo(() => uniqueBySrc(items ?? []), [items]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [nextIndex, setNextIndex] = useState<number | null>(null);
  const [isFading, setIsFading] = useState(false);
  const isTransitioningRef = useRef(false);
  const timeoutRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    setCurrentIndex(0);
    setNextIndex(null);
    setIsFading(false);
    isTransitioningRef.current = false;
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }, [safeItems.length]);

  useEffect(() => {
    if (safeItems.length <= 1) return;
    if (prefersReducedMotion()) return;

    const intervalId = window.setInterval(() => {
      if (isTransitioningRef.current) return;

      const current = currentIndex;
      let next = current;
      if (safeItems.length > 1) {
        while (next === current) {
          next = Math.floor(Math.random() * safeItems.length);
        }
      }

      isTransitioningRef.current = true;
      setNextIndex(next);
      setIsFading(false);
      rafRef.current = window.requestAnimationFrame(() => {
        setIsFading(true);
        rafRef.current = null;
      });

      timeoutRef.current = window.setTimeout(() => {
        setCurrentIndex(next);
        setNextIndex(null);
        setIsFading(false);
        isTransitioningRef.current = false;
        timeoutRef.current = null;
      }, transitionMs);
    }, intervalMs);

    return () => {
      window.clearInterval(intervalId);
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      isTransitioningRef.current = false;
    };
  }, [currentIndex, intervalMs, safeItems.length, transitionMs]);

  const current = safeItems[currentIndex];
  const next = nextIndex !== null ? safeItems[nextIndex] : null;

  if (!current) return null;

  const transitionStyle = { transitionDuration: `${transitionMs}ms` };

  return (
    <>
      <Image
        src={current.src}
        alt={current.alt}
        fill
        priority={priority}
        sizes={sizes}
        style={transitionStyle}
        className={`object-cover transition-opacity ${next ? (isFading ? "opacity-0" : "opacity-100") : "opacity-100"} ${className}`}
      />
      {next ? (
        <Image
          src={next.src}
          alt={next.alt}
          fill
          sizes={sizes}
          style={transitionStyle}
          className={`object-cover transition-opacity ${isFading ? "opacity-100" : "opacity-0"} ${className}`}
        />
      ) : null}
    </>
  );
}
