"use client";
import { useQuery } from "@tanstack/react-query";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { fetchWeekly, fetchMonthly, fetchDaily } from "@/lib/api";
import { badgeTone, getBadge } from "@/lib/badge";
import { useTheme } from "@/app/providers";
import { rp } from "@/lib/utils";
import VelocityChart, { PEAK_LABELS, VEL_AREAS, monthWeeks, weekDaySums } from "@/features/weekly/VelocityChart";
import WeeklyTable from "@/features/weekly/WeeklyTable";
import PageHeader from "@/components/PageHeader";
import CetakButton from "@/components/CetakButton";
import CetakMeta from "@/components/CetakMeta";
import CountUp from "@/components/CountUp";
import Icn from "@/components/Icn";

const AREAS = ["GLOBAL", "SOLO", "DIY", "SEMARANG", "TAB"] as const;
type Area = (typeof AREAS)[number];
/** "ALL" atau "M1".."M6" — jumlah minggu dinamis mengikuti kalender bulan berjalan */
type WeekSel = string;

function Pills<T extends string>({ items, value, onChange, id }: {
  items: readonly T[]; value: T; onChange: (v: T) => void; id: string;
}) {
  return (
    <div className="seg">
      {items.map((it) => (
        <button key={it} onClick={() => onChange(it)} className="relative rounded-full px-5 py-2 text-base">
          {value === it && (
            <motion.span layoutId={id} transition={{ type: "spring", stiffness: 400, damping: 30 }}
              className="absolute inset-0 rounded-full bg-indigo-500/30 ring-1 ring-indigo-400/50" />
          )}
          <span className={`relative ${value === it ? "text-indigo-200" : "text-slate-400"}`}>{it}</span>
        </button>
      ))}
    </div>
  );
}

