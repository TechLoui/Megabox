# Matriz de homologação dos três perfis

Estado verificado em 26/11/2026. A aplicação usa as contas e os dados já existentes no projeto Firebase; a Railway hospeda a API atual. Credenciais da plataforma Railway e credenciais dos usuários do site têm funções diferentes. Nenhuma senha de usuário, ID token, chave privada, ID de cliente real ou URL assinada é incluída neste documento ou nos relatórios públicos.

## Consulta autenticada de dados reais

O comparador `tests/live-authenticated.php` aceita sessão PHP existente para administrador/vendedor ou Bearer por stdin para os três perfis. O destino deve estar em uma origem local e expor `readOnly=true`. Em modo Bearer, ele usa os caminhos canônicos da API, o mesmo transporte do portal de cliente; em modo sessão, também verifica a tradução dos prefixos locais da equipe.

Foram executadas seis comparações: proxy e API PHP nativa, para administrador, vendedor e cliente. Os recursos retornados corresponderam à API atual nos perfis escolhidos. Isso confirma os dados efetivamente retornados nas consultas e os limites declarados abaixo; não transforma amostras em uma garantia de todos os fluxos externos ou de todos os registros existentes.

| Perfil | Consultas comparadas em cada modo | Permissões negativas | Alcance da evidência |
| --- | --- | --- | --- |
| Administrador | 11 recursos: perfil, catálogo, clientes, envios, documentos, status, convites, usuários, vendedores, relatório e heatmap | Entrada em rota exclusiva de cliente recusada | Mesmos dados autorizados, incluindo todas as páginas de usuários retornadas pela paginação; as demais listas conservam seus limites de API. |
| Vendedor | 7 recursos: perfil, catálogo público, clientes, envios, documentos, status e convites | Listagem administrativa de usuários recusada | Mesma visibilidade autorizada pela API atual para o vendedor escolhido; não concede acesso administrativo. |
| Cliente | Filiais, catálogo público, status e documentos, mais perfil e envios de cada filial retornada; 6 recursos na conta usada, com uma filial | Listagem administrativa de usuários e listagem geral de clientes recusadas | O token de cliente é verificado pelas APIs. Filiais e seus parâmetros são comparados sem regravar seus registros. |

O relatório registra contagens, campos e hashes, sem exportar os registros. Números JSON integrais como `570` e `570.0` são comparados pelo mesmo valor; strings e booleanos continuam distintos. A ordem dos conjuntos de registros é normalizada, mas a sequência das fotos e ocorrências de um registro não é descartada. Apenas parâmetros voláteis de assinatura são retirados das URLs Google; `alt`, tokens persistidos e outros parâmetros continuam sendo comparados.

Listas de usuários percorrem tokens de continuação até o fim e recusam paginação repetida, falha intermediária ou linha inválida. Catálogo, clientes, envios, documentos, convites, vendedores e relatórios continuam sujeitos aos limites dos contratos atuais. O comparador não afirma que uma lista limitada equivale ao banco inteiro.

## Login por senha e sessão real

O ensaio de [login real](VALIDACAO_LOGIN_REAL.json) concluiu 23 verificações com uma conta temporária de vendedor criada exclusivamente para a homologação. Uma senha incorreta recebeu 401; a senha correta foi validada pelo Firebase e estabeleceu a sessão PHP. A página do vendedor respondeu com sucesso, os dados ficaram restritos ao vendedor e as rotas administrativas de usuários, clientes e relatórios receberam 403. O painel administrativo redirecionou o vendedor. Após o logout, a sessão ficou sem autenticação e o painel voltou a exigir acesso.

O teste também verificou CSRF, cookies e bloqueio de recuperação de senha na prévia, sem envio de e-mail. Essa evidência comprova o fluxo real de senha da conta QA e a sessão PHP; as comparações dos usuários anteriores usam seus tokens autorizados e não comprovam suas senhas. O acesso observado ao portal de cliente existente utilizou o SDK Firebase com token personalizado, sem digitação de senha de cliente real.

## Gravações reais isoladas

As gravações de homologação autorizadas usam exclusivamente novos registros identificados como QA, com limpeza ao terminar. O teste de conteúdo `tests/live-write-content.php` requer confirmação explícita, verifica o UID e a marca do cliente QA criado para o ensaio e não modifica clientes, usuários, remessas ou objetos anteriores.

