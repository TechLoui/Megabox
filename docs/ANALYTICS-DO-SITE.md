# Análise do site e mapa do Brasil

Revisão de **30/11/2026**, para o site de produção **sem a proposta de substituição do Bubble**. A área **Mapa de calor**, no painel administrativo, reúne acessos, permanência, cotações, caminhos de navegação e distribuição geográfica. O endereço antigo continua compatível. A interface usa gráficos e mapa do Brasil, sem iframe do site e sem gravação de sessões para reprodução.

Esta revisão inclui os leads atuais e antigos já armazenados no Firebase. O diagnóstico, as verificações locais e o estado de publicação estão em [VALIDACAO-LEADS-ANALYTICS-20261130.md](VALIDACAO-LEADS-ANALYTICS-20261130.md). A revisão anterior, de 27/11, tem registros próprios e não comprova a publicação destas novas alterações.

## Diagnóstico e padrão de abertura

A conferência de leitura encontrou **201 leads existentes**, com datas de **27/02/2026 a 27/11/2026**, distribuídos em **108 grupos de cidade/UF informados**. Esses contatos tinham localização declarada no formulário, mas não tinham localização aproximada do visitante registrada. O recorte de 90 dias mostrava 88 cotações; o mapa pela origem do visitante não conseguia posicioná-las. Portanto, um mapa vazio nessa base não significava ausência de leads.

O painel passa a abrir com **Todo o histórico**, métrica **Cotações** e base **Cidade informada na cotação**. Os registros são interpretados na leitura e reconciliados com os eventos correspondentes. Os documentos originais não são reescritos para alimentar o mapa.

## Como consultar

Entrada: `/painel/administrador/?tab=heatmap`. Escolha todas as páginas ou uma página, dispositivo, período e localização. A lista permite buscar cidade, UF ou página, filtrar registros históricos e atuais, ordenar pela data e consultar 20 registros por página. O CSV exporta todos os registros do resultado selecionado, incluindo os que estão nas outras páginas da tabela.

O período padrão é **Todo o histórico**. Os períodos relativos e os intervalos personalizados continuam disponíveis até 90 dias. As datas delimitam dias completos em **UTC**, incluindo as duas datas. Horários conhecidos são apresentados em São Paulo. Quando a origem informa somente uma data, o dia é mantido sem conversão de fuso e aparece **sem horário**; o CSV conserva `YYYY-MM-DD`.

O filtro de cidade possui três bases distintas:

| Base | O que significa | Limite de interpretação |
| --- | --- | --- |
| Origem aproximada do visitante | Cidade/UF estimadas pelo endereço de rede, por consulta local à base DB-IP City Lite no servidor. | É uma estimativa. VPN, operadora, rede móvel e ausência de correspondência podem mudar ou impedir o resultado. |
| Cidade da página acessada | Município ou região associados ao conteúdo da página. Para uma cotação, considera a página de origem registrada. | Acessar uma página de Goiânia não comprova que o visitante esteja em Goiânia. |
| Cidade informada na cotação | Cidade/UF declaradas no formulário. É a base padrão para consultar os leads preservados. | Não localiza os demais visitantes nem comprova presença física. Visualizações desta base ficam indisponíveis. |

Pode-se combinar estado e cidade ou selecionar um ponto/linha do mapa. Ao escolher **Acessos** quando a base atual é a cidade informada na cotação, a interface troca para a origem aproximada do visitante. Ao voltar para a cidade informada, a métrica volta para cotações.

A base municipal contém **5.571 municípios**, e o mapa possui as **27 UFs**. As sugestões ajudam a busca; é possível digitar uma cidade ausente das sugestões. No agrupamento por cidades, são desenhados os **20 pontos com maior movimento** no recorte. O agrupamento por estados considera as 27 UFs. Regiões administrativas e bairros com UF válida podem contribuir para o estado, sem receber coordenadas de outro município. Pontos próximos são separados visualmente com uma linha até a posição original, sem alterar números ou filtros.

Registros sem localização reconhecida permanecem na cobertura e na lista. Não recebem pontos inventados. A cidade declarada, a cidade da página e a localização aproximada do visitante não são usadas como substitutas umas das outras.

## Leads, cobertura e contato

O total de **Leads e cotações** reúne os eventos de envio do formulário e os documentos de lead que não possuem evento correspondente. Um par reconciliado entra uma única vez. A reconciliação usa identificadores de origem e, para registros antigos, uma combinação única de data, sessão e página; não compara nome, telefone ou e-mail. Correspondências ambíguas são sinalizadas e não fundidas silenciosamente.

A tabela distingue **Histórico preservado**, **Registro do formulário** e **Evento do site**, e informa se existe navegação medida. Página, dispositivo, data ou localização ausentes aparecem como não registrados. Um lead antigo sem medição não ganha tempo ativo, visitantes, sessões ou caminho fictícios. O funil de navegação usa somente os eventos efetivamente observados.

