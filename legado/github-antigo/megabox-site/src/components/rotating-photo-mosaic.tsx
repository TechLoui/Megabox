"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";

export type MosaicPhotoItem = {
  src: string;
  alt: string;
  label?: string;
  kind?: "product" | "service";
};

type SlotState = {
  currentIndex: number;
  nextIndex: number | null;
  isFading: boolean;
};

const uniqueBySrc = (items: MosaicPhotoItem[]) => {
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

const pickRandomFrom = (values: number[]) =>
  values[Math.floor(Math.random() * values.length)];

const pickUniqueIndices = (pool: MosaicPhotoItem[], count: number) => {
  const indices = pool.map((_, index) => index);
  const picked: number[] = [];

  while (picked.length < count && indices.length > 0) {
    const pickAt = Math.floor(Math.random() * indices.length);
    picked.push(indices.splice(pickAt, 1)[0]!);
  }

  return picked;
};

const pickInitialSlots = (pool: MosaicPhotoItem[]) => {
  const productIndices = pool
    .map((item, index) => (item.kind === "product" ? index : -1))
    .filter((index) => index >= 0);
  const serviceIndices = pool
    .map((item, index) => (item.kind === "service" ? index : -1))
    .filter((index) => index >= 0);

  if (productIndices.length >= 2 && serviceIndices.length >= 1) {
    const pickedProducts = pickUniqueIndices(
      productIndices.map((index) => pool[index]!),
      2,
    ).map((localIndex) => productIndices[localIndex]!);
    const pickedService = pickRandomFrom(serviceIndices);
    const slots = [pickedProducts[0]!, pickedService, pickedProducts[1]!];
    // Shuffle slot order to avoid always putting service in the middle.
    for (let i = slots.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [slots[i], slots[j]] = [slots[j]!, slots[i]!];
    }
    return slots;
  }

  return pickUniqueIndices(pool, 3);
};

function MosaicTile({
  item,
  nextItem,
  isFading,
  sizes,
  heightClass,
  transitionMs,
}: {
  item: MosaicPhotoItem;
  nextItem: MosaicPhotoItem | null;
  isFading: boolean;
  sizes: string;
  heightClass: string;
  transitionMs: number;
}) {
  const transitionStyle = { transitionDuration: `${transitionMs}ms` };

  return (
    <div className="relative overflow-hidden rounded-[28px] border border-white/60 bg-white/70 shadow-xl shadow-[#2f173f]/10">
      <div className={`relative w-full ${heightClass}`}>
        <Image
          src={item.src}
          alt={item.alt}
          fill
          sizes={sizes}
          style={transitionStyle}
          className={`object-cover transition-opacity ${nextItem ? (isFading ? "opacity-0" : "opacity-100") : "opacity-100"}`}
        />
        {nextItem ? (
          <Image
            src={nextItem.src}
            alt={nextItem.alt}
            fill
            sizes={sizes}
            style={transitionStyle}
            className={`object-cover transition-opacity ${isFading ? "opacity-100" : "opacity-0"}`}
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-black/15" />
      </div>
      {item.label ? (
        <div className="absolute bottom-4 left-4 max-w-[calc(100%-2rem)] rounded-full bg-black/50 px-4 py-2 text-center text-[9px] font-semibold uppercase leading-tight tracking-[0.2em] text-white backdrop-blur sm:text-[10px] sm:tracking-[0.25em]">
          {item.label}
        </div>
      ) : null}
    </div>
  );
}

export function RotatingPhotoMosaic({
  pool,
  className = "",
  intervalMs = 3800,
  transitionMs = 700,
}: {
  pool: MosaicPhotoItem[];
  className?: string;
  intervalMs?: number;
  transitionMs?: number;
}) {
  const safePool = useMemo(() => uniqueBySrc(pool ?? []), [pool]);

  const [slots, setSlots] = useState<SlotState[]>(() => {
    const initial = safePool.length >= 3 ? [0, 1, 2] : [0, 0, 0];
    return Array.from({ length: 3 }, (_, index) => ({
      currentIndex: initial[index] ?? 0,
      nextIndex: null,
      isFading: false,
    }));
  });

  const poolRef = useRef(safePool);
  const slotsRef = useRef(slots);
  const timeoutRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const isTransitioningRef = useRef(false);

  useEffect(() => {
    poolRef.current = safePool;
  }, [safePool]);

  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);

  useEffect(() => {
    setSlots((prev) => {
      if (safePool.length === 0) return prev;
      const nextSlots = prev.map((slot) => ({
        currentIndex: slot.currentIndex < safePool.length ? slot.currentIndex : 0,
        nextIndex: null,
        isFading: false,
      }));
      slotsRef.current = nextSlots;
      return nextSlots;
    });

    isTransitioningRef.current = false;
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }, [safePool.length]);

  useEffect(() => {
    if (safePool.length < 3) return;
    if (prefersReducedMotion()) return;

    const intervalId = window.setInterval(() => {
      if (isTransitioningRef.current) return;

      const slotToUpdate = Math.floor(Math.random() * 3);

      const used = new Set<number>();
      const poolSnapshot = poolRef.current;
      const slotsSnapshot = slotsRef.current;

      slotsSnapshot.forEach((slot, index) => {
        if (index === slotToUpdate) return;
        used.add(slot.currentIndex);
        if (slot.nextIndex !== null) used.add(slot.nextIndex);
      });

      const current = slotsSnapshot[slotToUpdate]?.currentIndex ?? 0;
      used.add(current);

      let candidates = poolSnapshot
        .map((_, index) => index)
        .filter((index) => !used.has(index));

      if (candidates.length === 0) return;

      const otherKinds = slotsSnapshot
        .filter((_, index) => index !== slotToUpdate)
        .map((slot) => poolSnapshot[slot.currentIndex]?.kind)
        .filter((value): value is "product" | "service" => value === "product" || value === "service");

      const hasProduct = otherKinds.includes("product");
      const hasService = otherKinds.includes("service");
      const requiredKind = hasProduct && !hasService ? "service" : !hasProduct && hasService ? "product" : null;

      if (requiredKind) {
        const requiredCandidates = candidates.filter((index) => poolSnapshot[index]?.kind === requiredKind);
        if (requiredCandidates.length > 0) candidates = requiredCandidates;
      }

      const nextIndex = pickRandomFrom(candidates);

      isTransitioningRef.current = true;
      setSlots((prev) => {
        const nextSlots = prev.map((slot, index) =>
          index === slotToUpdate ? { ...slot, nextIndex, isFading: false } : slot,
        );
        slotsRef.current = nextSlots;
        return nextSlots;
      });
      rafRef.current = window.requestAnimationFrame(() => {
        setSlots((prev) => {
          const nextSlots = prev.map((slot, index) =>
            index === slotToUpdate ? { ...slot, isFading: true } : slot,
          );
          slotsRef.current = nextSlots;
          return nextSlots;
        });
        rafRef.current = null;
      });

      timeoutRef.current = window.setTimeout(() => {
        setSlots((prev) => {
          const nextSlots = prev.map((slot, index) => {
            if (index !== slotToUpdate) return slot;
            if (slot.nextIndex === null) return { ...slot, isFading: false };
            return {
              currentIndex: slot.nextIndex,
              nextIndex: null,
              isFading: false,
            };
          });
          slotsRef.current = nextSlots;
          return nextSlots;
        });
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
  }, [intervalMs, safePool.length, transitionMs]);

  const first = safePool[slots[0]?.currentIndex ?? 0];
  const second = safePool[slots[1]?.currentIndex ?? 0];
  const third = safePool[slots[2]?.currentIndex ?? 0];

  if (!first || !second || !third) return null;

  const firstNext = slots[0]?.nextIndex !== null ? safePool[slots[0].nextIndex] : null;
  const secondNext = slots[1]?.nextIndex !== null ? safePool[slots[1].nextIndex] : null;
  const thirdNext = slots[2]?.nextIndex !== null ? safePool[slots[2].nextIndex] : null;

  return (
    <div className={`grid gap-3 sm:gap-4 sm:grid-cols-2 ${className}`}>
      <div className="sm:col-span-2">
        <MosaicTile
          item={first}
          nextItem={firstNext}
          isFading={slots[0]?.isFading ?? false}
          sizes="(max-width: 1024px) 100vw, 420px"
          heightClass="h-[220px] w-full sm:h-[260px] md:h-[300px] lg:h-[340px]"
          transitionMs={transitionMs}
        />
      </div>
      <MosaicTile
        item={second}
        nextItem={secondNext}
        isFading={slots[1]?.isFading ?? false}
        sizes="(max-width: 640px) 100vw, 210px"
        heightClass="h-[170px] w-full sm:h-[180px] md:h-[190px] lg:h-[200px]"
        transitionMs={transitionMs}
      />
      <MosaicTile
        item={third}
        nextItem={thirdNext}
        isFading={slots[2]?.isFading ?? false}
        sizes="(max-width: 640px) 100vw, 210px"
        heightClass="h-[170px] w-full sm:h-[180px] md:h-[190px] lg:h-[200px]"
        transitionMs={transitionMs}
      />
    </div>
  );
}
