# Validação de entrada da integração Bubble

Implementação isolada em `src/integrations/bubble/validation.ts`. Importar o módulo não inicializa Firebase, lê credenciais ou faz rede. Os testes usam apenas valores e bytes fictícios locais.

## CNPJ numérico e alfanumérico

A referência é o [Manual de Cálculo do DV publicado pela Receita Federal](https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/documentos-tecnicos/cnpj/manual-dv-cnpj.pdf), disponível no [catálogo técnico oficial](https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/documentos-tecnicos/cnpj). A consulta documental foi feita em 27/11/2026.

O algoritmo usa doze caracteres alfanuméricos ASCII e dois verificadores numéricos. Cada caractere recebe seu valor ASCII menos 48; os pesos de 2 a 9 são percorridos da direita para a esquerda, com módulo 11, em duas etapas. O exemplo didático oficial `12.ABC.345/01DE-35` foi reproduzido no teste. Os CNPJs numéricos continuam usando seus verificadores originais. [Perguntas e respostas oficiais](https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/perguntas-e-respostas/cnpj/cnpj-alfanumerico.pdf).

`cnpj(value)` aceita a string canônica de 14 posições ou a máscara completa `XX.XXX.XXX/XXXX-DD`. Converte letras ASCII para maiúsculas e conserva zeros à esquerda. Não remove caracteres desconhecidos: máscara parcial, espaços internos, letras Unicode semelhantes, verificadores alfabéticos e dígitos incorretos são recusados. Sequências numéricas integralmente repetidas também são recusadas.

O retorno canônico serve para comparação e índices. Validação de formato/DV não consulta cadastro, prova existência/atividade/titularidade ou autoriza unir contas. Os testes numéricos são vetores de validação matemática; não representam clientes cadastrados ou consultados por este trabalho.

## Demais campos

| Função | Contrato |
| --- | --- |
| `object(body, allowed)` | Objeto JSON simples, campos superiores permitidos, sem getters/classes/símbolos/chaves de protótipo/ciclos ou coerção. Limites de 32 níveis, 20.000 nós e 10 MiB de texto/chaves. |
| `text(value, field, max=200, required=false)` | String Unicode bem formada, sem controles; trim e limite em bytes UTF-8. Campo opcional ausente retorna string vazia; números/booleanos não viram texto automaticamente. |
| `identifier(value, field='identificador')` | Valor ASCII exato de 1 a 180 caracteres: início alfanumérico, `_` ou `-`, seguido desses caracteres ou ponto. Não aceita espaços, slash, backslash, URL ou `%` codificado. |
| `email(value)` | Mailbox ASCII dot-atom e domínio DNS, até 254 caracteres. Sem espaços/controles, local até 64; somente o domínio é convertido para minúsculas. Não remove pontos/tags nem une identidades. |
| `date(value, field)` | Data de calendário `AAAA-MM-DD`, anos 0001–9999, com regra gregoriana de ano bissexto. Não normaliza datas inexistentes nem aceita horário/fuso. |

## Política local de PDF

`pdf(bytes, name)` retorna somente `sha256`, `size_bytes`, `content_type: application/pdf` e o nome validado. Os bytes originais não são reescritos. A política é de aceitação conservadora, **não um parser completo, conversor, sanitizador ou antivírus**, e não comprova conteúdo fiscal/autenticidade.

- Até 5 MiB; nome simples terminado em `.pdf`, até 120 bytes UTF-8, sem caminho, URL, controles, dupla extensão executável ou nome reservado conhecido.
- Assinatura `%PDF-1.0` até `%PDF-1.7`, ou `%PDF-2.0`, no início dos bytes, seguida por fim de linha; marcador `%%EOF` no final, permitindo apenas espaços de PDF depois dele. Cabeçalhos HTML/EXE/ZIP e arquivos anexados depois do EOF são recusados.
- Inspeção lexical de nomes PDF, incluindo escapes hexadecimais, para recusar JavaScript, ações adicionais automáticas, lançamento, conteúdo rico, arquivos embutidos, ações externas específicas e criptografia. Palavras em texto literal e conteúdo de página não são tratadas como ações apenas por conterem `javascript` ou `/JS`.
- `OpenAction` é aceito quando o valor direto comprova somente destino de página/zoom local: array de destino ou dicionário direto GoTo com esse array, sem ações encadeadas/campos extras. Formatos compactos e escapes de nomes são cobertos. Referência indireta/nome de destino não resolvido ou valor ambíguo é recusado; o lexer não tenta adivinhar a resolução de objetos/atualizações incrementais.
- Streams de objetos são inspecionados quando sem filtro ou com um único FlateDecode, sem DecodeParms. Encadeamentos/filtros não suportados são recusados. Expansão agregada até 8 MiB, 100 streams de objetos e inspeção com limites de complexidade/profundidade.

Um PDF legítimo criptografado, com anexos embutidos (inclusive XML/PDF híbrido), ação inicial indireta não resolvida ou compressão de objetos fora da política pode ser recusado. Isso deve ser apresentado como restrição do formato aceito, sem dizer que o arquivo é malware. Os padrões comuns testados passam; compatibilidade com todo gerador de PDF não foi comprovada. Assinaturas visuais, texto dentro do documento e validação lexical não substituem conferência fiscal ou análise especializada de arquivos.

Verificação: `node --import tsx --test tests/bubble-validation.test.ts` passou 10 testes agrupados, com casos positivos/negativos para todos os helpers, objetos com acesso malicioso, Unicode/bytes, exemplo oficial de DV, datas, nomes, PDFs ativos, destinos iniciais locais/indiretos/ambíguos, objetos comprimidos, encadeamento e limite de expansão. Compilação TypeScript estrita do módulo passou. Nenhum serviço externo ou registro real foi usado nos testes.
