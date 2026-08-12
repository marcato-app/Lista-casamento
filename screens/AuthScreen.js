import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../theme/AuthContext";
import { useCores, ESPACAMENTO, RAIO, larguraWeb } from "../theme/estilos";
import { confirmar } from "../lib/confirmar";

export default function AuthScreen() {
  const cores = useCores();
  const { signIn, signUp } = useAuth();
  const [modoCadastro, setModoCadastro] = useState(false);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function enviar() {
    if (!email.trim() || !senha.trim()) {
      confirmar("Preencha tudo", "Informe e-mail e senha pra continuar.");
      return;
    }
    setCarregando(true);
    try {
      if (modoCadastro) {
        await signUp(email.trim(), senha);
        confirmar("Conta criada", "Agora é só entrar com o e-mail e senha que você cadastrou.");
        setModoCadastro(false);
      } else {
        await signIn(email.trim(), senha);
      }
    } catch (e) {
      confirmar("Não deu certo", e.message || "Tente de novo em instantes.");
    } finally {
      setCarregando(false);
    }
  }

  const estilos = criarEstilos(cores);

  return (
    <SafeAreaView style={estilos.tela} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
          <View style={[estilos.cartao, larguraWeb(420)]}>
            <Text style={estilos.titulo}>💍 Lista de Casamento</Text>
            <Text style={estilos.subtitulo}>
              {modoCadastro ? "Crie sua conta pra montar a lista do casal." : "Entre pra gerenciar a sua lista."}
            </Text>

            <TextInput
              style={estilos.campo}
              placeholder="E-mail"
              placeholderTextColor={cores.textoSecundario}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
            <TextInput
              style={estilos.campo}
              placeholder="Senha"
              placeholderTextColor={cores.textoSecundario}
              secureTextEntry
              value={senha}
              onChangeText={setSenha}
            />

            <TouchableOpacity style={estilos.botao} onPress={enviar} disabled={carregando}>
              {carregando ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={estilos.botaoTexto}>{modoCadastro ? "Criar conta" : "Entrar"}</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setModoCadastro((v) => !v)} style={{ marginTop: ESPACAMENTO.lg }}>
              <Text style={estilos.link}>
                {modoCadastro ? "Já tenho conta — entrar" : "Ainda não tenho conta — criar"}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function criarEstilos(cores) {
  return StyleSheet.create({
    tela: { flex: 1, backgroundColor: cores.fundo },
    conteudo: { flexGrow: 1, alignItems: "center", justifyContent: "center", padding: ESPACAMENTO.xl },
    cartao: {
      width: "100%",
      backgroundColor: cores.card,
      borderRadius: RAIO.xl,
      borderWidth: 1,
      borderColor: cores.borda,
      padding: ESPACAMENTO.xxl,
    },
    titulo: { fontSize: 24, fontWeight: "700", color: cores.texto, textAlign: "center" },
    subtitulo: {
      fontSize: 14,
      color: cores.textoSecundario,
      textAlign: "center",
      marginTop: ESPACAMENTO.sm,
      marginBottom: ESPACAMENTO.xl,
    },
    campo: {
      borderWidth: 1,
      borderColor: cores.borda,
      backgroundColor: cores.fundo,
      borderRadius: RAIO.md,
      paddingHorizontal: ESPACAMENTO.lg,
      paddingVertical: ESPACAMENTO.md,
      fontSize: 16,
      color: cores.texto,
      marginBottom: ESPACAMENTO.md,
    },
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
