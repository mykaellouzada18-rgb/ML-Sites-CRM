# Preparação de credenciais — WhatsApp Business Platform

Esta etapa não realiza chamadas para a Meta, não cria webhook e não envia mensagens. O documento registra somente os dados que serão necessários quando a integração oficial for ativada.

| Variável futura | Origem na Meta | Uso futuro | Classificação |
| --- | --- | --- | --- |
| `META_WHATSAPP_ACCESS_TOKEN` | Token permanente de um usuário de sistema no Meta Business Settings | Autorizar chamadas server-side à Cloud API | Segredo |
| `META_WHATSAPP_PHONE_NUMBER_ID` | App Dashboard → WhatsApp → API Setup | Identificar o número comercial remetente nas chamadas de mensagens | Identificador servidor |
| `META_WHATSAPP_BUSINESS_ACCOUNT_ID` | App Dashboard → WhatsApp → API Setup | Identificar a conta comercial do WhatsApp e validar a configuração | Identificador servidor |
| `META_APP_SECRET` | App Dashboard → Settings → Basic | Validar a assinatura HMAC-SHA256 de futuros webhooks | Segredo |
| `META_WHATSAPP_WEBHOOK_VERIFY_TOKEN` | Valor aleatório definido pelo proprietário | Validar o desafio GET de um futuro endpoint de webhook | Segredo |
| `META_APP_ID` | App Dashboard → Settings → Basic | Referência operacional da aplicação da Meta | Identificador servidor |

O token permanente deve ser emitido para um usuário de sistema com as permissões `business_management`, `whatsapp_business_messaging` e `whatsapp_business_management`. O número comercial precisa estar registrado e com status `CONNECTED` para envio e recebimento. Webhooks futuros deverão usar HTTPS com certificado válido, validar o token de verificação no GET e a assinatura `X-Hub-Signature-256` com o App Secret no POST.

## Fontes oficiais

- [WhatsApp Cloud API Get Started](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started)
- [Business phone numbers](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/phone-numbers)
- [Create a webhook endpoint](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint/)
- [Webhooks overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview)
