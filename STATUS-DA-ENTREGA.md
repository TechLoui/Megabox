# Estado da entrega

Data: 27/11/2026. Branch: `codex/plataforma-php-integracao`.

- Site PHP: pacote validado sem proposta, com 251 rotas e mesmos dados externos. Publicação/homologação na Hostinger ainda pendente.
- Backend/API v2: código implementado, build aprovado e 111 testes locais isolados aprovados. Implantação no serviço atual Railway em preparação; consultar o registro final de implantação antes de usar.
- Integração: desativada por padrão. Chaves de teste e produção geradas em arquivos privados fora do Git; nenhuma está habilitada para uso.
- Homologação externa: Firebase/Auth/Storage de teste e portal de teste separados ainda precisam ser configurados. Os testes da v2 não usaram provedores reais.
- Dados/backup: esta reorganização não migra banco nem usuários e preserva os backups anteriores de código. Não representa backup novo do banco ou da hospedagem em operação.

A publicação do código e a liberação das chaves são etapas distintas. Ainda não executar chamadas de inicialização com escrita no Bubble Live.
