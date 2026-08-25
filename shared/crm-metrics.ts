import { PIPELINE_STAGES, type PipelineStage } from "./crm";

type CommercialDeal = { stage: PipelineStage; potentialValue: string | number | null; closedValue?: string | number | null };

const numeric = (value: string | number | null | undefined) => Number(value ?? 0);

export function calculateCommercialMetrics(deals: CommercialDeal[]) {
  const openDeals = deals.filter(deal => deal.stage !== "ganho" && deal.stage !== "perdido");
  const wonDeals = deals.filter(deal => deal.stage === "ganho");
  return {
    totalPotential: openDeals.reduce((sum, deal) => sum + numeric(deal.potentialValue), 0),
    totalSold: wonDeals.reduce((sum, deal) => sum + numeric(deal.closedValue ?? deal.potentialValue), 0),
    conversionRate: deals.length ? (wonDeals.length / deals.length) * 100 : 0,
    openDeals: openDeals.length,
    wonDeals: wonDeals.length,
    stageSummary: PIPELINE_STAGES.map(stage => {
      const matching = deals.filter(deal => deal.stage === stage);
      return { stage, count: matching.length, value: matching.reduce((sum, deal) => sum + numeric(deal.potentialValue), 0) };
    }),
  };
}

export function calculatePipelineSummary(deals: CommercialDeal[]) {
  const commercial = calculateCommercialMetrics(deals);
  const count = (stage: PipelineStage) => deals.filter(deal => deal.stage === stage).length;
  const stageValue = (stage: PipelineStage) => commercial.stageSummary.find(item => item.stage === stage)?.value ?? 0;
  return {
    totalOpportunities: deals.length,
    newLeads: count("novo"),
    interested: count("interessado"),
    negotiation: count("negociacao"),
    proposals: count("proposta_enviada"),
    closed: count("ganho"),
    lost: count("perdido"),
    totalInNegotiation: stageValue("negociacao"),
    totalClosed: commercial.totalSold,
  };
}

export type FollowUpCandidate = { id: number; nextFollowUpAt: Date | null };

export function buildFollowUpNotifications(candidates: FollowUpCandidate[], existing: Set<string>, now: Date) {
  return candidates.flatMap(candidate => {
    if (!candidate.nextFollowUpAt) return [];
    const kind: "follow_up_overdue" | "follow_up_due" = candidate.nextFollowUpAt < now ? "follow_up_overdue" : "follow_up_due";
    if (existing.has(`${candidate.id}-${kind}`)) return [];
    return [{ opportunityId: candidate.id, kind }];
  });
}

export type AutomationAlertKind = "follow_up_overdue" | "follow_up_today" | "no_next_contact" | "stalled_opportunity" | "high_opportunity_no_contact";
export type AutomationAlertPriority = "alta" | "media" | "informativa";
export type AutomationAlertCandidate = { id: number; companyId: number; companyName: string; stage: PipelineStage; nextFollowUpAt: Date | null; nextFollowUpNote?: string | null; qualification: "baixa" | "media" | "alta" | "prioridade_maxima"; hasInteraction: boolean; lastMovementAt: Date; };
export type AutomationAlert = { key: string; kind: AutomationAlertKind; priority: AutomationAlertPriority; opportunityId: number; companyId: number; companyName: string; title: string; description: string; referenceAt: Date; daysWithoutMovement?: number; };

const startOfDay = (date: Date) => { const result = new Date(date); result.setHours(0, 0, 0, 0); return result; };
const priorityOrder: Record<AutomationAlertPriority, number> = { alta: 0, media: 1, informativa: 2 };

export function buildAutomationAlerts(candidates: AutomationAlertCandidate[], now = new Date(), staleAfterDays = 7) {
  const today = startOfDay(now);
  const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
  const alerts = candidates.flatMap<AutomationAlert>(candidate => {
    const result: AutomationAlert[] = [];
    if (candidate.nextFollowUpAt) {
      if (candidate.nextFollowUpAt < today) result.push({ key: `${candidate.id}-follow_up_overdue`, kind: "follow_up_overdue", priority: "alta", opportunityId: candidate.id, companyId: candidate.companyId, companyName: candidate.companyName, title: "Contato atrasado", description: "Próximo contato está pendente e precisa de atenção.", referenceAt: candidate.nextFollowUpAt });
      else if (candidate.nextFollowUpAt < tomorrow) result.push({ key: `${candidate.id}-follow_up_today`, kind: "follow_up_today", priority: "informativa", opportunityId: candidate.id, companyId: candidate.companyId, companyName: candidate.companyName, title: "Contato para hoje", description: "Há um próximo contato agendado para hoje.", referenceAt: candidate.nextFollowUpAt });
    } else if (candidate.qualification === "alta" || candidate.qualification === "prioridade_maxima") {
      result.push({ key: `${candidate.id}-high_opportunity_no_contact`, kind: "high_opportunity_no_contact", priority: "alta", opportunityId: candidate.id, companyId: candidate.companyId, companyName: candidate.companyName, title: "Alta oportunidade sem contato", description: "A oportunidade tem alta prioridade e não possui próxima ação agendada.", referenceAt: candidate.lastMovementAt });
    } else result.push({ key: `${candidate.id}-no_next_contact`, kind: "no_next_contact", priority: "media", opportunityId: candidate.id, companyId: candidate.companyId, companyName: candidate.companyName, title: "Sem próximo contato", description: "Defina a próxima ação para manter o acompanhamento comercial.", referenceAt: candidate.lastMovementAt });
    const daysWithoutMovement = Math.floor((today.getTime() - startOfDay(candidate.lastMovementAt).getTime()) / 86_400_000);
    if (daysWithoutMovement >= staleAfterDays) result.push({ key: `${candidate.id}-stalled_opportunity`, kind: "stalled_opportunity", priority: "media", opportunityId: candidate.id, companyId: candidate.companyId, companyName: candidate.companyName, title: `Oportunidade parada há ${daysWithoutMovement} dias`, description: "Não houve interação ou alteração relevante no período configurado.", referenceAt: candidate.lastMovementAt, daysWithoutMovement });
    return result;
  });
  return alerts.sort((left, right) => priorityOrder[left.priority] - priorityOrder[right.priority] || Number(right.referenceAt) - Number(left.referenceAt));
}
