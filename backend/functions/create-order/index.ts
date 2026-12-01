// supabase functions deploy create-order --no-verify-jwt
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const PRICES: Record<string, { name: string; price: number }> = {
  p500: { name: "Café Amaya 500 g", price: 30000 },
  p250: { name: "Café Amaya 250 g", price: 15000 },
};
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const cop = (n: number) => "$" + n.toLocaleString("es-CO") + " COP";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json();
    const c = b.customer ?? {};
    const items = (Array.isArray(b.items) ? b.items : []).filter(
      (i: any) => PRICES[i.id] && Number.isInteger(i.qty) && i.qty > 0 && i.qty <= 99,
    );
    const ok = /^AMY-[A-Z0-9]{4,10}$/.test(b.code) && items.length &&
      c.name && /^\+57\d{10}$/.test(c.phone) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email) &&
      c.dept && c.city && c.address;
    if (!ok) return new Response("datos inválidos", { status: 400, headers: cors });

    // El total se calcula aquí, nunca se confía en el del navegador.
    const subtotal = items.reduce((s: number, i: any) => s + PRICES[i.id].price * i.qty, 0);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { error } = await sb.from("orders").insert({
      code: b.code, items, subtotal,
      name: String(c.name).slice(0, 80), phone: c.phone, email: String(c.email).slice(0, 100),
      dept: String(c.dept).slice(0, 60), city: String(c.city).slice(0, 60), address: String(c.address).slice(0, 160),
      coupon: b.coupon ? String(b.coupon).slice(0, 20) : null,
    });
    if (error && error.code !== "23505") throw error; // 23505 = código repetido (doble clic), se ignora

    if (!error) {
      const lines = items.map((i: any) => `${i.qty} x ${PRICES[i.id].name}`).join("<br>");
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: Deno.env.get("MAIL_FROM"),
          to: [Deno.env.get("ADMIN_EMAIL")],
          subject: `Nuevo pedido ${b.code} · ${cop(subtotal)}`,
          html: `<h2>Nuevo pedido ${esc(b.code)}</h2><p>${lines}</p><p><b>Total: ${cop(subtotal)}</b></p>
            <p>${esc(c.name)}<br>${esc(c.phone)}<br>${esc(c.city)}, ${esc(c.dept)}<br>${esc(c.address)}</p>
            <p>Revisa en Nequi que entró el pago y apruébalo en el panel de pedidos.</p>`,
        }),
      });
    }
    return new Response(JSON.stringify({ ok: true }), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response("error", { status: 500, headers: cors });
  }
});
