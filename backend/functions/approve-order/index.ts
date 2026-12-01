// supabase functions deploy approve-order   (esta SÍ exige sesión: no uses --no-verify-jwt)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const cop = (n: number) => "$" + n.toLocaleString("es-CO") + " COP";
const NAMES: Record<string, string> = { p500: "Café Amaya 500 g", p250: "Café Amaya 250 g" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    // Verifica quién llama: solo el correo del administrador.
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: u } = await userClient.auth.getUser();
    if (!u?.user || u.user.email !== Deno.env.get("ADMIN_EMAIL")) {
      return new Response("no autorizado", { status: 403, headers: cors });
    }
    const { id, action } = await req.json(); // action: 'approve' | 'reject'
    const sb = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    if (action === "reject") {
      await sb.from("orders").update({ status: "rechazado" }).eq("id", id);
      return new Response(JSON.stringify({ ok: true }), { headers: { ...cors, "Content-Type": "application/json" } });
    }

    const { data: o, error } = await sb.from("orders").select("*").eq("id", id).single();
    if (error || !o) return new Response("no existe", { status: 404, headers: cors });
    if (o.receipt_sent_at) return new Response(JSON.stringify({ ok: true, already: true }), { headers: { ...cors, "Content-Type": "application/json" } });

    const rows = o.items.map((i: any) => `<tr><td>${i.qty} x ${NAMES[i.id] ?? i.id}</td></tr>`).join("");
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: Deno.env.get("MAIL_FROM"),
        to: [o.email],
        subject: `Recibo de tu pedido ${o.code} · Amaya Café de Origen`,
        html: `<h2>¡Gracias por tu compra, ${esc(o.name)}!</h2>
          <p>Confirmamos tu pago. Recibo del pedido <b>${esc(o.code)}</b>:</p>
          <table>${rows}</table>
          <p><b>Total pagado: ${cop(o.subtotal)}</b></p>
          <p>Envío a: ${esc(o.address)}, ${esc(o.city)}, ${esc(o.dept)}.<br>
          El envío lo pagas tú a Inter Rapidísimo (desde $20.900 COP según la ciudad) y tarda de 3 a 4 días hábiles después del despacho.</p>
          <p>Garantía: si el café llega de mala calidad, te devolvemos el dinero.</p>
          <p>Amaya Café de Origen · Marquetalia, Caldas</p>`,
      }),
    });
    if (!r.ok) return new Response("no se pudo enviar el recibo: " + (await r.text()), { status: 502, headers: cors });
    await sb.from("orders").update({ status: "pagado", paid_at: new Date().toISOString(), receipt_sent_at: new Date().toISOString() }).eq("id", id);
    return new Response(JSON.stringify({ ok: true }), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response("error", { status: 500, headers: cors });
  }
});
