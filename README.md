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
| `dist/megabox-public_html-atualizada/` | Pasta pronta para hospedagem, sem ZIP, ignorada pelo Git | Copiar seu conteúdo diretamente para a raiz web |

O `public_html` parte do pacote validado de 1.389 arquivos e agora inclui o login unificado, seu bundle Firebase local, o fundo animado, a revisão visual dos painéis e a navegação móvel com ícones próprios (1.424 arquivos). A entrega atual é a pasta `dist/megabox-public_html-atualizada/`, com todos os arquivos conferidos por hash em `docs/PACOTE.json`. As duas pastas e os dois ZIPs anteriores de entrega em `dist/` foram removidos a pedido do usuário; backups originais e projeto da proposta permanecem separados. As contas e os dados continuam no Firebase existente. O modo padrão do site é `proxy`, usando a mesma API Railway; a API PHP nativa é uma opção separada.

Leia [SUBIR-NA-HOSTINGER.md](docs/SUBIR-NA-HOSTINGER.md) para os caminhos e os cuidados de publicação; [STATUS-DA-ENTREGA.md](STATUS-DA-ENTREGA.md) descreve o estado efetivamente observado da implantação. O resultado local não substitui a conferência no servidor Hostinger.

Painéis: administrador e vendedor recebem uma Visão geral com indicadores, gráficos por período, prioridades, envios recentes e busca sobre seus dados autorizados. O cliente mantém Resumo, Envios, Filiais e Perfil com uma camada visual isolada. No celular, os três perfis usam navegação horizontal flutuante no rodapé, com destaque da área ativa e ícones gerados transparentes. Veja [PAINEIS-REDESIGN.md](docs/PAINEIS-REDESIGN.md) para o escopo, testes e limites da prévia.

Analytics: o administrador possui gráficos por página, permanência, rolagem, origens, jornadas de cotação e mapa do Brasil por cidades/UF. Os filtros separam a localização aproximada do visitante, a cidade da página e a cidade declarada na cotação. Novas cotações atualizam a análise automaticamente. Consulte [ANALYTICS-DO-SITE.md](docs/ANALYTICS-DO-SITE.md).

Os backups anteriores e a proposta Diretor permanecem em pastas separadas no computador. Os backups de código não equivalem a um backup do banco de produção. Consulte [BACKUPS-PRESERVADOS.md](docs/BACKUPS-PRESERVADOS.md). Não versionar credenciais, chaves, sessões ou arquivos de clientes.

## Desenvolvimento

Backend: Node 20 a 24; em `megabox-backend`, instalar pelo `package-lock.json`, executar `npm run build`, `npm run test:analytics` e `npm run test:bubble`. O serviço usa as variáveis privadas existentes. A nova integração fica desativada por padrão e não habilita escrita pela publicação do código.

Site: PHP 8.1+, cURL, OpenSSL, JSON e sessões. `php -S 127.0.0.1:8095 -t public_html public_html/index.php` serve uma prévia; confira a configuração privada antes de executar mutações. As auditorias comparam `public_html` ao ZIP original extraído em `original/`, fora do Git; os testes `live-*` exigem autorização e ambiente apropriado e não fazem parte da verificação automática desta reorganização.

Login único: `/login/`, com os aliases de cliente, vendedor e administrador preservados. O cliente continua usando Firebase SDK 12.8.0 e a seleção de filiais do portal publicado. O código e o build do bundle estão em `tools/auth-browser/`; executar `pnpm install --frozen-lockfile` e `pnpm run build` nessa pasta, somente no desenvolvimento. A Hostinger recebe o JavaScript já compilado. Consulte [LOGIN-UNIFICADO.md](docs/LOGIN-UNIFICADO.md).
