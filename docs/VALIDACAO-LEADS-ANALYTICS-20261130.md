# Validação de leads no mapa e nos relatórios

Data: **30/11/2026**. Escopo: site e painéis de produção **sem a proposta Bubble**, com Firebase mantido como banco. Estado deste registro: **implementação e QA locais, com diagnóstico real de leitura; publicação desta revisão ainda não comprovada**. A consolidação de analytics Node/PHP e o registro da publicação devem ser anexados no fechamento.

## Evidência de origem

| Constatação | Resultado |
| --- | --- |
| Leads existentes encontrados | 201 |
| Datas conhecidas na amostra existente | 27/02/2026 a 27/11/2026 |
| Grupos de cidade/UF declarados | 108 |
| Localização aproximada do visitante nos leads originais | Não registrada |
| Cotações exibidas pelo recorte anterior de 90 dias | 88 |
| Alteração dos registros originais para produzir o mapa | Nenhuma |

O mapa anterior priorizava a localização aproximada do visitante. A localização que existe nos leads é a **informada no formulário**, que responde a outra pergunta. A limitação de período também escondia parte do histórico. Não foi necessário preencher geolocalização retroativa nem alterar os contatos para recuperar sua distribuição declarada.

Os números acima documentam o momento da inspeção; a operação pode receber novos leads depois. Este documento não contém contatos, credenciais, tokens ou uma cópia do banco.

## Comportamento preparado

- Abertura em **Todo o histórico → Cotações → Cidade informada na cotação**.
- Reconciliação de documentos de lead e eventos de envio por identidade ou combinação legada única, sem deduplicar pelo contato pessoal.
- Tabela com busca por cidade/UF/página, origem do registro, ordem cronológica e paginação. Campos ausentes continuam desconhecidos.
- Contato pessoal obtido somente por consulta individual autenticada de administrador; lista estatística e CSV contêm apenas metadados.
- Registros históricos entram nos totais, mapa e série quando há evidência para cada informação. Não recebem duração, rolagem, visita, sessão ou caminho inventados.
- Registros sem data permanecem identificados: no histórico completo entram no total e, se localizados, no mapa; em período delimitado ficam fora dos totais desse período. Não recebem ponto artificial na série.
- Série mensal quando o histórico ultrapassa 90 dias. Datas sem horário são exibidas pelo dia original, sem deslocamento para o dia anterior em São Paulo.
- Coleta de cotação com confirmação HTTP, repetição limitada e identidade estável, para que o mesmo transporte repetido não duplique o lead.
- DNT/GPC bloqueiam comportamento e identificadores. Uma solicitação comercial explícita permanece coletável em modo `lead_only`, sem sessão, visualização, dispositivo ou localização por IP.

## Verificações locais já executadas

| Verificação | Evidência desta etapa |
| --- | --- |
| Renderização, mapa, filtros, paginação, cobertura, CSV, escape de conteúdo e precisão das datas | `node --test tests/admin-analytics.cjs`: 21 testes aprovados. |
| Controller e view PHP reais com DOM local: padrão de histórico, troca de bases, consulta individual, erro de permissão e resposta tardia | `node tests/admin-analytics-leads-dom.mjs`: 33 verificações aprovadas; nenhuma requisição externa ou mutação de produção. |
| Coletor e compatibilidade: privacidade, duração, navegação, deduplicação, confirmação, repetição e saída | `node --test tests/site-analytics.mjs`: 28 testes aprovados. |
| Analytics Node: leitura histórica, coleta, HTTP real local, localização e paridade | 42 testes aprovados, incluindo cinco comparações Node/PHP. TypeScript `--noEmit` aprovado. |
| Analytics PHP nativo | 131 verificações aprovadas. |
| Regressão DOM geral dos painéis | 120 verificações aprovadas. |
| HTTP local, páginas e proteção do pacote | 292 verificações aprovadas, incluindo 251 rotas. |
| Regressão funcional do backend | 111 testes aprovados. |
| QA nativo em Chrome desktop e mobile de 390 × 844 | Histórico, busca sem acento e pontos de cidades conferidos; sem transbordamento horizontal da página. |
| Sintaxe dos arquivos de interface alterados | `node --check` aprovado em `admin.js` e `admin-analytics.js`. |
| Formatação do diff da interface e seus testes | `git diff --check` sem erros. |

Os testes de escrita utilizam fixtures/provedores locais. A inspeção real é de leitura; não foram criados leads de teste no Firebase de produção por essas verificações. Essas contagens são evidências específicas desta etapa, não o total final de toda a suíte do projeto.

A auditoria independente levou a duas correções comprovadas em Node e PHP: um lead órfão com identificadores legados não aumenta sessões/conversão sem observação independente; o detalhe de contato conserva cidade/UF dos aliases legados e interesse quando só há `itemId`. Os testes de regressão dessas correções passaram.

## Contrato e limites relevantes

Consulta padrão: `GET /api/analytics/insights?period=all&geoBasis=lead`. `period=all` é explícito e não combina com datas de início/fim. Os recortes relativos/personalizados mantêm o limite de 90 dias. Contato individual: `GET /api/analytics/lead-records/:id`, protegido para administrador e sem cache. Atualização: `GET /api/analytics/revision`.

Há limite de **20 mil registros por coleção**. O arquivo de leads usa ordem estável pelo identificador para não excluir registros sem data ou com datas em formatos antigos. As demais coleções priorizam os registros mais recentes do intervalo. Excesso é sinalizado em `quality.truncated`/`quality.truncatedCollections`; o resultado parcial não deve ser apresentado como a totalidade do banco.

`leadSummary` e `leads` separam evento medido, registro preservado, ausência de dados e correspondência. `seriesGranularity` informa se o gráfico é diário ou mensal. A chave mensal `YYYY-MM-01` não é a data real do envio. O detalhamento funcional está em [ANALYTICS-DO-SITE.md](ANALYTICS-DO-SITE.md).

## Fechamento antes de considerar entregue

1. Registrar as suítes consolidadas de analytics Node/PHP, paridade e regressões após as últimas correções.
2. Anexar a evidência final do QA visual desktop/mobile e conferir novamente qualquer parte alterada depois dessa inspeção.
3. Atualizar o backend do serviço Railway atual, preservando suas variáveis e integrações; registrar a implantação efetivamente conferida.
4. Conferir em leitura, no destino, acesso administrativo, bloqueio de cliente/vendedor/anônimo, total do histórico, grupos geográficos e contato individual.
5. Publicar o pacote atualizado de `public_html` na Hostinger, com `api_mode=proxy`, e conferir versões dos assets e funcionamento do painel.
6. Observar a coleta após solicitações comerciais normais da operação. Qualquer teste que produza uma cotação deve usar ambiente/provedor local ou autorização específica, sem poluir os indicadores de produção.

Até esse fechamento, este registro não afirma que o backend novo esteja publicado, que o upload público tenha ocorrido ou que o fluxo completo tenha sido homologado na hospedagem de destino. A revisão de 27/11 documentada em [VALIDACAO-ANALYTICS-PRODUCAO.json](VALIDACAO-ANALYTICS-PRODUCAO.json) pertence à entrega anterior.

Pacote público planejado para esta revisão: `dist/megabox-php-public_html-leads-20261130.zip`. O nome planejado não comprova geração, conferência ou envio do arquivo. O backend permanece no serviço Railway atual; o registro final deve confirmar o resultado do deploy após o envio do código.
