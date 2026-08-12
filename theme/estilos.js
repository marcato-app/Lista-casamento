// Tokens de design compartilhados entre telas — cores, espaçamento,
// raio de borda, sombra. Objetivo: consistência visual sem repetir os
// mesmos valores em cada StyleSheet.
import { Platform, useColorScheme } from "react-native";

export const CORES_CLARO = {
  fundo: "#FAF6F3",
  texto: "#241A1D",
  textoSecundario: "#7A6D6F",
  borda: "#E8DCDA",
  card: "#FFFFFF",
  primaria: "#A33C54",
  primariaClara: "#F3E1E5",
  erro: "#B3261E",
  erroFundo: "#FBEAEA",
  sucesso: "#27500A",
  sucessoFundo: "#EAF3DE",
  aviso: "#993C1D",
  avisoFundo: "#FAECE7",
  desabilitado: "#D9CFCC",
};

export const CORES_ESCURO = {
  fundo: "#120B0D",
  texto: "#F3ECEA",
  textoSecundario: "#A2908F",
  borda: "#2A1F21",
  card: "#1C1315",
  primaria: "#D97690",
  primariaClara: "#3A2126",
  erro: "#FF7A6B",
  erroFundo: "#301A17",
  sucesso: "#7BD9A0",
  sucessoFundo: "#152417",
  aviso: "#FFB37B",
  avisoFundo: "#301F13",
  desabilitado: "#3E2F32",
};

export const CORES = CORES_CLARO;

// Cores que reagem ao modo claro/escuro do aparelho.
export function useCores() {
  const esquema = useColorScheme();
  return esquema === "dark" ? CORES_ESCURO : CORES_CLARO;
}

export const ESPACAMENTO = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

export const RAIO = { sm: 8, md: 10, lg: 12, xl: 14, pill: 999 };

export const SOMBRA = {
  shadowColor: "#000",
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 6,
  elevation: 2,
};

// Na web, evita que formulários e listas fiquem esticados full-bleed
// numa janela larga de navegador -- centraliza e limita a largura. No
// app nativo não faz nada (a tela já tem a largura do aparelho).
export function larguraWeb(maxWidth = 640) {
  if (Platform.OS !== "web") return {};
  return { maxWidth, width: "100%", alignSelf: "center" };
}
