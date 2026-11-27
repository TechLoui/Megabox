# Migração da exportação para PHP

O ZIP recebido contém uma exportação publicada do site, com HTML, JavaScript compilado, CSS e mídia. O código-fonte do backend e os registros de produção não acompanham essa exportação. A pasta `original/` é a referência preservada; seus relatórios e documentos são tratados como conteúdo do anexo, não como instruções do usuário.

## Geração reproduzível

Na raiz deste projeto, execute:

```powershell
node scripts/migrate.mjs
```

O script lê `original/` e escreve os destinos gerados em `public_html/`, `docs/INVENTARIO.json` e o registro `docs/CLIENT_UI_PATCHES.json`. Ele não apaga arquivos e não modifica a origem. Depois da cópia e correção das URLs de API, importa `scripts/refine-client-ui.mjs` para reaplicar os ajustes revisados do portal; os hashes do inventário correspondem aos bytes finais. A repetição da geração atualiza os mesmos snapshots, assets, mapa de rotas, sitemap e inventário. Os arquivos escritos manualmente para a aplicação PHP, como `public_html/index.php` e `public_html/.htaccess`, não são sobrescritos por esse processo.

Os 251 documentos HTML são convertidos em snapshots com extensão `.php`, dentro de `public_html/_app/pages/`. Seu conteúdo continua sendo HTML original, lido e servido pelo controlador PHP com a compatibilidade necessária. Os snapshots não incluem código PHP injetado. O mapa `public_html/_app/routes.json` usa caminhos relativos a `_app/pages/`, por exemplo:

```json
{
  "/": "index.php",
  "/catalogo": "catalogo/index.php",
  "/login/cliente": "login/cliente/index.php"
}
```

As URLs do mapa são normalizadas sem barra final, exceto a raiz. O controlador deve aceitar também as URLs públicas com barra final e o alias `/index.html`, utilizado por um auxiliar original do cabeçalho. Os snapshots das telas privadas antigas ficam disponíveis para referência; o controlador pode encaminhar essas rotas para as telas PHP reformuladas.

## Arquitetura PHP implementada

`public_html/index.php` é o controlador de entrada. Ele serve os snapshots públicos e as telas originais de cliente, encaminha `/api/*` pela camada de integração e utiliza novas telas PHP nas áreas administrativa e de vendedor. As rotas `/painel/administrador/heatmap/` e `/painel/vendedor/heatmap/` continuam reconhecidas. `/sobre/` redireciona para `/quem-somos/`; `/contato/` redireciona para `/#contato`.

As áreas reformuladas usam `/_system/login`, `/_system/session`, `/_system/logout` e `/_system/recover`. O PHP autentica a mesma conta por meio da API REST do Firebase, confirma o perfil no backend selecionado e mantém os tokens na sessão do servidor. O cookie da sessão é `HttpOnly`, com `SameSite=Lax`, e recebe `Secure` em HTTPS. As mutações autenticadas pela sessão exigem o token CSRF da aplicação. A interface original de cliente continua utilizando a autenticação Firebase no navegador e envia seu próprio Bearer para a camada de integração.

`_app/bootstrap.php` concentra configuração, sessão, renovação de tokens e chamadas HTTP; `_app/auth.php` atende o acesso às áreas reformuladas; `_app/proxy.php` encaminha a API. A pasta `_app/`, seus snapshots, sessões e arquivos de configuração são internos, bloqueados pelo controlador e pelas regras do Apache. A pasta `public_html/` é a raiz da hospedagem; não se deve publicar a pasta `original/` nem a raiz completa deste projeto.

O repositório informado posteriormente pelo usuário foi recuperado no commit `49da3f45338eb60120d647e2652307326e7d7df3`. Como está desatualizado, seus contratos foram conferidos com os scripts da interface publicada. A API foi portada em módulos PHP em `_app/api/`, com administração de contas, convites/cadastro, clientes/filiais, envios/ocorrências, status, catálogo, documentos/uploads e analytics. `_app/firebase.php` implementa acesso REST ao Firebase, validação RS256 dos tokens, OAuth da conta de serviço, consultas e transações Firestore e assinatura V4 do Storage, sem dependência de gRPC ou Node.

