// Edge Function: criar-pagamento-pix
//
// Gera uma cobranca Pix avulsa (Mercado Pago, Payments API) pro
// convidado presentear um item ou cota da lista. Nao exige login do
// convidado -- roda com a anon key, mas toda escrita na tabela
// "pagamentos" usa a service role (o convidado nunca grava direto).
//
// Segredo necessario (via `supabase secrets set`):
//   MERCADOPAGO_ACCESS_TOKEN — access token da conta Mercado Pago que
//   recebe os Pix (a mesma conta usada pelo Marcato, se for o caso).

import { createClient } from "jsr:@supabase/supabase-js@2";

const MP_PAYMENTS_URL = "https://api.mercadopago.com/v1/payments";

function gerarEmailFicticio(nome: string) {
  const base = String(nome)
    .normalize("NFD")
    .replace(new RegExp("[\\u0300-\\u036f]", "g"), "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/(^\.|\.$)/g, "") || "convidado";
  return `${base}.${Date.now()}@convidados.listacasamento.app`;
}

Deno.serve(async (req) => {
  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ ok: false, erro: "Método não permitido" }), { status: 405 });
    }

    const { presenteId, nomeConvidado, mensagemConvidado, valor } = await req.json();

    if (!presenteId || !nomeConvidado || !valor || Number(valor) <= 0) {
      return new Response(
        JSON.stringify({ ok: false, erro: "presenteId, nomeConvidado e valor são obrigatórios." }),
        { status: 400 }
      );
    }

    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const accessToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!serviceRoleKey || !accessToken) {
      return new Response(JSON.stringify({ ok: false, erro: "Pagamento ainda não configurado." }), { status: 500 });
    }

    const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, serviceRoleKey);

    const { data: presente, error: erroPresente } = await supabaseAdmin
      .from("presentes")
      .select("id, nome, casal_id, casais(nome_casal, taxa_percentual)")
      .eq("id", presenteId)
      .maybeSingle();

    if (erroPresente || !presente) {
      return new Response(JSON.stringify({ ok: false, erro: "Presente não encontrado." }), { status: 404 });
    }

    const valorNumero = Number(valor);
    const taxaPercentual = Number(presente.casais?.taxa_percentual ?? 7);
    const taxaValor = Math.round(valorNumero * (taxaPercentual / 100) * 100) / 100;
    const valorLiquido = Math.round((valorNumero - taxaValor) * 100) / 100;

    const { data: pagamento, error: erroInsert } = await supabaseAdmin
      .from("pagamentos")
      .insert({
        presente_id: presente.id,
        casal_id: presente.casal_id,
        nome_convidado: String(nomeConvidado).trim(),
        mensagem_convidado: mensagemConvidado ? String(mensagemConvidado).trim() : null,
        valor: valorNumero,
        taxa_valor: taxaValor,
        valor_liquido: valorLiquido,
        status: "pendente",
      })
      .select()
      .single();

    if (erroInsert) throw erroInsert;

    const respostaMp = await fetch(MP_PAYMENTS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": pagamento.id,
      },
      body: JSON.stringify({
        transaction_amount: valorNumero,
        description: `Presente: ${presente.nome} — ${presente.casais?.nome_casal ?? ""}`.trim(),
        payment_method_id: "pix",
        external_reference: pagamento.id,
        payer: { email: gerarEmailFicticio(nomeConvidado), first_name: String(nomeConvidado).trim() },
      }),
    });

    const resultado = await respostaMp.json();
    if (!respostaMp.ok) {
      await supabaseAdmin.from("pagamentos").update({ status: "rejeitado" }).eq("id", pagamento.id);
      return new Response(
        JSON.stringify({ ok: false, erro: "Mercado Pago recusou o pagamento.", detalhe: resultado }),
        { status: 502 }
      );
    }

    await supabaseAdmin
      .from("pagamentos")
      .update({ mp_payment_id: String(resultado.id) })
      .eq("id", pagamento.id);

    const dadosPix = resultado.point_of_interaction?.transaction_data || {};

    return new Response(
      JSON.stringify({
        ok: true,
        pagamentoId: pagamento.id,
        qrCode: dadosPix.qr_code || null,
        qrCodeBase64: dadosPix.qr_code_base64 || null,
        ticketUrl: dadosPix.ticket_url || null,
      }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, erro: String(e) }), { status: 500 });
  }
});
