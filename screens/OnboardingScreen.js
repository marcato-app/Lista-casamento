import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { useCasal } from "../theme/CasalContext";
import { useAuth } from "../theme/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { useCores, ESPACAMENTO, RAIO, larguraWeb } from "../theme/estilos";
import { confirmar } from "../lib/confirmar";

function gerarSlug(texto) {
  return texto
    .normalize("NFD")
    .replace(new RegExp("[\\u0300-\\u036f]", "g"), "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export default function OnboardingScreen() {
  const cores = useCores();
  const { user, signOut } = useAuth();
  const { casal, salvar } = useCasal();
  const [nomeCasal, setNomeCasal] = useState(casal?.nome_casal || "");
  const [slug, setSlug] = useState(casal?.slug || "");
  const [slugEditadoManualmente, setSlugEditadoManualmente] = useState(!!casal);
  const [dataCasamento, setDataCasamento] = useState(casal?.data_casamento || "");
  const [mensagem, setMensagem] = useState(casal?.mensagem || "");
  const [fotoCapa, setFotoCapa] = useState(casal?.foto_capa || null);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [salvando, setSalvando] = useState(false);

  function aoMudarNome(texto) {
    setNomeCasal(texto);
    if (!slugEditadoManualmente) setSlug(gerarSlug(texto));
  }

  async function escolherFoto() {
    const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissao.granted) {
      confirmar("Precisamos da permissão", "Autorize o acesso às fotos pra escolher a capa.");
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
      const caminho = `${user.id}/capa-${Date.now()}.jpg`;

      const { error: erroUpload } = await supabase.storage
        .from("capas")
        .upload(caminho, bytes, { contentType: "image/jpeg", upsert: true });
      if (erroUpload) throw erroUpload;

      const { data } = supabase.storage.from("capas").getPublicUrl(caminho);
      setFotoCapa(data.publicUrl);
    } catch (e) {
      confirmar(
        "Não deu pra enviar a foto",
        "Verifique se o bucket público \"capas\" existe no Supabase Storage. Detalhe: " + (e.message || e)
      );
    } finally {
      setEnviandoFoto(false);
    }
  }

  async function confirmarSalvar() {
    if (!nomeCasal.trim() || !slug.trim()) {
      confirmar("Preencha tudo", "Nome do casal e o link da lista são obrigatórios.");
      return;
    }
    setSalvando(true);
    try {
      await salvar({
        nome_casal: nomeCasal.trim(),
        slug: gerarSlug(slug),
        data_casamento: dataCasamento.trim() || null,
        mensagem: mensagem.trim() || null,
        foto_capa: fotoCapa,
      });
    } catch (e) {
      const mensagemErro = String(e.message || e).includes("duplicate")
        ? "Esse link já está em uso por outra lista. Escolha outro."
        : e.message || "Tente de novo em instantes.";
      confirmar("Não deu pra salvar", mensagemErro);
    } finally {
      setSalvando(false);
    }
  }

  const estilos = criarEstilos(cores);

  return (
    <SafeAreaView style={estilos.tela} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={estilos.conteudo}>
        <View style={[estilos.cartao, larguraWeb(480)]}>
          <Text style={estilos.titulo}>{casal ? "Editar sua lista" : "Vamos criar sua lista 🎉"}</Text>
          <Text style={estilos.subtitulo}>
            Esses dados aparecem na página pública que você manda pros convidados.
          </Text>

          <TouchableOpacity style={estilos.fotoBox} onPress={escolherFoto} disabled={enviandoFoto}>
            {fotoCapa ? (
              <Image source={{ uri: fotoCapa }} style={estilos.foto} />
            ) : enviandoFoto ? (
              <ActivityIndicator color={cores.primaria} />
            ) : (
              <Text style={estilos.fotoTexto}>Toque para escolher uma foto de capa</Text>
            )}
          </TouchableOpacity>

          <Text style={estilos.rotulo}>Nome do casal</Text>
          <TextInput
            style={estilos.campo}
            placeholder="Ex: João & Maria"
            placeholderTextColor={cores.textoSecundario}
            value={nomeCasal}
            onChangeText={aoMudarNome}
          />

          <Text style={estilos.rotulo}>Link da lista</Text>
          <View style={estilos.linhaSlug}>
            <Text style={estilos.prefixoSlug}>lista.app/</Text>
            <TextInput
              style={[estilos.campo, estilos.campoSlug]}
              placeholder="joao-e-maria"
              placeholderTextColor={cores.textoSecundario}
              autoCapitalize="none"
              value={slug}
              onChangeText={(t) => {
                setSlugEditadoManualmente(true);
                setSlug(t);
              }}
            />
          </View>

          <Text style={estilos.rotulo}>Data do casamento (opcional)</Text>
          <TextInput
            style={estilos.campo}
            placeholder="AAAA-MM-DD"
            placeholderTextColor={cores.textoSecundario}
            value={dataCasamento}
            onChangeText={setDataCasamento}
          />

          <Text style={estilos.rotulo}>Mensagem pros convidados (opcional)</Text>
          <TextInput
            style={[estilos.campo, estilos.campoMultilinha]}
            placeholder="Ex: Sua presença já é o maior presente, mas se quiser nos ajudar a montar a casa nova..."
            placeholderTextColor={cores.textoSecundario}
            multiline
            value={mensagem}
            onChangeText={setMensagem}
          />

          <TouchableOpacity style={estilos.botao} onPress={confirmarSalvar} disabled={salvando}>
            {salvando ? <ActivityIndicator color="#FFF" /> : <Text style={estilos.botaoTexto}>Salvar e continuar</Text>}
          </TouchableOpacity>

          <TouchableOpacity onPress={signOut} style={{ marginTop: ESPACAMENTO.lg }}>
            <Text style={estilos.link}>Sair</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function criarEstilos(cores) {
  return StyleSheet.create({
    tela: { flex: 1, backgroundColor: cores.fundo },
    conteudo: { flexGrow: 1, alignItems: "center", padding: ESPACAMENTO.xl },
    cartao: {
      width: "100%",
      backgroundColor: cores.card,
      borderRadius: RAIO.xl,
      borderWidth: 1,
      borderColor: cores.borda,
      padding: ESPACAMENTO.xxl,
    },
    titulo: { fontSize: 22, fontWeight: "700", color: cores.texto, textAlign: "center" },
    subtitulo: {
      fontSize: 13,
      color: cores.textoSecundario,
      textAlign: "center",
      marginTop: ESPACAMENTO.sm,
      marginBottom: ESPACAMENTO.lg,
    },
    fotoBox: {
      height: 140,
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
    foto: { width: "100%", height: "100%" },
    fotoTexto: { color: cores.textoSecundario, fontSize: 13, textAlign: "center", paddingHorizontal: ESPACAMENTO.lg },
    rotulo: { fontSize: 13, fontWeight: "600", color: cores.texto, marginBottom: ESPACAMENTO.xs },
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
    campoMultilinha: { minHeight: 80, textAlignVertical: "top" },
    linhaSlug: { flexDirection: "row", alignItems: "center" },
    prefixoSlug: { color: cores.textoSecundario, marginRight: ESPACAMENTO.xs, fontSize: 14 },
    campoSlug: { flex: 1 },
    botao: {
      backgroundColor: cores.primaria,
      borderRadius: RAIO.md,
      paddingVertical: ESPACAMENTO.md,
      alignItems: "center",
      marginTop: ESPACAMENTO.sm,
    },
    botaoTexto: { color: "#FFF", fontSize: 16, fontWeight: "700" },
    link: { color: cores.primaria, textAlign: "center", fontSize: 14, fontWeight: "600" },
  });
}
