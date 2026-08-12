// Integração com o Mercado Pago (Pix avulso por presente/cota, via Edge
// Functions "criar-pagamento-pix" e "consultar-pagamento"). O Access
// Token fica só no servidor (segredo da Edge Function), nunca aqui.
import { supabase } from "./supabaseClient";

// Gera a cobrança Pix pro presente escolhido. Retorna o QR code (texto
// "copia e cola" + imagem base64) pra o convidado pagar sem sair do app.
export async function criarPagamentoPix({ presenteId, nomeConvidado, mensagemConvidado, valor }) {
  const { data, error } = await supabase.functions.invoke("criar-pagamento-pix", {
    body: { presenteId, nomeConvidado, mensagemConvidado, valor },
  });

  if (error) throw error;
  if (!data?.ok) throw new Error(data?.erro || "Não foi possível gerar o Pix.");

  return data;
}

// Consulta o status de um pagamento -- reconsulta o Mercado Pago de
// verdade (não só o banco), então funciona mesmo antes do webhook
// confirmar sozinho (equivalente ao botão "Já paguei, conferir de novo"
// do Marcato).
export async function consultarPagamento(pagamentoId) {
  const { data, error } = await supabase.functions.invoke("consultar-pagamento", {
    body: { pagamentoId },
  });

  if (error) throw error;
  if (!data?.ok) throw new Error(data?.erro || "Não foi possível consultar o pagamento.");

  return data.status;
}
