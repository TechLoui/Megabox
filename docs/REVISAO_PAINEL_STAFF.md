# Revisão dos painéis administrativo e de vendedor

A revisão preservou a identidade roxa, o logotipo e os contratos existentes. Administradores mantêm as seis áreas de gestão; vendedores acessam seus clientes e envios, com autorização aplicada pela API.

| Área | Fluxos conferidos |
| --- | --- |
| Envios | Cliente e filial, previsão brasileira, status, fotos, documentos legados, ocorrências e edição sem reassociar o destino |
| Clientes | Contatos, filiais, vínculo com vendedor, cadastro manual, link de senha e convites temporários |
| Usuários | Perfis, acesso ativo/inativo, edição segura de contas sem papel definido e paginação completa |
| Produtos e serviços | Itens, materiais, preço, imagens, situação e categorias |
| Relatórios | Período, interesses, contatos, CSV de todo o período e PDF com cinco seções |
| Mapa de calor | Página, dispositivo, período, prévia e controle de exibição das cores |

Foram corrigidos estados de consulta que poderiam parecer listas vazias após uma falha. As ações aguardam os dados necessários, e a primeira inclusão de envio encaminha para os cadastros de cliente e status quando faltam esses pré-requisitos. Dados anteriores continuam visíveis durante atualizações.

Os formulários identificam campos obrigatórios, mantêm cabeçalho e ações acessíveis durante a rolagem, bloqueiam controles durante o salvamento e focam a mensagem de erro quando uma operação falha. Cancelar ou fechar pelo teclado libera os arquivos e o estado do formulário. A prévia somente consulta permite leituras e downloads e desativa ações de alteração.

No celular, o menu fechado sai da navegação por teclado. Abrir o menu informa seu estado e bloqueia o foco no conteúdo de fundo; fechar ou pressionar Escape devolve o foco ao botão. Tabelas largas recebem foco para rolagem, e os controles têm áreas de toque maiores. O estado ativo/inativo dos itens aparece explicitamente no catálogo.

## Evidências

- `tests/admin-dom.mjs`: **62 verificações**, executando a view PHP e o JavaScript da aplicação com dados e respostas simulados. Inclui todas as abas, os formulários, falhas de autorização e salvamento, modo de consulta, datas, downloads e navegação mobile.
- `tests/admin-data.cjs`: **16 grupos funcionais**, incluindo filiais, permissões preservadas, datas, documentos, fotos, atualização concorrente, links temporários, usuários, CSV e PDF real.
- `tests/native-admin.php`: **52 verificações** de administração, convites e cadastro, incluindo a proteção de contas internas contra recadastro como cliente.
- [Login HTTP real de QA](VALIDACAO_LOGIN_REAL.json): **23 registros sanitizados**, com autenticação, escopos, saída, recuperação bloqueada e limpeza da sessão local. Esse roteiro usou apenas a conta exclusiva de QA e consultas; não alterou registros de negócio nem enviou e-mails.

Para reproduzir a simulação DOM, crie a pasta `.runtime/test-dom`, instale `happy-dom@20.14.6` com `pnpm --dir .runtime/test-dom add happy-dom@20.14.6 --ignore-scripts` e execute `node tests/admin-dom.mjs`. A dependência é exclusiva dos testes e não faz parte da hospedagem.
