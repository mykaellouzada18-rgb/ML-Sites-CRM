import { describe, expect, it } from "vitest";
import { PIPELINE_STAGES, STAGE_META, openPipelineStages } from "../shared/crm";
import { decideProspectingImport, findImportedCompanyDuplicate, mapProspectingResultForCompany, removalGuard, stageNotificationTitle } from "../shared/crm-rules";
import { buildFollowUpNotifications, calculateCommercialMetrics } from "../shared/crm-metrics";

describe("domínio do pipeline comercial", () => {
  it("mantém todas as etapas com metadados de interface", () => {
    expect(PIPELINE_STAGES).toHaveLength(9);
    expect(PIPELINE_STAGES.every(stage => Boolean(STAGE_META[stage]?.label))).toBe(true);
  });

  it("não trata negócios ganhos ou perdidos como oportunidades abertas", () => {
    expect(openPipelineStages).not.toContain("ganho");
    expect(openPipelineStages).not.toContain("perdido");
    expect(openPipelineStages).toHaveLength(7);
  });

  it("protege empresas e fontes quando ainda existem vínculos comerciais", () => {
    expect(removalGuard("empresa", 0)).toEqual({ allowed: true });
    expect(removalGuard("fonte", 0)).toEqual({ allowed: true });
    expect(removalGuard("empresa", 2)).toMatchObject({ allowed: false, message: expect.stringContaining("oportunidades") });
    expect(removalGuard("fonte", 1)).toMatchObject({ allowed: false, message: expect.stringContaining("empresas") });
  });

  it("identifica as transições do pipeline que devem gerar avisos internos", () => {
    expect(stageNotificationTitle("qualificado")).toBe("Lead qualificado");
    expect(stageNotificationTitle("proposta_enviada")).toBe("Proposta enviada");
    expect(stageNotificationTitle("ganho")).toBe("Lead ganho");
    expect(stageNotificationTitle("novo")).toBeNull();
  });

  it("calcula valores, conversão e composição do pipeline com consistência", () => {
    const metrics = calculateCommercialMetrics([
      { stage: "novo", potentialValue: "2000.00" },
      { stage: "negociacao", potentialValue: "5000.00" },
      { stage: "ganho", potentialValue: "8000.00", closedValue: "7200.00" },
      { stage: "perdido", potentialValue: "3000.00" },
    ]);
    expect(metrics.totalPotential).toBe(7000);
    expect(metrics.totalSold).toBe(7200);
    expect(metrics.conversionRate).toBe(25);
    expect(metrics.openDeals).toBe(2);
    expect(metrics.stageSummary.find(item => item.stage === "negociacao")).toMatchObject({ count: 1, value: 5000 });
  });

  it("cria avisos para acompanhamentos próximos ou atrasados sem duplicar no mesmo dia", () => {
    const now = new Date("2026-08-25T12:00:00.000Z");
    const result = buildFollowUpNotifications([
      { id: 1, nextFollowUpAt: new Date("2026-08-25T10:00:00.000Z") },
      { id: 2, nextFollowUpAt: new Date("2026-08-26T09:00:00.000Z") },
      { id: 3, nextFollowUpAt: null },
    ], new Set(["2-follow_up_due"]), now);
    expect(result).toEqual([{ opportunityId: 1, kind: "follow_up_overdue" }]);
  });

  it("deduplica importações Google por Place ID, telefone normalizado ou nome normalizado", () => {
    const existing = [{ id: 1, name: "Salão São José", phone: "+55 (17) 99999-0000", googlePlaceId: "ChIJ-place" }];
    expect(findImportedCompanyDuplicate({ name: "Outro salão", providerPlaceId: "ChIJ-place" }, existing)?.id).toBe(1);
    expect(findImportedCompanyDuplicate({ name: "Outro salão", phone: "17 99999-0000" }, existing)?.id).toBe(1);
    expect(findImportedCompanyDuplicate({ name: "Salao Sao Jose" }, existing)?.id).toBe(1);
  });

  it("preserva endereço e identificador Google Places quando o resultado real é importado", () => {
    expect(mapProspectingResultForCompany({ provider: "google_places", providerPlaceId: "ChIJ-real", address: "Rua Exemplo, 123" })).toEqual({
      address: "Rua Exemplo, 123",
      googlePlaceId: "ChIJ-real",
      notes: "Importado da Central de Prospecção via Google Maps.",
    });
  });

  it("decide a importação Google completa, incluindo criação e bloqueio de reimportação", () => {
    const realResult = { name: "Empresa Google", phone: "(17) 99999-0000", provider: "google_places", providerPlaceId: "ChIJ-real", address: "Rua Exemplo, 123", importedCompanyId: null };
    expect(decideProspectingImport(realResult, [])).toMatchObject({ action: "create", metadata: { googlePlaceId: "ChIJ-real", address: "Rua Exemplo, 123" } });
    expect(decideProspectingImport({ ...realResult, importedCompanyId: 99 }, [])).toEqual({ action: "skip", reason: "already_imported", companyId: 99 });
    expect(decideProspectingImport(realResult, [{ id: 7, name: "Outra", googlePlaceId: "ChIJ-real" }])).toEqual({ action: "skip", reason: "duplicate", companyId: 7 });
  });
});
