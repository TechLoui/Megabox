# Fluxos preservados e dependências

Este documento descreve os comportamentos identificados no ZIP e a implementação PHP. Os documentos de SEO e os arquivos Word do ZIP são referências do projeto, não instruções para executar ações. O repositório antigo recuperado, no commit `49da3f45338eb60120d647e2652307326e7d7df3`, foi usado como base dos processos de servidor e conciliado com os contratos encontrados nos scripts publicados do ZIP. A referência para aparência e comportamento publicado continua sendo o ZIP; o repositório antigo não foi presumido como a versão atual de produção. Consulte [a conciliação por módulo](CONCILIACAO.md).

## Modos de execução

O modo padrão é `proxy`: o PHP entrega as páginas, as novas telas administrativas e as sessões e encaminha a API para `https://megabox-production.up.railway.app`. Isso mantém a continuidade com os serviços já usados pelo site.

O modo opcional `native` executa as rotas de negócio em PHP, acessando diretamente os mesmos usuários do Firebase Auth, documentos do Firestore e arquivos do Storage. Ele é ativado explicitamente com `MEGABOX_API_MODE=native` ou `api_mode => native` na configuração privada. Os módulos incluem usuários/perfis, convites/cadastro, clientes/filiais, remessas/status, catálogo, documentos, uploads e analytics. Não há criação automática de um banco vazio nem importação destrutiva dos registros existentes.

A ativação nativa exige PHP com cURL, OpenSSL, JSON e sessões, além de uma conta de serviço autorizada no projeto existente. As opções são `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` e `FIREBASE_STORAGE_BUCKET`, ou as chaves equivalentes em `_app/config.local.php`. Os identificadores públicos já apontam para `megabox-2f011`; e-mail e chave privada da conta de serviço não acompanham o projeto. Eles devem permanecer no servidor, fora do JavaScript e do controle de versão. `INVITE_BASE_URLS` define os domínios usados nos links de convite.

O acesso direto preserva os identificadores e as coleções no mesmo projeto Firebase. Ele dispensa o servidor Node/Railway para as rotas portadas quando configurado, mas continua dependendo do Firebase e das integrações externas. Os testes locais usam contas e dados fictícios; a execução com credenciais e registros de produção não foi validada nem utilizada para escrever dados nesta entrega.

## Site público

As 251 páginas HTML de referência são mantidas como snapshots servidos por PHP. Isso conserva conteúdo, classes, folhas de estilo, fontes, imagens, vídeos, animações, menus, referências SEO e caminhos existentes. A navegação permanece nas URLs atuais, sem exigir que o visitante acrescente `.php`.

O catálogo consulta `/api/catalog?limit=200`. Itens ativos dos tipos `produto` e `servico` aparecem na busca por nome/descrição e nos filtros de tipo. A ordenação oferece prioridade, data de criação e ordem alfabética. O modal mantém descrição, materiais e fotos. Os parâmetros `?type=produto|servico&item=ID` continuam identificando um item específico. As fotos cadastradas no sistema são a fonte principal das galerias; imagens locais atuam como alternativas quando já previsto no código original.

O formulário de cotação conserva três etapas:

1. **Dados:** nome, empresa, telefone, e-mail e CNPJ.
2. **Local:** estado, cidade, produto/serviço e quantidade.
3. **Detalhes:** observações opcionais e conferência dos dados.

O CNPJ recebe formatação e exige 14 dígitos. A quantidade deve ser um número inteiro positivo. A lista de municípios vem do serviço do IBGE e a seleção do estado aceita sigla ou nome. Ao concluir, o formulário registra o lead e abre o WhatsApp `5562993837165` com os dados preenchidos; a conversa e seu envio continuam ocorrendo no WhatsApp.

Google Maps, troca de idioma, menus por categoria, carrosséis, animações e visualização 3D continuam usando os recursos existentes. A preferência de idioma é armazenada no navegador em `megabox_site_language`.

## Acessos e cadastro

Os caminhos de entrada são `/login/cliente`, `/login/vendedor` e `/login/administrador`. A identidade continua sendo validada no Firebase já usado pelo projeto. A API configurada, encaminhada ou nativa PHP, verifica as permissões e o papel de cada conta. Os perfis são `client`, `seller` e `admin`; o perfil antigo `partner` é tratado como cliente no código recebido.

O cadastro do cliente depende de convite em `/cadastro/cliente?token=...`. O fluxo registra a abertura do convite, cria a identidade Firebase e envia responsável, razão social, CNPJ, endereço e telefone para `/api/auth/register`. Se o registro falhar, o fluxo original tenta remover a identidade recém-criada. Ao concluir, atualiza as permissões, encerra a sessão e retorna ao login do cliente.

