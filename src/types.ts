export type FunnelStage =
  | "abertura"
  | "diagnostico"
  | "espelho"
  | "valor"
  | "fechamento"
  | "transbordo"
  | "pos_venda";

export type SystemAction =
  | "responder"
  | "notificar_humano"
  | "registrar_follow_up"
  | "encerrar_conversa";

export interface DadosColetados {
  nome: string | null;
  segmento: string | null;
  dor_principal: string | null;
  peca_interesse: string | null;
  orcamento_mencionado: string | null;
  urgencia: string | null;
}

export interface TurnAudit {
  total_baloes: number;
  baloes_ok: boolean;
  max_caracteres: number;
  caracteres_ok: boolean;
  total_perguntas: number;
  perguntas_ok: boolean;
  sem_marcadores: boolean;
  trava_aplicada?: boolean;
}

export interface AgentSchemaPayload {
  baloes: string[];
  etapa_atual: FunnelStage;
  dados_coletados: DadosColetados;
  acao_sistema: SystemAction;
  motivo_acao: string;
}

export interface AgentTurnResult extends AgentSchemaPayload {
  auditoria: TurnAudit;
}

export interface ChatMessage {
  id: string;
  sender: "client" | "agent" | "human" | "system";
  text: string;
  timestamp: string;
  turnMeta?: {
    etapa_atual: FunnelStage;
    acao_sistema: SystemAction;
    bubbleIndex?: number;
    bubbleTotal?: number;
    charCount?: number;
  };
}

export interface CartuchoDor {
  dor: string;
  resposta: string;
}

export interface CartuchoObjecao {
  objecao: string;
  resposta: string;
}

export interface CartuchoFollowUpToque {
  numero: number;
  atraso: string;
  tipo: string;
  objetivo: string;
}

export interface CartuchoData {
  produto: {
    nome: string;
    o_que_e: string;
    resultado?: string;
    para_quem?: string;
    nao_e_para?: string;
    tempo_implantacao?: string;
    prazos_referencia?: Record<string, string>;
    preco?: string | Record<string, string>;
    formato?: string;
    condicoes_comerciais?: Record<string, string>;
    politica_preco: string;
  };
  proximo_passo: {
    tipo: string;
    instrucao?: string;
    campos_minimos?: string[];
    link?: string | null;
    portfolio_link?: string | null;
  };
  horario_humano: {
    janela: string;
    fora_do_horario?: string;
  };
  dores_comuns?: CartuchoDor[];
  objecoes?: CartuchoObjecao[];
  provas?: {
    fatos_reais: string[];
    prova_alternativa?: string;
    regra_midia?: string;
  };
  limites?: {
    nao_promete: string[];
    escalar_para_humano?: string[];
  };
  follow_up_config?: {
    janela_disparo: string;
    max_baloes_por_toque: number;
    toques: CartuchoFollowUpToque[];
    recontato_dias: number;
    parar_se: string[];
  };
}

export interface AgenteConfig {
  marca: {
    titulo: string;
    subtitulo: string;
    texto_orbita: string;
    rodape: string;
    abas_em_breve: string[];
    pix_chave?: string;
    preco_cartaz_pix?: string;
  };
  api: {
    endpoint: string;
    webhook_humano: string;
  };
  cartucho: CartuchoData;
}

export interface CartuchoRecord {
  id: string;
  label: string;
  isDefault?: boolean;
  updatedAt: string;
  data: CartuchoData;
}

export type AuditLeadProfile =
  | "curioso"
  | "lead_anuncio"
  | "indicacao"
  | "organico"
  | "indefinido";

export type AuditObjectionCategory =
  | "preco"
  | "tempo"
  | "confianca"
  | "ja_tem_solucao"
  | "decisor"
  | "outro";

export type AuditOutcomeIA =
  | "qualificado"
  | "desqualificado"
  | "frio_vacuo"
  | "transbordo_duvida"
  | "perdido";

export type AuditLostCategory =
  | "preco"
  | "sem_urgencia"
  | "fora_do_perfil"
  | "sumiu"
  | "concorrente"
  | "falha_bot"
  | null;

export interface CommercialAuditReport {
  perfil_lead: AuditLeadProfile;
  dor_identificada: string | null;
  mensagem_que_esquentou: {
    turno: number;
    trecho: string | null;
  };
  objecoes_tratadas: Array<{
    categoria: AuditObjectionCategory;
    fala_cliente: string;
    resposta_usada: string;
    funcionou: "sim" | "nao" | "parcial";
  }>;
  proximo_passo: string | null;
  resultado_ia: AuditOutcomeIA;
  fechamento_final: "pendente" | "fechado" | "perdido";
  motivo_perdido: {
    categoria: AuditLostCategory;
    detalhe: string | null;
  };
  sugestao_toque_1: string;
}

export interface SavedSession {
  id: string;
  cartuchoId: string;
  cartuchoNome: string;
  startedAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  lastTurn: AgentTurnResult | null;
  pausedForHuman: boolean;
  conversationClosed: boolean;
  turnCount: number;
  audit?: CommercialAuditReport | null;
}

export type WorkspaceTab =
  | "vitrine"
  | "simulador"
  | "auditoria"
  | "cartucho"
  | "prompt"
  | "historico";
