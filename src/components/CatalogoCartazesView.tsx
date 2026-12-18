import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Maximize2,
  X,
  Search,
  LayoutGrid,
  GalleryHorizontalEnd,
  CheckCircle2,
  ArrowDown,
  Play,
  Pause,
} from "lucide-react";
import { DEFAULT_CATALOGO_MODELOS, type CatalogoModelo } from "../data/catalogoCartazes";
import { buildFallbackCartazSvg, resolveCartazUrl } from "../data/cartazUrl";

interface CatalogoCartazesViewProps {
  onSendOrderToAgent: (orderMessage: string) => void;
  onCatalogCountChange?: (count: number) => void;
}

const INITIAL_GRID_COUNT = 24;
const GRID_STEP = 24;

export function PosterImage({
  modelo,
  eager = false,
  className = "",
}: {
  modelo: CatalogoModelo;
  eager?: boolean;
  className?: string;
}) {
  const { bg, accent, frame } = modelo.palette;
  const primaryUrl = useMemo(
    () =>
      resolveCartazUrl({
        fileName: modelo.fileName,
        imagePath: modelo.imagePath,
        source: modelo.source,
      }),
    [modelo.fileName, modelo.imagePath, modelo.source]
  );

  const fallbackSvg = useMemo(
    () => buildFallbackCartazSvg({ bg, accent, frame }),
    [bg, accent, frame]
  );

  const [failed, setFailed] = useState(!primaryUrl);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(!primaryUrl);
    setLoaded(false);
  }, [primaryUrl]);

  const numLabel = `#${String(modelo.numericId).padStart(3, "0")}`;

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none ${className}`}
      style={{ backgroundColor: bg }}
    >
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 reino-shimmer pointer-events-none"
        />
      )}
      <img
        src={failed || !primaryUrl ? fallbackSvg : primaryUrl}
        alt={`Cartaz ${numLabel}`}
        referrerPolicy="no-referrer"
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
        onLoad={(e) => {
          if (!failed && e.currentTarget.naturalWidth === 0) {
            setFailed(true);
          }
          setLoaded(true);
        }}
        onError={() => {
          if (!failed) setFailed(true);
          setLoaded(true);
        }}
        className={`w-full h-full object-cover transition-all duration-500 ease-out ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

