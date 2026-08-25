export const PIPELINE_STAGES = [
  "novo",
  "contato_inicial",
  "aguardando_resposta",
  "interessado",
  "qualificado",
  "negociacao",
  "proposta_enviada",
  "ganho",
  "perdido",
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export const STAGE_META: Record<PipelineStage, { label: string; shortLabel: string; tone: string }> = {
  novo: { label: "Novo", shortLabel: "Novo", tone: "slate" },
  contato_inicial: { label: "Contato inicial", shortLabel: "Contato", tone: "blue" },
  aguardando_resposta: { label: "Aguardando resposta", shortLabel: "Aguardando", tone: "amber" },
  interessado: { label: "Interessado", shortLabel: "Interessado", tone: "violet" },
  qualificado: { label: "Qualificado", shortLabel: "Qualificado", tone: "indigo" },
  negociacao: { label: "Negociação", shortLabel: "Negociação", tone: "orange" },
  proposta_enviada: { label: "Proposta enviada", shortLabel: "Proposta", tone: "sky" },
  ganho: { label: "Ganho", shortLabel: "Ganho", tone: "emerald" },
  perdido: { label: "Perdido", shortLabel: "Perdido", tone: "rose" },
};

export const PROSPECTING_SOURCES = [
  "google_maps",
  "pesquisa_web",
  "instagram",
  "linkedin",
  "lead_hunter",
  "outra",
] as const;

export type ProspectingSource = (typeof PROSPECTING_SOURCES)[number];

export const SOURCE_LABELS: Record<ProspectingSource, string> = {
  google_maps: "Google Maps",
  pesquisa_web: "Pesquisa Web",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  lead_hunter: "Lead Hunter",
  outra: "Outra",
};

export const ACTIVITY_TYPES = ["ligacao", "whatsapp", "email", "reuniao", "proposta", "nota"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  ligacao: "Ligação",
  whatsapp: "WhatsApp",
  email: "E-mail",
  reuniao: "Reunião",
  proposta: "Proposta",
  nota: "Observação",
};

export const ACTIVITY_CHANNELS = ["whatsapp", "instagram", "telefone", "email", "site", "google_maps", "manual", "automacao", "google", "outro"] as const;
export type ActivityChannel = (typeof ACTIVITY_CHANNELS)[number];
export const ACTIVITY_CHANNEL_LABELS: Record<ActivityChannel, string> = {
  whatsapp: "WhatsApp", instagram: "Instagram", telefone: "Telefone", email: "E-mail", site: "Site", google_maps: "Google Maps", manual: "Manual", automacao: "Automação", google: "Google", outro: "Outro",
};

export const INTERACTION_TYPES = ["oportunidade_criada", "empresa_importada", "contato_agendado", "contato_concluido", "primeiro_contato", "mensagem", "resposta", "ligacao", "reuniao", "proposta_enviada", "follow_up", "observacao", "qualificacao", "mudanca_etapa", "negociacao", "proposta", "outro"] as const;
export type InteractionType = (typeof INTERACTION_TYPES)[number];
export const INTERACTION_TYPE_LABELS: Record<InteractionType, string> = {
  oportunidade_criada: "Nova oportunidade", empresa_importada: "Empresa importada", contato_agendado: "Próximo contato agendado", contato_concluido: "Próximo contato concluído", primeiro_contato: "Primeiro contato", mensagem: "Mensagem", resposta: "Resposta recebida", ligacao: "Ligação", reuniao: "Reunião", proposta_enviada: "Proposta enviada", follow_up: "Follow-up", observacao: "Observação", qualificacao: "Qualificação", mudanca_etapa: "Mudança de etapa", negociacao: "Negociação", proposta: "Proposta", outro: "Outro",
};

export const ACTIVITY_ORIGINS = ["manual", "automacao"] as const;
export type ActivityOrigin = (typeof ACTIVITY_ORIGINS)[number];
export const ACTIVITY_ORIGIN_LABELS: Record<ActivityOrigin, string> = { manual: "Manual", automacao: "Automação" };

export const INTEREST_LEVELS = ["baixo", "medio", "alto", "muito_alto"] as const;
export type InterestLevel = (typeof INTEREST_LEVELS)[number];

export const INTEREST_LABELS: Record<InterestLevel, string> = {
  baixo: "Baixo",
  medio: "Médio",
  alto: "Alto",
  muito_alto: "Muito alto",
};

export const QUALIFICATION_LEVELS = ["baixa", "media", "alta", "prioridade_maxima"] as const;
export type QualificationLevel = (typeof QUALIFICATION_LEVELS)[number];

export const QUALIFICATION_LEVEL_META: Record<QualificationLevel, { label: string; tone: string }> = {
  baixa: { label: "Baixa oportunidade", tone: "stone" },
  media: { label: "Média oportunidade", tone: "amber" },
  alta: { label: "Alta oportunidade", tone: "gold" },
  prioridade_maxima: { label: "Prioridade máxima", tone: "emerald" },
};

export const LEAD_SORT_OPTIONS = ["score_desc", "score_asc", "most_recent"] as const;
export type LeadSortOption = (typeof LEAD_SORT_OPTIONS)[number];
export const LEAD_SORT_LABELS: Record<LeadSortOption, string> = {
  score_desc: "Maior pontuação",
  score_asc: "Menor pontuação",
  most_recent: "Mais recentes",
};

export const openPipelineStages = PIPELINE_STAGES.filter(stage => stage !== "ganho" && stage !== "perdido");