Em **Todo o histórico**, um lead sem data participa do total e pode aparecer no mapa quando tem localização reconhecida, mas não recebe um dia artificial no gráfico. Num período delimitado, ele continua visível na lista como **Fora da contagem do período**, sem entrar nos totais desse intervalo. A cobertura informa a quantidade sem data separadamente.

O relatório estatístico e o CSV de resumo não incluem nome, empresa, e-mail, telefone, CNPJ ou mensagem. O botão **Ver contato** faz uma consulta individual protegida, somente após a ação do administrador. A resposta preenche um modal de leitura; fechar o modal impede que uma resposta atrasada o reabra. O CSV neutraliza valores que poderiam ser interpretados como fórmulas.

## O que cada indicador mede

| Indicador | Definição |
| --- | --- |
| Visualizações | Páginas registradas como acessadas. Recarregar conta uma nova visualização. Leads preservados não criam visualizações. |
| Visitantes | Identificadores anônimos observados na navegação ou em ações medidas; não correspondem necessariamente a pessoas distintas. Um documento de lead isolado não comprova uma visita medida. |
| Sessões | Identificadores de visita observados em visualizações ou ações medidas. A sessão do novo coletor expira após 30 minutos sem atividade. |
| Tempo ativo médio | Média do tempo ativo acumulado por visualização com medição. Abas ocultas, perda de foco e tempo após 60 segundos sem interação deixam de somar permanência. |
| Rolagem média | Média da maior profundidade nas visualizações com medição. Não comprova leitura. |
| Interesse em cotar | Clique no convite para cotação, separado do início e do envio do formulário. |
| Início do formulário | Primeira interação com o formulário naquela visualização. |
| Leads e cotações | União reconciliada dos eventos de envio e dos documentos de lead preservados, no recorte. Não representa venda, entrega de mensagem ou confirmação de atendimento. |
| Cotações com evento | Envios com evento observado, usados na etapa final do funil medido. Pode ser menor que o total de leads preservados. |
| Cotação atribuída à origem | Página registrada como origem da cotação, separada da URL em que o formulário foi enviado. Uma página de cidade pode encaminhar ao formulário da página inicial. |
| Conversão por sessão | Sessões observadas com cotação vinculada divididas pelas sessões observadas. Registros preservados sem evidência independente de navegação ou evento não criam sessão nem conversão. |
| Saída | Última página conhecida de uma sessão nova, com início conhecido e sem atividade há pelo menos 30 minutos. Sem amostra suficiente, fica indisponível. |
| Rejeição | Entre sessões novas encerradas e mensuráveis: uma visualização, menos de 10 segundos ativos e nenhuma cotação. |

Os caminhos até a cotação exibem apenas passos registrados, até os 20 mais recentes de cada caminho. Página de entrada, página anterior e convite para cotar têm significados próprios. A interface não reconstrói a navegação anterior ao coletor.

O gráfico usa dias nos recortes curtos e **meses quando Todo o histórico ultrapassa 90 dias**. A série mensal soma os registros por mês; seu identificador `YYYY-MM-01` é uma chave de agrupamento, não uma afirmação de que os envios ocorreram no primeiro dia.

## Atualização, limites e transporte

Com a atualização automática habilitada, o painel verifica a revisão de cotações a cada **30 segundos**. Uma nova cotação altera essa revisão e invalida o cache. Acessos e permanência são consultados novamente em ciclos de aproximadamente **5 minutos**, mesmo sem nova cotação. A atualização fica suspensa enquanto a aba está oculta e evita interromper o preenchimento dos filtros.

Cada consulta carrega até **20 mil registros por coleção**, com uma leitura adicional para detectar excesso. Eventos, visualizações e agregados priorizam os registros mais recentes do intervalo. O arquivo de leads usa uma janela estável por identificador do documento, para incluir datas antigas em formatos diferentes ou ausentes; essa janela não promete priorizar os leads mais recentes quando a coleção ultrapassar o limite. `quality.truncated` e `quality.truncatedCollections` indicam resultados parciais. As somas descrevem apenas o material carregado, e saídas/rejeição dependentes de janela completa ficam indisponíveis.

O arquivo de leads e os relatórios usam cache de até 5 minutos, invalidado pela revisão de leads. Ler todo o histórico não significa uma exportação completa ou um backup do Firebase.

O navegador envia tempo/rolagem cumulativos; o servidor mantém o maior valor medido. Para a cotação, o coletor prefere `fetch` com `keepalive`, verifica a resposta e repete falhas transitórias de forma limitada, mantendo o mesmo identificador. Uma tentativa ainda sem confirmação pode usar `sendBeacon` na saída. O servidor reconhece o identificador repetido, impedindo que o reenvio duplique o lead. Isso melhora a coleta, mas não oferece garantia de entrega com o navegador offline ou encerrado à força.

## API administrativa

