# Publicação e continuidade da operação

O pacote foi validado localmente com a API e o Firebase atuais. Ainda precisa passar pela conferência no servidor de hospedagem antes de substituir a versão usada pela equipe. Os testes locais não comprovam as configurações de Apache/LiteSpeed, PHP, cache, HTTPS e permissões dessa hospedagem.

## O que a primeira publicação utiliza

O padrão do pacote é `api_mode=proxy`: o PHP entrega o site e os novos painéis, enquanto a mesma API Railway continua atendendo os mesmos registros do Firebase. Não há importação de banco nem migração automática de clientes, vendedores e envios. As contas, senhas, vínculos e IDs existentes são reutilizados. Ativar a API PHP nativa é uma configuração separada, já testada localmente, que exige a conta de serviço privada no servidor.

Administrador e vendedor podem precisar entrar novamente ao abrir o painel novo, porque ele usa uma sessão PHP. As credenciais existentes continuam sendo as do mesmo Firebase; a publicação não redefine senhas. Essa nova entrada deve fazer parte da conferência operacional antes da troca.

O site atual permanece operacional enquanto a nova versão é enviada para uma pasta separada, vinculada a um subdomínio de prévia com raiz própria. A aplicação usa caminhos como `/api` e `/assets`; abrir apenas uma subpasta `/nova/` dentro do domínio atual não equivale a essa configuração. A prévia pode usar `MEGABOX_READ_ONLY=1` para conferir dados sem alterar os registros de negócio; essa configuração não deve permanecer ativa no site operacional que precisa cadastrar e editar.

## Sequência de publicação

1. Preserve uma cópia completa da raiz atual e da configuração da hospedagem. A pasta anterior permite voltar à versão anterior sem restaurar ou substituir o banco.
2. Envie o conteúdo completo do ZIP para uma raiz nova e limpa, incluindo o arquivo oculto `.htaccess`. O ZIP contém os arquivos diretamente na raiz, sem uma pasta adicional `public_html`.
3. Na prévia, confirme PHP 8.1 ou superior, cURL, OpenSSL, JSON, sessões, escrita em `_app/storage` e bloqueio público de `/_app/`.
4. Confira as rotas públicas e os links, especialmente home, catálogo, produtos/serviços, cidades, regionais e URLs antigas com `/index.html`. Confira também HTTPS, cache e carregamento das mídias e intros.
5. Repita na hospedagem as leituras autenticadas dos três perfis, abertura e download de anexos e exportação dos relatórios. O comparador local e os relatórios de homologação descrevem os escopos já conferidos.
6. Confirme separadamente os fluxos externos que não foram homologados: entrega de recuperação por e-mail, envio final de cotação/WhatsApp e recebimento de conversões nas contas de anúncios. Os códigos dos pixels foram preservados; isso não comprova recebimento e atribuição.
7. Após a prévia passar, direcione o domínio para a nova raiz, remova o modo de consulta se foi usado apenas na prévia e invalide o cache da hospedagem/CDN. Faça a conferência imediata dos acessos. O conteúdo do banco continua sendo o atual.

Prefira a troca da raiz completa ao envio gradual sobre o site em operação. Upload interrompido ou mistura de arquivos antigos e novos pode deixar partes da interface em versões diferentes. O controlador atende os aliases `/index.html` antes de selecionar o painel e verificar sua sessão. O `.htaccess` encaminha esses aliases ao PHP mesmo quando um arquivo HTML antigo permaneceu no servidor; essa regra precisa estar no `.htaccess` publicado.

`node tests/legacy-aliases.mjs` passou 42 verificações, incluindo 25 requisições HTTP locais com arquivos HTML antigos em uma raiz descartável. Confirmou páginas públicas e acesso aos painéis PHP com autorização, além do bloqueio de painéis sem sessão. URLs e IDs de API não ganham aliases de páginas. A regra Apache foi conferida estaticamente; Apache/Hostinger não foram executados por esse teste.

No modo proxy, a Railway continua responsável pelo backend e pelos processos que executa hoje. A configuração de um cron PHP de limpeza de convites aplica-se à ativação nativa e precisa ser conferida na hospedagem; não foi agendado um novo cron de produção durante esta entrega.

## Páginas preservadas

Foram mantidas as 251 rotas do material recebido, incluindo 183 páginas de cidades e cinco páginas regionais: Norte, Nordeste, Centro-Oeste, Sudeste e Sul. O ZIP original não continha 27 páginas estaduais individuais. Conteúdo, URLs, canonicals, sitemap, mídias e identificadores de rastreamento foram auditados. Os ensaios HTTP locais percorreram todas as 251 rotas; não equivalem a uma revisão visual manual de cada cidade na hospedagem de destino.

As evidências e os limites estão em [VALIDACAO.md](VALIDACAO.md), [MATRIZ_HOMOLOGACAO.md](MATRIZ_HOMOLOGACAO.md) e [PACOTE.json](PACOTE.json).
