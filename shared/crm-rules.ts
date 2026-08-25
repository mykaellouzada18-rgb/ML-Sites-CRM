import type { QualificationLevel } from "./crm";

import { STAGE_META, type PipelineStage } from "./crm";

export function removalGuard(resource: "empresa" | "fonte", linkedRecords: number) {
  if (linkedRecords <= 0) return { allowed: true as const };
  if (resource === "empresa") {
    return { allowed: false as const, message: "A empresa possui oportunidades vinculadas. Remova ou arquive as oportunidades antes de excluir a empresa." };
  }
  return { allowed: false as const, message: "A fonte não pode ser removida enquanto houver empresas vinculadas a ela." };
}

const stageNotificationLabels: Record<string, string> = {
  interessado: "Lead interessado",
  qualificado: "Lead qualificado",
  negociacao: "Oportunidade em negociação",
  proposta_enviada: "Proposta enviada",
  ganho: "Lead ganho",
  perdido: "Lead perdido",
};

export function stageNotificationTitle(stage: string) {
  return stageNotificationLabels[stage] ?? null;
}

export function stageChangeActivityNote(previousStage: PipelineStage, nextStage: PipelineStage) {
  return `Mudança de etapa: ${STAGE_META[previousStage].label} → ${STAGE_META[nextStage].label}`;
}

export function normalizeCommercialName(value: string | null | undefined) {
  return (value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").replace(/[^a-z0-9]+/g, " ").trim();
}

export function normalizeCommercialPhone(value: string | null | undefined) {
  const digits = (value ?? "").replace(/\D/g, "");
  return digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
}

export type ExistingCommercialCompany = { id: number; name: string; phone?: string | null; googlePlaceId?: string | null };

export function findImportedCompanyDuplicate(candidate: { name: string; phone?: string | null; providerPlaceId?: string | null }, companies: ExistingCommercialCompany[]) {
  const candidateName = normalizeCommercialName(candidate.name);
  const candidatePhone = normalizeCommercialPhone(candidate.phone);
  return companies.find(company =>
    Boolean(candidate.providerPlaceId && company.googlePlaceId === candidate.providerPlaceId)
    || Boolean(candidatePhone && normalizeCommercialPhone(company.phone) === candidatePhone)
    || Boolean(candidateName && normalizeCommercialName(company.name) === candidateName),
  );
}

export function mapProspectingResultForCompany(result: { provider: string; providerPlaceId?: string | null; address?: string | null; notes?: string | null }) {
  const isGooglePlace = result.provider === "google_places";
  return {
    address: result.address ?? null,
    googlePlaceId: isGooglePlace ? result.providerPlaceId ?? null : null,
    notes: result.notes ?? (isGooglePlace ? "Importado da Central de Prospecção via Google Maps." : "Importado da Central de Prospecção (demonstração)."),
  };
}

export function decideProspectingImport(
  result: { name: string; phone?: string | null; provider: string; providerPlaceId?: string | null; address?: string | null; notes?: string | null; importedCompanyId?: number | null },
  companies: ExistingCommercialCompany[],
) {
  if (result.importedCompanyId) return { action: "skip" as const, reason: "already_imported" as const, companyId: result.importedCompanyId };
  const duplicate = findImportedCompanyDuplicate({ name: result.name, phone: result.phone, providerPlaceId: result.provider === "google_places" ? result.providerPlaceId : null }, companies);
  if (duplicate) return { action: "skip" as const, reason: "duplicate" as const, companyId: duplicate.id };
  return { action: "create" as const, metadata: mapProspectingResultForCompany(result) };
}

export type QualificationFactorKey = "without_website" | "has_whatsapp" | "has_instagram" | "without_scheduling" | "scheduling_segment" | "commercial_data_complete";
export type QualificationFactor = { key: QualificationFactorKey; label: string; points: number };
export type OpportunityQualificationInput = {
  name?: string | null; segment?: string | null; city?: string | null; state?: string | null; phone?: string | null;
  whatsapp?: string | null; instagram?: string | null; website?: string | null; googleMapsUrl?: string | null; linkedinUrl?: string | null;
  sourceName?: string | null; needsScheduling?: boolean | null;
};

const schedulingSegmentTerms = ["agenda", "agendamento", "academia", "barbearia", "beleza", "cabeleire", "clínica", "clinica", "consultório", "consultorio", "dent", "estética", "estetica", "fisioter", "hotel", "manicure", "nutri", "odont", "pet", "pousada", "psicolog", "restaurante", "salão", "salao", "spa", "studio", "estúdio", "terapia", "veterin"];
const hasText = (value: string | null | undefined) => Boolean(value?.trim());

export function isSchedulingPotentialSegment(segment: string | null | undefined) {
  const normalized = normalizeCommercialName(segment);
  return schedulingSegmentTerms.some(term => normalized.includes(normalizeCommercialName(term)));
}

export function qualificationLevelForScore(score: number): QualificationLevel {
  if (score >= 80) return "prioridade_maxima";
  if (score >= 60) return "alta";
  if (score >= 30) return "media";
  return "baixa";
}

export function calculateOpportunityQualification(input: OpportunityQualificationInput) {
  const factors: QualificationFactor[] = [];
  const pendingFields: string[] = [];
  if (!hasText(input.website)) factors.push({ key: "without_website", label: "Empresa sem site", points: 30 });
  if (hasText(input.whatsapp)) factors.push({ key: "has_whatsapp", label: "WhatsApp disponível", points: 20 }); else pendingFields.push("WhatsApp");
  if (hasText(input.instagram)) factors.push({ key: "has_instagram", label: "Instagram disponível", points: 10 }); else pendingFields.push("Instagram");
  if (input.needsScheduling === false) factors.push({ key: "without_scheduling", label: "Sem sistema de agendamento", points: 15 });
  if (input.needsScheduling === null || input.needsScheduling === undefined) pendingFields.push("Sistema de agendamento");
  if (isSchedulingPotentialSegment(input.segment)) factors.push({ key: "scheduling_segment", label: "Segmento com potencial de agendamento", points: 10 });
  const commerciallyComplete = [input.name, input.city, input.state, input.phone, input.sourceName].every(hasText);
  if (commerciallyComplete) factors.push({ key: "commercial_data_complete", label: "Dados comerciais completos", points: 5 });
  else {
    if (!hasText(input.phone)) pendingFields.push("Telefone");
    if (!hasText(input.city)) pendingFields.push("Cidade");
    if (!hasText(input.state)) pendingFields.push("UF");
    if (!hasText(input.sourceName)) pendingFields.push("Fonte da prospecção");
  }
  const score = Math.min(100, factors.reduce((total, factor) => total + factor.points, 0));
  return { score, classification: qualificationLevelForScore(score), factors, pendingFields: Array.from(new Set(pendingFields)) };
}
