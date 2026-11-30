# Estado da entrega

Atualização de **30/11/2026 — leads no mapa do site sem a proposta Bubble**:

- Backend publicado na Railway, implantação `a9851098-7a9c-430a-8489-abbd8341bae8`, commit `ff3f3afda69fe164f50e5f9979b747afaebdc0f4`, na branch `codex/plataforma-php-integracao`. Serviço online; variáveis e integrações preservadas.
- Conferência real: **201 cotações**, **108 grupos de cidade/UF**, acesso administrativo e bloqueios dos outros perfis aprovados em 13 consultas. Os hashes dos 201 registros originais permaneceram iguais. Nenhuma escrita de teste em produção.
- Histórico e coleta revistos, com lista pesquisável e contato individual, reconciliação sem duplicar evento/lead, captura confirmada e modo de solicitação sem rastreamento. QA desktop/mobile, 42 testes Node de analytics, 131 verificações PHP e demais regressões aprovados.
- Frontend **publicado pelo usuário e conferido no domínio em Chrome nesta sessão**: a análise em `https://grupomegabox.com/painel/administrador/?tab=heatmap&period=all&geoBasis=lead` exibiu **201 cotações**, mapa preenchido e ranking geográfico real. Não se trata de prévia local nem de dados fictícios.
- Entrega atual para a Hostinger: **pasta `dist/megabox-public_html-atualizada/`, sem ZIP**. Enviar seu conteúdo diretamente à raiz pública, incluindo `.htaccess`, sem criar uma subpasta externa. Todas as 251 rotas, sitemap e pixels continuam na entrega. O manifesto `docs/PACOTE.json` registra a conferência da pasta e a organização dos artefatos; backups originais e projeto da proposta permanecem separados.
- Evidências: `docs/VALIDACAO-LEADS-ANALYTICS-20261130.md`, `docs/VALIDACAO-LEADS-ANALYTICS-PRODUCAO-20261130.json` e `docs/PACOTE.json`.

## Registro anterior — 27/11/2026

As referências de pacote e pendências de upload abaixo descrevem o estado daquela data. Foram substituídas pela pasta e pela conferência de produção registradas em 30/11/2026; não são instruções para usar entregas antigas.

Data: 27/11/2026. Branch: `codex/plataforma-php-integracao`.
Atualização de analytics: backend publicado na Railway pela implantação `14ae1456-226c-448f-abd1-024324f13f8f`, commit `fa1bd586e176fdb1cf6f9f2a2e6fb1eda7416937`, com build e saúde aprovados. A nova análise administrativa traz páginas, tempo ativo, rolagem, origens, jornadas e mapa do Brasil por cidade/UF. Naquela data, o frontend ainda aguardava publicação; a conferência atual está registrada na atualização de 30/11 acima. As novas cotações são verificadas a cada 30 segundos e os acessos, em ciclos de 5 minutos. Localização do visitante é aproximada; medições históricas ausentes permanecem desconhecidas. As 22 verificações reais de leitura passaram: administrador consulta a análise, vendedor/cliente são recusados e o histórico é retornado sem dados de contato. Não houve mutação de negócio nem envio de evento analytics na conferência. Veja `docs/ANALYTICS-DO-SITE.md`, `docs/VALIDACAO-ANALYTICS.json` e `docs/VALIDACAO-ANALYTICS-PRODUCAO.json`.

- Site PHP: login de administrador, vendedor e cliente unificado, com entrada `/login/` e aliases existentes preservados. Fotos e transição mudam após confirmação do perfil. Painéis revisados conforme a referência Fernly/Megabox: Visão geral e navegação para administrador/vendedor, visual isolado para o cliente, funções e permissões mantidas. Os três perfis têm barra móvel flutuante no rodapé, área ativa em destaque e ícones próprios com transparência no cabeçalho e nos menus. Todas as 251 rotas anteriores e o sitemap de 238 páginas públicas permanecem. Artefato daquela etapa: `dist/megabox-php-public_html-paineis.zip` (referência histórica, substituída pela pasta atual de 30/11; não utilizar para upload). Consulte `docs/LOGIN-UNIFICADO.md`, `docs/PAINEIS-REDESIGN.md` e `docs/VALIDACAO-MOBILE-DOCK.json`.
- Backend/API v2: **publicado e com produção ativada** no serviço atual Railway, em 27/11/2026. Implantação de ativação `aed1075c-7dee-4876-aeb7-b6216fd4f194`, commit `bd4eddc57928693bca263cd2d0eb8ee85f8c57d1`, branch `codex/plataforma-php-integracao`, raiz `megabox-backend`. A branch `main` foi preservada.
- Chave de produção: autenticação e escrita habilitadas. As operações ficam limitadas às contas criadas pela mesma integração; clientes antigos não foram liberados automaticamente. Novos clientes entram sem vendedor atribuído (`seller_id=null`), para atribuição posterior pelo administrador.
- Chave de teste: autentica a consulta de configuração, mas **as operações e a escrita continuam bloqueadas**. O usuário confirmou que não existe Firebase/Auth/Storage e portal de homologação separados. Ela não utiliza o banco de produção como alternativa.
- Homologação externa: autenticação das duas chaves e leitura real dos três status do Firestore foram conferidas. Não foi executado o fluxo de escrita ponta a ponta da v2 no banco real; os 111 testes funcionais anteriores usam provedores simulados.
- Dados/backup: esta reorganização não migra banco nem usuários e preserva os backups anteriores de código. Não representa backup novo do banco ou da hospedagem em operação.

