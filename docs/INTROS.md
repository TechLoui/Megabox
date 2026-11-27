# Preservação das intros publicadas

A referência desta verificação é o ZIP recebido, incluindo seus GIFs e o módulo compilado `14220` (`IntroOverlay`). A fonte antiga do GitHub não foi usada para redefinir a animação. Nenhum GIF foi convertido, recompresso ou substituído.

| Arquivo | Conteúdo preservado | SHA-256 |
| --- | --- | --- |
| `/intro/intro-desktop.gif` | 583.920 bytes; 1920×1080; 125 frames; 4.160 ms nos frames | `9a0036e4967ff868715c7bb98cc9e0ea5e30486f982d09528cbee92c2b5f056e` |
| `/intro/intro-mobile.gif` | 769.406 bytes; 1080×1920; 122 frames; 4.060 ms nos frames | `ba873f7c1b896890e59b1a15fed48f966b5b4b58eb4d05d867969c6a35f53693` |

Os arquivos publicados são idênticos byte a byte aos originais. A duração do overlay é **4.100 ms** nos dois tamanhos, conforme o código do ZIP, mesmo com a pequena diferença entre as durações internas dos GIFs. O código original não aplica uma transição CSS adicional: os efeitos visuais fazem parte dos próprios frames.

## Rotas e implementação

| Rotas com intro no ZIP | Preservação na versão PHP |
| --- | --- |
| `/`, `/catalogo`, `/produtos-e-servicos`, `/cadastro/cliente`, `/login/cliente` | Mantêm o runtime compilado original, sem uma segunda intro sobreposta. |
| `/login/administrador`, `/login/vendedor`, `/login/recuperar` | A tela PHP de acesso carrega `assets/intro.css` e `assets/intro.js`, reproduzindo o ciclo original. |

As 12 definições compiladas originais da intro permanecem com lógica idêntica nos chunks distribuídos. Os painéis de administrador, vendedor e cliente não recebem uma intro nova: essa não era a experiência encontrada nas respectivas páginas do ZIP.

## Ciclo preservado

- Em telas de até **1024 px**, inclusive, é usado o GIF mobile; acima disso, o desktop.
- O overlay ocupa toda a viewport, sobre fundo preto, com `z-index: 60`, e a imagem usa `object-fit: cover`.
- O GIF é carregado com `loading="eager"` e texto alternativo `Intro Grupo Megabox`. Ele não é carregado de forma preguiçosa enquanto já está em exibição.
- O encerramento normal ocorre 4.100 ms após a montagem. Existe também um encerramento de segurança em 6.000 ms, independente do carregamento da imagem.
- Mudar de lado do breakpoint durante a exibição troca o GIF e reinicia o timer de 4.100 ms; o limite de 6.000 ms da montagem original continua valendo.
- `?heatmap=1` desativa a exibição da intro, como no ZIP, para não cobrir a prévia do mapa de calor.
- Não foi criado um bloqueio de “mostrar apenas uma vez” em sessão ou armazenamento local. Uma nova montagem pode mostrar a intro novamente, conforme a experiência original.
- O HTML de acesso permanece utilizável quando JavaScript não executa, porque não contém um overlay estático cobrindo o formulário. Timers e listeners são removidos quando a intro nativa termina.

O código publicado não contém botão de pular, tratamento de `prefers-reduced-motion`, bloqueio de scroll ou controle especial de foco. Essas decisões não foram inventadas na migração. Alterar esse comportamento exige uma decisão específica, pois o pedido atual é manter as intros.

## Verificação

Execute:

```powershell
node tests/intros.mjs
```

O teste verifica hashes e metadados dos GIFs, preservação das funções compiladas, referências dos snapshots, ligação das três telas PHP e ausência de duplicação nas páginas legadas. Um relógio e um DOM simulados executam tanto a função compilada original quanto o runtime nativo para conferir os limites de 1024/1025 px, encerramentos em 4.100/6.000 ms, troca de viewport, listeners antigos e a exceção do heatmap.

O resultado é salvo em [VERIFICACAO_INTROS.json](VERIFICACAO_INTROS.json). Não há requisições a produção nem automação de navegador nesse teste. A inspeção visual no navegador permanece separada, especialmente enquanto a tela está sob controle manual do usuário.
