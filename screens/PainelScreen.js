import React, { useCallback, useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useCasal } from "../theme/CasalContext";
import { supabase } from "../lib/supabaseClient";
import { useCores, ESPACAMENTO, RAIO, SOMBRA, larguraWeb, FONTE_DISPLAY } from "../theme/estilos";
import { confirmar } from "../lib/confirmar";

function formatarReais(valor) {
  return `R$ ${Number(valor || 0).toFixed(2).replace(".", ",")}`;
}

export default function PainelScreen() {
  const cores = useCores();
  const { casal } = useCasal();
  const [pagamentos, setPagamentos] = useState([]);
  const [totalRepassado, setTotalRepassado] = useState(0);
  const [confirmacoes, setConfirmacoes] = useState([]);
  const [fotos, setFotos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [modalRepasseAberto, setModalRepasseAberto] = useState(false);
  const [valorRepasse, setValorRepasse] = useState("");
  const [salvandoRepasse, setSalvandoRepasse] = useState(false);

  const buscar = useCallback(async () => {
    if (!casal?.id) return;
    setCarregando(true);

    const [{ data: dadosPagamentos }, { data: dadosRepasses }, { data: dadosConfirmacoes }, { data: dadosFotos }] =
      await Promise.all([
        supabase
          .from("pagamentos")
          .select("*")
          .eq("casal_id", casal.id)
          .eq("status", "aprovado")
          .order("created_at", { ascending: false }),
        supabase.from("repasses").select("valor").eq("casal_id", casal.id),
        supabase
          .from("confirmacoes")
          .select("*")
          .eq("casal_id", casal.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("fotos_convidados")
          .select("*")
          .eq("casal_id", casal.id)
          .order("criado_em", { ascending: false }),
      ]);

    setPagamentos(dadosPagamentos || []);
    setTotalRepassado((dadosRepasses || []).reduce((soma, r) => soma + Number(r.valor), 0));
    setConfirmacoes(dadosConfirmacoes || []);
    setFotos(dadosFotos || []);
    setCarregando(false);
  }, [casal?.id]);

  useEffect(() => {
    buscar();
  }, [buscar]);

  const totalBruto = pagamentos.reduce((soma, p) => soma + Number(p.valor), 0);
  const totalTaxa = pagamentos.reduce((soma, p) => soma + Number(p.taxa_valor), 0);
  const totalLiquido = pagamentos.reduce((soma, p) => soma + Number(p.valor_liquido), 0);
  const saldoARepassar = totalLiquido - totalRepassado;

  const totalPessoasConfirmadas = confirmacoes
    .filter((c) => c.vai_comparecer)
    .reduce((soma, c) => soma + Number(c.quantidade_pessoas), 0);
  const totalNaoVao = confirmacoes.filter((c) => !c.vai_comparecer).length;
  const totalFaltamAgradecer = pagamentos.filter((p) => !p.agradecido).length;

  async function alternarAgradecido(pagamento) {
    const { error } = await supabase
      .from("pagamentos")
      .update({ agradecido: !pagamento.agradecido })
      .eq("id", pagamento.id);
    if (error) confirmar("Não deu pra atualizar", error.message);
    else buscar();
  }

  async function registrarRepasse() {
    const valorNumero = Number(String(valorRepasse).replace(",", "."));
    if (!valorNumero || valorNumero <= 0) {
      confirmar("Valor inválido", "Informe quanto foi repassado pro casal.");
      return;
    }
    setSalvandoRepasse(true);
    try {
      const { error } = await supabase
        .from("repasses")
        .insert({ casal_id: casal.id, valor: valorNumero, observacao: "Repasse manual via Pix" });
      if (error) throw error;
      setValorRepasse("");
      setModalRepasseAberto(false);
      buscar();
    } catch (e) {
      confirmar("Não deu pra registrar", e.message || String(e));
    } finally {
      setSalvandoRepasse(false);
    }
  }

  async function aprovarFoto(foto) {
    const { error } = await supabase.from("fotos_convidados").update({ aprovada: true }).eq("id", foto.id);
    if (error) confirmar("Não deu pra aprovar", error.message);
    else buscar();
  }

  function removerFoto(foto) {
    confirmar("Remover foto", "Essa foto some da galeria pros convidados também.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase.from("fotos_convidados").delete().eq("id", foto.id);
          if (error) confirmar("Não deu pra remover", error.message);
          else buscar();
        },
      },
    ]);
  }

  const estilos = criarEstilos(cores);

  if (!casal) return null;

  return (
    <SafeAreaView style={estilos.tela} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={estilos.conteudo}>
        <View style={larguraWeb(680)}>
          <Text style={estilos.titulo}>Painel de arrecadação</Text>

          {carregando ? (
            <ActivityIndicator color={cores.primaria} style={{ marginTop: ESPACAMENTO.xl }} />
          ) : (
            <>
              <View style={estilos.linhaKpis}>
                <View style={estilos.kpi}>
                  <Text style={estilos.kpiValor}>{formatarReais(totalBruto)}</Text>
                  <Text style={estilos.kpiRotulo}>Arrecadado</Text>
                </View>
                <View style={estilos.kpi}>
                  <Text style={estilos.kpiValor}>{formatarReais(totalTaxa)}</Text>
                  <Text style={estilos.kpiRotulo}>Taxa da plataforma</Text>
                </View>
                <View style={estilos.kpi}>
                  <Text style={[estilos.kpiValor, { color: cores.sucesso }]}>{formatarReais(saldoARepassar)}</Text>
                  <Text style={estilos.kpiRotulo}>A repassar</Text>
                </View>
              </View>

              <TouchableOpacity style={estilos.botaoRepasse} onPress={() => setModalRepasseAberto(true)}>
                <Text style={estilos.botaoRepasseTexto}>Registrar repasse feito pro casal</Text>
              </TouchableOpacity>

              <View style={estilos.linhaSubtituloComContagem}>
                <Text style={estilos.subtitulo}>Quem já presenteou</Text>
                {totalFaltamAgradecer > 0 && (
                  <Text style={estilos.contagemPendente}>{totalFaltamAgradecer} pra agradecer</Text>
                )}
              </View>
              {pagamentos.length === 0 ? (
                <Text style={estilos.vazio}>Ninguém presenteou ainda. Compartilhe o link da sua lista!</Text>
              ) : (
                pagamentos.map((p) => (
                  <View key={p.id} style={estilos.cartaoPagamento}>
                    <View style={{ flex: 1 }}>
                      <Text style={estilos.nomeConvidado}>{p.nome_convidado}</Text>
                      {p.mensagem_convidado ? (
                        <Text style={estilos.mensagemConvidado}>"{p.mensagem_convidado}"</Text>
                      ) : null}
                    </View>
                    <Text style={estilos.valorPagamento}>{formatarReais(p.valor)}</Text>
                    <TouchableOpacity onPress={() => alternarAgradecido(p)} style={estilos.botaoAgradecer}>
                      <Text style={p.agradecido ? estilos.agradecidoSim : estilos.agradecidoNao}>
                        {p.agradecido ? "Agradecido ✓" : "Agradecer"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}

              <Text style={[estilos.subtitulo, { marginTop: ESPACAMENTO.xxl }]}>Confirmação de presença</Text>
              <View style={estilos.linhaKpis}>
                <View style={estilos.kpi}>
                  <Text style={[estilos.kpiValor, { color: cores.sucesso }]}>{totalPessoasConfirmadas}</Text>
                  <Text style={estilos.kpiRotulo}>Pessoas confirmadas</Text>
                </View>
                <View style={estilos.kpi}>
                  <Text style={estilos.kpiValor}>{totalNaoVao}</Text>
                  <Text style={estilos.kpiRotulo}>Avisaram que não vão</Text>
                </View>
              </View>

              {confirmacoes.length === 0 ? (
                <Text style={estilos.vazio}>Ninguém confirmou presença ainda.</Text>
              ) : (
                confirmacoes.map((c) => (
                  <View key={c.id} style={estilos.cartaoPagamento}>
                    <View style={{ flex: 1 }}>
                      <Text style={estilos.nomeConvidado}>{c.nome_convidado}</Text>
                      {c.mensagem ? <Text style={estilos.mensagemConvidado}>"{c.mensagem}"</Text> : null}
                    </View>
                    <Text style={[estilos.valorPagamento, { color: c.vai_comparecer ? cores.sucesso : cores.textoSecundario }]}>
                      {c.vai_comparecer ? `Vai · ${c.quantidade_pessoas}p` : "Não vai"}
                    </Text>
                  </View>
                ))
              )}

              <Text style={[estilos.subtitulo, { marginTop: ESPACAMENTO.xxl }]}>Galeria de fotos</Text>
              {fotos.length === 0 ? (
                <Text style={estilos.vazio}>Nenhum convidado enviou foto ainda.</Text>
              ) : (
                <View style={estilos.gradeFotos}>
                  {fotos.map((foto) => (
                    <View key={foto.id} style={estilos.cartaoFoto}>
                      <Image source={{ uri: foto.foto_url }} style={estilos.imagemFoto} />
                      <Text style={estilos.nomeFoto} numberOfLines={1}>
                        {foto.nome_convidado}
                      </Text>
                      <View style={estilos.linhaAcoesFoto}>
                        {!foto.aprovada && (
                          <TouchableOpacity onPress={() => aprovarFoto(foto)}>
                            <Text style={estilos.acaoAprovar}>Aprovar</Text>
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity onPress={() => removerFoto(foto)}>
                          <Text style={estilos.acaoRemover}>Remover</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>

      {modalRepasseAberto && (
        <View style={estilos.overlay}>
          <View style={[estilos.modal, larguraWeb(400)]}>
            <Text style={estilos.tituloModal}>Registrar repasse</Text>
            <Text style={estilos.subtituloModal}>
              Saldo disponível pra repassar: {formatarReais(saldoARepassar)}
            </Text>
            <TextInput
              style={estilos.campo}
              placeholder="Valor repassado (R$)"
              placeholderTextColor={cores.textoSecundario}
              keyboardType="decimal-pad"
              value={valorRepasse}
              onChangeText={setValorRepasse}
            />
            <View style={estilos.linhaBotoesModal}>
              <TouchableOpacity style={estilos.botaoCancelar} onPress={() => setModalRepasseAberto(false)}>
                <Text style={estilos.botaoCancelarTexto}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={estilos.botaoSalvar} onPress={registrarRepasse} disabled={salvandoRepasse}>
                {salvandoRepasse ? <ActivityIndicator color="#FFF" /> : <Text style={estilos.botaoSalvarTexto}>Confirmar</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

function criarEstilos(cores) {
  return StyleSheet.create({
    tela: { flex: 1, backgroundColor: cores.fundo },
    conteudo: { alignItems: "center", padding: ESPACAMENTO.lg, paddingBottom: ESPACAMENTO.xxl },
    titulo: { fontSize: 24, color: cores.texto, marginBottom: ESPACAMENTO.lg, fontFamily: FONTE_DISPLAY },
    linhaKpis: { flexDirection: "row", gap: ESPACAMENTO.md, marginBottom: ESPACAMENTO.lg },
    kpi: {
      flex: 1,
      backgroundColor: cores.card,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderColor: cores.borda,
      padding: ESPACAMENTO.md,
      alignItems: "center",
      ...SOMBRA,
    },
    kpiValor: { fontSize: 16, fontWeight: "700", color: cores.texto },
    kpiRotulo: { fontSize: 11, color: cores.textoSecundario, marginTop: 4, textAlign: "center" },
    botaoRepasse: {
      backgroundColor: cores.primariaClara,
      borderRadius: RAIO.md,
      paddingVertical: ESPACAMENTO.md,
      alignItems: "center",
      marginBottom: ESPACAMENTO.xl,
    },
    botaoRepasseTexto: { color: cores.primaria, fontWeight: "700", fontSize: 13 },
    subtitulo: { fontSize: 15, fontWeight: "700", color: cores.texto, marginBottom: ESPACAMENTO.md },
    linhaSubtituloComContagem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    contagemPendente: {
      fontSize: 11,
      fontWeight: "700",
      color: cores.aviso,
      backgroundColor: cores.avisoFundo,
      paddingHorizontal: ESPACAMENTO.sm,
      paddingVertical: 3,
      borderRadius: RAIO.pill,
      marginBottom: ESPACAMENTO.md,
    },
    botaoAgradecer: { marginLeft: ESPACAMENTO.sm },
    agradecidoSim: { fontSize: 10.5, fontWeight: "700", color: cores.sucesso },
    agradecidoNao: { fontSize: 10.5, fontWeight: "700", color: cores.textoSecundario },
    vazio: { color: cores.textoSecundario, textAlign: "center", marginTop: ESPACAMENTO.lg },
    cartaoPagamento: {
      flexDirection: "row",
      backgroundColor: cores.card,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderColor: cores.borda,
      padding: ESPACAMENTO.md,
      marginBottom: ESPACAMENTO.sm,
      alignItems: "center",
    },
    nomeConvidado: { fontSize: 14, fontWeight: "700", color: cores.texto },
    mensagemConvidado: { fontSize: 12, color: cores.textoSecundario, marginTop: 2, fontStyle: "italic" },
    valorPagamento: { fontSize: 14, fontWeight: "700", color: cores.sucesso },
    overlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0,0,0,0.4)",
      alignItems: "center",
      justifyContent: "center",
      padding: ESPACAMENTO.lg,
    },
    modal: { width: "100%", backgroundColor: cores.card, borderRadius: RAIO.xl, padding: ESPACAMENTO.xl },
    tituloModal: { fontSize: 18, fontWeight: "700", color: cores.texto, marginBottom: ESPACAMENTO.xs },
    subtituloModal: { fontSize: 13, color: cores.textoSecundario, marginBottom: ESPACAMENTO.lg },
    campo: {
      borderWidth: 1,
      borderColor: cores.borda,
      backgroundColor: cores.fundo,
      borderRadius: RAIO.md,
      paddingHorizontal: ESPACAMENTO.lg,
      paddingVertical: ESPACAMENTO.md,
      fontSize: 15,
      color: cores.texto,
      marginBottom: ESPACAMENTO.md,
    },
    linhaBotoesModal: { flexDirection: "row", gap: ESPACAMENTO.md, marginTop: ESPACAMENTO.sm },
    botaoCancelar: { flex: 1, alignItems: "center", paddingVertical: ESPACAMENTO.md },
    botaoCancelarTexto: { color: cores.textoSecundario, fontWeight: "600" },
    botaoSalvar: { flex: 1, backgroundColor: cores.primaria, borderRadius: RAIO.md, alignItems: "center", paddingVertical: ESPACAMENTO.md },
    botaoSalvarTexto: { color: "#FFF", fontWeight: "700" },
    gradeFotos: { flexDirection: "row", flexWrap: "wrap", gap: ESPACAMENTO.sm },
    cartaoFoto: {
      width: 112,
      backgroundColor: cores.card,
      borderRadius: RAIO.md,
      borderWidth: 1,
      borderColor: cores.borda,
      padding: ESPACAMENTO.xs,
    },
    imagemFoto: { width: "100%", height: 96, borderRadius: RAIO.sm, marginBottom: ESPACAMENTO.xs },
    nomeFoto: { fontSize: 11, fontWeight: "600", color: cores.texto },
    linhaAcoesFoto: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
    acaoAprovar: { fontSize: 10.5, fontWeight: "700", color: cores.sucesso },
    acaoRemover: { fontSize: 10.5, fontWeight: "700", color: cores.erro },
  });
}