function MingguanPageContent() {
  const sp = useSearchParams();
  const { isDark } = useTheme();
  const { data, isLoading } = useQuery({ queryKey: ["weekly"], queryFn: fetchWeekly });
  const { data: monthly } = useQuery({ queryKey: ["monthly"], queryFn: fetchMonthly });
  const { data: daily, isLoading: dailyLoading } = useQuery({ queryKey: ["daily"], queryFn: fetchDaily });
  const [area, setArea] = useState<Area>(() => {
    const raw = (sp.get("area") ?? "").toUpperCase();
    return (AREAS as readonly string[]).includes(raw) ? (raw as Area) : "GLOBAL";
  });
  const [weekRaw, setWeek] = useState<WeekSel>(() => {
    const raw = (sp.get("minggu") ?? "").toUpperCase();
    return /^(ALL|M[1-6])$/.test(raw) ? raw : "ALL";
  });
  /** Minggu kalender bulan ini (Senin–Minggu), jumlahnya 4–6 tergantung bulan */
  const weeks = useMemo(() => monthWeeks(daily), [daily]);
  const weekLabels = useMemo(() => weeks.map((w) => w.label), [weeks]);
  /** Kalau minggu yang dipilih tidak ada di bulan ini (mis. M6), kembali ke ALL */
  const week = weekLabels.includes(weekRaw) ? weekRaw : "ALL";
  const weekInfo = weeks.find((w) => w.label === week);

  const rows = useMemo(
    () => (data?.rows ?? []).filter((r) => (area === "GLOBAL" ? r.area !== "GLOBAL" : r.area === area)),
    [data, area]
  );
  const weekIdx = useMemo(
    () => (week === "ALL" ? weeks.map((_, i) => i) : [weekLabels.indexOf(week)]),
    [week, weeks, weekLabels]
  );
  const areas = useMemo(() => {
    const all = data?.rows ?? [];
    return area === "GLOBAL"
      ? Array.from(new Set(all.filter((r) => r.area && r.area !== "GLOBAL").map((r) => r.area)))
      : [area];
  }, [data, area]);

  /** Target Periode:
   *  week = ALL   -> target bulanan (sama dengan halaman Bulanan utk area terpilih)
   *  week = M1-Mn -> gabungan target mingguan area terpilih (GLOBAL = SOLO+DIY+SEMARANG+TAB) */
  const tgt = useMemo(() => {
    if (week === "ALL") {
      const all = monthly?.rows ?? [];
      // ← FIX: saat GLOBAL, buang baris agregat GLOBAL biar nggak dobel hitung (5,8M jadi 11,6M)
      const m =
        area === "GLOBAL"
          ? all.filter((r) => r.area !== "GLOBAL")
          : all.filter((r) => r.area === area);
      return m.reduce((s, r) => s + r.target, 0);
    }
    return rows.reduce((s, r) => s + (r.targetPerMinggu ?? 0), 0) * weekIdx.length;
  }, [week, monthly, area, rows, weekIdx]);
  const act = rows.reduce((s, r) => s + weekIdx.reduce((t, w) => t + (r.act?.[w] ?? 0), 0), 0);
  /** Area yang punya data harian (TAB tidak) */
  const velAreas = useMemo(() => areas.filter((a) => (VEL_AREAS as readonly string[]).includes(a)), [areas]);
  const targetArea = (a: string) => (data?.rows ?? []).filter((r) => r.area === a).reduce((sum, r) => sum + (r.targetPerMinggu ?? 0), 0);
  const progres = velAreas.map((a) => {
    const t = targetArea(a) * weekIdx.length;
    const parts = weekIdx.map((w) => weekDaySums(daily, a, w));
    const s1 = parts.reduce((x, p) => x + p.s1, 0), s2 = parts.reduce((x, p) => x + p.s2, 0);
    return { a, t, s1, s2, d1: PEAK_LABELS[0], d2: PEAK_LABELS[1], pct: t ? ((s1 + s2) / t) * 100 : 0 };
  });
  const pcp = tgt ? (act / tgt) * 100 : 0;
  const badge = getBadge(pcp);

  return (
    <div className="page-redesign page-weekly module-workspace print-root space-y-7 py-5 sm:py-7">
      <PageHeader crumb="Mingguan" title="Pencapaian Mingguan"
        sub={isLoading ? "Memuat…" : `Diperbarui ${new Date(data!.updatedAt).toLocaleString("id-ID")}`}>
        <div className="no-print contents">
          <Pills items={AREAS} value={area} onChange={setArea} id="w-area" />
          <Pills items={["ALL", ...weekLabels]} value={week} onChange={setWeek} id="w-week" />
          <CetakButton />
        </div>
      </PageHeader>
      <CetakMeta judul="Pencapaian Mingguan" filter={[
        ["Area", area === "GLOBAL" ? "GLOBAL (semua area)" : area],
        ["Minggu", week === "ALL" ? "Semua minggu" : `${week}${weekInfo ? ` · tgl ${weekInfo.from}–${weekInfo.to}` : ""}`],
      ]} />

      <div className="weekly-kpi-grid">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          className="weekly-kpi-card">
          <p className="lbl">
            {week === "ALL" ? "Target Bulanan" : `Target Mingguan · ${week}${weekInfo ? ` (tgl ${weekInfo.from}–${weekInfo.to})` : ""}`}
          </p>
          <CountUp value={tgt} format={rp} className="num-xl mt-2 block text-[2.2rem]" />
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="weekly-kpi-card">
          <p className="lbl">Aktual</p>
          <CountUp value={act} format={rp} className="num-xl mt-2 block text-[2.2rem] text-emerald-300" />
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="weekly-kpi-card">
          <p className="lbl">Pencapaian</p>
          <div className="mt-1 flex items-center gap-3">
            <CountUp value={pcp} format={(v) => `${v.toFixed(1)}%`} className="num-xl text-[2.2rem]" />
            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold"
              style={badgeTone(badge, isDark)}>
              <Icn e={badge.emoji} className="h-3.5 w-3.5" /> {badge.label}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <motion.div initial={{ width: 0 }} animate={{ width: `${Math.min(pcp, 100)}%` }}
              transition={{ duration: 1.2, ease: "easeOut" }}
              className="h-full rounded-full" style={{ background: `linear-gradient(90deg, ${badge.bg}, ${badge.color})` }} />
          </div>
        </motion.div>
      </div>

      <section className="weekly-chart-grid weekly-chart-single">
        <article className="weekly-chart-panel weekly-chart-primary">
          <div className="chart-panel-heading"><div><span className="lbl">SALES VELOCITY</span><h2>Progres target mingguan</h2><p>M1–M5 mengikuti minggu kalender (mulai Senin). Setiap area dibagi dua periode per minggu: Peak1 (Senin–Rabu) dan Peak2 (Kamis–Sabtu). Warna gelap = Peak1, warna terang = tambahan Peak2.</p></div><span className="chart-panel-tag">HARIAN</span></div>
          {velAreas.length === 0 ? <p className="py-10 text-center text-sm text-slate-500">Area ini tidak memiliki data harian.</p>
            : dailyLoading ? <p className="py-10 text-center text-sm text-slate-500">Memuat data harian…</p>
            : <VelocityChart daily={daily} areas={velAreas} weekIdx={weekIdx} weekLabels={weekLabels} targetOf={targetArea} />}
          {velAreas.length > 0 && !dailyLoading && (
            <div className="vel-progress">
              {progres.map((p) => (
                <div key={p.a} className="vel-row">
                  <div className="vel-head"><b>{p.a}</b><span>{rp(p.s1 + p.s2)} <em>/ {p.t ? rp(p.t) : "target belum diisi"}</em></span><strong>{p.pct.toFixed(1)}%</strong></div>
                  <div className="vel-track">
                    <i className="vel-a" style={{ width: `${p.t ? Math.min((p.s1 / p.t) * 100, 100) : 0}%`, background: p.a === "SOLO" ? "#1d4ed8" : p.a === "DIY" ? "#0f766e" : "#6d28d9" }} />
                    <i className="vel-b" style={{ width: `${p.t ? Math.min((p.s2 / p.t) * 100, Math.max(100 - (p.s1 / p.t) * 100, 0)) : 0}%`, background: p.a === "SOLO" ? "#60a5fa" : p.a === "DIY" ? "#2dd4bf" : "#a78bfa" }} />
                  </div>
                  <div className="vel-foot"><span>{p.d1} (Sen–Rab): {rp(p.s1)}</span><span>{p.d2} (Kam–Sab): {rp(p.s2)}</span></div>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
      <section className="weekly-table-section"><div className="section-heading"><div><div className="lbl">WEEKLY BREAKDOWN</div><h2>Rincian per area</h2><p>Perbandingan target dan aktual berdasarkan minggu.</p></div><span className="section-index">DATA DETAIL</span></div><WeeklyTable rows={rows} weekIdx={weekIdx} /></section>
    </div>
  );
}

/** key = query string, supaya perintah asisten berikutnya langsung menerapkan filter baru */
function MingguanPageWithParams() {
  const sp = useSearchParams();
  return <MingguanPageContent key={sp.toString()} />;
}

export default function MingguanPage() {
  return (
    <Suspense fallback={<div className="py-10 text-center text-sm text-slate-500">Memuat…</div>}>
      <MingguanPageWithParams />
    </Suspense>
  );
}