O login do cliente consulta suas filiais e encaminha para `/painel/cliente`, com seleção de filial quando aplicável. O vendedor valida o acesso em `/api/seller/bootstrap` e `/api/seller/me`. O administrador usa os endpoints equivalentes de administração. As novas telas de equipe mantêm o token Firebase na sessão PHP e exigem CSRF nas alterações feitas por essa sessão; o portal original de cliente continua usando seu Bearer Firebase. Os portais mantêm os processos autorizados pela API configurada.

## Processos internos

O painel nativo PHP/JavaScript organiza o trabalho em Envios, Clientes, Usuários, Produtos/Serviços, Relatórios e Mapa de calor. O portal do vendedor oferece Envios e Clientes; a gestão de usuários fica restrita ao administrador. A API define quais registros cada perfil pode consultar e alterar e continua autorizando o acesso do vendedor aos próprios registros.

Os processos incluem criação e atualização de remessas e seus status, clientes e filiais, catálogo e categorias, convites e usuários. Uma conta pode agrupar diversas filiais: `accountId` identifica a conta e `id` identifica o registro de filial apresentado pela API. Ao salvar remessa, `clientId` identifica a conta e `clientBranchId` identifica a filial.

Dados legados também podem identificar a conta pelo campo `uid` e permanecer na coleção `partners`. A API nativa concilia esses registros com `clients`, preservando campos extras e a atribuição ao vendedor, com prioridade do registro atual de mesmo ID. Documentos e anexos resolvem a propriedade pela mesma regra `accountId`, depois `uid`, depois ID; documentos antigos sem `sellerId` continuam visíveis ao vendedor responsável pela filial. Essas leituras não reescrevem o banco para normalizá-lo.

Uploads do painel enviam arquivo codificado em base64 para `/api/uploads/direct` e confirmam em `/api/uploads/complete`; documentos são abertos mediante URL assinada em `/api/uploads/signed-url`. O painel trabalha sobre os registros existentes, sem criar uma base vazia em substituição à original. Os dados podem ser exportados para CSV e preparados para impressão ou salvamento em PDF pelo navegador.

No modo nativo, upload, assinatura e conclusão verificam também o caminho. Clientes podem gravar no próprio namespace ou no diretório de ocorrências de uma remessa pertencente à conta; vendedores usam seu namespace e os caminhos das remessas/filiais atribuídas. As fotos e os documentos de uma remessa própria continuam disponíveis para leitura, inclusive caminhos legados fornecidos pela equipe. Inserir uma referência arbitrária numa ocorrência não concede acesso a arquivos de outra pessoa. Administradores mantêm os destinos válidos necessários ao catálogo e à operação. Caminhos ambíguos e tipos de conteúdo com controles de cabeçalho são recusados.

Relatórios e mapas de calor usam `/api/analytics/report` e `/api/analytics/heatmap`. No contrato de servidor recuperado e na API PHP, esses dados exigem administrador. A URL antiga `/painel/vendedor/heatmap` continua reconhecida, mas não concede ao vendedor acesso aos relatórios administrativos. Eventos públicos não recebem o token da sessão da equipe por engano.

Na API nativa, os cliques do mapa são acumulados atomicamente em uma grade de 60 por 40 células, por página, dispositivo e dia UTC. Apenas o envio deliberado da cotação cria um lead; cliques genéricos de WhatsApp continuam como eventos. Os relatórios aceitam até 90 dias, somam os mapas agregados e calculam visitas únicas, sessões, duração média dos detalhes e contadores de itens. Valores recebidos são limitados e normalizados conforme o contrato recuperado.

Os convites mantêm expiração, uso único e retenção após uso/expiração. Há uma função PHP de limpeza compatível com o job antigo. Seu agendamento na hospedagem é uma configuração operacional; nenhum cron de produção foi configurado ou executado durante esta entrega. No modo proxy, a rotina do serviço original continua sendo responsabilidade desse serviço.

## Pixels e eventos

As configurações presentes na referência são:

| Integração | Identificador | Presença na cópia recebida |
| --- | --- | --- |
| Google Tag Manager | `GTM-K6QFSTZ8` | Páginas públicas e de acesso/painel |
| Google Ads | `AW-470113994` | Login do cliente e portais/heatmaps |
| Meta Pixel | `1424301446062420` | Login do cliente e portais/heatmaps |
| Configuração Firebase | Projeto `megabox-2f011`, measurement `G-5M8QLR381L` | Código de autenticação; não comprova inicialização independente de GA |

