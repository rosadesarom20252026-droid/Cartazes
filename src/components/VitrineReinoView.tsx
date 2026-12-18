import { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  RotateCcw,
  SlidersHorizontal,
  ArrowRight,
  AlertCircle,
  X,
  MessageSquare,
  LayoutGrid,
  Check,
  Copy,
  Volume2,
  VolumeX,
  ExternalLink,
} from "lucide-react";
import type { AgentTurnResult, AgenteConfig, ChatMessage } from "../types";
import { DEFAULT_CATALOGO_MODELOS } from "../data/catalogoCartazes";
import { CatalogoCartazesView } from "./CatalogoCartazesView";

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

interface VitrineReinoViewProps {
  agenteConfig: AgenteConfig;
  messages: ChatMessage[];
  lastTurn: AgentTurnResult | null;
  isThinking: boolean;
  pausedForHuman: boolean;
  conversationClosed: boolean;
  errorMessage: string | null;
  onSendMessage: (text: string) => void;
  onResetChat: () => void;
  onOpenConsole: () => void;
}

const WELCOME_GREETING =
  "Oi! Pode me dizer o que você precisa criar ou ajustar hoje (cartaz, identidade, edição ou campanha) que eu já encaminho o diagnóstico certinho.";

const WHATSAPP_NUMBER_E164 = "5551996007496";

function pickPtBrVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  return (
    voices.find((v) => v.lang.toLowerCase() === "pt-br") ||
    voices.find((v) => v.lang.toLowerCase().startsWith("pt")) ||
    null
  );
}

