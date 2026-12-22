import { compute } from "./compute";
import { all, db, ok, salesFor } from "./server";

export async function loadAll() {
  const [products, convs, orders, items] = await Promise.all(["products", "product_unit_conversions", "orders", "order_items"].map((t) => all(t)));
  const salesRows = await salesFor(orders, items);
  return { products, convs, salesRows, orders, items, ...compute(products, convs, salesRows, orders, items) };
}

/** Simpan alokasi dan status secara atomik (fungsi database). */
export async function persist(user: string) {
  const r = await loadAll();
  ok(await db().rpc("save_reconciliation", {
    p_alloc: r.allocations.map((a) => ({ order_item_id: a.itemId, sales_source_row_id: a.saleId, allocated_qty: a.qty, allocated_amount: a.amount, transaction_date: a.date })),
    p_items: r.results.map((i) => ({ id: i.id, status: i.status, fulfilled: i.fulfilled, pending: i.pending })),
    p_user: user,
  }).then((x) => ({ data: true, error: x.error })));
}
