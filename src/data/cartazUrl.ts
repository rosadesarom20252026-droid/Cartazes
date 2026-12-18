export type CartazImageSource = "github" | "local";

const GITHUB_RAW_BASE =
  "https://raw.githubusercontent.com/rosadesarom20252026-droid/Cartazes/main";

export function resolveCartazUrl(item: {
  fileName?: string;
  assetPath?: string;
  source?: CartazImageSource;
}): string {
  const file = (item.fileName || item.assetPath || "")
    .replace(/^\/+/, "")
    .replace(/^assets\//, "");

  if (!file) return "";
  if (item.source === "local") return `/assets/${file}`;
  return `${GITHUB_RAW_BASE}/${file}`;
}
