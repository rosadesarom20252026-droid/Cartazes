import { useMemo, useState } from "react";
import {
  ClipboardCheck,
  Copy,
  Check,
  AlertTriangle,
  FileText,
  MessageSquare,
  ChevronDown,
  ChevronRight,
  Loader2,
} from "lucide-react";
import type {
  CartuchoRecord,
  ChatMessage,
  CommercialAuditReport,
  SavedSession,
} from "../types";

interface AuditorViewProps {
  activeCartucho: CartuchoRecord;
  currentSessionId: string;
  currentMessages: ChatMessage[];
  sessions: SavedSession[];
  auditorPrompt: string;
  currentAudit: CommercialAuditReport | null;
  onSaveAudit: (sessionId: string, report: CommercialAuditReport) => void;
  onUpdateFechamento: (
    sessionId: string,
    fechamento: "pendente" | "fechado" | "perdido"
  ) => void;
}

const SAMPLE_EXTERNAL_TRANSCRIPT = `Turno 1
Cliente: Oi, vi o perfil de vocês. Quanto custa pra fazer um logo e arrumar o Instagram da minha clínica?

Turno 2
Vendedor: Oi! Tudo bem? O valor varia conforme o que você precisa incluir — só identidade visual ou também gestão mensal.
Vendedor: Hoje o que mais te incomoda no visual da clínica?

Turno 3
Cliente: Tentei fazer no Canva mas tá parecendo amador demais, acho que perco paciente por isso. Queria algo mais sério pra semana que vem se der.

Turno 4
Vendedor: Entendi bem — a clínica entrega um trabalho sério, mas o visual no feed ainda não passa essa mesma confiança.
Vendedor: Pra gente te passar certinho prazo e valor, pode me mandar teu @ do Instagram?

Turno 5
Cliente: É @clinica.vidanova, mas antes queria saber se tá muito caro porque já cotei com um freelancer por 300 reais.

Turno 6
Vendedor: Entendo comparar. Quando a marca parece amadora, o paciente julga o atendimento pelo mesmo nível — e refazer depois sai o dobro.
Vendedor: Já vou encaminhar teu @ pro designer avaliar com calma e te chamar no horário comercial pra alinhar a melhor opção, combinado?`;

const OUTCOME_LABELS: Record<
  CommercialAuditReport["resultado_ia"],
  { label: string; tone: "emerald" | "amber" | "crimson" | "neutral" }
> = {
  qualificado: { label: "Qualificado", tone: "emerald" },
  transbordo_duvida: { label: "Transbordo (dúvida)", tone: "amber" },
  frio_vacuo: { label: "Frio / vácuo", tone: "amber" },
  desqualificado: { label: "Desqualificado", tone: "neutral" },
  perdido: { label: "Perdido", tone: "crimson" },
};

const PROFILE_LABELS: Record<CommercialAuditReport["perfil_lead"], string> = {
  curioso: "Curioso",
  lead_anuncio: "Lead de anúncio",
  indicacao: "Indicação",
  organico: "Orgânico",
  indefinido: "Indefinido",
};

const OBJECTION_LABELS: Record<string, string> = {
  preco: "Preço",
  tempo: "Tempo",
  confianca: "Confiança",
  ja_tem_solucao: "Já tem solução",
  decisor: "Decisor",
  outro: "Outro",
};

const LOST_LABELS: Record<string, string> = {
  preco: "Preço",
  sem_urgencia: "Sem urgência",
  fora_do_perfil: "Fora do perfil",
  sumiu: "Sumiu",
  concorrente: "Concorrente",
  falha_bot: "Falha do bot",
};

export function formatMessagesToTranscript(messages: ChatMessage[]): string {
  const usable = messages.filter((m) => m.sender !== "system");
  if (usable.length === 0) return "";

  const lines: string[] = [];
  let turnNumber = 0;
  let lastSender: string | null = null;

  for (const msg of usable) {
    if (msg.sender !== lastSender) {
      turnNumber += 1;
      lines.push(`\nTurno ${turnNumber}`);
      lastSender = msg.sender;
    }
    const role =
      msg.sender === "client"
        ? "Cliente"
        : msg.sender === "human"
          ? "Humano"
          : "Vendedor";
    lines.push(`${role}: ${msg.text}`);
  }

  return lines.join("\n").trim();
}

