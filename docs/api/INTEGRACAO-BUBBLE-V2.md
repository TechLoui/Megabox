# Integração Bubble → Megabox API v2

**Contrato da implementação validada localmente com 111 testes.** O código Node foi preparado a partir do backend existente (commit de origem `49da3f45338eb60120d647e2652307326e7d7df3`). Consulte `STATUS-DA-ENTREGA.md`, na raiz do projeto ou junto ao PDF, para o resultado da publicação e da homologação. Este contrato não comprova chave ativa, configuração do Bubble ou homologação com dados reais. Nenhuma chamada de escrita destes exemplos foi enviada à Railway.

Base da integração; uso sujeito ao estado de publicação e ativação:

```text
https://megabox-production.up.railway.app/api/integrations/bubble/v2
```

O Bubble será consumidor da API Node no serviço existente. Esta v2 é separada da extensão PHP v1 de consulta de anexos; suas chaves e rotas não são intercambiáveis. NF, pedido e boleto nesta API são **metadados e PDFs fornecidos pelo integrador**. Não há emissão fiscal, validação fiscal, geração de boleto, cobrança bancária ou alteração de pagamento.

## Material fornecido

| Arquivo | Uso |
| --- | --- |
| [bubble-v2.openapi.json](bubble-v2.openapi.json) | OpenAPI 3.0.3 dos 10 caminhos/11 operações atuais. |
| [bubble-v2.postman.json](bubble-v2.postman.json) | Coleção de exemplos com chave vazia, base fictícia e execução de teste bloqueada inicialmente. |
| [bubble-v2-initialize.json](bubble-v2-initialize.json) | Pedidos/respostas fictícios; copiar somente o objeto `responses.<chamada>` escolhido para inicialização manual. O wrapper deste arquivo não é resposta da API. |
| [VALIDACAO-CNPJ-PDF.md](VALIDACAO-CNPJ-PDF.md) | Regras de UTF-8/IDs/CNPJ/datas/PDF e limitações da inspeção. |

Todos os contatos, identificadores, senhas, links e documentos desses arquivos são fictícios. O exemplo didático de CNPJ alfanumérico vem da Receita; validação de DV não prova cadastro ou titularidade. Os exemplos não representam exportação do Bubble nem registros reais da Megabox.

## Autenticação, ambiente e escopo

Todas as chamadas usam cabeçalho privado:

```text
Authorization: Bearer <CHAVE_PRIVADA_DO_AMBIENTE>
Accept: application/json
```

O formato é `mbx_bubble_test_` ou `mbx_bubble_production_`, seguido por 43 caracteres Base64URL. Não há chave utilizável neste documento. Token Firebase, cookie de painel e a chave PHP v1 não autenticam a v2. Requisições com `Origin` são recusadas: o consumo deve ocorrer no servidor, não no navegador.

**Test e production usam a mesma URL planejada.** O hash da chave e seu vínculo no servidor escolhem o ambiente; não existe parâmetro para o Bubble selecionar outro projeto. O prefixo textual sozinho não cria isolamento. O ambiente test exige projeto Firebase/Auth e bucket próprios, diferentes dos de produção. Ausência ou conflito da configuração bloqueia a operação; não há fallback para o Firebase de produção. Um nome “Development” no Bubble também não transforma uma chave Live em chave de teste.

O escopo abrange contas criadas pela mesma integração no mesmo ambiente e/ou `account_ids` explicitamente autorizados. Não existe `all_clients` automático. Capacidades concedidas individualmente: `clients:create`, `clients:read`, `branches:create`, `users:create`, `shipments:write`, `shipments:read`, `documents:write`. Criar cadastro não concede poder administrativo; campos como `role`, claims, vendedor arbitrário, bucket ou caminho Storage não fazem parte do pedido. O vendedor é definido no servidor e o cadastro/filial preserva o vínculo conferido.

## Fluxo e chamadas

