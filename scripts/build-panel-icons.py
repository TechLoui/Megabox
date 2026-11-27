"""Normalize generated transparent icons for UI delivery; no image generation/API calls."""
from pathlib import Path
import argparse
import hashlib
import json
import re
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('manifest', type=Path)
args = parser.parse_args()
items = json.loads(args.manifest.read_text(encoding='utf-8-sig'))
target = ROOT/'public_html/assets/panel-icons'
originals = ROOT/'output/imagegen/panel-icons'
target.mkdir(parents=True, exist_ok=True)
originals.mkdir(parents=True, exist_ok=True)
records = []
for item in items:
    name = item['name']
    if not re.fullmatch(r'[a-z][a-z0-9-]{0,40}', name):
        raise ValueError('Invalid icon name')
    source = Path(item['source'])
    with Image.open(source) as image:
        rgba = image.convert('RGBA')
        alpha = rgba.getchannel('A')
        if alpha.getextrema() != (0,255):
            raise ValueError(f'{name}: missing transparent alpha or opaque subject')
        original = originals/(name+'.png')
        original.write_bytes(source.read_bytes())
        # Remove transparent padding only, leaving all nontransparent artwork.
        bounds = alpha.getbbox()
        if not bounds:
            raise ValueError('Empty artwork')
        art = rgba.crop(bounds)
        art.thumbnail((218,218), Image.Resampling.LANCZOS)
        icon = Image.new('RGBA',(256,256),(0,0,0,0))
        icon.alpha_composite(art,((256-art.width)//2,(256-art.height)//2))
        output = target/(name+'.webp')
        icon.save(output,'WEBP',quality=92,method=6,exact=True)
        with Image.open(output) as saved:
            assert saved.getchannel('A').getextrema() == (0,255)
            assert saved.size == (256,256)
        records.append({'name':name,'file':output.relative_to(ROOT).as_posix(),'bytes':output.stat().st_size,
            'sha256':hashlib.sha256(output.read_bytes()).hexdigest(),'transparent':True,'dimensions':[256,256]})

# Review sheet only; the UI consumes each transparent WebP independently.
cols = 4
rows = (len(records)+cols-1)//cols
sheet = Image.new('RGB',(960,rows*242),(247,245,250))
draw = ImageDraw.Draw(sheet)
font = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',18)
small = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',12)
for index,record in enumerate(records):
    x=(index%cols)*240
    y=(index//cols)*242
    im=Image.open(ROOT/record['file']).convert('RGBA')
    im.thumbnail((142,142),Image.Resampling.LANCZOS)
    sheet.paste(im,(x+49,y+12),im)
    mini=Image.open(ROOT/record['file']).convert('RGBA').resize((32,32),Image.Resampling.LANCZOS)
    sheet.paste(mini,(x+104,y+164),mini)
    draw.text((x+20,y+206),record['name'],fill='#4f1d63',font=font)
sheet_path=originals/'review-sheet.png'
sheet.save(sheet_path)
(ROOT/'docs/ICONES-PAINEIS-ASSETS.json').write_text(json.dumps({'tool':'built-in image_gen',
    'processing':'Transparent padding normalization, WebP encoding; no generated background or tile.',
    'icons':records},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'icons':len(records),'bytes':sum(x['bytes'] for x in records),'review_sheet':str(sheet_path)},ensure_ascii=False))