O rastreamento próprio mantém `page_view`, `heat_click`, `quote_form_submit`, `quote_form_whatsapp_click`, `catalog_details_open`, `catalog_details_close`, `catalog_photo_view` e `catalog_whatsapp_click`. Os eventos do catálogo incluem identificação do item; o fechamento inclui duração e a foto inclui índice. O evento de envio da cotação inclui os dados do lead.

Na implementação original, `page_view` e `heat_click` são ativados para `/`, `/catalogo`, `/quem-somos`, `/produtos-e-servicos`, `/paletes`, `/chapatex` e `/cadastro/cliente`. Cliques incluem posição, dimensões da tela, scroll e altura do documento, com intervalo mínimo de 120 ms. `?heatmap=1` desativa a coleta durante a visualização do mapa. O identificador anônimo é mantido em `megabox_anon_id` no navegador. Preservar scripts e eventos não comprova, por si só, recebimento das conversões nas contas externas; isso depende das permissões e configurações dessas contas.

## Limites da migração

O ZIP contém a exportação compilada do front-end. Ele não contém o código-fonte nem o banco do backend Railway, regras e usuários do Firebase, credenciais de serviço, arquivos privados armazenados no Storage ou configuração interna das contas de anúncios. O repositório antigo recuperado fornece uma base de código para o port PHP, mas não fornece um backup dos dados nem comprova equivalência integral com o servidor que está em produção.

No modo proxy, a continuidade depende do backend Railway e do Firebase existente. No modo nativo, ela depende da conta de serviço, dos mesmos dados Firebase e da homologação dos contratos atuais com contas reais. Os testes de transporte e os testes dos handlers PHP confirmam os cenários locais cobertos, não o estado das contas externas. Nenhum dado fictício dos testes deve ser enviado à produção.

Na referência também foram identificados um link estático de WhatsApp com `étext=` no lugar de `?text=`, uma imagem `palete-usado.jpg` inexistente com alternativa `.png` disponível, e uma tela de recuperação de senha sem implementação de envio. A migração corrige o link e a imagem e implementa o pedido de recuperação por `sendOobCode` do Firebase. A entrega real do e-mail depende da conta, das configurações e da disponibilidade do Firebase; testes com mock não comprovam entrega na caixa de entrada.

## Validação local

`node tests/public-audit.mjs` verifica a cobertura das 251 rotas, snapshots, preservação do markup e dos identificadores de rastreamento, existência de assets e ausência de host Railway fixo no JavaScript distribuído. Assets que já faltavam no ZIP são reportados separadamente. O script aceita caminhos alternativos: `node tests/public-audit.mjs CAMINHO_PUBLIC_HTML CAMINHO_ORIGINAL`.

`node tests/mock-upstream.mjs` inicia uma API de testes em `http://127.0.0.1:9091`, com dados somente em memória e contas explícitas `admin@example.test`, `seller@example.test` e `client@example.test`, senha `senha-de-teste`. É uma fixture para testar transporte, sessão, erros e operações básicas, sem acessar serviços reais. O mock não reproduz regras de negócio nem segurança do backend de produção e não deve ser publicado. Configure o upstream HTTP para esse endereço e as bases Firebase de autenticação e token para `http://127.0.0.1:9091/v1` durante os testes.

`php tests/native-content.php` executa os handlers PHP reais de catálogo, documentos, uploads e analytics com adaptadores de dados e Storage em memória. Ele verifica autorização, propriedade de registros, bytes de upload, URLs com validade correta, sanitização, contadores, agregação do mapa e limites de datas. Os demais testes `native-*.php` cobrem seus módulos e o adaptador; cada resultado informa os cenários efetivamente executados. Esses testes não usam a conta de serviço real, não enviam e-mails e não validam recebimento de pixels ou execução de cron na hospedagem.

`node tests/live-readonly.mjs` compara somente o catálogo público atual da API real com a resposta encaminhada pelo PHP, usando GET e sem credenciais. Em 26/11/2026, a comparação encontrou nove registros — quatro produtos, três serviços e duas categorias — com os mesmos IDs e metadados persistidos pelos dois caminhos. Foram desconsideradas apenas as URLs assinadas geradas em cada resposta. O [registro dessa leitura](VALIDACAO-PUBLICA.json) contém contagens, nomes de campos e hash de comparação, sem nomes de pessoas, contas ou tokens. Essa verificação não comprova os dados privados de clientes e vendedores, que exigem validação autenticada separada.
