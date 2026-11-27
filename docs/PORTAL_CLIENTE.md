# Portal do cliente e páginas de acesso

O portal do cliente continua usando os componentes JavaScript exportados no ZIP, servidos pelo roteador PHP. Resumo, Envios, Filiais e Perfil, seleção da filial, filtros, anexos, confirmação de entrega e relatos de problemas permanecem nos componentes existentes. Esta etapa não reconstruiu o frontend do cliente em PHP.

As correções são reproduzidas automaticamente ao final de `node scripts/migrate.mjs`, que importa `scripts/refine-client-ui.mjs` depois da cópia e da correção das URLs de API. Os hashes de destino no inventário são calculados após esse refinamento. Também é possível executar `node scripts/refine-client-ui.mjs` isoladamente. O script exige uma ocorrência exata de cada trecho esperado, é idempotente e registra os três chunks e seus hashes em `docs/CLIENT_UI_PATCHES.json`. O original extraído não é alterado. Não renomear os chunks sem atualizar as referências e o roteador.

O roteador injeta `assets/client-portal-support.js` antes dos chunks das rotas do cliente/cadastro e inclui hashes de versão nas URLs dos scripts alterados. Isso evita reutilizar os arquivos antigos que o site distribuía com cache prolongado. O bridge `php-compat.js` mantém chamadas de API antigas na mesma origem e força a navegação completa quando muda o pathname e a origem ou o destino é uma rota privada. Mudanças de query/hash dentro do mesmo pathname continuam locais, incluindo a seleção de filial.

## Correções aplicadas

- A troca de filial limpa imediatamente perfil e envios anteriores e fecha detalhes/fotos/relatos de outra filial. A carga usa AbortController quando disponível e uma geração de requisição. Uma resposta atrasada nunca substitui a seleção atual. Perfil e envios são publicados juntos depois de ambas as respostas válidas; falhas HTTP, de rede e de JSON aparecem na mensagem do portal. Não existem novos writes de dados nessa carga.
- Perfil autenticado com papel ainda desconhecido mostra explicação, nova verificação, orientação para retomar pelo convite e saída da conta. A espera de autenticação também mostra um estado visível. Perfis da equipe são encaminhados ao painel PHP correspondente.
- Cadastro interrompido conserva a conta Firebase, inclusive quando a API responde com erro HTTP. Foi removida a exclusão automática da conta. O navegador guarda em `sessionStorage` somente UID, e-mail normalizado e horário por até 24 horas; senha, convite e ID token nunca são persistidos por esta implementação.
- Para retomar, a pessoa informa novamente a senha e precisa autenticar o mesmo UID/e-mail do indício local. O código rejeita papéis `admin`/`seller` e consulta as filiais antes de repetir o cadastro. Uma conta de cliente já concluída segue para o login sem reaproveitar o convite nem sobrescrever o perfil. Conta ativa sem filial pede atendimento. Sem indício válido, e-mail já usado segue pelo login normal. Envios simultâneos do mesmo cadastro são bloqueados em memória.
- Login administrativo/vendedor e recuperação têm formulário POST, rótulos e foco visível, botões com alvos de pelo menos 44px, anúncio de erros, estado de envio e prevenção de clique duplo. Respostas HTML inesperadas e falhas de conexão têm mensagens úteis. CSRF expirado busca uma sessão nova sem reenviar a senha automaticamente. Recuperação preserva a área de retorno; a prévia de leitura informa que não enviará e-mails.

As cores, logo, hero e fontes existentes são mantidos. Os GIFs desktop/mobile, duração e lógica das intros não foram modificados. Nenhum código de rastreamento foi removido. A validação pública de 251 snapshots continua sem diferenças de markup além das correções já previstas na migração.

## Validação local

Resultados executados nesta etapa, com dados simulados e nenhuma requisição de produção:

- `node tests/client-portal.mjs`: 43 verificações. Executa as factories reais dos chunks de cadastro, portal e guard em VM, incluindo recarga fria com `sessionStorage`, senha/UID/papel/expiração, resposta perdida após conclusão, erros HTTP, ausência de exclusão e persistência de segredos, troca concorrente de filiais, cancelamento e publicação conjunta.
- `node tests/access.mjs`: 20 verificações. Executa o script de acesso em DOM simulado e renderiza a view PHP para conferir estados, POST, recuperação por papel, CSRF, navegação segura e intro.
- `node tests/compat.mjs`: 26 verificações. APIs e corpos de requisição, beacon/XHR, cliques e History API, preservação de query/hash, navegação entre áreas privadas.
- `node tests/client-delivery.mjs`: 15 verificações. Renderiza as três rotas reais pelo roteador PHP local, confirma helper antes dos consumidores, hashes atuais nas referências aos chunks e preservação do GTM; não chama APIs externas.
- `node tests/public-audit.mjs`: 251 rotas/snapshots, 5.556 referências HTML e 271 referências CSS; nenhuma falha ou aviso.
- `node tests/intros.mjs`: 115 verificações, 12 factories de intro preservadas; hashes e duração dos dois GIFs iguais aos originais.

## Limites

Os testes acima não criam contas reais, não consomem convites reais, não alteram clientes/filiais/envios e não enviam e-mails. A interface depende do JavaScript/Firebase SDK existente. A retomada após recarregar exige a mesma sessão de navegador com `sessionStorage` disponível, dentro de 24 horas, a senha informada novamente e o link original do convite; o token do convite não é salvo para reconstruir esse link. Outro navegador, armazenamento bloqueado ou prazo expirado exige login/recuperação e auxílio do vendedor. A página de recuperação e o backend seguem as configurações e credenciais do ambiente.
