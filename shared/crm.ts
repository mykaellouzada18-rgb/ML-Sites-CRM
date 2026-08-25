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

export const ACTIVITY_CHANNELS = ["whatsapp", "instagram", "telefone", "email", "google", "outro"] as const;
export type ActivityChannel = (typeof ACTIVITY_CHANNELS)[number];
export const ACTIVITY_CHANNEL_LABELS: Record<ActivityChannel, string> = {
  whatsapp: "WhatsApp", instagram: "Instagram", telefone: "Telefone", email: "E-mail", google: "Google", outro: "Outro",
};

export const INTERACTION_TYPES = ["primeiro_contato", "resposta", "qualificacao", "negociacao", "proposta", "outro"] as const;
export type InteractionType = (typeof INTERACTION_TYPES)[number];
export const INTERACTION_TYPE_LABELS: Record<InteractionType, string> = {
  primeiro_contato: "Primeiro contato", resposta: "Resposta", qualificacao: "Qualificação", negociacao: "Negociação", proposta: "Proposta", outro: "Outro",
};

export const INTEREST_LEVELS = ["baixo", "medio", "alto", "muito_alto"] as const;
export type InterestLevel = (typeof INTEREST_LEVELS)[number];

export const INTEREST_LABELS: Record<InterestLevel, string> = {
  baixo: "Baixo",
  medio: "Médio",
  alto: "Alto",
  muito_alto: "Muito alto",
};

export const openPipelineStages = PIPELINE_STAGES.filter(stage => stage !== "ganho" && stage !== "perdido");
