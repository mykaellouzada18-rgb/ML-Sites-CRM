import { describe, expect, it } from "vitest";
import { buildProspectingWhatsAppUrl, PROSPECTING_WHATSAPP_MESSAGE } from "../shared/prospecting-whatsapp";

describe("WhatsApp manual da prospecção", () => {
  it("abre uma conversa com a mensagem fixa solicitada, sem depender do horário", () => {
    const url = buildProspectingWhatsAppUrl("+44 20 3561 6043");
    expect(url).toBeTruthy();
    const parsed = new URL(url!);
    expect(parsed.origin + parsed.pathname).toBe("https://wa.me/442035616043");
    expect(parsed.searchParams.get("text")).toBe(PROSPECTING_WHATSAPP_MESSAGE);
    expect(PROSPECTING_WHATSAPP_MESSAGE).toBe("Opa, tudo bem?\n\nVi o perfil de vocês. O agendamento é feito pelo WhatsApp ou vocês usam agenda online?\n\nNa verdade, eu faço aplicativos e sites profissionais para empresas e negócios locais, para captar mais clientes e deixar mais prático na hora dos agendamentos. Posso te mostrar uma demonstração?");
  });

  it("não cria ação falsa quando o resultado não disponibiliza telefone compatível", () => {
    expect(buildProspectingWhatsAppUrl(null)).toBeNull();
    expect(buildProspectingWhatsAppUrl("123")).toBeNull();
  });
});
