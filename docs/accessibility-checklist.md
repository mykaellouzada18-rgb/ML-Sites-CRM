# Auditoria básica de acessibilidade — ML Sites CRM

**Data de verificação:** 25 de agosto de 2026

| Critério | Evidência de implementação | Resultado |
|---|---|---|
| Navegação por teclado | Botões, links, campos e componentes de seleção são controles nativos ou componentes acessíveis da biblioteca de interface. | Conforme |
| Foco visível | A folha global define `:focus-visible` com contorno dourado de alto contraste e deslocamento de 3 px. | Conforme |
| Nomes acessíveis | Ações com texto mantêm o próprio nome visível; o botão compacto de notificações possui `aria-label="Abrir notificações"`. | Conforme |
| Rótulos de formulário | Os campos de oportunidade, empresa, contato e fonte usam componentes `Label` associados a controles de entrada. | Conforme |
| Hierarquia de conteúdo | As telas utilizam títulos de página, títulos de seção e agrupamentos semânticos de dados. | Conforme |
| Contraste | O tema usa texto marfim/cinza-claro sobre superfícies quase pretas; as ações primárias usam dourado escuro com texto quase preto. | Revisado visualmente |
| Layout responsivo | As telas principais foram revisadas em 1440 px e 390 px; a lista de empresas tem visualização própria em dispositivos móveis. | Conforme |

## Limite da verificação

Esta revisão cobre os controles e fluxos implementados no CRM. Antes de uma entrega pública com requisitos de conformidade formal, recomenda-se uma auditoria automatizada com ferramenta de acessibilidade e testes com leitores de tela.
