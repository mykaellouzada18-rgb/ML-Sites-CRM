import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const project = resolve(import.meta.dirname, "..");
const source = (file: string) => readFileSync(resolve(project, file), "utf8");

describe("controles críticos e acessibilidade básica", () => {
  const globalStyles = source("client/src/index.css");
  const layout = source("client/src/components/DashboardLayout.tsx");
  const newLeadDialog = source("client/src/components/NewLeadDialog.tsx");
  const detailSheet = source("client/src/components/LeadDetailSheet.tsx");
  const companyDetailSheet = source("client/src/components/CompanyDetailSheet.tsx");
  const pipeline = source("client/src/pages/Pipeline.tsx");

  it("preserva foco visível e nomes acessíveis nos controles compactos", () => {
    expect(globalStyles).toContain(":focus-visible");
    expect(layout).toContain('aria-label="Abrir notificações"');
    expect(layout).toContain('aria-label="Toggle navigation"');
  });

  it("mantém a navegação lateral na ordem do funil comercial e vinculada à rota ativa", () => {
    const labels = ["Visão geral", "Prospecção", "Empresas", "Pipeline", "Atividades", "Configurações"];
    const positions = labels.map(label => layout.indexOf(`label: "${label}"`));
    expect(positions.every((position, index) => position > (positions[index - 1] ?? -1))).toBe(true);
    expect(layout).toContain("location === item.path");
  });

  it("mantém rótulos e ações nos formulários comerciais principais", () => {
    expect(newLeadDialog).toContain("Nome da empresa");
    expect(newLeadDialog).toContain("Fonte da prospecção");
    expect(newLeadDialog).toContain("createLead.mutate");
    expect(detailSheet).toContain("Registrar interação");
    expect(detailSheet).toContain("Salvar comercial");
    expect(detailSheet).toContain("Adicionar contato");
  });

  it("mantém o modal Nova oportunidade organizado e preparado para canais automáticos", () => {
    expect(newLeadDialog).toContain("Dados da empresa");
    expect(newLeadDialog).toContain("Contatos e presença digital");
    expect(newLeadDialog).toContain("Comercial");
    expect(newLeadDialog).toContain("Observações");
    ["WhatsApp", "Instagram", "Site", "Google Maps", "LinkedIn"].forEach(label => expect(newLeadDialog).toContain(label));
    expect(newLeadDialog).toContain("sm:grid-cols-2");
    expect(newLeadDialog).toContain("googleMapsUrl: form.googleMapsUrl");
    expect(newLeadDialog).toContain("linkedinUrl: form.linkedinUrl");
    expect(newLeadDialog).toContain('get("modal") === "new-opportunity"');
  });

  it("mantém o Pipeline reduzido a ações manuais e cinco estágios visíveis", () => {
    expect(pipeline).toContain("move.mutate");
    expect(pipeline).toContain("onClick={() => onOpen(lead.id)}");
    expect(pipeline).toContain("<CompanyDetailSheet id={selectedId}");
    expect(pipeline).toContain("COMPANY_STAGES");
    expect(pipeline).toContain("buildProspectingWhatsAppUrl");
    expect(pipeline).not.toContain("potentialValue");
    expect(pipeline).not.toContain("nextFollowUp");
    expect(pipeline).not.toContain("automationTasks");
  });

  it("mantém título acessível mesmo quando a ficha de oportunidade está indisponível", () => {
    expect(detailSheet).toContain("Oportunidade indisponível");
    expect(detailSheet).toContain("Carregando oportunidade");
    expect(detailSheet).toContain("Os dados da oportunidade selecionada estão sendo carregados");
    expect(detailSheet).toContain("SheetHeader className=\"sr-only\"");
    expect(detailSheet).toContain("A oportunidade selecionada não foi encontrada");
  });

  it("mantém no painel detalhado as seções e ações comerciais solicitadas", () => {
    ["Contatos e presença digital", "Informações comerciais", "Qualificação do lead", "Histórico de interações", "Próximo contato", "Registrar interação"].forEach(label => expect(detailSheet).toContain(label));
    expect(detailSheet).toContain("ACTIVITY_CHANNELS");
    expect(detailSheet).toContain("INTERACTION_TYPES");
    expect(detailSheet).toContain("nextFollowUpNote");
    expect(detailSheet).toContain("Salvar próximo contato");
    expect(detailSheet).toContain("updateLead.mutate({ id: lead.id, stage: next");
  });

  it("mantém a qualificação completa no painel comercial e a prioridade compacta na lista de Empresas", () => {
    ["Pontuação atual", "Dados pendentes", "Completar qualificação", "qualification-form", "role=\"progressbar\""].forEach(label => expect(detailSheet).toContain(label));
    expect(detailSheet).not.toContain("Por que este lead é prioritário?");
    const leads = source("client/src/pages/Leads.tsx");
    expect(leads).toContain("Prioridade");
    expect(leads).toContain("PriorityPill");
    expect(leads).not.toContain("factor.label");
  });

  it("remove alertas e automações da visualização de Atividades", () => {
    const activities = source("client/src/pages/Activities.tsx");
    ["Atividades registradas", "Registrar atividade", "Buscar empresa", "Todos os tipos"].forEach(label => expect(activities).toContain(label));
    ["Acompanhamento automático", "Central de avisos", "overview?.alerts", "automationTasks", "Próximas ações"].forEach(label => expect(activities).not.toContain(label));
  });

  it("deixa o fluxo futuro de WhatsApp visível sem expor uma ação de envio nesta etapa", () => {
    expect(detailSheet).toContain("WhatsApp Business Platform");
    expect(detailSheet).toContain("Fluxo futuro do bot");
    expect(detailSheet).toContain("não há credenciais da Meta, chamada externa ou disparo de WhatsApp");
    expect(detailSheet).toContain("Aguardar resposta; não negociar nem continuar a conversa.");
    expect(detailSheet).not.toContain("Enviar pelo WhatsApp");
  });

  it("mantém o contato por WhatsApp sob ação manual e exige confirmação antes de excluir a empresa", () => {
    expect(detailSheet).toContain("Enviar WhatsApp");
    expect(detailSheet).toContain("O CRM apenas abre a conversa com o texto preenchido.");
    expect(detailSheet).toContain("não registra contato realizado automaticamente");
    expect(detailSheet).toContain("Excluir esta empresa?");
    expect(detailSheet).toContain("Deseja realmente continuar?");
    expect(detailSheet).toContain("AlertDialogCancel");
  });

  it("mantém a aba Empresas enxuta, com exclusão apenas na lista e ficha compacta", () => {
    const leads = source("client/src/pages/Leads.tsx");
    ["Buscar empresa", "Todas as etapas", "Todas as fontes", "Excluir empresas", "Selecionar todas", "WhatsApp", "Próximo contato", "Detalhes"].forEach(label => expect(leads).toContain(label));
    expect(leads).not.toContain("Potencial");
    ["Etapa atual", "Prioridade", "WhatsApp", "Instagram", "Site", "Google Maps", "Próximo contato"].forEach(label => expect(companyDetailSheet).toContain(label));
    expect(companyDetailSheet).not.toContain("Excluir empresa");
    expect(companyDetailSheet).not.toContain("Histórico de interações");
  });

  it("mantém a Central de Prospecção objetiva, acessível e voltada à ação manual", () => {
    const prospecting = source("client/src/pages/Prospecting.tsx");
    ["Central de Prospecção", "Buscar empresas", "O que? Ex: restaurantes, dentistas, mercados", "Onde? Ex: Curitiba, Londres", "Selecionar todos", "Salvar", "Instagram indisponível", "WhatsApp indisponível"].forEach(label => expect(prospecting).toContain(label));
    expect(prospecting).toContain("target=\"_blank\"");
    expect(prospecting).not.toContain("Priorizar empresas sem site");
    expect(prospecting).not.toContain("Histórico de pesquisas");
  });

  it("mantém o histórico cronológico manual com filtros essenciais", () => {
    const activities = source("client/src/pages/Activities.tsx");
    ["MANUAL_TYPES", "isDisplayedManualActivity", "WhatsApp", "Instagram", "Observação", "Mudança de etapa", "Data inicial", "Data final", "origin === \"manual\""].forEach(label => expect(activities).toContain(label));
    ["Próximas ações", "Responsável", "Registrar interação", "ACTIVITY_ORIGIN_LABELS"].forEach(label => expect(activities).not.toContain(label));
  });

  it("mantém a Visão Geral restrita ao resumo comercial manual", () => {
    const dashboard = source("client/src/pages/Dashboard.tsx");
    const companyStages = source("shared/company-stage.ts");
    ["Visão geral", "Acompanhe rapidamente suas empresas e oportunidades.", "Nova empresa", "Empresas", "COMPANY_STAGE_LABELS", "Atividades recentes", "Atenção", "Ações rápidas", "Prospectar empresas", "Ver empresas", "Ver Pipeline"].forEach(label => expect(dashboard).toContain(label));
    ["Conversa iniciada", "Interessado", "Ganho", "Perdido"].forEach(label => expect(companyStages).toContain(label));
    ["Valor em negociação", "Valor vendido", "Conversão comercial", "Cadência", "Próximas ações", "Alertas de acompanhamento", "automationAlerts", "upcomingFollowUps", "formatCurrency"].forEach(label => expect(dashboard).not.toContain(label));
  });
});
