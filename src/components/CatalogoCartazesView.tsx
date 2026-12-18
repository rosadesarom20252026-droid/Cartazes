import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MessageSquare, Maximize2, X } from "lucide-react";
import { DEFAULT_CATALOGO_MODELOS, type CatalogoModelo } from "../data/catalogoCartazes";
import { buildFallbackCartazSvg, resolveCartazUrl } from "../data/cartazUrl";

interface CatalogoCartazesViewProps {
  onSendOrderToAgent: (orderMessage: string) => void;
  onCatalogCountChange?: (count: number) => void;
}

function PosterImage({
  modelo,
  eager = false,
}: {
  modelo: CatalogoModelo;
  eager?: boolean;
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

  useEffect(() => {
    setFailed(!primaryUrl);
  }, [primaryUrl]);

  const numLabel = `#${String(modelo.numericId).padStart(3, "0")}`;

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none"
      style={{ backgroundColor: bg }}
    >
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
        }}
        onError={() => {
          if (!failed) setFailed(true);
        }}
        className="w-full h-full object-cover"
      />
    </div>
  );
}

export function CatalogoCartazesView({
  onSendOrderToAgent,
  onCatalogCountChange,
}: CatalogoCartazesViewProps) {
  const modelos = DEFAULT_CATALOGO_MODELOS;
  const [zoomedModelo, setZoomedModelo] = useState<CatalogoModelo | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragState = useRef({ isDown: false, startX: 0, scrollLeft: 0, moved: false });

  useEffect(() => {
    onCatalogCountChange?.(modelos.length);
  }, [modelos.length, onCatalogCountChange]);

  useEffect(() => {
    if (!zoomedModelo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomedModelo(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [zoomedModelo]);

  const scrollTrack = (direction: "prev" | "next") => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(280, el.clientWidth * 0.78);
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

  return (
    <div className="w-full h-full overflow-y-auto bg-[#F8F7F4] text-neutral-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col gap-8">
        {/* Clean Editorial Intro */}
        <section className="text-center max-w-2xl mx-auto space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
            {modelos.length} modelos prontos · Modo só alterar dados
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-neutral-900 text-balance">
            Escolha seu cartaz
          </h1>
          <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
            Deslize a esteira, toque no cartaz para ampliar ou clique em{" "}
            <strong className="font-semibold text-neutral-900">Escolher</strong> para abrir a
            conversa e fazer seu pedido.
          </p>
        </section>

        {/* Single Horizontal Conveyor Strip */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-mono tabular-nums text-neutral-500">
              {modelos.length} cartazes na esteira · arraste para o lado
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => scrollTrack("prev")}
                aria-label="Voltar na esteira"
                className="w-9 h-9 rounded-lg bg-white border border-neutral-200 hover:border-neutral-400 text-neutral-700 flex items-center justify-center shadow-xs transition active:scale-95 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollTrack("next")}
                aria-label="Avançar na esteira"
                className="w-9 h-9 rounded-lg bg-white border border-neutral-200 hover:border-neutral-400 text-neutral-700 flex items-center justify-center shadow-xs transition active:scale-95 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            ref={trackRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUpOrLeave}
            onMouseLeave={handleMouseUpOrLeave}
            className="flex gap-4 sm:gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-5 cursor-grab active:cursor-grabbing select-none"
          >
            {modelos.map((modelo) => {
              const numLabel = `#${String(modelo.numericId).padStart(3, "0")}`;
              return (
                <article
                  key={modelo.id}
                  className="group snap-start shrink-0 w-[230px] sm:w-[260px] rounded-2xl overflow-hidden bg-white border border-neutral-200/90 hover:border-neutral-400 shadow-xs hover:shadow-md transition-all flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => handleOpenZoom(modelo)}
                    aria-label={`Ampliar cartaz ${numLabel}`}
                    className="relative aspect-[4/5] w-full overflow-hidden bg-neutral-900 cursor-zoom-in focus:outline-none"
                  >
                    <PosterImage modelo={modelo} />
                    <span className="absolute top-2.5 left-2.5 rounded-md bg-black/65 backdrop-blur-sm px-2 py-0.5 font-mono text-[11px] font-semibold text-white tabular-nums">
                      {numLabel}
                    </span>
                    <span className="absolute top-2.5 right-2.5 h-7 w-7 rounded-lg bg-black/55 backdrop-blur-sm text-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Maximize2 className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  <div className="p-3 bg-white">
                    <button
                      type="button"
                      onClick={() => handleChoosePoster(modelo)}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B0D14] hover:bg-neutral-800 active:scale-[0.98] px-4 py-2.5 text-xs font-semibold text-white transition-all cursor-pointer"
                    >
                      <MessageSquare className="h-3.5 w-3.5 text-[#D4AF37]" />
                      Escolher
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      {/* Lightbox Zoom Preview Modal */}
      {zoomedModelo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Prévia do cartaz #${String(zoomedModelo.numericId).padStart(3, "0")}`}
          onClick={() => setZoomedModelo(null)}
          className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl overflow-hidden bg-[#0B0D14] border border-white/15 shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <span className="font-mono text-xs font-semibold text-[#D4AF37]">
                Cartaz #{String(zoomedModelo.numericId).padStart(3, "0")}
              </span>
              <button
                type="button"
                onClick={() => setZoomedModelo(null)}
                aria-label="Fechar prévia"
                className="p-1 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="aspect-[4/5] w-full bg-neutral-950">
              <PosterImage modelo={zoomedModelo} eager />
            </div>

            <div className="p-4">
              <button
                type="button"
                onClick={() => handleChoosePoster(zoomedModelo)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#b89122] hover:brightness-110 active:scale-[0.98] px-4 py-3 text-sm font-semibold text-[#0B0D14] transition-all cursor-pointer"
              >
                <MessageSquare className="h-4 w-4" />
                Escolher e fazer pedido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
