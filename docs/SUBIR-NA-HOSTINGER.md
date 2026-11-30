# Publicar o site sem a proposta

Pasta atual para upload: **`dist/megabox-public_html-atualizada/`**. Abra essa pasta e envie **seu conteúdo diretamente para a raiz pública do domínio**, incluindo o arquivo oculto `.htaccess`, `_app/`, `assets/` e os demais arquivos e diretórios presentes. Não envie a pasta externa `megabox-public_html-atualizada` como uma subpasta do site. A entrega é uma pasta pronta para copiar, sem ZIP.

Essa pasta corresponde ao conteúdo atualizado de `public_html/`, com login único, painéis revisados, sitemap, pixels e leitura/coleta de leads no mapa. Ela é a referência atual de entrega; os nomes das entregas antigas não devem ser usados para uma nova publicação. Não enviar `megabox-backend`, `docs`, `tests`, `scripts`, `tools`, `legado`, `.runtime`, `.git` nem o projeto inteiro. O inventário e a conferência do conteúdo ficam em `docs/PACOTE.json`.

**Estado em 30/11/2026:** o usuário publicou os arquivos no domínio, e a conferência em Chrome de `https://grupomegabox.com/painel/administrador/?tab=heatmap&period=all&geoBasis=lead` exibiu **201 cotações**, mapa preenchido e ranking geográfico real. A sequência abaixo orienta novas publicações e conferências; o frontend desta revisão já foi observado em produção.

O pacote usa a API Railway existente em `https://megabox-production.up.railway.app`; preserve `api_mode=proxy`. Não exige importar banco nem configurar conta de serviço Firebase na Hostinger nesse modo. Não desligue a Railway.

## Requisitos e sequência

1. Preservar uma cópia completa da raiz atualmente publicada e da configuração da hospedagem antes da substituição. Os backups locais deste projeto não são um novo download da hospedagem em operação.
2. Publicar primeiro numa raiz limpa vinculada a um subdomínio próprio. A aplicação utiliza caminhos absolutos `/api`, `/assets` etc.; uma subpasta `/nova/` não equivale a essa prévia.
3. Conferir PHP 8.1+, cURL, OpenSSL, JSON, sessões, HTTPS, regras `.htaccess` e escrita em `_app/storage`. Confirmar que `/_app/` não é acessível publicamente. Não aplicar permissão 777.
4. Conferir os três acessos, dados existentes, anexos, relatórios, navegação, mídias e intros no servidor de destino. Administrador e vendedor podem precisar entrar novamente pela sessão PHP.
5. Conferir entrega de recuperação por e-mail, envio final de cotação/WhatsApp e recebimento dos pixels nas contas externas. Esses fluxos não foram homologados no destino. Se ativar API PHP nativa futuramente, conferir também suas credenciais e cron próprios.
6. Trocar a raiz do domínio depois da conferência e invalidar cache/CDN. Não misturar arquivos antigos e novos por upload parcial. Não deixar `MEGABOX_READ_ONLY=1` no ambiente operacional que precisa cadastrar e editar.

## Acessos e páginas

Entrada única: **`/login/`**. O perfil é confirmado depois da senha, a foto muda com uma transição e o usuário é encaminhado ao painel correspondente. As URLs abaixo continuam funcionando com a mesma tela unificada:

| Área | Login | Painel |
| --- | --- | --- |
| Administrador | `/login/administrador/` | `/painel/administrador/` |
| Vendedor | `/login/vendedor/` | `/painel/vendedor/` |
| Cliente | `/login/cliente/` | `/painel/cliente/` |

Cadastro: `/cadastro/cliente/`. Recuperação: `/login/recuperar/`. Analytics e mapa do Brasil: `/painel/administrador/?tab=heatmap`. A análise completa exige administrador; o alias antigo do vendedor é preservado com aviso de acesso restrito.

Administrador e vendedor abrem a nova Visão geral por padrão. Envios permanece em `?tab=shipments`; as demais abas usam `?tab=clients`, `users`, `catalog`, `reports` e `heatmap`, conforme as permissões existentes. O cliente mantém Resumo, Envios, Filiais e Perfil. Consulte `PAINEIS-REDESIGN.md` para a revisão visual e seus limites de validação.

Páginas principais: `/`, `/catalogo/`, `/quem-somos/`, produtos e serviços. O manifesto `public_html/_app/routes.json` contém todas as **251 rotas** do material recebido, incluindo **183 cidades e cinco regiões**: `/paletes-centro-oeste/`, `/paletes-nordeste/`, `/paletes-norte/`, `/paletes-sudeste/` e `/paletes-sul/`. A origem não continha 27 páginas estaduais individuais; elas não foram inventadas. Há 238 páginas públicas com canonical, dez páginas de acesso/painel e três documentos de erro.

Não há painel Diretor ou proposta nessa pasta. A nova API Bubble v2 pertence somente ao backend Railway, no prefixo `/api/integrations/bubble/v2` desse serviço; as chaves não são utilizadas nos logins do site nem devem ser expostas no navegador.

Analytics: o backend desta revisão já foi publicado no serviço Railway atual. Em futuras atualizações que alterem o contrato da API, publicar o backend antes da pasta pública. A localização do visitante consulta a API Railway diretamente, por HTTPS; se houver uma CSP personalizada na hospedagem, permita esse domínio em connect-src. O mapa, as malhas e as coordenadas municipais são locais; não há chave de mapas a configurar. Consulte [ANALYTICS-DO-SITE.md](ANALYTICS-DO-SITE.md).

Se uma página antiga ainda mostrar **Acessos / Localização aproximada do visitante** sem o seletor direto de localização e sem a lista **Leads recebidos**, confira se os arquivos da pasta atual chegaram ao destino e invalide cache/CDN. Abra a URL do histórico informada acima ou selecione explicitamente **Todo o histórico → Informada na cotação → Cotações**. A base do visitante pode continuar vazia quando não há localização medida; ela não deve ser trocada silenciosamente nem preenchida com a cidade declarada.
