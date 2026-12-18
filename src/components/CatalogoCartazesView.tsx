import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Check,
  Copy,
  Send,
  Search,
  Layers,
  Upload,
  Trash2,
  X,
  ImagePlus,
} from "lucide-react";
import {
  DEFAULT_CATALOGO_MODELOS,
  LOTE_KEYS,
  buildPortfolioItems,
  loadStoredLotes,
  parseBatchInput,
  saveStoredLotes,
  type CatalogoModelo,
  type CatalogoTema,
  type LoteKey,
  type StoredLotesMap,
} from "../data/catalogoCartazes";
import { buildFallbackCartazSvg, resolveCartazUrl } from "../data/cartazUrl";

interface OrderFormData {
  nome: string;
  igrejaOuEmpresa: string;
  tituloCartaz: string;
  subtituloTema: string;
  dataHorario: string;
  localEvento: string;
  convidados: string;
  prazoDesejado: string;
}

interface CatalogoCartazesViewProps {
  onSendOrderToAgent: (orderMessage: string) => void;
  onCatalogCountChange?: (count: number) => void;
}

const INITIAL_ORDER: OrderFormData = {
  nome: "",
  igrejaOuEmpresa: "",
  tituloCartaz: "",
  subtituloTema: "",
  dataHorario: "",
  localEvento: "",
  convidados: "",
  prazoDesejado: "",
};

async function compressImageToJpegDataUrl(file: File, maxDim = 1200): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Não foi possível abrir ${file.name}`));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 800) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1000) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas indisponível.");

    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.86);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function PosterCardVisual({
  modelo,
  localAssetMap,
  assetVersion,
  liveOverlay,
  compact = false,
}: {
  modelo: CatalogoModelo;
  localAssetMap: Record<string, string>;
  assetVersion: number;
  liveOverlay?: Partial<OrderFormData>;
  compact?: boolean;
}) {
  const { bg, accent, text, muted, frame } = modelo.palette;

  const primaryUrl = useMemo(() => {
    const localMatch =
      localAssetMap[modelo.fileName.toLowerCase()] ||
      localAssetMap[modelo.code.toLowerCase()];
    if (localMatch) {
      return `/assets/${encodeURIComponent(localMatch)}?v=${assetVersion}`;
    }

    return resolveCartazUrl({
      fileName: modelo.fileName,
      imagePath: modelo.imagePath,
      source: modelo.source,
    });
  }, [modelo.fileName, modelo.code, modelo.imagePath, modelo.source, localAssetMap, assetVersion]);

  const fallbackSvg = useMemo(
    () => buildFallbackCartazSvg({ bg, accent, frame }),
    [bg, accent, frame]
  );

  const [imgMode, setImgMode] = useState<"loading" | "photo" | "fallback">(
    primaryUrl ? "loading" : "fallback"
  );

  useEffect(() => {
    setImgMode(primaryUrl ? "loading" : "fallback");
  }, [primaryUrl]);

  const displayTitle = liveOverlay?.tituloCartaz?.trim() || modelo.tituloModelo;
  const displaySubtitle = liveOverlay?.subtituloTema?.trim() || modelo.subtituloExemplo;
  const displayDate = liveOverlay?.dataHorario?.trim() || "Data · Horário";
  const displayLocation =
    liveOverlay?.localEvento?.trim() ||
    liveOverlay?.igrejaOuEmpresa?.trim() ||
    "Sua Igreja / Local";
  const displayGuests = liveOverlay?.convidados?.trim();

  const imgSrc = imgMode === "fallback" || !primaryUrl ? fallbackSvg : primaryUrl;

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between overflow-hidden select-none"
      style={{ backgroundColor: bg, color: text }}
    >
      <img
        key={imgSrc}
        src={imgSrc}
        alt={`${modelo.tituloModelo} (${modelo.fileName})`}
        loading="lazy"
        decoding="async"
        onLoad={(e) => {
          if (imgMode === "fallback") return;
          if (e.currentTarget.naturalWidth > 0) {
            setImgMode("photo");
          } else {
            setImgMode("fallback");
          }
        }}
        onError={() => {
          if (imgMode !== "fallback") {
            setImgMode("fallback");
          }
        }}
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
          imgMode === "photo"
            ? "z-20 opacity-100"
            : imgMode === "fallback"
              ? "z-0 opacity-100"
              : "z-20 opacity-0 pointer-events-none"
        }`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 rounded-lg border"
        style={{ borderColor: frame }}
      />
      {modelo.layoutVariant === 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 w-40 h-40 rounded-full opacity-20"
          style={{ background: `radial-gradient(circle, ${accent}, transparent 70%)` }}
        />
      )}
      {modelo.layoutVariant === 1 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-15"
          style={{ background: `linear-gradient(to top, ${accent}, transparent)` }}
        />
      )}
      {modelo.layoutVariant === 2 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-44 h-44 rounded-full border opacity-20"
          style={{ borderColor: accent }}
        />
      )}

      {/* Top metadata */}
      <div
        className={`relative z-10 flex items-center justify-between ${
          compact ? "px-5 pt-5" : "px-6 pt-6"
        }`}
      >
        <span
          className="text-[10px] font-semibold uppercase tracking-[0.2em] truncate"
          style={{ color: accent }}
        >
          {modelo.tema}
        </span>
        <span className="font-mono text-[10px] tabular-nums shrink-0" style={{ color: muted }}>
          #{String(modelo.numericId).padStart(3, "0")}
        </span>
      </div>

      {/* Main Title Centerpiece */}
      <div className={`relative z-10 my-auto ${compact ? "px-5 text-left" : "px-7 text-center"}`}>
        <div
          className={`w-8 h-[2px] mb-3 ${compact ? "" : "mx-auto"}`}
          style={{ backgroundColor: accent }}
        />
        <h3
          className={`font-display font-bold leading-tight tracking-tight text-balance ${
            compact ? "text-base" : "text-2xl sm:text-[26px]"
          }`}
        >
          {displayTitle}
        </h3>
        <p
          className={`mt-2 leading-snug line-clamp-2 ${
            compact ? "text-[11px]" : "text-xs sm:text-sm"
          }`}
          style={{ color: muted }}
        >
          {displaySubtitle}
        </p>

        {!compact && displayGuests && (
          <p
            className="mt-4 pt-3 border-t text-xs font-medium line-clamp-2"
            style={{ borderColor: frame, color: text }}
          >
            {displayGuests}
          </p>
        )}
      </div>

      {/* Bottom Event Details */}
      <div
        className={`relative z-10 flex items-end justify-between gap-2 ${
          compact ? "px-5 pb-5" : "px-6 pb-6"
        }`}
      >
        <div className="min-w-0">
          <div
            className={`font-medium truncate ${compact ? "text-[10px]" : "text-xs"}`}
            style={{ color: accent }}
          >
            {displayDate}
          </div>
          <div
            className={`truncate ${compact ? "text-[10px]" : "text-[11px]"}`}
            style={{ color: muted }}
          >
            {displayLocation}
          </div>
        </div>
        <span className="font-mono text-[9px] shrink-0 opacity-75" style={{ color: muted }}>
          {modelo.fileName}
        </span>
      </div>
    </div>
  );
}

