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
