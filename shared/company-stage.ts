import type { PipelineStage } from "./crm";

export const COMPANY_STAGES = ["novo", "conversa_iniciada", "interessado", "ganho", "perdido"] as const;
export type CompanyStage = (typeof COMPANY_STAGES)[number];

export const COMPANY_STAGE_LABELS: Record<CompanyStage, string> = {
  novo: "Novo",
  conversa_iniciada: "Conversa iniciada",
  interessado: "Interessado",
  ganho: "Ganho",
  perdido: "Perdido",
};

export function toCompanyStage(stage: PipelineStage): CompanyStage {
  if (stage === "novo") return "novo";
  if (stage === "interessado") return "interessado";
  if (stage === "ganho") return "ganho";
  if (stage === "perdido") return "perdido";
  return "conversa_iniciada";
}

export function toPipelineStage(stage: CompanyStage): PipelineStage {
  if (stage === "conversa_iniciada") return "contato_inicial";
  return stage;
}