As consultas abaixo exigem sessão/autenticação de administrador. Vendedor, cliente e acesso anônimo não recebem os dados globais ou o contato individual.

| Método e endpoint | Uso |
| --- | --- |
| `GET /api/analytics/insights?period=all&geoBasis=lead` | Histórico completo dentro dos limites de leitura, com cotações, localização declarada, lista sem dados de contato e cobertura. |
| `GET /api/analytics/insights?days=30&geoBasis=visitor` | Período relativo de 1 a 90 dias. Aceita também `fromDay` e `toDay`, ambos obrigatórios num intervalo personalizado. |
| `GET /api/analytics/revision` | Revisão e data da última cotação, para atualização automática. |
| `GET /api/analytics/lead-records/:id` | Consulta individual de contato por identificador original, com resposta sem cache. Não altera o documento. |

`period=all` não pode ser combinado com `fromDay`/`toDay`. Os filtros adicionais são `page`, `device`, `geoBasis`, `state` e `city`. A resposta inclui `period`, `seriesGranularity`, `leads`, `leadSummary`, `geo`, `quality` e os indicadores existentes. `leadSummary` diferencia envios com evento, registros sem evento, correspondências, ausências de data/página/dispositivo/localização e correspondências ambíguas. A lista não inclui campos de contato.

`POST /api/analytics/events` continua sendo a entrada pública de coleta. O modo comercial `privacyMode: "lead_only"` registra somente uma solicitação explícita de cotação e os campos permitidos do formulário, sem criar evento de navegação ou identificadores de visitante. Ele não é uma autorização para consultar os relatórios.

## Privacidade e preservação da operação

O escopo da coleta é o site público, incluindo páginas de cidades. Login, cadastro, painéis, APIs, páginas de erro, iframe e a prévia `?heatmap=1` não entram na nova medição. Os pixels e fluxos comerciais existentes continuam separados.

A localização aproximada é consultada em base local no backend Railway. O IP é usado transitoriamente e **não é persistido nos registros de análise**. Um token assinado e temporário permite salvar apenas a localização validada. O coletor não guarda esse token em armazenamento persistente, não pede GPS e não envia o IP para uma API externa de geolocalização. No modo PHP nativo sem base local, a localização permanece desconhecida.

Do Not Track e Global Privacy Control interrompem a medição de comportamento e a criação de identificadores. Uma cotação que a própria pessoa enviar pode ser preservada como solicitação comercial, com os campos do formulário, página e data de recebimento, **sem** sessão, identificador anônimo, visualização, dispositivo ou localização por IP. Esse registro não alimenta o funil de navegação nem é rotulado como histórico antigo.

O monitoramento de navegação não lê valores de campos, senhas, conteúdos digitados, query strings nem grava a tela. Dados de contato são tratados exclusivamente no fluxo explícito do formulário e na consulta administrativa individual. Os pixels anteriores mantêm seu comportamento próprio.

Esta revisão não migra ou reescreve clientes, vendedores, filiais, usuários, documentos, permissões ou envios operacionais. Os leads antigos são interpretados em leitura. Novas coletas utilizam as coleções de análise e os metadados de revisão. Os backups de código anteriores foram preservados e não equivalem a um novo backup do banco.

## Publicação e verificação

**Backend publicado e conferido na Railway em 30/11/2026; frontend publicado pelo usuário e conferido em Chrome no domínio, com 201 cotações, mapa preenchido e ranking geográfico real.** O serviço atual, com raiz em `megabox-backend`, mantém Firebase, variáveis e integrações existentes. O build prepara a base DB-IP local e confere sua integridade; fontes e licenças estão em [GEO-DATA-LICENSES.md](GEO-DATA-LICENSES.md).

Para novas publicações, enviar somente o conteúdo da pasta **`dist/megabox-public_html-atualizada/`**, incluindo `.htaccess` e os diretórios internos, diretamente à raiz pública da Hostinger. A entrega é uma pasta pronta para copiar, sem ZIP. Preservar `api_mode=proxy` para a API Railway atual. A hospedagem PHP não precisa instalar Node, MMDB ou chaves da integração Bubble para consultar a análise nesse modo. Sequência geral: [SUBIR-NA-HOSTINGER.md](SUBIR-NA-HOSTINGER.md).

A pasta atual corresponde ao conteúdo de `public_html`; o inventário e os hashes ficam em `docs/PACOTE.json`. A conferência real retornou 201 cotações em 108 grupos de cidade/UF, sem alteração dos documentos originais; consulte o registro de validação.

A ordem backend → site deve ser mantida em futuras atualizações para evitar um painel novo contra uma API antiga. Na conferência de destino, validar acesso administrativo, negação dos outros perfis, histórico completo, mapa por cidade declarada, consulta individual, CSV, troca de bases, atualização automática e carregamento dos scripts. Se aparecer o painel antigo sem seletor direto de localização ou sem a lista de leads, conferir o upload completo e invalidar cache/CDN.
