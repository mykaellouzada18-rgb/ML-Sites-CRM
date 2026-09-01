import { describe, expect, it } from "vitest";
import { createDemoProspectingResults, filterResultsWithoutWebsite, PROSPECTING_CHANNEL_LABELS } from "../shared/prospecting";

describe("resultados demonstrativos de prospecção", () => {
  it("gera resultados explicitamente demonstrativos com fontes e sinais de presença digital", () => {
    const results = createDemoProspectingResults("Barbearia", "São José do Rio Preto", ["google_maps", "instagram"]);
    expect(results).toHaveLength(4);
    expect(results.every(result => result.name.includes("demonstração"))).toBe(true);
    expect(results.some(result => !result.website)).toBe(true);
    expect(results.some(result => Boolean(result.whatsapp))).toBe(true);
    expect(results.map(result => result.sourceKey)).toEqual(expect.arrayContaining(["google_maps", "instagram"]));
    expect(PROSPECTING_CHANNEL_LABELS.google_maps).toBe("Google Maps");
  });
});

describe("filtro obrigatório de empresas sem website", () => {
  it("mantém apenas resultados sem website ou com website vazio", () => {
    const results = filterResultsWithoutWebsite([
      { providerPlaceId: "place-without-site", website: undefined },
      { providerPlaceId: "place-with-site", website: "https://example.com" },
      { providerPlaceId: "place-with-blank-site", website: "  " },
    ]);

    expect(results.map(result => result.providerPlaceId)).toEqual([
      "place-without-site",
      "place-with-blank-site",
    ]);
  });
});
