"use client";

import Link from "next/link";
import { AppLogo } from "@/components/layout/app-logo";

export default function ResearchLandingPage() {
  return (
    <div className="dark min-h-screen bg-background font-sans text-slate-200 selection:bg-primary/30">
      <div className="fixed inset-0 z-0 bg-[url('/assets/background.png')] bg-cover bg-center bg-no-repeat" aria-hidden="true" />
      <div className="fixed inset-0 z-[1] bg-black/25" aria-hidden="true" />

      <nav className="fixed z-50 w-full border-b border-white/10 bg-black/50 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <AppLogo size={34} priority className="h-8 w-8 rounded-md" />
            <span className="text-xs uppercase tracking-widest text-sky-500">
              Clinical Research
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/xr/ar"
              className="text-sm font-medium text-muted-foreground transition hover:text-sky-400"
            >
              Enter AR
            </Link>
            <Link
              href="/auth/signup"
              className="text-sm font-medium text-muted-foreground transition hover:text-sky-400"
            >
              Enter Platform
            </Link>
          </div>
        </div>
      </nav>

      <div className="relative z-10 min-h-dvh bg-gradient-to-b from-black/10 via-black/30 to-background">
        <main className="pb-20 pt-32">
          <section className="mx-auto max-w-3xl px-6 text-center">
            <div className="mb-6 flex justify-center">
              <AppLogo size={72} priority className="h-20 w-20 rounded-xl" />
            </div>
            <h1 className="mb-6 text-3xl font-extrabold text-white sm:text-4xl md:text-5xl leading-tight">
              Patient-level 3D ILD Analysis
            </h1>
            <p className="mb-10 text-lg text-slate-400 max-w-xl mx-auto">
              Hierarchical 3D deep learning for interstitial lung disease mapping on
              chest CT. Upload a DICOM study, run the analysis pipeline, and review
              results in 2D, 3D, or browser-native WebXR.
            </p>
            <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/auth/signup"
                className="inline-block rounded-lg bg-primary px-8 py-3 font-semibold text-primary-foreground shadow-[0_4px_18px_rgba(2,132,199,0.35)] transition hover:bg-sky-500"
              >
                Enter Platform
              </Link>
              <Link
                href="/xr/ar"
                className="inline-block rounded-lg border border-white/20 bg-black/40 px-8 py-3 font-semibold text-white backdrop-blur-md transition hover:border-sky-400/60 hover:text-sky-300"
              >
                Enter AR
              </Link>
            </div>
          </section>

          <section className="mx-auto mt-16 sm:mt-24 max-w-7xl px-4 sm:px-6">
            <h2 className="mb-12 sm:mb-24 text-center text-3xl font-bold text-white">
              How It Works
            </h2>
              <ol className="grid gap-6 sm:gap-8 md:grid-cols-3">
              <li className="p-4 sm:p-6 rounded-2xl border border-white/5 bg-black/20">
                <h3 className="mb-3 text-xl font-bold text-white">1. Upload DICOM</h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Sign up and upload a chest CT DICOM study (ZIP or folder) directly
                  from the dashboard.
                </p>
              </li>
              <li className="p-4 sm:p-6 rounded-2xl border border-white/5 bg-black/20">
                <h3 className="mb-3 text-xl font-bold text-white">2. AI Analysis</h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  lungmask R231 preprocessing feeds a hierarchical 3D ResNet-18 with
                  three Softmax heads for triage, branch attribution, and pattern
                  mapping.
                </p>
              </li>
              <li className="p-4 sm:p-6 rounded-2xl border border-white/5 bg-black/20">
                <h3 className="mb-3 text-xl font-bold text-white">3. Review Results</h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  View volumetric biomarkers, per-class lesion volumes, zonal
                  distribution, 2D overlays, 3D meshes, and WebXR review.
                </p>
              </li>
            </ol>
          </section>

          <section className="mx-auto mt-16 sm:mt-24 max-w-7xl px-4 sm:px-6">
            <h2 className="mb-12 sm:mb-24 text-center text-3xl font-bold text-white">
              What You Get
            </h2>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 text-left">
              <div className="p-4 sm:p-6 rounded-2xl border border-white/5 bg-black/20">
                <h4 className="mb-2 text-lg font-bold text-white">
                  Triage screening
                </h4>
                <p className="text-sm text-slate-400">
                  High-recall Normal vs. Any-ILD binary estimate as a prioritization
                  aid.
                </p>
              </div>
              <div className="p-4 sm:p-6 rounded-2xl border border-white/5 bg-black/20">
                <h4 className="mb-2 text-lg font-bold text-white">Pattern mapping</h4>
                <p className="text-sm text-slate-400">
                  Five-class pathology mapping: Emphysema, Fibrosis, Ground Glass,
                  Micronodules, Consolidation.
                </p>
              </div>
              <div className="p-4 sm:p-6 rounded-2xl border border-white/5 bg-black/20">
                <h4 className="mb-2 text-lg font-bold text-white">Biomarkers</h4>
                <p className="text-sm text-slate-400">
                  Lesion volumes, ILD burden capped at lung volume, upper/middle/lower
                  zonal distribution.
                </p>
              </div>
              <div className="p-4 sm:p-6 rounded-2xl border border-white/5 bg-black/20">
                <h4 className="mb-2 text-lg font-bold text-white">WebXR review</h4>
                <p className="text-sm text-slate-400">
                  2D overlays, 3D meshes, and browser-native WebXR sessions on desktop
                  and headset.
                </p>
              </div>
            </div>
          </section>

          <section className="mx-auto mt-16 sm:mt-24 max-w-3xl px-4 sm:px-6 text-center">
            <p className="mb-8 text-sm text-slate-500">
              Research prototype. Exploratory monitoring only, not a clinical
              diagnostic tool. External validation required before clinical use.
            </p>
            <Link
              href="/auth/signup"
              className="inline-block rounded-lg bg-white px-8 py-3 font-semibold text-black transition hover:bg-sky-100"
            >
              Enter Platform
            </Link>
          </section>
        </main>

        <footer className="mt-12 border-t border-white/10 bg-black/40 py-10 text-center text-sm text-slate-500 backdrop-blur-md">
          <p>© 2026 Romualdo SEBANY · AI Research Intern @ CDTA</p>
          <p className="mt-2 text-xs">
            This project is dedicated to the advancement of clinical AI research
            and does not constitute medical advice.
          </p>
        </footer>
      </div>
    </div>
  );
}