export function CatalogoCartazesView({
  onSendOrderToAgent,
  onCatalogCountChange,
}: CatalogoCartazesViewProps) {
  const [storedLotes, setStoredLotes] = useState<StoredLotesMap>(loadStoredLotes);
  const [showLotesPanel, setShowLotesPanel] = useState(false);
  const [targetLoteKey, setTargetLoteKey] = useState<LoteKey>("LOTE_01_ITEMS");
  const [batchPasteText, setBatchPasteText] = useState("");
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchSuccess, setBatchSuccess] = useState<string | null>(null);

  const [localAssets, setLocalAssets] = useState<string[]>([]);
  const [assetVersion, setAssetVersion] = useState(1);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const portfolio = useMemo(() => buildPortfolioItems(storedLotes), [storedLotes]);

  const localAssetMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const file of localAssets) {
      map[file.toLowerCase()] = file;
      const baseNoExt = file.replace(/\.[a-z0-9]+$/i, "").toLowerCase();
      if (!map[baseNoExt]) map[baseNoExt] = file;
    }
    return map;
  }, [localAssets]);

  const [selectedTema, setSelectedTema] = useState<CatalogoTema>("Todos");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedModeloId, setSelectedModeloId] = useState<string>(portfolio.items[0]?.id ?? "");
  const [form, setForm] = useState<OrderFormData>(INITIAL_ORDER);
  const [copiedOrder, setCopiedOrder] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const trackRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const galleryUploadRef = useRef<HTMLInputElement>(null);
  const singlePhotoUploadRef = useRef<HTMLInputElement>(null);
  const dragState = useRef({ isDown: false, startX: 0, scrollLeft: 0, moved: false });

  useEffect(() => {
    fetch("/api/assets/list")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.files)) {
          setLocalAssets(data.files);
        }
      })
      .catch(() => {
        // ignore offline check
      });
  }, []);

  useEffect(() => {
    saveStoredLotes(storedLotes);
  }, [storedLotes]);

  useEffect(() => {
    (window as unknown as { PORTFOLIO_ITEMS?: CatalogoModelo[] }).PORTFOLIO_ITEMS =
      portfolio.items;
    onCatalogCountChange?.(portfolio.items.length);
  }, [portfolio.items, onCatalogCountChange]);

  const selectedModelo = useMemo(
    () =>
      portfolio.items.find((m) => m.id === selectedModeloId) || portfolio.items[0],
    [portfolio.items, selectedModeloId]
  );

  const dynamicTemas = useMemo(() => {
    const unique = new Set<string>();
    portfolio.items.forEach((m) => {
      if (m.tema) unique.add(m.tema);
    });
    return ["Todos", ...Array.from(unique)];
  }, [portfolio.items]);

  const filteredModelos = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return portfolio.items.filter((m) => {
      if (selectedTema !== "Todos" && m.tema !== selectedTema) return false;
      if (!query) return true;
      return (
        m.id.toLowerCase().includes(query) ||
        m.code.toLowerCase().includes(query) ||
        m.fileName.toLowerCase().includes(query) ||
        String(m.numericId).includes(query) ||
        m.tituloModelo.toLowerCase().includes(query) ||
        m.tema.toLowerCase().includes(query) ||
        (m.lote ?? "").toLowerCase().includes(query)
      );
    });
  }, [portfolio.items, selectedTema, searchTerm]);

  const scrollCarousel = (direction: "prev" | "next") => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(260, el.clientWidth * 0.72);
    el.scrollBy({
      left: direction === "next" ? step : -step,
      behavior: "smooth",
    });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el) return;
    dragState.current = {
      isDown: true,
      startX: e.pageX - el.offsetLeft,
      scrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragState.current.isDown || !trackRef.current) return;
    e.preventDefault();
    const x = e.pageX - trackRef.current.offsetLeft;
    const walk = (x - dragState.current.startX) * 1.2;
    if (Math.abs(walk) > 6) dragState.current.moved = true;
    trackRef.current.scrollLeft = dragState.current.scrollLeft - walk;
  };

  const handleMouseUpOrLeave = () => {
    dragState.current.isDown = false;
  };

  const handleSelectCard = (modelo: CatalogoModelo) => {
    if (dragState.current.moved) {
      dragState.current.moved = false;
      return;
    }
    setSelectedModeloId(modelo.id);
    setFormError(null);
  };

  const handleImportBatchText = () => {
    setBatchError(null);
    setBatchSuccess(null);
    try {
      const { items, detectedLoteKey } = parseBatchInput(batchPasteText);
      const slot = detectedLoteKey || targetLoteKey;
      setStoredLotes((prev) => ({ ...prev, [slot]: items }));
      setBatchPasteText("");
      setSelectedTema("Todos");
      setBatchSuccess(`${slot} importado com ${items.length} itens (deduplicação por id ativa).`);
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : "Erro ao importar lote.");
    }
  };

  const handleImportBatchFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBatchError(null);
    setBatchSuccess(null);
    let importedSlots = 0;
    let totalCount = 0;
    const nextPatch: StoredLotesMap = {};

    try {
      for (const file of Array.from(files)) {
        const text = await file.text();
        const { items, detectedLoteKey } = parseBatchInput(text);
        const nameMatch = file.name.match(/(0[1-9]|1[0-2])/);
        const slot =
          detectedLoteKey ||
          (nameMatch ? (`LOTE_${nameMatch[1]}_ITEMS` as LoteKey) : targetLoteKey);
        nextPatch[slot] = items;
        importedSlots += 1;
        totalCount += items.length;
      }
      setStoredLotes((prev) => ({ ...prev, ...nextPatch }));
      setSelectedTema("Todos");
      setBatchSuccess(
        `${importedSlots} ${importedSlots === 1 ? "lote importado" : "lotes importados"} (${totalCount} registros mesclados em PORTFOLIO_ITEMS).`
      );
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : "Erro ao ler arquivo de lote.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleClearLote = (key: LoteKey) => {
    setStoredLotes((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleUploadGalleryPhotos = async (
    files: FileList | null,
    targetModelOverride?: CatalogoModelo
  ) => {
    if (!files || files.length === 0) return;
    setIsUploadingImages(true);
    setUploadStatus(null);
    setBatchError(null);

    try {
      const fileArray = Array.from(files);
      const zipFiles = fileArray.filter((f) => /\.zip$/i.test(f.name));
      const imageFiles = fileArray.filter(
        (f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(f.name)
      );

      if (zipFiles.length === 0 && imageFiles.length === 0) {
        setUploadStatus("Escolha fotos da sua galeria (.jpg, .png, .webp) ou um arquivo .zip.");
        return;
      }

      let savedTotal = 0;
      let latestList = localAssets;

      for (const zipFile of zipFiles) {
        setUploadStatus(`Extraindo ${zipFile.name}...`);
        const res = await fetch("/api/assets/upload-zip", {
          method: "POST",
          headers: { "Content-Type": "application/zip" },
          body: zipFile,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Erro ao extrair ZIP de cartazes.");
        }
        savedTotal += Array.isArray(data.saved) ? data.saved.length : 0;
        if (Array.isArray(data.files)) {
          latestList = data.files;
        }
      }

      if (imageFiles.length > 0) {
        const occupiedCodes = new Set(
          latestList.map((f) => f.replace(/\.[a-z0-9]+$/i, "").toLowerCase())
        );

        const nextFreeModelCode = (): string => {
          for (const item of portfolio.items) {
            const key = item.code.toLowerCase();
            if (!occupiedCodes.has(key)) {
              occupiedCodes.add(key);
              return item.code;
            }
          }
          const nextIdx = occupiedCodes.size + 1;
          const fallbackCode = `reino_${String(nextIdx).padStart(3, "0")}`;
          occupiedCodes.add(fallbackCode);
          return fallbackCode;
        };

        const prepared: Array<{ fileName: string; dataUrl: string }> = [];
        for (let i = 0; i < imageFiles.length; i += 1) {
          const file = imageFiles[i];
          setUploadStatus(`Preparando foto ${i + 1} de ${imageFiles.length}...`);
          const dataUrl = await compressImageToJpegDataUrl(file);

          let targetCode: string;
          if (targetModelOverride && i === 0) {
            targetCode = targetModelOverride.code;
          } else {
            const base = file.name.replace(/\.[a-z0-9]+$/i, "").trim();
            if (/^reino_\d+$/i.test(base)) {
              targetCode = `reino_${String(Number(base.match(/\d+/)![0])).padStart(3, "0")}`;
              occupiedCodes.add(targetCode.toLowerCase());
            } else if (/^\d{1,3}$/.test(base)) {
              targetCode = `reino_${String(Number(base)).padStart(3, "0")}`;
              occupiedCodes.add(targetCode.toLowerCase());
            } else {
              targetCode = nextFreeModelCode();
            }
          }

          prepared.push({ fileName: `${targetCode}.jpg`, dataUrl });
        }

        const chunkSize = 5;
        for (let i = 0; i < prepared.length; i += chunkSize) {
          const chunk = prepared.slice(i, i + chunkSize);
          setUploadStatus(
            `Salvando cartazes (${Math.min(i + chunk.length, prepared.length)}/${prepared.length})...`
          );
          const res = await fetch("/api/assets/upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ files: chunk }),
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || "Erro ao salvar fotos.");
          }
          savedTotal += Array.isArray(data.saved) ? data.saved.length : chunk.length;
          if (Array.isArray(data.files)) {
            latestList = data.files;
          }
        }
      }

      setLocalAssets(latestList);
      setAssetVersion((v) => v + 1);
      setUploadStatus(
        targetModelOverride
          ? `Foto do modelo ${targetModelOverride.fileName} atualizada com sucesso!`
          : `${savedTotal} ${savedTotal === 1 ? "cartaz salvo" : "cartazes salvos"}! Já estão aparecendo na vitrine.`
      );
    } catch (err) {
      setUploadStatus(
        err instanceof Error ? err.message : "Não foi possível enviar as fotos agora."
      );
    } finally {
      setIsUploadingImages(false);
      if (galleryUploadRef.current) galleryUploadRef.current.value = "";
      if (singlePhotoUploadRef.current) singlePhotoUploadRef.current.value = "";
    }
  };

  const handleClearAllLotes = () => {
    setStoredLotes({});
    setSelectedTema("Todos");
    setBatchSuccess(
      `Lotes removidos. Coleção padrão de ${DEFAULT_CATALOGO_MODELOS.length} modelos restaurada.`
    );
    setBatchError(null);
  };

  const buildOrderMessage = () => {
    const lines = [
      `Oi, Reino! Escolhi o modelo ${selectedModelo.fileName} (ID: ${selectedModelo.id} · ${selectedModelo.tema} — ${selectedModelo.tituloModelo}) na vitrine (modo só alterar dados).`,
    ];
    if (form.nome.trim()) lines.push(`Nome: ${form.nome.trim()}`);
    if (form.igrejaOuEmpresa.trim()) lines.push(`Igreja/Empresa: ${form.igrejaOuEmpresa.trim()}`);
    if (form.tituloCartaz.trim()) lines.push(`Título do cartaz: ${form.tituloCartaz.trim()}`);
    if (form.subtituloTema.trim()) lines.push(`Tema/Subtítulo: ${form.subtituloTema.trim()}`);
    if (form.dataHorario.trim()) lines.push(`Data e horário: ${form.dataHorario.trim()}`);
    if (form.localEvento.trim()) lines.push(`Local: ${form.localEvento.trim()}`);
    if (form.convidados.trim()) lines.push(`Convidados/Texto extra: ${form.convidados.trim()}`);
    if (form.prazoDesejado.trim()) lines.push(`Prazo desejado: ${form.prazoDesejado.trim()}`);
    return lines.join("\n");
  };

  const handleSubmitToAgent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nome.trim() || !form.tituloCartaz.trim()) {
      setFormError("Preencha pelo menos seu nome e o título principal do cartaz para encaminhar.");
      return;
    }
    setFormError(null);
    onSendOrderToAgent(buildOrderMessage());
  };

  const handleCopySummary = async () => {
    await navigator.clipboard.writeText(buildOrderMessage());
    setCopiedOrder(true);
    setTimeout(() => setCopiedOrder(false), 1800);
  };

  const loadedLotesCount = LOTE_KEYS.filter((k) => portfolio.batchCounts[k] > 0).length;

  const inputClass =
    "w-full rounded-xl border border-neutral-200 bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none transition-colors";
  const labelClass = "block text-xs font-medium text-neutral-600 mb-1.5";

  return (
    <div className="w-full h-full overflow-y-auto bg-[#F8F7F4] text-neutral-900">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-11 space-y-10">
        {/* Editorial Intro */}
        <section className="text-center max-w-2xl mx-auto space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-500">
            {portfolio.items.length}{" "}
            {portfolio.items.length === 1 ? "modelo pronto" : "modelos prontos"} · Modo só alterar dados
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-neutral-900 text-balance">
            Escolha seu modelo pronto
          </h1>
          <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
            Puxe para o lado entre os modelos da coleção, selecione a arte e envie os dados direto
            para o atendimento da Reino Design. Sem inventar arte do zero e sem prazo forçado.
          </p>

          {/* One-click Gallery Uploader (any filename, no renaming needed) */}
          <div className="pt-2">
            <input
              ref={galleryUploadRef}
              type="file"
              accept="image/*,.zip,application/zip"
              multiple
              onChange={(e) => handleUploadGalleryPhotos(e.target.files)}
              className="hidden"
            />
            <div className="inline-flex flex-col sm:flex-row items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-xs">
              <button
                type="button"
                onClick={() => galleryUploadRef.current?.click()}
                disabled={isUploadingImages}
                className="inline-flex items-center gap-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 px-4 py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <ImagePlus className="h-4 w-4 text-[#D4AF37]" />
                {isUploadingImages
                  ? "Salvando fotos..."
                  : localAssets.length > 0
                    ? `Adicionar mais fotos (${localAssets.length} carregados)`
                    : "Escolher fotos da galeria"}
              </button>
              <span className="text-xs text-neutral-500 text-center sm:text-left">
                Pode escolher qualquer foto do celular ou PC — não precisa renomear.
              </span>
            </div>
          </div>

          {uploadStatus && (
            <div className="inline-flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-900">
              <span>{uploadStatus}</span>
              <button
                type="button"
                onClick={() => setUploadStatus(null)}
                aria-label="Fechar aviso"
                className="text-emerald-700 hover:text-emerald-950"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </section>

        {/* Filters + Search + Lotes 01-12 Toggle */}
        <section className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div
              className="flex items-center gap-1.5 overflow-x-auto pb-1"
              role="tablist"
              aria-label="Filtrar por tema"
            >
              {dynamicTemas.map((tema) => {
                const active = selectedTema === tema;
                return (
                  <button
                    key={tema}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedTema(tema)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? "bg-neutral-900 text-white"
                        : "bg-white border border-neutral-200 text-neutral-600 hover:border-neutral-400 hover:text-neutral-900"
                    }`}
                  >
                    {tema}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5 shrink-0">
              <div className="relative w-44 sm:w-48">
                <Search className="h-3.5 w-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar nº ou tema..."
                  className="w-full rounded-lg border border-neutral-200 bg-white pl-8 pr-3 py-1.5 text-xs text-neutral-800 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowLotesPanel((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  showLotesPanel || portfolio.usingBatches
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                {loadedLotesCount > 0
                  ? `Lotes (${loadedLotesCount}/${LOTE_KEYS.length} · ${portfolio.items.length})`
                  : `Lotes (${portfolio.items.length})`}
              </button>

              <span className="text-xs font-mono tabular-nums text-neutral-500 whitespace-nowrap">
                {filteredModelos.length} de {portfolio.items.length}{" "}
                {portfolio.items.length === 1 ? "modelo" : "modelos"}
              </span>
            </div>
          </div>

          {/* Collapsible LOTE_01_ITEMS .. LOTE_12_ITEMS Manager */}
          {showLotesPanel && (
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4 shadow-xs">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-neutral-900">
                    Carregador de lotes (<code className="font-mono text-xs">PORTFOLIO_ITEMS</code> ·{" "}
                    {portfolio.items.length} {portfolio.items.length === 1 ? "item" : "itens"})
                  </h2>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Importe arquivos <code className="font-mono">.js</code> ou{" "}
                    <code className="font-mono">.json</code> com{" "}
                    <code className="font-mono">LOTE_01_ITEMS</code> até{" "}
                    <code className="font-mono">LOTE_12_ITEMS</code>. Itens repetidos são deduplicados
                    automaticamente por <code className="font-mono">item.id</code>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLotesPanel(false)}
                  aria-label="Fechar painel de lotes"
                  className="p-1 text-neutral-400 hover:text-neutral-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* 12 Batch Slot Indicators */}
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                {LOTE_KEYS.map((key, idx) => {
                  const count = portfolio.batchCounts[key];
                  const active = targetLoteKey === key;
                  return (
                    <div
                      key={key}
                      className={`flex items-center justify-between gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                        count > 0
                          ? "border-neutral-900 bg-neutral-900 text-white"
                          : active
                            ? "border-neutral-900 bg-neutral-50 text-neutral-900"
                            : "border-neutral-200 bg-[#FAF9F7] text-neutral-600"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setTargetLoteKey(key)}
                        className="flex-1 text-left font-mono text-[11px] tabular-nums truncate cursor-pointer"
                      >
                        L{String(idx + 1).padStart(2, "0")} · {count}
                      </button>
                      {count > 0 && (
                        <button
                          type="button"
                          onClick={() => handleClearLote(key)}
                          aria-label={`Remover ${key}`}
                          className="text-white/70 hover:text-white shrink-0"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Upload or Paste */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                <div className="md:col-span-8 space-y-2">
                  <textarea
                    rows={3}
                    value={batchPasteText}
                    onChange={(e) => setBatchPasteText(e.target.value)}
                    placeholder={`Cole aqui o conteúdo de ${targetLoteKey} (ex: const LOTE_01_ITEMS = [{ "id": "reino_001", "titulo": "...", "tema": "Culto", "image": "assets/reino_001.jpg" }];)`}
                    className="w-full rounded-xl border border-neutral-200 bg-[#FAF9F7] p-3 font-mono text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="md:col-span-4 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={handleImportBatchText}
                    disabled={!batchPasteText.trim()}
                    className="w-full rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-40 px-3.5 py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    Carregar em {targetLoteKey.replace("_ITEMS", "")}
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".js,.json,.txt"
                    multiple
                    onChange={(e) => handleImportBatchFiles(e.target.files)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 px-3.5 py-2 text-xs font-medium text-neutral-700 transition-colors cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Importar arquivos (.js / .json)
                  </button>

                  {portfolio.usingBatches && (
                    <button
                      type="button"
                      onClick={handleClearAllLotes}
                      className="w-full inline-flex items-center justify-center gap-1.5 text-[11px] font-medium text-neutral-500 hover:text-red-600 py-1 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      Limpar lotes e voltar aos {DEFAULT_CATALOGO_MODELOS.length} padrão
                    </button>
                  )}
                </div>
              </div>

              {batchError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {batchError}
                </p>
              )}
              {batchSuccess && (
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  {batchSuccess}
                </p>
              )}
            </div>
          )}

          {/* Horizontal Swipeable Carousel */}
          <div className="relative">
            {filteredModelos.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-neutral-300 bg-white py-12 text-center text-sm text-neutral-500">
                Nenhum modelo encontrado para &ldquo;{searchTerm}&rdquo;.
              </div>
            ) : (
              <div
                ref={trackRef}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUpOrLeave}
                onMouseLeave={handleMouseUpOrLeave}
                className="flex gap-4 sm:gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-4 cursor-grab active:cursor-grabbing select-none"
              >
                {filteredModelos.map((modelo) => {
                  const isSelected = modelo.id === selectedModelo.id;
                  return (
                    <button
                      key={modelo.id}
                      type="button"
                      onClick={() => handleSelectCard(modelo)}
                      className={`group snap-start shrink-0 w-[210px] sm:w-[235px] text-left rounded-2xl overflow-hidden bg-white transition-all focus:outline-none ${
                        isSelected
                          ? "ring-2 ring-neutral-900 shadow-lg -translate-y-0.5"
                          : "border border-neutral-200 hover:border-neutral-400 shadow-xs"
                      }`}
                    >
                      <div className="aspect-[4/5] w-full overflow-hidden bg-neutral-100">
                        <PosterCardVisual
                          modelo={modelo}
                          localAssetMap={localAssetMap}
                          assetVersion={assetVersion}
                          compact
                        />
                      </div>
                      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-neutral-900 truncate">
                            {modelo.tituloModelo}
                          </div>
                          <div className="font-mono text-[11px] text-neutral-500 truncate">
                            {modelo.lote ? `${modelo.lote} · ` : ""}
                            {modelo.fileName}
                          </div>
                        </div>
                        {isSelected && (
                          <span className="h-5 w-5 rounded-full bg-neutral-900 text-white flex items-center justify-center shrink-0">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Carousel Controls */}
            <div className="flex items-center justify-between gap-3 mt-1">
              <p className="text-xs text-neutral-500">
                Selecione um modelo para carregar na prévia ao vivo e no formulário de pedido.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollCarousel("prev")}
                  aria-label="Modelos anteriores"
                  className="w-9 h-9 rounded-lg bg-white border border-neutral-200 hover:border-neutral-400 text-neutral-700 flex items-center justify-center shadow-xs transition active:scale-95"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarousel("next")}
                  aria-label="Próximos modelos"
                  className="w-9 h-9 rounded-lg bg-white border border-neutral-200 hover:border-neutral-400 text-neutral-700 flex items-center justify-center shadow-xs transition active:scale-95"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Order & Live Preview Section */}
        <section
          id="pedido"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-8 border-t border-neutral-200"
        >
          {/* Left: Selected 4:5 Poster Preview */}
          <div className="lg:col-span-5 space-y-3 lg:sticky lg:top-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Modelo escolhido
              </span>
              <span className="font-mono text-xs font-medium text-neutral-700">
                {selectedModelo.fileName} · {selectedModelo.tema}
              </span>
            </div>

            <div className="aspect-[4/5] w-full max-w-sm mx-auto rounded-2xl overflow-hidden shadow-lg border border-neutral-200 bg-white">
              <PosterCardVisual
                key={selectedModelo.id}
                modelo={selectedModelo}
                localAssetMap={localAssetMap}
                assetVersion={assetVersion}
                liveOverlay={form}
              />
            </div>

            <div className="flex justify-center">
              <input
                ref={singlePhotoUploadRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleUploadGalleryPhotos(e.target.files, selectedModelo)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => singlePhotoUploadRef.current?.click()}
                disabled={isUploadingImages}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white hover:border-neutral-400 px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <ImagePlus className="h-3.5 w-3.5 text-neutral-600" />
                Trocar foto deste cartaz
              </button>
            </div>

            <p className="text-[11px] text-center text-neutral-500 leading-relaxed max-w-sm mx-auto">
              Compatível com <code className="font-mono text-neutral-700">LOTE_01_ITEMS</code> até{" "}
              <code className="font-mono text-neutral-700">LOTE_12_ITEMS</code> com fonte única via{" "}
              <code className="font-mono text-neutral-700">cartazUrl.ts</code>.
            </p>
          </div>

          {/* Right: Simple "Só alterar dados" Form */}
          <form
            onSubmit={handleSubmitToAgent}
            className="lg:col-span-7 bg-white rounded-3xl border border-neutral-200 p-6 sm:p-8 shadow-xs space-y-5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-neutral-100">
              <div>
                <h2 className="font-display text-xl font-bold text-neutral-900">
                  Seus dados para o cartaz
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Modo só alterar dados · Consulte condições na aba Preço &amp; Pix
                </p>
              </div>
              <span className="font-mono text-xs font-medium text-neutral-500">
                {selectedModelo.fileName}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass} htmlFor="cat-nome">
                  Seu nome *
                </label>
                <input
                  id="cat-nome"
                  type="text"
                  required
                  placeholder="Ex: Pastor Marcos"
                  value={form.nome}
                  onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="cat-igreja">
                  Igreja ou empresa
                </label>
                <input
                  id="cat-igreja"
                  type="text"
                  placeholder="Ex: Igreja Batista Vida Nova"
                  value={form.igrejaOuEmpresa}
                  onChange={(e) => setForm((p) => ({ ...p, igrejaOuEmpresa: e.target.value }))}
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="cat-titulo">
                  Título principal do cartaz *
                </label>
                <input
                  id="cat-titulo"
                  type="text"
                  required
                  placeholder={`Ex: ${selectedModelo.tituloModelo}`}
                  value={form.tituloCartaz}
                  onChange={(e) => setForm((p) => ({ ...p, tituloCartaz: e.target.value }))}
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="cat-subtitulo">
                  Subtítulo, tema ou versículo (opcional)
                </label>
                <input
                  id="cat-subtitulo"
                  type="text"
                  placeholder="Ex: Um novo tempo de fé · Isaías 43:19"
                  value={form.subtituloTema}
                  onChange={(e) => setForm((p) => ({ ...p, subtituloTema: e.target.value }))}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="cat-data">
                  Data e horário
                </label>
                <input
                  id="cat-data"
                  type="text"
                  placeholder="Ex: 24/05 às 19h30"
                  value={form.dataHorario}
                  onChange={(e) => setForm((p) => ({ ...p, dataHorario: e.target.value }))}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="cat-prazo">
                  Prazo desejado
                </label>
                <input
                  id="cat-prazo"
                  type="text"
                  placeholder="Ex: Até sexta-feira"
                  value={form.prazoDesejado}
                  onChange={(e) => setForm((p) => ({ ...p, prazoDesejado: e.target.value }))}
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="cat-local">
                  Local / Endereço
                </label>
                <input
                  id="cat-local"
                  type="text"
                  placeholder="Ex: Av. Brasil, 420 — Centro"
                  value={form.localEvento}
                  onChange={(e) => setForm((p) => ({ ...p, localEvento: e.target.value }))}
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="cat-convidados">
                  Preletores, cantores ou observações
                </label>
                <textarea
                  id="cat-convidados"
                  rows={2}
                  placeholder="Ex: Pr. João Silva, Ministério Louvor Vivo · Entrada gratuita"
                  value={form.convidados}
                  onChange={(e) => setForm((p) => ({ ...p, convidados: e.target.value }))}
                  className={inputClass}
                />
              </div>
            </div>

            {formError && (
              <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                {formError}
              </p>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-900 hover:bg-[#0B0D14] px-5 py-3.5 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Send className="h-4 w-4 text-[#D4AF37]" />
                Enviar pedido ao Agente REINO
              </button>

              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 px-4 py-3.5 text-xs font-semibold text-neutral-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedOrder ? (
                  <Check className="h-4 w-4 text-[#0F7A5A]" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                {copiedOrder ? "Resumo copiado" : "Copiar resumo WhatsApp"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
