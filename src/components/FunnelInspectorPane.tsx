import { useState } from "react";
import {
  CheckCircle2,
  AlertCircle,
  BellRing,
  CalendarClock,
  XCircle,
  MessageSquare,
  Copy,
  Check,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import type { AgentTurnResult, CartuchoRecord } from "../types";
import {
  FUNNEL_STAGE_META,
  FUNNEL_STAGE_ORDER,
  SYSTEM_ACTION_META,
} from "../data/presets";

interface FunnelInspectorPaneProps {
  cartucho: CartuchoRecord;
  lastTurn: AgentTurnResult | null;
  turnCount: number;
}

export function FunnelInspectorPane({
  cartucho,
  lastTurn,
  turnCount,
}: FunnelInspectorPaneProps) {
  const [showRawJson, setShowRawJson] = useState(false);
  const [copied, setCopied] = useState(false);

  const provasCount = (cartucho.data.provas?.fatos_reais ?? []).filter(
    (p) => p.trim().length > 0
  ).length;
  const hasProvaAlternativa =
    (cartucho.data.provas?.prova_alternativa ?? "").trim().length > 0;
  const followUpToques = cartucho.data.follow_up_config?.toques ?? [];
  const camposMinimos = cartucho.data.proximo_passo.campos_minimos ?? [];
  const activeStage = lastTurn?.etapa_atual ?? null;
  const activeAction = lastTurn?.acao_sistema ?? null;

  const schemaPayload = lastTurn
    ? {
        baloes: lastTurn.baloes,
        etapa_atual: lastTurn.etapa_atual,
        dados_coletados: lastTurn.dados_coletados,
        acao_sistema: lastTurn.acao_sistema,
        motivo_acao: lastTurn.motivo_acao,
      }
    : null;

  const handleCopyPayload = async () => {
    if (!schemaPayload) return;
    await navigator.clipboard.writeText(JSON.stringify(schemaPayload, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const renderActionIcon = () => {
    switch (activeAction) {
      case "notificar_humano":
        return <BellRing className="h-4 w-4 text-amber-600 shrink-0" />;
      case "registrar_follow_up":
        return <CalendarClock className="h-4 w-4 text-amber-600 shrink-0" />;
      case "encerrar_conversa":
        return <XCircle className="h-4 w-4 text-red-600 shrink-0" />;
      default:
        return <MessageSquare className="h-4 w-4 text-[#0F7A5A] shrink-0" />;
    }
  };

  return (
    <aside className="flex flex-col h-full min-h-0 border-l border-slate-200 bg-white overflow-y-auto divide-y divide-slate-200">
      {/* Section 1: Funnel Stage */}
      <section className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Etapa do funil</h3>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {turnCount === 0 ? "Aguardando" : `${turnCount} ${turnCount === 1 ? "turno" : "turnos"}`}
          </span>
        </div>

        <ol className="space-y-1">
          {FUNNEL_STAGE_ORDER.map((stage, idx) => {
            const meta = FUNNEL_STAGE_META[stage];
            const isCurrent = activeStage === stage;
            return (
              <li
                key={stage}
                className={`flex items-start gap-2.5 rounded-lg px-2.5 py-1.5 transition-colors ${
                  isCurrent ? "bg-[#0F7A5A]/8 text-slate-900" : "text-slate-500"
                }`}
              >
                <span
                  className={`font-mono text-[11px] tabular-nums pt-0.5 ${
                    isCurrent ? "font-semibold text-[#0F7A5A]" : "text-slate-400"
                  }`}
                >
                  0{idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs ${
                        isCurrent ? "font-semibold text-[#0F7A5A]" : "font-medium text-slate-700"
                      }`}
                    >
                      {meta.label}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">{stage}</span>
                  </div>
                  {isCurrent && (
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                      {meta.description}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Section 2: System Action */}
      <section className="p-5 space-y-2.5">
        <h3 className="text-sm font-semibold text-slate-900">Ação do sistema</h3>
        {lastTurn && activeAction ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              {renderActionIcon()}
              <span
                className={`text-sm font-semibold ${
                  SYSTEM_ACTION_META[activeAction].tone === "crimson"
                    ? "text-red-700"
                    : SYSTEM_ACTION_META[activeAction].tone === "amber"
                      ? "text-amber-800"
                      : "text-slate-900"
                }`}
              >
                {SYSTEM_ACTION_META[activeAction].label}
              </span>
              <span className="font-mono text-xs text-slate-400">{activeAction}</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {lastTurn.motivo_acao || SYSTEM_ACTION_META[activeAction].description}
            </p>
            {activeAction === "registrar_follow_up" && followUpToques.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-medium text-slate-700">Cadência armada</span>
                  <span className="font-mono tabular-nums">
                    Recontato {cartucho.data.follow_up_config?.recontato_dias ?? 90}d
                  </span>
                </div>
                <ol className="space-y-1">
                  {followUpToques.map((t) => (
                    <li
                      key={t.numero}
                      className="flex items-center justify-between gap-2 text-[11px] text-slate-600"
                    >
                      <span className="font-mono tabular-nums text-slate-500">
                        T{t.numero} · {t.atraso}
                      </span>
                      <span className="font-mono text-slate-700 truncate">{t.objetivo}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            A ação executada (<code className="font-mono text-slate-700">responder</code>,{" "}
            <code className="font-mono text-slate-700">notificar_humano</code>,{" "}
            <code className="font-mono text-slate-700">registrar_follow_up</code> ou{" "}
            <code className="font-mono text-slate-700">encerrar_conversa</code>) aparece aqui a cada
            turno.
          </p>
        )}
      </section>

      {/* Section 3: Dados Coletados */}
      <section className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Dados coletados</h3>
          <span className="font-mono text-[11px] text-slate-400">dados_coletados</span>
        </div>
        {lastTurn ? (
          <dl className="space-y-2.5 text-xs">
            <div>
              <dt className="text-slate-500">Dor principal</dt>
              <dd className="text-slate-900 font-medium mt-0.5 leading-relaxed">
                {lastTurn.dados_coletados.dor_principal || "—"}
              </dd>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-1">
              <div>
                <dt className="text-slate-500">Nome</dt>
                <dd className="text-slate-900 mt-0.5">
                  {lastTurn.dados_coletados.nome || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Segmento</dt>
                <dd className="text-slate-900 mt-0.5">
                  {lastTurn.dados_coletados.segmento || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Peça / interesse</dt>
                <dd className="text-slate-900 mt-0.5">
                  {lastTurn.dados_coletados.peca_interesse || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Orçamento</dt>
                <dd className="text-slate-900 mt-0.5 font-mono tabular-nums">
                  {lastTurn.dados_coletados.orcamento_mencionado || "—"}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">Urgência</dt>
                <dd className="text-slate-900 mt-0.5">
                  {lastTurn.dados_coletados.urgencia || "—"}
                </dd>
              </div>
            </div>
          </dl>
        ) : (
          <p className="text-xs text-slate-500">
            Os 6 campos estruturados (<code className="font-mono text-slate-700">nome</code>,{" "}
            <code className="font-mono text-slate-700">segmento</code>,{" "}
            <code className="font-mono text-slate-700">dor_principal</code>,{" "}
            <code className="font-mono text-slate-700">peca_interesse</code>,{" "}
            <code className="font-mono text-slate-700">orcamento_mencionado</code>,{" "}
            <code className="font-mono text-slate-700">urgencia</code>) são preenchidos a cada turno.
          </p>
        )}

        {camposMinimos.length > 0 && (
          <div className="pt-2.5 border-t border-slate-100 space-y-1">
            <div className="text-[11px] font-medium text-slate-500">
              Campos mínimos de transbordo
            </div>
            <p className="font-mono text-[11px] text-slate-700 leading-relaxed">
              {camposMinimos.join(" · ")}
            </p>
          </div>
        )}
      </section>

      {/* Section 4: Deterministic Guardrails Audit */}
      <section className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Auditoria das regras</h3>
          <span className="text-xs text-slate-500">Último turno</span>
        </div>

        <div className="space-y-2 text-xs">
          <AuditRow
            label="Balões no turno (1–3)"
            value={lastTurn ? `${lastTurn.auditoria.total_baloes} / 3` : "—"}
            ok={lastTurn ? lastTurn.auditoria.baloes_ok : null}
          />
          <AuditRow
            label="Maior balão (≤ 220 car.)"
            value={lastTurn ? `${lastTurn.auditoria.max_caracteres} / 220` : "—"}
            ok={lastTurn ? lastTurn.auditoria.caracteres_ok : null}
          />
          <AuditRow
            label="Perguntas no turno (≤ 1)"
            value={lastTurn ? `${lastTurn.auditoria.total_perguntas} / 1` : "—"}
            ok={lastTurn ? lastTurn.auditoria.perguntas_ok : null}
          />
          <AuditRow
            label="Sem listas/marcadores"
            value={
              lastTurn ? (lastTurn.auditoria.sem_marcadores ? "Conforme" : "Detectado") : "—"
            }
            ok={lastTurn ? lastTurn.auditoria.sem_marcadores : null}
          />
          <div className="flex items-center justify-between pt-1 border-t border-slate-100">
            <span className="text-slate-600">Trava dura (3 × 220)</span>
            <span className="font-mono tabular-nums text-slate-700">
              {!lastTurn
                ? "Ativa"
                : lastTurn.auditoria.trava_aplicada
                  ? "Ajustou saída"
                  : "Sem corte"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">Provas reais (Regra 8)</span>
            <span className="font-mono tabular-nums text-slate-700">
              {provasCount > 0
                ? `${provasCount} ${provasCount === 1 ? "fato" : "fatos"}`
                : hasProvaAlternativa
                  ? "Vazio · prova alt."
                  : "Vazio"}
            </span>
          </div>
        </div>
      </section>

      {/* Section 5: Raw Turn JSON */}
      <section className="p-5 space-y-2.5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowRawJson((v) => !v)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:text-[#0F7A5A] transition-colors"
          >
            {showRawJson ? (
              <ChevronDown className="h-4 w-4 text-slate-500" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-500" />
            )}
            Payload JSON do turno
          </button>

          {lastTurn && (
            <button
              type="button"
              onClick={handleCopyPayload}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[#0F7A5A]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copiado" : "Copiar"}
            </button>
          )}
        </div>

        {showRawJson && (
          <pre className="rounded-lg bg-slate-950 p-3.5 font-mono text-[11px] leading-relaxed text-slate-200 overflow-x-auto max-h-64">
            {schemaPayload
              ? JSON.stringify(schemaPayload, null, 2)
              : "Envie uma mensagem para inspecionar o JSON estruturado do turno."}
          </pre>
        )}
      </section>
    </aside>
  );
}

function AuditRow({
  label,
  value,
  ok,
}: {
  label: string;
  value: string;
  ok: boolean | null;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-slate-600">{label}</span>
      <div className="flex items-center gap-1.5 font-mono tabular-nums">
        <span
          className={
            ok === null
              ? "text-slate-400"
              : ok
                ? "text-slate-900"
                : "text-red-700 font-semibold"
          }
        >
          {value}
        </span>
        {ok === true && <CheckCircle2 className="h-3.5 w-3.5 text-[#0F7A5A] shrink-0" />}
        {ok === false && <AlertCircle className="h-3.5 w-3.5 text-red-600 shrink-0" />}
      </div>
    </div>
  );
}
