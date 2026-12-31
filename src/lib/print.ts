import { toBlob } from "html-to-image";
import { previewTheme } from "@/app/providers";

/** Lebar tata letak gambar (px CSS), sama dengan tampilan desktop. */
const LEBAR = 1600;
/** Batas piksel kanvas yang masih aman di HP (iOS ±16,7 juta). */
const MAKS_PIKSEL = 16_000_000;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function settle(ms: number) {
  await wait(50);
  window.dispatchEvent(new Event("resize"));
  await wait(ms);
}

function stamp() {
  const now = new Date();
  document.querySelectorAll("[data-print-time]").forEach((el) => {
    el.textContent = `Dibuat ${now.toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" })}`;
  });
  document.querySelectorAll("[data-print-periode]").forEach((el) => {
    el.textContent = now.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  });
}

/** Nama file dari judul + filter aktif, mis. pencapaian-mingguan-area-global-minggu-m4.png */
function namaFile(root: HTMLElement) {
  const teks = [...root.querySelectorAll(".print-meta b, .print-chip")].map((e) => e.textContent ?? "").join(" ");
  return `${teks.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "laporan"}.png`;
}

/** Simpan halaman aktif (.print-root) sebagai PNG resolusi tinggi sesuai filter di layar. */
export async function simpanPng(): Promise<void> {
  const root = document.querySelector<HTMLElement>(".print-root");
  if (!root) return;
  const html = document.documentElement;
  const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  const viewportAsli = viewport?.content ?? "";

  try {
    // di HP: paksa lebar desktop supaya tata letak mobile tidak ikut tergambar
    if (viewport) viewport.content = `width=${LEBAR}`;
    html.style.setProperty("--print-w", `${LEBAR}px`);
    html.style.setProperty("--print-zoom", "1");
    html.classList.add("print-mode", "png-mode");
    previewTheme(false);
    stamp();
    await document.fonts.ready;
    await settle(1500); // tunggu grafik & animasi angka selesai

    const width = root.offsetWidth, height = root.scrollHeight;
    const opsi = {
      width, height, backgroundColor: "#ffffff",
      pixelRatio: Math.min(3, Math.sqrt(MAKS_PIKSEL / (width * height))),
    };
    await toBlob(root, opsi); // pemanasan: Safari sering melewatkan font di percobaan pertama
    const blob = await toBlob(root, opsi);
    if (!blob) throw new Error("Gambar kosong");

    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = namaFile(root);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  } finally {
    html.classList.remove("print-mode", "png-mode");
    html.style.removeProperty("--print-w");
    html.style.removeProperty("--print-zoom");
    if (viewport) viewport.content = viewportAsli;
    previewTheme(null);
    window.dispatchEvent(new Event("resize"));
  }
}
