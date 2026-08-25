import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { META_WHATSAPP_REQUIRED_ENV, getMetaWhatsAppConfigurationStatus } from "./integrations/whatsappBusinessConfig";

const project = resolve(import.meta.dirname, "..");

describe("preparação segura da WhatsApp Business Platform", () => {
  it("declara os identificadores e segredos oficiais sem considerá-los configurados antes do fornecimento do proprietário", () => {
    expect(META_WHATSAPP_REQUIRED_ENV).toEqual([
      "META_WHATSAPP_ACCESS_TOKEN",
      "META_WHATSAPP_PHONE_NUMBER_ID",
      "META_WHATSAPP_BUSINESS_ACCOUNT_ID",
      "META_APP_ID",
      "META_APP_SECRET",
      "META_WHATSAPP_WEBHOOK_VERIFY_TOKEN",
    ]);
    expect(getMetaWhatsAppConfigurationStatus()).toMatchObject({ isReady: false, configured: {
      META_WHATSAPP_ACCESS_TOKEN: false,
      META_WHATSAPP_PHONE_NUMBER_ID: false,
      META_WHATSAPP_BUSINESS_ACCOUNT_ID: false,
      META_APP_ID: false,
      META_APP_SECRET: false,
      META_WHATSAPP_WEBHOOK_VERIFY_TOKEN: false,
    } });
  });

  it("mantém a preparação no servidor e não cria envio, requisição externa ou endpoint de webhook", () => {
    const integration = readFileSync(resolve(project, "server/integrations/whatsappBusinessConfig.ts"), "utf8");
    const frontend = readFileSync(resolve(project, "client/src/components/LeadDetailSheet.tsx"), "utf8");
    expect(integration).toContain('import { ENV } from "../_core/env"');
    expect(integration).not.toMatch(/fetch\(|axios|graph\.facebook\.com|app\.(get|post)\(/i);
    expect(frontend).not.toContain("META_WHATSAPP_ACCESS_TOKEN");
    expect(frontend).not.toContain("META_APP_SECRET");
  });
});
