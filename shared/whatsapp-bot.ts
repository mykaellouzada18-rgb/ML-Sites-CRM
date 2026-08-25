import type { PipelineStage } from "./crm";

export const WHATSAPP_BOT_STATES = ["ready_initial", "blocked_no_number", "awaiting_response", "human_handoff", "declined"] as const;
export type WhatsAppBotState = (typeof WHATSAPP_BOT_STATES)[number];

export function initialWhatsAppBotState(phone: string | null | undefined): WhatsAppBotState {
  return phone?.replace(/\D/g, "").length ? "ready_initial" : "blocked_no_number";
}

export function futureBotOutcome(outcome: "interest" | "decline" | "no_response") {
  const result: Record<typeof outcome, { state: WhatsAppBotState; stage: PipelineStage; transfersToHuman: boolean; closesConversation: boolean }> = {
    interest: { state: "human_handoff", stage: "interessado", transfersToHuman: true, closesConversation: true },
    decline: { state: "declined", stage: "perdido", transfersToHuman: false, closesConversation: true },
    no_response: { state: "awaiting_response", stage: "aguardando_resposta", transfersToHuman: false, closesConversation: false },
  };
  return result[outcome];
}

export const WHATSAPP_BOT_POLICY = "O bot poderá enviar somente a primeira mensagem aprovada, depois aguardará resposta; não negociará, não enviará preços e não continuará a conversa.";
