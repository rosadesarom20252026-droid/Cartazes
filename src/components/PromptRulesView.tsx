import { useState } from "react";
import { Copy, Check, RotateCcw } from "lucide-react";
import type { CartuchoRecord } from "../types";
import {
  DEFAULT_AUDITOR_PROMPT,
  DEFAULT_VENDEDOR_PROMPT,
  INVIOLABLE_RULES,
  VENDEDOR_OUTPUT_SCHEMA_JSON,
} from "../data/presets";

interface PromptRulesViewProps {
  promptTemplate: string;
  auditorPrompt: string;
  cartucho: CartuchoRecord;
  onChangePrompt: (next: string) => void;
  onChangeAuditorPrompt: (next: string) => void;
}

export function PromptRulesView({
  promptTemplate,
  auditorPrompt,
  cartucho,
  onChangePrompt,
  onChangeAuditorPrompt,
}: PromptRulesViewProps) {
  const [viewMode, setViewMode] = useState<"template" | "compiled" | "schema" | "auditor">(
    "template"
  );
  const [copied, setCopied] = useState(false);

  const compiledPrompt = promptTemplate.replace(
    "{{CARTUCHO_JSON}}",
    JSON.stringify(cartucho.data, null, 2)
  );

  const hasPlaceholder = promptTemplate.includes("{{CARTUCHO_JSON}}");

  const handleCopy = async () => {
    const content =
      viewMode === "compiled"
        ? compiledPrompt
        : viewMode === "schema"
          ? VENDEDOR_OUTPUT_SCHEMA_JSON
          : viewMode === "auditor"
            ? auditorPrompt
            : promptTemplate;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-3.5 shrink-0">
        <div className="flex items-center gap-3 overflow-x-auto">
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode("template")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                viewMode === "template"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Prompt Vendedor
            </button>
            <button
              type="button"
              onClick={() => setViewMode("compiled")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                viewMode === "compiled"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Compilado
            </button>
            <button
              type="button"
              onClick={() => setViewMode("schema")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                viewMode === "schema"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Schema saída
            </button>
            <button
              type="button"
              onClick={() => setViewMode("auditor")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                viewMode === "auditor"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Prompt Auditor
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(viewMode === "template" || viewMode === "auditor") && (
            <button
              type="button"
              onClick={() =>
                viewMode === "auditor"
                  ? onChangeAuditorPrompt(DEFAULT_AUDITOR_PROMPT)
                  : onChangePrompt(DEFAULT_VENDEDOR_PROMPT)
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restaurar padrão
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F7A5A] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B6348] whitespace-nowrap shrink-0 transition-colors"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied
              ? "Copiado"
              : viewMode === "compiled"
                ? "Copiar compilado"
                : viewMode === "schema"
                  ? "Copiar schema JSON"
                  : viewMode === "auditor"
                    ? "Copiar auditor"
                    : "Copiar template"}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 pb-8">
          <div className="lg:col-span-8 space-y-3">
            {!hasPlaceholder && viewMode === "template" && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                Aviso: o marcador <code className="font-mono">{"{{CARTUCHO_JSON}}"}</code> não foi
                encontrado no template. Sem ele, o cartucho ativo não será injetado automaticamente.
              </div>
            )}

            {viewMode === "template" ? (
              <textarea
                value={promptTemplate}
                onChange={(e) => onChangePrompt(e.target.value)}
                rows={28}
                spellCheck={false}
                className="w-full rounded-xl border border-slate-200 bg-white p-5 font-mono text-xs leading-relaxed text-slate-800 focus:border-[#0F7A5A] focus:outline-none focus:ring-2 focus:ring-[#0F7A5A]/15"
              />
            ) : viewMode === "auditor" ? (
              <textarea
                value={auditorPrompt}
                onChange={(e) => onChangeAuditorPrompt(e.target.value)}
                rows={28}
                spellCheck={false}
                className="w-full rounded-xl border border-slate-200 bg-white p-5 font-mono text-xs leading-relaxed text-slate-800 focus:border-[#0F7A5A] focus:outline-none focus:ring-2 focus:ring-[#0F7A5A]/15"
              />
            ) : viewMode === "schema" ? (
              <pre className="w-full rounded-xl border border-slate-200 bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100 whitespace-pre-wrap overflow-x-auto">
                {VENDEDOR_OUTPUT_SCHEMA_JSON}
              </pre>
            ) : (
              <pre className="w-full rounded-xl border border-slate-200 bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100 whitespace-pre-wrap overflow-x-auto">
                {compiledPrompt}
              </pre>
            )}
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                10 regras travadas do Vendedor
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Referência rápida das diretrizes invioláveis verificadas durante as simulações.
              </p>
            </div>
            <ol className="divide-y divide-slate-200 border-t border-b border-slate-200">
              {INVIOLABLE_RULES.map((rule, idx) => (
                <li key={idx} className="flex items-start gap-3 py-2.5 text-xs text-slate-700">
                  <span className="font-mono tabular-nums text-slate-400 shrink-0">
                    {String(idx + 1).padStart(2, "0")}.
                  </span>
                  <span className="leading-relaxed">{rule}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
