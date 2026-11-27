# Megabox → material para integrar no Bubble

**Código validado localmente com 111 testes. Consulte `STATUS-DA-ENTREGA.md`, na raiz do projeto ou junto ao PDF, para o resultado da publicação e da homologação. Publicar o código não ativa as chaves nem libera escrita.**

Endereço da integração no serviço atual (uso sujeito ao estado de ativação):

```text
https://megabox-production.up.railway.app/api/integrations/bubble/v2
```

É o backend Node/TypeScript já utilizado pelo portal. A entrega não substitui o site pelo frontend antigo do GitHub. Homologação e produção usam a mesma URL da integração, mas cada chave seleciona seu próprio ambiente no servidor. Teste exige Firebase/Auth/Storage realmente separados; não basta selecionar Development no Bubble.

| Passo | Chamada | O que guardar no Bubble |
| --- | --- | --- |
| Consultar cadastro por CNPJ | `GET /clients/lookup?cnpj=...` | IDs de conta e filial autorizados, quando encontrados |
| Cadastrar cliente/matriz | `POST /clients` | `account_id`, `branch_id` e seu `external_id` estável |
| Cadastrar filial | `POST /clients/{account_id}/branches` | `branch_id` retornado, dentro da mesma conta |
| Criar acesso novo | `POST /clients/{account_id}/users` | `login_email`, `initial_password`, `login_url`, `password_setup_link`; tratar a senha e o link de definição como segredos |
| Consultar status permitidos | `GET /statuses` | Usar o nome exato do status cadastrado |
| Criar envio | `POST /shipments` | ID retornado; pedido, número/data de NF, previsão e status são campos separados |
| Anexar NF/boleto PDF | `POST /shipments/{id}/documents` | Documento retornado; enviar bytes multipart, PDF bruto ou Base64, sem fornecer uma URL para o servidor buscar |
| Atualizar envio | `GET /shipments/{id}`, depois `PATCH /shipments/{id}` | Enviar `expected_version` e `expected_revision` atuais |
| Conferir resultado interrompido | `GET /operations/{operation_id}` | Estado da operação, sem senha/link de definição |

Todas as mutações exigem `Idempotency-Key` estável. Reutilizar **a mesma chave e os mesmos dados** em tentativas após timeout. Alterar conteúdo com a chave anterior dá conflito; trocar a chave para contornar operação incerta pode repetir uma ação de negócio e não é o procedimento correto.

Cada conta tem um login e pode ter várias filiais. O fluxo nunca recupera a senha existente nem redefine um usuário só porque o e-mail coincidiu. A senha inicial é retornada apenas para identidade nova. Seu retorno privado fica disponível por 15 minutos para repetição idempotente; isso **não dá expiração automática à senha**. O cliente deve definir a própria senha pelo link apropriado. Não guardar senhas em campos comuns, logs, Option Sets ou exemplos do inicializador.

Configurar API Connector com **Private key in header**, `Authorization`, valor privado completo `Bearer ...`. Usar as chaves Development/Live correspondentes e workflows de servidor. Não enviar o arquivo de configuração do servidor ou credenciais Firebase ao Bubble. O arquivo destinado ao Bubble contém somente as duas credenciais de integração e seus ambientes.

Para tipos e exemplos completos, usar [INTEGRACAO-BUBBLE-V2.md](INTEGRACAO-BUBBLE-V2.md), [OpenAPI](bubble-v2.openapi.json), [coleção Postman](bubble-v2.postman.json) e [respostas fictícias](bubble-v2-initialize.json). Inicializar uma chamada POST no Bubble pode executá-la; usar schema/resposta fictícia ou homologação isolada, nunca dados Live para descobrir os tipos.

NF neste contrato significa número/data e arquivo PDF anexado ao envio. Esta API não emite nota, gera boleto bancário, registra pagamento nem migra o banco Bubble. Os painéis consultam os registros e arquivos nas coleções atuais; precisam atualizar a consulta para mostrar alterações externas. Teste de login deve usar portal de homologação compatível com o Firebase de teste.
