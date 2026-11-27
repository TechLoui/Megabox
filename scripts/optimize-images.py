#!/usr/bin/env python3
"""Build a bounded set of verified, optional lossless WebP delivery variants.

No original is rewritten or deleted. The hosting runtime remains PHP; Pillow is
needed only to run this build script. Generated Apache rules are not activated.
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import hashlib
import html
import inspect
from io import BytesIO
import json
import os
from pathlib import Path
import re
import shutil
import sys
import time
from urllib.parse import unquote

try:
    import PIL
    from PIL import Image, WebPImagePlugin, features
except ImportError as error:
    raise SystemExit("A geração exige Pillow com suporte a WebP; a hospedagem PHP não precisa dele.") from error

PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
SOURCE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".avif", ".gif", ".mp4", ".glb", ".svg", ".ico", ".woff", ".woff2", ".ttf"}
FORCED_HOME_IMAGES = ("/imagens_megabox/hero-2.png", "/imagens_megabox/hero-3.png")
WEBP_ACCEPT = r"(^|,)[ \t]*image/webp[ \t]*(;[^,]*)?([ \t]*,|[ \t]*$)"
WEBP_Q_ZERO = r"(^|,)[ \t]*image/webp[ \t]*(;[^,;]*)*;[ \t]*q[ \t]*=[ \t]*0([.]0*)?[ \t]*(;[^,]*)?([ \t]*,|[ \t]*$)"


def sha256(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def atomic_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + ".tmp")
    temporary.write_text(text, encoding="utf-8", newline="\n")
    os.replace(temporary, path)


def snapshot_originals(public: Path) -> dict[str, dict]:
    originals = {}
    for path in sorted(public.rglob("*")):
        relative = path.relative_to(public).as_posix()
        if relative.startswith(("assets/optimized-images/", "_app/storage/")):
            continue
        if path.is_symlink() or (hasattr(path, "is_junction") and path.is_junction()):
            raise RuntimeError(f"Link não permitido na origem: {relative}")
        if not path.is_file() or path.suffix.lower() not in SOURCE_EXTENSIONS:
            continue
        if not path.resolve().is_relative_to(public.resolve()):
            raise RuntimeError(f"Arquivo fora de public_html: {relative}")
        data = path.read_bytes()
        originals["/" + relative] = {"bytes": len(data), "sha256": sha256(data), "actualPng": data.startswith(PNG_SIGNATURE)}
    return originals


def html_sources(public: Path) -> list[tuple[str, str]]:
    pages = []
    snapshots = public / "_app/pages"
    for path in sorted(snapshots.rglob("*.php")):
        relative = path.relative_to(snapshots).as_posix()
        route = "/" if relative == "index.php" else "/" + relative.removesuffix("index.php")
        text = path.read_text(encoding="utf-8")
        # Decode references for counting only; no source markup is rewritten.
        pages.append((route, unquote(html.unescape(text)).replace("\\/", "/")))
    return pages


def select_groups(originals: dict, pages: list, minimum: int, maximum: int) -> list[dict]:
    groups = {}
    for url, record in originals.items():
        if not record["actualPng"] or record["bytes"] < minimum:
            continue
        group = groups.setdefault(record["sha256"], {"sourceSha256": record["sha256"], "sourceBytes": record["bytes"], "aliases": []})
        group["aliases"].append(url)
    for group in groups.values():
        group["aliases"].sort()
        page_indices = set()
        use_counts = {}
        for alias in group["aliases"]:
            matches = {index for index, (_, text) in enumerate(pages) if alias in text}
            use_counts[alias] = len(matches)
            page_indices.update(matches)
        forced = [alias for alias in FORCED_HOME_IMAGES if alias in group["aliases"]]
        group["source"] = forced[0] if forced else sorted(group["aliases"], key=lambda alias: (-use_counts[alias], len(alias), alias))[0]
        group["htmlPageCount"] = len(page_indices)
        group["htmlExamples"] = [pages[index][0] for index in sorted(page_indices)[:8]]
        group["weightedScore"] = group["sourceBytes"] * len(page_indices)
        group["forcedHomeImages"] = forced
    ordered = sorted(groups.values(), key=lambda group: (-group["weightedScore"], -group["sourceBytes"], group["source"]))
    forced = [group for group in ordered if group["forcedHomeImages"]]
    if len(forced) > maximum:
        raise RuntimeError("O limite é menor que a quantidade de imagens obrigatórias da home.")
    selected = list(forced)
    for group in ordered:
        if len(selected) >= maximum:
            break
        if group not in selected and group["htmlPageCount"] > 0:
            selected.append(group)
    return selected


def normalized_exif(value: bytes) -> bytes:
    return value[6:] if value.startswith(b"Exif\x00\x00") else value


def metadata_bytes(value) -> bytes:
    if value is None:
        return b""
    if isinstance(value, bytes):
        return value
    if isinstance(value, str):
        return value.encode("utf-8")
    if isinstance(value, Image.Exif):
        return value.tobytes()
    raise ValueError("Tipo de metadado não suportado")


def standard_png_color(info: dict) -> bool:
    if "gamma" in info and abs(float(info["gamma"]) - 0.45455) > 0.00001:
        return False
    if "chromaticity" in info:
        expected = (0.3127, 0.3290, 0.64, 0.33, 0.30, 0.60, 0.15, 0.06)
        current = tuple(float(value) for value in info["chromaticity"])
        if len(current) != len(expected) or any(abs(a - b) > 0.00005 for a, b in zip(current, expected)):
            return False
    return True


def encode_group(public: Path, work: Path, group: dict, method: int) -> dict:
    result = dict(group)
    started = time.perf_counter()
    source = public / group["source"].lstrip("/")
    data = source.read_bytes()
    if sha256(data) != group["sourceSha256"]:
        raise RuntimeError(f"A origem mudou durante a geração: {group['source']}")
    if len(data) < 25 or data[24] > 8:
        return {**result, "accepted": False, "reason": "high_bit_depth_png"}
    with Image.open(BytesIO(data)) as image:
        if image.format != "PNG" or getattr(image, "n_frames", 1) != 1:
            return {**result, "accepted": False, "reason": "not_static_png"}
        if image.mode not in {"RGB", "RGBA", "P", "L", "LA"}:
            return {**result, "accepted": False, "reason": "unsupported_color_mode", "mode": image.mode}
        if max(image.size) > 16383:
            return {**result, "accepted": False, "reason": "webp_dimension_limit"}
        if not standard_png_color(image.info):
            return {**result, "accepted": False, "reason": "nonstandard_png_color_metadata"}
        image.load()
        pixels = image.convert("RGBA")
        rgba_hash = sha256(pixels.tobytes())
        metadata = {
            "icc_profile": metadata_bytes(image.info.get("icc_profile")),
            "exif": metadata_bytes(image.info.get("exif")),
            "xmp": metadata_bytes(image.info.get("xmp") or image.info.get("XML:com.adobe.xmp")),
        }
        temporary = work / (group["sourceSha256"] + ".webp")
        pixels.save(temporary, "WEBP", lossless=True, exact=True, quality=100, alpha_quality=100, method=method, **metadata)
        encoded = temporary.read_bytes()
        with Image.open(BytesIO(encoded)) as decoded:
            decoded.load()
            proof = {
                "dimensionsExact": image.size == decoded.size,
                "rgbaExact": rgba_hash == sha256(decoded.convert("RGBA").tobytes()),
                "iccExact": metadata["icc_profile"] == metadata_bytes(decoded.info.get("icc_profile")),
                "exifExact": normalized_exif(metadata["exif"]) == normalized_exif(metadata_bytes(decoded.info.get("exif"))),
                "xmpExact": metadata["xmp"] == metadata_bytes(decoded.info.get("xmp")),
            }
        if not all(proof.values()):
            raise RuntimeError(f"A prova de preservação falhou: {group['source']} {proof}")
        variant_hash = sha256(encoded)
        accepted = len(encoded) * 10 <= len(data) * 9
        result.update({
            "accepted": accepted,
            "reason": "verified_lossless" if accepted else "less_than_ten_percent_smaller",
            "variant": "assets/optimized-images/" + variant_hash + ".webp",
            "variantSha256": variant_hash,
            "variantBytes": len(encoded),
            "savedBytesPerRequest": len(data) - len(encoded),
            "reductionPercent": round(100 * (1 - len(encoded) / len(data)), 2),
            "width": image.width, "height": image.height, "mode": image.mode,
            "rgbaSha256": rgba_hash, "proof": proof,
            "metadataBytes": {key: len(value) for key, value in metadata.items()},
            "standardSrgbGamma": image.info.get("gamma"),
            "otherOriginalMetadataKeys": sorted(key for key in image.info if key not in {"icc_profile", "exif", "xmp", "XML:com.adobe.xmp"}),
            "workFile": str(temporary), "seconds": round(time.perf_counter() - started, 2),
        })
        return result


def apache_fragment(images: dict) -> tuple[str, int]:
    groups = {}
    for url, record in images.items():
        groups.setdefault(record["variant"], []).append(url)
    lines = [
        "# Generated by scripts/optimize-images.py; integrate explicitly before the front controller.",
        "# Originals remain on disk. MIME/Vary/ETag policy is supplied by the hosting configuration.",
        "# Explicit image/webp;q=0 always keeps the original response.",
        "<IfModule mod_rewrite.c>",
    ]
    for variant, aliases in sorted(groups.items()):
        pattern = "^(?:" + "|".join(re.escape(alias.lstrip("/")) for alias in sorted(aliases)) + ")$"
        lines += [
            f'  RewriteCond %{{HTTP_ACCEPT}} "{WEBP_ACCEPT}" [NC]',
            f'  RewriteCond %{{HTTP_ACCEPT}} "!{WEBP_Q_ZERO}" [NC]',
            f'  RewriteCond "%{{DOCUMENT_ROOT}}/{variant}" -f',
            f'  RewriteRule "{pattern}" "/{variant}" [L]',
        ]
    lines += ["</IfModule>", ""]
    return "\n".join(lines), len(groups)


def validate_accept_logic() -> int:
    cases = {
        "image/webp": True, "image/WEBP;q=1": True,
        "image/avif,image/webp,*/*;q=0.8": True,
        "image/webp;q=0": False, "image/webp;q=0.000": False,
        "image/webp;foo=bar;q=0": False, "image/webp;q=0.1": True,
        "image/webp;q=1,image/webp;q=0": False,
        "image/png": False, "image/*": False, "image/webp2": False,
    }
    for accept, expected in cases.items():
        actual = bool(re.search(WEBP_ACCEPT, accept, re.I)) and not bool(re.search(WEBP_Q_ZERO, accept, re.I))
        if actual != expected:
            raise RuntimeError(f"Falha na negociação de Accept: {accept}")
    return len(cases)


def markdown_report(report: dict, python: str) -> str:
    rows = []
    for item in report["selected"]:
        state = f"{item['variantBytes']:,} B; {item['reductionPercent']}% menor" if item.get("accepted") else "Original mantido: " + item["reason"]
        rows.append(f"| `{item['source']}` | {item['htmlPageCount']} | {item['sourceBytes']:,} B | {state} |")
    return "\n".join([
        "# Otimização de imagens sem alteração dos originais", "",
        f"Foram avaliados {len(report['selected'])} conteúdos PNG únicos com pelo menos {report['settings']['minimumSourceBytes']:,} bytes. "
        f"{report['summary']['acceptedUniqueSources']} conteúdos passaram na validação e geraram {report['summary']['distinctVariantFiles']} arquivos WebP, atendendo {report['summary']['mappedAliases']} URLs originais.", "",
        "A seleção usa tamanho original multiplicado pela quantidade de páginas HTML distintas que referenciam o conteúdo, somando o uso de aliases idênticos. "
        "Os grupos das imagens hero-2.png e hero-3.png da página inicial são incluídos explicitamente. O limite é 12 conteúdos e dois workers simultâneos.", "",
        "| Conteúdo representativo | Páginas HTML | Original | Variante aprovada |", "| --- | ---: | ---: | --- |", *rows, "",
        "Cada variante aprovada é pelo menos 10% menor. As dimensões e todos os bytes RGBA decodificados, incluindo RGB de pixels transparentes, são comparados por SHA-256. "
        "Os perfis ICC e os metadados EXIF/XMP são copiados e conferidos; a comparação EXIF desconsidera apenas o prefixo de contêiner Exif. "
        "PNG com gamma/cromaticidade não padrão, cores não suportadas ou animação é recusado. PNG sRGB com gamma 0,45455 permanece em sRGB no WebP. "
        "Dados auxiliares específicos do PNG, como DPI, continuam disponíveis no arquivo original preservado.", "",
        f"Os hashes de {report['summary']['originalAssetsChecked']} arquivos originais de imagens, intros, vídeos, modelos e fontes foram comparados antes e depois: todos permaneceram iguais. "
        "Nenhum JPEG, GIF, MP4, intro, modelo, página, pixel de rastreamento ou dado do banco foi convertido ou alterado. Não há chamadas de rede nem acesso ao banco neste gerador.", "",
        "## Entrega e fallback", "",
        "`public_html/_app/image-variants.json` contém as URLs originais decodificadas e o arquivo WebP com nome SHA-256 do conteúdo. "
        "Todas as cópias byte a byte idênticas recebem o mesmo destino; seus nomes e arquivos originais continuam existindo. "
        "A variante deve ser usada apenas quando o navegador aceita explicitamente image/webp e não o recusa com q=0. "
        "O original é o fallback quando o navegador não aceita WebP, a variante falta ou o hash da origem mudou. "
        "MIME correto, Vary: Accept, ETags por representação e política de cache pertencem ao servidor PHP/Apache.", "",
        f"`public_html/_app/image-rewrite-rules.conf` contém {report['summary']['apacheRules']} regras agrupadas, com padrões UTF-8 exatos e entre aspas, verificação de arquivo existente e recusa de q=0. "
        "O gerador não modifica `.htaccess`: o fragmento só passa a valer depois de integração explícita pelo responsável pela hospedagem.", "",
        "## Reprodução", "",
        "A geração foi validada com o Python e Pillow com libwebp incluídos no runtime do Codex. Essa dependência é de compilação; a hospedagem permanece PHP e não precisa de Python ou Pillow.", "",
        "```powershell", f'& "{python}" scripts/optimize-images.py', "```", "",
        "O script usa por padrão `--max-images 12 --workers 2 --method 4`. `--analyze-only` mostra a seleção sem gerar arquivos. "
        "O encoder precisa oferecer `lossless=True` e `exact=True`. O processo trabalha em `.runtime/optimized-image-work/` e só copia variantes aprovadas para `public_html/assets/optimized-images/`.", "",
        "Execute novamente o otimizador sempre que mudar um original estático. O manifesto registra hashes da origem e da variante para recusar associações antigas. "
        "O JSON desta documentação contém a seleção, as provas por imagem e os hashes dos originais antes/depois. A negociação HTTP final deve ser verificada separadamente no servidor de entrega.", "",
    ])


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent)
    parser.add_argument("--max-images", type=int, default=12)
    parser.add_argument("--workers", type=int, default=2)
    parser.add_argument("--method", type=int, choices=(4, 5), default=4)
    parser.add_argument("--analyze-only", action="store_true")
    args = parser.parse_args()
    if not 1 <= args.max_images <= 12 or not 1 <= args.workers <= 2:
        parser.error("Use no máximo 12 conteúdos e dois workers.")
    if not features.check("webp") or "exact" not in inspect.getsource(WebPImagePlugin._save):
        raise RuntimeError("O Pillow instalado precisa oferecer libwebp e a opção exact.")
    root = args.root.resolve()
    public = root / "public_html"
    originals_before = snapshot_originals(public)
    pages = html_sources(public)
    selected = select_groups(originals_before, pages, 250 * 1024, args.max_images)
    if args.analyze_only:
        print(json.dumps({"selected": selected, "originalAssets": len(originals_before)}, indent=2, ensure_ascii=False))
        return 0
    work = root / ".runtime/optimized-image-work"
    work.mkdir(parents=True, exist_ok=True)
    accept_checks = validate_accept_logic()
    results_by_hash = {}
    with ThreadPoolExecutor(max_workers=args.workers) as executor:
        futures = {executor.submit(encode_group, public, work, group, args.method): group for group in selected}
        for future in as_completed(futures):
            result = future.result()
            results_by_hash[result["sourceSha256"]] = result
            print(json.dumps({key: result.get(key) for key in ("source", "accepted", "sourceBytes", "variantBytes", "reductionPercent", "seconds", "reason")}), flush=True)
    results = [results_by_hash[group["sourceSha256"]] for group in selected]
    originals_after = snapshot_originals(public)
    if originals_before != originals_after:
        raise RuntimeError("Um arquivo original mudou durante a geração; nenhum manifesto será publicado.")
    images = {}
    variants = {}
    for result in results:
        if not result["accepted"]:
            continue
        destination = public / result["variant"]
        destination.parent.mkdir(parents=True, exist_ok=True)
        if not destination.exists() or sha256(destination.read_bytes()) != result["variantSha256"]:
            temporary = destination.with_name(destination.name + ".tmp")
            shutil.copyfile(result["workFile"], temporary)
            os.replace(temporary, destination)
        variants[result["variant"]] = result["variantBytes"]
        for alias in result["aliases"]:
            images[alias] = {"variant": result["variant"], "type": "image/webp", "sourceSha256": result["sourceSha256"], "variantSha256": result["variantSha256"], "sourceBytes": result["sourceBytes"], "variantBytes": result["variantBytes"]}
    fragment, rule_count = apache_fragment(images)
    if rule_count > 12:
        raise RuntimeError("O fragmento excedeu 12 regras.")
    stamp = datetime.now(timezone.utc).isoformat()
    metadata = {"version": 1, "generator": "scripts/optimize-images.py", "generatedAtUtc": stamp, "encoder": "Pillow " + PIL.__version__ + "/libwebp " + str(features.version("webp")), "lossless": True, "exact": True, "minimumReductionPercent": 10, "originalsUnchanged": True}
    manifest = {"_meta": metadata, "images": dict(sorted(images.items()))}
    report = {"_meta": metadata, "settings": {"maximumUniqueImages": args.max_images, "workers": args.workers, "method": args.method, "minimumSourceBytes": 250 * 1024, "quality": 100, "alphaQuality": 100},
        "summary": {"selectedUniqueSources": len(results), "acceptedUniqueSources": sum(result["accepted"] for result in results), "distinctVariantFiles": len(variants), "mappedAliases": len(images), "variantBytesAdded": sum(variants.values()), "originalAssetsChecked": len(originals_before), "originalsUnchanged": True, "apacheRules": rule_count, "acceptHeaderChecks": accept_checks, "networkRequests": 0, "databaseWrites": 0},
        "selected": [{key: value for key, value in result.items() if key != "workFile"} for result in results],
        "originals": {url: {**record, "sha256After": originals_after[url]["sha256"], "unchanged": True} for url, record in originals_before.items()}}
    atomic_text(public / "_app/image-variants.json", json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
    atomic_text(public / "_app/image-rewrite-rules.conf", fragment)
    atomic_text(root / "docs/OTIMIZACAO_IMAGENS.json", json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    atomic_text(root / "docs/OTIMIZACAO_IMAGENS.md", markdown_report(report, sys.executable))
    print(json.dumps(report["summary"], indent=2), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
