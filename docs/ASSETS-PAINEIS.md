# Assets dos painéis

Modo usado: ferramenta integrada `image_gen`, sem CLI, API key externa ou substituição da logo. A edição atual usa ícones personalizados em WebP transparente nos menus, cabeçalho e banners; a coleção vetorial inicial desses pontos foi substituída conforme a revisão solicitada. Controles mecânicos de formulário mantêm seus símbolos funcionais.

## Ilustração preservada

Arquivo do projeto: `public_html/assets/admin/overview-logistics.webp`. A revisão seguinte do preview Fernly retirou o banner grande da Visão geral para colocar os indicadores no topo. A arte anterior permanece disponível no pacote, sem ser carregada por essa tela.

Cópia original de trabalho: `output/imagegen/overview-logistics.png`, fora do Git. A ferramenta salvou o original em `C:/Users/Lenovo/.codex/generated_images/01a21812-11ec-7280-83c3-e129e0187ef1/exec-5130172e-7bd9-4565-8671-b7a494cd9b2c.png`; o asset selecionado foi copiado para o projeto e convertido para WebP de 900×600, preservando transparência. O arquivo público tem 77.172 bytes. A arte é decorativa, sem texto, sem dados e sem significado funcional; sua ausência não bloqueia o painel.

Prompt final enviado:

> Use case: stylized-concept. Asset type: compact decorative illustration for Grupo Megabox logistics management dashboard, an elegant real enterprise app, not a webpage mockup. Create a single premium miniature isometric 3D logistics composition: an elegant white small delivery truck with deep purple side panel, two neat stacks of wood pallets, three rounded shipping boxes with purple seams, an abstract warehouse dock frame in frosted lavender glass, connected by one graceful flowing purple route curve. Object group occupies center-right of a wide landscape image with generous empty space around objects. Sophisticated restrained design, white ceramic and satin violet, soft ambient occlusion, rounded edges but precise realistic proportions, subtly luminous lilac, muted warm wood. Brand palette purple #730790, dark violet #421053, lavender #cda8e0, clean white. Transparent background with genuine alpha, no backdrop, no floor rectangle, natural soft transparent shadows only. Soft studio lighting, calm professional mood. No text, no letters, no numbers, no logos, no people, no green or blue, no interface elements. High-quality polished coherent geometry, intended to render at 250px wide in a 170px-tall dashboard hero.

## Ícones personalizados e banners

Os banners de Envios, Clientes, Usuários, Produtos e serviços, Relatórios e Mapa de calor usam o ícone gerado correspondente, sem placa ou fundo individual, com texto em HTML. A logo exibida é o arquivo oficial já existente `imagens_megabox/logo_megabox.png`.

A coleção tem 16 imagens em `public_html/assets/panel-icons/`, 256×256, 172.398 bytes no total. A transparência dos arquivos finais foi verificada. A preparação remove somente margens transparentes, normaliza a ocupação do canvas e codifica WebP; não adiciona fundos. Originais e folha de revisão ficam em `output/imagegen/panel-icons/`, fora do Git e do ZIP de hospedagem. [ICONES-PAINEIS-ASSETS.json](ICONES-PAINEIS-ASSETS.json) registra caminhos e hashes. [ICONES-PAINEIS-PROMPTS.md](ICONES-PAINEIS-PROMPTS.md) contém todos os prompts finais.
