# Documentação da integração

O PDF desta pasta consolida o contrato da API v2, com a logo e a identidade visual da Megabox. Não contém chaves utilizáveis nem dados reais de clientes.

O estado operacional atualizado está em [STATUS-DA-ENTREGA.md](STATUS-DA-ENTREGA.md). A chave de produção foi ativada, com leitura real do Firestore conferida. A chave de teste autentica a consulta de configuração, mas as operações e a escrita de teste ficam bloqueadas porque não existe ambiente de homologação separado. Os 111 testes funcionais são locais; nenhuma escrita de produção foi executada na conferência de ativação.

Arquivos normativos e exemplos: [guia](INTEGRACAO-BUBBLE-V2.md), [OpenAPI](bubble-v2.openapi.json), [Postman](bubble-v2.postman.json), [respostas fictícias](bubble-v2-initialize.json).

Os documentos versionados não contêm chaves. As credenciais de origem ficam em arquivos privados ignorados em `.runtime/credentials`. O guia curto de produção pode incluir a chave autorizada em um PDF privado, gerado em `output/pdf/` e copiado para a pasta externa de entrega; ele nunca deve entrar no Git ou em `public_html`. Nunca enviar ao Bubble o arquivo de servidor que contém hashes/configuração e a chave de cifragem.

Conferência mais recente: [VALIDACAO-ENTREGA-PRODUCAO.json](VALIDACAO-ENTREGA-PRODUCAO.json). O guia privado tem cinco páginas, somente a credencial de produção, conexão/API Connector, campos essenciais, anexos, idempotência e pendências de homologação. Não substitui o contrato completo desta pasta.

O arquivo [megabox-respostas-exemplo.json](megabox-respostas-exemplo.json) acompanha o guia curto para a inicialização manual dos tipos; contém somente respostas fictícias, sem chaves nem dados de clientes reais.
