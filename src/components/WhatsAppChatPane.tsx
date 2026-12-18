import { useEffect, useRef, useState } from "react";
import {
  Send,
  CheckCheck,
  Clock,
  UserCheck,
  Play,
  Sparkles,
  AlertTriangle,
  RotateCcw,
} from "lucide-react";
import type { CartuchoRecord, ChatMessage } from "../types";
import {
  CLIENT_PERSONAS,
  CONSULTANT_AVATAR_URL,
  getQuickTriggersForCartucho,
} from "../data/presets";

interface WhatsAppChatPaneProps {
  cartucho: CartuchoRecord;
  messages: ChatMessage[];
  isThinking: boolean;
  isSimulatingClient: boolean;
  pausedForHuman: boolean;
  conversationClosed: boolean;
  dentroHorarioHumano: boolean;
  errorMessage: string | null;
  onToggleHorarioHumano: () => void;
  onSendClientMessage: (text: string) => void;
  onSendHumanReply: (text: string) => void;
  onResumeAgent: () => void;
  onResetChat: () => void;
  onSimulateClient: (personaId: string) => void;
}

export function WhatsAppChatPane({
  cartucho,
  messages,
  isThinking,
  isSimulatingClient,
  pausedForHuman,
  conversationClosed,
  dentroHorarioHumano,
  errorMessage,
  onToggleHorarioHumano,
  onSendClientMessage,
  onSendHumanReply,
  onResumeAgent,
  onResetChat,
  onSimulateClient,
}: WhatsAppChatPaneProps) {
  const [inputText, setInputText] = useState("");
  const [composerRole, setComposerRole] = useState<"client" | "human">("client");
  const [selectedPersona, setSelectedPersona] = useState<string>(CLIENT_PERSONAS[0].id);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isThinking]);

  useEffect(() => {
    if (!pausedForHuman && composerRole === "human") {
      setComposerRole("client");
    }
  }, [pausedForHuman, composerRole]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;
    if (composerRole === "human") {
      onSendHumanReply(trimmed);
    } else {
      onSendClientMessage(trimmed);
    }
    setInputText("");
  };

  const { produto, horario_humano } = cartucho.data;
  const displayName =
    produto.nome && !produto.nome.startsWith("[[")
      ? produto.nome
      : cartucho.label;
  const initials = displayName
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  return (
    <div className="flex flex-col h-full min-h-0 bg-white">
      {/* WhatsApp Thread Header */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-full overflow-hidden bg-[#0F7A5A]/10 shrink-0 flex items-center justify-center border border-slate-200">
            {!avatarFailed ? (
              <img
                src={CONSULTANT_AVATAR_URL}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-xs font-semibold text-[#0F7A5A]">{initials}</span>
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 truncate">
              {displayName}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
              <span className="truncate">Consultor comercial</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap shrink-0">
                Humano: {horario_humano.janela}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleHorarioHumano}
            title="Alternar se o teste está dentro ou fora do horario_humano"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 transition-colors"
          >
            <Clock className="h-3.5 w-3.5 text-slate-500" />
            {dentroHorarioHumano ? "Dentro do horário (14:30)" : "Fora do horário (21:15)"}
          </button>
        </div>
      </div>

      {/* Chat Messages Area */}
      <div className="flex-1 overflow-y-auto whatsapp-wallpaper px-4 sm:px-6 py-5 space-y-2.5 min-h-0">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto py-8">
            <div className="rounded-xl border border-slate-200/80 bg-white/95 px-6 py-6 shadow-xs space-y-4">
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-slate-900">
                  Simulação de atendimento — {displayName}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600">
                  Envie uma mensagem como se fosse um cliente no WhatsApp ou clique em um dos
                  cenários rápidos abaixo para testar as regras travadas e o funil comercial.
                </p>
              </div>
              <div className="text-xs text-slate-500 border-t border-slate-100 pt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
                <span>Máx. 3 balões/turno</span>
                <span aria-hidden="true">·</span>
                <span>220 caracteres/balão</span>
                <span aria-hidden="true">·</span>
                <span>1 pergunta por turno</span>
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.sender === "system") {
              return (
                <div key={msg.id} className="flex justify-center py-2">
                  <div className="max-w-md rounded-lg border border-amber-200/90 bg-amber-50/95 px-3.5 py-1.5 text-center text-xs text-amber-900">
                    {msg.text}
                  </div>
                </div>
              );
            }

            const isClient = msg.sender === "client";
            const isHuman = msg.sender === "human";
            const exceedsLimit =
              msg.sender === "agent" && (msg.turnMeta?.charCount ?? msg.text.length) > 220;

            return (
              <div
                key={msg.id}
                className={`flex ${isClient ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`relative max-w-[82%] sm:max-w-[74%] rounded-xl px-3.5 py-2 shadow-2xs text-[14px] leading-[1.45] ${
                    isClient
                      ? "bg-[#D9FDD3] text-[#111B21] rounded-tr-xs"
                      : isHuman
                        ? "bg-[#EEF4FF] text-[#111B21] border border-blue-200/80 rounded-tl-xs"
                        : "bg-white text-[#111B21] rounded-tl-xs"
                  }`}
                >
                  {isHuman && (
                    <div className="text-[11px] font-medium text-blue-700 mb-0.5">
                      Responsável (Humano)
                    </div>
                  )}
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                  <div className="mt-1 flex items-center justify-end gap-1.5 text-[11px] text-slate-500 font-mono tabular-nums">
                    {msg.sender === "agent" && (
                      <span
                        className={exceedsLimit ? "text-red-600 font-medium" : "text-slate-400"}
                      >
                        {msg.text.length}/220
                      </span>
                    )}
                    <span>{msg.timestamp}</span>
                    {isClient && <CheckCheck className="h-3.5 w-3.5 text-[#53BDEB]" />}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {isThinking && (
          <div className="flex justify-start">
            <div className="rounded-xl rounded-tl-xs bg-white px-4 py-2.5 shadow-2xs text-xs text-slate-500">
              Digitando...
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Error Notice */}
      {errorMessage && (
        <div className="flex items-center gap-2 border-t border-red-200 bg-red-50 px-5 py-2.5 text-xs text-red-700 shrink-0">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span className="flex-1">{errorMessage}</span>
        </div>
      )}

      {/* Paused / Closed Action Bar */}
      {(pausedForHuman || conversationClosed) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-amber-200 bg-amber-50 px-5 py-2.5 shrink-0">
          <div className="text-xs text-amber-900">
            {pausedForHuman ? (
              <span>
                <strong>Agente pausado</strong> — transbordo enviado ao responsável (janela{" "}
                {horario_humano.janela}). Você pode responder como humano ou reativar o agente.
              </span>
            ) : (
              <span>
                <strong>Conversa encerrada</strong> pelo agente. Inicie uma nova conversa para
                continuar testando.
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {pausedForHuman && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setComposerRole((r) => (r === "human" ? "client" : "human"))
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0 transition-colors"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  {composerRole === "human"
                    ? "Voltar para cliente"
                    : "Responder como humano"}
                </button>
                <button
                  type="button"
                  onClick={onResumeAgent}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F7A5A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0B6348] whitespace-nowrap shrink-0 transition-colors"
                >
                  <Play className="h-3.5 w-3.5" />
                  Reativar agente
                </button>
              </>
            )}
            {conversationClosed && (
              <button
                type="button"
                onClick={onResetChat}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Nova conversa
              </button>
            )}
          </div>
        </div>
      )}

      {/* Quick Test Scenarios + AI Client Simulator */}
      <div className="border-t border-slate-200 bg-[#F9FAFB] px-4 sm:px-5 py-2.5 space-y-2 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {getQuickTriggersForCartucho(cartucho.id).map((trigger) => (
              <button
                key={trigger.label}
                type="button"
                disabled={isThinking || conversationClosed}
                onClick={() => onSendClientMessage(trigger.text)}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:border-[#0F7A5A]/40 hover:text-[#0F7A5A] disabled:opacity-45 whitespace-nowrap shrink-0 transition-colors"
              >
                {trigger.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <select
              aria-label="Perfil do cliente simulado"
              value={selectedPersona}
              onChange={(e) => setSelectedPersona(e.target.value)}
              disabled={isThinking || isSimulatingClient || conversationClosed}
              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-[#0F7A5A] focus:outline-none"
            >
              {CLIENT_PERSONAS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={isThinking || isSimulatingClient || conversationClosed}
              onClick={() => onSimulateClient(selectedPersona)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-45 whitespace-nowrap shrink-0 transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#0F7A5A]" />
              {isSimulatingClient ? "Gerando..." : "Simular cliente"}
            </button>
          </div>
        </div>

        {/* Message Input Bar */}
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isThinking || (conversationClosed && composerRole === "client")}
            placeholder={
              composerRole === "human"
                ? "Responder como responsável humano..."
                : pausedForHuman
                  ? "Agente pausado — envie nova msg do cliente ou responda como humano..."
                  : "Digite uma mensagem como cliente no WhatsApp..."
            }
            className="flex-1 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F7A5A] focus:outline-none focus:ring-2 focus:ring-[#0F7A5A]/15"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || isThinking || (conversationClosed && composerRole === "client")}
            aria-label="Enviar mensagem"
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-medium text-white disabled:opacity-45 whitespace-nowrap shrink-0 transition-colors ${
              composerRole === "human"
                ? "bg-blue-600 hover:bg-blue-700"
                : "bg-[#0F7A5A] hover:bg-[#0B6348]"
            }`}
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">
              {composerRole === "human" ? "Enviar (Humano)" : "Enviar"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
