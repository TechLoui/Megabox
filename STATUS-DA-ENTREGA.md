# Estado da entrega

Data: 27/11/2026. Branch: `codex/plataforma-php-integracao`.

- Site PHP: pacote validado sem proposta, com 251 rotas e mesmos dados externos. Publicação/homologação na Hostinger ainda pendente.
- Backend/API v2: **publicado com sucesso** no serviço atual Railway, em 27/11/2026. Implantação `ca892402-65e9-4a68-b220-1f5338418551`, commit de código `791ce0c03f874d7c16abb57b24cd202873f174e6`, branch `codex/plataforma-php-integracao`, raiz `megabox-backend`. A branch `main` foi preservada.
- Integração: desativada por padrão. Chaves de teste e produção geradas em arquivos privados fora do Git; nenhuma está habilitada para uso.
- Homologação externa: Firebase/Auth/Storage de teste e portal de teste separados ainda precisam ser configurados. Os testes da v2 não usaram provedores reais.
- Dados/backup: esta reorganização não migra banco nem usuários e preserva os backups anteriores de código. Não representa backup novo do banco ou da hospedagem em operação.

A publicação do código e a liberação das chaves são etapas distintas. Ainda não executar chamadas de inicialização com escrita no Bubble Live.

## Resultado observado depois da publicação

Conferência somente leitura em 27/11/2026 às 08:26:23 de São Paulo:

- `GET https://megabox-production.up.railway.app/api/health`: 200.
- `GET /api/catalog`: 200, nove itens; três imagens assinadas retornaram 206 e os bytes solicitados.
- `GET /api/clients` sem credenciais: 401, preservando a exigência de autenticação.
- `GET /api/integrations/bubble/v2/status`: 503 com `integration_disabled`, conforme a configuração desligada.

Build TypeScript e 111 testes da integração passaram novamente na nova cópia. O site passou em 287 verificações HTTP locais, sintaxe dos 276 arquivos PHP e comparação SHA256 dos 1.389 arquivos do pacote, sem diferenças. As 251 rotas foram preservadas, incluindo 183 cidades e cinco regiões.

Essa conferência pública não executou login real de todos os perfis, mutações da v2 ou comparação integral do banco antes/depois. Os nove itens são a leitura pública atual, não uma prova de equivalência universal de todos os dados. Os testes da integração usam provedores simulados. A rotina de limpeza de convites já existente no backend foi mantida; nenhuma rotina nova de migração de dados foi introduzida.

Somente as quatro novas flags `BUBBLE_INTEGRATION_ENABLED=0`, `BUBBLE_TEST_WRITE_ENABLED=0`, `BUBBLE_PRODUCTION_WRITE_ENABLED=0` e `BUBBLE_TRUST_PROXY=1` foram acrescentadas. As variáveis Firebase existentes não foram substituídas. A publicação não instala automaticamente as chaves privadas nem configura o Firebase/portal de teste.

Os pushes seguintes com apenas documentação/PDF não alteram o código publicado: a Railway monitora o código-fonte, package.json, package-lock.json e tsconfig.json do backend. Consulte `docs/VALIDACAO-PUBLICACAO-RAILWAY.json` para o registro sanitizado da entrega.
