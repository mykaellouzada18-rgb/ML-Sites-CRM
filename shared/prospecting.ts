export const PROSPECTING_CHANNELS = ["google_maps", "instagram", "pesquisa_web", "linkedin"] as const;
export type ProspectingChannel = (typeof PROSPECTING_CHANNELS)[number];

export const PROSPECTING_CHANNEL_LABELS: Record<ProspectingChannel, string> = {
  google_maps: "Google Maps",
  instagram: "Instagram",
  pesquisa_web: "Pesquisa Web",
  linkedin: "LinkedIn",
};

export const BRAZILIAN_STATES = [
  ["AC", "Acre"], ["AL", "Alagoas"], ["AP", "Amapá"], ["AM", "Amazonas"], ["BA", "Bahia"], ["CE", "Ceará"], ["DF", "Distrito Federal"], ["ES", "Espírito Santo"], ["GO", "Goiás"], ["MA", "Maranhão"], ["MT", "Mato Grosso"], ["MS", "Mato Grosso do Sul"], ["MG", "Minas Gerais"], ["PA", "Pará"], ["PB", "Paraíba"], ["PR", "Paraná"], ["PE", "Pernambuco"], ["PI", "Piauí"], ["RJ", "Rio de Janeiro"], ["RN", "Rio Grande do Norte"], ["RS", "Rio Grande do Sul"], ["RO", "Rondônia"], ["RR", "Roraima"], ["SC", "Santa Catarina"], ["SP", "São Paulo"], ["SE", "Sergipe"], ["TO", "Tocantins"],
] as const;

export type DemoProspectingResult = {
  name: string; phone: string; whatsapp?: string; instagram?: string; website?: string; googleMapsUrl?: string; linkedinUrl?: string; sourceKey: ProspectingChannel; opportunity: "alta" | "media" | "baixa"; notes: string;
};

export function filterResultsWithoutWebsite<T extends { website?: string | null }>(results: T[]): T[] {
  return results.filter(result => !result.website?.trim());
}

export function createDemoProspectingResults(segment: string, city: string, channels: ProspectingChannel[]): DemoProspectingResult[] {
  const selected = channels.length ? channels : ["google_maps"] as ProspectingChannel[];
  const source = (index: number) => selected[index % selected.length];
  return [
    { name: `Estúdio Horizonte — demonstração`, phone: "(11) 4000-1001", whatsapp: "11990001001", instagram: "@estudiohorizonte_demo", googleMapsUrl: `Estúdio Horizonte ${city}`, sourceKey: source(0), opportunity: "alta", notes: `Resultado demonstrativo para ${segment}. Perfil sem site identificado.` },
    { name: `Casa Aurora — demonstração`, phone: "(11) 4000-1002", instagram: "@casaaurora_demo", website: "https://exemplo.invalid/casa-aurora", googleMapsUrl: `Casa Aurora ${city}`, sourceKey: source(1), opportunity: "media", notes: `Resultado demonstrativo para ${segment}. Presença visual ativa.` },
    { name: `Ateliê Vereda — demonstração`, phone: "(11) 4000-1003", whatsapp: "11990001003", googleMapsUrl: `Ateliê Vereda ${city}`, linkedinUrl: "https://exemplo.invalid/atelie-vereda", sourceKey: source(2), opportunity: "alta", notes: `Resultado demonstrativo para ${segment}. Canal de contato disponível.` },
    { name: `Oficina Central — demonstração`, phone: "(11) 4000-1004", website: "https://exemplo.invalid/oficina-central", sourceKey: source(3), opportunity: "baixa", notes: `Resultado demonstrativo para ${segment}. Dados ilustrativos para testar a importação.` },
  ];
}
