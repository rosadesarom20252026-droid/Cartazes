import type { CartazImageSource } from "./cartazUrl";
import { DRIVE_POSTER_URLS } from "./drivePosters";

export type CatalogoTema = string;

export interface PosterPalette {
  bg: string;
  accent: string;
  text: string;
  muted: string;
  frame: string;
}

export interface CatalogoModelo {
  id: string;
  numericId: number;
  code: string;
  fileName: string;
  imagePath: string;
  source?: CartazImageSource;
  tema: string;
  tituloModelo: string;
  subtituloExemplo: string;
  precoTexto?: string;
  lote?: string;
  layoutVariant: 0 | 1 | 2 | 3;
  palette: PosterPalette;
}

export interface RawPortfolioItem {
  id?: string | number;
  code?: string;
  fileName?: string;
  arquivo?: string;
  image?: string;
  img?: string;
  src?: string;
  url?: string;
  imagePath?: string;
  source?: CartazImageSource;
  thumb?: string;
  tema?: string;
  categoria?: string;
  category?: string;
  titulo?: string;
  title?: string;
  tituloModelo?: string;
  nome?: string;
  name?: string;
  subtitulo?: string;
  descricao?: string;
  description?: string;
  preco?: string;
  lote?: string;
}

export const CATALOGO_PRECO_PIX = "R$ 115,00";
export const LOTE_KEYS = [
  "LOTE_01_ITEMS",
  "LOTE_02_ITEMS",
  "LOTE_03_ITEMS",
  "LOTE_04_ITEMS",
  "LOTE_05_ITEMS",
  "LOTE_06_ITEMS",
  "LOTE_07_ITEMS",
  "LOTE_08_ITEMS",
  "LOTE_09_ITEMS",
  "LOTE_10_ITEMS",
  "LOTE_11_ITEMS",
  "LOTE_12_ITEMS",
] as const;

export type LoteKey = (typeof LOTE_KEYS)[number];
export type StoredLotesMap = Partial<Record<LoteKey, RawPortfolioItem[]>>;

export const LOTES_STORAGE_KEY = "reino_portfolio_lotes_v1";

const FALLBACK_PALETTES: PosterPalette[] = [
  { bg: "#11131B", accent: "#D4AF37", text: "#F8FAFC", muted: "#94A3B8", frame: "rgba(212,175,55,0.35)" },
  { bg: "#0E172A", accent: "#3B82F6", text: "#F8FAFC", muted: "#94A3B8", frame: "rgba(59,130,246,0.4)" },
  { bg: "#17212B", accent: "#E2B95B", text: "#F8F7F4", muted: "#A3B1C2", frame: "rgba(226,185,91,0.32)" },
  { bg: "#F4F0E8", accent: "#8C6B23", text: "#18181B", muted: "#57534E", frame: "rgba(140,107,35,0.28)" },
  { bg: "#13211C", accent: "#C5A059", text: "#F5F7F5", muted: "#9DB2AA", frame: "rgba(197,160,89,0.34)" },
  { bg: "#2B191E", accent: "#DFB889", text: "#FBF7F5", muted: "#C9B3B8", frame: "rgba(223,184,137,0.35)" },
];

const THEME_CONFIG: Record<
  string,
  {
    titles: string[];
    subtitles: string[];
    palettes: PosterPalette[];
  }