| Chamada | Capability | Conteúdo/resultado |
| --- | --- | --- |
| `GET /status` | Chave válida | Ambiente, capacidades e presença da configuração. `configured`/`write_enabled` não comprovam conexão; `connection_verified` é false. |
| `POST /clients` | `clients:create` | Cria cadastro da conta e matriz; **não cria login**. |
| `POST /clients/[accountId]/branches` | `branches:create` | Cria filial vinculada à conta; não cria outro usuário. |
| `POST /clients/[accountId]/users` | `users:create` | Cria somente uma identidade Firebase nova e retorna acesso inicial. |
| `GET /clients/lookup?cnpj=...` | `clients:read` | Resolve cadastro autorizado por CNPJ; não amplia escopo. |
| `GET /statuses` | `shipments:read` | Lista `name` exato dos status disponíveis. |
| `POST /shipments` | `shipments:write` | Cria envio para conta/filial autorizadas. |
| `GET /shipments/[shipmentId]` | `shipments:read` | Consulta envio, anexos, `version` e `revision`. |
| `PATCH /shipments/[shipmentId]` | `shipments:write` | Atualiza campos permitidos com os dois controles de concorrência. |
| `POST /shipments/[shipmentId]/documents` | `documents:write` | Recebe PDF binário/Base64 e o vincula ao envio. |
| `GET /operations/[operationId]` | Chave da mesma integração/ambiente | Consulta resultado público, sem senha ou link de configuração. |

Os colchetes são a sintaxe de parâmetros da URL no API Connector. Os IDs vêm das respostas; CNPJ, e-mail e número da NF não substituem `account_id`, `branch_id` ou `shipment_id`. HEAD equivalente aos GET é tratado pelo Express sem corpo.

### Cadastro, filial e usuário

`POST /clients` exige `external_id` mais oito campos cadastrais: `cnpj`, `legal_name`, `contact_name`, `email`, `phone`, `address`, `city`, `state`. `branch_name` é opcional e usa Matriz quando ausente. Retorna `account_id`, `client_id`, `branch_id`, `external_id`, `cnpj`, `created` e os campos da operação. Os três IDs da matriz são iguais; ainda não existe usuário Auth nesta etapa.

`POST /clients/[accountId]/branches` exige `external_id`, `cnpj`, `branch_name`, `address`, `city`, `state`. `legal_name`, `contact_name`, `email`, `phone` podem ser omitidos e herdar os da conta. Uma filial tem ID próprio e compartilha o `account_id`. A API mantém **um login por conta, com várias filiais**; não oferece login independente por filial, edição de cliente/filial ou criação de vendedor/admin nesta versão.

CNPJ numérico/alfanumérico é recebido como texto, com DV válido; letras/zeros são preservados e o retorno é canônico. Cadastro/filial não é unido automaticamente a outro por CNPJ ou e-mail. CNPJ existente ou reservado provoca 409 e exige conciliação; a implementação também confere os cadastros legados. Lookup fora do escopo retorna 404; múltiplos vínculos conflitantes retornam `cnpj_ambiguous`/409. A varredura atual é limitada a 1.000 registros por coleção `clients`/`partners`: excesso retorna `client_lookup_incomplete`/503, sem escolher um resultado parcial.

`POST /clients/[accountId]/users` exige `email`; `display_name` é opcional. UID ou e-mail já existente provoca 409: a API não redefine senha, converte papel nem reutiliza acesso existente. Uma criação nova retorna `uid`, `login_email`, `initial_password`, `login_url`, `password_setup_link`, `created`, `account_id` e os campos da operação. O e-mail de contato da conta autorizada é alinhado ao login criado; outros dados e filiais não são substituídos.