| Processo | Exercício real isolado | Resultado e limite |
| --- | --- | --- |
| Upload e Storage | Texto inofensivo em `qa/<run>/...`, metadados, assinatura e leitura GET | HTTP 200/201/206; bytes retornados conferidos por SHA-256; arquivo removido e ausência verificada. |
| Escopo de cliente | Tentativa de escrever somente em outro caminho do próprio namespace QA de teste | Recusada com 403; nenhum caminho real de catálogo ou cliente foi usado como alvo de escrita negativa. |
| Catálogo | Criar, ler e alterar produto temporário `Inativo`; tentativa de criação pelo vendedor | CRUD do administrador passou; vendedor recebeu 403. O item temporário foi excluído. |
| Status | Criar e alterar status temporário com `isInitial=false` e `isFinal=false` | Passou; as flags inicial/final dos status anteriores permaneceram iguais antes e após a limpeza. Nenhuma regra de exclusividade foi acionada. |
| Documentos | Novo documento ligado somente ao cliente QA; alteração pelo vendedor atribuído | HTTP 201/200; documento e metadados de upload removidos ao terminar. |
| Convite e cadastro | Vendedor cria convite QA, abertura pública e cadastro atômico de cliente | Passou; reutilização do convite recebeu 410. |
| Filiais e cliente | Cliente QA cria, altera e lista filial; vendedor altera seu cliente QA | Passou; payload incompleto recebeu 400 e CNPJ duplicado recebeu 409. |
| Envios e ocorrências | Vendedor cria e altera envio QA; cliente consulta a filial, cria/edita/exclui ocorrência e confirma entrega; vendedor resolve a ocorrência | Passou; persistência e escopo do registro QA foram conferidos. |
| Usuário de equipe | Administrador cria e altera vendedor QA | Passou; a conta temporária foi removida após o ensaio de login. |

O [relatório consolidado de gravações](VALIDACAO_GRAVACOES_REAIS.json) registra 40 verificações dos processos reais isolados: 22 de cadastro, filiais, envios, ocorrências e equipe, mais 18 de conteúdo. As nove verificações finais de limpeza passaram. Os dois usuários QA do Firebase Auth foram removidos; os documentos e arquivos temporários foram conferidos ausentes, sem pendência. Contagens e campos persistidos das dez coleções operacionais anteriores permaneceram iguais antes e depois. Não houve envio de e-mail nem criação de eventos de analytics nesses ensaios.

A parte de conteúdo removeu um item de catálogo, um status, um documento e um registro de metadados de upload. Dois caminhos de Storage foram verificados ausentes, incluindo o alvo da tentativa negada. O teste nunca alterou as flags dos status anteriores nem usou um arquivo real como alvo de escrita negativa.

## O que permanece fora dessa comprovação

- A comparação por API não substitui a conferência visual e o uso de todos os controles de cada painel em desktop e celular.
- Downloads são amostras de até três tipos disponíveis por perfil: documento, foto de envio e foto de ocorrência. Ausência de anexos em uma conta não comprova um fluxo de download vazio; o relatório informa a quantidade efetivamente testada.
- A conta existente autenticada por token não comprova, por si só, que o usuário digitou e-mail e senha com sucesso na interface. O ensaio real de senha usa somente a conta QA de vendedor; o portal de cliente mantém o Firebase no navegador. A renovação e as demais variações de sessão também têm testes locais próprios.
- Cadastro manual com link de senha, recuperação de acesso, recebimento de e-mail e entrega de mensagem pelo WhatsApp não são enviados a pessoas reais para comprovar o funcionamento. Pixels e conversões nas contas Google/Meta continuam sendo uma verificação externa distinta.
- As proteções de último administrador, exclusão em cascata e rejeição de caminhos de terceiros são exercitadas com fixtures ou registros QA. Nenhum administrador, cliente ou arquivo anterior foi apagado para testar uma proteção.
- O início de sessão e a renovação podem atualizar os metadados usuais do Firebase Auth e arquivos locais de sessão. “Somente consulta” refere-se aos registros operacionais: não chama bootstrap, cadastro, recuperação, analytics de escrita ou mutações de negócio.

## Reprodução segura

Para sessão PHP já autenticada, com a mesma configuração privada da prévia:

```powershell
php tests/live-authenticated.php http://127.0.0.1:8090 --role=admin
```

Para Bearer já autorizado, use `--token-stdin --role=admin|seller|client` e forneça JSON `{ "idToken": "..." }` somente pelo stdin de um processo controlado. Não coloque o token no histórico do shell, argumento de comando, arquivo de relatório ou saída de ferramenta. `MEGABOX_VALIDATION_REPORT` escolhe o destino do resumo; `MEGABOX_VALIDATION_MODE` identifica se a origem local corresponde a `proxy` ou `native`.

Os testes sem serviços reais são `php tests/live-parity.php` e `node tests/read-only.mjs`. Eles cobrem os três perfis com fixtures, paginação completa, normalização sem ocultar metadados persistidos, bloqueio de mutações/e-mail na prévia, transporte de sessão/Bearer e ausência de dados pessoais ou tokens na saída.
