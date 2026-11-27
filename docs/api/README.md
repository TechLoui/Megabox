# Documentação da integração

O PDF desta pasta consolida o contrato da API v2, com a logo e a identidade visual da Megabox. Não contém chaves utilizáveis nem dados reais de clientes.

O estado operacional atualizado está em [STATUS-DA-ENTREGA.md](STATUS-DA-ENTREGA.md). A chave de produção foi ativada, com leitura real do Firestore conferida. A chave de teste autentica a consulta de configuração, mas as operações e a escrita de teste ficam bloqueadas porque não existe ambiente de homologação separado. Os 111 testes funcionais são locais; nenhuma escrita de produção foi executada na conferência de ativação.

Arquivos normativos e exemplos: [guia](INTEGRACAO-BUBBLE-V2.md), [OpenAPI](bubble-v2.openapi.json), [Postman](bubble-v2.postman.json), [respostas fictícias](bubble-v2-initialize.json).

As chaves de teste e produção ficam somente em arquivos privados ignorados em `.runtime/credentials`, separados dos documentos públicos. Nunca enviar ao Bubble o arquivo de servidor que contém hashes/configuração e a chave de cifragem. A equipe integradora recebe apenas o arquivo destinado ao Bubble.
