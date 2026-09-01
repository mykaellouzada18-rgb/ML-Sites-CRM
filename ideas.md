# Direção visual — Advocacia Duarte

## Três direções possíveis

### Abordagem 1 — Editorial de Gabinete
**Introdução:** Uma linguagem de revista jurídica contemporânea: marinho quase preto, dourado envelhecido, serifas com contraste e uma composição assimétrica que valoriza pausas, respiro e autoridade silenciosa.

**Probabilidade:** 0.07

### Abordagem 2 — Arquivo Atlântico
**Introdução:** Um universo mais táctil e documental, inspirado em papel algodão, carimbos, arquivos e luz lateral de biblioteca; acolhedor, material e com tom institucional mais próximo.

**Probabilidade:** 0.03

### Abordagem 3 — Linha de Prumo
**Introdução:** Uma direção minimalista e arquitetônica, construída com eixos verticais, linhas de precisão e contrastes quase monocromáticos; transmite rigor, ordem e clareza.

**Probabilidade:** 0.09

## Abordagem escolhida — Editorial de Gabinete

### Design Movement
Editorial contemporâneo com influência de modernismo suíço e direção de arte de revistas de arquitetura, traduzido para o contexto jurídico com um repertório mais sóbrio e humano.

### Core Principles
- **Autoridade sem ostentação:** a confiança nasce do espaço negativo, da hierarquia tipográfica e da precisão dos detalhes.
- **Ritmo editorial:** cada seção tem uma cadência própria, com alinhamentos deslocados, colunas estreitas e pausas visuais.
- **Materialidade discreta:** dourado fosco, linhas finas, textura granulada e superfícies profundas substituem efeitos brilhantes ou gradientes chamativos.
- **Proximidade com rigor:** imagens e textos devem parecer observados e reais, sem promessas inventadas, exageros ou linguagem publicitária vazia.

### Color Philosophy
O marinho quase preto funciona como uma sala de reunião silenciosa: concentra, protege e sustenta a leitura. O dourado é um sinal de orientação — usado em fios, números e estados de interação, nunca como preenchimento decorativo excessivo. O branco quente reduz a dureza do contraste e introduz uma camada humana, como papel de alta gramatura sob luz baixa.

### Layout Paradigm
A estrutura segue uma fita vertical com margens generosas e blocos deslocados do centro. Hero e CTA trabalham com enquadramento cinematográfico; a apresentação usa uma divisão 5/7; a área de atuação alterna uma coluna de introdução com uma grade arejada; a seção pessoal usa uma imagem em moldura sobreposta a uma faixa de texto, evitando repetir o primeiro layout.

### Signature Elements
- **Fio de ouro:** linhas horizontais de 1px que crescem ou guiam o olhar entre rótulos e conteúdos.
- **Numeração de arquivo:** índices grandes e discretos (01, 02, 03) para criar ritmo editorial sem inventar métricas.
- **Moldura de gabinete:** bordas internas, recortes verticais e pequenos marcadores de canto que lembram uma prancha de arquitetura.

### Interaction Philosophy
As interações são calmas e responsivas. Links revelam a linha dourada ao passar o cursor; cards avançam poucos pixels e iluminam apenas a borda; o menu mobile se abre como uma folha de papel sobre o conteúdo. O foco de teclado permanece visível, e nenhuma interação depende apenas de cor ou movimento.

### Animation
- Entrada do hero em sequência: máscara/overlay, assinatura, título por linhas, depois CTAs.
- Apresentação em compasso alternado: fotografia desloca-se poucos pixels pela esquerda, texto entra depois pela direita, e o fio dourado cresce por último.
- Cards entram em stagger de 80ms, com `power3.out`, sem bounce ou escala agressiva.
- Seção pessoal usa `translateY` entre -10px e 10px na imagem, apenas em ponteiros finos e em desktop; no mobile o efeito é reduzido.
- Toda animação não essencial é bloqueada em `prefers-reduced-motion: reduce`.

### Typography System
- **Títulos:** Cormorant Garamond, com contraste entre 400 e 500, `letter-spacing` levemente negativo e itálico reservado para palavras-chave humanas.
- **Interface e corpo:** Manrope, pesos 400–700, com caixa alta espaçada para rótulos e CTAs.
- **Hierarquia:** títulos de seção entre 3.5rem e 6rem em desktop; corpo entre 1rem e 1.15rem; labels entre 0.65rem e 0.75rem com tracking amplo.

### Brand Essence
**Posicionamento:** Uma advocacia de presença próxima e atuação ampla para quem precisa atravessar decisões jurídicas com clareza, cuidado e firmeza.

**Personalidade:** sóbria, atenta, resolutiva.

### Brand Voice
Headlines curtas, seguras e com espaço para respirar. CTAs são convites diretos, não frases de pressão; microcopy é informativa, humana e nunca promete resultado.

**Exemplo 1:** “Direito com clareza para decisões que importam.”

**Exemplo 2:** “Converse com a Advocacia Duarte.”

### Wordmark & Logo
O wordmark deve combinar “ADVOCACIA” em Manrope com tracking amplo e “DUARTE” em Cormorant Garamond, criando contraste de ofício e assinatura. O símbolo é uma balança dourada geométrica, sem texto, aplicada em tamanho visível no topo e no rodapé; na ausência do arquivo original fornecido, usar um símbolo vetorial de linhas finas como fallback visual sem simular uma marca oficial.

### Signature Brand Color
**Dourado Duarte — `#C6A46A`**. Um dourado fosco, levemente quente e com baixa saturação, escolhido para parecer metal escovado sob luz lateral — reconhecível, sério e fácil de dosar.

## Restrições de conteúdo

O prompt não trouxe os arquivos de logo, vídeo ou fotografias citados como fornecidos anteriormente. Portanto, a implementação mantém pontos de entrada claros para esses assets e usa imagens atmosféricas não-identitárias como fallback, sem fabricar retratos do Dr. Uederson Duarte, depoimentos, credenciais ou qualquer outra informação não fornecida.

## Style Decisions

- **O dourado Duarte é acento, não superfície dominante:** regras, numeração, símbolos, itálicos e ações primárias recebem o dourado; as grandes áreas permanecem em marinho ou papel.
- **A voz é sóbria e precisa:** a cópia evita promessas de resolução ou cobertura universal e prefere clareza, escuta, responsabilidade, estratégia e conversa inicial. O depoimento institucional fornecido no prompt permanece literal, tratado como texto autorizado.
- **Atuação como arquivo editorial:** a seção de áreas usa números, linhas e larguras assimétricas para organizar a leitura, sem parecer uma grade uniforme de serviços.
- **Presença profissional sem fabricar biografia:** a seção pessoal usa apenas nome e registro fornecidos, com sinais visuais de arquivo e atendimento, enquanto aguarda o retrato real do projeto.
