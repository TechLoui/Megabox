# Análise do site e mapa do Brasil

Revisão de 27/11/2026. A área **Mapa de calor**, no painel administrativo, reúne acessos, permanência, cotações, caminhos de navegação e distribuição geográfica. O antigo endereço de Mapa de calor continua compatível. A interface usa gráficos e o mapa do Brasil; não carrega uma página do site em iframe nem grava sessões para reprodução.

O escopo é o site público da Megabox, incluindo as páginas de cidades. Login, cadastro, painéis, APIs, páginas de erro e a antiga prévia `?heatmap=1` não entram na nova coleta. Os pixels e os fluxos comerciais existentes permanecem separados desta análise.

## Como consultar

Escolha uma página ou todas as páginas, dispositivo e período. As datas delimitam dias completos em **UTC**, incluindo as duas datas; os horários dos registros são apresentados em São Paulo. É possível buscar páginas, ordenar os indicadores, consultar os caminhos até a cotação e exportar a tabela em CSV.

O filtro de cidade possui três bases distintas:

| Base | O que significa | Limite de interpretação |
| --- | --- | --- |
| Origem aproximada do visitante | Cidade/UF estimadas pelo endereço de rede, por consulta local à base DB-IP City Lite no servidor. | É uma estimativa. VPN, operadora, rede móvel e ausência de correspondência podem mudar ou impedir o resultado. |
| Cidade da página acessada | Município ou região associados ao conteúdo da página. Para uma cotação, considera a página de origem registrada. | Acessar uma página de Goiânia não comprova que o visitante esteja em Goiânia. |
| Cidade informada na cotação | Cidade/UF que a pessoa declarou no formulário. | Não localiza os demais visitantes e não comprova presença física. Visualizações desta base ficam indisponíveis. |

Pode-se combinar estado e cidade ou selecionar um ponto/linha do mapa para filtrar. A base municipal contém **5.571 municípios**, e o mapa possui as **27 UFs**. As sugestões de cidade ajudam a busca; a ausência de uma cidade nas sugestões não impede digitá-la no filtro.

No agrupamento por cidades, são desenhados os **20 pontos com maior movimento** no recorte. O agrupamento por estados considera as 27 UFs. Nomes de regiões administrativas e bairros com UF válida podem contribuir para o estado, mas não recebem coordenadas de outro município. Registros sem UF ou coordenadas identificadas e acessos de fora do Brasil são apresentados na cobertura, sem pontos inventados. Pontos de cidades próximas são separados visualmente com uma linha até a posição de origem, preservando os números e os filtros.

## O que cada indicador mede

| Indicador | Definição |
| --- | --- |
| Visualizações | Páginas registradas como acessadas. Recarregar uma página conta uma nova visualização. |
| Visitantes | Identificadores anônimos observados no navegador; não correspondem necessariamente a pessoas físicas distintas. |
| Sessões | Identificadores de visita observados no período. A sessão do novo coletor expira após 30 minutos sem atividade. |
| Tempo ativo médio | Média do tempo ativo acumulado por visualização com medição. Abas ocultas, perda de foco e tempo após 60 segundos sem interação deixam de somar permanência. |
| Rolagem média | Média da maior profundidade alcançada nas visualizações com medição. Não comprova leitura do conteúdo. |
| Interesse em cotar | Clique em um convite para cotação, separado do início e do envio do formulário. |
| Início do formulário | Primeira interação com o formulário de cotação naquela visualização. Remontar o formulário não cria outro início. |
| Cotação enviada | Evento emitido pelo formulário validado e encaminhado pelo fluxo original. Não representa venda, entrega de mensagem ou confirmação de atendimento no WhatsApp. |
| Cotação atribuída à origem | Associação à página que levou à cotação, separada da URL em que o formulário foi enviado. Uma página de cidade pode gerar interesse e encaminhar para o formulário da página inicial. |
| Conversão por sessão | Sessões com cotação enviada divididas pelas sessões observadas, em percentual. Ações sem identificador não criam sessões fictícias. |
| Saída | Última página conhecida de uma sessão nova, com início conhecido e sem nova atividade há pelo menos 30 minutos. Sem amostra suficiente, fica indisponível. |
| Rejeição | Entre as sessões novas encerradas e mensuráveis: uma visualização, menos de 10 segundos ativos e nenhuma cotação enviada. |

Os caminhos até a cotação mostram somente passos efetivamente registrados, até os 20 mais recentes de cada contato exibido. Página de entrada, página anterior e convite para cotar têm significados próprios. A interface não reconstrói uma navegação anterior à instalação do coletor.

## Histórico, cobertura e atualização

Os eventos e os cliques antigos continuam disponíveis quando compatíveis. Tempo ativo, rolagem, localização e jornada que não foram medidos no passado não são calculados retroativamente. Um traço ou indicação de indisponibilidade representa ausência de medição; não equivale a zero.

