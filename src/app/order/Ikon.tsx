const D = { edit: "M4 20h4L19 9l-4-4L4 16v4Zm9-13 4 4", batal: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-6 3 12 12", hapus: "M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13", baris: "M4 6h16M4 12h8m6 0v8m-4-4h8", varian: "M4 6h10M4 12h10M4 18h6m8-9v12m-4-6h8" };

/** Tombol ikon dengan tooltip dan label untuk pembaca layar. */
export function Ikon({ nama, label, onClick, bahaya }: { nama: keyof typeof D; label: string; onClick: () => void; bahaya?: boolean }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} className={`btn-ghost flex h-10 w-10 items-center justify-center !p-0 ${bahaya ? "text-rose-500" : ""}`}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={D[nama]} /></svg>
    </button>
  );
}
