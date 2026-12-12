import { previewTheme } from "@/app/providers";

/** Area cetak A4 landscape dengan margin 8 mm, dalam px CSS (96 dpi), dikurangi sedikit ruang aman. */
const MARGIN_MM = 8;
const PAGE_W = 1058;
const PAGE_H = 712;
const DESKTOP_W = 1700;

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Beri waktu React + ECharts menggambar ulang setelah ukuran/tema berubah. */
async function settle(ms: number) {
  await frame();
  await frame();
  window.dispatchEvent(new Event("resize"));
  await wait(ms);
}

/** Isi cap waktu/periode di elemen [data-print-*] langsung lewat DOM (bebas hydration mismatch). */
function stamp() {
  const now = new Date();
  document.querySelectorAll("[data-print-time]").forEach((el) => {
    el.textContent = `Dicetak ${now.toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" })}`;
  });
  document.querySelectorAll("[data-print-periode]").forEach((el) => {
    el.textContent = now.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  });
}

/**
 * Cetak halaman aktif (elemen .print-root) memenuhi SATU lembar A4 landscape,
 * persis sesuai filter yang sedang dipilih di layar.
 * Alurnya: mode cetak (tema terang, tanpa sidebar/kontrol, lebar tetap) → ukur →
 * perkecil (zoom) bila terlalu tinggi/lebar → window.print() → pulihkan tampilan.
 */
export async function cetakSatuHalaman(): Promise<void> {
  const root = document.querySelector<HTMLElement>(".print-root");
  if (!root) { window.print(); return; }

  const html = document.documentElement;
  const style = document.createElement("style");
  style.id = "print-page-style";
  style.textContent = `@page { size: A4 landscape; margin: ${MARGIN_MM}mm; }`;

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    window.removeEventListener("afterprint", cleanup);
    html.classList.remove("print-mode");
    html.style.removeProperty("--print-w");
    html.style.removeProperty("--print-zoom");
    style.remove();
    previewTheme(null);
    window.dispatchEvent(new Event("resize"));
  };

  document.head.appendChild(style);
  html.style.setProperty("--print-w", `${DESKTOP_W}px`);
  html.style.setProperty("--print-zoom", "1");
  html.classList.add("print-mode");
  previewTheme(false);
  stamp();
  window.addEventListener("afterprint", cleanup);

  try {
    await settle(700);
    // ukur pada skala 1, lalu perkecil secukupnya agar muat satu halaman
    // lebar layout minimal selebar layar desktop supaya bentuk grafik/kartu sama seperti di layar
    const z = Math.min(1, PAGE_H / root.scrollHeight, PAGE_W / Math.max(root.scrollWidth, DESKTOP_W));
    html.style.setProperty("--print-zoom", z.toFixed(4));
    html.style.setProperty("--print-w", `${(PAGE_W / z).toFixed(1)}px`);
    await settle(500);
    window.print();
  } catch (e) {
    cleanup();
    throw e;
  }
}
