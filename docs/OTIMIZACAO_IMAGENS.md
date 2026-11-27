# Otimização de imagens sem alteração dos originais

Foram avaliados 12 conteúdos PNG únicos com pelo menos 256,000 bytes. 12 conteúdos passaram na validação e geraram 12 arquivos WebP, atendendo 23 URLs originais.

A seleção usa tamanho original multiplicado pela quantidade de páginas HTML distintas que referenciam o conteúdo, somando o uso de aliases idênticos. Os grupos das imagens hero-2.png e hero-3.png da página inicial são incluídos explicitamente. O limite é 12 conteúdos e dois workers simultâneos.

| Conteúdo representativo | Páginas HTML | Original | Variante aprovada |
| --- | ---: | ---: | --- |
| `/imagens_megabox/hero-2.png` | 195 | 2,123,652 B | 1,466,554 B; 30.94% menor |
| `/imagens_megabox/hero-3.png` | 1 | 2,439,189 B | 1,583,134 B; 35.1% menor |
| `/imagens_megabox/Paletes de plastico.png` | 184 | 3,502,816 B | 2,012,018 B; 42.56% menor |
| `/imagens_megabox/Paletes de madeira.png` | 184 | 2,671,527 B | 1,709,030 B; 36.03% menor |
| `/imagens_megabox/hero-paletenovo.png` | 184 | 2,565,299 B | 1,678,656 B; 34.56% menor |
| `/imagens_megabox/Paletes de metal.png` | 188 | 2,491,912 B | 1,657,802 B; 33.47% menor |
| `/imagens_megabox/palete-usado.png` | 38 | 2,938,826 B | 1,808,196 B; 38.47% menor |
| `/imagens_megabox/palete-eucalipto.png` | 2 | 3,420,453 B | 2,181,126 B; 36.23% menor |
| `/imagens_megabox/palete-pbr-plastico.png` | 2 | 3,216,456 B | 2,039,290 B; 36.6% menor |
| `/imagens_megabox/paletesquatroentradas.png` | 2 | 3,060,209 B | 2,056,470 B; 32.8% menor |
| `/imagens_megabox/palete-oneway.png` | 2 | 2,878,914 B | 1,894,670 B; 34.19% menor |
| `/imagens_megabox/palete-reversivel-plastico.png` | 2 | 2,847,357 B | 1,879,056 B; 34.01% menor |

Cada variante aprovada é pelo menos 10% menor. As dimensões e todos os bytes RGBA decodificados, incluindo RGB de pixels transparentes, são comparados por SHA-256. Os perfis ICC e os metadados EXIF/XMP são copiados e conferidos; a comparação EXIF desconsidera apenas o prefixo de contêiner Exif. PNG com gamma/cromaticidade não padrão, cores não suportadas ou animação é recusado. PNG sRGB com gamma 0,45455 permanece em sRGB no WebP. Dados auxiliares específicos do PNG, como DPI, continuam disponíveis no arquivo original preservado.

Os hashes de 327 arquivos originais de imagens, intros, vídeos, modelos e fontes foram comparados antes e depois: todos permaneceram iguais. Nenhum JPEG, GIF, MP4, intro, modelo, página, pixel de rastreamento ou dado do banco foi convertido ou alterado. Não há chamadas de rede nem acesso ao banco neste gerador.

## Entrega e fallback

`public_html/_app/image-variants.json` contém as URLs originais decodificadas e o arquivo WebP com nome SHA-256 do conteúdo. Todas as cópias byte a byte idênticas recebem o mesmo destino; seus nomes e arquivos originais continuam existindo. A variante deve ser usada apenas quando o navegador aceita explicitamente image/webp e não o recusa com q=0. O original é o fallback quando o navegador não aceita WebP, a variante falta ou o hash da origem mudou. MIME correto, Vary: Accept, ETags por representação e política de cache pertencem ao servidor PHP/Apache.

`public_html/_app/image-rewrite-rules.conf` contém 12 regras agrupadas, com padrões UTF-8 exatos e entre aspas, verificação de arquivo existente e recusa de q=0. O gerador não modifica `.htaccess`: o fragmento só passa a valer depois de integração explícita pelo responsável pela hospedagem.

## Reprodução

A geração foi validada com o Python e Pillow com libwebp incluídos no runtime do Codex. Essa dependência é de compilação; a hospedagem permanece PHP e não precisa de Python ou Pillow.

```powershell
& "C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt\dependencies\python\python.exe" scripts/optimize-images.py
```

O script usa por padrão `--max-images 12 --workers 2 --method 4`. `--analyze-only` mostra a seleção sem gerar arquivos. O encoder precisa oferecer `lossless=True` e `exact=True`. O processo trabalha em `.runtime/optimized-image-work/` e só copia variantes aprovadas para `public_html/assets/optimized-images/`.

Execute novamente o otimizador sempre que mudar um original estático. O manifesto registra hashes da origem e da variante para recusar associações antigas. O JSON desta documentação contém a seleção, as provas por imagem e os hashes dos originais antes/depois. A negociação HTTP final deve ser verificada separadamente no servidor de entrega.
