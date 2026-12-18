import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import JSZip from "jszip";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || "").trim();
}

function getGroqApiKey(): string {
  return (process.env.Groq || process.env.GROQ_API_KEY || process.env.groq || "").trim();
}

function getOpenAiApiKey(): string {
  return (process.env.Ope || process.env.OPENAI_API_KEY || process.env.openai || "").trim();
}

function getGeminiClient() {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY não configurada no servidor.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

interface IncomingHistoryMessage {
  sender: "client" | "agent" | "human";
  text: string;
  timestamp?: string;
}

interface ChatRequestBody {
  history?: IncomingHistoryMessage[];
  clientMessage?: string;
  cartuchoJson?: unknown;
  promptTemplate?: string;
  horarioSimulado?: {
    dentroHorarioHumano: boolean;
    horaTexto: string;
  };
}

interface SimulateClientBody {
  history?: IncomingHistoryMessage[];
  cartuchoJson?: unknown;
  persona?: string;
}

const VENDEDOR_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    baloes: {
      type: "array",
      description:
        "Mensagens enviadas ao cliente no WhatsApp. Minimo 1, maximo 3 itens, cada um com ate 220 caracteres.",
      minItems: 1,
      maxItems: 3,
      items: {
        type: "string",
        maxLength: 220,
      },
    },
    etapa_atual: {
      type: "string",
      enum: [
        "abertura",
        "diagnostico",
        "espelho",
        "valor",
        "fechamento",
        "transbordo",
        "pos_venda",
      ],
    },
    dados_coletados: {
      type: "object",
      properties: {
        nome: { type: ["string", "null"] },
        segmento: { type: ["string", "null"] },
        dor_principal: { type: ["string", "null"] },
        peca_interesse: { type: ["string", "null"] },
        orcamento_mencionado: { type: ["string", "null"] },
        urgencia: { type: ["string", "null"] },
      },
      required: [
        "nome",
        "segmento",
        "dor_principal",
        "peca_interesse",
        "orcamento_mencionado",
        "urgencia",
      ],
    },
    acao_sistema: {
      type: "string",
      enum: [
        "responder",
        "notificar_humano",
        "registrar_follow_up",
        "encerrar_conversa",
      ],
    },
    motivo_acao: {
      type: "string",
      description:
        "Uma frase curta e objetiva explicando por que essa acao_sistema foi escolhida.",
    },
  },
  required: [
    "baloes",
    "etapa_atual",
    "dados_coletados",
    "acao_sistema",
    "motivo_acao",
  ],
};

function countQuestions(baloes: string[]): number {
  return baloes.reduce((acc, text) => {
    const matches = text.match(/\?/g);
    return acc + (matches ? matches.length : 0);
  }, 0);
}

function hasBulletList(baloes: string[]): boolean {
  return baloes.some((text) => /(^|\n)\s*([-*•]|\d+\.)\s+/.test(text));
}

function buildAuditoria(baloes: string[]) {
  const totalBaloes = baloes.length;
  const maxCaracteres = baloes.reduce((max, b) => Math.max(max, b.length), 0);
  const totalPerguntas = countQuestions(baloes);
  const semMarcadores = !hasBulletList(baloes);

  return {
    total_baloes: totalBaloes,
    baloes_ok: totalBaloes >= 1 && totalBaloes <= 3,
    max_caracteres: maxCaracteres,
    caracteres_ok: maxCaracteres > 0 && maxCaracteres <= 220,
    total_perguntas: totalPerguntas,
    perguntas_ok: totalPerguntas <= 1,
    sem_marcadores: semMarcadores,
  };
}

