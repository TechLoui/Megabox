# Preservação das funções e dos dados existentes

Referência funcional: publicação do ZIP. O repositório antigo fornece a base de implementação e não substitui os contratos da publicação. O modo padrão continua consultando a mesma API Railway e o mesmo Firebase. Não foi criado outro banco nem executada migração automática de clientes, vendedores ou remessas.

| Área | Compatibilidade verificada | Evidência atual |
| --- | --- | --- |
| Páginas e mídia | 251 rotas, HTML, estilos, imagens, vídeos, fontes, modelo 3D, rastreadores | Auditoria de arquivos e navegação pública |
| Catálogo atual | IDs, todos os metadados persistidos e imagens da API existente | Nove registros e sete imagens reais conferidos, sem gravações |
| Contas existentes | Login consulta o papel atual antes de qualquer bootstrap; nenhuma regravação de perfil para login já autorizado | Seis comparações reais proxy/nativo pelos três perfis; 23 verificações HTTP de login/saída/escopo com conta QA |
| Clientes e filiais | `accountId`, `uid`, IDs originais, matrizes, coleção legada `partners`, vendedor responsável e campos adicionais | Fixtures legadas e comparação real: 67 clientes no escopo administrativo, seis no vendedor e uma filial no cliente testado |
| Envios existentes | Filial exata, vínculo com vendedor, datas brasileiras e ISO, fotos/documentos e ocorrências legadas | Comparação real: 126 remessas administrativas, dez do vendedor e cinco da filial do cliente; mesmas respostas nos dois modos |
| Arquivos | Campos `path`, `storagePath`, `url`, `downloadUrl`, nomes antigos, expiração de links e seleção cumulativa de fotos | Três amostras assinadas por comparação real, com leitura parcial 206, além dos testes de resolução e autorização |
| Usuários | Papel desconhecido e valores personalizados preservados ao editar; todas as páginas da API carregadas | Teste com 1.001 usuários e proteção contra falha/truncamento de página |
| Convites | Expiração, abertura, uso, timestamps e validade de 1 a 168 horas | Testes locais e cadastro real em convite QA descartável, com rejeição de reutilização; limpeza agendada na hospedagem ainda não executada |
| Ocorrências | Identificadores legados estáveis, resolução/reabertura, observação da resolução, fotos e propriedade | Testes dos handlers e fluxo real sobre remessa QA, removida ao final |
| Relatórios | CSV com todos os contatos carregados no período, vírgulas e aspas; PDF com resumo, interesses, páginas, dispositivos e contatos | Comparação autenticada real e download de CSV/PDF pelo navegador; cinco seções do PDF exercitadas |
| Portais de cliente e vendedor | Rotas e scripts atuais preservados; a mesma API recebe os parâmetros e o Bearer | Navegador com dados reais: seis abas administrativas, duas de vendedor e quatro de cliente, desktop e mobile de 390px sem overflow observado |
| Pixels e e-mails | Códigos de pixels preservados e recuperação implementada | Coleta nas contas de anúncios e entrega real de e-mail ainda não homologadas |

## Conferência dos dados privados

A prévia de consulta usa a API de produção e bloqueia gravações, exclusões, criação de convites, cadastro e recuperação por e-mail. O download autorizado de um anexo continua funcionando. Seu login deve ser feito pela interface; a senha não precisa ser enviada na conversa.

`tests/live-authenticated.php` comparou respostas diretas da API atual com as respostas da aplicação PHP nos modos proxy e nativo: 11 recursos de administrador, sete de vendedor e seis de cliente em cada modo. Todos os seis relatórios passaram, com três amostras de anexos em cada um e recusas 403 para acessos incompatíveis com o papel. O resultado registra quantidades, campos e hashes, sem exportar os dados pessoais nem os tokens. As listas respeitam os limites do contrato e os downloads usam amostras; isso não constitui conferência de cada anexo existente.

Os relatórios `VALIDACAO_DADOS_REAIS_{proxy,native}_{admin,seller,client}.json` registram a paridade dos recursos autorizados exercitados. No administrador, foram comparados 67 clientes, 126 remessas, 77 usuários Auth, nove perfis de vendedor retornados pela API, nove itens de catálogo e três status. São contagens dos registros existentes; o perfil legado adicional de vendedor foi preservado.

Também foram executadas 40 verificações de gravação usando somente registros QA novos e identificados, seguidas de nove verificações de limpeza. Dez coleções mantiveram os mesmos registros e campos persistidos antes/depois, os dois usuários Auth QA foram removidos e não foram criados eventos de analytics nem enviados e-mails. O login comum atualizou metadados normais de último acesso de três contas no Firebase Auth, sem mudar suas permissões. Veja [VALIDACAO_GRAVACOES_REAIS.json](VALIDACAO_GRAVACOES_REAIS.json) e [VALIDACAO_LOGIN_REAL.json](VALIDACAO_LOGIN_REAL.json).

O estado observado é **homologado localmente com dados e serviços reais no escopo descrito**. As credenciais foram mantidas em runtime privado ignorado. Produção não foi alterada; configuração do Apache/LiteSpeed e cron, recebimento dos pixels e entrega de e-mails continuam pendentes. O modo padrão proxy permanece ativo até a configuração e validação do destino de hospedagem.
