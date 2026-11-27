# Validação da migração

Verificação local realizada em 26/11/2026, com serviços simulados e com o Firebase/API existentes. Este registro distingue os resultados observados das verificações ainda dependentes da hospedagem de produção e das contas de anúncios/e-mail.

## Migração e preservação já verificadas

| Verificação | Resultado observado |
| --- | --- |
| Arquivos da exportação inventariados | 1.342 |
| Hashes SHA-256 da origem conferidos após a geração | 1.342, sem alteração da origem |
| Destinos gerados conferidos contra o inventário | 1.334, sem divergência |
| Documentos HTML convertidos em snapshots PHP | 251 |
| Rotas com snapshot existente | 251 |
| Páginas públicas com canonical correspondente à rota | 238 |
| Referências de assets no markup dos snapshots auditadas | 5.556 |
| Paridade do markup dos snapshots | Preservada, descontadas apenas as correções previstas |
| Identificadores de rastreamento nos snapshots | Preservados |
| Destino Railway direto nos bundles gerados | Removido; o runtime de compatibilidade reconhece a origem antiga para redirecionar à API PHP |
| Sintaxe do gerador `scripts/migrate.mjs` | `node --check` passou |

O inventário inclui o SHA-256 de cada origem e destino gerado, os caminhos copiados ou excluídos e as alterações pontuais. Foram registradas 70 substituições do hostname da API, duas correções da interrogação no WhatsApp e 36 correções da imagem `palete-usado.jpg` para o PNG existente. O sitemap foi reconciliado para conter os 238 canonicals públicos reais.

A conferência dos hashes se refere aos arquivos produzidos pelo gerador. A auditoria final também verificou 271 referências de assets nos estilos CSS, incluindo os estilos adicionados ao painel, sem avisos ou falhas.

## Aplicação e API PHP

| Verificação | Resultado |
| --- | --- |
| Integração HTTP com serviços fictícios isolados | 287 verificações, incluindo as 251 rotas |
| Administração, usuários, convites e cadastro | 52 verificações |
| Catálogo, documentos, uploads e analytics | 95 verificações |
| Clientes, filiais, envios, ocorrências e status | 86 verificações |
| Adaptador REST Firebase, JWT/OAuth, transações e Storage | 41 verificações |
| Compatibilidade com bundles antigos retidos no cache | 26 verificações, incluindo navegação privada e preservação da query/hash de filial |
| Prévia somente consulta e comparador autenticado com fixtures | 20 verificações; consultas e downloads autorizados, alterações bloqueadas |
| Regressões da interface administrativa | 16 grupos funcionais, incluindo consultas coordenadas, fotos e PDF real com cinco seções |
| Abas e fluxos dos painéis staff | 62 verificações DOM com a view PHP e o JavaScript reais; dados e rede simulados |
| Login HTTP nativo com conta exclusiva de QA | 23 registros de verificação; autenticação, sessão, escopos, logout e recuperação bloqueada |
| Portal cliente e retomada de cadastro | 43 verificações nas factories reais dos chunks, com recarga fria e rede simulada |
| Login e recuperação PHP | 20 verificações de estados, POST, acessibilidade, CSRF e retorno por perfil |
| Entrega dos scripts privados pelo PHP | 15 verificações; ordem do helper e versões SHA dos scripts corrigidos |
| URLs antigas com `/index.html` e sobreposição de arquivos | 42 verificações, incluindo 25 HTTP locais; painéis usam o controlador PHP e sua autorização mesmo com HTML antigo presente; IDs e URLs de API preservados; Apache ainda depende da hospedagem |
| Intros desktop e mobile | 115 verificações; arquivos e ciclo original preservados |
| Revalidação do HTML público | 18 verificações HTTP; telas privadas e API continuam sem cache |
| Imagens sem perda e fallback | 16 verificações HTTP; 23 aliases e 12 variantes conferidos |
| Renderização dos relatórios PDF | Conferência visual em A4; fixture extensa com 80 contatos e oito páginas sem conteúdo fora das margens |
| Sintaxe PHP e JavaScript próprios | Sem erros nos arquivos verificados |
| API real por HTTPS a partir de PHP/cURL | GET de catálogo respondeu 200, um item; consulta somente leitura |