A publicação do código e a liberação das chaves são etapas distintas. Produção foi ativada por solicitação expressa do usuário. Não usar a chave Live para executar exemplos ou inicializações de teste que criem dados reais.

## Resultado da ativação

Conferência em 27/11/2026 às 08:41:02 de São Paulo: oito verificações passaram. Chave de produção em `/status` retornou 200 com `configured=true` e `write_enabled=true`; `/statuses` retornou 200 com três status reais, validando a conexão de leitura ao Firestore. Chave de teste em `/status` retornou 200 com `configured=false` e `write_enabled=false`; leitura de dados de teste retornou 503 e tentativa de escrita de teste retornou 423 antes de construir o provedor ou reservar operação. Sem chave/chave inválida retornou 401; uso com Origin de navegador retornou 403.

Saúde e catálogo continuam com 200, nove itens no catálogo e três amostras de imagem assinada com 206. O hash dos campos persistidos do catálogo observado foi igual ao da conferência anterior de publicação; isso se restringe ao catálogo consultado, não ao banco inteiro. Nenhuma chamada de escrita de produção foi executada nessa conferência.

As entradas das duas chaves e os hashes foram instalados pelo canal privado, junto à chave de cifragem das respostas; não foram versionados. Configuração ativa: `BUBBLE_INTEGRATION_ENABLED=1`, `BUBBLE_PRODUCTION_WRITE_ENABLED=1`, `BUBBLE_TEST_WRITE_ENABLED=0`, `BUBBLE_TRUST_PROXY=1`. As variáveis Firebase existentes foram preservadas. Consulte `docs/VALIDACAO-ATIVACAO-API.json`.

## Histórico: publicação inicial, antes da ativação

Conferência somente leitura em 27/11/2026 às 08:26:23 de São Paulo:

- `GET https://megabox-production.up.railway.app/api/health`: 200.
- `GET /api/catalog`: 200, nove itens; três imagens assinadas retornaram 206 e os bytes solicitados.
- `GET /api/clients` sem credenciais: 401, preservando a exigência de autenticação.
- `GET /api/integrations/bubble/v2/status`: 503 com `integration_disabled`, conforme a configuração desligada.

Build TypeScript e 111 testes da integração passaram novamente na nova cópia. O site passou em 287 verificações HTTP locais, sintaxe dos 276 arquivos PHP e comparação SHA256 dos 1.389 arquivos do pacote, sem diferenças. As 251 rotas foram preservadas, incluindo 183 cidades e cinco regiões.

Essa conferência pública não executou login real de todos os perfis, mutações da v2 ou comparação integral do banco antes/depois. Os nove itens são a leitura pública atual, não uma prova de equivalência universal de todos os dados. Os testes da integração usam provedores simulados. A rotina de limpeza de convites já existente no backend foi mantida; nenhuma rotina nova de migração de dados foi introduzida.

Somente as quatro novas flags `BUBBLE_INTEGRATION_ENABLED=0`, `BUBBLE_TEST_WRITE_ENABLED=0`, `BUBBLE_PRODUCTION_WRITE_ENABLED=0` e `BUBBLE_TRUST_PROXY=1` foram acrescentadas. As variáveis Firebase existentes não foram substituídas. A publicação não instala automaticamente as chaves privadas nem configura o Firebase/portal de teste.

Os pushes seguintes com apenas documentação/PDF não alteram o código publicado: a Railway monitora o código-fonte, package.json, package-lock.json e tsconfig.json do backend. Consulte `docs/VALIDACAO-PUBLICACAO-RAILWAY.json` para o registro sanitizado da entrega.