function nullableString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function callOpenAiCompatibleProvider(options: {
  url: string;
  apiKey: string;
  model: string;
  systemInstruction: string;
  userInput: string;
  jsonMode: boolean;
  temperature?: number;
}): Promise<string> {
  const res = await fetch(options.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${options.apiKey}`,
    },
    body: JSON.stringify({
      model: options.model,
      temperature: options.temperature ?? 0.35,
      ...(options.jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: [
        { role: "system", content: options.systemInstruction },
        { role: "user", content: options.userInput },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status} (${options.model}): ${errText.slice(0, 180)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error(`Resposta vazia do modelo ${options.model}.`);
  }
  return content;
}

async function generateWithFallback(options: {
  systemInstruction: string;
  userInput: string;
  jsonSchema?: Record<string, unknown>;
  temperature?: number;
}): Promise<{ text: string; provider: "gemini" | "groq" | "openai" }> {
  const errors: string[] = [];

  // 1. Primary: Gemini (tries 3.5-flash-lite then 4-hydrogen)
  if (getGeminiApiKey()) {
    const ai = getGeminiClient();
    const geminiModels: Array<{ model: string; isGemini4: boolean }> = [
      { model: "gemini-3.5-flash-lite", isGemini4: false },
      { model: "gemini-4-hydrogen", isGemini4: true },
    ];
    for (const { model, isGemini4 } of geminiModels) {
      try {
        const interaction = await ai.interactions.create({
          model,
          input: options.userInput,
          system_instruction: options.systemInstruction,
          ...(isGemini4
            ? { generation_config: { thinking_level: "low" } }
            : {}),
          ...(options.jsonSchema
            ? {
                response_format: {
                  type: "text",
                  mime_type: "application/json",
                  schema: options.jsonSchema,
                },
              }
            : {}),
          store: false,
        });
        const text = interaction.output_text?.trim();
        if (text) return { text, provider: "gemini" };
      } catch (err: unknown) {
        errors.push(`Gemini(${model}): ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  // 2. Fallback: Groq (fast llama-3.3-70b-versatile)
  const groqKey = getGroqApiKey();
  if (groqKey) {
    try {
      const schemaNote = options.jsonSchema
        ? `\n\nRESPONDA APENAS EM JSON VÁLIDO seguindo exatamente este schema:\n${JSON.stringify(options.jsonSchema)}`
        : "";
      const text = await callOpenAiCompatibleProvider({
        url: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: groqKey,
        model: "llama-3.3-70b-versatile",
        systemInstruction: options.systemInstruction + schemaNote,
        userInput: options.userInput,
        jsonMode: Boolean(options.jsonSchema),
        temperature: options.temperature ?? 0.35,
      });
      return { text, provider: "groq" };
    } catch (err: unknown) {
      errors.push(`Groq: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // 3. Fallback: OpenAI (gpt-4o-mini)
  const openaiKey = getOpenAiApiKey();
  if (openaiKey) {
    try {
      const schemaNote = options.jsonSchema
        ? `\n\nRESPONDA APENAS EM JSON VÁLIDO seguindo exatamente este schema:\n${JSON.stringify(options.jsonSchema)}`
        : "";
      const text = await callOpenAiCompatibleProvider({
        url: "https://api.openai.com/v1/chat/completions",
        apiKey: openaiKey,
        model: "gpt-4o-mini",
        systemInstruction: options.systemInstruction + schemaNote,
        userInput: options.userInput,
        jsonMode: Boolean(options.jsonSchema),
        temperature: options.temperature ?? 0.35,
      });
      return { text, provider: "openai" };
    } catch (err: unknown) {
      errors.push(`OpenAI: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  throw new Error(
    errors.length > 0
      ? `Nenhum provedor de IA respondeu agora (${errors[0]}).`
      : "Nenhuma chave de IA configurada (GEMINI_API_KEY, Groq ou Ope)."
  );
}

async function startServer() {
  const app = express();
  const publicAssetsDir = path.resolve(__dirname, "public", "assets");
  fs.mkdirSync(publicAssetsDir, { recursive: true });

  app.use("/assets", express.static(publicAssetsDir));
  app.use((req, res, next) => {
    if (req.path === "/api/assets/upload" || req.path === "/api/assets/upload-zip") {
      next();
      return;
    }
    express.json({ limit: "1mb" })(req, res, next);
  });

  app.get("/api/assets/list", (_req, res) => {
    try {
      const files = fs
        .readdirSync(publicAssetsDir, { withFileTypes: true })
        .filter(
          (entry) =>
            entry.isFile() && /\.(jpe?g|png|webp)$/i.test(entry.name)
        )
        .map((entry) => entry.name)
        .sort();
      res.json({ files });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Erro ao listar imagens.";
      res.status(500).json({ error: message });
    }
  });

  app.post("/api/assets/upload", express.json({ limit: "30mb" }), (req, res) => {
    try {
      const body = (req.body || {}) as {
        files?: Array<{ fileName?: string; dataUrl?: string }>;
      };
      const items = Array.isArray(body.files) ? body.files : [];
      if (items.length === 0) {
        res.status(400).json({ error: "Nenhuma imagem enviada." });
        return;
      }

      const saved: string[] = [];
      for (const item of items.slice(0, 25)) {
        const rawName = typeof item.fileName === "string" ? path.basename(item.fileName.trim()) : "";
        const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, "_");
        if (!safeName || !/\.(jpe?g|png|webp)$/i.test(safeName)) continue;

        const dataUrl = typeof item.dataUrl === "string" ? item.dataUrl : "";
        const match = dataUrl.match(/^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
        if (!match) continue;

        const targetPath = path.resolve(publicAssetsDir, safeName);
        if (!targetPath.startsWith(publicAssetsDir + path.sep)) continue;

        const buffer = Buffer.from(match[1], "base64");
        if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) continue;

        fs.writeFileSync(targetPath, buffer);
        saved.push(safeName);
      }

      const allFiles = fs
        .readdirSync(publicAssetsDir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && /\.(jpe?g|png|webp)$/i.test(entry.name))
        .map((entry) => entry.name)
        .sort();

      res.json({ saved, files: allFiles });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Erro ao salvar imagens dos cartazes.";
      res.status(500).json({ error: message });
    }
  });

  app.post(
    "/api/assets/upload-zip",
    express.raw({ type: ["application/zip", "application/octet-stream", "application/x-zip-compressed"], limit: "150mb" }),
    async (req, res) => {
      try {
        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({ error: "Arquivo ZIP vazio ou inválido." });
          return;
        }

        const zip = await JSZip.loadAsync(req.body);
        const existingFiles = fs
          .readdirSync(publicAssetsDir, { withFileTypes: true })
          .filter((e) => e.isFile() && /\.(jpe?g|png|webp)$/i.test(e.name))
          .map((e) => e.name);

        const occupiedNumbers = new Set<number>();
        for (const existing of existingFiles) {
          const m = existing.match(/(\d+)/);
          if (m) occupiedNumbers.add(Number(m[1]));
        }
        let nextAutoSlot = 1;
        const takeNextSlot = () => {
          while (occupiedNumbers.has(nextAutoSlot)) nextAutoSlot += 1;
          occupiedNumbers.add(nextAutoSlot);
          return nextAutoSlot;
        };

        const entries = Object.values(zip.files)
          .filter(
            (entry) =>
              !entry.dir &&
              !entry.name.startsWith("__MACOSX/") &&
              !path.basename(entry.name).startsWith(".") &&
              /\.(jpe?g|png|webp)$/i.test(entry.name)
          )
          .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

        const saved: string[] = [];
        for (const entry of entries.slice(0, 200)) {
          const rawName = path.basename(entry.name);
          const extMatch = rawName.match(/\.(jpe?g|png|webp)$/i);
          const ext = extMatch ? extMatch[0].toLowerCase() : ".jpg";
          const base = rawName.replace(/\.[a-z0-9]+$/i, "").trim();

          let targetName: string;
          if (/^reino_\d+$/i.test(base)) {
            const num = Number(base.match(/\d+/)![0]);
            targetName = `reino_${String(num).padStart(3, "0")}${ext}`;
          } else if (/^\d{1,3}$/.test(base)) {
            targetName = `reino_${String(Number(base)).padStart(3, "0")}${ext}`;
          } else {
            const slot = takeNextSlot();
            targetName = `reino_${String(slot).padStart(3, "0")}${ext}`;
          }

          const safeName = targetName.replace(/[^a-zA-Z0-9._-]/g, "_");
          const targetPath = path.resolve(publicAssetsDir, safeName);
          if (!targetPath.startsWith(publicAssetsDir + path.sep)) continue;

          const buffer = await entry.async("nodebuffer");
          if (buffer.length === 0 || buffer.length > 15 * 1024 * 1024) continue;

          fs.writeFileSync(targetPath, buffer);
          saved.push(safeName);
        }

        const allFiles = fs
          .readdirSync(publicAssetsDir, { withFileTypes: true })
          .filter((entry) => entry.isFile() && /\.(jpe?g|png|webp)$/i.test(entry.name))
          .map((entry) => entry.name)
          .sort();

        res.json({ saved, files: allFiles });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Erro ao extrair ZIP de cartazes.";
        res.status(500).json({ error: message });
      }
    }
  );

  app.get("/api/vendedor/status", (_req, res) => {
    res.json({
      providers: {
        gemini: Boolean(getGeminiApiKey()),
        groq: Boolean(getGroqApiKey()),
        openai: Boolean(getOpenAiApiKey()),
      },
    });
  });

  app.post("/api/vendedor/chat", async (req, res) => {
    try {
      const body = (req.body || {}) as ChatRequestBody;
      const clientMessage = typeof body.clientMessage === "string" ? body.clientMessage.trim() : "";
      if (!clientMessage) {
        res.status(400).json({ error: "Mensagem do cliente é obrigatória." });
        return;
      }

      const promptTemplate = typeof body.promptTemplate === "string" ? body.promptTemplate.trim() : "";
      if (!promptTemplate) {
        res.status(400).json({ error: "Template de prompt é obrigatório." });
        return;
      }

      const cartuchoStr =
        typeof body.cartuchoJson === "string"
          ? body.cartuchoJson
          : JSON.stringify(body.cartuchoJson ?? {}, null, 2);

      const horarioInfo = body.horarioSimulado
        ? `\nCONTEXTO DE HORÁRIO ATUAL DO ATENDIMENTO:\n- Horário simulado: ${body.horarioSimulado.horaTexto}\n- Equipe humana disponível agora: ${body.horarioSimulado.dentroHorarioHumano ? "SIM (dentro do horario_humano)" : "NÃO (fora do horario_humano — se acionar notificar_humano, avise de forma natural quando o responsável retorna conforme horario_humano)"}\n`
        : "";

      const systemInstruction =
        promptTemplate.replace("{{CARTUCHO_JSON}}", cartuchoStr) +
        horarioInfo +
        `\nFORMATO DE SAÍDA OBRIGATÓRIO:
Responda EXCLUSIVAMENTE em JSON válido conforme o schema solicitado (baloes, etapa_atual, dados_coletados, acao_sistema, motivo_acao).
- "baloes": array com 1 a 3 strings curtas (<= 220 caracteres cada), estilo WhatsApp real, sem marcadores, no máximo 1 ponto de interrogação (?) somando todos os balões do turno.
- "dados_coletados": preencha com null qualquer campo ainda não informado pelo cliente; mantenha os dados já coletados em turnos anteriores.
- Nunca quebre nenhuma das 10 REGRAS TRAVADAS.`;

      const history = Array.isArray(body.history) ? body.history : [];
      const transcriptLines = history
        .filter((m) => m && typeof m.text === "string" && m.text.trim())
        .map((m) => {
          const roleLabel =
            m.sender === "client"
              ? "Cliente"
              : m.sender === "human"
                ? "Responsável Humano"
                : "Vendedor";
          return `${roleLabel}: ${m.text.trim()}`;
        });

      const userInput =
        transcriptLines.length > 0
          ? `HISTÓRICO DA CONVERSA NO WHATSAPP:\n${transcriptLines.join("\n")}\n\nNOVA MENSAGEM DO CLIENTE:\nCliente: ${clientMessage}\n\nGere a resposta do próximo turno do Vendedor em JSON.`
          : `PRIMEIRA MENSAGEM DO CLIENTE NO WHATSAPP:\nCliente: ${clientMessage}\n\nGere a resposta do primeiro turno do Vendedor em JSON.`;

      const result = await generateWithFallback({
        systemInstruction,
        userInput,
        jsonSchema: VENDEDOR_RESPONSE_SCHEMA,
        temperature: 0.35,
      });

      const rawText = stripJsonFences(result.text);
      if (!rawText) {
        res.status(502).json({ error: "O modelo retornou uma resposta vazia." });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: "Não foi possível interpretar o JSON retornado pelo agente.",
          raw: rawText,
        });
        return;
      }

      const rawBaloes = Array.isArray(parsed.baloes)
        ? parsed.baloes
            .filter((b): b is string => typeof b === "string" && b.trim().length > 0)
            .map((b) => b.trim())
        : [];

      // Trava dura de margem (max 3 baloes, max 220 chars por balao)
      const clampedBaloes = rawBaloes
        .slice(0, 3)
        .map((b) => String(b).trim().slice(0, 220))
        .filter(Boolean);

      const travaAplicada =
        rawBaloes.length > 3 || rawBaloes.some((b) => b.length > 220);

      const baloes =
        clampedBaloes.length > 0
          ? clampedBaloes
          : ["Oi! Me conta um pouco mais do que você precisa pra eu te ajudar melhor."];
      const auditoria = {
        ...buildAuditoria(baloes),
        trava_aplicada: travaAplicada,
      };

      const rawDados = (parsed.dados_coletados || {}) as Record<string, unknown>;
      const dados_coletados = {
        nome: nullableString(rawDados.nome),
        segmento: nullableString(rawDados.segmento),
        dor_principal: nullableString(rawDados.dor_principal),
        peca_interesse: nullableString(rawDados.peca_interesse),
        orcamento_mencionado: nullableString(rawDados.orcamento_mencionado),
        urgencia: nullableString(rawDados.urgencia),
      };

      const payload = {
        baloes,
        etapa_atual: parsed.etapa_atual || "diagnostico",
        dados_coletados,
        acao_sistema: parsed.acao_sistema || "responder",
        motivo_acao: typeof parsed.motivo_acao === "string" ? parsed.motivo_acao : "",
        provider_used: result.provider,
      };

      res.json({
        ...payload,
        auditoria,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Erro interno ao consultar a IA.";
      const status =
        typeof (err as { status?: number })?.status === "number"
          ? (err as { status: number }).status
          : 500;
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: message,
      });
    }
  });

  app.post("/api/vendedor/simulate-client", async (req, res) => {
    try {
      const body = (req.body || {}) as SimulateClientBody;
      const history = Array.isArray(body.history) ? body.history : [];
      const persona = typeof body.persona === "string" && body.persona.trim()
        ? body.persona.trim()
        : "Cliente interessado mas cauteloso com preço e prazo";
      const cartuchoStr =
        typeof body.cartuchoJson === "string"
          ? body.cartuchoJson
          : JSON.stringify(body.cartuchoJson ?? {}, null, 2);

      const transcriptLines = history
        .filter((m) => m && typeof m.text === "string" && m.text.trim())
        .map((m) => {
          const roleLabel =
            m.sender === "client"
              ? "Você (Cliente)"
              : m.sender === "human"
                ? "Responsável Humano"
                : "Vendedor";
          return `${roleLabel}: ${m.text.trim()}`;
        });

      const prompt =
        transcriptLines.length > 0
          ? `Histórico até agora:\n${transcriptLines.join("\n")}\n\nEscreva apenas a próxima mensagem curta que você enviaria no WhatsApp como cliente (1 a 2 frases naturais em português do Brasil, sem aspas).`
          : `Escreva apenas a primeira mensagem curta que você enviaria no WhatsApp para essa empresa (1 frase natural em português do Brasil, sem aspas).`;

      const result = await generateWithFallback({
        systemInstruction: `Você está simulando um cliente real brasileiro conversando pelo WhatsApp com uma empresa.\nPerfil deste cliente: ${persona}.\nContexto da empresa que você está chamando:\n${cartuchoStr}\n\nEscreva como uma pessoa comum no WhatsApp: curto, natural, sem formalidade excessiva. Retorne apenas o texto da mensagem do cliente.`,
        userInput: prompt,
        temperature: 0.65,
      });

      const text = result.text.trim().replace(/^["']|["']$/g, "");
      if (!text) {
        res.status(502).json({ error: "Não foi possível gerar uma mensagem de cliente." });
        return;
      }

      res.json({ message: text, provider_used: result.provider });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Erro ao simular mensagem do cliente.";
      res.status(500).json({ error: message });
    }
  });

  const AUDITOR_RESPONSE_SCHEMA = {
    type: "object",
    properties: {
      perfil_lead: {
        type: "string",
        enum: ["curioso", "lead_anuncio", "indicacao", "organico", "indefinido"],
      },
      dor_identificada: {
        type: ["string", "null"],
      },
      mensagem_que_esquentou: {
        type: "object",
        properties: {
          turno: { type: "integer" },
          trecho: { type: ["string", "null"] },
        },
        required: ["turno", "trecho"],
      },
      objecoes_tratadas: {
        type: "array",
        items: {
          type: "object",
          properties: {
            categoria: {
              type: "string",
              enum: ["preco", "tempo", "confianca", "ja_tem_solucao", "decisor", "outro"],
            },
            fala_cliente: { type: "string" },
            resposta_usada: { type: "string" },
            funcionou: {
              type: "string",
              enum: ["sim", "nao", "parcial"],
            },
          },
          required: ["categoria", "fala_cliente", "resposta_usada", "funcionou"],
        },
      },
      proximo_passo: {
        type: ["string", "null"],
      },
      resultado_ia: {
        type: "string",
        enum: ["qualificado", "desqualificado", "frio_vacuo", "transbordo_duvida", "perdido"],
      },
      fechamento_final: {
        type: "string",
        enum: ["pendente"],
      },
      motivo_perdido: {
        type: "object",
        properties: {
          categoria: {
            type: ["string", "null"],
            enum: [
              "preco",
              "sem_urgencia",
              "fora_do_perfil",
              "sumiu",
              "concorrente",
              "falha_bot",
              null,
            ],
          },
          detalhe: { type: ["string", "null"] },
        },
        required: ["categoria", "detalhe"],
      },
      sugestao_toque_1: {
        type: "string",
        maxLength: 200,
        description:
          "Mensagem curta (max 200 chars) para enviar em 20h com uma ideia pratica ligada a dor do cliente, sem cobrar resposta.",
      },
    },
    required: [
      "perfil_lead",
      "dor_identificada",
      "mensagem_que_esquentou",
      "objecoes_tratadas",
      "proximo_passo",
      "resultado_ia",
      "fechamento_final",
      "motivo_perdido",
      "sugestao_toque_1",
    ],
  };

  app.post("/api/vendedor/audit", async (req, res) => {
    try {
      const body = (req.body || {}) as {
        transcript?: string;
        auditorPrompt?: string;
        cartuchoJson?: unknown;
      };

      const transcript = typeof body.transcript === "string" ? body.transcript.trim() : "";
      if (!transcript) {
        res.status(400).json({ error: "A transcrição da conversa é obrigatória para auditoria." });
        return;
      }

      const auditorPrompt =
        typeof body.auditorPrompt === "string" && body.auditorPrompt.trim()
          ? body.auditorPrompt.trim()
          : "Você é um auditor comercial. Leia a transcrição completa da conversa de WhatsApp abaixo e devolva APENAS um JSON válido seguindo rigorosamente o schema. Não invente dados: use null quando não houver evidência clara na conversa.";

      const cartuchoContext = body.cartuchoJson
        ? `\nCONTEXTO DO PRODUTO / CARTUCHO USADO NA CONVERSA:\n${
            typeof body.cartuchoJson === "string"
              ? body.cartuchoJson
              : JSON.stringify(body.cartuchoJson, null, 2)
          }\n`
        : "";

      const result = await generateWithFallback({
        systemInstruction: `${auditorPrompt}${cartuchoContext}\nRegras estritas:\n- fechamento_final deve ser sempre "pendente".\n- sugestao_toque_1 deve ter no máximo 200 caracteres.\n- Não invente fatos ausentes da transcrição; use null quando não houver evidência clara.`,
        userInput: `TRANSCRIÇÃO COMPLETA DA CONVERSA DE WHATSAPP:\n\n${transcript}\n\nDevolva apenas o JSON da auditoria comercial.`,
        jsonSchema: AUDITOR_RESPONSE_SCHEMA,
        temperature: 0.2,
      });

      const rawText = stripJsonFences(result.text);
      if (!rawText) {
        res.status(502).json({ error: "O auditor retornou uma resposta vazia." });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: "Não foi possível interpretar o JSON retornado pelo auditor.",
          raw: rawText,
        });
        return;
      }

      const msgEsquentou = (parsed.mensagem_que_esquentou || {}) as Record<string, unknown>;
      const motivoPerdido = (parsed.motivo_perdido || {}) as Record<string, unknown>;
      const objecoesRaw = Array.isArray(parsed.objecoes_tratadas)
        ? parsed.objecoes_tratadas
        : [];

      const report = {
        perfil_lead: parsed.perfil_lead || "indefinido",
        dor_identificada: nullableString(parsed.dor_identificada),
        mensagem_que_esquentou: {
          turno: typeof msgEsquentou.turno === "number" ? msgEsquentou.turno : 0,
          trecho: nullableString(msgEsquentou.trecho),
        },
        objecoes_tratadas: objecoesRaw.map((o) => {
          const item = (o || {}) as Record<string, unknown>;
          return {
            categoria: item.categoria || "outro",
            fala_cliente: typeof item.fala_cliente === "string" ? item.fala_cliente : "",
            resposta_usada: typeof item.resposta_usada === "string" ? item.resposta_usada : "",
            funcionou: item.funcionou || "parcial",
          };
        }),
        proximo_passo: nullableString(parsed.proximo_passo),
        resultado_ia: parsed.resultado_ia || "frio_vacuo",
        fechamento_final: "pendente",
        motivo_perdido: {
          categoria: nullableString(motivoPerdido.categoria),
          detalhe: nullableString(motivoPerdido.detalhe),
        },
        sugestao_toque_1:
          typeof parsed.sugestao_toque_1 === "string" ? parsed.sugestao_toque_1.trim() : "",
      };

      res.json(report);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Erro interno ao executar auditoria.";
      const status =
        typeof (err as { status?: number })?.status === "number"
          ? (err as { status: number }).status
          : 500;
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
    }
  });

  app.post("/api/vendedor/webhook", async (req, res) => {
    try {
      const body = (req.body || {}) as {
        webhookUrl?: string;
        payload?: unknown;
      };
      const rawUrl = typeof body.webhookUrl === "string" ? body.webhookUrl.trim() : "";
      if (!rawUrl) {
        res.status(400).json({ error: "URL do webhook_humano não informada." });
        return;
      }

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(rawUrl);
      } catch {
        res.status(400).json({ error: "URL do webhook_humano inválida." });
        return;
      }

      if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
        res.status(400).json({ error: "A URL do webhook deve usar http ou https." });
        return;
      }

      const upstream = await fetch(parsedUrl.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body.payload ?? {}),
      });

      res.json({
        ok: upstream.ok,
        status: upstream.status,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Falha ao acionar webhook_humano.";
      res.status(502).json({ error: message });
    }
  });

  app.get("/api/export-zip", async (_req, res) => {
    try {
      const zip = new JSZip();
      const rootFiles = [
        "package.json",
        "tsconfig.json",
        "vite.config.ts",
        "index.html",
        "server.ts",
        "metadata.json",
        ".env.example",
        ".gitignore",
      ];

      for (const rel of rootFiles) {
        const fullPath = path.resolve(__dirname, rel);
        if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
          zip.file(rel, fs.readFileSync(fullPath));
        }
      }

      const addDirRecursive = (dirRel: string) => {
        const fullDir = path.resolve(__dirname, dirRel);
        if (!fs.existsSync(fullDir)) return;
        for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
          const entryRel = path.posix.join(dirRel, entry.name);
          const entryFull = path.join(fullDir, entry.name);
          if (entry.isDirectory()) {
            addDirRecursive(entryRel);
          } else if (entry.isFile()) {
            zip.file(entryRel, fs.readFileSync(entryFull));
          }
        }
      };

      addDirRecursive("src");

      if (fs.existsSync(publicAssetsDir)) {
        for (const entry of fs.readdirSync(publicAssetsDir, { withFileTypes: true })) {
          if (entry.isFile() && /\.(jpe?g|png|webp)$/i.test(entry.name)) {
            zip.file(
              path.posix.join("public/assets", entry.name),
              fs.readFileSync(path.join(publicAssetsDir, entry.name))
            );
          }
        }
      }

      zip.file(
        "README.md",
        `# REINO DESIGN — Vendedor WhatsApp\n\n## Como rodar localmente\n\n1. Instale as dependências:\n   \`\`\`bash\n   npm install\n   \`\`\`\n\n2. Copie \`.env.example\` para \`.env\` e informe sua \`GEMINI_API_KEY\`:\n   \`\`\`bash\n   cp .env.example .env\n   \`\`\`\n\n3. Inicie o servidor (Express + Vite na porta 3000):\n   \`\`\`bash\n   npm run dev\n   \`\`\`\n`
      );

      const buffer = await zip.generateAsync({
        type: "nodebuffer",
        compression: "DEFLATE",
        compressionOptions: { level: 6 },
      });

      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="reino-design-vendedor.zip"'
      );
      res.send(buffer);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Erro ao gerar ZIP do projeto.";
      res.status(500).json({ error: message });
    }
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
