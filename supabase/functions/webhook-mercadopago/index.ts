// Edge Function: webhook-mercadopago
//
// Recebe as notificacoes do Mercado Pago sobre pagamentos Pix. Nunca
// confia no corpo da notificacao pra decidir o status: sempre busca o
// pagamento de verdade na API do Mercado Pago usando o id recebido, e
// so entao atualiza o banco (via external_reference, que e o id da
// nossa linha em "pagamentos").
//
// Configurar essa URL como webhook no painel do Mercado Pago
// (Developers > Sua aplicacao > Webhooks), evento "Pagamentos".
//
// Segredos necessarios: MERCADOPAGO_ACCESS_TOKEN, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from "jsr:@supabase/supabase-js@2";

function mapearStatusMp(statusMp: string) {
  if (statusMp === "approved") return "aprovado";
  if (statusMp === "rejected" || statusMp === "cancelled") return "cancelado";
  return "pendente";
}

Deno.serve(async (req) => {
  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ ok: false, erro: "Método não permitido" }), { status: 405 });
    }

    const payload = await req.json().catch(() => ({}));
    const url = new URL(req.url);

    if (payload?.type && payload.type !== "payment") {
      return new Response(JSON.stringify({ ok: true, ignorado: true }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    const paymentId = payload?.data?.id || url.searchParams.get("data.id") || url.searchParams.get("id");
    if (!paymentId) {
      return new Response(JSON.stringify({ ok: true, ignorado: true }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    const accessToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!accessToken || !serviceRoleKey) {
      return new Response(JSON.stringify({ ok: false, erro: "Config ausente." }), { status: 500 });
    }

    const respostaMp = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!respostaMp.ok) {
      return new Response(JSON.stringify({ ok: false, erro: "Não consegui consultar o Mercado Pago." }), {
        status: 502,
      });
    }

    const pagamentoMp = await respostaMp.json();
    const pagamentoId = pagamentoMp.external_reference;
    if (!pagamentoId) {
      return new Response(JSON.stringify({ ok: true, semReferencia: true }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, serviceRoleKey);
    const novoStatus = mapearStatusMp(pagamentoMp.status);

    await supabaseAdmin
      .from("pagamentos")
      .update({
        status: novoStatus,
        mp_payment_id: String(pagamentoMp.id),
        atualizado_em: new Date().toISOString(),
      })
      .eq("id", pagamentoId);

    return new Response(JSON.stringify({ ok: true }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, erro: String(e) }), { status: 500 });
  }
});
