"use client";

import type { StudyMetrics } from "@/api/domain";

type ClassRow = {
  key: string;
  label: string;
  mlKey: keyof StudyMetrics;
  burdenKey: keyof StudyMetrics;
  colorClass: string;
};

const CLASS_ROWS: ClassRow[] = [
  { key: "emphysema", label: "Emphy", mlKey: "emphysema_volume_ml", burdenKey: "emphysema_burden", colorClass: "text-blue-300" },
  { key: "fibrosis", label: "Fibro", mlKey: "fibrosis_volume_ml", burdenKey: "fibrosis_burden", colorClass: "text-orange-300" },
  { key: "ground_glass", label: "GG", mlKey: "ground_glass_volume_ml", burdenKey: "ground_glass_burden", colorClass: "text-emerald-300" },
  { key: "micronodules", label: "Micro", mlKey: "micronodules_volume_ml", burdenKey: "micronodules_burden", colorClass: "text-fuchsia-300" },
  { key: "consolidation", label: "Cons", mlKey: "consolidation_volume_ml", burdenKey: "consolidation_burden", colorClass: "text-amber-300" },
];

function resolveClassVolumeMl(
  lungMl: number | null | undefined,
  ml: number | null | undefined,
  burden: number | null | undefined,
): number | null {
  let volumeMl: number | null = ml ?? null;
  if (volumeMl == null && lungMl != null && lungMl > 0 && burden != null) {
    volumeMl = burden * lungMl;
  }
  if (volumeMl == null && burden === 0) volumeMl = 0;
  return volumeMl;
}

function formatMl(volumeMl: number | null): string {
  if (volumeMl == null) return "—";
  if (volumeMl >= 100) return `${volumeMl.toFixed(0)} mL`;
  if (volumeMl >= 10) return `${volumeMl.toFixed(1)} mL`;
  return `${volumeMl.toFixed(2)} mL`;
}

/**
 * Hook-free pathology summary for the WebXR DOM overlay.
 *
 * Rendered inside the react-three-fiber `<Canvas>` tree, which does not inherit
 * the app's React context (QueryClientProvider), so it must not use react-query.
 */
export function ArPathologyPanel({ metrics }: { metrics: StudyMetrics }) {
  const lungMl = metrics.lung_volume_ml ?? null;
  const ildBurden = metrics.ild_burden ?? metrics.ild_fraction;
  const totalMl = metrics.volume_total_mm3 / 1000;
  const burdenPct = ildBurden != null ? `${(ildBurden * 100).toFixed(1)}%` : "—";

  return (
    <div className="pointer-events-auto w-full max-w-[11rem] rounded-lg border border-white/10 bg-slate-900/85 px-2.5 py-2 backdrop-blur-md sm:max-w-[13rem]">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[10px] uppercase tracking-wide text-slate-400">ILD burden</span>
        <span className="text-base font-bold leading-tight text-white sm:text-lg">{burdenPct}</span>
      </div>
      <div className="text-[10px] text-slate-400">{formatMl(totalMl)} total</div>
      <div className="mt-1.5 grid grid-cols-5 gap-x-1 gap-y-0.5 border-t border-white/10 pt-1.5 text-[10px] leading-tight">
        {CLASS_ROWS.map((row) => {
          const vol = resolveClassVolumeMl(
            lungMl,
            metrics[row.mlKey] as number | null | undefined,
            metrics[row.burdenKey] as number | null | undefined,
          );
          return (
            <div key={row.key} className="min-w-0 text-center">
              <div className={`truncate font-medium ${row.colorClass}`}>{row.label}</div>
              <div className="truncate font-semibold text-white">{formatMl(vol)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}