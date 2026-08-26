export const MANUAL_WHATSAPP_MESSAGE = `Boa tarde

Vi o perfil de vocês. O agendamento é feito pelo WhatsApp ou vocês usam agenda online?

na verdade eu faço aplicativo e sites profissionais para empresas e negocios locais, para captar mais cliente e deixar mais prático na hora dos agendamentos, posso te mostrar uma demonstração?`;

export function normalizeWhatsAppRecipient(value: string | null | undefined) {
  const digits = value?.replace(/\D/g, "") ?? "";
  if (!digits) return null;
  const withCountryCode = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  return /^\d{12,15}$/.test(withCountryCode) ? withCountryCode : null;
}

export function buildManualWhatsAppUrl(value: string | null | undefined) {
  const recipient = normalizeWhatsAppRecipient(value);
  return recipient ? `https://wa.me/${recipient}?text=${encodeURIComponent(MANUAL_WHATSAPP_MESSAGE)}` : null;
}
