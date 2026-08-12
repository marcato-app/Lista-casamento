import React, { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Platform } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { AuthProvider, useAuth } from "./theme/AuthContext";
import { CasalProvider, useCasal } from "./theme/CasalContext";
import { useCores } from "./theme/estilos";
import AuthScreen from "./screens/AuthScreen";
import OnboardingScreen from "./screens/OnboardingScreen";
import ListaScreen from "./screens/ListaScreen";
import PainelScreen from "./screens/PainelScreen";
import PublicListaScreen from "./screens/PublicListaScreen";

// Link público da lista: "/c/<slug>" na web. Não exige login do
// convidado -- funciona igual em qualquer navegador/aparelho.
function extrairSlugPublicoDaUrl() {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  const match = window.location.pathname.match(/\/c\/([^/]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

const ABAS = [
  { chave: "lista", rotulo: "Lista", icone: "🎁" },
  { chave: "painel", rotulo: "Painel", icone: "📊" },
  { chave: "perfil", rotulo: "Perfil", icone: "👤" },
];

function AppAutenticado() {
  const cores = useCores();
  const { casal, loading } = useCasal();
  const [abaAtiva, setAbaAtiva] = useState("lista");

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: cores.fundo }}>
        <ActivityIndicator color={cores.primaria} />
      </View>
    );
  }

  if (!casal) {
    return <OnboardingScreen />;
  }

  const estilos = criarEstilosTabBar(cores);

  return (
    <View style={{ flex: 1, backgroundColor: cores.fundo }}>
      <View style={{ flex: 1 }}>
        {abaAtiva === "lista" && <ListaScreen />}
        {abaAtiva === "painel" && <PainelScreen />}
        {abaAtiva === "perfil" && <OnboardingScreen />}
      </View>

      <SafeAreaView edges={["bottom"]} style={estilos.tabBar}>
        {ABAS.map((aba) => (
          <TouchableOpacity key={aba.chave} style={estilos.abaBotao} onPress={() => setAbaAtiva(aba.chave)}>
            <Text style={estilos.abaIcone}>{aba.icone}</Text>
            <Text style={[estilos.abaTexto, abaAtiva === aba.chave && { color: cores.primaria, fontWeight: "700" }]}>
              {aba.rotulo}
            </Text>
          </TouchableOpacity>
        ))}
      </SafeAreaView>
    </View>
  );
}

function RaizAutenticada() {
  const cores = useCores();
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: cores.fundo }}>
        <ActivityIndicator color={cores.primaria} />
      </View>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  return (
    <CasalProvider>
      <AppAutenticado />
    </CasalProvider>
  );
}

export default function App() {
  const slugPublico = extrairSlugPublicoDaUrl();

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      {slugPublico ? (
        <PublicListaScreen slug={slugPublico} />
      ) : (
        <AuthProvider>
          <RaizAutenticada />
        </AuthProvider>
      )}
    </SafeAreaProvider>
  );
}

function criarEstilosTabBar(cores) {
  return StyleSheet.create({
    tabBar: {
      flexDirection: "row",
      backgroundColor: cores.card,
      borderTopWidth: 1,
      borderTopColor: cores.borda,
    },
    abaBotao: { flex: 1, alignItems: "center", paddingVertical: 10 },
    abaIcone: { fontSize: 18 },
    abaTexto: { fontSize: 11, color: cores.textoSecundario, marginTop: 2 },
  });
}
