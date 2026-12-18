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
  Send,
  ShieldCheck,
  Clock,
  Sparkles,
  CheckCircle2,
  Volume2,
  VolumeX,
  ExternalLink,
} from "lucide-react";
import type { AgenteConfig, AgentTurnResult, ChatMessage } from "../types";
import { DEFAULT_CATALOGO_MODELOS } from "../data/catalogoCartazes";
import { CatalogoCartazesView, PosterImage } from "./CatalogoCartazesView";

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
  lastTurn?: AgentTurnResult | null;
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

const QUICK_STARTER_PROMPTS = [
  "Quero um cartaz para culto",
  "Como funciona o modo só alterar dados?",
  "Preciso de uma arte para esta semana",
];

function ReinoMonogram({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="1.5"
        y="1.5"
        width="33"
        height="33"
        rx="9"
        stroke="rgba(216, 178, 94, 0.42)"
        strokeWidth="1.2"
        fill="rgba(216, 178, 94, 0.08)"
      />
      <path
        d="M10 23.5L12.2 13.5L18 17.8L23.8 13.5L26 23.5H10Z"
        stroke="#EBD08B"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="11.2" r="1.4" fill="#D8B25E" />
      <path
        d="M11.5 26.2H24.5"
        stroke="#D8B25E"
        strokeOpacity="0.65"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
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
  const [activeNav, setActiveNav] = useState<"orbital" | "catalogo" | "preco-pix" | number>(
    "orbital"
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [pixCopied, setPixCopied] = useState(false);
  const [catalogoCount, setCatalogoCount] = useState<number>(
    DEFAULT_CATALOGO_MODELOS.length
  );

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalTranscriptRef = useRef<string>("");
  const lastSpokenIdRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const speechSupported = Boolean(getSpeechRecognitionCtor());
  const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  // Curated finished event posters arranged in two gently gliding showcase rails
  const leftRailPosters = [1, 4, 6, 8]
    .map((idx) => DEFAULT_CATALOGO_MODELOS[idx])
    .filter(Boolean);
  const rightRailPosters = [3, 5, 7, 9]
    .map((idx) => DEFAULT_CATALOGO_MODELOS[idx])
    .filter(Boolean);

  useEffect(() => {
    if (drawerOpen) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isThinking, isListening, drawerOpen]);

  // Soft Brazilian Portuguese voice reply when enabled (or when user starts by voice)
  useEffect(() => {
    if (!voiceReplyEnabled || !drawerOpen || !ttsSupported || isListening) return;
    const lastAgentMsg = [...messages].reverse().find((m) => m.sender === "agent");
    if (!lastAgentMsg || lastAgentMsg.id === lastSpokenIdRef.current) return;
    lastSpokenIdRef.current = lastAgentMsg.id;

    try {
      const utter = new SpeechSynthesisUtterance(lastAgentMsg.text);
      utter.lang = "pt-BR";
      utter.rate = 1.03;
      utter.pitch = 1.0;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech synthesis restrictions
    }
  }, [messages, voiceReplyEnabled, drawerOpen, ttsSupported, isListening]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore cleanup stop errors
        }
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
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
    if (ttsSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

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
          setVoiceNotice(
            "Não consegui captar o áudio agora. Tente novamente ou digite seu pedido."
          );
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
      setVoiceNotice(
        "Não foi possível iniciar o microfone neste ambiente. Digite seu pedido abaixo."
      );
    }
  };

  const openChat = (mode: "texto" | "voz") => {
    setDrawerOpen(true);
    setVoiceNotice(null);
    if (mode === "voz") {
      setVoiceReplyEnabled(true);
      startVoiceCapture(true);
    } else {
      setTimeout(() => inputRef.current?.focus(), 280);
    }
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
  const precoCartazPix = (
    agenteConfig.marca.preco_cartaz_pix || "R$ 115,00 no Pix"
  ).trim();

  // Build pre-filled WhatsApp closing link when pixKeyValue is a BR phone number (10–11 digits)
  const phoneDigits = pixKeyValue.replace(/\D/g, "");
  const whatsappNumber =
    phoneDigits.length === 10 || phoneDigits.length === 11
      ? `55${phoneDigits}`
      : phoneDigits.length === 12 || phoneDigits.length === 13
        ? phoneDigits
        : "5551996007496";

  const showClosingCard =
    pausedForHuman ||
    lastTurn?.etapa_atual === "fechamento" ||
    lastTurn?.etapa_atual === "transbordo";

  const detectedPosterModel = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (!m?.text) continue;
      const hashMatch = m.text.match(/#\d{2,3}/);
      if (hashMatch) return `Cartaz ${hashMatch[0]}`;
      const reinoMatch = m.text.match(/reino_\d{3}(?:\.\w+)?/i);
      if (reinoMatch) return reinoMatch[0];
    }
    return lastTurn?.dados_coletados?.peca_interesse || null;
  })();

  const buildWhatsAppHandoffUrl = () => {
    const d = lastTurn?.dados_coletados;
    const summaryParts = [
      `Oi, equipe ${agenteConfig.marca.titulo} ${agenteConfig.marca.subtitulo}! Vim pelo atendimento da vitrine.`,
      d?.nome ? `• Nome: ${d.nome}` : null,
      detectedPosterModel ? `• Modelo escolhido: ${detectedPosterModel}` : null,
      d?.segmento ? `• Igreja / Negócio: ${d.segmento}` : null,
      d?.dor_principal ? `• Detalhes: ${d.dor_principal}` : null,
      d?.urgencia ? `• Prazo: ${d.urgencia}` : null,
      `• Condição: ${precoCartazPix} (chave ${pixKeyValue})`,
      "Quero finalizar e enviar os dados/comprovante por aqui.",
    ].filter(Boolean);
    return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(summaryParts.join("\n"))}`;
  };

  const handleCopyPix = async () => {
    await navigator.clipboard?.writeText(pixKeyValue);
    setPixCopied(true);
    setTimeout(() => setPixCopied(false), 1800);
  };

  const closeChat = () => {
    if (isListening) stopVoice();
    if (ttsSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setDrawerOpen(false);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isThinking || conversationClosed) return;
    if (isListening) stopVoice();
    setInput("");
    setVoiceNotice(null);
    onSendMessage(trimmed);
  };

  const activeComingSoonLabel =
    typeof activeNav === "number" ? agenteConfig.marca.abas_em_breve[activeNav] : null;
  const hasConversation = messages.length > 0;
  const orbitActive = isListening || isThinking;

  return (
    <div className="reino-obsidian-bg reino-grain min-h-dvh h-dvh w-screen flex flex-col text-[#F5F3EE] overflow-hidden relative">
      {/* Whisper-soft Living Ambient Studio Lights */}
      <div aria-hidden="true" className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="reino-ambient-a absolute -top-28 right-[8%] h-[420px] w-[420px] rounded-full bg-[#D8B25E]/[0.09] blur-[110px]" />
        <div className="reino-ambient-b absolute -bottom-32 left-[6%] h-[380px] w-[380px] rounded-full bg-[#A9812E]/[0.08] blur-[120px]" />
      </div>

      {/* 3-Zone Atelier Header */}
      <header className="h-16 border-b border-white/[0.08] bg-[#09090B]/80 backdrop-blur-xl px-4 sm:px-8 flex items-center justify-between gap-4 shrink-0 z-10">
        {/* Left: Brand Emblem + Wordmark */}
        <button
          type="button"
          id="nav-brand-home"
          onClick={() => setActiveNav("orbital")}
          className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <ReinoMonogram className="h-8 w-8 shrink-0 transition-transform duration-300 group-hover:scale-105" />
          <span className="flex flex-col leading-none">
            <span className="font-display text-sm font-bold tracking-[0.2em] text-[#FAF8F4]">
              {agenteConfig.marca.titulo}
            </span>
            <span className="text-[10px] font-medium tracking-[0.26em] text-[#D8B25E] uppercase mt-1">
              {agenteConfig.marca.subtitulo}
            </span>
          </span>
        </button>

        {/* Center: Refined Editorial Navigation */}
        <nav
          aria-label="Seções da vitrine"
          className="hidden md:flex items-center gap-1 p-1 rounded-full bg-white/[0.03] border border-white/[0.07]"
        >
          <button
            type="button"
            id="nav-inicio"
            onClick={() => setActiveNav("orbital")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
              activeNav === "orbital"
                ? "bg-white/[0.1] text-[#FAF8F4]"
                : "text-[#9E9AA0] hover:text-[#FAF8F4]"
            }`}
          >
            Início
          </button>
          <button
            type="button"
            id="nav-catalogo"
            onClick={() => setActiveNav("catalogo")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
              activeNav === "catalogo"
                ? "bg-[#D8B25E] text-[#09090B] font-semibold"
                : "text-[#9E9AA0] hover:text-[#FAF8F4]"
            }`}
          >
            Catálogo
            <span
              className={`font-mono text-[10px] tabular-nums px-1.5 py-0.5 rounded-full ${
                activeNav === "catalogo"
                  ? "bg-black/15 text-[#09090B]"
                  : "bg-white/[0.07] text-[#D8B25E]"
              }`}
            >
              {catalogoCount}
            </span>
          </button>
          <button
            type="button"
            id="nav-preco-pix"
            onClick={() => setActiveNav("preco-pix")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
              activeNav === "preco-pix"
                ? "bg-white/[0.1] text-[#EBD08B]"
                : "text-[#9E9AA0] hover:text-[#FAF8F4]"
            }`}
          >
            Preço &amp; Pix
          </button>
          {agenteConfig.marca.abas_em_breve.map((aba, idx) => (
            <button
              key={aba}
              type="button"
              onClick={() => setActiveNav(idx)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                activeNav === idx
                  ? "bg-white/[0.1] text-[#EBD08B]"
                  : "text-[#7A7780] hover:text-[#D1CFD6]"
              }`}
            >
              {aba}
            </button>
          ))}
        </nav>

        {/* Right: Single Subtle Operational Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            id="nav-open-console"
            onClick={onOpenConsole}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-[#E5E3DC] hover:border-[#D8B25E]/45 hover:bg-white/[0.08] whitespace-nowrap shrink-0 transition-all cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#D8B25E]" />
            <span className="hidden sm:inline">Painel operacional</span>
            <span className="sm:hidden">Painel</span>
          </button>
        </div>
      </header>

      {/* Mobile Navigation Rail */}
      <div className="flex md:hidden items-center gap-2 px-4 py-2.5 border-b border-white/[0.07] bg-[#0B0B0E]/90 text-xs font-medium overflow-x-auto shrink-0 z-10">
        <button
          type="button"
          onClick={() => setActiveNav("orbital")}
          className={`whitespace-nowrap shrink-0 rounded-full px-3 py-1 transition-colors ${
            activeNav === "orbital"
              ? "bg-white/10 text-white font-semibold"
              : "text-[#9E9AA0]"
          }`}
        >
          Início
        </button>
        <button
          type="button"
          onClick={() => setActiveNav("catalogo")}
          className={`whitespace-nowrap shrink-0 rounded-full px-3 py-1 transition-colors ${
            activeNav === "catalogo"
              ? "bg-[#D8B25E] text-[#09090B] font-semibold"
              : "text-[#9E9AA0]"
          }`}
        >
          Catálogo ({catalogoCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveNav("preco-pix")}
          className={`whitespace-nowrap shrink-0 rounded-full px-3 py-1 transition-colors ${
            activeNav === "preco-pix"
              ? "bg-white/10 text-[#EBD08B] font-semibold"
              : "text-[#9E9AA0]"
          }`}
        >
          Preço &amp; Pix
        </button>
        {agenteConfig.marca.abas_em_breve.map((aba, idx) => (
          <button
            key={aba}
            type="button"
            onClick={() => setActiveNav(idx)}
            className={`whitespace-nowrap shrink-0 rounded-full px-3 py-1 transition-colors ${
              activeNav === idx
                ? "bg-white/10 text-[#EBD08B] font-semibold"
                : "text-[#7A7780]"
            }`}
          >
            {aba}
          </button>
        ))}
      </div>

      {/* Main Stage */}
      <main
        className={`flex-1 min-h-0 flex flex-col z-10 ${
          activeNav === "catalogo" ? "overflow-hidden" : "overflow-y-auto reino-scroll"
        }`}
      >
        {activeNav === "catalogo" ? (
          <CatalogoCartazesView
            onSendOrderToAgent={handleOrderFromCatalog}
            onCatalogCountChange={setCatalogoCount}
          />
        ) : activeNav === "preco-pix" ? (
          /* Luxury Editorial Pricing & Pix Experience */
          <div className="w-full max-w-4xl mx-auto px-4 sm:px-8 py-10 sm:py-14 my-auto reino-fade-up">
            <div className="mb-8 space-y-2 text-center sm:text-left">
              <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#D8B25E]">
                Transparência &amp; Pagamento
              </p>
              <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-[#FAF8F4]">
                Preço &amp; Pix
              </h1>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Offer Summary Card */}
              <section className="lg:col-span-6 reino-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D8B25E]">
                      Cartaz Pronto
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#9E9AA0]">
                      <Clock className="h-3.5 w-3.5 text-[#D8B25E]" />
                      Seg a Sex · 9h às 18h
                    </span>
                  </div>

                  <div>
                    <div className="font-editorial text-3xl sm:text-4xl font-semibold text-[#FAF8F4] tracking-tight">
                      {precoCartazPix}
                    </div>
                    <p className="text-xs text-[#9E9AA0] mt-1.5">
                      Modo só alterar dados · conferência de comprovante antes da entrega.
                    </p>
                  </div>

                  <ul className="space-y-2.5 pt-2 border-t border-white/[0.07] text-sm text-[#D6D3DC]">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-[#D8B25E] shrink-0 mt-0.5" />
                      <span>Personalização de título, data, horário, local e fotos</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-[#D8B25E] shrink-0 mt-0.5" />
                      <span>Direção visual humana mantendo acabamento de estúdio</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-[#D8B25E] shrink-0 mt-0.5" />
                      <span>Arquivo em alta definição pronto para divulgação</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveNav("catalogo")}
                  className="inline-flex items-center justify-between rounded-xl border border-white/[0.09] bg-white/[0.03] hover:border-[#D8B25E]/40 hover:bg-white/[0.06] px-4 py-3 text-xs font-medium text-[#EBD08B] transition-all cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <LayoutGrid className="h-3.5 w-3.5" />
                    Ver os {catalogoCount} modelos prontos no catálogo
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </section>

              {/* Pix Payment Card */}
              <section
                id="tab-preco-pix"
                className="lg:col-span-6 reino-card-gold rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <ReinoMonogram className="h-7 w-7" />
                      <div>
                        <div className="text-xs font-semibold text-[#FAF8F4]">
                          Chave Pix Oficial
                        </div>
                        <div className="text-[11px] text-[#9E9AA0]">
                          {agenteConfig.marca.titulo} {agenteConfig.marca.subtitulo}
                        </div>
                      </div>
                    </div>
                    <ShieldCheck className="h-4 w-4 text-[#D8B25E]" />
                  </div>

                  <div className="rounded-xl bg-black/45 border border-[#D8B25E]/25 p-4 space-y-1.5">
                    <div className="text-[11px] uppercase tracking-[0.16em] text-[#9E9AA0]">
                      Chave Pix (copia e cola)
                    </div>
                    <div
                      id="reinoPixKey"
                      className="font-mono text-lg sm:text-xl font-semibold text-[#EBD08B] select-all break-all tracking-wider"
                    >
                      {pixKeyValue}
                    </div>
                  </div>

                  <p className="text-xs text-[#A9A6AE] leading-relaxed">
                    Após efetuar o pagamento, abra o atendimento para informar o número do
                    cartaz escolhido e encaminhar o comprovante junto com os dados do evento.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    id="btn-copiar-pix"
                    onClick={handleCopyPix}
                    className="reino-btn-gold flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {pixCopied ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    {pixCopied ? "Chave Pix copiada!" : "Copiar chave Pix"}
                  </button>
                  <button
                    type="button"
                    id="btn-ir-atendimento-pix"
                    onClick={openReinoAtendimentoTab}
                    className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] text-[#FAF8F4] font-semibold text-xs border border-white/[0.12] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-[#D8B25E]" />
                    Ir ao atendimento
                  </button>
                </div>
              </section>
            </div>
          </div>
        ) : activeComingSoonLabel ? (
          /* Coming Soon Editorial View */
          <div className="max-w-lg mx-auto my-auto px-6 py-12 text-center reino-fade-up">
            <div className="reino-card rounded-2xl p-8 sm:p-10 space-y-5">
              <div className="flex justify-center">
                <ReinoMonogram className="h-11 w-11" />
              </div>
              <div className="space-y-2">
                <div className="text-[11px] font-mono tracking-[0.22em] uppercase text-[#D8B25E]">
                  {agenteConfig.marca.titulo} {agenteConfig.marca.subtitulo}
                </div>
                <h1 className="font-editorial text-2xl sm:text-3xl font-medium tracking-tight text-[#FAF8F4]">
                  {activeComingSoonLabel}
                </h1>
              </div>
              <p className="text-sm text-[#A19FA6] leading-relaxed">
                Esta área está em preparação com a mesma direção visual humana dos nossos
                cartazes. Enquanto isso, você já pode escolher um modelo pronto ou iniciar
                seu pedido no atendimento.
              </p>
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => openChat("texto")}
                  className="reino-btn-gold w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  Iniciar atendimento agora
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav("catalogo")}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] px-5 py-3 text-xs font-medium text-[#E5E3DC] whitespace-nowrap transition-colors cursor-pointer"
                >
                  <LayoutGrid className="h-3.5 w-3.5 text-[#D8B25E]" />
                  Ver catálogo ({catalogoCount})
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Home / Vitrine Editorial Studio Showcase with Calm Continuous Motion */
          <div
            key="vitrine-home"
            className="w-full max-w-7xl mx-auto px-4 sm:px-8 py-5 sm:py-6 my-auto"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-11 items-center">
              {/* Left Column: Choreographed Editorial Headline, Breathing Concierge Dock & 3-Step Flow */}
              <div className="lg:col-span-6 space-y-5">
                <div className="space-y-3 reino-stagger-1">
                  <p className="text-[11px] font-mono uppercase tracking-[0.24em] text-[#D8B25E]">
                    {agenteConfig.marca.titulo} {agenteConfig.marca.subtitulo} · Atendimento
                    Automatizado
                  </p>

                  <h1 className="font-editorial text-3xl sm:text-4xl xl:text-[46px] font-medium tracking-[-0.025em] text-[#FAF8F4] leading-[1.07]">
                    Cartazes de{" "}
                    <span className="italic text-[#EBD08B]">alto impacto</span>, prontos
                    para o seu evento.
                  </h1>

                  <p className="text-sm sm:text-[15px] text-[#A8A5AE] leading-relaxed max-w-xl">
                    {agenteConfig.cartucho.produto.o_que_e} Escolha um dos{" "}
                    <strong className="font-semibold text-[#F5F3EE]">
                      {catalogoCount} modelos prontos
                    </strong>{" "}
                    ou fale direto com nosso consultor por texto ou voz.
                  </p>
                </div>

                {/* Tactile Breathing Orbital Concierge Dock */}
                <div className="reino-card-gold reino-stagger-2 rounded-2xl p-4 sm:p-5 space-y-4">
                  <div className="flex items-center gap-3.5">
                    <button
                      type="button"
                      id="btn-orbital-core"
                      onClick={() => openChat(hasConversation ? "texto" : "voz")}
                      aria-label="Abrir atendimento por voz ou texto"
                      className="group relative h-14 w-14 shrink-0 flex items-center justify-center cursor-pointer focus:outline-none"
                    >
                      <span
                        aria-hidden="true"
                        className="reino-breathe absolute -inset-1 rounded-full bg-[#D8B25E]/15 blur-md"
                      />
                      <span
                        aria-hidden="true"
                        className={`absolute inset-0 rounded-full border border-white/12 border-t-[#EBD08B] ${
                          orbitActive ? "reino-ring-listening-1" : "reino-ring-1"
                        }`}
                      />
                      <span
                        aria-hidden="true"
                        className={`absolute inset-1.5 rounded-full border border-white/10 border-b-[#D8B25E]/70 ${
                          orbitActive ? "reino-ring-listening-2" : "reino-ring-2"
                        }`}
                      />
                      <span className="relative z-10 h-10 w-10 rounded-full bg-[#15130E] border border-[#D8B25E]/50 flex items-center justify-center text-[#EBD08B] group-hover:scale-105 transition-transform duration-300">
                        <Mic className="h-4 w-4" />
                      </span>
                    </button>

                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-semibold text-[#FAF8F4]">
                        Consultor {agenteConfig.marca.titulo} disponível agora
                      </div>
                      <p className="text-xs text-[#A8A5AE] leading-relaxed line-clamp-2">
                        {agenteConfig.marca.texto_orbita}
                      </p>
                    </div>
                  </div>

                  {/* Primary Dual Actions */}
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      id="btn-falar-texto"
                      onClick={() => openChat("texto")}
                      className="reino-btn-gold flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <MessageSquare className="h-4 w-4 shrink-0" />
                      {hasConversation
                        ? `Retomar conversa (${messages.length})`
                        : "Falar por texto"}
                    </button>

                    <button
                      type="button"
                      id="btn-falar-voz"
                      onClick={() => openChat("voz")}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.05] px-4 py-2.5 text-sm font-semibold text-[#FAF8F4] hover:border-[#D8B25E]/45 hover:bg-white/[0.09] hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-300 cursor-pointer whitespace-nowrap"
                    >
                      <Mic className="h-4 w-4 text-[#D8B25E] shrink-0" />
                      Dar um oi (voz)
                    </button>
                  </div>
                </div>

                {/* Minimal 3-Step Editorial Process Strip */}
                <div className="reino-stagger-3 grid grid-cols-3 gap-4 pt-3 border-t border-white/[0.08]">
                  <div className="space-y-0.5">
                    <span className="font-mono text-[11px] text-[#D8B25E]">01</span>
                    <div className="text-xs font-semibold text-[#FAF8F4]">
                      Escolha a arte
                    </div>
                    <p className="text-[11px] text-[#8D8A93] leading-snug">
                      {catalogoCount} modelos prontos no catálogo
                    </p>
                  </div>
                  <div className="space-y-0.5">
                    <span className="font-mono text-[11px] text-[#D8B25E]">02</span>
                    <div className="text-xs font-semibold text-[#FAF8F4]">
                      Envie os dados
                    </div>
                    <p className="text-[11px] text-[#8D8A93] leading-snug">
                      Texto, data, local e fotos pelo chat
                    </p>
                  </div>
                  <div className="space-y-0.5">
                    <span className="font-mono text-[11px] text-[#D8B25E]">03</span>
                    <div className="text-xs font-semibold text-[#FAF8F4]">
                      Receba pronto
                    </div>
                    <p className="text-[11px] text-[#8D8A93] leading-snug">
                      Finalizado com direção humana
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Column: Whisper-Smooth Dual-Column Gliding Poster Showcase */}
              <div className="lg:col-span-6 space-y-3 reino-stagger-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#9E9AA0]">
                    Vitrine em movimento · passe o mouse para pausar
                  </span>
                  <button
                    type="button"
                    id="btn-explorar-catalogo-home"
                    onClick={() => setActiveNav("catalogo")}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EBD08B] hover:text-white transition-colors cursor-pointer"
                  >
                    Ver todos ({catalogoCount})
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Masked Dual-Rail Continuous Vertical Glide */}
                <div className="reino-rail-group reino-gallery-mask relative h-[390px] sm:h-[430px] overflow-hidden grid grid-cols-2 gap-3.5 sm:gap-4">
                  {/* Left Rail — Gliding Up */}
                  <div className="reino-rail-up gap-3.5 sm:gap-4">
                    {[...leftRailPosters, ...leftRailPosters].map((poster, idx) => {
                      const numLabel = `#${String(poster.numericId).padStart(3, "0")}`;
                      return (
                        <button
                          key={`left-${poster.id}-${idx}`}
                          type="button"
                          onClick={() =>
                            handleOrderFromCatalog(
                              `Oi, Reino! Escolhi o cartaz ${numLabel} da vitrine (modo só alterar dados) e quero passar os dados do meu pedido.`
                            )
                          }
                          className="group reino-card relative rounded-2xl overflow-hidden text-left shrink-0 transition-all duration-500 hover:border-[#D8B25E]/55 cursor-pointer"
                        >
                          <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#111115]">
                            <PosterImage
                              modelo={poster}
                              eager={idx < 4}
                              className="group-hover:scale-[1.045] transition-transform duration-700 ease-out"
                            />
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/25 pointer-events-none"
                            />
                            <span className="absolute top-2.5 left-2.5 rounded-lg bg-[#09090B]/80 border border-white/15 backdrop-blur-md px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#FAF8F4]">
                              {numLabel}
                            </span>
                            <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-white">
                                Modelo {numLabel}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#EBD08B]">
                                Pedir
                                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Right Rail — Gliding Down */}
                  <div className="reino-rail-down gap-3.5 sm:gap-4">
                    {[...rightRailPosters, ...rightRailPosters].map((poster, idx) => {
                      const numLabel = `#${String(poster.numericId).padStart(3, "0")}`;
                      return (
                        <button
                          key={`right-${poster.id}-${idx}`}
                          type="button"
                          onClick={() =>
                            handleOrderFromCatalog(
                              `Oi, Reino! Escolhi o cartaz ${numLabel} da vitrine (modo só alterar dados) e quero passar os dados do meu pedido.`
                            )
                          }
                          className="group reino-card relative rounded-2xl overflow-hidden text-left shrink-0 transition-all duration-500 hover:border-[#D8B25E]/55 cursor-pointer"
                        >
                          <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#111115]">
                            <PosterImage
                              modelo={poster}
                              eager={idx < 4}
                              className="group-hover:scale-[1.045] transition-transform duration-700 ease-out"
                            />
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/25 pointer-events-none"
                            />
                            <span className="absolute top-2.5 left-2.5 rounded-lg bg-[#09090B]/80 border border-white/15 backdrop-blur-md px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#FAF8F4]">
                              {numLabel}
                            </span>
                            <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-white">
                                Modelo {numLabel}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#EBD08B]">
                                Pedir
                                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bottom Gallery CTA Bar */}
                <button
                  type="button"
                  onClick={() => setActiveNav("catalogo")}
                  className="w-full reino-card hover:border-[#D8B25E]/45 rounded-xl px-4 py-3 flex items-center justify-between gap-3 transition-all duration-300 hover:-translate-y-0.5 cursor-pointer group"
                >
                  <span className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#FAF8F4]">
                    <LayoutGrid className="h-4 w-4 text-[#D8B25E] shrink-0" />
                    Explorar vitrine completa com {catalogoCount} cartazes prontos
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#D8B25E] shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Floating Quick-Open Chat Button on Catalog / Pix / Coming Soon views */}
      {activeNav !== "orbital" && !drawerOpen && (
        <button
          type="button"
          id="btn-floating-chat"
          onClick={() => openChat("texto")}
          className="reino-btn-gold fixed bottom-12 right-5 z-20 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold cursor-pointer"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          {hasConversation ? `Falar com a Reino (${messages.length})` : "Falar com a Reino"}
        </button>
      )}

      {/* Quiet Editorial Footer */}
      <footer className="px-6 py-3 border-t border-white/[0.06] bg-[#09090B]/70 text-center text-[11px] text-[#7F7C85] shrink-0 z-10">
        {agenteConfig.marca.rodape}
      </footer>

      {/* Backdrop when drawer is open */}
      {drawerOpen && (
        <button
          type="button"
          aria-label="Minimizar atendimento"
          onClick={closeChat}
          className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-20 transition-opacity"
        />
      )}

      {/* Boutique Concierge Chat Drawer (Side panel on desktop, slide-up sheet on mobile) */}
      <section
        aria-label="Atendimento Reino Design"
        className={`fixed inset-x-0 bottom-0 sm:inset-x-auto sm:right-5 sm:bottom-5 w-full sm:w-[430px] bg-[#0E0E12]/97 border-t sm:border border-[#D8B25E]/30 rounded-t-[24px] sm:rounded-2xl backdrop-blur-2xl px-4 sm:px-5 pt-4 pb-4 z-30 flex flex-col h-[78dvh] sm:h-[min(80dvh,660px)] shadow-[0_24px_70px_rgba(0,0,0,0.8)] transition-all duration-300 ease-out ${
          drawerOpen
            ? "translate-y-0 opacity-100"
            : "translate-y-[108%] opacity-0 pointer-events-none"
        }`}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-white/[0.08] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <ReinoMonogram className="h-8 w-8 shrink-0" />
            <div className="min-w-0">
              <strong className="block font-display text-sm font-semibold text-[#FAF8F4] truncate">
                Atendimento {agenteConfig.marca.titulo} {agenteConfig.marca.subtitulo}
              </strong>
              <span className="flex items-center gap-1.5 text-[11px] text-[#9E9AA0] truncate">
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                    pausedForHuman
                      ? "bg-[#D8B25E]"
                      : conversationClosed
                        ? "bg-neutral-500"
                        : "bg-emerald-400"
                  }`}
                />
                {pausedForHuman
                  ? `Equipe humana · ${agenteConfig.cartucho.horario_humano.janela}`
                  : conversationClosed
                    ? "Atendimento encerrado"
                    : isListening
                      ? "Ouvindo seu pedido em português..."
                      : "Diagnóstico humanizado · texto ou voz"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {ttsSupported && (
              <button
                type="button"
                onClick={() => {
                  const next = !voiceReplyEnabled;
                  setVoiceReplyEnabled(next);
                  if (!next) {
                    try {
                      window.speechSynthesis.cancel();
                    } catch {
                      // ignore
                    }
                  }
                }}
                title={voiceReplyEnabled ? "Desativar resposta falada" : "Ouvir respostas do consultor"}
                aria-label={voiceReplyEnabled ? "Desativar voz do consultor" : "Ativar voz do consultor"}
                className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                  voiceReplyEnabled
                    ? "bg-[#D8B25E]/18 border-[#D8B25E]/45 text-[#EBD08B]"
                    : "bg-white/[0.04] border-white/[0.08] text-[#9E9AA0] hover:text-white"
                }`}
              >
                {voiceReplyEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              </button>
            )}
            {hasConversation && (
              <button
                type="button"
                onClick={onResetChat}
                title="Reiniciar conversa"
                className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-[#A19FA6] hover:text-white hover:border-white/25 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Nova
              </button>
            )}
            <button
              type="button"
              onClick={closeChat}
              aria-label="Fechar janela de atendimento"
              className="p-1.5 rounded-lg text-[#9E9AA0] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Drawer Messages */}
        <div className="flex-1 min-h-0 overflow-y-auto reino-scroll py-4 flex flex-col gap-2.5 pr-0.5">
          {/* Initial Welcome Greeting */}
          <div className="self-start max-w-[88%] rounded-2xl rounded-bl-sm bg-white/[0.05] border border-white/[0.09] px-3.5 py-2.5 text-sm text-[#F5F3EE] leading-relaxed">
            {WELCOME_GREETING}
          </div>

          {/* Quick Starter Chips when chat is fresh */}
          {!hasConversation && !isThinking && !conversationClosed && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSendMessage(prompt)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D8B25E]/30 bg-[#D8B25E]/[0.07] hover:bg-[#D8B25E]/[0.16] px-3 py-1.5 text-[11px] font-medium text-[#EBD08B] transition-colors cursor-pointer text-left"
                >
                  <Sparkles className="h-3 w-3 shrink-0" />
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {messages.map((msg) => {
            if (msg.sender === "system") {
              return (
                <div key={msg.id} className="self-center max-w-[92%] py-1">
                  <div className="text-[11px] text-[#EBD08B]/90 text-center px-3 py-1.5 border-y border-[#D8B25E]/20">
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
                className={`reino-msg-in max-w-[86%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  isClient
                    ? "self-end rounded-br-sm bg-[#D8B25E]/[0.16] border border-[#D8B25E]/35 text-[#FAF8F4]"
                    : isHuman
                      ? "self-start rounded-bl-sm bg-[#D8B25E]/[0.11] border border-[#D8B25E]/40 text-[#FAF8F4]"
                      : "self-start rounded-bl-sm bg-white/[0.05] border border-white/[0.09] text-[#F5F3EE]"
                }`}
              >
                {isHuman && (
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#EBD08B] mb-1">
                    Equipe {agenteConfig.marca.titulo}
                  </div>
                )}
                <p className="whitespace-pre-wrap">{msg.text}</p>
                <div
                  className={`text-[10px] mt-1 font-mono tabular-nums text-right ${
                    isClient ? "text-[#EBD08B]/70" : "text-[#8D8A93]"
                  }`}
                >
                  {msg.timestamp}
                </div>
              </div>
            );
          })}

          {isListening && (
            <div className="self-start max-w-[85%] rounded-2xl rounded-bl-sm bg-[#D8B25E]/14 border border-[#D8B25E]/35 px-3.5 py-2 text-xs text-[#EBD08B] flex items-center gap-2">
              <Mic className="h-3.5 w-3.5 shrink-0" />
              Tô te ouvindo... pode falar o seu pedido.
            </div>
          )}

          {isThinking && (
            <div className="reino-msg-in self-start rounded-2xl rounded-bl-sm bg-white/[0.05] border border-white/[0.09] px-3.5 py-2.5 flex items-center gap-2">
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#D8B25E] reino-typing-dot" />
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[#D8B25E] reino-typing-dot"
                  style={{ animationDelay: "180ms" }}
                />
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[#D8B25E] reino-typing-dot"
                  style={{ animationDelay: "360ms" }}
                />
              </span>
              <span className="text-[11px] text-[#9E9AA0]">Digitando...</span>
            </div>
          )}

          {/* Smart Closing / Handoff Card (WhatsApp + Pix 1-click) */}
          {showClosingCard && !isThinking && (
            <div className="reino-msg-in reino-card-gold rounded-2xl p-3.5 space-y-2.5 mt-1">
              <div className="text-xs font-semibold text-[#EBD08B]">
                Pronto para finalizar com a equipe {agenteConfig.marca.titulo}
              </div>
              <p className="text-[11px] text-[#A9A6AE] leading-relaxed">
                Envie seu resumo e o comprovante do Pix ({precoCartazPix}) direto no nosso
                WhatsApp para agilizar a entrega.
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={buildWhatsAppHandoffUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="reino-btn-gold flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap"
                >
                  Enviar no WhatsApp
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={handleCopyPix}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.1] px-3 py-2 text-xs font-semibold text-[#FAF8F4] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {pixCopied ? <Check className="h-3.5 w-3.5 text-[#EBD08B]" /> : <Copy className="h-3.5 w-3.5 text-[#D8B25E]" />}
                  {pixCopied ? "Copiado!" : "Copiar Pix"}
                </button>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Inline Error or Voice Notice */}
        {(errorMessage || voiceNotice) && (
          <div className="mb-2.5 flex items-start gap-2 rounded-xl border border-[#D8B25E]/35 bg-[#D8B25E]/10 px-3 py-2 text-xs text-[#FAF8F4] shrink-0">
            <AlertCircle className="h-4 w-4 text-[#D8B25E] shrink-0 mt-0.5" />
            <span>{errorMessage || voiceNotice}</span>
          </div>
        )}

        {/* Drawer Input Row */}
        <div className="pt-3 border-t border-white/[0.08] shrink-0">
          {conversationClosed ? (
            <div className="flex items-center justify-between gap-3 text-xs text-[#9E9AA0]">
              <span>Esta conversa foi encerrada. Quer iniciar um novo pedido?</span>
              <button
                type="button"
                onClick={onResetChat}
                className="reino-btn-gold rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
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
                className={`flex items-center justify-center h-11 w-11 rounded-xl border shrink-0 transition-colors cursor-pointer ${
                  isListening
                    ? "bg-[#D8B25E] border-[#D8B25E] text-[#09090B]"
                    : speechSupported
                      ? "bg-white/[0.05] border-white/[0.1] text-[#D8B25E] hover:bg-white/[0.1]"
                      : "bg-white/[0.03] border-white/[0.06] text-white/25 cursor-not-allowed"
                }`}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>

              <input
                ref={inputRef}
                id="drawer-chat-input"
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
                className="flex-1 min-w-0 rounded-xl bg-white/[0.05] border border-white/[0.1] px-3.5 py-2.5 text-sm text-white placeholder:text-[#7F7C85] focus:border-[#D8B25E]/60 focus:bg-white/[0.07] focus:outline-none transition-colors"
              />

              <button
                type="submit"
                id="drawer-chat-send"
                disabled={!input.trim() || isThinking}
                aria-label="Enviar mensagem"
                className="reino-btn-gold flex items-center justify-center h-11 w-11 rounded-xl disabled:opacity-35 shrink-0 cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
