import { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Trash2,
  Copy,
  Check,
  RotateCcw,
  Code2,
  SlidersHorizontal,
  AlertCircle,
  Globe,
  Download,
} from "lucide-react";
import type { AgenteConfig, CartuchoData, CartuchoRecord } from "../types";

interface CartridgeEditorProps {
  cartucho: CartuchoRecord;
  agenteConfig: AgenteConfig;
  onSave: (updated: CartuchoData, updatedLabel?: string) => void;
  onSaveAgenteConfig: (next: AgenteConfig) => void;
  onResetDefault?: () => void;
  onDuplicateNew: (data: CartuchoData, label: string) => void;
}

function findPlaceholders(data: CartuchoData): string[] {
  const serialized = JSON.stringify(data);
  const matches = serialized.match(/\[\[[^\]]+\]\]/g);
  if (!matches) return [];
  return Array.from(new Set(matches));
}

export function CartridgeEditor({
  cartucho,
  agenteConfig,
  onSave,
  onSaveAgenteConfig,
  onResetDefault,
  onDuplicateNew,
}: CartridgeEditorProps) {
  const [mode, setMode] = useState<"visual" | "json" | "vitrine">("visual");
  const [label, setLabel] = useState(cartucho.label);
  const [draft, setDraft] = useState<CartuchoData>(cartucho.data);
  const [configDraft, setConfigDraft] = useState<AgenteConfig>(agenteConfig);
  const [rawJson, setRawJson] = useState<string>(() =>
    JSON.stringify(cartucho.data, null, 2)
  );
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedConfig, setCopiedConfig] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setLabel(cartucho.label);
    setDraft(cartucho.data);
    setRawJson(JSON.stringify(cartucho.data, null, 2));
    setJsonError(null);
  }, [cartucho.id, cartucho.updatedAt]);

  useEffect(() => {
    setConfigDraft(agenteConfig);
  }, [agenteConfig]);

  const pendingPlaceholders = useMemo(() => findPlaceholders(draft), [draft]);

  const updateDraft = (updater: (prev: CartuchoData) => CartuchoData) => {
    setDraft((prev) => {
      const next = updater(prev);
      setRawJson(JSON.stringify(next, null, 2));
      setJsonError(null);
      return next;
    });
  };

  const handleRawJsonChange = (value: string) => {
    setRawJson(value);
    try {
      const parsed = JSON.parse(value) as CartuchoData;
      if (!parsed || typeof parsed !== "object" || !parsed.produto) {
        setJsonError("O JSON precisa conter ao menos o objeto raiz válido com 'produto'.");
        return;
      }
      setDraft(parsed);
      setJsonError(null);
    } catch (e) {
      setJsonError(e instanceof Error ? e.message : "JSON inválido.");
    }
  };

  const handleFormatJson = () => {
    try {
      const parsed = JSON.parse(rawJson);
      setRawJson(JSON.stringify(parsed, null, 2));
      setJsonError(null);
    } catch (e) {
      setJsonError(e instanceof Error ? e.message : "JSON inválido.");
    }
  };

  const handleApplySave = () => {
    if (mode === "vitrine") {
      onSaveAgenteConfig({
        ...configDraft,
        cartucho:
          cartucho.id === "reino-design-vitrine" ? draft : configDraft.cartucho,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
      return;
    }

    if (jsonError) return;
    onSave(draft, label.trim() || cartucho.label);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleCopyJson = async () => {
    await navigator.clipboard.writeText(rawJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const exportedAgenteConfigScript = useMemo(() => {
    const merged: AgenteConfig = {
      ...configDraft,
      cartucho:
        cartucho.id === "reino-design-vitrine" ? draft : configDraft.cartucho,
    };
    return `window.AGENTE_CONFIG = ${JSON.stringify(merged, null, 2)};\n`;
  }, [configDraft, draft, cartucho.id]);

  const handleCopyAgenteConfig = async () => {
    await navigator.clipboard.writeText(exportedAgenteConfigScript);
    setCopiedConfig(true);
    setTimeout(() => setCopiedConfig(false), 1800);
  };

  const handleDownloadAgenteConfig = () => {
    const blob = new Blob([exportedAgenteConfigScript], {
      type: "application/javascript;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agente-config.js";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F7A5A] focus:outline-none focus:ring-2 focus:ring-[#0F7A5A]/15 transition-colors";
  const labelClass = "block text-xs font-medium text-slate-600 mb-1.5";

  const doresComuns = draft.dores_comuns ?? [];
  const objecoes = draft.objecoes ?? [];
  const fatosReais = draft.provas?.fatos_reais ?? [];
  const naoPromete = draft.limites?.nao_promete ?? [];
  const escalarHumano = draft.limites?.escalar_para_humano ?? [];
  const camposMinimos = draft.proximo_passo.campos_minimos ?? [];
  const followUp = draft.follow_up_config;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-3.5 shrink-0">
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode("visual")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                mode === "visual"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Editor visual
            </button>
            <button
              type="button"
              onClick={() => setMode("json")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                mode === "json"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              JSON bruto
            </button>
            <button
              type="button"
              onClick={() => setMode("vitrine")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                mode === "vitrine"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              Vitrine & API
            </button>
          </div>

          <span className="text-xs text-slate-500 hidden xl:inline">
            {mode === "vitrine" ? (
              <>
                Exportável como <code className="font-mono text-slate-700">window.AGENTE_CONFIG</code>
              </>
            ) : (
              <>
                Injetado em <code className="font-mono text-slate-700">{"{{CARTUCHO_JSON}}"}</code>
              </>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {mode !== "vitrine" && (
            <>
              <button
                type="button"
                onClick={handleCopyJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#0F7A5A]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copiado" : "Copiar JSON"}
              </button>

              <button
                type="button"
                onClick={() => onDuplicateNew(draft, `${label} (Cópia)`)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
              >
                Duplicar
              </button>

              {onResetDefault && cartucho.isDefault && (
                <button
                  type="button"
                  onClick={onResetDefault}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restaurar
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={handleApplySave}
            disabled={mode !== "vitrine" && Boolean(jsonError)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F7A5A] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B6348] disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors"
          >
            {savedNotice ? <Check className="h-3.5 w-3.5" /> : null}
            {savedNotice
              ? mode === "vitrine"
                ? "Vitrine salva"
                : "Cartucho salvo"
              : "Salvar alterações"}
          </button>
        </div>
      </div>

      {/* Editor Body */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="max-w-5xl mx-auto space-y-6 pb-10">
          {/* Placeholders Detector Banner */}
          {mode !== "vitrine" && pendingPlaceholders.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <AlertCircle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-medium">
                  Existem {pendingPlaceholders.length} marcadores pendentes de preenchimento neste
                  cartucho:
                </p>
                <p className="font-mono text-[11px] text-amber-800">
                  {pendingPlaceholders.join("  ·  ")}
                </p>
              </div>
            </div>
          )}

          {mode === "vitrine" ? (
            <div className="space-y-8">
              <section className="space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    01. Identidade visual e textos da vitrine (<code className="font-mono text-sm">marca</code>)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Controla cabeçalho, mensagem da órbita, abas futuras e rodapé exibidos na Vitrine REINO.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Título principal</label>
                    <input
                      type="text"
                      value={configDraft.marca.titulo}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          marca: { ...prev.marca, titulo: e.target.value },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Subtítulo</label>
                    <input
                      type="text"
                      value={configDraft.marca.subtitulo}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          marca: { ...prev.marca, subtitulo: e.target.value },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>Texto da órbita (boas-vindas)</label>
                    <textarea
                      rows={3}
                      value={configDraft.marca.texto_orbita}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          marca: { ...prev.marca, texto_orbita: e.target.value },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>Rodapé</label>
                    <input
                      type="text"
                      value={configDraft.marca.rodape}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          marca: { ...prev.marca, rodape: e.target.value },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>
                      Chave Pix (<code className="font-mono">marca.pix_chave</code>)
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: contato@reinodesign.com.br ou CNPJ/celular"
                      value={configDraft.marca.pix_chave ?? ""}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          marca: { ...prev.marca, pix_chave: e.target.value },
                        }))
                      }
                      className={`${inputClass} font-mono text-xs`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>
                      Preço cartaz pronto (<code className="font-mono">marca.preco_cartaz_pix</code>)
                    </label>
                    <input
                      type="text"
                      placeholder="R$ 115,00 no Pix"
                      value={configDraft.marca.preco_cartaz_pix ?? "R$ 115,00 no Pix"}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          marca: { ...prev.marca, preco_cartaz_pix: e.target.value },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-600">
                      Abas em breve (<code className="font-mono">abas_em_breve</code>)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          marca: {
                            ...prev.marca,
                            abas_em_breve: [...prev.marca.abas_em_breve, "Nova seção · em breve"],
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0F7A5A] hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Adicionar aba
                    </button>
                  </div>
                  {configDraft.marca.abas_em_breve.map((aba, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={aba}
                        onChange={(e) =>
                          setConfigDraft((prev) => {
                            const next = [...prev.marca.abas_em_breve];
                            next[idx] = e.target.value;
                            return { ...prev, marca: { ...prev.marca, abas_em_breve: next } };
                          })
                        }
                        className={inputClass}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setConfigDraft((prev) => ({
                            ...prev,
                            marca: {
                              ...prev.marca,
                              abas_em_breve: prev.marca.abas_em_breve.filter((_, i) => i !== idx),
                            },
                          }))
                        }
                        aria-label="Remover aba"
                        className="p-2 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <hr className="border-slate-200" />

              <section className="space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    02. Ponte de API e disparo humano (<code className="font-mono text-sm">api</code>)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Deixe <code className="font-mono text-slate-700">endpoint</code> vazio para usar
                    o servidor interno deste app. Se preencher{" "}
                    <code className="font-mono text-slate-700">webhook_humano</code>, todo transbordo{" "}
                    <code className="font-mono text-slate-700">notificar_humano</code> dispara um
                    POST JSON automaticamente.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className={labelClass}>
                      Endpoint do agente (<code className="font-mono">api.endpoint</code>)
                    </label>
                    <input
                      type="url"
                      placeholder="Vazio = usa /api/vendedor/chat (ou ex: https://sua-rota-ou-proxy.com/chat)"
                      value={configDraft.api.endpoint}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          api: { ...prev.api, endpoint: e.target.value },
                        }))
                      }
                      className={`${inputClass} font-mono text-xs`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>
                      Webhook de transbordo humano (<code className="font-mono">api.webhook_humano</code>)
                    </label>
                    <input
                      type="url"
                      placeholder="Ex: https://seu-n8n-ou-proxy.com/webhook/transbordo-whatsapp"
                      value={configDraft.api.webhook_humano}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          api: { ...prev.api, webhook_humano: e.target.value },
                        }))
                      }
                      className={`${inputClass} font-mono text-xs`}
                    />
                  </div>
                </div>
              </section>

              <hr className="border-slate-200" />

              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      03. Exportar <code className="font-mono text-sm">window.AGENTE_CONFIG</code>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Arquivo pronto para incorporar na sua página estática ou sincronizar com o repositório.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyAgenteConfig}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
                    >
                      {copiedConfig ? (
                        <Check className="h-3.5 w-3.5 text-[#0F7A5A]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedConfig ? "Copiado" : "Copiar script"}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadAgenteConfig}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Baixar agente-config.js
                    </button>
                  </div>
                </div>

                <pre className="rounded-xl bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100 overflow-x-auto max-h-96">
                  {exportedAgenteConfigScript}
                </pre>
              </section>
            </div>
          ) : mode === "json" ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs text-slate-500">
                  Cole ou edite o JSON completo do cartucho. Qualquer alteração sincroniza com o
                  editor visual.
                </div>
                <button
                  type="button"
                  onClick={handleFormatJson}
                  className="text-xs font-medium text-[#0F7A5A] hover:underline whitespace-nowrap shrink-0"
                >
                  Formatar JSON
                </button>
              </div>

              {jsonError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
                  Erro de sintaxe JSON: {jsonError}
                </div>
              )}

              <textarea
                value={rawJson}
                onChange={(e) => handleRawJsonChange(e.target.value)}
                spellCheck={false}
                rows={32}
                className="w-full rounded-xl border border-slate-200 bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100 focus:border-[#0F7A5A] focus:outline-none"
              />
            </div>
          ) : (
            <div className="space-y-8">
              {/* Section 1: Produto e Preço */}
              <section className="space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    01. Produto, posicionamento e política de preço
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Define a oferta central, perfil de cliente e como o preço deve ser conduzido.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Rótulo interno na barra lateral</label>
                    <input
                      type="text"
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>
                      Nome do produto (<code className="font-mono">produto.nome</code>)
                    </label>
                    <input
                      type="text"
                      value={draft.produto.nome}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          produto: { ...p.produto, nome: e.target.value },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>O que é</label>
                    <textarea
                      rows={2}
                      value={draft.produto.o_que_e}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          produto: { ...p.produto, o_que_e: e.target.value },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>Resultado entregue (opcional)</label>
                    <textarea
                      rows={2}
                      placeholder="Opcional: ganho concreto percebido pelo cliente"
                      value={draft.produto.resultado ?? ""}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          produto: {
                            ...p.produto,
                            resultado: e.target.value || undefined,
                          },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Para quem é (opcional)</label>
                    <textarea
                      rows={2}
                      placeholder="Perfil de cliente ideal"
                      value={draft.produto.para_quem ?? ""}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          produto: {
                            ...p.produto,
                            para_quem: e.target.value || undefined,
                          },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Não é para (opcional)</label>
                    <textarea
                      rows={2}
                      placeholder="Quem deve ser desqualificado com educação"
                      value={draft.produto.nao_e_para ?? ""}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          produto: {
                            ...p.produto,
                            nao_e_para: e.target.value || undefined,
                          },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Tempo de implantação / prazo</label>
                    <input
                      type="text"
                      placeholder="Ex: 3 a 7 dias úteis"
                      value={draft.produto.tempo_implantacao ?? ""}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          produto: {
                            ...p.produto,
                            tempo_implantacao: e.target.value || undefined,
                          },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Política de preço</label>
                    <select
                      value={draft.produto.politica_preco}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          produto: { ...p.produto, politica_preco: e.target.value },
                        }))
                      }
                      className={inputClass}
                    >
                      <option value="abrir_apos_diagnostico">abrir_apos_diagnostico</option>
                      <option value="abrir_quando_perguntado">abrir_quando_perguntado</option>
                      <option value="somente_humano">somente_humano</option>
                    </select>
                  </div>

                  {typeof draft.produto.preco === "object" && draft.produto.preco !== null ? (
                    <div className="md:col-span-2 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-slate-600">
                          Tabela de preços (<code className="font-mono">produto.preco</code>)
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((p) => {
                              const current =
                                typeof p.produto.preco === "object" && p.produto.preco
                                  ? p.produto.preco
                                  : {};
                              return {
                                ...p,
                                produto: {
                                  ...p.produto,
                                  preco: {
                                    ...current,
                                    [`novo_item_${Object.keys(current).length + 1}`]: "",
                                  },
                                },
                              };
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#0F7A5A] hover:underline"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Adicionar item
                        </button>
                      </div>
                      <div className="space-y-2">
                        {Object.entries(draft.produto.preco).map(([key, val]) => (
                          <div key={key} className="grid grid-cols-12 gap-2 items-center">
                            <div className="col-span-4 sm:col-span-3 font-mono text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 truncate">
                              {key}
                            </div>
                            <div className="col-span-7 sm:col-span-8">
                              <input
                                type="text"
                                value={val}
                                onChange={(e) =>
                                  updateDraft((p) => ({
                                    ...p,
                                    produto: {
                                      ...p.produto,
                                      preco: {
                                        ...(typeof p.produto.preco === "object" && p.produto.preco
                                          ? p.produto.preco
                                          : {}),
                                        [key]: e.target.value,
                                      },
                                    },
                                  }))
                                }
                                className={inputClass}
                              />
                            </div>
                            <div className="col-span-1 flex justify-end">
                              <button
                                type="button"
                                onClick={() =>
                                  updateDraft((p) => {
                                    const copy = {
                                      ...(typeof p.produto.preco === "object" && p.produto.preco
                                        ? p.produto.preco
                                        : {}),
                                    };
                                    delete copy[key];
                                    return {
                                      ...p,
                                      produto: { ...p.produto, preco: copy },
                                    };
                                  })
                                }
                                aria-label={`Remover ${key}`}
                                className="p-2 text-slate-400 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="md:col-span-2">
                      <label className={labelClass}>Preço (opcional — deixe vazio se definido no transbordo)</label>
                      <input
                        type="text"
                        placeholder="Ex: A partir de R$ X ou vazio para sob diagnóstico"
                        value={typeof draft.produto.preco === "string" ? draft.produto.preco : ""}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            produto: {
                              ...p.produto,
                              preco: e.target.value || undefined,
                            },
                          }))
                        }
                        className={inputClass}
                      />
                    </div>
                  )}

                  {draft.produto.prazos_referencia && (
                    <div className="md:col-span-2 space-y-2">
                      <label className="text-xs font-medium text-slate-600">
                        Prazos de referência (<code className="font-mono">prazos_referencia</code>)
                      </label>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {Object.entries(draft.produto.prazos_referencia).map(([key, val]) => (
                          <div key={key} className="flex items-center gap-2">
                            <span className="w-28 shrink-0 font-mono text-xs text-slate-600 truncate">
                              {key}
                            </span>
                            <input
                              type="text"
                              value={val}
                              onChange={(e) =>
                                updateDraft((p) => ({
                                  ...p,
                                  produto: {
                                    ...p.produto,
                                    prazos_referencia: {
                                      ...(p.produto.prazos_referencia || {}),
                                      [key]: e.target.value,
                                    },
                                  },
                                }))
                              }
                              className={inputClass}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {draft.produto.condicoes_comerciais && (
                    <div className="md:col-span-2 space-y-2">
                      <label className="text-xs font-medium text-slate-600">
                        Condições comerciais (<code className="font-mono">condicoes_comerciais</code>)
                      </label>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {Object.entries(draft.produto.condicoes_comerciais).map(([key, val]) => (
                          <div key={key}>
                            <label className={labelClass}>{key}</label>
                            <input
                              type="text"
                              value={val}
                              onChange={(e) =>
                                updateDraft((p) => ({
                                  ...p,
                                  produto: {
                                    ...p.produto,
                                    condicoes_comerciais: {
                                      ...(p.produto.condicoes_comerciais || {}),
                                      [key]: e.target.value,
                                    },
                                  },
                                }))
                              }
                              className={inputClass}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="md:col-span-2">
                    <label className={labelClass}>Formato comercial / cobrança</label>
                    <textarea
                      rows={2}
                      placeholder="Ex: Pix com conferência de comprovante antes da liberação/entrega"
                      value={draft.produto.formato ?? ""}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          produto: { ...p.produto, formato: e.target.value || undefined },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
              </section>

              <hr className="border-slate-200" />

              {/* Section 2: Próximo passo & Horário humano */}
              <section className="space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    02. Próximo passo e horário humano
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Instrui o agente sobre os campos mínimos de fechamento e a janela de atendimento do responsável.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Tipo de próximo passo</label>
                    <input
                      type="text"
                      value={draft.proximo_passo.tipo}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          proximo_passo: { ...p.proximo_passo, tipo: e.target.value },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  {"portfolio_link" in draft.proximo_passo ? (
                    <div>
                      <label className={labelClass}>
                        Link do portfólio (<code className="font-mono">portfolio_link</code>)
                      </label>
                      <input
                        type="text"
                        placeholder="Deixe vazio para null"
                        value={draft.proximo_passo.portfolio_link ?? ""}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            proximo_passo: {
                              ...p.proximo_passo,
                              portfolio_link: e.target.value.trim() ? e.target.value : null,
                            },
                          }))
                        }
                        className={inputClass}
                      />
                    </div>
                  ) : (
                    <div>
                      <label className={labelClass}>Link de agendamento/checkout (opcional)</label>
                      <input
                        type="text"
                        placeholder="Deixe vazio para null"
                        value={draft.proximo_passo.link ?? ""}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            proximo_passo: {
                              ...p.proximo_passo,
                              link: e.target.value.trim() ? e.target.value : null,
                            },
                          }))
                        }
                        className={inputClass}
                      />
                    </div>
                  )}

                  {/* Campos mínimos */}
                  <div className="md:col-span-2 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-600">
                        Campos mínimos de transbordo (<code className="font-mono">campos_minimos</code>)
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            proximo_passo: {
                              ...p.proximo_passo,
                              campos_minimos: [...(p.proximo_passo.campos_minimos ?? []), ""],
                            },
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0F7A5A] hover:underline"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Adicionar campo
                      </button>
                    </div>
                    {camposMinimos.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {camposMinimos.map((campo, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={campo}
                              placeholder="Ex: prazo_desejado"
                              onChange={(e) =>
                                updateDraft((p) => {
                                  const copy = [...(p.proximo_passo.campos_minimos ?? [])];
                                  copy[idx] = e.target.value;
                                  return {
                                    ...p,
                                    proximo_passo: { ...p.proximo_passo, campos_minimos: copy },
                                  };
                                })
                              }
                              className={`${inputClass} font-mono text-xs`}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateDraft((p) => {
                                  const next = (p.proximo_passo.campos_minimos ?? []).filter(
                                    (_, i) => i !== idx
                                  );
                                  return {
                                    ...p,
                                    proximo_passo: {
                                      ...p.proximo_passo,
                                      campos_minimos: next.length > 0 ? next : undefined,
                                    },
                                  };
                                })
                              }
                              aria-label="Remover campo mínimo"
                              className="p-2 text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label className={labelClass}>Instrução de condução para fechamento (opcional)</label>
                    <textarea
                      rows={2}
                      placeholder="Opcional: descreva como o agente deve conduzir o fechamento"
                      value={draft.proximo_passo.instrucao ?? ""}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          proximo_passo: {
                            ...p.proximo_passo,
                            instrucao: e.target.value || undefined,
                          },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Janela de atendimento humano</label>
                    <input
                      type="text"
                      value={draft.horario_humano.janela}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          horario_humano: { ...p.horario_humano, janela: e.target.value },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Orientação fora do horário (opcional)</label>
                    <input
                      type="text"
                      placeholder="Opcional: orientação quando estiver fora do expediente"
                      value={draft.horario_humano.fora_do_horario ?? ""}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          horario_humano: {
                            ...p.horario_humano,
                            fora_do_horario: e.target.value || undefined,
                          },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
              </section>

              <hr className="border-slate-200" />

              {/* Section 3: Dores comuns */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      03. Dores comuns e respostas-base
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Mapeamento de dores frequentes para espelhar e gerar valor sem textão.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        dores_comuns: [...(p.dores_comuns ?? []), { dor: "", resposta: "" }],
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0F7A5A] hover:underline whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Adicionar dor
                  </button>
                </div>

                {doresComuns.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                    Nenhuma dor pré-mapeada neste cartucho compacto. Clique em &ldquo;Adicionar dor&rdquo; se quiser treinar respostas específicas.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {doresComuns.map((item, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start rounded-lg border border-slate-200 bg-white p-3.5"
                      >
                        <div className="md:col-span-4">
                          <label className={labelClass}>Dor do cliente</label>
                          <input
                            type="text"
                            value={item.dor}
                            onChange={(e) =>
                              updateDraft((p) => {
                                const copy = [...(p.dores_comuns ?? [])];
                                copy[idx] = { ...copy[idx], dor: e.target.value };
                                return { ...p, dores_comuns: copy };
                              })
                            }
                            className={inputClass}
                          />
                        </div>
                        <div className="md:col-span-7">
                          <label className={labelClass}>Resposta sugerida</label>
                          <textarea
                            rows={2}
                            value={item.resposta}
                            onChange={(e) =>
                              updateDraft((p) => {
                                const copy = [...(p.dores_comuns ?? [])];
                                copy[idx] = { ...copy[idx], resposta: e.target.value };
                                return { ...p, dores_comuns: copy };
                              })
                            }
                            className={inputClass}
                          />
                        </div>
                        <div className="md:col-span-1 flex justify-end pt-6">
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                dores_comuns: (p.dores_comuns ?? []).filter((_, i) => i !== idx),
                              }))
                            }
                            aria-label="Remover dor"
                            className="p-2 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <hr className="border-slate-200" />

              {/* Section 4: Objeções */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">04. Objeções</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Contornos diretos para objeções de preço, timing e concorrência.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        objecoes: [...(p.objecoes ?? []), { objecao: "", resposta: "" }],
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0F7A5A] hover:underline whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Adicionar objeção
                  </button>
                </div>

                {objecoes.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                    Nenhuma objeção customizada cadastrada. O agente segue o prompt mestre e os limites travados.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {objecoes.map((obj, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start rounded-lg border border-slate-200 bg-white p-3.5"
                      >
                        <div className="md:col-span-3">
                          <label className={labelClass}>Objeção</label>
                          <input
                            type="text"
                            value={obj.objecao}
                            onChange={(e) =>
                              updateDraft((p) => {
                                const copy = [...(p.objecoes ?? [])];
                                copy[idx] = { ...copy[idx], objecao: e.target.value };
                                return { ...p, objecoes: copy };
                              })
                            }
                            className={inputClass}
                          />
                        </div>
                        <div className="md:col-span-8">
                          <label className={labelClass}>Resposta comercial</label>
                          <textarea
                            rows={2}
                            value={obj.resposta}
                            onChange={(e) =>
                              updateDraft((p) => {
                                const copy = [...(p.objecoes ?? [])];
                                copy[idx] = { ...copy[idx], resposta: e.target.value };
                                return { ...p, objecoes: copy };
                              })
                            }
                            className={inputClass}
                          />
                        </div>
                        <div className="md:col-span-1 flex justify-end pt-6">
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                objecoes: (p.objecoes ?? []).filter((_, i) => i !== idx),
                              }))
                            }
                            aria-label="Remover objeção"
                            className="p-2 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <hr className="border-slate-200" />

              {/* Section 5: Provas e Limites */}
              <section className="space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        05. Provas (fatos reais e prova alternativa)
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Quando <code className="font-mono">fatos_reais</code> está vazio, a Regra 8
                        impede inventar números e prioriza a prova alternativa.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft((p) => ({
                          ...p,
                          provas: {
                            ...(p.provas ?? { fatos_reais: [] }),
                            fatos_reais: [...(p.provas?.fatos_reais ?? []), ""],
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0F7A5A] hover:underline whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Adicionar fato real
                    </button>
                  </div>

                  {fatosReais.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                      <code className="font-mono">fatos_reais: []</code> — Regra 8 ativa: nenhum
                      número ou case pode ser inventado.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {fatosReais.map((item, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={item}
                            onChange={(e) =>
                              updateDraft((p) => {
                                const copy = [...(p.provas?.fatos_reais ?? [])];
                                copy[idx] = e.target.value;
                                return {
                                  ...p,
                                  provas: { ...(p.provas ?? { fatos_reais: [] }), fatos_reais: copy },
                                };
                              })
                            }
                            className={inputClass}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                provas: {
                                  ...(p.provas ?? { fatos_reais: [] }),
                                  fatos_reais: (p.provas?.fatos_reais ?? []).filter(
                                    (_, i) => i !== idx
                                  ),
                                },
                              }))
                            }
                            aria-label="Remover fato real"
                            className="p-2 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {typeof draft.provas?.prova_alternativa === "string" && (
                    <div>
                      <label className={labelClass}>Prova alternativa</label>
                      <textarea
                        rows={2}
                        value={draft.provas.prova_alternativa}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            provas: {
                              ...(p.provas ?? { fatos_reais: [] }),
                              prova_alternativa: e.target.value,
                            },
                          }))
                        }
                        className={inputClass}
                      />
                    </div>
                  )}

                  {typeof draft.provas?.regra_midia === "string" && (
                    <div>
                      <label className={labelClass}>
                        Regra de mídia (<code className="font-mono">provas.regra_midia</code>)
                      </label>
                      <textarea
                        rows={2}
                        value={draft.provas.regra_midia}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            provas: {
                              ...(p.provas ?? { fatos_reais: [] }),
                              regra_midia: e.target.value,
                            },
                          }))
                        }
                        className={inputClass}
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Limites: não promete
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            limites: {
                              ...(p.limites ?? { nao_promete: [] }),
                              nao_promete: [...(p.limites?.nao_promete ?? []), ""],
                            },
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0F7A5A] hover:underline"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Adicionar
                      </button>
                    </div>
                    {naoPromete.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item}
                          onChange={(e) =>
                            updateDraft((p) => {
                              const copy = [...(p.limites?.nao_promete ?? [])];
                              copy[idx] = e.target.value;
                              return {
                                ...p,
                                limites: { ...(p.limites ?? { nao_promete: [] }), nao_promete: copy },
                              };
                            })
                          }
                          className={inputClass}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              limites: {
                                ...(p.limites ?? { nao_promete: [] }),
                                nao_promete: (p.limites?.nao_promete ?? []).filter(
                                  (_, i) => i !== idx
                                ),
                              },
                            }))
                          }
                          aria-label="Remover item"
                          className="p-2 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Escalar para humano (<code className="font-mono text-xs">notificar_humano</code>)
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            limites: {
                              ...(p.limites ?? { nao_promete: [] }),
                              escalar_para_humano: [
                                ...(p.limites?.escalar_para_humano ?? []),
                                "",
                              ],
                            },
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0F7A5A] hover:underline"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Adicionar
                      </button>
                    </div>
                    {escalarHumano.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item}
                          onChange={(e) =>
                            updateDraft((p) => {
                              const copy = [...(p.limites?.escalar_para_humano ?? [])];
                              copy[idx] = e.target.value;
                              return {
                                ...p,
                                limites: {
                                  ...(p.limites ?? { nao_promete: [] }),
                                  escalar_para_humano: copy,
                                },
                              };
                            })
                          }
                          className={inputClass}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              limites: {
                                ...(p.limites ?? { nao_promete: [] }),
                                escalar_para_humano: (p.limites?.escalar_para_humano ?? []).filter(
                                  (_, i) => i !== idx
                                ),
                              },
                            }))
                          }
                          aria-label="Remover gatilho"
                          className="p-2 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <hr className="border-slate-200" />

              {/* Section 6: Follow-up Config */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      06. Cadência de follow-up (<code className="font-mono text-sm">follow_up_config</code>)
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Regras acionadas quando o agente retorna{" "}
                      <code className="font-mono text-slate-700">registrar_follow_up</code>.
                    </p>
                  </div>
                  {followUp ? (
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft((p) => {
                          const current = p.follow_up_config!;
                          return {
                            ...p,
                            follow_up_config: {
                              ...current,
                              toques: [
                                ...current.toques,
                                {
                                  numero: current.toques.length + 1,
                                  atraso: "",
                                  tipo: "template_aprovado",
                                  objetivo: "",
                                },
                              ],
                            },
                          };
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0F7A5A] hover:underline whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Adicionar toque
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft((p) => ({
                          ...p,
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
                            ],
                            recontato_dias: 90,
                            parar_se: ["lead_respondeu", "fechou", "humano_assumiu", "opt_out"],
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0F7A5A] hover:underline whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Ativar cadência
                    </button>
                  )}
                </div>

                {followUp ? (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className={labelClass}>Janela de disparo</label>
                        <input
                          type="text"
                          value={followUp.janela_disparo}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              follow_up_config: {
                                ...p.follow_up_config!,
                                janela_disparo: e.target.value,
                              },
                            }))
                          }
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Máx. balões por toque</label>
                        <input
                          type="number"
                          min={1}
                          max={3}
                          value={followUp.max_baloes_por_toque}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              follow_up_config: {
                                ...p.follow_up_config!,
                                max_baloes_por_toque: Number(e.target.value) || 1,
                              },
                            }))
                          }
                          className={`${inputClass} font-mono tabular-nums`}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Recontato (dias)</label>
                        <input
                          type="number"
                          min={1}
                          value={followUp.recontato_dias}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              follow_up_config: {
                                ...p.follow_up_config!,
                                recontato_dias: Number(e.target.value) || 90,
                              },
                            }))
                          }
                          className={`${inputClass} font-mono tabular-nums`}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      {followUp.toques.map((toque, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center rounded-lg border border-slate-200 bg-white p-3"
                        >
                          <div className="md:col-span-1 font-mono text-xs tabular-nums text-slate-500">
                            #{toque.numero}
                          </div>
                          <div className="md:col-span-3">
                            <input
                              type="text"
                              placeholder="Atraso (ex: 4 dias)"
                              value={toque.atraso}
                              onChange={(e) =>
                                updateDraft((p) => {
                                  const copy = [...p.follow_up_config!.toques];
                                  copy[idx] = { ...copy[idx], atraso: e.target.value };
                                  return {
                                    ...p,
                                    follow_up_config: { ...p.follow_up_config!, toques: copy },
                                  };
                                })
                              }
                              className={inputClass}
                            />
                          </div>
                          <div className="md:col-span-3">
                            <select
                              value={toque.tipo}
                              onChange={(e) =>
                                updateDraft((p) => {
                                  const copy = [...p.follow_up_config!.toques];
                                  copy[idx] = { ...copy[idx], tipo: e.target.value };
                                  return {
                                    ...p,
                                    follow_up_config: { ...p.follow_up_config!, toques: copy },
                                  };
                                })
                              }
                              className={inputClass}
                            >
                              <option value="texto_livre">texto_livre</option>
                              <option value="template_aprovado">template_aprovado</option>
                            </select>
                          </div>
                          <div className="md:col-span-4">
                            <input
                              type="text"
                              placeholder="Objetivo"
                              value={toque.objetivo}
                              onChange={(e) =>
                                updateDraft((p) => {
                                  const copy = [...p.follow_up_config!.toques];
                                  copy[idx] = { ...copy[idx], objetivo: e.target.value };
                                  return {
                                    ...p,
                                    follow_up_config: { ...p.follow_up_config!, toques: copy },
                                  };
                                })
                              }
                              className={`${inputClass} font-mono text-xs`}
                            />
                          </div>
                          <div className="md:col-span-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                updateDraft((p) => ({
                                  ...p,
                                  follow_up_config: {
                                    ...p.follow_up_config!,
                                    toques: p.follow_up_config!.toques
                                      .filter((_, i) => i !== idx)
                                      .map((t, i) => ({ ...t, numero: i + 1 })),
                                  },
                                }))
                              }
                              aria-label="Remover toque"
                              className="p-2 text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                    Sem bloco <code className="font-mono">follow_up_config</code> explícito neste cartucho compacto. Clique em &ldquo;Ativar cadência&rdquo; para configurar toques automáticos.
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
