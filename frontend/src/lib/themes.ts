export type StoreThemeId =
  | "creme-gourmet"
  | "amarelo-solar"
  | "preto-dourado"
  | "acai-roxo"
  | "morango-vermelho";

export interface StoreTheme {
  id: StoreThemeId;
  name: string;
  description: string;
  swatches: [string, string, string];
  pageBg: string;
  pageText: string;
  pageMuted: string;
  adminBg: string;
  clientHeaderBg: string;
  clientHeaderBorder: string;
  clientHeaderText: string;
  clientHeaderSub: string;
  clientHeaderBackBg: string;
  clientHeaderBackText: string;
  adminHeaderBg: string;
  adminHeaderText: string;
  primaryBg: string;
  primaryText: string;
  adminTabActiveBg: string;
  adminTabActiveText: string;
  badgeBg: string;
  badgeText: string;
  categoryTag: string;
}

export const STORE_THEMES: StoreTheme[] = [
  {
    id: "creme-gourmet",
    name: "Creme Clássico",
    description: "Fundo creme suave com botões preto e dourado.",
    swatches: ["#FAF7F2", "#141110", "#FACC15"],
    pageBg: "#FAF7F2",
    pageText: "#1C1917",
    pageMuted: "#57534E",
    adminBg: "#FAF7F2",
    clientHeaderBg: "rgba(255, 255, 255, 0.95)",
    clientHeaderBorder: "#E7E5E4",
    clientHeaderText: "#1C1917",
    clientHeaderSub: "#57534E",
    clientHeaderBackBg: "#F5F5F4",
    clientHeaderBackText: "#44403C",
    adminHeaderBg: "#141110",
    adminHeaderText: "#FFFFFF",
    primaryBg: "#141110",
    primaryText: "#FCD34D",
    adminTabActiveBg: "#FACC15",
    adminTabActiveText: "#0C0A09",
    badgeBg: "#FEF3C7",
    badgeText: "#92400E",
    categoryTag: "#B91C1C",
  },
  {
    id: "amarelo-solar",
    name: "Amarelo Mister M",
    description: "Fundo amarelo vibrante com cabeçalho escuro da marca.",
    swatches: ["#FDE68A", "#141110", "#FACC15"],
    pageBg: "#FDE68A",
    pageText: "#1C1917",
    pageMuted: "#44403C",
    adminBg: "#FEF3C7",
    clientHeaderBg: "#141110",
    clientHeaderBorder: "#292524",
    clientHeaderText: "#FEF08A",
    clientHeaderSub: "#D6D3D1",
    clientHeaderBackBg: "rgba(255, 255, 255, 0.12)",
    clientHeaderBackText: "#FEF08A",
    adminHeaderBg: "#141110",
    adminHeaderText: "#FEF08A",
    primaryBg: "#141110",
    primaryText: "#FACC15",
    adminTabActiveBg: "#FACC15",
    adminTabActiveText: "#141110",
    badgeBg: "#FEF08A",
    badgeText: "#78350F",
    categoryTag: "#B45309",
  },
  {
    id: "preto-dourado",
    name: "Preto & Dourado",
    description: "Visual noturno elegante combinando com a coroa da logo.",
    swatches: ["#141110", "#FACC15", "#FFFFFF"],
    pageBg: "#141110",
    pageText: "#FAF7F2",
    pageMuted: "#D6D3D1",
    adminBg: "#1C1917",
    clientHeaderBg: "#0B0908",
    clientHeaderBorder: "#292524",
    clientHeaderText: "#FEF3C7",
    clientHeaderSub: "#D6D3D1",
    clientHeaderBackBg: "rgba(255, 255, 255, 0.12)",
    clientHeaderBackText: "#FEF3C7",
    adminHeaderBg: "#0B0908",
    adminHeaderText: "#FEF3C7",
    primaryBg: "#FACC15",
    primaryText: "#141110",
    adminTabActiveBg: "#FACC15",
    adminTabActiveText: "#141110",
    badgeBg: "#FEF3C7",
    badgeText: "#78350F",
    categoryTag: "#B45309",
  },
  {
    id: "acai-roxo",
    name: "Açaí & Roxo",
    description: "Tons de açaí com contraste dourado e cartões limpos.",
    swatches: ["#F3E8FF", "#4C1D95", "#FACC15"],
    pageBg: "#F3E8FF",
    pageText: "#2E1065",
    pageMuted: "#5B21B6",
    adminBg: "#FAF5FF",
    clientHeaderBg: "#4C1D95",
    clientHeaderBorder: "#6D28D9",
    clientHeaderText: "#FFFFFF",
    clientHeaderSub: "#DDD6FE",
    clientHeaderBackBg: "rgba(255, 255, 255, 0.14)",
    clientHeaderBackText: "#FFFFFF",
    adminHeaderBg: "#3B0764",
    adminHeaderText: "#FFFFFF",
    primaryBg: "#6D28D9",
    primaryText: "#FFFFFF",
    adminTabActiveBg: "#FACC15",
    adminTabActiveText: "#3B0764",
    badgeBg: "#EDE9FE",
    badgeText: "#5B21B6",
    categoryTag: "#7C3AED",
  },
  {
    id: "morango-vermelho",
    name: "Morango do Amor",
    description: "Vermelho morango marcante com detalhes dourados.",
    swatches: ["#FFE4E6", "#881337", "#FDE047"],
    pageBg: "#FFE4E6",
    pageText: "#4C0519",
    pageMuted: "#881337",
    adminBg: "#FFF1F2",
    clientHeaderBg: "#881337",
    clientHeaderBorder: "#9F1239",
    clientHeaderText: "#FFFFFF",
    clientHeaderSub: "#FECDD3",
    clientHeaderBackBg: "rgba(255, 255, 255, 0.14)",
    clientHeaderBackText: "#FFFFFF",
    adminHeaderBg: "#4C0519",
    adminHeaderText: "#FFFFFF",
    primaryBg: "#BE123C",
    primaryText: "#FFFFFF",
    adminTabActiveBg: "#FDE047",
    adminTabActiveText: "#4C0519",
    badgeBg: "#FFE4E6",
    badgeText: "#9F1239",
    categoryTag: "#BE123C",
  },
];

const THEME_STORAGE_KEY = "orderflow_store_theme";

export function getStoreTheme(themeId?: string | null): StoreTheme {
  const found = STORE_THEMES.find((t) => t.id === themeId);
  return found ?? STORE_THEMES[0];
}

export function getCachedThemeId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(THEME_STORAGE_KEY);
}

export function cacheThemeId(themeId?: string | null): void {
  if (typeof window === "undefined" || !themeId) return;
  window.localStorage.setItem(THEME_STORAGE_KEY, getStoreTheme(themeId).id);
}
