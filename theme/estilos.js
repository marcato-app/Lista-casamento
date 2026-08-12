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

// Inter pro corpo/interface (legível, neutro), Playfair Display pros
// nomes do casal e títulos grandes (serifada, clima de convite de
// casamento) -- carregadas via useFonts em App.js.
export const FONTES = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semiBold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
};

export const FONTE_DISPLAY = "PlayfairDisplay_600SemiBold";

export const SOMBRA = {
  shadowColor: "#000",
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 6,
  elevation: 2,
};

// Mistura uma cor hex com branco (quantidade 0-1) -- usada pra gerar a
// variante clara de fundo (tipo "primariaClara") a partir da cor de
// marca escolhida pelo casal, que só existe como um único tom.
export function clarearCor(hex, quantidade = 0.85) {
  const limpo = String(hex || "").replace("#", "");
  if (limpo.length !== 6) return hex;
  const r = parseInt(limpo.slice(0, 2), 16);
  const g = parseInt(limpo.slice(2, 4), 16);
  const b = parseInt(limpo.slice(4, 6), 16);
  if ([r, g, b].some((canal) => Number.isNaN(canal))) return hex;
  const misturar = (canal) => Math.round(canal + (255 - canal) * quantidade);
  const paraHex = (n) => n.toString(16).padStart(2, "0");
  return `#${paraHex(misturar(r))}${paraHex(misturar(g))}${paraHex(misturar(b))}`;
}

// Na web, evita que formulários e listas fiquem esticados full-bleed
// numa janela larga de navegador -- centraliza e limita a largura. No
// app nativo não faz nada (a tela já tem a largura do aparelho).
export function larguraWeb(maxWidth = 640) {
  if (Platform.OS !== "web") return {};
  return { maxWidth, width: "100%", alignSelf: "center" };
}
