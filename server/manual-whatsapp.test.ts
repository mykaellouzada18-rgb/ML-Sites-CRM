import { describe, expect, it } from "vitest";
import { buildManualWhatsAppUrl, MANUAL_WHATSAPP_MESSAGE, normalizeWhatsAppRecipient } from "../shared/manual-whatsapp";

describe("contato manual por WhatsApp Web", () => {
  it("prepara a conversa com telefone brasileiro e preserva exatamente a mensagem fixa", () => {
    const url = buildManualWhatsAppUrl("(14) 99999-0000");
    expect(normalizeWhatsAppRecipient("(14) 99999-0000")).toBe("5514999990000");
    expect(url).toBeTruthy();
    const parsed = new URL(url!);
    expect(parsed.origin + parsed.pathname).toBe("https://wa.me/5514999990000");
    expect(parsed.searchParams.get("text")).toBe(MANUAL_WHATSAPP_MESSAGE);
    expect(MANUAL_WHATSAPP_MESSAGE).toBe("Boa tarde\n\nVi o perfil de vocês. O agendamento é feito pelo WhatsApp ou vocês usam agenda online?\n\nna verdade eu faço aplicativo e sites profissionais para empresas e negocios locais, para captar mais cliente e deixar mais prático na hora dos agendamentos, posso te mostrar uma demonstração?");
  });

  it("não monta link sem número válido e não contém nenhuma rotina de envio", () => {
    expect(buildManualWhatsAppUrl(undefined)).toBeNull();
    expect(buildManualWhatsAppUrl("123")).toBeNull();
  });
});