export function CatalogoCartazesView({
  onSendOrderToAgent,
  onCatalogCountChange,
}: CatalogoCartazesViewProps) {
  const modelos = DEFAULT_CATALOGO_MODELOS;
  const [viewMode, setViewMode] = useState<"grid" | "esteira">("grid");
  const [autoGlide, setAutoGlide] = useState(true);
  const [isTrackHovered, setIsTrackHovered] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(INITIAL_GRID_COUNT);
  const [zoomedModelo, setZoomedModelo] = useState<CatalogoModelo | null>(null);

  const trackRef = useRef<HTMLDivElement>(null);
  const dragState = useRef({ isDown: false, startX: 0, scrollLeft: 0, moved: false });

  useEffect(() => {
    onCatalogCountChange?.(modelos.length);
  }, [modelos.length, onCatalogCountChange]);

  // Gentle, whisper-smooth auto-glide in Esteira mode (pauses on hover, drag, or Lightbox)
  useEffect(() => {
    if (viewMode !== "esteira" || !autoGlide || isTrackHovered || zoomedModelo) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    let rafId = 0;
    let lastTs = 0;
    let subpixelAcc = 0;

    const tick = (ts: number) => {
      const el = trackRef.current;
      if (el && !dragState.current.isDown) {
        if (lastTs > 0) {
          const dt = Math.min(40, ts - lastTs);
          subpixelAcc += dt * 0.032; // ~32px/sec: calm, effortless luxury drift
          if (subpixelAcc >= 1) {
            const step = Math.floor(subpixelAcc);
            subpixelAcc -= step;
            if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 2) {
              el.scrollLeft = 0;
            } else {
              el.scrollLeft += step;
            }
          }
        }
        lastTs = ts;
      } else {
        lastTs = 0;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [viewMode, autoGlide, isTrackHovered, zoomedModelo]);

  const filteredModelos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#/, "");
    if (!q) return modelos;
    return modelos.filter((m) => {
      const padded3 = String(m.numericId).padStart(3, "0");
      const padded2 = String(m.numericId).padStart(2, "0");
      return (
        padded3.includes(q) ||
        padded2.includes(q) ||
        String(m.numericId) === q ||
        m.code.toLowerCase().includes(q) ||
        m.tema.toLowerCase().includes(q)
      );
    });
  }, [modelos, searchQuery]);

  const gridModelos = useMemo(
    () => filteredModelos.slice(0, visibleCount),
    [filteredModelos, visibleCount]
  );

  const zoomedIndex = useMemo(() => {
    if (!zoomedModelo) return -1;
    return filteredModelos.findIndex((m) => m.id === zoomedModelo.id);
  }, [filteredModelos, zoomedModelo]);

  const stepZoom = (delta: -1 | 1) => {
    if (zoomedIndex === -1 || filteredModelos.length === 0) return;
    const nextIdx =
      (zoomedIndex + delta + filteredModelos.length) % filteredModelos.length;
    setZoomedModelo(filteredModelos[nextIdx]);
  };

  useEffect(() => {
    if (!zoomedModelo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomedModelo(null);
      if (e.key === "ArrowRight") stepZoom(1);
      if (e.key === "ArrowLeft") stepZoom(-1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [zoomedModelo, zoomedIndex, filteredModelos]);

  const scrollTrack = (direction: "prev" | "next") => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(300, el.clientWidth * 0.78);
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
    const walk = (x - dragState.current.startX) * 1.25;
    if (Math.abs(walk) > 6) dragState.current.moved = true;
    trackRef.current.scrollLeft = dragState.current.scrollLeft - walk;
  };

  const handleMouseUpOrLeave = () => {
    dragState.current.isDown = false;
  };

  const handleChoosePoster = (modelo: CatalogoModelo) => {
    const numLabel = `#${String(modelo.numericId).padStart(3, "0")}`;
    setZoomedModelo(null);
    onSendOrderToAgent(
      `Oi, Reino! Escolhi o cartaz ${numLabel} da vitrine (modo só alterar dados) e quero passar os dados do meu pedido.`
    );
  };

  const handleOpenZoom = (modelo: CatalogoModelo) => {
    if (dragState.current.moved) {
      dragState.current.moved = false;
      return;
    }
    setZoomedModelo(modelo);
  };

  const hasMoreGrid = visibleCount < filteredModelos.length;

  return (
    <div className="w-full h-full overflow-y-auto reino-scroll text-[#F5F3EE]">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-11 flex flex-col gap-7 sm:gap-9">
        {/* Editorial Header */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-white/[0.08]">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#D8B25E]">
              {modelos.length} modelos prontos · Modo só alterar dados
            </p>
            <h1 className="font-editorial text-3xl sm:text-5xl font-medium tracking-[-0.02em] text-[#FAF8F4] leading-[1.08]">
              Escolha seu cartaz
            </h1>
            <p className="text-sm sm:text-[15px] text-[#A19FA6] leading-relaxed">
              Toque em qualquer arte para ampliar em alta visualização ou clique em{" "}
              <strong className="font-semibold text-[#F5F3EE]">Escolher</strong> para enviar
              seus dados direto ao atendimento.
            </p>
          </div>

          {/* Search & View Mode Controls */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="relative flex-1 sm:flex-initial min-w-[200px] sm:w-56">
              <Search className="h-3.5 w-3.5 text-[#8A8790] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="catalog-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(INITIAL_GRID_COUNT);
                }}
                placeholder="Buscar nº (ex: 012, 045)..."
                aria-label="Buscar cartaz por número"
                className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] pl-9 pr-8 py-2.5 text-xs text-[#F5F3EE] placeholder:text-[#78757E] focus:border-[#D8B25E]/60 focus:bg-white/[0.06] focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-[#8A8790] hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Modo de visualização do catálogo"
              className="inline-flex items-center p-1 rounded-xl bg-white/[0.04] border border-white/[0.09]"
            >
              <button
                type="button"
                id="catalog-view-grid"
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-[#D8B25E] text-[#09090B] font-semibold shadow-xs"
                    : "text-[#A19FA6] hover:text-white"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Galeria
              </button>
              <button
                type="button"
                id="catalog-view-esteira"
                onClick={() => setViewMode("esteira")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  viewMode === "esteira"
                    ? "bg-[#D8B25E] text-[#09090B] font-semibold shadow-xs"
                    : "text-[#A19FA6] hover:text-white"
                }`}
              >
                <GalleryHorizontalEnd className="h-3.5 w-3.5" />
                Esteira
              </button>
            </div>
          </div>
        </section>

        {/* Empty Search State */}
        {filteredModelos.length === 0 ? (
          <div className="reino-card rounded-2xl p-10 text-center max-w-md mx-auto space-y-3">
            <p className="font-editorial text-xl text-[#FAF8F4]">
              Nenhum cartaz encontrado para &ldquo;{searchQuery}&rdquo;
            </p>
            <p className="text-xs text-[#9E9AA0]">
              Tente buscar por um número entre 001 e {String(modelos.length).padStart(3, "0")}.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="mt-2 inline-flex items-center justify-center rounded-xl border border-[#D8B25E]/40 bg-[#D8B25E]/10 px-4 py-2 text-xs font-semibold text-[#EBD08B] hover:bg-[#D8B25E]/20 transition-colors cursor-pointer"
            >
              Mostrar todos os modelos
            </button>
          </div>
        ) : viewMode === "grid" ? (
          /* Museum Gallery Grid View */
          <section className="space-y-7 pb-24">
            <div className="flex items-center justify-between text-xs text-[#8D8A93]">
              <span className="font-mono tabular-nums">
                Exibindo {gridModelos.length} de {filteredModelos.length}{" "}
                {filteredModelos.length === 1 ? "modelo" : "modelos"}
              </span>
              <span className="hidden sm:inline">
                Clique na arte para ampliar · setas ← → navegam na prévia
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
              {gridModelos.map((modelo, idx) => {
                const numLabel = `#${String(modelo.numericId).padStart(3, "0")}`;
                return (
                  <article
                    key={modelo.id}
                    className="group reino-card rounded-2xl overflow-hidden flex flex-col transition-all duration-500 ease-out hover:border-[#D8B25E]/42 hover:-translate-y-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenZoom(modelo)}
                      aria-label={`Ampliar cartaz ${numLabel}`}
                      className="relative aspect-[4/5] w-full overflow-hidden bg-[#111115] cursor-zoom-in focus:outline-none"
                    >
                      <PosterImage
                        modelo={modelo}
                        eager={idx < 8}
                        className="group-hover:scale-[1.05] transition-transform duration-700 ease-out"
                      />
                      {/* Subtle dark top & bottom vignette for crisp badge legibility */}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/40 opacity-75 group-hover:opacity-90 transition-opacity pointer-events-none"
                      />

                      <span className="absolute top-2.5 left-2.5 rounded-lg bg-[#09090B]/78 border border-white/12 backdrop-blur-md px-2.5 py-1 font-mono text-[11px] font-semibold text-[#FAF8F4] tabular-nums tracking-wide">
                        {numLabel}
                      </span>

                      <span className="absolute top-2.5 right-2.5 h-8 w-8 rounded-lg bg-[#09090B]/72 border border-white/12 backdrop-blur-md text-[#EBD08B] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <Maximize2 className="h-3.5 w-3.5" />
                      </span>
                    </button>

                    <div className="p-2.5 sm:p-3 flex items-center justify-between gap-2 border-t border-white/[0.06] bg-[#101014]">
                      <span className="text-[11px] font-mono text-[#8D8A93] truncate">
                        Cartaz {numLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleChoosePoster(modelo)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.07] border border-white/[0.1] group-hover:bg-[#D8B25E] group-hover:border-[#D8B25E] group-hover:text-[#09090B] active:scale-[0.97] px-3 py-2 text-xs font-semibold text-[#F5F3EE] transition-all duration-300 cursor-pointer shrink-0"
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-[#D8B25E] group-hover:text-[#09090B] transition-colors" />
                        Escolher
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {hasMoreGrid && (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + GRID_STEP)}
                  className="reino-btn-gold inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-xs font-semibold cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                  Carregar mais modelos ({Math.min(GRID_STEP, filteredModelos.length - visibleCount)})
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleCount(filteredModelos.length)}
                  className="inline-flex items-center justify-center rounded-xl border border-white/12 bg-white/[0.04] hover:bg-white/[0.08] px-5 py-3 text-xs font-medium text-[#D1CFD6] transition-colors cursor-pointer"
                >
                  Ver todos ({filteredModelos.length})
                </button>
              </div>
            )}
          </section>
        ) : (
          /* Horizontal Conveyor Strip Mode with Gentle Auto-Glide */
          <section className="space-y-4 pb-24">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-mono tabular-nums text-[#9E9AA0]">
                {filteredModelos.length} cartazes na esteira · passe o mouse para pausar
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setAutoGlide((v) => !v)}
                  aria-label={autoGlide ? "Pausar movimento suave" : "Ativar movimento suave"}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 h-9 text-xs font-medium transition-all cursor-pointer ${
                    autoGlide
                      ? "bg-[#D8B25E]/15 border-[#D8B25E]/40 text-[#EBD08B]"
                      : "bg-white/[0.04] border-white/[0.1] text-[#9E9AA0] hover:text-white"
                  }`}
                >
                  {autoGlide ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {autoGlide ? "Suave ativo" : "Pausado"}
                </button>
                <button
                  type="button"
                  onClick={() => scrollTrack("prev")}
                  aria-label="Voltar na esteira"
                  className="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/[0.1] hover:border-[#D8B25E]/50 hover:text-[#EBD08B] text-[#D1CFD6] flex items-center justify-center transition active:scale-95 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollTrack("next")}
                  aria-label="Avançar na esteira"
                  className="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/[0.1] hover:border-[#D8B25E]/50 hover:text-[#EBD08B] text-[#D1CFD6] flex items-center justify-center transition active:scale-95 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div
              ref={trackRef}
              onMouseEnter={() => setIsTrackHovered(true)}
              onMouseLeave={() => {
                setIsTrackHovered(false);
                handleMouseUpOrLeave();
              }}
              onTouchStart={() => setIsTrackHovered(true)}
              onTouchEnd={() => setIsTrackHovered(false)}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUpOrLeave}
              className={`flex gap-4 sm:gap-5 overflow-x-auto reino-scroll pb-5 cursor-grab active:cursor-grabbing select-none ${
                autoGlide ? "" : "snap-x snap-mandatory scroll-smooth"
              }`}
            >
              {filteredModelos.map((modelo, idx) => {
                const numLabel = `#${String(modelo.numericId).padStart(3, "0")}`;
                return (
                  <article
                    key={modelo.id}
                    className="group reino-card snap-start shrink-0 w-[235px] sm:w-[270px] rounded-2xl overflow-hidden flex flex-col transition-all duration-500 ease-out hover:border-[#D8B25E]/45 hover:-translate-y-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenZoom(modelo)}
                      aria-label={`Ampliar cartaz ${numLabel}`}
                      className="relative aspect-[4/5] w-full overflow-hidden bg-[#111115] cursor-zoom-in focus:outline-none"
                    >
                      <PosterImage
                        modelo={modelo}
                        eager={idx < 6}
                        className="group-hover:scale-[1.045] transition-transform duration-700 ease-out"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/35 pointer-events-none"
                      />
                      <span className="absolute top-2.5 left-2.5 rounded-lg bg-[#09090B]/78 border border-white/12 backdrop-blur-md px-2.5 py-1 font-mono text-[11px] font-semibold text-[#FAF8F4] tabular-nums">
                        {numLabel}
                      </span>
                      <span className="absolute top-2.5 right-2.5 h-8 w-8 rounded-lg bg-[#09090B]/72 border border-white/12 backdrop-blur-md text-[#EBD08B] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <Maximize2 className="h-3.5 w-3.5" />
                      </span>
                    </button>

                    <div className="p-3 border-t border-white/[0.06] bg-[#101014]">
                      <button
                        type="button"
                        onClick={() => handleChoosePoster(modelo)}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white/[0.07] border border-white/[0.1] group-hover:bg-[#D8B25E] group-hover:border-[#D8B25E] group-hover:text-[#09090B] active:scale-[0.98] px-4 py-2.5 text-xs font-semibold text-[#F5F3EE] transition-all duration-300 cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-[#D8B25E] group-hover:text-[#09090B] transition-colors" />
                        Escolher {numLabel}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Museum Lightbox Zoom Preview Modal (Portaled to body so it floats above header/footer/FAB) */}
      {zoomedModelo &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Prévia do cartaz #${String(zoomedModelo.numericId).padStart(3, "0")}`}
            onClick={() => setZoomedModelo(null)}
            className="fixed inset-0 z-50 bg-black/88 backdrop-blur-md flex items-center justify-center p-4"
          >
            {/* Prev Arrow (Desktop) */}
            {filteredModelos.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  stepZoom(-1);
                }}
                aria-label="Cartaz anterior"
                className="hidden sm:flex items-center justify-center h-11 w-11 rounded-full bg-white/[0.08] border border-white/15 text-white hover:bg-[#D8B25E] hover:text-[#09090B] hover:border-[#D8B25E] transition-all duration-300 cursor-pointer mr-4 shrink-0"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <div
              onClick={(e) => e.stopPropagation()}
              className="reino-modal-in w-full max-w-[380px] max-h-[92dvh] flex flex-col rounded-2xl overflow-hidden reino-card-gold shadow-2xl"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08] shrink-0">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-semibold text-[#EBD08B] tracking-wide">
                    Cartaz #{String(zoomedModelo.numericId).padStart(3, "0")}
                  </span>
                  <span className="text-[11px] text-[#8D8A93]">
                    · Modo só alterar dados
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setZoomedModelo(null)}
                  aria-label="Fechar prévia"
                  className="p-1.5 rounded-lg text-[#9E9AA0] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="relative flex-1 min-h-0 flex items-center justify-center bg-[#09090B] overflow-hidden">
                <div className="w-full max-h-[58dvh] aspect-[4/5] mx-auto">
                  <PosterImage modelo={zoomedModelo} eager />
                </div>

                {/* Mobile Prev/Next controls overlaid cleanly */}
                {filteredModelos.length > 1 && (
                  <div className="sm:hidden absolute inset-x-3 top-1/2 -translate-y-1/2 flex justify-between pointer-events-none">
                    <button
                      type="button"
                      onClick={() => stepZoom(-1)}
                      aria-label="Cartaz anterior"
                      className="pointer-events-auto h-9 w-9 rounded-full bg-black/70 border border-white/15 text-white flex items-center justify-center"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepZoom(1)}
                      aria-label="Próximo cartaz"
                      className="pointer-events-auto h-9 w-9 rounded-full bg-black/70 border border-white/15 text-white flex items-center justify-center"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="p-3.5 sm:p-4 space-y-2.5 bg-[#101014] shrink-0 border-t border-white/[0.06]">
                <div className="flex items-start gap-2 text-xs text-[#A9A6AE]">
                  <CheckCircle2 className="h-4 w-4 text-[#D8B25E] shrink-0 mt-0.5" />
                  <span>
                    Ajustamos título, data, horário, local, nomes e fotos mantendo o acabamento original.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleChoosePoster(zoomedModelo)}
                  className="reino-btn-gold w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold cursor-pointer"
                >
                  <MessageSquare className="h-4 w-4" />
                  Escolher e fazer pedido
                </button>
              </div>
            </div>

            {/* Next Arrow (Desktop) */}
            {filteredModelos.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  stepZoom(1);
                }}
                aria-label="Próximo cartaz"
                className="hidden sm:flex items-center justify-center h-11 w-11 rounded-full bg-white/[0.08] border border-white/15 text-white hover:bg-[#D8B25E] hover:text-[#09090B] hover:border-[#D8B25E] transition-all cursor-pointer ml-4 shrink-0"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
