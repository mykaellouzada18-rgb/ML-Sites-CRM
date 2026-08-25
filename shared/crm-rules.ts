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
