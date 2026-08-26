import { describe, expect, it } from "vitest";
import { COMPANY_STAGES, toCompanyStage, toPipelineStage } from "../shared/company-stage";

describe("etapas compactas da aba Empresas", () => {
  it("mantém somente cinco opções visíveis e agrupa etapas intermediárias como conversa iniciada", () => {
    expect(COMPANY_STAGES).toEqual(["novo", "conversa_iniciada", "interessado", "ganho", "perdido"]);
    ["contato_inicial", "aguardando_resposta", "qualificado", "negociacao", "proposta_enviada"].forEach(stage => expect(toCompanyStage(stage as never)).toBe("conversa_iniciada"));
    expect(toCompanyStage("novo")).toBe("novo");
    expect(toCompanyStage("interessado")).toBe("interessado");
  });

  it("atualiza a conversa iniciada para a etapa canônica sem apagar as demais etapas legadas", () => {
    expect(toPipelineStage("conversa_iniciada")).toBe("contato_inicial");
    expect(toPipelineStage("ganho")).toBe("ganho");
    expect(toPipelineStage("perdido")).toBe("perdido");
  });
});
