import { db, handle, ok } from "@/lib/order/server";

export const GET = (req: Request) => handle(async () => {
  const q = new URL(req.url).searchParams, dari = q.get("dari"), sampai = q.get("sampai");
  if (!dari || !sampai) throw new Error("Periode wajib diisi.");
  const [r] = ok(await db().rpc("luar_order", { p_dari: dari, p_sampai: sampai })) as { qty: number; amount: number }[];
  return { qty: Number(r?.qty ?? 0), amount: Number(r?.amount ?? 0) };
});