Os testes de permissões cobrem administrador, vendedor e cliente; CSRF; sessão e saída; papel indevido; último administrador; convites expirados, por e-mail e uso único; propriedade de filiais e anexos; CNPJ em transação; confirmação de entrega; normalização legada; escopo de uploads; bloqueio de referências forjadas; validação criptográfica e concorrência Firestore.

No navegador foram observadas as seis abas administrativas, duas de vendedor e quatro de cliente com autenticação e dados atuais, em desktop e mobile de 390px, sem overflow observado. Downloads de PDF e CSV foram efetivamente realizados. Também foram exercitados busca e modal do catálogo público, navegação para cotação e avanço da etapa Dados para Local. O clique no botão público apresentou diferença na automação por coordenadas; a ativação por teclado avançou e a lógica compilada foi conferida sem alteração. Não houve envio final de cotação nem mensagem pelo WhatsApp. Os testes anteriores com fixtures permanecem como regressões isoladas, complementares à conferência real.

## Reprodução das verificações

Na raiz do projeto:

```powershell
node --check scripts/migrate.mjs
node tests/public-audit.mjs
node tests/integration.mjs
node tests/admin-data.cjs
node tests/admin-dom.mjs
node tests/read-only.mjs
node tests/intros.mjs
node tests/http-cache.mjs
node tests/image-delivery.mjs
node tests/compat.mjs
node tests/client-portal.mjs
node tests/access.mjs
node tests/client-delivery.mjs
node tests/legacy-aliases.mjs
php tests/native-admin.php
php tests/native-content.php
php tests/native-operations.php
php tests/firebase-adapter.php
```

`tests/public-audit.mjs` confere as 251 rotas, a paridade dos snapshots, rastreamentos, referências de assets em HTML e CSS e a ausência do hostname Railway nos arquivos JavaScript públicos. Ele informa separadamente assets já ausentes na origem. Executar o gerador novamente atualiza os snapshots e assets gerados; não é necessário fazê-lo para apenas rodar a auditoria.

O teste com o serviço simulado em `tests/mock-upstream.mjs` existe para verificar os contratos da aplicação sem escrever no backend real. Um teste com esse serviço não comprova a disponibilidade dos dados, permissões ou fluxos da conta de produção. Resultados funcionais e visuais da versão final devem ser acrescentados a este registro somente depois de observados.

`tests/admin-dom.mjs` usa Happy DOM 20.14.6 instalado apenas em `.runtime/test-dom`. Ele renderiza o template PHP, executa `admin.js` e verifica navegação, submissão de formulários, permissões e acessibilidade com respostas simuladas em memória. O roteiro e as correções estão em [REVISAO_PAINEL_STAFF.md](REVISAO_PAINEL_STAFF.md).

## Produção e limites observados

O login HTTP nativo foi validado com uma conta exclusiva de QA existente no Firebase, em uma prévia somente consulta. Uma tentativa com senha incorreta retornou 401; o acesso correto, a sessão de vendedor e o painel retornaram 200. As consultas respeitaram o vendedor autenticado mesmo com tentativa de sobrescrever o filtro; APIs administrativas e relatórios foram negados com 403. Depois da saída, a sessão ficou sem autenticação e o painel voltou a exigir login. A recuperação retornou 423 sem enviar e-mail. A evidência em [VALIDACAO_LOGIN_REAL.json](VALIDACAO_LOGIN_REAL.json) registra somente ações, estados e resultados, e confirma a remoção do cookie jar local.

Esse roteiro de login não alterou registros de negócio, não enviou e-mails e não testou recebimento de conversões nas contas Google e Meta. A autenticação comum atualizou os metadados normais de último acesso de três contas no Firebase Auth, sem alterar suas permissões.

Foi realizada comparação pública real entre a API atual e o PHP: nove registros do catálogo, com os mesmos IDs e metadados persistidos, e sete imagens assinadas acessíveis. A evidência está em `VALIDACAO-PUBLICA.json`. A prévia foi conectada à API atual em modo de consulta; mutações, cadastro e recuperação por e-mail ficam bloqueados nesse ambiente. O login de contas existentes consulta o perfil sem regravar dados por bootstrap.

