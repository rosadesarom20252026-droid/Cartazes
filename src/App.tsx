import { useEffect, useRef, useState } from "react";
import {
  MessageSquare,
  FileJson2,
  ScrollText,
  History,
  Plus,
  RotateCcw,
  Menu,
  X,
  Trash2,
  PanelRight,
  ClipboardCheck,
  Download,
  Globe,
} from "lucide-react";
import type {
  AgenteConfig,
  AgentTurnResult,
  CartuchoData,
  CartuchoRecord,
  ChatMessage,
  CommercialAuditReport,
  SavedSession,
  WorkspaceTab,
} from "./types";
import {
  CLIENT_PERSONAS,
  DEFAULT_AGENTE_CONFIG,
  DEFAULT_AUDITOR_PROMPT,
  DEFAULT_CARTUCHOS,
  DEFAULT_VENDEDOR_PROMPT,
  SYSTEM_ACTION_META,
} from "./data/presets";
import { WhatsAppChatPane } from "./components/WhatsAppChatPane";
import { FunnelInspectorPane } from "./components/FunnelInspectorPane";
import { CartridgeEditor } from "./components/CartridgeEditor";
import { PromptRulesView } from "./components/PromptRulesView";
import { HistoryView } from "./components/HistoryView";
import { AuditorView } from "./components/AuditorView";
import { VitrineReinoView } from "./components/VitrineReinoView";

const STORAGE_KEYS = {
  cartuchos: "vendedor_wa_cartuchos_v4",
  agenteConfig: "vendedor_wa_agente_config_v4",
  prompt: "vendedor_wa_prompt_v4",
  auditorPrompt: "vendedor_wa_auditor_prompt_v4",
  sessions: "vendedor_wa_sessions_v4",
  activeCartuchoId: "vendedor_wa_active_cartucho_v4",
};

function formatNowTime(dentroHorario: boolean): string {
  if (!dentroHorario) return "21:15";
  const now = new Date();
  return now.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function createId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function loadCartuchos(): CartuchoRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.cartuchos);
    if (!raw) return DEFAULT_CARTUCHOS;
    const parsed = JSON.parse(raw) as CartuchoRecord[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CARTUCHOS;
  } catch {
    return DEFAULT_CARTUCHOS;
  }
}

