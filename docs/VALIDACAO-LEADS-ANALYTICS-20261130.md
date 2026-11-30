# Validação de leads no mapa e nos relatórios

Data: **30/11/2026**. Escopo: site e painéis de produção **sem a proposta Bubble**, com Firebase mantido como banco. Estado deste registro: **backend publicado e conferido; frontend publicado pelo usuário e observado no domínio em Chrome, com 201 cotações e mapa real preenchido**. A entrega local atual é a pasta `dist/megabox-public_html-atualizada/`, sem ZIP.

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

## Comportamento entregue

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

## Publicação e conferência real

Backend publicado no serviço Railway existente em **30/11/2026, às 10:09 de São Paulo**. Implantação `a9851098-7a9c-430a-8489-abbd8341bae8`, commit `ff3f3afda69fe164f50e5f9979b747afaebdc0f4`, branch `codex/plataforma-php-integracao`. Build aprovado; serviço online, sem falhas recentes ou operações pendentes. Não foram alteradas variáveis, integrações ou credenciais do serviço.

As **13 consultas reais de leitura** passaram com os acessos existentes: administrador consulta histórico e contato individual; cliente e vendedor recebem 403; anônimo recebe 401. Saúde, catálogo e revisão também responderam normalmente. Resultado: **201 cotações no histórico, 201 no mapa, 108 grupos de cidade/UF, 88 cotações nos últimos 90 dias e nenhuma sem cidade/UF ou data**. Contatos pessoais não aparecem na resposta estatística.

Os 201 documentos originais foram conferidos individualmente por SHA256 antes/depois: **nenhum alterado ou removido**. Não foram enviados eventos ou leads de teste ao banco real. Evidência sanitizada: [VALIDACAO-LEADS-ANALYTICS-PRODUCAO-20261130.json](VALIDACAO-LEADS-ANALYTICS-PRODUCAO-20261130.json).

Após o envio dos arquivos pelo usuário, a conferência em **Chrome no domínio de produção** abriu `https://grupomegabox.com/painel/administrador/?tab=heatmap&period=all&geoBasis=lead` e exibiu **201 cotações**, mapa preenchido e ranking geográfico real. Essa evidência confirma a tela atual no site publicado; não é a prévia local produzida anteriormente para apresentação.

## Pasta atual e continuidade

A entrega atual é **`dist/megabox-public_html-atualizada/`**, preparada como pasta para copiar, sem ZIP. Seu conteúdo deve ficar diretamente na raiz pública da Hostinger, incluindo `.htaccess` e os diretórios internos, com `api_mode=proxy`. O inventário, os hashes de conferência e a organização dos artefatos ficam no [PACOTE.json](PACOTE.json). Backups originais e o projeto da proposta não fazem parte da pasta pública de upload.

Em futuras republicações, invalidar cache/CDN e conferir a presença do seletor direto de localização e da lista **Leads recebidos**. A seleção explícita de **Todo o histórico → Informada na cotação → Cotações** usa a localização efetivamente preservada nos leads antigos. A localização aproximada do visitante permanece uma base independente e pode não ter registros.

Este registro comprova a API atualizada, os dados reais preservados e a visualização do mapa publicado. A captura com escrita e suas repetições foram testadas em provedores locais; não foram gerados contatos fictícios no Firebase de produção. O acompanhamento de uma solicitação comercial normal da operação permite conferir a entrada seguinte sem poluir os indicadores. A revisão de 27/11 documentada em [VALIDACAO-ANALYTICS-PRODUCAO.json](VALIDACAO-ANALYTICS-PRODUCAO.json) pertence à entrega anterior.