export function VitrineReinoView({
  agenteConfig,
  messages,
  lastTurn,
  isThinking,
  pausedForHuman,
  conversationClosed,
  errorMessage,
  onSendMessage,
  onResetChat,
  onOpenConsole,
}: VitrineReinoViewProps) {
  const [activeNav, setActiveNav] = useState<"orbital" | "catalogo" | "preco-pix" | number>("orbital");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [pixCopied, setPixCopied] = useState(false);
  const [catalogoCount, setCatalogoCount] = useState<number>(DEFAULT_CATALOGO_MODELOS.length);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalTranscriptRef = useRef<string>("");
  const spokenIdsRef = useRef<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const speechSupported = Boolean(getSpeechRecognitionCtor());
  const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  const stopSpeechOutput = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore cancel errors
      }
    }
  };

  useEffect(() => {
    if (drawerOpen) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isThinking, isListening, drawerOpen, lastTurn]);

  useEffect(() => {
    if (messages.length === 0) {
      spokenIdsRef.current.clear();
      stopSpeechOutput();
      return;
    }
    if (!voiceReplyEnabled || !drawerOpen || !ttsSupported) return;

    const newAgentMsgs = messages.filter(
      (m) => m.sender === "agent" && !spokenIdsRef.current.has(m.id)
    );
    if (newAgentMsgs.length === 0) return;

    const ptVoice = pickPtBrVoice();
    for (const msg of newAgentMsgs) {
      spokenIdsRef.current.add(msg.id);
      try {
        const utterance = new SpeechSynthesisUtterance(msg.text);
        utterance.lang = "pt-BR";
        utterance.rate = 1.03;
        if (ptVoice) utterance.voice = ptVoice;
        window.speechSynthesis.speak(utterance);
      } catch {
        // ignore speech synthesis restrictions
      }
    }
  }, [messages, voiceReplyEnabled, drawerOpen, ttsSupported]);

  useEffect(() => {
    return () => {
      stopSpeechOutput();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore cleanup stop errors
        }
      }
    };
  }, []);

  const stopVoice = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  const startVoiceCapture = (autoSendOnFinish: boolean) => {
    setVoiceNotice(null);
    stopSpeechOutput();

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceNotice(
        "Seu navegador não liberou microfone direto aqui. Pode digitar o pedido que eu respondo na hora."
      );
      setTimeout(() => inputRef.current?.focus(), 220);
      return;
    }

    if (isListening) {
      stopVoice();
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = "pt-BR";
      rec.continuous = false;
      rec.interimResults = true;
      finalTranscriptRef.current = "";

      const basePrefix = !autoSendOnFinish && input.trim() ? `${input.trim()} ` : "";

      rec.onresult = (event) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        const combined = `${basePrefix}${transcript}`.trim();
        finalTranscriptRef.current = combined;
        setInput(combined);
      };

      rec.onerror = (event) => {
        if (event.error === "not-allowed") {
          setVoiceNotice(
            "Permissão do microfone negada. Libere o áudio no navegador ou digite o pedido abaixo."
          );
        } else if (event.error !== "aborted" && event.error !== "no-speech") {
          setVoiceNotice("Não consegui captar o áudio agora. Tente novamente ou digite seu pedido.");
        }
        setIsListening(false);
        recognitionRef.current = null;
      };

      rec.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        const spoken = finalTranscriptRef.current.trim();
        finalTranscriptRef.current = "";

        if (autoSendOnFinish && spoken && !conversationClosed && !isThinking) {
          setInput("");
          onSendMessage(spoken);
        } else {
          inputRef.current?.focus();
        }
      };

      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      setVoiceNotice("Não foi possível iniciar o microfone neste ambiente. Digite seu pedido abaixo.");
    }
  };

  const openChat = (mode: "texto" | "voz") => {
    setDrawerOpen(true);
    setVoiceNotice(null);
    if (mode === "voz") {
      // Mark existing messages as already read so only fresh replies are spoken
      messages.forEach((m) => {
        if (m.sender === "agent") spokenIdsRef.current.add(m.id);
      });
      setVoiceReplyEnabled(true);
      startVoiceCapture(true);
    } else {
      setTimeout(() => inputRef.current?.focus(), 280);
    }
  };

  const toggleVoiceReply = () => {
    setVoiceReplyEnabled((prev) => {
      const next = !prev;
      if (!next) {
        stopSpeechOutput();
      } else {
        messages.forEach((m) => {
          if (m.sender === "agent") spokenIdsRef.current.add(m.id);
        });
      }
      return next;
    });
  };

  const handleOrderFromCatalog = (orderMessage: string) => {
    setDrawerOpen(true);
    setVoiceNotice(null);
    if (!conversationClosed && !isThinking) {
      onSendMessage(orderMessage);
    }
  };

  const openReinoAtendimentoTab = () => {
    setDrawerOpen(true);
    setVoiceNotice(null);
    setTimeout(() => inputRef.current?.focus(), 280);
  };

  const rawPixKey = (agenteConfig.marca.pix_chave || "").trim();
  const pixKeyValue =
    !rawPixKey || rawPixKey === "SUA-CHAVE-PIX-AQUI" ? "51996007496" : rawPixKey;
  const precoCartazPix = (agenteConfig.marca.preco_cartaz_pix || "R$ 115,00 no Pix").trim();

  const handleCopyPix = async () => {
    await navigator.clipboard?.writeText(pixKeyValue);
    setPixCopied(true);
    setTimeout(() => setPixCopied(false), 1800);
  };

  const closeChat = () => {
    if (isListening) stopVoice();
    stopSpeechOutput();
    setDrawerOpen(false);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isThinking || conversationClosed) return;
    if (isListening) stopVoice();
    stopSpeechOutput();
    setInput("");
    setVoiceNotice(null);
    onSendMessage(trimmed);
  };

  const activeComingSoonLabel =
    typeof activeNav === "number" ? agenteConfig.marca.abas_em_breve[activeNav] : null;
  const hasConversation = messages.length > 0;
  const orbitActive = isListening || isThinking;

  const isClosingReady =
    pausedForHuman ||
    lastTurn?.etapa_atual === "fechamento" ||
    lastTurn?.etapa_atual === "transbordo" ||
    lastTurn?.acao_sistema === "notificar_humano";

  const detectedPosterModel = (() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i];
      if (m.sender !== "client") continue;
      const hashMatch = m.text.match(/#\d{2,3}/);
      if (hashMatch) return `Cartaz ${hashMatch[0]}`;
      const reinoMatch = m.text.match(/reino_\d{3}(?:\.\w+)?/i);
      if (reinoMatch) return reinoMatch[0];
    }
    return lastTurn?.dados_coletados?.peca_interesse || null;
  })();

  const closingNome = lastTurn?.dados_coletados?.nome || null;
  const closingNegocio = lastTurn?.dados_coletados?.segmento || null;
  const closingPrazo = lastTurn?.dados_coletados?.urgencia || null;
  const closingDetalhes = lastTurn?.dados_coletados?.dor_principal || null;

  const whatsappClosingUrl = (() => {
    const lines = [
      "Oi, Reino Design! Quero finalizar meu pedido pelo WhatsApp:",
      closingNome ? `• Nome: ${closingNome}` : "",
      detectedPosterModel ? `• Modelo escolhido: ${detectedPosterModel}` : "",
      closingNegocio ? `• Igreja / Negócio: ${closingNegocio}` : "",
      closingDetalhes ? `• Detalhes: ${closingDetalhes}` : "",
      closingPrazo ? `• Prazo: ${closingPrazo}` : "",
      `• Condição: ${precoCartazPix} (chave ${pixKeyValue})`,
    ].filter(Boolean);
    return `https://wa.me/${WHATSAPP_NUMBER_E164}?text=${encodeURIComponent(lines.join("\n"))}`;
  })();

  return (
    <div className="reino-obsidian-bg min-h-dvh h-dvh w-screen flex flex-col text-[#F5F7FA] overflow-hidden relative">
      {/* 3-Zone Top Header */}
      <header className="h-16 border-b border-white/10 bg-[#0B0D14]/70 backdrop-blur-md px-5 sm:px-8 flex items-center justify-between gap-6 shrink-0 z-10">
        {/* Left: Brand Wordmark (returns to Orbital Vendedor home) */}
        <button
          type="button"
          onClick={() => setActiveNav("orbital")}
          className="flex items-baseline gap-2 text-left whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="font-display text-base font-bold tracking-[0.18em] text-white">
            {agenteConfig.marca.titulo}
          </span>
          <span className="text-[11px] font-medium tracking-[0.24em] text-[#D4AF37] uppercase">
            {agenteConfig.marca.subtitulo}
          </span>
        </button>

        {/* Center: Clean Navigation Links */}
        <nav
          aria-label="Seções da vitrine"
          className="hidden md:flex items-center gap-7 text-xs font-medium"
        >
          <button
            type="button"
            onClick={() => setActiveNav("catalogo")}
            className={`whitespace-nowrap shrink-0 py-1.5 border-b transition-colors cursor-pointer ${
              activeNav === "catalogo"
                ? "text-[#D4AF37] border-[#D4AF37]"
                : "text-[#9CA3AF] border-transparent hover:text-white"
            }`}
          >
            Catálogo ({catalogoCount} {catalogoCount === 1 ? "modelo" : "modelos"})
          </button>
          <button
            type="button"
            onClick={() => setActiveNav("preco-pix")}
            className={`whitespace-nowrap shrink-0 py-1.5 border-b transition-colors cursor-pointer ${
              activeNav === "preco-pix"
                ? "text-[#D4AF37] border-[#D4AF37]"
                : "text-[#9CA3AF] border-transparent hover:text-white"
            }`}
          >
            Preço &amp; Pix
          </button>
          {agenteConfig.marca.abas_em_breve.map((aba, idx) => (
            <button
              key={aba}
              type="button"
              onClick={() => setActiveNav(idx)}
              className={`whitespace-nowrap shrink-0 py-1.5 border-b transition-colors cursor-pointer ${
                activeNav === idx
                  ? "text-[#D4AF37] border-[#D4AF37]"
                  : "text-[#9CA3AF]/75 border-transparent hover:text-[#F5F7FA]"
              }`}
            >
              {aba}
            </button>
          ))}
        </nav>

        {/* Right: Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenConsole}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#F5F7FA] hover:border-[#D4AF37]/50 hover:bg-white/10 whitespace-nowrap shrink-0 backdrop-blur-md transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#D4AF37]" />
            Painel operacional
          </button>
        </div>
      </header>

      {/* Mobile Secondary Section Switcher */}
      <div className="flex md:hidden items-center justify-start sm:justify-center gap-5 px-5 py-2.5 border-b border-white/8 text-xs font-medium overflow-x-auto shrink-0 z-10">
        <button
          type="button"
          onClick={() => setActiveNav("catalogo")}
          className={`whitespace-nowrap shrink-0 ${
            activeNav === "catalogo" ? "text-[#D4AF37] font-semibold" : "text-[#9CA3AF]"
          }`}
        >
          Catálogo ({catalogoCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveNav("preco-pix")}
          className={`whitespace-nowrap shrink-0 ${
            activeNav === "preco-pix" ? "text-[#D4AF37] font-semibold" : "text-[#9CA3AF]"
          }`}
        >
          Preço &amp; Pix
        </button>
        {agenteConfig.marca.abas_em_breve.map((aba, idx) => (
          <button
            key={aba}
            type="button"
            onClick={() => setActiveNav(idx)}
            className={`whitespace-nowrap shrink-0 ${
              activeNav === idx ? "text-[#D4AF37] font-semibold" : "text-[#9CA3AF]/75"
            }`}
          >
            {aba}
          </button>
        ))}
      </div>

      {/* Main Stage */}
      <main
        className={`flex-1 min-h-0 flex flex-col z-10 ${
          activeNav === "catalogo"
            ? "overflow-hidden"
            : "items-center justify-center px-4 sm:px-6 overflow-y-auto"
        }`}
      >
        {activeNav === "catalogo" ? (
          <CatalogoCartazesView
            onSendOrderToAgent={handleOrderFromCatalog}
            onCatalogCountChange={setCatalogoCount}
          />
        ) : activeNav === "preco-pix" ? (
          <div className="w-full max-w-md py-8 space-y-4">
            <section
              id="tab-preco-pix"
              className="space-y-4 p-5 sm:p-6 rounded-2xl bg-neutral-900/95 text-neutral-100 border border-amber-500/30 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-md"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-amber-400">
                  Preço &amp; Pix
                </h2>
                <span className="text-xs text-neutral-400">Seg a Sex · 9h às 18h</span>
              </div>

              <p className="text-sm text-neutral-200 leading-relaxed">
                Cartaz pronto (modo só alterar dados):{" "}
                <strong className="text-white">{precoCartazPix}</strong>. Conferência de
                comprovante antes da entrega.
              </p>

              <div className="p-3.5 rounded-xl bg-black/50 border border-neutral-800 text-xs space-y-1">
                <div className="text-neutral-400">
                  Chave Pix {agenteConfig.marca.titulo} {agenteConfig.marca.subtitulo}
                </div>
                <div
                  id="reinoPixKey"
                  className="font-mono text-amber-300 select-all break-all text-sm"
                >
                  {pixKeyValue}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCopyPix}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  {pixCopied ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {pixCopied ? "Pix copiado!" : "Copiar Pix"}
                </button>
                <button
                  type="button"
                  onClick={openReinoAtendimentoTab}
                  className="py-2.5 px-3.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-100 font-semibold text-xs border border-neutral-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Ir ao atendimento
                </button>
              </div>
            </section>

            <div className="text-center">
              <button
                type="button"
                onClick={() => setActiveNav("catalogo")}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4AF37]/85 hover:text-[#D4AF37] transition-colors cursor-pointer"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Ver modelos prontos no catálogo
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : activeComingSoonLabel ? (
          <div className="max-w-md text-center space-y-5 py-10">
            <div className="text-[11px] font-mono tracking-[0.22em] uppercase text-[#D4AF37]">
              {agenteConfig.marca.titulo} {agenteConfig.marca.subtitulo}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white text-balance">
              {activeComingSoonLabel}
            </h1>
            <p className="text-sm text-[#9CA3AF] leading-relaxed">
              Esta área está em preparação com a mesma direção humana dos nossos projetos. Enquanto
              isso, você já pode iniciar seu pedido pelo atendimento orbital.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => openChat("texto")}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#b89122] px-5 py-3 text-xs font-semibold text-[#0B0D14] hover:brightness-110 whitespace-nowrap transition-all"
              >
                Iniciar atendimento agora
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-xl flex flex-col items-center justify-center py-4">
            {/* 3-Ring Orbital Stage */}
            <button
              type="button"
              onClick={() => openChat(hasConversation ? "texto" : "voz")}
              aria-label="Abrir atendimento orbital Reino Design"
              className="group relative w-[260px] h-[260px] flex items-center justify-center mb-5 focus:outline-none cursor-pointer"
            >
              {/* Ring 1 — Gold outer */}
              <span
                aria-hidden="true"
                className={`absolute w-[250px] h-[250px] rounded-full border border-white/12 border-t-[#D4AF37]/75 ${
                  orbitActive ? "reino-ring-listening-1" : "reino-ring-1"
                }`}
              />
              {/* Ring 2 — Royal Blue middle */}
              <span
                aria-hidden="true"
                className={`absolute w-[195px] h-[195px] rounded-full border border-white/12 border-r-[#2563EB]/85 ${
                  orbitActive ? "reino-ring-listening-2" : "reino-ring-2"
                }`}
              />
              {/* Ring 3 — Gold inner */}
              <span
                aria-hidden="true"
                className={`absolute w-[140px] h-[140px] rounded-full border border-white/12 border-b-[#D4AF37]/55 ${
                  orbitActive ? "reino-ring-listening-3" : "reino-ring-3"
                }`}
              />

              {/* Glass Core */}
              <span className="relative z-10 w-[108px] h-[108px] rounded-full bg-[#0F1422]/85 border border-[#D4AF37]/45 backdrop-blur-md flex flex-col items-center justify-center text-center shadow-[0_0_36px_rgba(37,99,235,0.28)] group-hover:border-[#D4AF37]/80 group-hover:scale-[1.03] transition-all duration-300">
                <strong className="font-display text-[13px] font-bold tracking-[0.14em] text-white">
                  {agenteConfig.marca.titulo}
                </strong>
                <span className="text-[10px] font-medium tracking-[0.2em] text-[#D4AF37] mt-0.5 uppercase">
                  {agenteConfig.marca.subtitulo}
                </span>
              </span>
            </button>

            {/* Receptive Scrolling Marquee */}
            <div className="reino-marquee-mask w-full max-w-[480px] overflow-hidden border-y border-white/12 py-3">
              <div className="reino-marquee-track text-sm text-[#E5E7EB]">
                <span className="whitespace-nowrap pr-14">
                  {agenteConfig.marca.texto_orbita}
                </span>
                <span className="whitespace-nowrap pr-14" aria-hidden="true">
                  {agenteConfig.marca.texto_orbita}
                </span>
              </div>
            </div>

            {/* Subtle Value Line */}
            <p className="mt-3 text-xs text-[#9CA3AF] text-center max-w-md leading-relaxed">
              {agenteConfig.cartucho.produto.o_que_e}
            </p>

            {/* Primary Dual Actions */}
            <div className="mt-6 flex flex-col sm:flex-row gap-3 w-full max-w-[400px]">
              <button
                type="button"
                onClick={() => openChat("texto")}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-[14px] bg-gradient-to-br from-[#D4AF37] to-[#b89122] px-4 py-3.5 text-sm font-semibold text-[#0B0D14] hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <MessageSquare className="h-4 w-4 shrink-0" />
                {hasConversation ? `Retomar conversa (${messages.length})` : "Falar por texto"}
              </button>

              <button
                type="button"
                onClick={() => openChat("voz")}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-[14px] border border-white/14 bg-white/5 px-4 py-3.5 text-sm font-semibold text-[#F5F7FA] hover:border-[#D4AF37]/45 hover:bg-white/10 active:scale-[0.98] backdrop-blur-md transition-all cursor-pointer whitespace-nowrap"
              >
                <Mic className="h-4 w-4 text-[#D4AF37] shrink-0" />
                Dar um oi (voz)
              </button>
            </div>

            {/* Direct Link to 100-Model Poster Catalog */}
            <button
              type="button"
              onClick={() => setActiveNav("catalogo")}
              className="mt-5 inline-flex items-center gap-2 text-xs font-medium text-[#D4AF37]/90 hover:text-[#D4AF37] transition-colors cursor-pointer"
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
              <span>
                Explorar vitrine com {catalogoCount}{" "}
                {catalogoCount === 1 ? "cartaz pronto" : "cartazes prontos"} · Modo só alterar dados
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        )}
      </main>

      {/* Floating Quick-Open Chat Button ("Falar com a Reino") on Catalog / Pix / Coming Soon views */}
      {activeNav !== "orbital" && !drawerOpen && (
        <button
          type="button"
          onClick={() => openChat("texto")}
          className="fixed bottom-12 right-5 z-20 inline-flex items-center gap-2 rounded-xl bg-[#0B0D14] border border-[#D4AF37]/50 px-4 py-2.5 text-xs font-semibold text-white shadow-xl hover:border-[#D4AF37] transition-all cursor-pointer"
        >
          <MessageSquare className="h-3.5 w-3.5 text-[#D4AF37]" />
          {hasConversation ? `Falar com a Reino (${messages.length})` : "Falar com a Reino"}
        </button>
      )}

      {/* Quiet Footer */}
      <footer className="px-6 py-3.5 text-center text-[11px] text-[#9CA3AF] shrink-0 z-10">
        {agenteConfig.marca.rodape}
      </footer>

      {/* Backdrop when drawer is open */}
      {drawerOpen && (
        <button
          type="button"
          aria-label="Minimizar atendimento"
          onClick={closeChat}
          className="fixed inset-0 bg-black/50 backdrop-blur-[2px] z-20 transition-opacity"
        />
      )}

      {/* Slide-Up Chat Drawer (wired to real Gemini Vendedor backend) */}
      <section
        aria-label="Atendimento Reino Design"
        className={`fixed inset-x-0 bottom-0 max-w-[540px] mx-auto bg-[#0B0D14]/96 border-t border-x border-[#D4AF37]/35 rounded-t-[22px] backdrop-blur-xl px-4 sm:px-5 pt-4 pb-4 z-30 flex flex-col h-[72dvh] max-h-[680px] shadow-[0_-16px_48px_rgba(0,0,0,0.65)] transition-transform duration-300 ease-out ${
          drawerOpen ? "translate-y-0" : "translate-y-[105%] pointer-events-none"
        }`}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/12 shrink-0">
          <div className="min-w-0">
            <strong className="block font-display text-sm font-semibold text-[#D4AF37] truncate">
              Atendimento {agenteConfig.marca.titulo} {agenteConfig.marca.subtitulo}
            </strong>
            <span className="block text-[11px] text-[#9CA3AF] truncate">
              {pausedForHuman
                ? `Encaminhado para equipe humana · ${agenteConfig.cartucho.horario_humano.janela}`
                : conversationClosed
                  ? "Atendimento encerrado"
                  : isListening
                    ? "Ouvindo seu pedido em português..."
                    : "Diagnóstico humanizado · texto ou voz"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {ttsSupported && (
              <button
                type="button"
                onClick={toggleVoiceReply}
                title={
                  voiceReplyEnabled
                    ? "Silenciar respostas faladas"
                    : "Ouvir respostas do consultor em áudio"
                }
                aria-label={
                  voiceReplyEnabled
                    ? "Silenciar respostas faladas"
                    : "Ativar respostas faladas"
                }
                className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                  voiceReplyEnabled
                    ? "border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#D4AF37]"
                    : "border-white/12 bg-white/5 text-[#9CA3AF] hover:text-white hover:border-white/25"
                }`}
              >
                {voiceReplyEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
              </button>
            )}
            {hasConversation && (
              <button
                type="button"
                onClick={() => {
                  stopSpeechOutput();
                  onResetChat();
                }}
                title="Reiniciar conversa"
                className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-[#9CA3AF] hover:text-white hover:border-white/25 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Nova
              </button>
            )}
            <button
              type="button"
              onClick={closeChat}
              aria-label="Fechar janela de atendimento"
              className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Drawer Messages */}
        <div className="flex-1 min-h-0 overflow-y-auto py-3.5 flex flex-col gap-2.5">
          {/* Initial Welcome Greeting */}
          <div className="self-start max-w-[85%] rounded-[14px] rounded-bl-sm bg-white/6 border border-white/12 px-3.5 py-2.5 text-sm text-[#F5F7FA] leading-relaxed">
            {WELCOME_GREETING}
          </div>

          {messages.map((msg) => {
            if (msg.sender === "system") {
              return (
                <div key={msg.id} className="self-center max-w-[92%] py-1">
                  <div className="text-[11px] text-[#D4AF37]/90 text-center px-3 py-1.5 border-y border-[#D4AF37]/20">
                    {msg.text}
                  </div>
                </div>
              );
            }

            const isClient = msg.sender === "client";
            const isHuman = msg.sender === "human";

            return (
              <div
                key={msg.id}
                className={`max-w-[85%] rounded-[14px] px-3.5 py-2.5 text-sm leading-relaxed ${
                  isClient
                    ? "self-end rounded-br-sm bg-[#2563EB]/28 border border-[#2563EB]/50 text-white"
                    : isHuman
                      ? "self-start rounded-bl-sm bg-[#D4AF37]/14 border border-[#D4AF37]/40 text-[#F5F7FA]"
                      : "self-start rounded-bl-sm bg-white/6 border border-white/12 text-[#F5F7FA]"
                }`}
              >
                {isHuman && (
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#D4AF37] mb-1">
                    Equipe {agenteConfig.marca.titulo}
                  </div>
                )}
                <p className="whitespace-pre-wrap">{msg.text}</p>
                <div
                  className={`text-[10px] mt-1 font-mono tabular-nums text-right ${
                    isClient ? "text-blue-200/70" : "text-[#9CA3AF]/75"
                  }`}
                >
                  {msg.timestamp}
                </div>
              </div>
            );
          })}

          {isListening && (
            <div className="self-start max-w-[85%] rounded-[14px] rounded-bl-sm bg-[#D4AF37]/12 border border-[#D4AF37]/35 px-3.5 py-2 text-xs text-[#D4AF37]">
              Tô te ouvindo... pode falar o seu pedido.
            </div>
          )}

          {isThinking && (
            <div className="self-start inline-flex items-center gap-2 rounded-[14px] rounded-bl-sm bg-white/6 border border-white/12 px-3.5 py-2.5 text-xs text-[#E5E7EB]">
              <span className="inline-flex items-center gap-1" aria-hidden="true">
                <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] animate-bounce [animation-delay:-0.24s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] animate-bounce [animation-delay:-0.12s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] animate-bounce" />
              </span>
              <span className="text-[#9CA3AF]">Digitando...</span>
            </div>
          )}

          {/* Smart Gold WhatsApp Closing Card on fechamento / transbordo */}
          {isClosingReady && !isThinking && (
            <div className="mt-1 rounded-2xl border border-[#D4AF37]/50 bg-gradient-to-br from-[#D4AF37]/15 via-[#131826]/95 to-[#0B0D14] p-4 space-y-3 shadow-[0_8px_28px_rgba(0,0,0,0.45)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#D4AF37]">
                  Pedido pronto para fechar
                </span>
                <span className="font-mono text-[11px] text-amber-200/85">
                  {precoCartazPix}
                </span>
              </div>

              <div className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-1 text-xs text-[#E5E7EB]">
                {closingNome && (
                  <div>
                    <span className="text-[#9CA3AF]">Nome:</span> {closingNome}
                  </div>
                )}
                {detectedPosterModel && (
                  <div>
                    <span className="text-[#9CA3AF]">Modelo:</span> {detectedPosterModel}
                  </div>
                )}
                {closingNegocio && (
                  <div>
                    <span className="text-[#9CA3AF]">Igreja / Negócio:</span> {closingNegocio}
                  </div>
                )}
                {closingPrazo && (
                  <div>
                    <span className="text-[#9CA3AF]">Prazo:</span> {closingPrazo}
                  </div>
                )}
                {!closingNome && !detectedPosterModel && !closingNegocio && !closingPrazo && (
                  <div className="text-[#9CA3AF]">
                    Resumo pronto para envio direto no WhatsApp da Reino Design.
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <a
                  href={whatsappClosingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#b89122] hover:brightness-110 px-4 py-2.5 text-xs font-bold text-[#0B0D14] transition-all whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  Enviar no WhatsApp
                </a>
                <button
                  type="button"
                  onClick={handleCopyPix}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-black/50 hover:bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {pixCopied ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {pixCopied ? "Pix copiado!" : "Copiar Pix"}
                </button>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Inline Error or Voice Notice */}
        {(errorMessage || voiceNotice) && (
          <div className="mb-2.5 flex items-start gap-2 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-2 text-xs text-[#F5F7FA] shrink-0">
            <AlertCircle className="h-4 w-4 text-[#D4AF37] shrink-0 mt-0.5" />
            <span>{errorMessage || voiceNotice}</span>
          </div>
        )}

        {/* Drawer Input Row */}
        <div className="pt-3 border-t border-white/12 shrink-0">
          {conversationClosed ? (
            <div className="flex items-center justify-between gap-3 text-xs text-[#9CA3AF]">
              <span>Esta conversa foi encerrada. Quer iniciar um novo pedido?</span>
              <button
                type="button"
                onClick={onResetChat}
                className="rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#b89122] px-4 py-2.5 text-xs font-semibold text-[#0B0D14] hover:brightness-110 whitespace-nowrap shrink-0 transition-all"
              >
                Nova conversa
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => startVoiceCapture(false)}
                disabled={isThinking}
                title={
                  !speechSupported
                    ? "Microfone indisponível neste navegador"
                    : isListening
                      ? "Parar gravação"
                      : "Falar pedido por voz"
                }
                aria-label={isListening ? "Parar captura de voz" : "Falar por voz"}
                className={`flex items-center justify-center h-11 w-11 rounded-xl border shrink-0 transition-colors ${
                  isListening
                    ? "bg-[#D4AF37] border-[#D4AF37] text-[#0B0D14]"
                    : speechSupported
                      ? "bg-white/6 border-white/14 text-[#D4AF37] hover:bg-white/12"
                      : "bg-white/4 border-white/8 text-white/25 cursor-not-allowed"
                }`}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>

              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={isThinking}
                placeholder={
                  isListening
                    ? "Ouvindo seu pedido..."
                    : pausedForHuman
                      ? "Deixe mais detalhes para a equipe..."
                      : "Conta aqui o que você precisa..."
                }
                className="flex-1 min-w-0 rounded-xl bg-white/6 border border-white/14 px-3.5 py-2.5 text-sm text-white placeholder:text-[#9CA3AF]/70 focus:border-[#D4AF37]/60 focus:outline-none transition-colors"
              />

              <button
                type="submit"
                disabled={!input.trim() || isThinking}
                className="rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#b89122] px-4 py-2.5 text-sm font-semibold text-[#0B0D14] hover:brightness-110 disabled:opacity-40 shrink-0 transition-all cursor-pointer"
              >
                Enviar
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
