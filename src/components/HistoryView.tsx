import { useState } from "react";
import { Search, Trash2, ArrowUpRight, MessageSquarePlus } from "lucide-react";
import type { SavedSession, SystemAction } from "../types";
import { FUNNEL_STAGE_META, SYSTEM_ACTION_META } from "../data/presets";

interface HistoryViewProps {
  sessions: SavedSession[];
  onLoadSession: (session: SavedSession) => void;
  onAuditSession: (session: SavedSession) => void;
  onDeleteSession: (sessionId: string) => void;
  onStartNewChat: () => void;
}

export function HistoryView({
  sessions,
  onLoadSession,
  onAuditSession,
  onDeleteSession,
  onStartNewChat,
}: HistoryViewProps) {
  const [query, setQuery] = useState("");
  const [actionFilter, setActionFilter] = useState<"all" | SystemAction>("all");

  const filtered = sessions.filter((s) => {
    if (actionFilter !== "all" && s.lastTurn?.acao_sistema !== actionFilter) {
      return false;
    }
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      s.cartuchoNome.toLowerCase().includes(q) ||
      (s.lastTurn?.dados_coletados?.dor_principal || "").toLowerCase().includes(q) ||
      (s.lastTurn?.dados_coletados?.nome || "").toLowerCase().includes(q) ||
      (s.lastTurn?.dados_coletados?.peca_interesse || "").toLowerCase().includes(q) ||
      s.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  });

  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-3.5 shrink-0">
        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por cartucho, dor ou mensagem..."
            className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F7A5A] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 overflow-x-auto">
          {(
            [
              { id: "all", label: "Todas" },
              { id: "responder", label: "Em andamento" },
              { id: "notificar_humano", label: "Transbordo" },
              { id: "registrar_follow_up", label: "Follow-up" },
              { id: "encerrar_conversa", label: "Encerradas" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActionFilter(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                actionFilter === item.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table / Empty State */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        {sessions.length === 0 ? (
          <div className="max-w-md mx-auto text-center py-16 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Nenhuma conversa salva ainda
            </h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              Toda simulação feita no WhatsApp é registrada automaticamente aqui com a etapa do
              funil, ação disparada e dor identificada.
            </p>
            <button
              type="button"
              onClick={onStartNewChat}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F7A5A] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B6348] transition-colors"
            >
              <MessageSquarePlus className="h-4 w-4" />
              Iniciar primeira simulação
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="max-w-md mx-auto text-center py-14 space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Nenhum resultado para esse filtro
            </h3>
            <p className="text-xs text-slate-500">
              Ajuste a busca ou limpe o filtro de ação do sistema.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Atualizado</th>
                    <th className="py-3 px-4">Cartucho</th>
                    <th className="py-3 px-4">Etapa final</th>
                    <th className="py-3 px-4">Ação do sistema</th>
                    <th className="py-3 px-4">Auditoria</th>
                    <th className="py-3 px-4">Dor identificada</th>
                    <th className="py-3 px-4 text-right">Turnos</th>
                    <th className="py-3 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filtered.map((session) => {
                    const stage = session.lastTurn?.etapa_atual;
                    const action = session.lastTurn?.acao_sistema;
                    const actionTone = action ? SYSTEM_ACTION_META[action].tone : "neutral";
                    return (
                      <tr
                        key={session.id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {formatDate(session.updatedAt)}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {session.cartuchoNome}
                        </td>
                        <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                          {stage ? FUNNEL_STAGE_META[stage].label : "—"}
                        </td>
                        <td
                          className={`py-3 px-4 font-medium whitespace-nowrap ${
                            actionTone === "crimson"
                              ? "text-red-700"
                              : actionTone === "amber"
                                ? "text-amber-800"
                                : "text-slate-700"
                          }`}
                        >
                          {action ? SYSTEM_ACTION_META[action].label : "—"}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                          {session.audit ? session.audit.resultado_ia : "—"}
                        </td>
                        <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                          {session.lastTurn?.dados_coletados?.dor_principal || "—"}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {session.turnCount}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => onAuditSession(session)}
                              className="text-xs font-medium text-slate-700 hover:text-[#0F7A5A]"
                            >
                              Auditar
                            </button>
                            <button
                              type="button"
                              onClick={() => onLoadSession(session)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F7A5A] hover:underline"
                            >
                              Abrir
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSession(session.id)}
                              aria-label="Excluir sessão"
                              className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
