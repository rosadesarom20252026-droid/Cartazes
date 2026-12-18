export type CartazImageSource = "github" | "local";

export const GITHUB_RAW_BASE =
  "https://raw.githubusercontent.com/rosadesarom20252026-droid/Cartazes/main/";

function cleanAssetFileName(input?: string): string {
  return (input || "")
    .trim()
    .replace(/^\/+/, "")
    .replace(/^(?:public\/)?assets\//i, "");
}

/**
 * Fonte única de imagem do catálogo:
 * - Se houver URL http(s) ou data:, retorna ela diretamente.
 * - Caso contrário, monta GITHUB_RAW_BASE + arquivo.
 */
export function resolveCartazUrl(item: {
  fileName?: string;
  assetPath?: string;
  imagePath?: string;
  url?: string;
  source?: CartazImageSource;
}): string {
  const directCandidates = [item.url, item.imagePath, item.assetPath];
  for (const candidate of directCandidates) {
    const trimmed = (candidate || "").trim();
    if (/^(https?:|data:)/i.test(trimmed)) {
      return trimmed;
    }
  }

  const file = cleanAssetFileName(item.fileName || item.imagePath || item.assetPath);
  if (!file) return "";

  return `${GITHUB_RAW_BASE}${file}`;
}

/**
 * Fallback silencioso para SVG minimalista embutido no código (4:5),
 * sem depender de public/assets/ nem esconder o cartão.
 */
export function buildFallbackCartazSvg(options?: {
  bg?: string;
  accent?: string;
  frame?: string;
}): string {
  const bg = options?.bg || "#11131B";
  const accent = options?.accent || "#D4AF37";
  const frame = options?.frame || "rgba(212,175,55,0.35)";

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="400" height="500">`,
    `<defs>`,
    `<radialGradient id="g" cx="82%" cy="14%" r="65%">`,
    `<stop offset="0%" stop-color="${accent}" stop-opacity="0.22"/>`,
    `<stop offset="100%" stop-color="${bg}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `</defs>`,
    `<rect width="400" height="500" fill="${bg}"/>`,
    `<rect width="400" height="500" fill="url(#g)"/>`,
    `<rect x="18" y="18" width="364" height="464" rx="14" fill="none" stroke="${frame}" stroke-width="1.2"/>`,
    `<circle cx="200" cy="250" r="108" fill="none" stroke="${accent}" stroke-opacity="0.14" stroke-width="1"/>`,
    `<line x1="168" y1="78" x2="232" y2="78" stroke="${accent}" stroke-opacity="0.45" stroke-width="1.5"/>`,
    `<line x1="168" y1="422" x2="232" y2="422" stroke="${accent}" stroke-opacity="0.3" stroke-width="1"/>`,
    `</svg>`,
  ].join("");

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}
