# Manual de integração Megabox

O PDF contém 36 páginas, 11 operações da API v2, os 17 esquemas OpenAPI e 141 campos (incluindo os campos de objetos aninhados), o guia completo, exemplos fictícios, configuração do API Connector, regras de idempotência, erros, quotas e política de PDF/CNPJ.

Logo oficial do portal, roxo `#730790` e gradiente da identidade Megabox. As chaves reais são entregues por arquivo confidencial separado e não entram no manual ou no Git.

O estado de publicação, ativação e homologação deve ser consultado em `STATUS-DA-ENTREGA.md`. Resultados locais não comprovam homologação com provedores reais.

## Gerar novamente

Dependências: Python 3, `reportlab`, `pypdf`, `Pillow` e as fontes Segoe UI/Consolas do Windows. O script aceita `--docs`, `--logo` e `--output`; por padrão usa os arquivos públicos ao lado deste README e a logo em `assets/`.

```text
python scripts/build_api_pdf.py --docs . --logo assets/logo_megabox.png --output megabox-api-integracao-v2.pdf
```

Para conferir visualmente, renderize todas as páginas com Poppler:

```text
pdftoppm -r 85 -png megabox-api-integracao-v2.pdf tmp/pdfs/page
```

A geração verifica presença dos esquemas e dos termos essenciais, texto extraível, ausência de caracteres de substituição e ausência de chaves de formato real. A edição entregue teve as 36 páginas renderizadas e inspecionadas em contact sheets, com capa e páginas densas abertas individualmente. A conferência geométrica com pdfplumber encontrou zero palavras fora dos limites da página. `QA-PDF.json` registra o hash da edição inspecionada.

Exemplos extensos podem aparecer quebrados visualmente no PDF. Para copiar JSON literal, utilize `bubble-v2-initialize.json` e OpenAPI, sem introduzir as quebras de diagramação.

## Guia privado de produção

`scripts/build_production_handoff.py` gera um guia curto de cinco páginas com a chave de produção, lendo apenas a credencial e o relatório de ativação fornecidos por argumentos. O PDF vai para `output/pdf/`, ignorado pelo Git; a pasta externa de entrega contém sua cópia. A chave de teste não é incluída. O script confere chave extraível, quantidade de páginas e ativação/leitura registradas. As cinco páginas da entrega foram renderizadas e revisadas visualmente. Não publicar esse PDF na raiz do site nem versioná-lo.

```text
python docs/api/scripts/build_production_handoff.py --credentials .runtime/credentials/bubble-v2-chaves.private.json --verification .runtime/deploy/integration-activation.json --expires-at 2027-02-25T10:53:10Z
```

Executar da raiz do repositório, depois de atualizar a conferência operacional. A entrega atual tem 111 testes locais e oito verificações de ativação aprovados; falta o fluxo completo de escrita real e a configuração do consumidor no Bubble. Consulte `VALIDACAO-ENTREGA-PRODUCAO.json`.

A data de validade deve ser conferida na configuração privada de servidor a cada nova edição. O script também gera `megabox-respostas-exemplo.json`, sem segredos, para a definição manual dos tipos no API Connector. Copiar somente a resposta da chamada escolhida, não o objeto externo do arquivo.