As seis comparações autenticadas reais passaram. Cada modo comparou 11 recursos de administrador, sete de vendedor e seis de cliente com a API atual, incluindo os campos persistidos e respectivos hashes. No escopo administrativo foram conferidos 67 clientes, 126 remessas, 77 usuários Auth, nove perfis de vendedor retornados pela API, nove itens de catálogo e três status. Cada relatório inclui três amostras de assinaturas aceitas pelo Storage e leituras parciais 206; acessos incompatíveis com os papéis testados retornaram 403. Os relatórios não expõem nomes, e-mails, IDs, tokens nem URLs de anexos:

| Perfil | Proxy | Nativo |
| --- | --- | --- |
| Administrador | [11 recursos](VALIDACAO_DADOS_REAIS_proxy_admin.json) | [11 recursos](VALIDACAO_DADOS_REAIS_native_admin.json) |
| Vendedor | [7 recursos](VALIDACAO_DADOS_REAIS_proxy_seller.json) | [7 recursos](VALIDACAO_DADOS_REAIS_native_seller.json) |
| Cliente | [6 recursos](VALIDACAO_DADOS_REAIS_proxy_client.json) | [6 recursos](VALIDACAO_DADOS_REAIS_native_client.json) |

Foram executadas 40 verificações de gravação real, sendo 22 do fluxo principal e 18 de conteúdo, somente sobre novos registros QA identificados e descartáveis. O roteiro incluiu convite/cadastro, filial, CNPJ duplicado, envio, ocorrência, confirmação, catálogo e arquivos. As nove verificações finais de limpeza passaram: os dois usuários Auth QA foram removidos e dez coleções conservaram exatamente os registros e campos persistidos anteriores aos testes. Nenhum evento de analytics foi criado e nenhum e-mail foi enviado. A evidência sanitizada está em [VALIDACAO_GRAVACOES_REAIS.json](VALIDACAO_GRAVACOES_REAIS.json).

O ZIP recebido não contém o backend nem uma cópia do banco. O repositório antigo foi conciliado com os contratos da interface publicada e as respostas atuais para implementar a API PHP nativa. As credenciais privadas existentes foram usadas apenas no ambiente local, mantidas em runtime ignorado e excluídas do repositório e do pacote. O modo padrão `proxy` conserva a Railway; o modo `native` foi validado localmente usando o mesmo Firebase. O serviço de produção não foi substituído.

Publicação em Apache/LiteSpeed, configuração e execução do cron na hospedagem, entrega real de e-mail e recebimento de eventos/conversões nas contas Google e Meta não foram homologados. As comparações respeitam os limites dos contratos e os downloads foram amostrais; os resultados não afirmam equivalência universal de todos os cenários nem de cada arquivo existente.

A interface pública conserva JavaScript compilado de React/Next, arquivos RSC e auxiliares da exportação para manter suas interações. O gerador não recompila esses bundles. Alterações futuras nesses comportamentos precisam do código-fonte original da interface ou de uma reimplementação específica; envolver o HTML em PHP não recupera esse código-fonte.

## Empacotamento

Depois de concluir os testes da versão final:

```powershell
powershell -NoProfile -File scripts/package.ps1
```

O script cria `dist/megabox-php-public_html.zip` com os arquivos diretamente na raiz do ZIP, incluindo `.htaccess`. Não há uma pasta adicional `public_html/` dentro do arquivo. Somente o conteúdo da pasta de hospedagem é incluído; `original/`, documentação, runtime de desenvolvimento e testes ficam fora.

O roteiro de [publicação e continuidade da operação](PUBLICACAO.md) recomenda uma prévia com raiz própria e troca reversível da raiz após a conferência na hospedagem. O pacote conserva a API Railway por padrão; não é necessário importar o banco para publicar a interface nova.

`_app/config.local.php` e os arquivos de sessão, limites de tentativas ou outros dados de `_app/storage/` são excluídos. O placeholder `_app/storage/.gitkeep` e o exemplo seguro de configuração podem ser incluídos. Caminhos de mocks, testes, fixtures, segredos e dados locais são recusados. O script verifica a lista de entradas e emite tamanho e SHA-256 do pacote ao terminar. O resultado do empacotamento final é registrado em `docs/PACOTE.json`.
