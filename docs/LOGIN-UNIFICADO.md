# Login unificado dos três perfis

As rotas `/login/`, `/login/cliente/`, `/login/vendedor/` e `/login/administrador/` usam a mesma tela PHP no modelo administrativo. Recuperação também usa esse visual. Logo oficial, fotos locais da Megabox, gradiente, teclado, mostrar/ocultar senha, feedback de erros, layout móvel e redução de movimento foram conferidos. A recuperação tem 24 px entre e-mail e botão e entre botão e retorno.

Na revisão visual seguinte foram retirados os selos de acesso, o texto introdutório abaixo do título de login e o cabeçalho PORTAL MEGABOX da recuperação, conforme solicitado. O título da recuperação começa sem espaço vazio do cabeçalho anterior; os 24 px do formulário foram mantidos. A descrição e seu vínculo de acessibilidade existem somente na recuperação.

No mobile, a logo colorida fica centralizada acima do card branco. O detalhe diagonal roxo e a foto correspondente ao perfil ficam no canto superior do próprio card. O fundo externo é claro. Inputs têm 16 px e altura mínima de 44 px; em telas curtas, somente a frase auxiliar é ocultada e as margens são reduzidas. O card permanece no fluxo normal para permitir acesso com teclado aberto ou fontes ampliadas, sem cortar campos. Desktop mantém o layout anterior em duas colunas.

Conferência adicional de encaixe: login em 320×568 (botão até y=472, card até y=522), 360×640 (botão até y=508, card até y=558) e 390×667 (botão até y=523, card até y=608); recuperação em 320×568 (botão até y=405, card até y=519). Nessas medidas a página não precisou rolar, a logo ficou acima do card e centralizada, e não houve overflow horizontal. A conferência considera o formulário inicial, antes de abrir o teclado virtual.

O efeito GlassFold do anexo foi adaptado para WebGL/JavaScript nativo em `assets/access-background.js`, sem introduzir React ou dependências externas. As dobras usam roxo Megabox, violeta escuro e lavanda. No computador atravessam as áreas roxa e branca do fundo diagonal; no celular aparecem somente no detalhe de 80 px do card. Fotos por perfil, formulário, logo e intro continuam com seu comportamento anterior. A referência do shader é [GradFlow](https://gradflow.meerbahadin.dev), fornecida no anexo.

Somente a superfície visível desenha: até 30 quadros/s e 900 mil pixels no desktop, até 24 quadros/s e 100 mil pixels no mobile. A animação pausa durante a intro, em aba oculta ou fora da tela; a preferência de movimento reduzido usa um quadro estático. Sem WebGL ou em falha/perda de contexto, permanece o fundo CSS com as fotos. O canvas é decorativo, não recebe cliques nem entra no fluxo do formulário. Recursos e observadores são liberados ao sair da página, com retomada ao voltar pelo cache do navegador.

Após essa adaptação foram conferidos WebGL real em 1366×900, login em 320×568 e 390×667, e recuperação em 320×568. As medidas de botão/card permaneceram iguais às anteriores, sem rolagem inicial; a recuperação manteve 24 px entre e-mail e botão. A troca de largura ativou o desktop e pausou o mobile. A intro original foi observada pausando o efeito e liberando sua animação ao terminar. O console ficou sem erros ou avisos nesses testes. As falhas WebGL e os estados de ciclo de vida são verificados separadamente em ambiente simulado; não representam testes em todos os modelos de GPU.

O perfil é confirmado após a autenticação por senha, sem consulta pública de tipo de conta por e-mail. O papel retornado por `GET /api/admin/me` vem do token validado no backend existente, inclusive para vendedor/cliente. O campo `role` do formulário não concede nem escolhe permissões. Depois da confirmação, foto/textos mudam e há uma transição de 750 ms, dispensada quando o navegador pede redução de movimento.

Administrador e vendedor mantêm sessão PHP, renovação, CSRF e seus painéis existentes. Cliente não recebe sessão PHP residual: o bundle local `client-auth.js` usa a mesma versão Firebase 12.8.0 e app `[DEFAULT]` do portal publicado. Valida novamente a senha no SDK, confere o mesmo UID e o claim client/partner, preserva a persistência nativa e só então abre o portal. Nenhum token do servidor é devolvido ao navegador para essa ponte, nem há escrita manual de senha/token no armazenamento. Um ID de filial pode ser salvo como antes.

Seleção publicada preservada: zero filiais abre o painel sem query; uma filial salva seu ID e abre `?selectBranch=1`; várias abrem o seletor sem sobrescrever seleção. HTTP não OK da consulta abre o painel, que trata seu estado; falha de rede/JSON apresenta erro e permite repetir. O logout continua pelo SDK do portal, sem loop causado por sessão PHP de cliente.

Contas já autorizadas não passam por bootstrap. Um perfil sem claim só pode recuperar acesso de equipe quando exatamente um estado autenticado indicar documento existente recoverable-admin ou recoverable-seller, fora do modo de consulta; não é criado primeiro administrador/vendedor automaticamente. Perfis ambíguos ou sem vínculo são recusados para regularização.

As intros mantêm os mesmos GIFs, hashes e duração de 4.100 ms. Os snapshots públicos, sitemap, robots e demais páginas não foram reescritos. GTM/Google Ads e o Meta Pixel da URL original do cliente foram preservados; recebimento de eventos nas contas externas não foi homologado.

## Conferência

As baterias selecionadas somam 853 verificações locais: login HTTP 143, UI de acesso 29, ponte SDK/filiais 77, entrega cliente 14, integração HTTP 288, aliases 42, compatibilidade 26, intros 119, portal legado 43, modo de consulta 20 e administração PHP nativa 52. Auditoria adicional: 251 snapshots, 5.556 referências HTML e 274 referências CSS, sem falhas; 276 arquivos PHP sem erro de sintaxe.

No navegador, a interface foi vista em 390×844 e 1366×900, sem overflow horizontal. O fluxo cliente e o administrativo chegaram aos seus caminhos corretos usando provedores fictícios; a foto administrativa e o estado de confirmação foram observados. A recuperação foi revisada novamente após o ajuste de espaçamento, medido em 24 px.

Essas conferências não usaram contas, senhas ou gravações Firebase reais. O preview visual usa helper fictício somente no runtime ignorado; o ZIP contém o bundle real Firebase, testado com dependências injetadas. A chegada a um painel fictício no preview não é prova de login ponta a ponta no Firebase de produção. Falta conferir o pacote no domínio/servidor Hostinger, incluindo acesso real e recuperação de e-mail. Nenhuma alteração desta etapa afeta o código do backend Railway ou suas chaves.

Build do bundle: `cd tools/auth-browser`, `pnpm install --frozen-lockfile`, `pnpm run build`. A hospedagem recebe o resultado compilado, sem instalar Node. Referência da persistência: https://firebase.google.com/docs/auth/web/auth-state-persistence.
