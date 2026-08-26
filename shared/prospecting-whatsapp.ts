export const PROSPECTING_WHATSAPP_MESSAGE = `Opa, tudo bem?

Vi o perfil de vocês. O agendamento é feito pelo WhatsApp ou vocês usam agenda online?

Na verdade, eu faço aplicativos e sites profissionais para empresas e negócios locais, para captar mais clientes e deixar mais prático na hora dos agendamentos. Posso te mostrar uma demonstração?`;

export function normalizeProspectingWhatsAppRecipient(value: string | null | undefined) {
  const digits = value?.replace(/\D/g, "") ?? "";
  if (!digits) return null;
  const withCountryCode = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  return /^\d{12,15}$/.test(withCountryCode) ? withCountryCode : null;
}

export function buildProspectingWhatsAppUrl(value: string | null | undefined) {
  const recipient = normalizeProspectingWhatsAppRecipient(value);
  return recipient ? `https://wa.me/${recipient}?text=${encodeURIComponent(PROSPECTING_WHATSAPP_MESSAGE)}` : null;
}