**A senha inicial não expira automaticamente e não há bloqueio nativo obrigando troca no primeiro login.** O usuário deve configurar/alterar a senha pelo fluxo apropriado. A janela de 15 minutos refere-se à recuperação da resposta criptografada da operação, não ao TTL da senha ou do link Firebase. A mesma operação concluída pode recuperar sua resposta original nessa janela; depois `initial_password` e `password_setup_link` são null e `credentials_replay_expired` é true. A implementação não presume que o ciphertext foi apagado fisicamente nesse instante.

Não gravar senha/link em texto puro no banco Bubble, logs, esquema de inicialização ou campos visíveis. Use a resposta somente no fluxo autorizado de entrega ao usuário. `GET /operations/...` nunca devolve esses segredos, mesmo dentro da janela. Falha parcial de identidade exige revisão pelo responsável, não uma nova criação/reset automático.

### Envios, NF, datas e status

`POST /shipments` exige `external_id`, `account_id`, `branch_id`, `code`, `eta`, `status`. Opcionais: `order_number`, `invoice_number`, `invoice_date`, `description`. `code` é o código do envio; NF e pedido têm campos separados. `eta` e `invoice_date` usam `AAAA-MM-DD`; a data de NF opcional pode ser vazia. A API conserva o formato interno de previsão utilizado pelos painéis legados e devolve `eta` normalizado mais `eta_original`.

Obtenha `status` por `GET /statuses` e envie o **name exato**, com acentos/caixa; não envie seu `id` nem crie status por esta integração. Os nomes dos exemplos são fictícios e dependem do ambiente de homologação. Os dados de NF/pedido também são acrescentados à descrição compatível com o painel; isso não constitui documento fiscal.

Antes de PATCH, faça GET e envie `expected_version` inteiro e `expected_revision` exatamente como recebidos, além de ao menos um dos campos editáveis: `code`, `eta`, `status`, `order_number`, `invoice_number`, `invoice_date`, `description`. Não é possível mover conta/filial nem substituir `documents` por PATCH. A revisão detecta também alterações de painéis legados que não incrementam `version`.

Em `version_conflict` ou `revision_conflict`, consulte novamente e prepare uma atualização revista com **nova** chave, depois de resolver o conflito. Em timeout/resultado incerto do mesmo pedido, mantenha corpo e chave originais. Upload de documento incrementa a versão; faça novo GET antes do PATCH seguinte.

### PDFs de NF/boleto

O caminho é `POST /shipments/[shipmentId]/documents`, com `Idempotency-Key`. `external_id` identifica o documento dentro do envio; `kind` aceita apenas `nf` ou `boleto`. Escolha um modo:

| Modo | Dados |
| --- | --- |
| `multipart/form-data` | Um campo binário `file`, `external_id`, `kind`; `name` opcional, usa filename do arquivo quando ausente. `sha256` opcional. Não definir manualmente o boundary. |
| `application/pdf` | PDF no corpo; headers obrigatórios `X-File-Name`, `X-External-Id`, `X-Document-Kind`; `X-Content-Sha256` opcional. Preferir nome ASCII nesse header; multipart aceita nome UTF-8. |
| `application/json` | `external_id`, `name`, `kind`, `pdf_base64`; `sha256` opcional. Base64 canônico sem prefixo `data:`. |

Limites: 5 MiB por PDF, 20 anexos e 50 MiB por envio incluindo reservas pendentes, JSON de até 8 MiB. A API calcula o hash; se informado, SHA-256 precisa ser hexadecimal minúsculo e coincidir. Nome até 120 bytes UTF-8, sem URL/caminho. Não existe busca de arquivo por URL fornecida pelo Bubble: o workflow precisa enviar os bytes. A inspeção é conservadora, não antivírus nem validação fiscal; ver o documento de validação para PDFs ativos/criptografados/híbridos não aceitos.