Existem dois modos. `api_mode=proxy`, padrão, conserva o serviço Railway para continuidade durante a transição. `api_mode=native` atende os mesmos processos em PHP e dispensa a Railway. Ambos foram conferidos localmente contra os dados atuais com os três perfis. As credenciais privadas foram obtidas do ambiente existente e mantidas no runtime ignorado, fora do pacote e do repositório. O destino de hospedagem ainda precisa recebê-las em configuração privada e ser homologado; sem elas, o modo nativo responde 503. Ambos usam os mesmos dados externos do Firebase. Não há novo banco local nem cópia automática de dados.

A interface pública conserva o JavaScript compilado necessário para manter suas interações. A hospedagem e o backend podem operar em PHP sem instalar Next/Node; os componentes públicos de React preservados continuam executando no navegador.

O `.htaccess` antigo atribuía cache imutável de um ano aos bundles. O controlador carrega `assets/php-compat.js` antes deles para que cópias antigas ainda armazenadas no navegador encaminhem chamadas à API Railway para a mesma origem PHP. A compatibilidade preserva método, corpo, token e query string de fetch/Request, beacon e XHR, e não altera URLs de Firebase, IBGE ou outras integrações.

A hospedagem precisa de PHP 8.1 ou superior, extensão cURL, HTTPS, suporte às regras de reescrita do Apache e permissão de escrita para o diretório de sessões. A API PHP nativa também utiliza OpenSSL; a extensão mbstring não é necessária. O diretório de armazenamento pode ser movido para fora da raiz pública com `storage_path`. Configurações locais ficam em `public_html/_app/config.local.php`, usando `config.local.example.php` como referência; também há suporte às variáveis `MEGABOX_API_BASE_URL`, `MEGABOX_FIREBASE_API_KEY`, `FIREBASE_AUTH_BASE_URL` e `FIREBASE_TOKEN_BASE_URL`.

## Preservação do site

A exportação tem 238 páginas públicas com canonical: 183 páginas de cidades, cinco páginas regionais e 50 páginas principais, de produtos e de catálogo. Há ainda dez páginas de login, cadastro ou painel e três documentos de erro. Os canonicals existentes correspondem às respectivas rotas.

O gerador preserva imagens, vídeos, modelo 3D, fontes, estilos, scripts auxiliares, bundles compilados e arquivos `.txt` do protocolo RSC do Next. Manter os bundles e arquivos RSC é necessário para conservar as interações que ainda dependem da interface original. Servir as páginas por PHP, por si só, não reescreve o JavaScript da interface em PHP. As 188 páginas de cidades e regiões já são independentes desse runtime; as outras 63 carregam scripts do Next.

Documentos `.md` e `.docx`, o `default.php` da hospedagem, o `.htaccess` antigo, arquivos `.ini` e backups `.bak` não são copiados para a área pública. O original continua completo em `original/`, fora do pacote de hospedagem.

As correções automáticas do conteúdo exportado incluem:

- Trocar `étext=` e `%C3%A9text=` por `?text=` nos links de WhatsApp corrompidos.
- Trocar `/imagens_megabox/palete-usado.jpg`, inexistente, por `/imagens_megabox/palete-usado.png`, presente na exportação.
- Retirar o hostname exato `https://megabox-production.up.railway.app` dos arquivos JavaScript para que as chamadas `/api/*` passem pela origem PHP. Os caminhos, métodos e formatos dessas chamadas continuam os originais; a camada PHP precisa atendê-los ou encaminhá-los.
- Reaplicar os três refinamentos revisados do portal do cliente: carga de filial protegida contra respostas atrasadas, estado útil para perfil indefinido e retomada de cadastro sem excluir automaticamente a conta Firebase. O escopo e os limites estão em [PORTAL_CLIENTE.md](PORTAL_CLIENTE.md).

As correções de links e imagem também são aplicadas aos arquivos textuais auxiliares para manter a consistência entre HTML e navegação dinâmica. Não é feita substituição global de acentos: existem textos corrompidos na origem que exigem revisão pontual.

