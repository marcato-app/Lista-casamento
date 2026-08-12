import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";
import { supabase } from "../lib/supabaseClient";
import { criarPagamentoPix, consultarPagamento } from "../lib/mercadoPago";
import { useCores, ESPACAMENTO, RAIO, SOMBRA, larguraWeb } from "../theme/estilos";
import { confirmar } from "../lib/confirmar";

function formatarReais(valor) {
  return `R$ ${Number(valor || 0).toFixed(2).replace(".", ",")}`;
}

export default function PublicListaScreen({ slug }) {
  const cores = useCores();
  const [casal, setCasal] = useState(null);
  const [presentes, setPresentes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [naoEncontrado, setNaoEncontrado] = useState(false);
  const [presenteEscolhido, setPresenteEscolhido] = useState(null);

  const buscar = useCallback(async () => {
    setCarregando(true);
    const { data: dadosCasal } = await supabase.from("casais").select("*").eq("slug", slug).maybeSingle();
    if (!dadosCasal) {
      setNaoEncontrado(true);
      setCarregando(false);
      return;
    }
    setCasal(dadosCasal);

    const { data: dadosPresentes } = await supabase
      .from("presentes_publico")
      .select("*")
      .eq("casal_id", dadosCasal.id)
      .eq("ativo", true)
      .order("ordem", { ascending: true });
    setPresentes(dadosPresentes || []);
    setCarregando(false);
  }, [slug]);

  useEffect(() => {
    buscar();
  }, [buscar]);

  const estilos = criarEstilos(cores);

  if (carregando) {
    return (
      <SafeAreaView style={estilos.tela}>
        <ActivityIndicator color={cores.primaria} style={{ marginTop: ESPACAMENTO.xxl }} />
      </SafeAreaView>
    );
  }

  if (naoEncontrado) {
    return (
      <SafeAreaView style={estilos.tela}>
        <View style={estilos.conteudoVazio}>
          <Text style={estilos.vazio}>Essa lista de casamento não existe (ou o link está errado).</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={estilos.tela} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={estilos.conteudo}>
        <View style={larguraWeb(680)}>
          {casal.foto_capa && <Image source={{ uri: casal.foto_capa }} style={estilos.capa} />}
          <Text style={estilos.nomeCasal}>{casal.nome_casal}</Text>
          {casal.data_casamento ? <Text style={estilos.data}>{casal.data_casamento}</Text> : null}
          {casal.mensagem ? <Text style={estilos.mensagem}>{casal.mensagem}</Text> : null}

          <Text style={estilos.subtitulo}>Lista de presentes</Text>

          {presentes.length === 0 ? (
            <Text style={estilos.vazio}>O casal ainda não adicionou presentes na lista.</Text>
          ) : (
            presentes.map((presente) => {
              const completo = presente.tipo === "item" && Number(presente.arrecadado) >= Number(presente.valor);
              return (
                <View key={presente.id} style={estilos.cartaoPresente}>
                  {presente.foto_url && <Image source={{ uri: presente.foto_url }} style={estilos.fotoPresente} />}
                  <View style={{ flex: 1 }}>
                    <Text style={estilos.nomePresente}>{presente.nome}</Text>
                    {presente.descricao ? <Text style={estilos.descricaoPresente}>{presente.descricao}</Text> : null}
                    <Text style={estilos.valorPresente}>
                      {presente.tipo === "cota_livre"
                        ? `Cotas de ${formatarReais(presente.valor)} — já arrecadado ${formatarReais(presente.arrecadado)}`
                        : formatarReais(presente.valor)}
                    </Text>
                  </View>
                  {completo ? (
                    <Text style={estilos.tagCompleto}>Presenteado 🎁</Text>
                  ) : (
                    <TouchableOpacity style={estilos.botaoPresentear} onPress={() => setPresenteEscolhido(presente)}>
                      <Text style={estilos.botaoPresentearTexto}>Presentear</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {presenteEscolhido && (
        <ModalPagamento
          presente={presenteEscolhido}
          cores={cores}
          onFechar={() => {
            setPresenteEscolhido(null);
            buscar();
          }}
        />
      )}
    </SafeAreaView>
  );
}

function ModalPagamento({ presente, cores, onFechar }) {
  const [etapa, setEtapa] = useState("form"); // form | gerando | pix | aprovado
  const [nomeConvidado, setNomeConvidado] = useState("");
  const [mensagemConvidado, setMensagemConvidado] = useState("");
  const [valor, setValor] = useState(presente.tipo === "cota_livre" ? String(presente.valor) : String(presente.valor));
  const [pix, setPix] = useState(null);
  const [erro, setErro] = useState("");
  const intervaloRef = useRef(null);

  useEffect(() => {
    return () => {
      if (intervaloRef.current) clearInterval(intervaloRef.current);
    };
  }, []);

  async function gerarPix() {
    const valorNumero = Number(String(valor).replace(",", "."));
    if (!nomeConvidado.trim() || !valorNumero || valorNumero <= 0) {
      setErro("Preencha seu nome e um valor válido.");
      return;
    }
    setErro("");
    setEtapa("gerando");
    try {
      const resultado = await criarPagamentoPix({
        presenteId: presente.id,
        nomeConvidado: nomeConvidado.trim(),
        mensagemConvidado: mensagemConvidado.trim() || null,
        valor: valorNumero,
      });
      setPix(resultado);
      setEtapa("pix");

      intervaloRef.current = setInterval(async () => {
        try {
          const status = await consultarPagamento(resultado.pagamentoId);
          if (status === "aprovado") {
            clearInterval(intervaloRef.current);
            setEtapa("aprovado");
          } else if (status === "rejeitado" || status === "cancelado") {
            clearInterval(intervaloRef.current);
            setErro("O pagamento não foi aprovado. Tente novamente.");
            setEtapa("form");
          }
        } catch (_e) {
          // silencioso — próxima tentativa do intervalo tenta de novo
        }
      }, 4000);
    } catch (e) {
      setErro(e.message || "Não foi possível gerar o Pix. Tente novamente.");
      setEtapa("form");
    }
  }

  async function copiarCodigo() {
    if (!pix?.qrCode) return;
    await Clipboard.setStringAsync(pix.qrCode);
    confirmar("Copiado!", "Cole no app do seu banco na opção Pix Copia e Cola.");
  }

  const estilos = criarEstilosModal(cores);

  return (
    <View style={estilos.overlay}>
      <View style={[estilos.modal, larguraWeb(420)]}>
        {etapa === "aprovado" ? (
          <>
            <Text style={estilos.tituloModal}>Presente confirmado! 🎉</Text>
            <Text style={estilos.textoAprovado}>
              Muito obrigado, {nomeConvidado}! Seu carinho já está registrado na lista do casal.
            </Text>
            <TouchableOpacity style={estilos.botaoSalvar} onPress={onFechar}>
              <Text style={estilos.botaoSalvarTexto}>Fechar</Text>
            </TouchableOpacity>
          </>
        ) : etapa === "pix" ? (
          <>
            <Text style={estilos.tituloModal}>Escaneie ou copie o Pix</Text>
            {pix?.qrCodeBase64 && (
              <Image source={{ uri: `data:image/png;base64,${pix.qrCodeBase64}` }} style={estilos.qrCode} />
            )}
            <TouchableOpacity style={estilos.botaoCopiar} onPress={copiarCodigo}>
              <Text style={estilos.botaoCopiarTexto}>Copiar código Pix</Text>
            </TouchableOpacity>
            <View style={estilos.linhaAguardando}>
              <ActivityIndicator color={cores.primaria} size="small" />
              <Text style={estilos.textoAguardando}>Aguardando confirmação do pagamento...</Text>
            </View>
            <TouchableOpacity onPress={onFechar} style={{ marginTop: ESPACAMENTO.md }}>
              <Text style={estilos.link}>Fechar</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={estilos.tituloModal}>Presentear: {presente.nome}</Text>
            <TextInput
              style={estilos.campo}
              placeholder="Seu nome"
              placeholderTextColor={cores.textoSecundario}
              value={nomeConvidado}
              onChangeText={setNomeConvidado}
            />
            <TextInput
              style={estilos.campo}
              placeholder="Deixe um recado pro casal (opcional)"
              placeholderTextColor={cores.textoSecundario}
              value={mensagemConvidado}
              onChangeText={setMensagemConvidado}
            />
            <TextInput
              style={estilos.campo}
              placeholder="Valor (R$)"
              placeholderTextColor={cores.textoSecundario}
              keyboardType="decimal-pad"
              value={valor}
              editable={presente.tipo === "cota_livre"}
              onChangeText={setValor}
            />
            {!!erro && <Text style={estilos.erro}>{erro}</Text>}
            <View style={estilos.linhaBotoesModal}>
              <TouchableOpacity style={estilos.botaoCancelar} onPress={onFechar}>
                <Text style={estilos.botaoCancelarTexto}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={estilos.botaoSalvar} onPress={gerarPix} disabled={etapa === "gerando"}>
                {etapa === "gerando" ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={estilos.botaoSalvarTexto}>Gerar Pix</Text>
                )}
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

function criarEstilos(cores) {
  return StyleSheet.create({
    tela: { flex: 1, backgroundColor: cores.fundo },
    conteudo: { alignItems: "center", padding: ESPACAMENTO.lg, paddingBottom: ESPACAMENTO.xxl },
    conteudoVazio: { flex: 1, alignItems: "center", justifyContent: "center", padding: ESPACAMENTO.xl },
    capa: { width: "100%", height: 180, borderRadius: RAIO.xl, marginBottom: ESPACAMENTO.lg },
    nomeCasal: { fontSize: 24, fontWeight: "700", color: cores.texto, textAlign: "center" },
    data: { fontSize: 14, color: cores.textoSecundario, textAlign: "center", marginTop: ESPACAMENTO.xs },
    mensagem: {
      fontSize: 14,
      color: cores.textoSecundario,
      textAlign: "center",
      marginTop: ESPACAMENTO.md,
      fontStyle: "italic",
    },
    subtitulo: { fontSize: 16, fontWeight: "700", color: cores.texto, marginTop: ESPACAMENTO.xxl, marginBottom: ESPACAMENTO.md },
    vazio: { color: cores.textoSecundario, textAlign: "center" },
    cartaoPresente: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: cores.card,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderColor: cores.borda,
      padding: ESPACAMENTO.md,
      marginBottom: ESPACAMENTO.md,
      gap: ESPACAMENTO.md,
      ...SOMBRA,
    },
    fotoPresente: { width: 56, height: 56, borderRadius: RAIO.md },
    nomePresente: { fontSize: 15, fontWeight: "700", color: cores.texto },
    descricaoPresente: { fontSize: 13, color: cores.textoSecundario, marginTop: 2 },
    valorPresente: { fontSize: 13, color: cores.primaria, fontWeight: "700", marginTop: 4 },
    tagCompleto: { fontSize: 12, color: cores.sucesso, fontWeight: "700" },
    botaoPresentear: { backgroundColor: cores.primaria, borderRadius: RAIO.pill, paddingHorizontal: ESPACAMENTO.lg, paddingVertical: ESPACAMENTO.sm },
    botaoPresentearTexto: { color: "#FFF", fontWeight: "700", fontSize: 13 },
  });
}

function criarEstilosModal(cores) {
  return StyleSheet.create({
    overlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)",
      alignItems: "center",
      justifyContent: "center",
      padding: ESPACAMENTO.lg,
    },
    modal: { width: "100%", backgroundColor: cores.card, borderRadius: RAIO.xl, padding: ESPACAMENTO.xl },
    tituloModal: { fontSize: 18, fontWeight: "700", color: cores.texto, marginBottom: ESPACAMENTO.lg, textAlign: "center" },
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
    erro: { color: cores.erro, fontSize: 13, marginBottom: ESPACAMENTO.sm, textAlign: "center" },
    linhaBotoesModal: { flexDirection: "row", gap: ESPACAMENTO.md, marginTop: ESPACAMENTO.sm },
    botaoCancelar: { flex: 1, alignItems: "center", paddingVertical: ESPACAMENTO.md },
    botaoCancelarTexto: { color: cores.textoSecundario, fontWeight: "600" },
    botaoSalvar: { flex: 1, backgroundColor: cores.primaria, borderRadius: RAIO.md, alignItems: "center", paddingVertical: ESPACAMENTO.md },
    botaoSalvarTexto: { color: "#FFF", fontWeight: "700" },
    qrCode: { width: 220, height: 220, alignSelf: "center", marginBottom: ESPACAMENTO.lg, borderRadius: RAIO.md },
    botaoCopiar: {
      borderWidth: 1,
      borderColor: cores.primaria,
      borderRadius: RAIO.md,
      alignItems: "center",
      paddingVertical: ESPACAMENTO.md,
      marginBottom: ESPACAMENTO.lg,
    },
    botaoCopiarTexto: { color: cores.primaria, fontWeight: "700" },
    linhaAguardando: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: ESPACAMENTO.sm },
    textoAguardando: { color: cores.textoSecundario, fontSize: 13 },
    textoAprovado: { color: cores.textoSecundario, fontSize: 14, textAlign: "center", marginBottom: ESPACAMENTO.lg },
    link: { color: cores.textoSecundario, textAlign: "center", fontSize: 13 },
  });
}