O servidor gera o caminho privado, cria sem sobrescrever outro objeto e reserva/verifica o vínculo. Resposta contém `shipment_id`, `version`, metadados de `document`, `replayed` e campos da operação; não retorna caminho bruto ou URL pública. O GET do envio também retorna somente metadados. **Não há rota de download de PDF na v2 atual.** O acesso pelo painel segue sua autorização existente; a API PHP v1 de consulta, se futuramente publicada/configurada, continua sendo uma extensão separada.

Anexo legado sem tamanho confiável pode impedir novo upload até conciliação (`legacy_document_size_unknown`). Falha após armazenar ou durante o vínculo fica em recuperação: não trocar a chave para tentar novamente, nem excluir arquivos/registros existentes como compensação automática.

## Idempotência, quotas e erros

Todo POST/PATCH exige `Idempotency-Key`, 8–128 caracteres entre letras/números e `_ . : -`. Gere e salve uma chave por intenção de negócio **antes** de enviar. A identidade é compartilhada entre rotas da mesma integração/ambiente: usar a mesma chave em outro endpoint/corpo causa 409. Retry do mesmo pedido, inclusive após timeout, conserva a chave; não gerar uma chave aleatória em cada tentativa.

Operações concluídas conservam seu código HTTP original e acrescentam `operation_id`/`idempotency_replayed`. Reenvio da mesma entidade por outro pedido ainda exige conteúdo compatível com seu `external_id`; isso não é um mecanismo de atualização. `RUNNING` e `RECOVERY_REQUIRED` exigem conferência, sem recuperação destrutiva automática. O GET de operação devolve estado, datas, resultado público/erro e `credentials_included: false`.

| Limite atual | Valor |
| --- | --- |
| Requisições HTTP por chave/instância | 120/minuto |
| Novas operações reservadas por integração/ambiente | 60/minuto, compartilhadas entre categorias |
| Clientes / usuários por dia UTC | 200 / 200 |
| Filiais / envios por dia UTC | 1.000 / 5.000; PATCH compartilha a categoria de envios |
| PDFs por dia UTC / bytes | 1.000 / 512 MiB |

Reservas de operação contam mesmo quando a validação de negócio posterior falha. Replay idempotente não reserva outra operação. O limitador HTTP em memória não é quota global entre instâncias; as quotas de escrita usam Firestore.

Erros têm `{ "error": "codigo", "message": "mensagem" }`, com `operation_id`/`recovery_required` quando aplicáveis. 400: JSON/header inválido; 401: chave ausente/inválida/revogada; 403: expirada/sem capability/origem de navegador; 404: recurso/rota fora do escopo; 409: conflito/concorrência/operação em andamento; 413: tamanho; 415/422: formato/metadados; 423: escrita desabilitada; 429: aguardar `Retry-After: 60`; 503: configuração/provedor/recuperação. Não concluir workflow de criação em erro nem guardar sucesso presumido.

## Configuração no Bubble e no servidor