function loadSessions(): SavedSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.sessions);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedSession[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadAgenteConfig(): AgenteConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.agenteConfig);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AgenteConfig>;
      if (parsed && parsed.marca && parsed.api && parsed.cartucho) {
        const storedPix = (parsed.marca.pix_chave || "").trim();
        return {
          ...parsed,
          marca: {
            ...DEFAULT_AGENTE_CONFIG.marca,
            ...parsed.marca,
            pix_chave:
              !storedPix || storedPix === "SUA-CHAVE-PIX-AQUI"
                ? DEFAULT_AGENTE_CONFIG.marca.pix_chave
                : storedPix,
          },
        } as AgenteConfig;
      }
    }
    const winCfg = (window as unknown as { AGENTE_CONFIG?: Partial<AgenteConfig> })
      .AGENTE_CONFIG;
    if (winCfg && winCfg.marca && winCfg.api && winCfg.cartucho) {
      return {
        marca: { ...DEFAULT_AGENTE_CONFIG.marca, ...winCfg.marca },
        api: { ...DEFAULT_AGENTE_CONFIG.api, ...winCfg.api },
        cartucho: { ...DEFAULT_AGENTE_CONFIG.cartucho, ...winCfg.cartucho },
      };
    }
    return DEFAULT_AGENTE_CONFIG;
  } catch {
    return DEFAULT_AGENTE_CONFIG;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("vitrine");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  const [agenteConfig, setAgenteConfig] = useState<AgenteConfig>(loadAgenteConfig);
  const [cartuchos, setCartuchos] = useState<CartuchoRecord[]>(loadCartuchos);
  const [activeCartuchoId, setActiveCartuchoId] = useState<string>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.activeCartuchoId);
    const initial = loadCartuchos();
    if (saved && initial.some((c) => c.id === saved)) return saved;
    return initial[0].id;
  });

  const [promptTemplate, setPromptTemplate] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEYS.prompt) || DEFAULT_VENDEDOR_PROMPT;
  });

  const [auditorPrompt, setAuditorPrompt] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEYS.auditorPrompt) || DEFAULT_AUDITOR_PROMPT;
  });

  const [sessions, setSessions] = useState<SavedSession[]>(loadSessions);

  // Active Simulator Chat State
  const [sessionId, setSessionId] = useState<string>(() => createId("sess"));
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [lastTurn, setLastTurn] = useState<AgentTurnResult | null>(null);
  const [currentAudit, setCurrentAudit] = useState<CommercialAuditReport | null>(null);
  const [turnCount, setTurnCount] = useState(0);
  const [pausedForHuman, setPausedForHuman] = useState(false);
  const [conversationClosed, setConversationClosed] = useState(false);
  const [dentroHorarioHumano, setDentroHorarioHumano] = useState(true);
  const [isThinking, setIsThinking] = useState(false);
  const [isSimulatingClient, setIsSimulatingClient] = useState(false);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const typingSeqRef = useRef(0);

  const activeCartucho =
    cartuchos.find((c) => c.id === activeCartuchoId) || cartuchos[0];

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.agenteConfig, JSON.stringify(agenteConfig));
    (window as unknown as { AGENTE_CONFIG?: AgenteConfig }).AGENTE_CONFIG = agenteConfig;
  }, [agenteConfig]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.cartuchos, JSON.stringify(cartuchos));
  }, [cartuchos]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.activeCartuchoId, activeCartucho.id);
  }, [activeCartucho.id]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.prompt, promptTemplate);
  }, [promptTemplate]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.auditorPrompt, auditorPrompt);
  }, [auditorPrompt]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(sessions));
  }, [sessions]);

  const persistCurrentSession = (
    nextMessages: ChatMessage[],
    nextLastTurn: AgentTurnResult | null,
    nextTurnCount: number,
    nextPaused: boolean,
    nextClosed: boolean
  ) => {
    if (nextMessages.length === 0) return;
    const nowIso = new Date().toISOString();
    setSessions((prev) => {
      const existing = prev.find((s) => s.id === sessionId);
      const record: SavedSession = {
        id: sessionId,
        cartuchoId: activeCartucho.id,
        cartuchoNome: activeCartucho.label,
        startedAt: existing?.startedAt || nowIso,
        updatedAt: nowIso,
        messages: nextMessages,
        lastTurn: nextLastTurn,
        pausedForHuman: nextPaused,
        conversationClosed: nextClosed,
        turnCount: nextTurnCount,
        audit: existing?.audit ?? currentAudit,
      };
      return [record, ...prev.filter((s) => s.id !== sessionId)].slice(0, 40);
    });
  };

  const resetChat = (targetCartuchoId?: string) => {
    typingSeqRef.current += 1;
    if (targetCartuchoId) {
      setActiveCartuchoId(targetCartuchoId);
    }
    setSessionId(createId("sess"));
    setMessages([]);
    setLastTurn(null);
    setCurrentAudit(null);
    setTurnCount(0);
    setPausedForHuman(false);
    setConversationClosed(false);
    setIsThinking(false);
    setErrorMessage(null);
  };

  const handleSelectCartucho = (id: string) => {
    if (id === activeCartucho.id) {
      setMobileMenuOpen(false);
      return;
    }
    resetChat(id);
    setMobileMenuOpen(false);
  };

  const handleSaveCartucho = (updated: CartuchoData, updatedLabel?: string) => {
    const nowIso = new Date().toISOString();
    setCartuchos((prev) =>
      prev.map((c) =>
        c.id === activeCartucho.id
          ? {
              ...c,
              label: updatedLabel || c.label,
              data: updated,
              updatedAt: nowIso,
            }
          : c
      )
    );
    if (activeCartucho.id === "reino-design-vitrine") {
      setAgenteConfig((prev) => ({ ...prev, cartucho: updated }));
    }
  };

  const handleSaveAgenteConfig = (next: AgenteConfig) => {
    setAgenteConfig(next);
    const nowIso = new Date().toISOString();
    setCartuchos((prev) =>
      prev.map((c) =>
        c.id === "reino-design-vitrine"
          ? { ...c, data: next.cartucho, updatedAt: nowIso }
          : c
      )
    );
  };

  const handleResetDefaultCartucho = () => {
    const original = DEFAULT_CARTUCHOS.find((c) => c.id === activeCartucho.id);
    if (!original) return;
    handleSaveCartucho(original.data, original.label);
    if (activeCartucho.id === "reino-design-vitrine") {
      setAgenteConfig(DEFAULT_AGENTE_CONFIG);
    }
  };

  const handleCreateCartucho = (baseData?: CartuchoData, baseLabel?: string) => {
    const newId = createId("cart");
    const template: CartuchoData = baseData || {
      produto: {
        nome: "[[NOME DO PRODUTO]]",
        o_que_e: "Descreva em 1 frase clara o que o produto ou serviço faz.",
        resultado: "Descreva o ganho concreto percebido pelo cliente.",
        para_quem: "Perfil de cliente ideal.",
        nao_e_para: "Quem deve ser desqualificado com educação.",
        tempo_implantacao: "3 a 7 dias úteis",
        preco: "[[VALOR]]",
        formato: "Descreva o formato de pagamento.",
        politica_preco: "abrir_apos_diagnostico",
      },
      proximo_passo: {
        tipo: "transbordo_fechamento",
        instrucao:
          "Quando houver interesse real, coletar os dados mínimos e acionar notificar_humano.",
        link: null,
      },
      horario_humano: {
        janela: "seg a sex, 9h às 18h",
        fora_do_horario:
          "Avisar que já deixou o resumo anotado e o responsável retorna no próximo horário útil.",
      },
      dores_comuns: [],
      objecoes: [],
      provas: {
        fatos_reais: [],
        prova_alternativa: "",
      },
      limites: {
        nao_promete: [
          "resultado garantido",
          "prazo fechado sem confirmar agenda",
          "desconto sem autorização",
        ],
        escalar_para_humano: [
          "pedido de desconto",
          "dúvida técnica fora da base",
          "lead pronto para fechar",
        ],
      },
      follow_up_config: {
        janela_disparo: "seg a sex 09:00-18:00, sab 09:00-12:00",
        max_baloes_por_toque: 1,
        toques: [
          {
            numero: 1,
            atraso: "20h (dentro janela 24h)",
            tipo: "texto_livre",
            objetivo: "retomar_diagnostico",
          },
          {
            numero: 2,
            atraso: "5 dias",
            tipo: "template_aprovado",
            objetivo: "encerramento_elegante",
          },
        ],
        recontato_dias: 90,
        parar_se: ["lead_respondeu", "fechou", "humano_assumiu", "opt_out"],
      },
    };

    const record: CartuchoRecord = {
      id: newId,
      label: baseLabel || "Novo cartucho",
      isDefault: false,
      updatedAt: new Date().toISOString(),
      data: template,
    };

    setCartuchos((prev) => [...prev, record]);
    setActiveCartuchoId(newId);
    setActiveTab("cartucho");
    setMobileMenuOpen(false);
  };

  const handleDeleteCustomCartucho = (id: string) => {
    const target = cartuchos.find((c) => c.id === id);
    if (!target || target.isDefault) return;
    const remaining = cartuchos.filter((c) => c.id !== id);
    setCartuchos(remaining);
    if (activeCartuchoId === id && remaining.length > 0) {
      resetChat(remaining[0].id);
    }
  };

  const handleSendClientMessage = async (text: string) => {
    setErrorMessage(null);
    const ts = formatNowTime(dentroHorarioHumano);
    const clientMsg: ChatMessage = {
      id: createId("msg"),
      sender: "client",
      text,
      timestamp: ts,
    };

    const updatedHistory = [...messages, clientMsg];
    setMessages(updatedHistory);

    // If paused for human, log the client message without firing the AI agent
    if (pausedForHuman) {
      persistCurrentSession(updatedHistory, lastTurn, turnCount, true, conversationClosed);
      return;
    }

    setIsThinking(true);
    try {
      const apiHistory = messages
        .filter((m) => m.sender !== "system")
        .map((m) => ({
          sender: m.sender as "client" | "agent" | "human",
          text: m.text,
          timestamp: m.timestamp,
        }));

      const chatEndpoint = agenteConfig.api.endpoint.trim() || "/api/vendedor/chat";

      const res = await fetch(chatEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          history: apiHistory,
          clientMessage: text,
          cartuchoJson: activeCartucho.data,
          promptTemplate,
          horarioSimulado: {
            dentroHorarioHumano,
            horaTexto: dentroHorarioHumano ? "Quarta-feira, 14:30" : "Quarta-feira, 21:15",
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao obter resposta do Vendedor.");
      }

      const turnResult = data as AgentTurnResult;
      const seqId = ++typingSeqRef.current;
      const nextTurnCount = turnCount + 1;

      // Deliver multi-bubble sequence with natural proportional WhatsApp typing rhythm
      const calcTypingDelayMs = (bubble: string) =>
        Math.min(2300, Math.max(700, Math.round(420 + bubble.length * 24)));

      let runningMessages = [...updatedHistory];
      for (let i = 0; i < turnResult.baloes.length; i++) {
        if (typingSeqRef.current !== seqId) return;
        const bubbleText = turnResult.baloes[i];
        if (i > 0) {
          await new Promise((r) => setTimeout(r, calcTypingDelayMs(bubbleText)));
          if (typingSeqRef.current !== seqId) return;
        }
        const agentMsg: ChatMessage = {
          id: createId("msg"),
          sender: "agent",
          text: bubbleText,
          timestamp: formatNowTime(dentroHorarioHumano),
          turnMeta: {
            etapa_atual: turnResult.etapa_atual,
            acao_sistema: turnResult.acao_sistema,
            bubbleIndex: i + 1,
            bubbleTotal: turnResult.baloes.length,
            charCount: bubbleText.length,
          },
        };
        runningMessages = [...runningMessages, agentMsg];
        setMessages(runningMessages);
      }

      if (typingSeqRef.current !== seqId) return;
      setLastTurn(turnResult);
      setTurnCount(nextTurnCount);

      let nextPaused = false;
      let nextClosed = false;

      if (turnResult.acao_sistema !== "responder") {
        const actionLabel = SYSTEM_ACTION_META[turnResult.acao_sistema].label;
        const followUpCount = activeCartucho.data.follow_up_config?.toques.length ?? 0;
        let sysNoticeText =
          turnResult.acao_sistema === "notificar_humano"
            ? `${actionLabel}: agente pausado e responsável notificado (${activeCartucho.data.horario_humano.janela}).`
            : turnResult.acao_sistema === "registrar_follow_up"
              ? followUpCount > 0
                ? `${actionLabel}: cadência de ${followUpCount} toques armada.`
                : `${actionLabel}: follow-up registrado na fila.`
              : `${actionLabel}: atendimento finalizado pelo agente.`;

        if (
          turnResult.acao_sistema === "notificar_humano" &&
          agenteConfig.api.webhook_humano.trim()
        ) {
          try {
            const whRes = await fetch("/api/vendedor/webhook", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                webhookUrl: agenteConfig.api.webhook_humano.trim(),
                payload: {
                  evento: "notificar_humano",
                  marca: `${agenteConfig.marca.titulo} ${agenteConfig.marca.subtitulo}`.trim(),
                  cartucho: activeCartucho.label,
                  etapa_atual: turnResult.etapa_atual,
                  motivo_acao: turnResult.motivo_acao,
                  dados_coletados: turnResult.dados_coletados,
                  ultima_mensagem_cliente: text,
                  baloes_agente: turnResult.baloes,
                  timestamp: new Date().toISOString(),
                },
              }),
            });
            if (whRes.ok) {
              sysNoticeText += " Webhook humano disparado.";
            }
          } catch {
            // Keep conversation smooth even if external webhook is unreachable
          }
        }

        runningMessages = [
          ...runningMessages,
          {
            id: createId("sys"),
            sender: "system",
            text: sysNoticeText,
            timestamp: formatNowTime(dentroHorarioHumano),
          },
        ];
        setMessages(runningMessages);

        if (turnResult.acao_sistema === "notificar_humano") {
          nextPaused = true;
          setPausedForHuman(true);
        } else if (turnResult.acao_sistema === "encerrar_conversa") {
          nextClosed = true;
          setConversationClosed(true);
        }
      }

      persistCurrentSession(
        runningMessages,
        turnResult,
        nextTurnCount,
        nextPaused,
        nextClosed
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Não foi possível conectar ao servidor."
      );
    } finally {
      setIsThinking(false);
    }
  };

  const handleSendHumanReply = (text: string) => {
    const humanMsg: ChatMessage = {
      id: createId("msg"),
      sender: "human",
      text,
      timestamp: formatNowTime(dentroHorarioHumano),
    };
    const nextMessages = [...messages, humanMsg];
    setMessages(nextMessages);
    persistCurrentSession(
      nextMessages,
      lastTurn,
      turnCount,
      pausedForHuman,
      conversationClosed
    );
  };

  const handleResumeAgent = () => {
    setPausedForHuman(false);
    const sysMsg: ChatMessage = {
      id: createId("sys"),
      sender: "system",
      text: "Agente Vendedor reativado manualmente na conversa.",
      timestamp: formatNowTime(dentroHorarioHumano),
    };
    const nextMessages = [...messages, sysMsg];
    setMessages(nextMessages);
    persistCurrentSession(nextMessages, lastTurn, turnCount, false, conversationClosed);
  };

  const handleSimulateClient = async (personaId: string) => {
    const personaObj = CLIENT_PERSONAS.find((p) => p.id === personaId);
    setErrorMessage(null);
    setIsSimulatingClient(true);
    try {
      const apiHistory = messages
        .filter((m) => m.sender !== "system")
        .map((m) => ({
          sender: m.sender as "client" | "agent" | "human",
          text: m.text,
        }));

      const res = await fetch("/api/vendedor/simulate-client", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          history: apiHistory,
          cartuchoJson: activeCartucho.data,
          persona: personaObj ? `${personaObj.label}: ${personaObj.description}` : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao gerar mensagem do cliente.");
      }
      setIsSimulatingClient(false);
      await handleSendClientMessage(data.message);
    } catch (err) {
      setIsSimulatingClient(false);
      setErrorMessage(
        err instanceof Error ? err.message : "Erro ao simular resposta do cliente."
      );
    }
  };

  const handleLoadSession = (session: SavedSession) => {
    if (cartuchos.some((c) => c.id === session.cartuchoId)) {
      setActiveCartuchoId(session.cartuchoId);
    }
    setSessionId(session.id);
    setMessages(session.messages);
    setLastTurn(session.lastTurn);
    setCurrentAudit(session.audit ?? null);
    setTurnCount(session.turnCount);
    setPausedForHuman(session.pausedForHuman);
    setConversationClosed(session.conversationClosed);
    setErrorMessage(null);
    setActiveTab("simulador");
  };

  const handleSaveAudit = (targetSessionId: string, report: CommercialAuditReport) => {
    if (targetSessionId === sessionId) {
      setCurrentAudit(report);
    }
    setSessions((prev) =>
      prev.map((s) => (s.id === targetSessionId ? { ...s, audit: report } : s))
    );
  };

  const handleUpdateFechamento = (
    targetSessionId: string,
    fechamento: "pendente" | "fechado" | "perdido"
  ) => {
    if (targetSessionId === sessionId) {
      setCurrentAudit((prev) => (prev ? { ...prev, fechamento_final: fechamento } : prev));
    }
    setSessions((prev) =>
      prev.map((s) =>
        s.id === targetSessionId && s.audit
          ? { ...s, audit: { ...s.audit, fechamento_final: fechamento } }
          : s
      )
    );
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (id === sessionId) {
      resetChat();
    }
  };

  const handleDownloadZip = async () => {
    setIsDownloadingZip(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/export-zip");
      if (!res.ok) {
        throw new Error("Não foi possível gerar o arquivo ZIP.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "reino-design-vendedor.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Erro ao baixar o ZIP do projeto."
      );
    } finally {
      setIsDownloadingZip(false);
    }
  };

  const tabLabels: Record<WorkspaceTab, string> = {
    vitrine: "Vitrine REINO",
    simulador: "Simulador",
    auditoria: "Auditoria comercial",
    cartucho: "Cartucho JSON",
    prompt: "Prompt e regras",
    historico: "Histórico",
  };

  const navItems: { id: WorkspaceTab; label: string; icon: typeof MessageSquare }[] = [
    { id: "vitrine", label: "Vitrine REINO", icon: Globe },
    { id: "simulador", label: "Simulador", icon: MessageSquare },
    { id: "auditoria", label: "Auditoria", icon: ClipboardCheck },
    { id: "cartucho", label: "Cartucho & API", icon: FileJson2 },
    { id: "prompt", label: "Prompt e regras", icon: ScrollText },
    { id: "historico", label: "Histórico", icon: History },
  ];

  if (activeTab === "vitrine") {
    return (
      <VitrineReinoView
        agenteConfig={agenteConfig}
        messages={messages}
        lastTurn={lastTurn}
        isThinking={isThinking}
        pausedForHuman={pausedForHuman}
        conversationClosed={conversationClosed}
        errorMessage={errorMessage}
        onSendMessage={handleSendClientMessage}
        onResetChat={() => resetChat()}
        onOpenConsole={() => setActiveTab("simulador")}
      />
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand Mark */}
      <div className="flex items-center justify-between px-5 h-14 border-b border-slate-200 shrink-0">
        <span className="font-display text-sm font-bold tracking-[0.14em] text-slate-900 whitespace-nowrap">
          {agenteConfig.marca.titulo}{" "}
          <span className="font-medium text-slate-500">{agenteConfig.marca.subtitulo}</span>
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Fechar menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Workspace Navigation */}
      <nav className="p-3 space-y-0.5 shrink-0">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? "bg-[#0F7A5A]/10 text-[#0F7A5A]"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </span>
              {item.id === "historico" && sessions.length > 0 && (
                <span className="font-mono text-xs tabular-nums text-slate-400">
                  {sessions.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active Cartridge Selector */}
      <div className="flex-1 overflow-y-auto border-t border-slate-200 px-3 py-4 space-y-2">
        <div className="flex items-center justify-between px-2">
          <span className="text-xs font-medium text-slate-500">Cartuchos ativos</span>
          <button
            type="button"
            onClick={() => handleCreateCartucho()}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#0F7A5A] hover:underline whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Novo
          </button>
        </div>

        <div className="space-y-1">
          {cartuchos.map((item) => {
            const isSelected = item.id === activeCartucho.id;
            const provasEmpty =
              (item.data.provas?.fatos_reais ?? []).filter((p) => p.trim().length > 0).length === 0;
            const hasPlaceholders = /\[\[[^\]]+\]\]/.test(JSON.stringify(item.data));
            return (
              <div
                key={item.id}
                className={`group flex items-start justify-between gap-1 rounded-lg px-2.5 py-2 transition-colors ${
                  isSelected
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectCartucho(item.id)}
                  className="flex-1 text-left min-w-0"
                >
                  <div
                    className={`text-xs font-semibold truncate ${
                      isSelected ? "text-white" : "text-slate-900"
                    }`}
                  >
                    {item.label}
                  </div>
                  <div
                    className={`text-[11px] truncate mt-0.5 ${
                      isSelected ? "text-slate-300" : "text-slate-500"
                    }`}
                  >
                    {item.data.produto.politica_preco}
                    {provasEmpty ? " · Sem fatos reais" : ""}
                    {hasPlaceholders ? " · Pendente" : ""}
                  </div>
                </button>
                {!item.isDefault && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomCartucho(item.id)}
                    aria-label={`Excluir ${item.label}`}
                    className={`p-1 opacity-0 group-hover:opacity-100 transition-opacity ${
                      isSelected
                        ? "text-slate-300 hover:text-white"
                        : "text-slate-400 hover:text-red-600"
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Sidebar Footer Action */}
      <div className="border-t border-slate-200 p-3 shrink-0">
        <button
          type="button"
          onClick={handleDownloadZip}
          disabled={isDownloadingZip}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 whitespace-nowrap transition-colors"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          {isDownloadingZip ? "Gerando ZIP..." : "Baixar projeto (.zip)"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F7F8F9] text-slate-900">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block w-64 shrink-0 h-full">{sidebarContent}</div>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full shadow-xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Fechar navegação"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-slate-900/40"
          />
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="flex items-center justify-between gap-8 h-14 border-b border-slate-200 bg-white px-4 sm:px-6 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
              className="lg:hidden p-1.5 -ml-1 text-slate-600 hover:text-slate-900"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-medium text-slate-500 whitespace-nowrap shrink-0 hidden sm:inline">
                {tabLabels[activeTab]}
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {activeCartucho.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeTab === "simulador" ? (
              <>
                <button
                  type="button"
                  onClick={() => setMobileInspectorOpen(true)}
                  className="xl:hidden inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
                >
                  <PanelRight className="h-3.5 w-3.5" />
                  Funil
                </button>
                <button
                  type="button"
                  onClick={() => resetChat()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Nova conversa
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab("simulador")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F7A5A] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B6348] whitespace-nowrap shrink-0 transition-colors"
              >
                Testar no simulador
              </button>
            )}
          </div>
        </header>

        {/* Mobile/Tablet Funnel Inspector Overlay */}
        {mobileInspectorOpen && activeTab === "simulador" && (
          <div className="fixed inset-0 z-50 xl:hidden flex justify-end">
            <button
              type="button"
              aria-label="Fechar inspetor"
              onClick={() => setMobileInspectorOpen(false)}
              className="flex-1 bg-slate-900/40"
            />
            <div className="w-96 max-w-[90vw] h-full bg-white shadow-xl flex flex-col">
              <div className="flex items-center justify-between px-5 h-14 border-b border-slate-200 shrink-0">
                <span className="text-sm font-semibold text-slate-900">
                  Inspetor comercial
                </span>
                <button
                  type="button"
                  onClick={() => setMobileInspectorOpen(false)}
                  aria-label="Fechar inspetor"
                  className="p-1.5 text-slate-500 hover:text-slate-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0">
                <FunnelInspectorPane
                  cartucho={activeCartucho}
                  lastTurn={lastTurn}
                  turnCount={turnCount}
                />
              </div>
            </div>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 min-h-0 overflow-hidden">
          {activeTab === "simulador" && (
            <div className="grid grid-cols-1 xl:grid-cols-12 h-full min-h-0">
              <div className="xl:col-span-8 h-full min-h-0">
                <WhatsAppChatPane
                  cartucho={activeCartucho}
                  messages={messages}
                  isThinking={isThinking}
                  isSimulatingClient={isSimulatingClient}
                  pausedForHuman={pausedForHuman}
                  conversationClosed={conversationClosed}
                  dentroHorarioHumano={dentroHorarioHumano}
                  errorMessage={errorMessage}
                  onToggleHorarioHumano={() => setDentroHorarioHumano((v) => !v)}
                  onSendClientMessage={handleSendClientMessage}
                  onSendHumanReply={handleSendHumanReply}
                  onResumeAgent={handleResumeAgent}
                  onResetChat={() => resetChat()}
                  onSimulateClient={handleSimulateClient}
                />
              </div>
              <div className="hidden xl:block xl:col-span-4 h-full min-h-0">
                <FunnelInspectorPane
                  cartucho={activeCartucho}
                  lastTurn={lastTurn}
                  turnCount={turnCount}
                />
              </div>
            </div>
          )}

          {activeTab === "auditoria" && (
            <AuditorView
              activeCartucho={activeCartucho}
              currentSessionId={sessionId}
              currentMessages={messages}
              sessions={sessions}
              auditorPrompt={auditorPrompt}
              currentAudit={currentAudit}
              onSaveAudit={handleSaveAudit}
              onUpdateFechamento={handleUpdateFechamento}
            />
          )}

          {activeTab === "cartucho" && (
            <CartridgeEditor
              cartucho={activeCartucho}
              agenteConfig={agenteConfig}
              onSave={handleSaveCartucho}
              onSaveAgenteConfig={handleSaveAgenteConfig}
              onResetDefault={handleResetDefaultCartucho}
              onDuplicateNew={(data, label) => handleCreateCartucho(data, label)}
            />
          )}

          {activeTab === "prompt" && (
            <PromptRulesView
              promptTemplate={promptTemplate}
              auditorPrompt={auditorPrompt}
              cartucho={activeCartucho}
              onChangePrompt={setPromptTemplate}
              onChangeAuditorPrompt={setAuditorPrompt}
            />
          )}

          {activeTab === "historico" && (
            <HistoryView
              sessions={sessions}
              onLoadSession={handleLoadSession}
              onAuditSession={(session) => {
                handleLoadSession(session);
                setActiveTab("auditoria");
              }}
              onDeleteSession={handleDeleteSession}
              onStartNewChat={() => {
                resetChat();
                setActiveTab("simulador");
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
