# Arquitetura do CRM ML Sites

O MVP organiza a operação comercial em torno de uma empresa e de suas oportunidades. Cada empresa pode ter vários contatos, enquanto cada oportunidade acompanha uma etapa de vendas, valores, qualificação, atividades e uma data de próximo acompanhamento. Todas as entidades são vinculadas ao usuário autenticado, permitindo evolução posterior para equipes, permissões e integrações sem alterar a estrutura central.

| Domínio | Responsabilidade no MVP | Preparação para evolução |
| --- | --- | --- |
| Empresas e contatos | Centralizar dados de prospecção e interlocutores. | Fontes externas podem criar ou atualizar empresas e contatos de forma idempotente. |
| Oportunidades | Controlar etapa, valores e interesse comercial. | Integrações podem anexar identificadores externos e eventos de mudança de etapa. |
| Atividades | Registrar contatos, observações e resultados. | Mensagens e eventos recebidos poderão ser importados como atividades. |
| Qualificação | Consolidar necessidade, orçamento e nível de interesse. | Um qualificador automatizado poderá atualizar os mesmos campos com rastreabilidade. |
| Notificações | Exibir avisos internos relacionados a ações comerciais. | Canais externos poderão usar a mesma entidade de notificação e preferências. |
| Configurações e integrações | Guardar fontes e parâmetros de automação. | Credenciais e conexões externas permanecerão isoladas da camada comercial. |

## Pipeline comercial

As oportunidades usam as etapas **Novo**, **Contato inicial**, **Aguardando resposta**, **Interessado**, **Qualificado**, **Negociação**, **Proposta enviada**, **Ganho** e **Perdido**. As etapas e os valores são a fonte única para os indicadores do painel.

## Avisos de acompanhamento

O sistema cria notificações internas para acompanhamentos próximos ou vencidos sem disparar mensagens por WhatsApp, Instagram ou outros canais. O fluxo é determinístico: uma verificação percorre oportunidades abertas com próximo acompanhamento definido, evita duplicações por dia e registra uma notificação vinculada à oportunidade. A interface também permite visualizar e atualizar essas notificações durante o uso normal.

| Alternativa | Contrapartidas | Custo | Complexidade de configuração |
| --- | --- | --- | --- |
| Verificação automática em segundo plano, a cada intervalo definido | Gera avisos mesmo com o CRM fechado; requer publicar o sistema uma vez para ativação. | Sem custo por execução da regra. | Moderada, feita após a primeira publicação. |
| Verificação ao abrir ou atualizar o CRM | Não exige ativação adicional, mas só atualiza os avisos quando alguém usa o sistema. | Sem custo adicional. | Baixa. |

O MVP implementará a segunda alternativa como proteção imediata e deixará pronto o endpoint seguro para a primeira alternativa. Depois da publicação, o agendamento em segundo plano poderá ser ativado para concluir os avisos automáticos contínuos.
