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