No API Connector use **Private key in header**, Key name `Authorization`, valor privado completo `Bearer ...`, com credenciais Development/Live correspondentes. Chave e credenciais de usuário não pertencem a Option Sets, URL, custom states ou defaults públicos. Configure chamadas como **Action** em workflows de servidor; mantenha autenticação no nível da coleção e execução de navegador desabilitada. [Autenticação oficial](https://manual.bubble.io/help-guides/integrations/api/the-api-connector/authentication), [segurança do API Connector](https://manual.bubble.io/help-guides/security/api-security/api-connector-security).

**Initialize Call faz uma requisição real e pode criar registros/usuários/anexos.** Prefira a resposta fictícia manual quando disponível; caso o editor exija execução, use exclusivamente ambiente test realmente isolado depois da publicação e configuração autorizadas. Inicializar não é simular; não usar credenciais Live para descobrir o schema. Copie um único objeto de resposta do JSON fornecido, mantenha IDs/CNPJ/datas como texto, números de versão/tamanho como number e flags como yes/no. No retorno sensível use placeholders fictícios; não deixe senha real no schema. Preserve parâmetros dinâmicos e remova defaults de exemplo que não devem ser enviados. [Chamadas/inicialização e tipos de corpo](https://manual.bubble.io/core-resources/api/the-api-connector/adding-calls).

A coleção Postman usa base fictícia e chave vazia. Seu pré-script ignora a chamada enquanto não houver habilitação explícita, URL conferida e chave test; não automatiza login, captura de senha ou configuração externa. Exige Postman com `pm.execution.skipRequest` no pré-request. Não executar a coleção inteira como workflow de negócio: escolher um dos três transportes de PDF, preencher IDs/resultados reais de teste e revisar versão/revisão antes de cada atualização. [Mecanismo oficial de pular requisição](https://learning.postman.com/docs/tests-and-scripts/write-scripts/postman-sandbox-reference/pm-execution).

Variáveis do servidor, somente pelo responsável autorizado:

| Variável | Função |
| --- | --- |
| `BUBBLE_INTEGRATION_ENABLED` | `1` abre a integração; padrão desabilitado. |
| `BUBBLE_INTEGRATION_KEYS_JSON` | Entradas com `key_id`, `integration_id`, `environment`, `enabled`, **hash** `token_sha256`, `capabilities`, `account_ids`, `seller_id`, `expires_at` UTC. Nunca enviar essa configuração/Firebase privado ao Bubble. |
| `BUBBLE_TEST_WRITE_ENABLED`, `BUBBLE_PRODUCTION_WRITE_ENABLED` | `1` abre escrita no ambiente correspondente; padrões desabilitados. |
| `MEGABOX_READ_ONLY` | Bloqueio global de escrita, inclusive da integração. |
| `BUBBLE_RESPONSE_KEY_BASE64` | Chave privada Base64 canônica de 32 bytes para AES-GCM das respostas sensíveis. Não confundir com chave do Bubble. |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_STORAGE_BUCKET` | Binding de produção existente. |
| `BUBBLE_TEST_FIREBASE_PROJECT_ID`, `BUBBLE_TEST_FIREBASE_CLIENT_EMAIL`, `BUBBLE_TEST_FIREBASE_PRIVATE_KEY`, `BUBBLE_TEST_FIREBASE_STORAGE_BUCKET` | Binding test separado; projeto e bucket precisam diferir dos de produção. |
| `BUBBLE_PORTAL_BASE_URL` | Portal HTTPS de produção, padrão atual; o login está em `/login/cliente`. |
| `BUBBLE_TEST_PORTAL_BASE_URL` | Portal HTTPS de teste separado, a configurar; criação de usuário test não deve apontar ao portal de produção. |
| `BUBBLE_TRUST_PROXY` | `1` somente no cenário de proxy confiável da Railway para HTTPS; não autoriza Origin de navegador. |

HTTP local é aceito somente fora de `NODE_ENV=production`; produção exige HTTPS direto ou o proxy privado confiável e protocolo encaminhado HTTPS. Cabeçalho arbitrário de um cliente público não deve ser usado para liberar esse acesso.

O teste do login exige portal PHP de homologação usando Auth/Firebase test, em modo nativo adequado, incluindo a configuração Firebase do navegador que faz o login. As rotas legadas Node continuam vinculadas à produção; não apontar o portal test para elas. A API de teste pode criar usuário test sem que ele possa entrar no portal de produção — isso é isolamento esperado, não motivo para copiar usuário/senha para produção.

No ambiente de produção corretamente configurado, os registros são gravados nas coleções já utilizadas pelo serviço/painéis. Os painéis precisam recarregar/reconsultar para enxergar os novos dados; não há promessa de atualização em tempo real. Testes locais de contrato não comprovam essa configuração no destino. Publicação, binding real do ambiente test, aceite de escopo/capacidades, instalação das chaves privadas e homologação pelo Bubble permanecem etapas separadas, sem ativação automática por estes arquivos.