Cada consulta tem um limite de 20 mil registros por coleção. Os registros mais recentes são priorizados. Ao atingir esse limite, o resultado informa que o recorte é parcial; saídas e rejeição que dependem de uma janela completa permanecem indisponíveis.

Com a atualização automática habilitada, o painel verifica a revisão de cotações a cada **30 segundos**. Uma nova cotação altera essa revisão e invalida o cache do relatório. Acessos e permanência são consultados novamente em ciclos de aproximadamente **5 minutos**, mesmo sem nova cotação. Consultas completas usam cache de até 5 minutos para evitar varrer o histórico em cada verificação. A atualização fica suspensa enquanto a aba está oculta e evita interromper o preenchimento dos filtros.

O navegador envia medições cumulativas de tempo/rolagem, incluindo saídas e retorno pelo histórico do navegador. O servidor conserva o maior valor medido e identifica repetições do mesmo evento. Isso evita somar duas vezes o tempo de um reenvio e duplicar a cotação pela mesma tentativa de transporte.

## Acesso e tratamento dos dados

Somente administradores autenticados consultam os relatórios, as jornadas e a revisão de novas cotações. Vendedores e clientes não recebem acesso às métricas globais por esta implementação.

A localização é consultada em base local no backend Railway. O endereço IP é usado transitoriamente nessa consulta e **não é persistido nos registros de análise**. A resposta de localização contém um token assinado e temporário; o coletor não guarda esse token em armazenamento persistente, e o servidor salva apenas a localização aproximada validada. Não é solicitado GPS. No modo PHP nativo sem base local de localização, o resultado permanece desconhecido.

O monitoramento de navegação não lê valores de campos, senhas, conteúdos digitados, query strings ou gravações da tela. Os dados de contato que o formulário original já enviava continuam em sua coleção de leads. Os novos relatórios estatísticos e geográficos não expõem nome, e-mail, telefone, CNPJ ou mensagem do contato. A nova coleta respeita Do Not Track e Global Privacy Control; os pixels anteriores mantêm seu comportamento próprio.

Clientes, vendedores, filiais, usuários, documentos, permissões e envios operacionais não são migrados ou reescritos para produzir essas métricas. Os novos registros ficam nas coleções de análise e em metadados de revisão de leads. Os backups de código anteriores foram preservados; não representam um novo backup do banco.

## Publicação

Atualizar primeiro o backend do **serviço atual da Railway**, com raiz em `megabox-backend`. O backend mantém os endpoints anteriores e acrescenta coleta enriquecida, relatório, revisão e localização. Preservar as variáveis Firebase e integrações existentes. O processo de build prepara a base DB-IP local e confere sua integridade; as fontes e licenças estão em [GEO-DATA-LICENSES.md](GEO-DATA-LICENSES.md).

Depois, publicar na **Hostinger** somente o conteúdo do novo `public_html`, incluindo `.htaccess` e os novos assets. Preservar `api_mode=proxy` apontando para a API Railway atual. A hospedagem PHP não precisa instalar Node, MMDB, dependências do backend ou chaves da integração Bubble para exibir o site e consultar a análise nesse modo. Caminhos e sequência geral estão em [SUBIR-NA-HOSTINGER.md](SUBIR-NA-HOSTINGER.md).

A ordem backend → site evita carregar um painel novo contra uma API antiga. Após a publicação, conferir autenticação de administrador, rotas de análise, versões dos scripts, consulta de localização e recebimento das novas métricas. O histórico operacional deve continuar acessível pelos mesmos painéis. O estado efetivamente publicado deve ser conferido no registro final de entrega; este documento descreve a implementação e a sequência de publicação.

## Verificação local desta revisão

Nesta conferência passaram **83 verificações PHP de analytics**, **120 verificações DOM dos painéis** e **292 verificações HTTP locais**, incluindo as 251 rotas, pixels, sessão, perfis, CSRF, proxy e proteção de arquivos privados. O DOM foi conferido novamente após os últimos ajustes de apresentação de datas e acessibilidade do mapa.

Os testes usam provedores e registros fictícios locais. Não enviam cotações ou e-mails reais nem gravam clientes, vendedores ou documentos no banco de produção. As métricas PHP e Node também foram comparadas em seis recortes, incluindo filtros geográficos e campanha com acentos, sem divergências nos valores e na cobertura.

A publicação Railway desta revisão foi conferida em 22 verificações reais de leitura, sem eventos analytics de teste nem mutações de negócio. Consulte [VALIDACAO-ANALYTICS-PRODUCAO.json](VALIDACAO-ANALYTICS-PRODUCAO.json). O pacote público permanece pendente de envio à Hostinger.
