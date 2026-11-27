# Validação da API Bubble v2

Registro dos ensaios locais anteriores à publicação. Os campos `deployed=false` e `keys_activated=false` no JSON descrevem aquele ensaio; consulte `STATUS-DA-ENTREGA.md` na raiz para o estado operacional atualizado.

**111 testes passaram, sem falhas ou casos ignorados**, e o build TypeScript passou em 27/11/2026. Detalhes e contagens por arquivo em [VALIDACAO-BUBBLE-V2.json](VALIDACAO-BUBBLE-V2.json). As baterias usam memória isolada e HTTP real em loopback; não usaram credenciais nem provedores reais.

O fluxo HTTP cobriu cadastro de matriz/filial, criação de identidade nova com login/senha/link, consulta de status, criação de envio com pedido/NF/datas, anexos PDF nos três transportes e atualização por versão/revisão. Simulou perda da resposta após a operação, repetição idêntica, corpo conflitante, revogação, ambientes cruzados e falhas entre Auth, Firestore e Storage.

PDFs de exatamente 5 MiB passaram em multipart, PDF bruto e JSON Base64, com hash/tamanho conferidos. Um ensaio de limite encontrou estouro de pilha no regex Base64 inicialmente usado; ele foi substituído por validação linear e roundtrip canônico, e a borda foi incluída na regressão. Acima do limite o envio é recusado. Isso não equivale a validação fiscal ou antivírus.

O guard das rotas antigas de arquivo foi exercitado com o código real do router e provedores falsos: novos PDFs da integração não podem ser sobrescritos por essas rotas; leitura exige documento e vínculo atuais; clientes novos gerenciados não ganham leitura de arquivos antigos de terceiros. Fotos de ocorrência próprias continuam autorizadas. Para usuários antigos em pastas antigas, o novo guard retorna sem mudar o comportamento anterior.

O serviço Railway e o commit-base publicado foram conferidos por metadados somente de leitura. O código está em branch/worktree separado; não houve publicação, alteração de variáveis ou escrita em dados da operação. As chaves de teste/produção foram geradas offline em arquivos privados separados dos artefatos públicos, marcadas NOT_ACTIVATED.

Não foi comprovado login em portal test, inicialização das chamadas no editor Bubble, conexão aos provedores reais ou funcionamento público da v2. Isso depende da publicação autorizada e dos bindings de teste/produção, domínios, status, vendedor e permissões aprovados. [PUBLICACAO-BUBBLE-V2.md](PUBLICACAO-BUBBLE-V2.md) detalha essa etapa e os limites dos cadastros legados.
