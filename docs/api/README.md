# Documentação da integração

O PDF desta pasta consolida o contrato da API v2, com a logo e a identidade visual da Megabox. Não contém chaves utilizáveis nem dados reais de clientes.

O estado operacional atualizado está em [STATUS-DA-ENTREGA.md](../../STATUS-DA-ENTREGA.md). O backend foi publicado com a integração e a escrita desativadas; publicação de código não equivale a homologação ou liberação das chaves.

Arquivos normativos e exemplos: [guia](../../megabox-backend/docs/INTEGRACAO-BUBBLE-V2.md), [OpenAPI](../../megabox-backend/docs/bubble-v2.openapi.json), [Postman](../../megabox-backend/docs/bubble-v2.postman.json), [respostas fictícias](../../megabox-backend/docs/bubble-v2-initialize.json).

As chaves de teste e produção ficam somente em arquivos privados ignorados em `.runtime/credentials`, separados dos documentos públicos. Nunca enviar ao Bubble o arquivo de servidor que contém hashes/configuração e a chave de cifragem. A equipe integradora recebe apenas o arquivo destinado ao Bubble.
