// Edge Function: consultar-pagamento
//
// Reconsulta o Mercado Pago de verdade pra saber se um Pix foi pago --
// usada pelo app do convidado enquanto ele espera na tela do QR code
// (polling), sem depender só do webhook (que pode demorar ou nao estar
// configurado ainda).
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

    const { pagamentoId } = await req.json();
    if (!pagamentoId) {
      return new Response(JSON.stringify({ ok: false, erro: "pagamentoId é obrigatório." }), { status: 400 });
    }

    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const accessToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!serviceRoleKey || !accessToken) {
      return new Response(JSON.stringify({ ok: false, erro: "Pagamento ainda não configurado." }), { status: 500 });
    }

    const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, serviceRoleKey);

    const { data: pagamento, error: erroBusca } = await supabaseAdmin
      .from("pagamentos")
      .select("id, status, mp_payment_id")
      .eq("id", pagamentoId)
      .maybeSingle();

    if (erroBusca || !pagamento) {
      return new Response(JSON.stringify({ ok: false, erro: "Pagamento não encontrado." }), { status: 404 });
    }

    if (pagamento.status !== "pendente" || !pagamento.mp_payment_id) {
      return new Response(JSON.stringify({ ok: true, status: pagamento.status }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    const respostaMp = await fetch(`https://api.mercadopago.com/v1/payments/${pagamento.mp_payment_id}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!respostaMp.ok) {
      return new Response(JSON.stringify({ ok: true, status: pagamento.status }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    const resultado = await respostaMp.json();
    const novoStatus = mapearStatusMp(resultado.status);

    if (novoStatus !== pagamento.status) {
      await supabaseAdmin
        .from("pagamentos")
        .update({ status: novoStatus, atualizado_em: new Date().toISOString() })
        .eq("id", pagamento.id);
    }

    return new Response(JSON.stringify({ ok: true, status: novoStatus }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, erro: String(e) }), { status: 500 });
  }
});
