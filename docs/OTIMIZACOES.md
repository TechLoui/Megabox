# Otimizações com preservação dos processos

A conexão padrão continua usando a API atual no Railway e o mesmo Firebase. Não há cache compartilhado de clientes, vendedores, envios, usuários ou relatórios. Consultas e mutações mantêm autenticação, parâmetros, IDs e permissões.

## Aplicado e exercitado localmente

- O HTML público recebe ETag e Last-Modified. Uma navegação com conteúdo inalterado pode responder 304, sem retransmitir a página. As telas de acesso, os painéis e a API continuam com `no-store`.
- A compressão textual do Apache também cobre JavaScript servido como `text/javascript`, texto/RSC e XML. Os filtros dependem dos módulos disponíveis na hospedagem; o PHP local não simula o filtro do Apache.
- A configuração inclui MIME explícito para AVIF, WebP, fontes, MP4 e GLB, mantendo os arquivos e formatos originais.
- Atualizações simultâneas do painel compartilham consultas. Uma alteração bem-sucedida recebe uma consulta nova, e uma resposta antiga não pode sobrescrever dados mais recentes.
- Fotos do catálogo só pedem assinatura quando se aproximam da área visível. Galerias abertas e downloads continuam imediatos; navegadores sem IntersectionObserver usam o comportamento direto. A paginação completa e os documentos continuam carregados.
- As duas intros estão intactas e as três telas PHP de acesso receberam o ciclo original. Apenas o GIF correspondente à largura da tela é pré-carregado; `heatmap=1` não desperdiça esse carregamento. Não foram mudados duração, breakpoint, animação ou frequência.
- Doze conteúdos PNG atendem 23 URLs com variantes WebP sem perda. Nas imagens selecionadas, o conjunto passa de 34.156.610 para 21.966.002 bytes por transferência, uma redução de 35,69%. Isso não é uma medição de redução do site inteiro. Pixels RGBA, dimensões e metadados foram conferidos; os 327 arquivos originais continuam iguais.

O servidor entrega a imagem original quando WebP não é aceito ou a variante não existe. `Vary: Accept` separa as representações no cache. A configuração estática só ativa a negociação quando os módulos de reescrita e cabeçalhos estão disponíveis. A prévia PHP reproduz essa negociação, incluindo ETag, HEAD e intervalos de bytes. O empacotamento valida os hashes de cada original e variante.

Os originais e as variantes permanecem juntos, portanto o espaço de hospedagem cresce cerca de 21,97 MB. Essa escolha conserva todos os arquivos e permite fallback; nenhum arquivo foi apagado por parecer sem uso. O JPEG principal foi preservado porque a conversão sem perda o tornaria maior.

## Evidência e limites

`tests/intros.mjs` exercita o módulo compilado e a implementação PHP/JS com relógio simulado; `tests/http-cache.mjs` verifica os cabeçalhos e as respostas condicionais; `tests/image-delivery.mjs` verifica negociação, aliases, hashes, cache e ranges; `tests/admin-data.cjs` cobre leituras coordenadas, fotos, paginação, documentos e exportações.

Os resultados de imagens estão em `OTIMIZACAO_IMAGENS.json`; os das intros, em `VERIFICACAO_INTROS.json`. Os testes não substituem Lighthouse em dispositivos reais nem homologação no Apache/LiteSpeed de produção. O navegador permanece sob controle manual do usuário para autenticação; não foi recarregado durante esse passo.

Referências do servidor: [mod_rewrite](https://httpd.apache.org/docs/2.4/mod/mod_rewrite.html), [cabeçalhos](https://httpd.apache.org/docs/2.4/mod/mod_headers.html) e [compressão](https://httpd.apache.org/docs/2.4/mod/mod_deflate.html).
