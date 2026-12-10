"use client";
import { useEffect, useState } from "react";
import type { EChartsOption } from "echarts";
import { useECharts } from "@/hooks/useECharts";
import { useTheme } from "@/app/providers";
import { rp, rpShort } from "@/lib/utils";
import type { DailyPayload } from "@/lib/types";

/** Pembagian minggu yang sama untuk semua area:
 *  Peak1 = Senin–Rabu, Peak2 = Kamis–Sabtu (Minggu tidak dihitung). */
export const PEAKS = {
  Peak1: ["SENIN", "SELASA", "RABU"],
  Peak2: ["KAMIS", "JUMAT", "SABTU"],
} as const;
export const PEAK_LABELS = ["Peak1", "Peak2"] as const;
/** Area yang punya data harian (TAB tidak) */
export const VEL_AREAS = ["SOLO", "DIY", "SEMARANG"] as const;
const P1 = PEAKS.Peak1 as readonly string[];
const P2 = PEAKS.Peak2 as readonly string[];
/** warna1 (Peak1, lebih gelap) & warna2 (Peak2, lebih terang) per area */
const TONE: Record<string, [string, string]> = {
  SOLO: ["#1d4ed8", "#60a5fa"],
  DIY: ["#0f766e", "#2dd4bf"],
  SEMARANG: ["#6d28d9", "#a78bfa"],
};

/** Omset area per peak di minggu ke-w (0-based; minggu = tanggal 7w+1 .. 7w+7).
 *  s1 = Peak1 (Senin–Rabu), s2 = Peak2 (Kamis–Sabtu). */
export function weekDaySums(daily: DailyPayload | undefined, area: string, w: number) {
  const a = daily?.areas[area];
  let s1 = 0, s2 = 0;
  if (a) {
    for (let d = w * 7; d < Math.min(w * 7 + 7, 31); d++) {
      const name = a.dayNames[d];
      if (P1.includes(name)) s1 += a.daily[d] ?? 0;
      else if (P2.includes(name)) s2 += a.daily[d] ?? 0;
    }
  }
  return { s1, s2, total: s1 + s2, d1: PEAK_LABELS[0], d2: PEAK_LABELS[1] };
}

/** Skala mengikuti font-size root (rem) supaya teks chart ikut membesar di layar lebar, sama seperti teks HTML lain. */
function useRootScale() {
  const [k, setK] = useState(1);
  useEffect(() => {
    const f = () => setK((parseFloat(getComputedStyle(document.documentElement).fontSize) / 16) || 1);
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return k;
}

export default function VelocityChart({
  daily, areas, weekIdx, weekLabels, targetOf,
}: {
  daily: DailyPayload | undefined; areas: string[]; weekIdx: number[]; weekLabels: string[];
  /** target mingguan area */ targetOf: (area: string) => number;
}) {
  const { isDark } = useTheme();
  const k = useRootScale();
  const fs = (n: number) => Math.round(n * k * 10) / 10;
  const txt = isDark ? "#e2e8f0" : "#1e293b";
  const sub = isDark ? "#94a3b8" : "#475569";
  const line = isDark ? "rgba(255,255,255,0.10)" : "rgba(15,23,42,0.10)";
  const cats = weekIdx.map((w) => weekLabels[w]);

  const series: NonNullable<EChartsOption["series"]> = [];
  for (const a of areas) {
    const [d1, d2] = PEAK_LABELS;
    const [c1, c2] = TONE[a];
    series.push(
      { name: `${a} · ${d1}`, type: "bar", stack: a, barMaxWidth: fs(64), itemStyle: { color: c1 }, emphasis: { focus: "series" },
        data: weekIdx.map((w) => weekDaySums(daily, a, w).s1) },
      { name: `${a} · ${d2}`, type: "bar", stack: a, barMaxWidth: fs(64), itemStyle: { color: c2, borderRadius: [6, 6, 0, 0] }, emphasis: { focus: "series" },
        label: {
          show: true, position: "top", color: txt, fontSize: fs(16), fontWeight: 700,
          formatter: (p: { dataIndex: number }) => { const t = weekDaySums(daily, a, weekIdx[p.dataIndex]).total; return t ? rpShort(t) : ""; },
        },
        data: weekIdx.map((w) => weekDaySums(daily, a, w).s2) },
    );
  }
  const option: EChartsOption = {
    textStyle: { fontFamily: "Outfit, sans-serif" },
    grid: { left: 8, right: 16, top: fs(76), bottom: 8, containLabel: true },
    legend: { top: 0, type: "scroll", textStyle: { color: txt, fontSize: fs(16) }, itemWidth: fs(18), itemHeight: fs(12), itemGap: fs(22), icon: "roundRect" },
    tooltip: {
      trigger: "axis", axisPointer: { type: "shadow" }, confine: true,
      backgroundColor: isDark ? "#1f2024" : "#ffffff", borderColor: line, padding: [fs(12), fs(16)], textStyle: { color: txt, fontSize: fs(16), lineHeight: fs(24) },
      formatter: (ps: unknown) => {
        const arr = ps as { dataIndex: number; axisValueLabel: string }[];
        const i = arr[0].dataIndex, w = weekIdx[i];
        let h = `<b>${arr[0].axisValueLabel}</b>`;
        for (const a of areas) {
          const r = weekDaySums(daily, a, w), t = targetOf(a);
          h += `<div style="margin-top:6px"><b>${a}</b> — ${rp(r.total)}${t ? ` (${((r.total / t) * 100).toFixed(1)}% dari ${rp(t)})` : ""}`
            + `<br/>${r.d1} (Sen–Rab): ${rp(r.s1)} · ${r.d2} (Kam–Sab): ${rp(r.s2)}</div>`;
        }
        return h;
      },
    },
    xAxis: { type: "category", data: cats, axisLabel: { color: txt, fontSize: fs(18), fontWeight: 700, margin: fs(14) }, axisLine: { lineStyle: { color: line } }, axisTick: { show: false } },
    yAxis: { type: "value", axisLabel: { color: sub, fontSize: fs(15), margin: fs(12), formatter: (v: number) => rpShort(v) }, splitLine: { lineStyle: { color: line } } },
    series,
  };
  const ref = useECharts(option, [daily, areas.join(), weekIdx.join(), isDark, k]);
  return <div ref={ref} className="w-full" style={{ height: Math.round(520 * k) }} />;
}
