import React, { useCallback, useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { useCasal } from "../theme/CasalContext";
import { useAuth } from "../theme/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { useCores, ESPACAMENTO, RAIO, SOMBRA, larguraWeb, FONTE_DISPLAY } from "../theme/estilos";
import { confirmar } from "../lib/confirmar";

const PRESENTE_VAZIO = { nome: "", descricao: "", valor: "", tipo: "item", foto_url: null };

export default function ListaScreen() {
  const cores = useCores();
  const { user } = useAuth();
  const { casal } = useCasal();
  const [presentes, setPresentes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [form, setForm] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState(false);

  const buscar = useCallback(async () => {
    if (!casal?.id) return;
    setCarregando(true);
    const { data, error } = await supabase
      .from("presentes_publico")
      .select("*")
      .eq("casal_id", casal.id)
      .order("ordem", { ascending: true });
    if (!error) setPresentes(data || []);
    setCarregando(false);
  }, [casal?.id]);

  useEffect(() => {
    buscar();
  }, [buscar]);

  function abrirNovo() {
    setForm({ ...PRESENTE_VAZIO });
  }

  function abrirEdicao(presente) {
    setForm({
      id: presente.id,
      nome: presente.nome,
      descricao: presente.descricao || "",
      valor: String(presente.valor),
      tipo: presente.tipo,
      foto_url: presente.foto_url,
    });
  }

  async function escolherFoto() {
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

    setEnviandoFoto(true);
    try {
      const arquivo = resultado.assets[0];
      const resposta = await fetch(arquivo.uri);
      const bytes = await resposta.arrayBuffer();
      const caminho = `${user.id}/presente-${Date.now()}.jpg`;
      const { error: erroUpload } = await supabase.storage
        .from("capas")
        .upload(caminho, bytes, { contentType: "image/jpeg", upsert: true });
      if (erroUpload) throw erroUpload;
      const { data } = supabase.storage.from("capas").getPublicUrl(caminho);
      setForm((f) => ({ ...f, foto_url: data.publicUrl }));
    } catch (e) {
      confirmar("Não deu pra enviar a foto", e.message || String(e));
    } finally {
      setEnviandoFoto(false);
    }
  }

  async function salvarPresente() {
    const valorNumero = Number(String(form.valor).replace(",", "."));
    if (!form.nome.trim() || !valorNumero || valorNumero <= 0) {
      confirmar("Preencha tudo", "Nome e valor (maior que zero) são obrigatórios.");
      return;
    }

    setSalvando(true);
    try {
      const dados = {
        nome: form.nome.trim(),
        descricao: form.descricao.trim() || null,
        valor: valorNumero,
        tipo: form.tipo,
        foto_url: form.foto_url,
      };

      if (form.id) {
        const { error } = await supabase.from("presentes").update(dados).eq("id", form.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("presentes")
          .insert({ ...dados, casal_id: casal.id, ordem: presentes.length });
        if (error) throw error;
      }

      setForm(null);
      buscar();
    } catch (e) {
      confirmar("Não deu pra salvar", e.message || String(e));
    } finally {
      setSalvando(false);
    }
  }

  function excluirPresente(presente) {
    confirmar("Remover presente", `Remover "${presente.nome}" da lista?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase.from("presentes").delete().eq("id", presente.id);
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
          <View style={estilos.cabecalho}>
            <Text style={estilos.titulo}>Sua lista de presentes</Text>
            <TouchableOpacity style={estilos.botaoNovo} onPress={abrirNovo}>
              <Text style={estilos.botaoNovoTexto}>+ Adicionar</Text>
            </TouchableOpacity>
          </View>

          {carregando ? (
            <ActivityIndicator color={cores.primaria} style={{ marginTop: ESPACAMENTO.xl }} />
          ) : presentes.length === 0 ? (
            <Text style={estilos.vazio}>Nenhum presente ainda. Toque em "+ Adicionar" pra começar.</Text>
          ) : (
            presentes.map((presente) => (
              <View key={presente.id} style={estilos.cartaoPresente}>
                {presente.foto_url && <Image source={{ uri: presente.foto_url }} style={estilos.fotoPresente} />}
                <View style={{ flex: 1 }}>
                  <Text style={estilos.nomePresente}>{presente.nome}</Text>
                  {presente.descricao ? <Text style={estilos.descricaoPresente}>{presente.descricao}</Text> : null}
                  <Text style={estilos.valorPresente}>
                    {presente.tipo === "cota_livre" ? "Cota de " : ""}R$ {Number(presente.valor).toFixed(2)}
                  </Text>
                  <Text style={estilos.arrecadadoTexto}>
                    Arrecadado: R$ {Number(presente.arrecadado).toFixed(2)}
                  </Text>
                </View>
                <View style={{ gap: ESPACAMENTO.xs }}>
                  <TouchableOpacity onPress={() => abrirEdicao(presente)}>
                    <Text style={estilos.acao}>Editar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => excluirPresente(presente)}>
                    <Text style={[estilos.acao, { color: cores.erro }]}>Remover</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {form && (
        <View style={estilos.overlay}>
          <View style={[estilos.modal, larguraWeb(440)]}>
            <Text style={estilos.tituloModal}>{form.id ? "Editar presente" : "Novo presente"}</Text>

            <TouchableOpacity style={estilos.fotoBox} onPress={escolherFoto} disabled={enviandoFoto}>
              {form.foto_url ? (
                <Image source={{ uri: form.foto_url }} style={estilos.fotoBoxImagem} />
              ) : enviandoFoto ? (
                <ActivityIndicator color={cores.primaria} />
              ) : (
                <Text style={estilos.fotoTexto}>Toque para escolher uma foto (opcional)</Text>
              )}
            </TouchableOpacity>

            <View style={estilos.linhaTipo}>
              <TouchableOpacity
                style={[estilos.opcaoTipo, form.tipo === "item" && estilos.opcaoTipoAtiva]}
                onPress={() => setForm((f) => ({ ...f, tipo: "item" }))}
              >
                <Text style={form.tipo === "item" ? estilos.opcaoTipoTextoAtivo : estilos.opcaoTipoTexto}>Item</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[estilos.opcaoTipo, form.tipo === "cota_livre" && estilos.opcaoTipoAtiva]}
                onPress={() => setForm((f) => ({ ...f, tipo: "cota_livre" }))}
              >
                <Text style={form.tipo === "cota_livre" ? estilos.opcaoTipoTextoAtivo : estilos.opcaoTipoTexto}>
                  Cota (vaquinha)
                </Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={estilos.campo}
              placeholder={form.tipo === "cota_livre" ? "Ex: Lua de mel" : "Ex: Jogo de panelas"}
              placeholderTextColor={cores.textoSecundario}
              value={form.nome}
              onChangeText={(t) => setForm((f) => ({ ...f, nome: t }))}
            />
            <TextInput
              style={estilos.campo}
              placeholder="Descrição (opcional)"
              placeholderTextColor={cores.textoSecundario}
              value={form.descricao}
              onChangeText={(t) => setForm((f) => ({ ...f, descricao: t }))}
            />
            <TextInput
              style={estilos.campo}
              placeholder={form.tipo === "cota_livre" ? "Valor de cada cota (R$)" : "Valor (R$)"}
              placeholderTextColor={cores.textoSecundario}
              keyboardType="decimal-pad"
              value={form.valor}
              onChangeText={(t) => setForm((f) => ({ ...f, valor: t }))}
            />

            <View style={estilos.linhaBotoesModal}>
              <TouchableOpacity style={estilos.botaoCancelar} onPress={() => setForm(null)}>
                <Text style={estilos.botaoCancelarTexto}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={estilos.botaoSalvar} onPress={salvarPresente} disabled={salvando}>
                {salvando ? <ActivityIndicator color="#FFF" /> : <Text style={estilos.botaoSalvarTexto}>Salvar</Text>}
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
    cabecalho: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: ESPACAMENTO.lg,
    },
    titulo: { fontSize: 24, color: cores.texto, fontFamily: FONTE_DISPLAY },
    botaoNovo: { backgroundColor: cores.primaria, borderRadius: RAIO.pill, paddingHorizontal: ESPACAMENTO.lg, paddingVertical: ESPACAMENTO.sm },
    botaoNovoTexto: { color: "#FFF", fontWeight: "700", fontSize: 13 },
    vazio: { color: cores.textoSecundario, textAlign: "center", marginTop: ESPACAMENTO.xxl },
    cartaoPresente: {
      flexDirection: "row",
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
    arrecadadoTexto: { fontSize: 12, color: cores.textoSecundario, marginTop: 2 },
    acao: { fontSize: 12, fontWeight: "700", color: cores.primaria },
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
    tituloModal: { fontSize: 18, fontWeight: "700", color: cores.texto, marginBottom: ESPACAMENTO.lg },
    fotoBox: {
      height: 100,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: cores.borda,
      backgroundColor: cores.fundo,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: ESPACAMENTO.lg,
      overflow: "hidden",
    },
    fotoBoxImagem: { width: "100%", height: "100%" },
    fotoTexto: { color: cores.textoSecundario, fontSize: 12, textAlign: "center", paddingHorizontal: ESPACAMENTO.lg },
    linhaTipo: { flexDirection: "row", gap: ESPACAMENTO.sm, marginBottom: ESPACAMENTO.md },
    opcaoTipo: {
      flex: 1,
      borderWidth: 1,
      borderColor: cores.borda,
      borderRadius: RAIO.md,
      paddingVertical: ESPACAMENTO.sm,
      alignItems: "center",
    },
    opcaoTipoAtiva: { backgroundColor: cores.primariaClara, borderColor: cores.primaria },
    opcaoTipoTexto: { color: cores.textoSecundario, fontSize: 13, fontWeight: "600" },
    opcaoTipoTextoAtivo: { color: cores.primaria, fontSize: 13, fontWeight: "700" },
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
  });
}
