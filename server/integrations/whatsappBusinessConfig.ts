import { ENV } from "../_core/env";

export const META_WHATSAPP_REQUIRED_ENV = [
  "META_WHATSAPP_ACCESS_TOKEN",
  "META_WHATSAPP_PHONE_NUMBER_ID",
  "META_WHATSAPP_BUSINESS_ACCOUNT_ID",
  "META_APP_ID",
  "META_APP_SECRET",
  "META_WHATSAPP_WEBHOOK_VERIFY_TOKEN",
] as const;

export function getMetaWhatsAppConfigurationStatus() {
  const configured = {
    META_WHATSAPP_ACCESS_TOKEN: Boolean(ENV.metaWhatsappAccessToken),
    META_WHATSAPP_PHONE_NUMBER_ID: Boolean(ENV.metaWhatsappPhoneNumberId),
    META_WHATSAPP_BUSINESS_ACCOUNT_ID: Boolean(ENV.metaWhatsappBusinessAccountId),
    META_APP_ID: Boolean(ENV.metaAppId),
    META_APP_SECRET: Boolean(ENV.metaAppSecret),
    META_WHATSAPP_WEBHOOK_VERIFY_TOKEN: Boolean(ENV.metaWhatsappWebhookVerifyToken),
  };
  return { configured, isReady: Object.values(configured).every(Boolean) };
}
