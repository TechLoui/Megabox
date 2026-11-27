# Megabox - site PHP, painéis e API

Branch de entrega: `codex/plataforma-php-integracao`. O site foi recuperado do pacote validado, sem o painel Diretor/proposta e sem a antiga extensão Bubble PHP v1. A integração Bubble v2 está no backend Node existente, em módulo próprio.

| Pasta | Conteúdo | Destino |
| --- | --- | --- |
| `public_html/` | Site PHP e painéis administrador, vendedor e cliente; 251 rotas | Raiz pública do domínio na Hostinger |
| `megabox-backend/` | API atual Node/TypeScript e nova integração v2 | Serviço atual da Railway, raiz `megabox-backend` |
| `docs/` | Migração do site, paridade, rotas, validações e publicação | Documentação interna; não publicar na raiz web |
| `megabox-backend/docs/` | Contrato da integração, OpenAPI, Postman e exemplos | Equipe integradora |
| `scripts/`, `tests/` | Ferramentas e verificações do site | Desenvolvimento local |
| `legado/github-antigo/` | Frontend e materiais antigos do GitHub preservados | Referência histórica; não publicar |
| `dist/` | ZIP local de hospedagem, ignorado pelo Git | Extrair somente seu conteúdo na raiz web |

O `public_html` é uma cópia exata dos 1.389 arquivos do pacote validado, SHA256 `1f072cebba120f1ad0f8c4db1157b64fcae1c7202fd3c59bda9523dbbbbee866`. As contas e os dados continuam no Firebase existente. O modo padrão do site é `proxy`, usando a mesma API Railway; a API PHP nativa é uma opção separada.

Leia [SUBIR-NA-HOSTINGER.md](docs/SUBIR-NA-HOSTINGER.md) para os caminhos e os cuidados de publicação; [STATUS-DA-ENTREGA.md](STATUS-DA-ENTREGA.md) descreve o estado efetivamente observado da implantação. O resultado local não substitui a conferência no servidor Hostinger.

Os backups anteriores e a proposta Diretor permanecem em pastas separadas no computador. Os backups de código não equivalem a um backup do banco de produção. Consulte [BACKUPS-PRESERVADOS.md](docs/BACKUPS-PRESERVADOS.md). Não versionar credenciais, chaves, sessões ou arquivos de clientes.

## Desenvolvimento

Backend: Node 20 a 24; em `megabox-backend`, instalar pelo `package-lock.json`, executar `npm run build` e `npm run test:bubble`. O serviço usa as variáveis privadas existentes. A nova integração fica desativada por padrão e não habilita escrita pela publicação do código.

Site: PHP 8.1+, cURL, OpenSSL, JSON e sessões. `php -S 127.0.0.1:8095 -t public_html public_html/index.php` serve uma prévia; confira a configuração privada antes de executar mutações. As auditorias comparam `public_html` ao ZIP original extraído em `original/`, fora do Git; os testes `live-*` exigem autorização e ambiente apropriado e não fazem parte da verificação automática desta reorganização.
