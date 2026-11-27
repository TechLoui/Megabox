# Painéis Megabox - revisão visual e organização

Referência: componente Fernly Project Dashboard fornecido pelo usuário em 27/11/2026. Foram adaptados a organização por áreas, cards, gráficos, formas arredondadas e transições para a identidade Megabox. O componente de referência não foi instalado: PHP e JavaScript nativo continuam servindo os painéis administrativos. O portal cliente mantém sua aplicação publicada e recebe uma folha visual isolada.

## Administrador e vendedor

- A entrada dos painéis abre Visão geral. As seis áreas administrativas anteriores continuam no menu: Envios, Clientes, Usuários, Produtos e serviços, Relatórios e Mapa de calor. O vendedor vê Visão geral, Envios e Clientes; seu acesso existente ao caminho de heatmap foi preservado.
- Quatro indicadores usam as coleções já consultadas: envios registrados, envios em andamento, contas ativas e ocorrências pendentes. Matrizes e filiais são deduplicadas por conta; status finais vêm do cadastro, sem inferir conclusão pelo nome.
- Movimento de envios por data de cadastro, com períodos de 7, 30 e 90 dias; distribuição pelos status reais; cinco envios recentes; prioridades para ocorrências, previsão vencida e contas sem vendedor (esta última só para administrador).
- Atraso compara a previsão brasileira/ISO com o dia de São Paulo e ignora datas inválidas. Os indicadores e gráficos representam os registros carregados, sujeitos aos limites de consulta existentes. Não há valores de faturamento ou crescimento inventados.
- Atalhos abrem as listas com filtro visível e opção de limpar; detalhes e cadastros reutilizam os formulários existentes. A busca global pesquisa clientes/envios já autorizados e abre os detalhes originais. Não faz consultas extras ao banco.
- Menu agrupado, logo oficial, banners por área com ícones SVG relacionados ao conteúdo, ilustração de logística, tema claro/escuro, navegação móvel e transição de 250 ms com respeito à preferência de movimento reduzido.
- Falhas não viram zeros: o painel mostra indisponibilidade ou mantém os dados da última consulta com aviso. A URL conserva a aba selecionada ao recarregar. O modo de consulta continua bloqueando gravações.

## Cliente

Resumo, Envios, Filiais e Perfil mantêm a lógica publicada, seleção de filial, documentos, confirmação de entrega, ocorrências e acesso Firebase. Foram refinados logo, navegação, tipografia, cards, botões, formulários e modais. Os indicadores ficam em duas colunas no celular.

`client-polish.css` é incluído apenas no HTML de `/painel/cliente/`, depois da folha original, com seletor `html[data-megabox-panel="client"]`. Login, cadastro, páginas públicas e gates fora da árvore autenticada não recebem esse visual. Nenhum bundle do cliente ou fluxo de autenticação foi reescrito nesta etapa.

## Arquivos e entrega

- `public_html/_app/views/dashboard.php`: shell PHP, navegação, busca e carregamento dos assets.
- `public_html/assets/admin-dashboard.js`: cálculo e renderização da visão geral, sem rede própria.
- `public_html/assets/admin.js`: navegação, filtros e busca integrados aos fluxos anteriores.
- `public_html/assets/admin-polish.css`: camada visual de administrador/vendedor.
- `public_html/assets/client-polish.css`: camada visual isolada do cliente.
- `public_html/assets/admin/overview-logistics.webp`: ilustração gerada, local e otimizada; ver [ASSETS-PAINEIS.md](ASSETS-PAINEIS.md).

Pacote atual: `dist/megabox-php-public_html-paineis.zip`, com o conteúdo da raiz pública e `.htaccess`. O ZIP anterior com login unificado foi preservado, junto ao backup das fontes anteriores. Não é um backup do banco. A integridade atual está em `PACOTE.json`.

## Verificação e limites

- 79 verificações DOM com view PHP e requisições fictícias: áreas administrativas, dados/falhas, formulários, cancelamento/salvamento, permissões, modo de consulta, busca, atalhos, recarga e menu móvel.
- 13 testes do dashboard: escopo, datas, períodos, contas, ocorrências, falhas, escape de conteúdo e imutabilidade dos dados.
- 16 grupos de dados administrativos, incluindo filiais, fotos, documentos legados, convites, CSV e PDF real.
- 43 verificações do portal cliente e 18 de sua entrega PHP, com o bundle e os helpers originais; isolamento e versão da nova folha conferidos.
- 288 verificações HTTP locais; auditoria das 251 rotas e snapshots, 5.556 referências HTML e 282 referências CSS, sem falhas.
- Sintaxe PHP dos arquivos alterados e sintaxe JavaScript conferidas. O relatório está em `VALIDACAO-PAINEIS-REDESIGN.json`.

Revisão visual no navegador: administrador em 1440×1000, 390×844 e 320×568; vendedor em 320×568; cliente em 1440×1000, 390×844 e 320×568. Tema escuro, áreas administrativas, busca, detalhes, prioridades, período, recarga e estados vazios/indisponíveis foram observados. Sem overflow horizontal da página nas medidas finais; tabelas usam rolagem própria.

A prévia dos painéis de equipe usa as views e os scripts reais com API fictícia em loopback. A prévia do cliente reconstrói a estrutura/classes publicadas, sem SDK ou dados reais, e permite conferir o layout; não equivale a login ponta a ponta em produção. Autenticação/seleção de filial também têm testes com dependências injetadas. Não houve novas gravações no Firebase, envio de e-mails ou implantação na Hostinger/Railway nesta etapa. A conferência da hospedagem de destino continua necessária.
