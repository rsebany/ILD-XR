"use client";

import { useEffect, useRef, useState } from "react";
import { getStudySliceUrl } from "@/api/clients";

type Props = {
  studyId: string | null;
  initialSlice: number;
  maxSlices: number;
};

/**
 * Compact 2D axial chest slice with the pathology overlay, shown inside the AR
 * DOM overlay so it stays visible alongside the 3D mesh on phone screens.
 *
 * Playback is load-gated: the next slice is only requested once the current
 * image has finished loading, so the single-worker backend is never flooded.
 */
export function ArChestOverlay({ studyId, initialSlice, maxSlices }: Props) {
  const [slice, setSlice] = useState(initialSlice);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setSlice(initialSlice);
  }, [initialSlice]);

  const url =
    studyId && maxSlices > 0
      ? getStudySliceUrl(studyId, slice, {
          orientation: "axial",
          includeOverlay: true,
          includeLungBoundary: true,
          overlayOpacity: 0.6,
        })
      : "";

  useEffect(() => {
    if (!url || maxSlices <= 1) return;
    let cancelled = false;
    const img = new Image();
    const scheduleNext = () => {
      if (cancelled) return;
      timerRef.current = window.setTimeout(() => {
        if (document.visibilityState === "visible") {
          setSlice((s) => (s + 1) % maxSlices);
        } else {
          scheduleNext();
        }
      }, 1200);
    };
    img.onload = scheduleNext;
    img.onerror = scheduleNext;
    img.src = url;
    return () => {
      cancelled = true;
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [url, maxSlices]);

  if (!studyId || maxSlices <= 0) return null;

  return (
    <div className="pointer-events-auto absolute bottom-3 left-3 w-28 overflow-hidden rounded-lg border border-white/15 bg-slate-950/80 shadow-lg backdrop-blur-md">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="Chest CT with pathology overlay" className="block w-full" />
      <div className="flex items-center justify-between px-2 py-1 text-[9px] uppercase tracking-wide text-slate-300">
        <span>Chest · pathology</span>
        <span className="text-slate-500">
          {slice + 1}/{maxSlices}
        </span>
      </div>
    </div>
  );
}