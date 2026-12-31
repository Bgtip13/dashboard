import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import type { EChartsOption } from "echarts";

export function useECharts(option: EChartsOption, deps: unknown[] = []) {
  const ref = useRef<HTMLDivElement | null>(null);
  const chart = useRef<ReturnType<typeof echarts.init> | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const c = echarts.init(ref.current, undefined, { devicePixelRatio: Math.max(3, window.devicePixelRatio) });
    chart.current = c;
    // ResizeObserver: chart ikut menyesuaikan setiap ukuran kontainernya berubah (jendela, layout, dsb.)
    const ro = new ResizeObserver(() => c.resize());
    ro.observe(ref.current);
    return () => { ro.disconnect(); c.dispose(); chart.current = null; };
  }, []);

  useEffect(() => {
    // notMerge: option baru MENGGANTIKAN penuh (series lama ikut terhapus saat filter berubah)
    chart.current?.setOption(option, { notMerge: true, lazyUpdate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return ref;
}