export function AuditorView({
  activeCartucho,
  currentSessionId,
  currentMessages,
  sessions,
  auditorPrompt,
  currentAudit,
  onSaveAudit,
  onUpdateFechamento,
}: AuditorViewProps) {
  const [sourceMode, setSourceMode] = useState<"session" | "paste">("session");
  const [selectedSessionId, setSelectedSessionId] = useState<string>(currentSessionId);
  const [pastedTranscript, setPastedTranscript] = useState<string>("");
  const [externalReport, setExternalReport] = useState<CommercialAuditReport | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showJson, setShowJson] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [copiedTouch, setCopiedTouch] = useState(false);

  const selectedSession = useMemo(() => {
    if (selectedSessionId === currentSessionId) return null;
    return sessions.find((s) => s.id === selectedSessionId) || null;
  }, [selectedSessionId, currentSessionId, sessions]);

  const sessionTranscript = useMemo(() => {
    const msgs =
      selectedSessionId === currentSessionId
        ? currentMessages
        : selectedSession?.messages || [];
    return formatMessagesToTranscript(msgs);
  }, [selectedSessionId, currentSessionId, currentMessages, selectedSession]);

  const activeTranscript =
    sourceMode === "paste" ? pastedTranscript.trim() : sessionTranscript;

  const activeReport: CommercialAuditReport | null =
    sourceMode === "paste"
      ? externalReport
      : selectedSessionId === currentSessionId
        ? currentAudit
        : selectedSession?.audit ?? null;

  const handleRunAudit = async () => {
    if (!activeTranscript) {
      setError("Não há mensagens na transcrição selecionada para auditar.");
      return;
    }
    setError(null);
    setIsAuditing(true);
    try {
      const res = await fetch("/api/vendedor/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: activeTranscript,
          auditorPrompt,
          cartuchoJson: activeCartucho.data,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao executar auditoria comercial.");
      }
      const report = data as CommercialAuditReport;
      if (sourceMode === "paste") {
        setExternalReport(report);
      } else {
        onSaveAudit(selectedSessionId, report);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao conectar com o auditor comercial."
      );
    } finally {
      setIsAuditing(false);
    }
  };

  const handleCopyJson = async () => {
    if (!activeReport) return;
    await navigator.clipboard.writeText(JSON.stringify(activeReport, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1800);
  };

  const handleCopyTouch = async () => {
    if (!activeReport?.sugestao_toque_1) return;
    await navigator.clipboard.writeText(activeReport.sugestao_toque_1);
    setCopiedTouch(true);
    setTimeout(() => setCopiedTouch(false), 1800);
  };

  const handleFechamentoChange = (val: "pendente" | "fechado" | "perdido") => {
    if (!activeReport) return;
    if (sourceMode === "paste") {
      setExternalReport({ ...activeReport, fechamento_final: val });
    } else {
      onUpdateFechamento(selectedSessionId, val);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-3.5 shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setSourceMode("session");
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                sourceMode === "session"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Conversa do simulador
            </button>
            <button
              type="button"
              onClick={() => {
                setSourceMode("paste");
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                sourceMode === "paste"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Colar transcrição externa
            </button>
          </div>

          {sourceMode === "session" && (
            <select
              aria-label="Selecionar conversa para auditoria"
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#0F7A5A] focus:outline-none max-w-xs"
            >
              <option value={currentSessionId}>
                Conversa atual ({currentMessages.filter((m) => m.sender !== "system").length} msgs)
              </option>
              {sessions
                .filter((s) => s.id !== currentSessionId)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.cartuchoNome} · {s.turnCount} turnos
                    {s.audit ? ` · ${OUTCOME_LABELS[s.audit.resultado_ia].label}` : ""}
                  </option>
                ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          {sourceMode === "paste" && (
            <button
              type="button"
              onClick={() => setPastedTranscript(SAMPLE_EXTERNAL_TRANSCRIPT)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
            >
              Carregar exemplo
            </button>
          )}
          <button
            type="button"
            onClick={handleRunAudit}
            disabled={isAuditing || !activeTranscript}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F7A5A] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B6348] disabled:opacity-45 whitespace-nowrap shrink-0 transition-colors"
          >
            {isAuditing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ClipboardCheck className="h-3.5 w-3.5" />
            )}
            {isAuditing ? "Auditando conversa..." : "Executar auditoria comercial"}
          </button>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Transcript Pane */}
        <div className="lg:col-span-5 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 bg-white min-h-0">
          <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 shrink-0">
            <h3 className="text-xs font-semibold text-slate-900">
              Transcrição analisada
            </h3>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {activeTranscript ? `${activeTranscript.length} car.` : "Vazia"}
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-5">
            {sourceMode === "paste" ? (
              <textarea
                value={pastedTranscript}
                onChange={(e) => setPastedTranscript(e.target.value)}
                placeholder="Cole aqui a transcrição completa da conversa de WhatsApp (Cliente / Vendedor)..."
                rows={22}
                className="w-full h-full min-h-[280px] rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-800 focus:border-[#0F7A5A] focus:bg-white focus:outline-none"
              />
            ) : sessionTranscript ? (
              <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-700">
                {sessionTranscript}
              </pre>
            ) : (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm font-medium text-slate-800">
                  Nenhuma mensagem nesta conversa ainda
                </p>
                <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                  Simule alguns turnos no WhatsApp ou mude para &ldquo;Colar transcrição
                  externa&rdquo; para auditar uma conversa real.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right: Structured Commercial Audit Report */}
        <div className="lg:col-span-7 flex flex-col bg-[#F7F8F9] min-h-0 overflow-y-auto">
          {error && (
            <div className="mx-6 mt-5 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!activeReport ? (
            <div className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center max-w-md mx-auto space-y-3">
              <h3 className="text-base font-semibold text-slate-900">
                Relatório do Auditor Comercial
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Ao executar a auditoria, o agente lê a transcrição completa sem inventar dados e
                devolve perfil do lead, dor principal, turno que esquentou, objeções tratadas,
                motivo de perda e a sugestão de Toque 1 para 20h.
              </p>
            </div>
          ) : (
            <div className="p-6 space-y-6">
              {/* Top Metric Strip (unboxed tabular grid with hairline dividers) */}
              <div className="rounded-xl border border-slate-200 bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200 grid grid-cols-1 sm:grid-cols-4">
                <div className="p-4">
                  <div className="text-[11px] text-slate-500">Resultado IA</div>
                  <div
                    className={`mt-1 text-sm font-semibold ${
                      OUTCOME_LABELS[activeReport.resultado_ia].tone === "emerald"
                        ? "text-[#0F7A5A]"
                        : OUTCOME_LABELS[activeReport.resultado_ia].tone === "crimson"
                          ? "text-red-700"
                          : OUTCOME_LABELS[activeReport.resultado_ia].tone === "amber"
                            ? "text-amber-800"
                            : "text-slate-900"
                    }`}
                  >
                    {OUTCOME_LABELS[activeReport.resultado_ia].label}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                    {activeReport.resultado_ia}
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[11px] text-slate-500">Perfil do lead</div>
                  <div className="mt-1 text-sm font-semibold text-slate-900">
                    {PROFILE_LABELS[activeReport.perfil_lead]}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                    {activeReport.perfil_lead}
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[11px] text-slate-500">Turno que esquentou</div>
                  <div className="mt-1 text-sm font-semibold font-mono tabular-nums text-slate-900">
                    {activeReport.mensagem_que_esquentou.turno > 0
                      ? `Turno ${activeReport.mensagem_que_esquentou.turno}`
                      : "Nenhum"}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                    turno: {activeReport.mensagem_que_esquentou.turno}
                  </div>
                </div>

                <div className="p-4">
                  <label
                    htmlFor="fechamento-select"
                    className="block text-[11px] text-slate-500"
                  >
                    Fechamento final
                  </label>
                  <select
                    id="fechamento-select"
                    value={activeReport.fechamento_final}
                    onChange={(e) =>
                      handleFechamentoChange(
                        e.target.value as "pendente" | "fechado" | "perdido"
                      )
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-900 focus:border-[#0F7A5A] focus:outline-none"
                  >
                    <option value="pendente">pendente</option>
                    <option value="fechado">fechado</option>
                    <option value="perdido">perdido</option>
                  </select>
                </div>
              </div>

              {/* Diagnosis & Turning Point */}
              <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
                <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <div className="text-xs font-medium text-slate-500">
                      Dor identificada (palavras do cliente)
                    </div>
                    <p className="mt-1 text-sm text-slate-900 leading-relaxed">
                      {activeReport.dor_identificada || "null (sem evidência clara)"}
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-500">Próximo passo</div>
                    <p className="mt-1 text-sm text-slate-900 leading-relaxed">
                      {activeReport.proximo_passo || "null"}
                    </p>
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs font-medium text-slate-500">
                    Mensagem que esquentou
                  </div>
                  <p className="mt-1 text-sm text-slate-800 leading-relaxed">
                    {activeReport.mensagem_que_esquentou.trecho
                      ? `“${activeReport.mensagem_que_esquentou.trecho}”`
                      : "Nenhum trecho de aquecimento identificado na transcrição."}
                  </p>
                </div>

                {(activeReport.motivo_perdido.categoria ||
                  activeReport.motivo_perdido.detalhe) && (
                  <div className="p-5 bg-red-50/40">
                    <div className="flex items-center gap-2 text-xs font-medium text-red-800">
                      <span>Motivo de perda</span>
                      {activeReport.motivo_perdido.categoria && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">
                            {LOST_LABELS[activeReport.motivo_perdido.categoria] ||
                              activeReport.motivo_perdido.categoria}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-800">
                      {activeReport.motivo_perdido.detalhe || "—"}
                    </p>
                  </div>
                )}
              </div>

              {/* Objections Table */}
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Objeções tratadas
                  </h4>
                  <span className="font-mono text-xs tabular-nums text-slate-500">
                    {activeReport.objecoes_tratadas.length}{" "}
                    {activeReport.objecoes_tratadas.length === 1 ? "registro" : "registros"}
                  </span>
                </div>

                {activeReport.objecoes_tratadas.length === 0 ? (
                  <div className="px-5 py-6 text-xs text-slate-500">
                    Nenhuma objeção registrada nesta conversa.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                          <th className="py-2.5 px-4">Categoria</th>
                          <th className="py-2.5 px-4">Fala do cliente</th>
                          <th className="py-2.5 px-4">Resposta usada</th>
                          <th className="py-2.5 px-4 text-right">Funcionou</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeReport.objecoes_tratadas.map((obj, idx) => (
                          <tr key={idx}>
                            <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                              {OBJECTION_LABELS[obj.categoria] || obj.categoria}
                            </td>
                            <td className="py-3 px-4 text-slate-700">{obj.fala_cliente}</td>
                            <td className="py-3 px-4 text-slate-700">{obj.resposta_usada}</td>
                            <td
                              className={`py-3 px-4 text-right font-mono font-medium whitespace-nowrap ${
                                obj.funcionou === "sim"
                                  ? "text-[#0F7A5A]"
                                  : obj.funcionou === "nao"
                                    ? "text-red-700"
                                    : "text-amber-800"
                              }`}
                            >
                              {obj.funcionou}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Sugestão Toque 1 (20h) */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900">
                      Sugestão de Toque 1 (20h)
                    </h4>
                    <p className="text-xs text-slate-500">
                      Ideia prática ligada à dor do cliente, sem cobrar resposta.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        activeReport.sugestao_toque_1.length > 200
                          ? "text-red-700 font-semibold"
                          : "text-slate-500"
                      }`}
                    >
                      {activeReport.sugestao_toque_1.length}/200
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyTouch}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      {copiedTouch ? (
                        <Check className="h-3.5 w-3.5 text-[#0F7A5A]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedTouch ? "Copiado" : "Copiar toque"}
                    </button>
                  </div>
                </div>

                <div className="rounded-lg bg-[#D9FDD3]/45 border border-[#0F7A5A]/15 px-4 py-3 text-sm text-slate-900 leading-relaxed">
                  {activeReport.sugestao_toque_1 || "—"}
                </div>
              </div>

              {/* Raw Exact Audit JSON */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowJson((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:text-[#0F7A5A]"
                  >
                    {showJson ? (
                      <ChevronDown className="h-4 w-4 text-slate-500" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-slate-500" />
                    )}
                    JSON completo da auditoria
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    {copiedJson ? (
                      <Check className="h-3.5 w-3.5 text-[#0F7A5A]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedJson ? "Copiado" : "Copiar JSON"}
                  </button>
                </div>

                {showJson && (
                  <pre className="rounded-lg bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 overflow-x-auto">
                    {JSON.stringify(activeReport, null, 2)}
                  </pre>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
