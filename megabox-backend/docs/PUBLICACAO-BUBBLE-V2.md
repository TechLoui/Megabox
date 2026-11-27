# Publicar a API no serviço atual

Roteiro e inventário registrados antes da implantação. A autorização e a publicação efetivamente executadas, a branch ativa e os testes posteriores estão em `STATUS-DA-ENTREGA.md`, na raiz. A ativação das chaves continua separada.

Alvo confirmado por metadados Railway, sem alterar recursos: projeto Megabox `9303f73a-0bb7-48e3-8963-1dc4382eb9c6`, serviço `42d0c034-1414-4325-a83f-d1ea4a7f47e9`, ambiente production `9fd4e58d-3487-4cce-bb68-5cf73ff028a4`. A implantação publicada `5aa8789c-64c1-4630-a8b0-073da9dbc592` usa o commit `49da3f45338eb60120d647e2652307326e7d7df3`, mesma base desta alteração, repositório `TechLoui/Megabox`, branch `main`, raiz `megabox-backend` e porta 8080.

O código foi preparado em `codex/bubble-integration-api`, num worktree separado. Nenhuma variável, serviço, banco, bucket, usuário, domínio ou implantação da Railway foi alterado. O site PHP original e a proposta Diretor V7 permanecem separados.

## Conteúdo da alteração

Rotas e módulos B2B próprios, montados antes do parser geral, sem substituir as rotas do portal. O middleware de login reconhece uma marca assinada `bubbleManaged` somente nos usuários novos criados pela integração. Os endpoints antigos de upload passam a impedir sobrescrita dos PDFs imutáveis da integração, conferir seus proprietários atuais e limitar os novos usuários gerenciados a seus próprios arquivos/ocorrências. As pastas antigas para usuários não gerenciados conservam o comportamento anterior. As dependências permanecem nas versões do package-lock existente; somente metadado de versão Node foi acrescentado.

## Ordem de implantação

1. Revisar o patch e os testes. Conferir que `main` e o serviço ainda estão no commit base esperado; se avançaram, reconciliar e testar antes do merge.
2. Obter confirmação para publicar no serviço de produção. A mudança de código provoca nova implantação; não executar push em `main` ou aceitar alterações Railway antes dessa confirmação.
3. Publicar primeiro com todas as flags novas desligadas, preservando as variáveis Firebase atuais. Conferir `GET /api/health`, autenticação atual, leitura autorizada dos painéis e resposta desativada da v2, sem criar registros reais.
4. Provisionar/configurar projeto Firebase/Auth/bucket e portal de teste separados. Conferir domínios autorizados do link de definição de senha, ambiente de login, status e vendedor de teste. As rotas normais do backend continuam usando produção; o portal de teste precisa de API nativa/teste adequada.
5. Instalar somente hashes das chaves e a chave de cifragem pelo canal privado. A proposta privada inicia `BUBBLE_INTEGRATION_ENABLED=0`, `BUBBLE_TEST_WRITE_ENABLED=0`, `BUBBLE_PRODUCTION_WRITE_ENABLED=0` e entradas `enabled=false`. Nada é ativado pela geração de arquivos.
6. Ativar primeiro a chave/teste e as flags correspondentes, validando HTTPS pelo proxy privado confiável. Executar o fluxo completo com dados fictícios na base test e conferir o portal de teste. Não inicializar POST no Live.
7. Após homologação e aceite do escopo, ativar produção com limites e vendedor aprovados. Por padrão a chave gerencia contas criadas pela própria integração; acesso a contas antigas exige `account_ids` explícitos, sem ampliar para todos automaticamente. Iniciar com um cadastro/envio de negócio autorizado, sem criar clientes de teste no banco de produção.

A publicação do código e a ativação da escrita são decisões separadas. O status expõe presença de configuração, não conexão homologada. Falta de configuração test nunca recorre ao Firebase de produção. A chave test não permite login no portal de produção.

## Recuperação e retorno

Desativar as flags de escrita ou as entradas da chave interrompe novas mutações da integração. Não apagar dados criados para tentar retornar o código. Se necessário, o deployment anterior tem rollback disponível; preservar o diário de operações e objetos já gravados para conciliação. Operações RUNNING/RECOVERY_REQUIRED exigem conferência de UID, reserva e objeto pelo responsável; nunca desbloquear ou repetir uma criação às cegas.

As respostas de senha/link ficam cifradas, com AAD por ambiente/integração/operação, e são omitidas do endpoint de consulta do diário. A janela de replay sensível é 15 minutos; depois, o retorno é redigido. A senha Firebase não expira automaticamente por esse prazo. Preservar a chave de cifragem privada durante a janela de recuperação; não enviá-la ao desenvolvedor Bubble.

Credenciais são geradas offline por `npm run bubble:credentials`, em arquivos diferentes para Bubble e servidor, ignorados pelo Git e excluídos do pacote. O arquivo `.bubble.private.json` destina-se aos campos privados do API Connector; `.server.private.json` contém somente a proposta de variáveis e hashes/chave de cifragem e não deve ser compartilhado com o Bubble.

## Limites a homologar

As suítes usam provedores falsos e HTTP loopback, não Firestore/Auth/Storage reais. A varredura conservadora de clientes/partners tem limite de mil documentos por coleção e recusa criação quando não comprova ausência; não é uma migração nem um índice global mantido por todos os escritores legados. As edições antigas de cadastro têm tratamento histórico de CNPJ e precisam de conferência específica para uso humano de CNPJ alfanumérico. A API v2 valida ambos os formatos; isso não afirma reformulação de todas as telas antigas.

A validação de PDF limita tamanho/estruturas e conteúdo ativo conhecido; não é antivírus ou validação fiscal. Documentos legados sem tamanho bloqueiam novos anexos para evitar ultrapassar a cota sem medição. A API não apaga nem reduz os anexos existentes. Configuração de proxy, domínio, direitos do serviço e fluxo de login precisam de teste no destino antes da ativação Live.
