import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Image, Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";
import { supabase } from "../lib/supabaseClient";
import { criarPagamentoPix, consultarPagamento } from "../lib/mercadoPago";
import { useCores, ESPACAMENTO, RAIO, SOMBRA, larguraWeb, clarearCor, FONTES, FONTE_DISPLAY } from "../theme/estilos";
import { confirmar } from "../lib/confirmar";
import { dataIsoPorExtenso, diasParaData } from "../lib/data";

function abrirNoMapa(endereco) {
  const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}`;
  Linking.openURL(url);
}

function formatarReais(valor) {
  return `R$ ${Number(valor || 0).toFixed(2).replace(".", ",")}`;
}

export default function PublicListaScreen({ slug }) {
  const cores = useCores();
  const [casal, setCasal] = useState(null);
  const [presentes, setPresentes] = useState([]);
  const [fotos, setFotos] = useState([]);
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

    const [{ data: dadosPresentes }, { data: dadosFotos }] = await Promise.all([
      supabase
        .from("presentes_publico")
        .select("*")
        .eq("casal_id", dadosCasal.id)
        .eq("ativo", true)
        .order("ordem", { ascending: true }),
      supabase
        .from("fotos_convidados")
        .select("*")
        .eq("casal_id", dadosCasal.id)
        .eq("aprovada", true)
        .order("criado_em", { ascending: false }),
    ]);
    setPresentes(dadosPresentes || []);
    setFotos(dadosFotos || []);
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

  const coresPagina = {
    ...cores,
    primaria: casal.cor_primaria || cores.primaria,
    primariaClara: clarearCor(casal.cor_primaria || cores.primaria),
  };
  const estilosPagina = criarEstilos(coresPagina);

  return (
    <SafeAreaView style={estilosPagina.tela} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={estilosPagina.conteudo}>
        <View style={larguraWeb(680)}>
          {casal.foto_capa && <Image source={{ uri: casal.foto_capa }} style={estilosPagina.capa} />}
          <Text style={estilosPagina.nomeCasal}>{casal.nome_casal}</Text>
          {casal.data_casamento ? (
            <Text style={estilosPagina.data}>{dataIsoPorExtenso(casal.data_casamento)}</Text>
          ) : null}
          {(() => {
            const dias = diasParaData(casal.data_casamento);
            if (dias === null) return null;
            return (
              <Text style={estilosPagina.contagem}>
                {dias === 0 ? "É hoje! 🎉" : `Faltam ${dias} dia${dias === 1 ? "" : "s"}`}
              </Text>
            );
          })()}
          {casal.mensagem ? <Text style={estilosPagina.mensagem}>{casal.mensagem}</Text> : null}

          {casal.historia ? (
            <View style={estilosPagina.historiaCartao}>
              <Text style={estilosPagina.rsvpTitulo}>Nossa história</Text>
              <Text style={estilosPagina.historiaTexto}>{casal.historia}</Text>
            </View>
          ) : null}

          {(casal.local_cerimonia || casal.local_festa) && (
            <View style={estilosPagina.linhaEventos}>
              {casal.local_cerimonia && (
                <View style={estilosPagina.cartaoEvento}>
                  <Text style={estilosPagina.eventoTitulo}>Cerimônia</Text>
                  {casal.horario_cerimonia ? (
                    <Text style={estilosPagina.eventoHorario}>{casal.horario_cerimonia}</Text>
                  ) : null}
                  <Text style={estilosPagina.eventoEndereco}>{casal.local_cerimonia}</Text>
                  <TouchableOpacity onPress={() => abrirNoMapa(casal.local_cerimonia)}>
                    <Text style={estilosPagina.eventoLink}>Ver no mapa</Text>
                  </TouchableOpacity>
                </View>
              )}
              {casal.local_festa && (
                <View style={estilosPagina.cartaoEvento}>
                  <Text style={estilosPagina.eventoTitulo}>Festa</Text>
                  {casal.horario_festa ? (
                    <Text style={estilosPagina.eventoHorario}>{casal.horario_festa}</Text>
                  ) : null}
                  <Text style={estilosPagina.eventoEndereco}>{casal.local_festa}</Text>
                  <TouchableOpacity onPress={() => abrirNoMapa(casal.local_festa)}>
                    <Text style={estilosPagina.eventoLink}>Ver no mapa</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          <SecaoRSVP casalId={casal.id} cores={coresPagina} estilosPagina={estilosPagina} />

          <Text style={estilosPagina.subtitulo}>Lista de presentes</Text>

          {presentes.length === 0 ? (
            <Text style={estilosPagina.vazio}>O casal ainda não adicionou presentes na lista.</Text>
          ) : (
            presentes.map((presente) => {
              const completo = presente.tipo === "item" && Number(presente.arrecadado) >= Number(presente.valor);
              return (
                <View key={presente.id} style={estilosPagina.cartaoPresente}>
                  {presente.foto_url && <Image source={{ uri: presente.foto_url }} style={estilosPagina.fotoPresente} />}
                  <View style={{ flex: 1 }}>
                    <Text style={estilosPagina.nomePresente}>{presente.nome}</Text>
                    {presente.descricao ? <Text style={estilosPagina.descricaoPresente}>{presente.descricao}</Text> : null}
                    <Text style={estilosPagina.valorPresente}>
                      {presente.tipo === "cota_livre"
                        ? `Cotas de ${formatarReais(presente.valor)} — já arrecadado ${formatarReais(presente.arrecadado)}`
                        : formatarReais(presente.valor)}
                    </Text>
                  </View>
                  {completo ? (
                    <Text style={estilosPagina.tagCompleto}>Presenteado 🎁</Text>
                  ) : (
                    <TouchableOpacity style={estilosPagina.botaoPresentear} onPress={() => setPresenteEscolhido(presente)}>
                      <Text style={estilosPagina.botaoPresentearTexto}>Presentear</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })
          )}

          <SecaoGaleria casalId={casal.id} fotos={fotos} cores={coresPagina} estilosPagina={estilosPagina} onEnviada={buscar} />
        </View>
      </ScrollView>

      {presenteEscolhido && (
        <ModalPagamento
          presente={presenteEscolhido}
          cores={coresPagina}
          onFechar={() => {
            setPresenteEscolhido(null);
            buscar();
          }}
        />
      )}
    </SafeAreaView>
  );
}

function SecaoRSVP({ casalId, cores, estilosPagina }) {
  const [nome, setNome] = useState("");
  const [vaiComparecer, setVaiComparecer] = useState(null);
  const [quantidadePessoas, setQuantidadePessoas] = useState("1");
  const [mensagem, setMensagem] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [confirmado, setConfirmado] = useState(false);

  async function enviarConfirmacao() {
    if (!nome.trim() || vaiComparecer === null) {
      confirmar("Preencha tudo", "Seu nome e se você vai comparecer são obrigatórios.");
      return;
    }
    const quantidadeNumero = vaiComparecer ? Math.max(1, Number(quantidadePessoas) || 1) : 1;

    setEnviando(true);
    try {
      const { error } = await supabase.from("confirmacoes").insert({
        casal_id: casalId,
        nome_convidado: nome.trim(),
        vai_comparecer: vaiComparecer,
        quantidade_pessoas: quantidadeNumero,
        mensagem: mensagem.trim() || null,
      });
      if (error) throw error;
      setConfirmado(true);
    } catch (e) {
      confirmar("Não deu pra enviar", e.message || String(e));
    } finally {
      setEnviando(false);
    }
  }

  if (confirmado) {
    return (
      <View style={estilosPagina.rsvpCartao}>
        <Text style={estilosPagina.rsvpTitulo}>
          {vaiComparecer ? "Presença confirmada! 🎉" : "Que pena que não vai dar! 💌"}
        </Text>
        <Text style={estilosPagina.mensagem}>Obrigado por avisar, {nome}.</Text>
      </View>
    );
  }

  return (
    <View style={estilosPagina.rsvpCartao}>
      <Text style={estilosPagina.rsvpTitulo}>Confirme sua presença</Text>

      <TextInput
        style={estilosPagina.rsvpCampo}
        placeholder="Seu nome"
        placeholderTextColor={cores.textoSecundario}
        value={nome}
        onChangeText={setNome}
      />

      <View style={estilosPagina.rsvpLinhaBotoes}>
        <TouchableOpacity
          style={[estilosPagina.rsvpBotaoOpcao, vaiComparecer === true && estilosPagina.rsvpBotaoOpcaoAtiva]}
          onPress={() => setVaiComparecer(true)}
        >
          <Text style={vaiComparecer === true ? estilosPagina.rsvpBotaoOpcaoTextoAtivo : estilosPagina.rsvpBotaoOpcaoTexto}>
            Vou comparecer
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[estilosPagina.rsvpBotaoOpcao, vaiComparecer === false && estilosPagina.rsvpBotaoOpcaoAtiva]}
          onPress={() => setVaiComparecer(false)}
        >
          <Text style={vaiComparecer === false ? estilosPagina.rsvpBotaoOpcaoTextoAtivo : estilosPagina.rsvpBotaoOpcaoTexto}>
            Não vou poder ir
          </Text>
        </TouchableOpacity>
      </View>

      {vaiComparecer === true && (
        <TextInput
          style={estilosPagina.rsvpCampo}
          placeholder="Quantas pessoas (incluindo você)"
          placeholderTextColor={cores.textoSecundario}
          keyboardType="number-pad"
          value={quantidadePessoas}
          onChangeText={setQuantidadePessoas}
        />
      )}

      <TextInput
        style={estilosPagina.rsvpCampo}
        placeholder="Recado pro casal (opcional)"
        placeholderTextColor={cores.textoSecundario}
        value={mensagem}
        onChangeText={setMensagem}
      />

      <TouchableOpacity style={estilosPagina.botaoPresentear} onPress={enviarConfirmacao} disabled={enviando}>
        {enviando ? <ActivityIndicator color="#FFF" /> : <Text style={estilosPagina.botaoPresentearTexto}>Confirmar</Text>}
      </TouchableOpacity>
    </View>
  );
}

function SecaoGaleria({ casalId, fotos, cores, estilosPagina, onEnviada }) {
  const [nome, setNome] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mostrarForm, setMostrarForm] = useState(false);

  async function escolherEEnviar() {
    if (!nome.trim()) {
      confirmar("Falta seu nome", "Preencha seu nome antes de escolher a foto.");
      return;
    }

    const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissao.granted) {
      confirmar("Precisamos da permissão", "Autorize o acesso às fotos.");
      return;
    }
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (resultado.canceled) return;

    setEnviando(true);
    try {
      const arquivo = resultado.assets[0];
      const resposta = await fetch(arquivo.uri);
      const bytes = await resposta.arrayBuffer();
      const caminho = `convidados/${casalId}/${Date.now()}.jpg`;

      const { error: erroUpload } = await supabase.storage
        .from("capas")
        .upload(caminho, bytes, { contentType: "image/jpeg" });
      if (erroUpload) throw erroUpload;

      const { data } = supabase.storage.from("capas").getPublicUrl(caminho);

      const { error: erroInsert } = await supabase.from("fotos_convidados").insert({
        casal_id: casalId,
        nome_convidado: nome.trim(),
        foto_url: data.publicUrl,
      });
      if (erroInsert) throw erroInsert;

      confirmar("Foto enviada!", "Ela aparece na galeria assim que o casal aprovar.");
      setNome("");
      setMostrarForm(false);
      onEnviada();
    } catch (e) {
      confirmar("Não deu pra enviar", e.message || String(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <View style={estilosPagina.galeriaWrap}>
      <Text style={estilosPagina.subtitulo}>Galeria</Text>

      {fotos.length === 0 ? (
        <Text style={estilosPagina.vazio}>Nenhuma foto ainda — seja o primeiro a compartilhar!</Text>
      ) : (
        <View style={estilosPagina.gradeFotos}>
          {fotos.map((foto) => (
            <Image key={foto.id} source={{ uri: foto.foto_url }} style={estilosPagina.fotoGaleria} />
          ))}
        </View>
      )}

      {mostrarForm ? (
        <View style={estilosPagina.formGaleria}>
          <TextInput
            style={estilosPagina.rsvpCampo}
            placeholder="Seu nome"
            placeholderTextColor={cores.textoSecundario}
            value={nome}
            onChangeText={setNome}
          />
          <TouchableOpacity style={estilosPagina.botaoPresentear} onPress={escolherEEnviar} disabled={enviando}>
            {enviando ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={estilosPagina.botaoPresentearTexto}>Escolher e enviar foto</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity style={estilosPagina.botaoAdicionarFoto} onPress={() => setMostrarForm(true)}>
          <Text style={estilosPagina.botaoAdicionarFotoTexto}>+ Adicionar uma foto</Text>
        </TouchableOpacity>
      )}
    </View>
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
    nomeCasal: { fontSize: 32, color: cores.texto, textAlign: "center", fontFamily: FONTE_DISPLAY },
    data: { fontSize: 14, color: cores.textoSecundario, textAlign: "center", marginTop: ESPACAMENTO.xs, fontFamily: FONTES.medium },
    contagem: {
      fontSize: 13,
      color: cores.primaria,
      textAlign: "center",
      marginTop: ESPACAMENTO.xs,
      fontFamily: FONTES.semiBold,
    },
    historiaCartao: {
      backgroundColor: cores.card,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderColor: cores.borda,
      padding: ESPACAMENTO.lg,
      marginTop: ESPACAMENTO.xl,
    },
    historiaTexto: { fontSize: 14, color: cores.textoSecundario, lineHeight: 21, fontFamily: FONTES.regular },
    linhaEventos: { flexDirection: "row", gap: ESPACAMENTO.md, marginTop: ESPACAMENTO.xl },
    cartaoEvento: {
      flex: 1,
      backgroundColor: cores.card,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderColor: cores.borda,
      padding: ESPACAMENTO.lg,
    },
    eventoTitulo: { fontSize: 15, color: cores.texto, marginBottom: ESPACAMENTO.xs, fontFamily: FONTE_DISPLAY },
    eventoHorario: { fontSize: 13, color: cores.primaria, fontFamily: FONTES.bold, marginBottom: 4 },
    eventoEndereco: { fontSize: 12.5, color: cores.textoSecundario, marginBottom: ESPACAMENTO.sm, fontFamily: FONTES.regular },
    eventoLink: { fontSize: 12, color: cores.primaria, fontFamily: FONTES.semiBold },
    mensagem: {
      fontSize: 14,
      color: cores.textoSecundario,
      textAlign: "center",
      marginTop: ESPACAMENTO.md,
      fontStyle: "italic",
      fontFamily: FONTES.regular,
    },
    subtitulo: {
      fontSize: 18,
      color: cores.texto,
      marginTop: ESPACAMENTO.xxl,
      marginBottom: ESPACAMENTO.md,
      fontFamily: FONTE_DISPLAY,
    },
    vazio: { color: cores.textoSecundario, textAlign: "center", fontFamily: FONTES.regular },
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
    nomePresente: { fontSize: 15, color: cores.texto, fontFamily: FONTES.semiBold },
    descricaoPresente: { fontSize: 13, color: cores.textoSecundario, marginTop: 2, fontFamily: FONTES.regular },
    valorPresente: { fontSize: 13, color: cores.primaria, marginTop: 4, fontFamily: FONTES.bold },
    tagCompleto: { fontSize: 12, color: cores.sucesso, fontFamily: FONTES.bold },
    botaoPresentear: { backgroundColor: cores.primaria, borderRadius: RAIO.pill, paddingHorizontal: ESPACAMENTO.lg, paddingVertical: ESPACAMENTO.sm },
    botaoPresentearTexto: { color: "#FFF", fontSize: 13, fontFamily: FONTES.semiBold },
    rsvpCartao: {
      backgroundColor: cores.card,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderColor: cores.borda,
      padding: ESPACAMENTO.lg,
      marginTop: ESPACAMENTO.xl,
      ...SOMBRA,
    },
    rsvpTitulo: { fontSize: 17, color: cores.texto, marginBottom: ESPACAMENTO.md, fontFamily: FONTE_DISPLAY },
    rsvpCampo: {
      borderWidth: 1,
      borderColor: cores.borda,
      backgroundColor: cores.fundo,
      borderRadius: RAIO.md,
      paddingHorizontal: ESPACAMENTO.lg,
      paddingVertical: ESPACAMENTO.md,
      fontSize: 14,
      color: cores.texto,
      marginBottom: ESPACAMENTO.md,
      fontFamily: FONTES.regular,
    },
    rsvpLinhaBotoes: { flexDirection: "row", gap: ESPACAMENTO.sm, marginBottom: ESPACAMENTO.md },
    rsvpBotaoOpcao: {
      flex: 1,
      borderWidth: 1,
      borderColor: cores.borda,
      borderRadius: RAIO.md,
      paddingVertical: ESPACAMENTO.sm,
      alignItems: "center",
    },
    rsvpBotaoOpcaoAtiva: { backgroundColor: cores.primariaClara, borderColor: cores.primaria },
    rsvpBotaoOpcaoTexto: { color: cores.textoSecundario, fontSize: 12.5, fontFamily: FONTES.semiBold },
    rsvpBotaoOpcaoTextoAtivo: { color: cores.primaria, fontSize: 12.5, fontFamily: FONTES.semiBold },
    galeriaWrap: { marginTop: ESPACAMENTO.xxl },
    gradeFotos: { flexDirection: "row", flexWrap: "wrap", gap: ESPACAMENTO.sm, marginBottom: ESPACAMENTO.lg },
    fotoGaleria: { width: 104, height: 104, borderRadius: RAIO.md },
    formGaleria: { backgroundColor: cores.card, borderRadius: RAIO.lg, borderWidth: 1, borderColor: cores.borda, padding: ESPACAMENTO.lg },
    botaoAdicionarFoto: {
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: cores.primaria,
      borderRadius: RAIO.md,
      alignItems: "center",
      paddingVertical: ESPACAMENTO.md,
    },
    botaoAdicionarFotoTexto: { color: cores.primaria, fontSize: 13, fontFamily: FONTES.semiBold },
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
    tituloModal: { fontSize: 20, color: cores.texto, marginBottom: ESPACAMENTO.lg, textAlign: "center", fontFamily: FONTE_DISPLAY },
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
