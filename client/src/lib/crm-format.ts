import { STAGE_META, type PipelineStage } from "@shared/crm";

export function formatCurrency(value: string | number | null | undefined) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(Number(value ?? 0));
}

export function formatDate(value: Date | string | null | undefined, includeTime = false) {
  if (!value) return "Sem data definida";
  return new Intl.DateTimeFormat("pt-BR", includeTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" }).format(new Date(value));
}

export function relativeFollowUp(value: Date | string | null | undefined) {
  if (!value) return { label: "Sem próximo contato", urgency: "muted" as const };
  const date = new Date(value);
  const diff = Math.ceil((new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime()) / 86_400_000);
  if (diff < 0) return { label: `${Math.abs(diff)}d em atraso`, urgency: "danger" as const };
  if (diff === 0) return { label: "Hoje", urgency: "warning" as const };
  if (diff === 1) return { label: "Amanhã", urgency: "warning" as const };
  return { label: `Em ${diff} dias`, urgency: "muted" as const };
}

export function stageLabel(stage: PipelineStage) {
  return STAGE_META[stage].label;
}
