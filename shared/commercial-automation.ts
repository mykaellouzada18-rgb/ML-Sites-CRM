import type { InteractionType, PipelineStage, QualificationLevel } from "./crm";

export const AUTOMATION_TASK_KINDS = ["initial_contact", "stage_follow_up", "inactivity_review"] as const;
export type AutomationTaskKind = (typeof AUTOMATION_TASK_KINDS)[number];

export const AUTOMATION_TASK_STATUSES = ["open", "completed", "dismissed"] as const;
export type AutomationTaskStatus = (typeof AUTOMATION_TASK_STATUSES)[number];

const followUpDays: Partial<Record<PipelineStage, number>> = {
  novo: 1,
  contato_inicial: 2,
  aguardando_resposta: 3,
  interessado: 1,
  qualificado: 2,
  negociacao: 1,
  proposta_enviada: 2,
};

const stageTaskLabel: Partial<Record<PipelineStage, string>> = {
  novo: "Realizar primeiro contato",
  contato_inicial: "Retomar contato inicial",
  aguardando_resposta: "Acompanhar retorno da empresa",
  interessado: "Avançar conversa com lead interessado",
  qualificado: "Preparar próximo passo comercial",
  negociacao: "Acompanhar negociação",
  proposta_enviada: "Acompanhar proposta enviada",
};

export function automatedFollowUpForStage(stage: PipelineStage, now = new Date()) {
  const days = followUpDays[stage];
  if (!days) return null;
  const dueAt = new Date(now);
  dueAt.setDate(dueAt.getDate() + days);
  dueAt.setHours(10, 0, 0, 0);
  return { dueAt, taskKind: stage === "novo" ? "initial_contact" as const : "stage_follow_up" as const, title: stageTaskLabel[stage] ?? "Realizar acompanhamento comercial" };
}

export function buildCommercialMessageSuggestion(input: {
  companyName: string;
  segment?: string | null;
  city?: string | null;
  state?: string | null;
  website?: string | null;
  instagram?: string | null;
  whatsapp?: string | null;
  qualification: QualificationLevel;
}) {
  const location = [input.city, input.state].filter(Boolean).join("/");
  const businessContext = [input.segment, location].filter(Boolean).join(location && input.segment ? " em " : "");
  const presence = !input.website ? "Notei uma oportunidade de fortalecer a presença digital da empresa." : input.instagram || input.whatsapp ? "Vi que a empresa já mantém canais digitais ativos." : "Vi que a empresa possui presença digital e gostaria de entender o momento comercial atual.";
  const priority = input.qualification === "prioridade_maxima" || input.qualification === "alta" ? "Pelos sinais comerciais disponíveis, acredito que uma conversa breve pode ser especialmente relevante agora." : "Gostaria de entender melhor os objetivos comerciais da empresa neste momento.";
  return `Olá, ${input.companyName}! Tudo bem?${businessContext ? ` Vi que vocês atuam com ${businessContext}.` : ""} ${presence} ${priority} Posso compartilhar algumas ideias e entender se faz sentido conversar?`;
}

export function automatedStageForInteraction(currentStage: PipelineStage, interactionType: InteractionType): PipelineStage | null {
  if (currentStage === "novo" && ["primeiro_contato", "mensagem", "ligacao", "follow_up"].includes(interactionType)) return "contato_inicial";
  if (["novo", "contato_inicial", "aguardando_resposta"].includes(currentStage) && interactionType === "resposta") return "interessado";
  if (currentStage === "interessado" && ["reuniao", "qualificacao"].includes(interactionType)) return "qualificado";
  if (["qualificado", "negociacao"].includes(currentStage) && ["proposta", "proposta_enviada"].includes(interactionType)) return "proposta_enviada";
  return null;
}