> = {
  Culto: {
    titles: [
      "Culto da Família",
      "Culto de Adoração",
      "Noite de Milagres",
      "Culto da Vitória",
      "Domingo de Celebração",
      "Culto de Ensino",
    ],
    subtitles: [
      "Presença, Palavra e Comunhão",
      "Venha viver um novo tempo",
      "Uma noite de fé e renovação",
    ],
    palettes: [
      { bg: "#11131B", accent: "#D4AF37", text: "#F8FAFC", muted: "#94A3B8", frame: "rgba(212,175,55,0.35)" },
      { bg: "#17212B", accent: "#E2B95B", text: "#F8F7F4", muted: "#A3B1C2", frame: "rgba(226,185,91,0.32)" },
      { bg: "#F4F0E8", accent: "#8C6B23", text: "#18181B", muted: "#57534E", frame: "rgba(140,107,35,0.28)" },
    ],
  },
  Congresso: {
    titles: [
      "Congresso Geral",
      "Conferência Reino",
      "Simpósio de Líderes",
      "Conferência Profética",
      "Encontro de Avivamento",
    ],
    subtitles: [
      "Três dias de direção e propósito",
      "Edificando uma geração firme",
      "Unidade, visão e compromisso",
    ],
    palettes: [
      { bg: "#0E172A", accent: "#3B82F6", text: "#F8FAFC", muted: "#94A3B8", frame: "rgba(59,130,246,0.4)" },
      { bg: "#181312", accent: "#D4AF37", text: "#FAF8F5", muted: "#B0A89F", frame: "rgba(212,175,55,0.38)" },
      { bg: "#13211C", accent: "#C5A059", text: "#F5F7F5", muted: "#9DB2AA", frame: "rgba(197,160,89,0.34)" },
    ],
  },
  Jovens: {
    titles: [
      "Culto de Jovens",
      "Geração em Movimento",
      "Conferência Jovem",
      "Noite Fire & Propósito",
      "Conexão Jovem",
    ],
    subtitles: [
      "Fé autêntica para este tempo",
      "Louvor, palavra e comunhão",
      "Chamados para fazer diferença",
    ],
    palettes: [
      { bg: "#0D111C", accent: "#38BDF8", text: "#F8FAFC", muted: "#94A3B8", frame: "rgba(56,189,248,0.4)" },
      { bg: "#171717", accent: "#F59E0B", text: "#FAFAFA", muted: "#A3A3A3", frame: "rgba(245,158,11,0.4)" },
      { bg: "#161B26", accent: "#60A5FA", text: "#F8FAFC", muted: "#9CA3AF", frame: "rgba(96,165,250,0.38)" },
    ],
  },
  Mulheres: {
    titles: [
      "Encontro de Mulheres",
      "Chá de Mulheres",
      "Congresso Feminino",
      "Mulheres de Propósito",
      "Tarde de Graça & Valor",
    ],
    subtitles: [
      "Tempo de cuidado, fé e restauração",
      "Floresça onde Deus te plantou",
      "Comunhão e fortalecimento espiritual",
    ],
    palettes: [
      { bg: "#F5EDE8", accent: "#8A4F3D", text: "#261B18", muted: "#6F5952", frame: "rgba(138,79,61,0.28)" },
      { bg: "#2B191E", accent: "#DFB889", text: "#FBF7F5", muted: "#C9B3B8", frame: "rgba(223,184,137,0.35)" },
      { bg: "#EFEAE4", accent: "#9A6B4C", text: "#231E1B", muted: "#6E625B", frame: "rgba(154,107,76,0.28)" },
    ],
  },
  Festividade: {
    titles: [
      "Aniversário da Igreja",
      "Festividade de Círculo",
      "Grande Celebração",
      "Festa das Colheitas",
      "Jubileu de Gratidão",
    ],
    subtitles: [
      "Celebrando o que Deus tem feito",
      "Até aqui nos ajudou o Senhor",
      "Gratidão, história e futuro",
    ],
    palettes: [
      { bg: "#141118", accent: "#E0B64B", text: "#FAF8F4", muted: "#A69FB0", frame: "rgba(224,182,75,0.4)" },
      { bg: "#1C1917", accent: "#D97706", text: "#FAFAF9", muted: "#A8A29E", frame: "rgba(217,119,6,0.38)" },
      { bg: "#F7F3EC", accent: "#9A7422", text: "#1C1917", muted: "#57534E", frame: "rgba(154,116,34,0.3)" },
    ],
  },
  Missões: {
    titles: [
      "Culto de Missões",
      "Conferência Missionária",
      "Ide por Todo o Mundo",
      "Semana de Missões",
      "Impacto Evangelístico",
    ],
    subtitles: [
      "Alcançando vidas perto e longe",
      "Orar, contribuir e ir",
      "Amor em ação na nossa cidade",
    ],
    palettes: [
      { bg: "#0E1D1B", accent: "#2DD4BF", text: "#F0FDFA", muted: "#99B8B3", frame: "rgba(45,212,191,0.35)" },
      { bg: "#131C2B", accent: "#D4AF37", text: "#F8FAFC", muted: "#94A3B8", frame: "rgba(212,175,55,0.36)" },
      { bg: "#1B1F1A", accent: "#C49A45", text: "#F7F8F5", muted: "#A3ACA0", frame: "rgba(196,154,69,0.35)" },
    ],
  },
  Vigília: {
    titles: [
      "Vigília de Oração",
      "Clamor da Meia-Noite",
      "Noite de Intercessão",
      "Vigília do Avivamento",
      "Torre de Oração",
    ],
    subtitles: [
      "Buscando direção em oração",
      "Madrugada de adoração e clamor",
      "Unidos diante do altar",
    ],
    palettes: [
      { bg: "#090D16", accent: "#C9A23F", text: "#F1F5F9", muted: "#8E9AAF", frame: "rgba(201,162,63,0.38)" },
      { bg: "#111625", accent: "#60A5FA", text: "#F8FAFC", muted: "#94A3B8", frame: "rgba(96,165,250,0.36)" },
    ],
  },
  Infantil: {
    titles: [
      "Congresso Infantil",
      "Dia das Crianças",
      "EBF — Escola Bíblica",
      "Culto Kids",
      "Festividade Infantil",
    ],
    subtitles: [
      "Alegria, fé e aprendizado",
      "Ensinando no caminho certo",
      "Uma programação especial para os pequenos",
    ],
    palettes: [
      { bg: "#F4F6F9", accent: "#2563EB", text: "#111827", muted: "#4B5563", frame: "rgba(37,99,235,0.28)" },
      { bg: "#FAF5EB", accent: "#D97706", text: "#1F2937", muted: "#6B7280", frame: "rgba(217,119,6,0.3)" },
    ],
  },
};