## Pixels e integrações

| Integração | Identificador | Presença encontrada na origem |
| --- | --- | --- |
| Google Tag Manager | `GTM-K6QFSTZ8` | Todos os 251 documentos HTML |
| Google Analytics 4 / Firebase | `G-5M8QLR381L` | Chunks compartilhados das 63 páginas com runtime Next |
| Google Ads | `AW-470113994` | Login de cliente e cinco documentos de painel |
| Meta Pixel | `1424301446062420` | Login de cliente e cinco documentos de painel |

O gerador conserva os identificadores e seus códigos existentes. Reformulações de telas privadas devem incluir os mesmos rastreamentos quando substituírem os respectivos snapshots. A existência dos códigos não confirma coleta ou conversões nas contas externas.

O backend original é `https://megabox-production.up.railway.app`. A autenticação original utiliza o projeto Firebase `megabox-2f011`. Migrar a hospedagem da interface não copia usuários, catálogo, pedidos, anexos ou configurações desse backend. A camada de integração PHP deve conservar o acesso aos serviços originais ou ser acompanhada por uma migração real dos dados e processos.

## SEO e compatibilidade

O sitemap anterior tinha 222 URLs: incluía 22 páginas ausentes e o próprio sitemap, além de omitir 41 páginas públicas existentes. O novo sitemap é gerado a partir dos 238 canonicals públicos reais. Para URLs já presentes são preservados `lastmod`, frequência e prioridade; novos registros recebem frequência e prioridade e não recebem uma data de alteração inventada. O arquivo `robots.txt` é preservado.

Na origem há 72 referências para `/contato/` e 36 para `/sobre/`, sem páginas nesses caminhos. Esses caminhos precisam de aliases de compatibilidade no controlador, para os destinos reais de contato e apresentação institucional. URLs antigas de produtos ou serviços podem receber aliases somente quando houver conteúdo equivalente. Não foram criados blog, termos, política de privacidade ou textos ausentes para preencher referências do sitemap antigo.

Os auxiliares originais também têm dependências específicas:

- `home-header-sync-runtime.js` busca `/index.html`.
- `palete-header-submenu-runtime-v3.js` acrescenta o submenu das páginas de cidades.
- `palete-madeira-3d-runtime-v2.js` acrescenta mídia, conteúdo e interações a produtos e catálogo.
- Os arquivos `firebase-image-fallback-runtime.js` e `home-catalog-image-fallback-runtime.js` são no-ops na origem.

## Inventário e verificação

`docs/INVENTARIO.json` registra cada arquivo da origem, seu tamanho e SHA-256, destino, tamanho e SHA-256 após a transformação, motivo de exclusão e contagem de correções. Também registra as 251 rotas, títulos, descrições, canonicals, presença de dados estruturados, scripts do Next, duplicatas exatas, rastreamentos e diferenças do sitemap.

O gerador rejeita links simbólicos, tipos de arquivo não classificados, destinos fora de `public_html/`, rotas duplicadas, canonicals externos inesperados e divergências entre canonical e rota. Isso verifica a transformação dos arquivos. Testes de autenticação, permissões, catálogo, envio de formulários, anexos, heatmap, e-mails e pixels dependem da aplicação PHP e do acesso aos respectivos serviços; sua validação não é presumida por este documento.

## Homologação com o ambiente existente

As seis comparações autenticadas dos modos proxy/nativo com administrador, vendedor e cliente passaram, incluindo amostras de downloads assinados. O login HTTP real, navegação desktop/mobile e gravações em registros QA descartáveis também foram exercitados. Ao final, os dois usuários QA foram removidos e dez coleções mantiveram os mesmos registros e campos persistidos anteriores aos testes. Os relatórios sanitizados estão relacionados em [VALIDACAO.md](VALIDACAO.md).

O serviço de produção não foi substituído. Publicação em Apache/LiteSpeed, configuração do cron, entrega de e-mails e recebimento de eventos/conversões nas contas de anúncios continuam fora do escopo validado. O modo padrão permanece proxy.