const ORDERED_THEMES = [
  "Culto",
  "Congresso",
  "Jovens",
  "Mulheres",
  "Festividade",
  "Missões",
  "Vigília",
  "Infantil",
];

export const DEFAULT_CATALOGO_MODELOS: CatalogoModelo[] = DRIVE_POSTER_URLS.map((driveUrl, idx) => {
  const num = idx + 1;
  const padded = String(num).padStart(2, "0");
  const padded3 = String(num).padStart(3, "0");
  const tema = ORDERED_THEMES[idx % ORDERED_THEMES.length];
  const cfg = THEME_CONFIG[tema];
  const tierIdx = Math.floor(idx / ORDERED_THEMES.length);

  return {
    id: `reino_${padded3}`,
    numericId: num,
    code: `reino_${padded3}`,
    fileName: `reino_${padded3}.jpg`,
    imagePath: driveUrl,
    tema,
    tituloModelo: `Modelo ${padded}`,
    subtituloExemplo: "",
    layoutVariant: (num % 4) as 0 | 1 | 2 | 3,
    palette: cfg.palettes[tierIdx % cfg.palettes.length],
  };
});

export function loadStoredLotes(): StoredLotesMap {
  try {
    const raw = localStorage.getItem(LOTES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredLotesMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveStoredLotes(lotes: StoredLotesMap): void {
  localStorage.setItem(LOTES_STORAGE_KEY, JSON.stringify(lotes));
}

function normalizeRawItem(
  item: RawPortfolioItem,
  idx: number,
  loteTag?: string
): CatalogoModelo | null {
  if (!item || (item.id === undefined && !item.code && !item.fileName)) return null;

  const idStr = String(item.id ?? item.code ?? item.fileName ?? idx + 1).trim();
  if (!idStr) return null;

  const rawImage =
    item.imagePath || item.image || item.img || item.src || item.url || item.thumb || "";
  const fileFromPath = rawImage ? rawImage.split("/").pop() || `${idStr}.jpg` : "";
  const fileName = item.fileName || item.arquivo || fileFromPath || `${idStr}.jpg`;
  const code = item.code || idStr.replace(/\.[a-z0-9]+$/i, "");
  const imagePath = rawImage
    ? rawImage.startsWith("http") ||
      rawImage.startsWith("data:") ||
      rawImage.startsWith("/")
      ? rawImage
      : `/${rawImage.replace(/^\.\//, "")}`
    : `/assets/${fileName}`;

  const tema = (item.tema || item.categoria || item.category || "Coleção").trim();
  const tituloModelo = (
    item.tituloModelo ||
    item.titulo ||
    item.title ||
    item.nome ||
    item.name ||
    `Modelo ${code}`
  ).trim();
  const subtituloExemplo = (
    item.subtitulo ||
    item.descricao ||
    item.description ||
    "Arte pronta • Modo só alterar dados"
  ).trim();

  const themePalettes = THEME_CONFIG[tema]?.palettes || FALLBACK_PALETTES;
  const numMatch = idStr.match(/\d+/);
  const numericId = numMatch ? Number(numMatch[0]) : idx + 1;

  return {
    id: idStr,
    numericId,
    code,
    fileName,
    imagePath,
    source: item.source,
    tema,
    tituloModelo,
    subtituloExemplo,
    precoTexto: item.preco,
    lote: item.lote || loteTag,
    layoutVariant: (idx % 4) as 0 | 1 | 2 | 3,
    palette: themePalettes[idx % themePalettes.length],
  };
}

/**
 * Mirrors the exact LOTE_01_ITEMS .. LOTE_12_ITEMS deduplication pipeline:
 * merges global window.LOTE_01_ITEMS..LOTE_12_ITEMS, window.PORTFOLIO_ITEMS,
 * and locally imported batches, deduplicating by `item.id` with a Set.
 */
export function buildPortfolioItems(storedLotes: StoredLotesMap): {
  items: CatalogoModelo[];
  usingBatches: boolean;
  batchCounts: Record<LoteKey, number>;
} {
  const win = typeof window !== "undefined" ? (window as unknown as Record<string, unknown>) : {};
  const batchCounts = {} as Record<LoteKey, number>;
  const combinedRaw: Array<{ item: RawPortfolioItem; loteTag?: string }> = [];

  for (const key of LOTE_KEYS) {
    const storedArr = Array.isArray(storedLotes[key]) ? storedLotes[key]! : [];
    const globalArr = Array.isArray(win[key]) ? (win[key] as RawPortfolioItem[]) : [];
    const chosen = storedArr.length > 0 ? storedArr : globalArr;
    batchCounts[key] = chosen.length;
    const shortTag = key.replace("_ITEMS", "").replace("_", " ");
    for (const item of chosen) {
      combinedRaw.push({ item, loteTag: shortTag });
    }
  }

  // Also include pre-populated window.PORTFOLIO_ITEMS if present externally
  if (Array.isArray(win.PORTFOLIO_ITEMS)) {
    for (const item of win.PORTFOLIO_ITEMS as RawPortfolioItem[]) {
      combinedRaw.push({ item });
    }
  }

  const seen = new Set<string>();
  const normalized: CatalogoModelo[] = [];

  combinedRaw.forEach(({ item, loteTag }, idx) => {
    if (!item || !item.id) return;
    const keyId = String(item.id);
    if (seen.has(keyId)) return;
    seen.add(keyId);
    const model = normalizeRawItem(item, idx, loteTag);
    if (model) normalized.push(model);
  });

  if (normalized.length > 0) {
    return { items: normalized, usingBatches: true, batchCounts };
  }

  return { items: DEFAULT_CATALOGO_MODELOS, usingBatches: false, batchCounts };
}

/**
 * Safely parses JSON arrays OR JS batch declarations like:
 * `const LOTE_01_ITEMS = [ { "id": "reino_001", ... } ];`
 * without using eval / new Function.
 */
export function parseBatchInput(rawText: string): {
  items: RawPortfolioItem[];
  detectedLoteKey: LoteKey | null;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error("Cole um array JSON ou arquivo LOTE_XX_ITEMS válido.");
  }

  const loteMatch = trimmed.match(/LOTE_(0[1-9]|1[0-2])_ITEMS/);
  const detectedLoteKey = loteMatch ? (`LOTE_${loteMatch[1]}_ITEMS` as LoteKey) : null;

  const firstBracket = trimmed.indexOf("[");
  const lastBracket = trimmed.lastIndexOf("]");
  if (firstBracket === -1 || lastBracket === -1 || lastBracket <= firstBracket) {
    throw new Error("Nenhum array [...] encontrado no conteúdo enviado.");
  }

  let arraySlice = trimmed.slice(firstBracket, lastBracket + 1);

  // Strip JS line comments & trailing commas before attempting JSON.parse
  arraySlice = arraySlice
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/,\s*([}\]])/g, "$1");

  let parsed: unknown;
  try {
    parsed = JSON.parse(arraySlice);
  } catch {
    // Support unquoted JS object keys and single-quoted strings in LOTE_XX_ITEMS files
    const jsonNormalized = arraySlice
      .replace(/([{,]\s*)([a-zA-Z_$][\w$]*)(\s*:)/g, '$1"$2"$3')
      .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_, inner: string) =>
        `"${inner.replace(/"/g, '\\"')}"`
      );
    try {
      parsed = JSON.parse(jsonNormalized);
    } catch {
      throw new Error(
        "Não foi possível ler o lote. Use formato JSON válido (ex: [{\"id\":\"reino_001\", ...}])."
      );
    }
  }

  if (!Array.isArray(parsed)) {
    throw new Error("O conteúdo do lote precisa ser um array de itens.");
  }

  const validItems = parsed.filter(
    (entry): entry is RawPortfolioItem =>
      Boolean(entry && typeof entry === "object" && "id" in entry && (entry as RawPortfolioItem).id)
  );

  if (validItems.length === 0) {
    throw new Error("Nenhum item com campo 'id' encontrado neste lote.");
  }

  return { items: validItems, detectedLoteKey };
}
