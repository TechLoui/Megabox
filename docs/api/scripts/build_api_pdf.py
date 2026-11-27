"""Rebuild the public Megabox API manual without loading any credential file."""
from pathlib import Path
import argparse, html, json, re, textwrap, hashlib
from reportlab.pdfgen import canvas
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer,
    PageBreak, Table, TableStyle, KeepTogether, Image, Flowable, CondPageBreak)
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
from reportlab.platypus.tableofcontents import TableOfContents
from pypdf import PdfReader
from PIL import Image as PILImage

BASE = Path(__file__).resolve().parents[1]
_sources=['bubble-v2.openapi.json','bubble-v2-initialize.json','INTEGRACAO-BUBBLE-V2.md','VALIDACAO-CNPJ-PDF.md','VALIDACAO-BUBBLE-V2.json']
DEFAULT_SRC = BASE if all((BASE/name).is_file() for name in _sources) else Path('C:/Users/Lenovo/Documents/ChatGPT/Megabox-API-Bubble/megabox-backend/docs')
DEFAULT_LOGO = BASE/'assets/logo_megabox.png' if (BASE/'assets/logo_megabox.png').is_file() else Path('C:/Users/Lenovo/Documents/ChatGPT/Megabox/public_html/imagens_megabox/logo_megabox.png')
parser = argparse.ArgumentParser()
parser.add_argument('--docs', type=Path, default=DEFAULT_SRC)
parser.add_argument('--logo', type=Path, default=DEFAULT_LOGO)
parser.add_argument('--output', type=Path, default=BASE/'output/pdf/megabox-api-integracao-v2.pdf')
args = parser.parse_args()
args.output.parent.mkdir(parents=True, exist_ok=True)
SRC=args.docs
spec=json.loads((SRC/'bubble-v2.openapi.json').read_text(encoding='utf-8-sig'))
fixture=json.loads((SRC/'bubble-v2-initialize.json').read_text(encoding='utf-8-sig'))

FONT_DIR=Path('C:/Windows/Fonts')
for name, filename in [('Segoe','segoeui.ttf'),('Segoe-Bold','segoeuib.ttf'),('Segoe-Italic','segoeuii.ttf'),('Mono','consola.ttf')]:
    pdfmetrics.registerFont(TTFont(name,str(FONT_DIR/filename)))
pdfmetrics.registerFontFamily('Segoe',normal='Segoe',bold='Segoe-Bold',italic='Segoe-Italic',boldItalic='Segoe-Bold')
PURPLE=colors.HexColor('#730790'); DARK=colors.HexColor('#21182b'); MUTED=colors.HexColor('#776b81')
SOFT=colors.HexColor('#f2e9f7'); LINE=colors.HexColor('#e6dceb'); BG=colors.HexColor('#fcfafd')
PAGE_W,PAGE_H=(595.2756,841.8898)
LEFT=48; RIGHT=48; WIDTH=PAGE_W-LEFT-RIGHT
styles={
 'body':ParagraphStyle('body',fontName='Segoe',fontSize=9,leading=12.9,textColor=DARK,spaceAfter=6,splitLongWords=True,allowWidows=0,allowOrphans=0),
 'small':ParagraphStyle('small',fontName='Segoe',fontSize=8.1,leading=11.6,textColor=MUTED,spaceAfter=6,splitLongWords=True),
 'h1':ParagraphStyle('h1',fontName='Segoe-Bold',fontSize=22,leading=27,textColor=PURPLE,spaceBefore=18,spaceAfter=15,keepWithNext=True),
 'h2':ParagraphStyle('h2',fontName='Segoe-Bold',fontSize=13.5,leading=18,textColor=DARK,spaceBefore=15,spaceAfter=8,keepWithNext=True),
 'h3':ParagraphStyle('h3',fontName='Segoe-Bold',fontSize=10.4,leading=15,textColor=PURPLE,spaceBefore=11,spaceAfter=6,keepWithNext=True),
 'cell':ParagraphStyle('cell',fontName='Segoe',fontSize=8,leading=11.2,textColor=DARK,splitLongWords=True),
 'cellhead':ParagraphStyle('cellhead',fontName='Segoe-Bold',fontSize=8,leading=11,textColor=colors.white,splitLongWords=True),
 'mono':ParagraphStyle('mono',fontName='Mono',fontSize=7.4,leading=10.5,textColor=DARK,spaceAfter=0,splitLongWords=True),
 'toc0':ParagraphStyle('toc0',fontName='Segoe-Bold',fontSize=10,leading=15,leftIndent=0,firstLineIndent=0,spaceBefore=8,textColor=PURPLE),
 'toc1':ParagraphStyle('toc1',fontName='Segoe',fontSize=9,leading=14,leftIndent=13,firstLineIndent=0,spaceBefore=3,textColor=DARK),
}

def clean(s):
    return str(s).replace('\u2011','-').replace('\u2013','-').replace('\u2014','-').replace('\u00a0',' ')

def inline(s):
    s=clean(s)
    # Preserve links while escaping content. XML markup is controlled here.
    links=[]
    def stash(m):
        target=m.group(2)
        if not target.startswith(('https://','http://')):
            return m.group(1)+' ('+target+')'
        links.append((m.group(1),target)); return f'ZXQLINK{len(links)-1}XZQ'
    s=re.sub(r'\[([^\]]+)\]\(([^)]+)\)',stash,s)
    s=html.escape(s)
    s=re.sub(r'`([^`]+)`',lambda m:'<font name="Mono" size="8">'+m.group(1)+'</font>',s)
    s=re.sub(r'\*\*([^*]+)\*\*',r'<b>\1</b>',s)
    for n,(label,url) in enumerate(links):
        s=s.replace(f'ZXQLINK{n}XZQ',f'<link href="{html.escape(url,quote=True)}" color="#730790"><u>{html.escape(label)}</u></link>')
    return s

def P(s,sty='body'): return Paragraph(inline(s),styles[sty])
def table(rows,widths=None,header=True):
    widths=widths or [WIDTH/len(rows[0])]*len(rows[0])
    cells=[]
    for ri,row in enumerate(rows): cells.append([P(str(c),'cellhead' if header and ri==0 else 'cell') for c in row])
    t=Table(cells,colWidths=widths,repeatRows=1 if header else 0,hAlign='LEFT',splitByRow=1)
    commands=[('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),9),('RIGHTPADDING',(0,0),(-1,-1),9),('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7),('LINEBELOW',(0,0),(-1,0),.7,PURPLE)]
    if header: commands += [('BACKGROUND',(0,0),(-1,0),PURPLE)]
    for row in range(1 if header else 0,len(rows)):
        commands += [('BACKGROUND',(0,row),(-1,row),BG if row%2 else colors.white),('LINEBELOW',(0,row),(-1,row),.35,LINE)]
    t.setStyle(TableStyle(commands)); return t

def code(value):
    if not isinstance(value,str): value=json.dumps(value,ensure_ascii=False,indent=2)
    lines=[]
    for line in clean(value).splitlines():
        # Every example is preserved; long lines wrap visibly, without clipping.
        wraps=textwrap.wrap(line,width=89,subsequent_indent='  ',replace_whitespace=False,drop_whitespace=False,break_long_words=True,break_on_hyphens=False) or ['']
        lines.extend(wraps)
    result=[]
    for start in range(0,len(lines),24):
        block=lines[start:start+24]
        ps=[Paragraph(html.escape(x).replace(' ','&#160;') or '&#160;',styles['mono']) for x in block]
        t=Table([[ps]],colWidths=[WIDTH],hAlign='LEFT')
        t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),SOFT),('BOX',(0,0),(-1,-1),.4,LINE),('LEFTPADDING',(0,0),(-1,-1),11),('RIGHTPADDING',(0,0),(-1,-1),11),('TOPPADDING',(0,0),(-1,-1),10),('BOTTOMPADDING',(0,0),(-1,-1),10)]))
        result += [t,Spacer(1,8)]
    return result

class SectionDoc(BaseDocTemplate):
    def __init__(self,*a,**kw):
        BaseDocTemplate.__init__(self,*a,**kw)
        self.addPageTemplates(PageTemplate('normal',[Frame(LEFT,48,WIDTH,PAGE_H-127,leftPadding=0,rightPadding=0,topPadding=0,bottomPadding=0)],onPage=self.header))
        self.last_h1='Manual de integração'
    def header(self,c,doc):
        if doc.page==1: return
        c.saveState()
        c.setFillColor(PURPLE); c.rect(0,PAGE_H-6,PAGE_W,6,fill=1,stroke=0)
        c.drawImage(str(args.logo),LEFT,PAGE_H-59,width=118,height=43,mask='auto',preserveAspectRatio=True,anchor='sw')
        c.setFillColor(MUTED); c.setFont('Segoe',8)
        c.drawRightString(PAGE_W-RIGHT,PAGE_H-36,'API v2 | Documentação técnica')
        c.setStrokeColor(LINE);c.line(LEFT,PAGE_H-70,PAGE_W-RIGHT,PAGE_H-70)
        c.setFillColor(MUTED);c.setFont('Segoe',7.5)
        c.drawString(LEFT,29,'GRUPO MEGABOX  /  Integração de clientes e envios')
        c.drawRightString(PAGE_W-RIGHT,29,f'{doc.page:02d}')
        c.restoreState()
    def afterFlowable(self,flowable):
        if isinstance(flowable,Paragraph) and getattr(flowable,'toc_level',None) is not None:
            level=flowable.toc_level; text=flowable.getPlainText(); key=flowable.toc_key
            self.canv.bookmarkPage(key); self.canv.addOutlineEntry(text,key,level,False)
            self.notify('TOCEntry',(level,text,self.page,key))

heading_id=0
def heading(text,level=0):
    global heading_id
    heading_id+=1;p=P(text,'h1' if level==0 else 'h2');p.toc_level=level;p.toc_key=f'section-{heading_id}';return p

class Cover(Flowable):
    def __init__(self): Flowable.__init__(self);self.width=WIDTH;self.height=PAGE_H-130
    def draw(self):
        c=self.canv; y=self.height
        # Full-height brand rail and soft lavender surface; gradient kept vector.
        c.setFillColor(BG);c.rect(-LEFT,-50,PAGE_W,PAGE_H,fill=1,stroke=0)
        for i in range(140):
            k=i/139;c.setFillColor(colors.Color((115+25*k)/255,(7+19*k)/255,(144+22*k)/255));c.rect(-LEFT,-50+i*PAGE_H/140,10,PAGE_H/140+1,fill=1,stroke=0)
        c.drawImage(str(args.logo),0,y-74,width=250,height=90,mask='auto',preserveAspectRatio=True,anchor='sw')
        c.setFillColor(PURPLE);c.setFont('Segoe-Bold',10);c.drawString(0,y-145,'DOCUMENTAÇÃO DE INTEGRAÇÃO')
        c.setFillColor(DARK);c.setFont('Segoe-Bold',35)
        c.drawString(0,y-207,'Clientes, filiais')
        c.drawString(0,y-252,'e envios conectados')
        c.setFillColor(MUTED);c.setFont('Segoe',16);c.drawString(0,y-289,'Megabox API v2  /  Bubble')
        c.setFillColor(SOFT);c.roundRect(0,y-420,WIDTH,89,14,fill=1,stroke=0)
        p=P('Cadastro por CNPJ, acesso inicial, pedidos, NF, status e PDFs. Guia de implementação, contrato completo e exemplos fictícios.','body')
        p.wrap(WIDTH-38,80);p.drawOn(c,19,y-399)
        c.setFillColor(PURPLE);c.setFont('Segoe-Bold',11);c.drawString(0,y-470,'11 operações  |  17 esquemas  |  111 testes locais')
        p=P('Código validado localmente: 111 testes. Publicação, ativação das chaves e homologação: consultar STATUS-DA-ENTREGA.md.','small')
        p.wrap(WIDTH-10,75);p.drawOn(c,0,y-531)
        c.setStrokeColor(LINE);c.line(0,63,WIDTH,63)
        c.setFillColor(MUTED);c.setFont('Segoe',9);c.drawString(0,39,'Edição técnica 2.0  •  27 de novembro de 2026')
        c.setFont('Segoe',8);c.drawString(0,20,'Material sem chaves reais, credenciais de servidor ou dados de clientes.')

def markdown(text,include_h1=False):
    lines=clean(text).splitlines();out=[];i=0
    while i<len(lines):
        line=lines[i].strip()
        if not line:i+=1;continue
        if line.startswith('```'):
            buf=[];i+=1
            while i<len(lines) and not lines[i].strip().startswith('```'):buf.append(lines[i]);i+=1
            out+=code('\n'.join(buf));i+=1;continue
        if line.startswith('|'):
            rows=[]
            while i<len(lines) and lines[i].strip().startswith('|'):
                r=[x.strip() for x in lines[i].strip().strip('|').split('|')]
                if not all(re.fullmatch(r'[:\- ]+',x or '-') for x in r):rows.append(r)
                i+=1
            if rows:
                n=len(rows[0]); widths=([WIDTH*.32,WIDTH*.68] if n==2 else [WIDTH*.32,WIDTH*.23,WIDTH*.45] if n==3 else None)
                out+=[table(rows,widths),Spacer(1,10)]
            continue
        m=re.match(r'^(#{1,6}) (.*)',line)
        if m:
            depth=len(m[1]);title=m[2]
            if depth==1 and not include_h1:i+=1;continue
            out.append(heading(title,1) if depth<=2 else P(title,'h3'));i+=1;continue
        if line.startswith('- '):
            out.append(P('• '+line[2:]));i+=1;continue
        buf=[line];i+=1
        while i<len(lines) and lines[i].strip() and not re.match(r'^(#|\||```|- )',lines[i].strip()):buf.append(lines[i].strip());i+=1
        out.append(P(' '.join(buf)))
    return out

story=[Cover(),PageBreak(),heading('Como usar este material')]
story += [P('Este manual reúne o contrato da API v2 e o procedimento de integração do Bubble ao serviço Megabox. A documentação descreve o código entregue; disponibilidade pública, flags e chaves ativas são registradas separadamente em STATUS-DA-ENTREGA.md.'),
 P('As duas chaves são fornecidas em arquivo confidencial separado. Este PDF é próprio para encaminhar à equipe técnica e não contém credenciais utilizáveis.'),
 table([['Escopo','Comportamento'],['Cadastros','Cliente/matriz e filiais por CNPJ; preservação dos vínculos de conta.'],['Acesso','Criação de identidade nova, com login, senha inicial e link para definir senha.'],['Envios','Pedido e NF em campos próprios, previsão, status e atualização protegida por revisão.'],['Anexos','Recebimento e associação de PDFs de NF e boleto enviados pelo integrador.'],['Fora do contrato','Emissão fiscal, geração de boleto, conciliação de pagamentos, migração Bubble e download v2.']],[WIDTH*.24,WIDTH*.76]),Spacer(1,13),
 P('Leitura sugerida: comece pelo guia de implementação; consulte a referência de operações para integrar cada chamada e o catálogo de campos para conferir tipos e limites. Os exemplos são fictícios e não autorizam execução no ambiente Live.')]
story += [heading('Sumário'),Spacer(1,7)]
toc=TableOfContents();toc.levelStyles=[styles['toc0'],styles['toc1']];story += [toc,PageBreak()]

story += [heading('01  /  Guia de implementação')]
guide=(SRC/'INTEGRACAO-BUBBLE-V2.md').read_text(encoding='utf-8-sig')
guide=re.sub(r'^(# [^\n]+\n\n).*?\n\n',r'\1Código validado localmente: 111 testes. Publicação, ativação e homologação: consultar STATUS-DA-ENTREGA.md. Os exemplos abaixo não comprovam execução em provedores reais.\n\n',guide,count=1,flags=re.S)
guide=guide.replace('Base planejada, a ser usada somente depois da publicação autorizada:','Endereço da integração; consultar a liberação operacional no arquivo de status:')
guide=guide.replace('Base da integração; uso sujeito ao estado de publicação e ativação:','Endereço da integração; consultar a liberação operacional no arquivo de status:')
story+=markdown(guide)

def resolve(s):
    if '$ref' in s:
        node=spec
        for x in s['$ref'].lstrip('#/').split('/'):node=node[x]
        return node
    return s

def type_desc(s):
    if '$ref' in s:return s['$ref'].rsplit('/',1)[-1]
    if 'oneOf' in s:return ' | '.join(type_desc(x) for x in s['oneOf'])
    if 'anyOf' in s:return ' | '.join(type_desc(x) for x in s['anyOf'])
    t=s.get('type','objeto')
    if t=='array':t='array de '+type_desc(s.get('items',{}))
    if s.get('format'):t+=' ('+s['format']+')'
    if s.get('nullable'):t+=' ou null'
    return t

def constraints(s):
    parts=[]
    if s.get('description'):parts.append(s['description'])
    for key,label in [('minLength','Comprimento mínimo'),('maxLength','Comprimento máximo'),('minimum','Mínimo'),('maximum','Máximo'),('minItems','Itens mínimos'),('maxItems','Itens máximos'),('minProperties','Propriedades mínimas'),('maxProperties','Propriedades máximas')]:
        if key in s:parts.append(f'{label}: {s[key]}.')
    if 'pattern' in s:parts.append('Padrão: `'+s['pattern']+'`.')
    if 'enum' in s:parts.append('Valores: '+', '.join('`'+str(x)+'`' for x in s['enum'])+'.')
    if 'default' in s:parts.append('Padrão: `'+json.dumps(s['default'],ensure_ascii=False)+'`.')
    if 'additionalProperties' in s:parts.append('Campos adicionais: '+('não permitidos.' if s['additionalProperties'] is False else str(s['additionalProperties'])))
    if 'items' in s and s['items'].get('enum'):parts.append('Valores por item: '+', '.join(s['items']['enum'])+'.')
    if 'example' in s:parts.append('Exemplo: `'+str(s['example'])+'`.')
    return ' '.join(parts) or '-'

story += [PageBreak(),heading('02  /  Referência das operações'),P('Todos os caminhos abaixo são relativos à base da integração. Authorization é obrigatório em todas as chamadas; POST/PATCH também exigem Idempotency-Key. Os parâmetros entre chaves são IDs devolvidos pela API, sem substituição por CNPJ ou e-mail.')]
common_rows=[['HTTP de erro','Significado / esquema Error']]
seen_errors=set()
for _item in spec['paths'].values():
    for _op in _item.values():
        for _status,_response in _op['responses'].items():
            if _status.startswith('2') or _status in seen_errors:continue
            seen_errors.add(_status);common_rows.append([_status,resolve(_response).get('description','')])
story += [table(common_rows,[WIDTH*.18,WIDTH*.82]),Spacer(1,12),P('A referência de cada operação indica seus códigos de sucesso e os códigos de erro previstos. A tabela acima se aplica aos erros listados, sempre com o esquema Error; consulte também as regras de idempotência e recuperação do guia.','small')]
for path,item in spec['paths'].items():
    for method,op in item.items():
        if method not in ['get','post','patch']:continue
        story += [CondPageBreak(155),heading(method.upper()+' '+path,1),P(op['summary'],'h3')]
        desc=op.get('description','').replace('Ainda não publicada. ','')
        if desc:story += [P(desc)]
        params=op.get('parameters',[])
        if params:
            rows=[['Parâmetro / local','Obrigatório e tipo','Regra']]
            for par in params:
                par=resolve(par);s=par.get('schema',{})
                rows.append([par['name']+' / '+par['in'],('Sim' if par.get('required') else 'Não')+' · '+type_desc(s),(' '.join([par.get('description',''),constraints(s)])).strip()])
            story += [table(rows,[WIDTH*.31,WIDTH*.22,WIDTH*.47]),Spacer(1,8)]
        body=op.get('requestBody')
        if body:
            story+=[P('Corpo da requisição','h3')]
            if body.get('description'):story += [P(body['description'])]
            for mime,media in body.get('content',{}).items():
                schema=media.get('schema',{});story += [P('`'+mime+'` - '+type_desc(schema)+'. Ver catálogo de campos.','small')]
                if schema.get('format')=='binary':story += [P('Enviar os bytes do PDF no corpo. Os cabeçalhos X-File-Name, X-External-Id e X-Document-Kind são obrigatórios neste transporte.','small')]
        rows=[['HTTP','Resposta / esquema']]
        for status,response in op['responses'].items():
            if not status.startswith('2'):continue
            response=resolve(response); names=[]
            for media in response.get('content',{}).values():
                if media.get('schema'):names.append(type_desc(media['schema']))
            rows.append([status,response.get('description','')+(' Esquema: '+', '.join(names)+'.' if names else '')])
        errors=', '.join(s for s in op['responses'] if not s.startswith('2'))
        story += [P('Respostas de sucesso','h3'),table(rows,[WIDTH*.13,WIDTH*.87]),Spacer(1,7),P('Erros previstos: '+errors+'. Esquema Error e significados na tabela comum.','small'),Spacer(1,10)]

story += [PageBreak(),heading('03  /  Catálogo completo de campos'),P('O catálogo reproduz os 17 esquemas do contrato OpenAPI fornecido. “Sim” indica presença obrigatória no esquema indicado. Restrições em bytes UTF-8 e regras de negócio do guia prevalecem sobre contagens genéricas de comprimento. Em respostas, campo opcional pode faltar; ausência de uma propriedade não equivale a null.')]
schema_field_count=0
for name,schema in spec['components']['schemas'].items():
    story += [CondPageBreak(220),heading(name,1)]
    if schema.get('description'):story += [P(schema['description'])]
    if schema.get('additionalProperties') is False:story += [P('Campos não listados não são aceitos neste objeto.','small')]
    rows=[['Campo','Obrigatório / tipo','Descrição e restrições']]
    req=set(schema.get('required',[]))
    for key,value in schema.get('properties',{}).items():
        schema_field_count+=1
        rows.append([key,('Sim' if key in req else 'Não')+' · '+type_desc(value),constraints(value)])
        if value.get('type')=='array' and 'properties' in value.get('items',{}):
            item=value['items'];ir=set(item.get('required',[]))
            for ik,iv in item['properties'].items():
                schema_field_count+=1;rows.append([key+'[].'+ik,('Sim' if ik in ir else 'Não')+' · '+type_desc(iv),constraints(iv)])
    story += [table(rows,[WIDTH*.25,WIDTH*.23,WIDTH*.52]),Spacer(1,11)]

story += [PageBreak(),heading('04  /  Exemplo de fluxo completo'),P('Roteiro didático de homologação. Use os IDs devolvidos em cada passo, um Idempotency-Key próprio por intenção e as chaves de teste apenas depois da liberação do ambiente isolado. Nenhum objeto abaixo representa registro real. Os exemplos de NF e boleto são metadados; não emitem documentos fiscais ou bancários.')]
examples=[('1. Consultar CNPJ','GET /clients/lookup?cnpj=12ABC34501DE35',None,'lookup_client'),('2. Criar matriz','POST /clients','create_client','create_client'),('3. Criar filial','POST /clients/{account_id}/branches','create_branch','create_branch'),('4. Criar acesso novo','POST /clients/{account_id}/users','create_user','create_user'),('5. Obter status','GET /statuses',None,'statuses'),('6. Criar envio','POST /shipments','create_shipment','create_shipment'),('7. Anexar PDF como JSON','POST /shipments/{shipment_id}/documents','upload_pdf_json','upload_document'),('8. Conferir envio','GET /shipments/{shipment_id}',None,'get_shipment'),('9. Atualizar envio','PATCH /shipments/{shipment_id}','update_shipment','update_shipment'),('10. Consultar operação','GET /operations/{operation_id}',None,'operation')]
response_keys=list(fixture['responses'])
for title,route,request_key,response_key in examples:
    story += [CondPageBreak(130),heading(title,1),P('`'+route+'`','small')]
    if request_key:
        story += [P('Requisição fictícia','h3')]+code(fixture['requests'][request_key])
    if response_key not in fixture['responses']:
        aliases={'lookup_client':'lookup','upload_document':'upload_pdf','get_shipment':'shipment','operation':'get_operation'}
        response_key=aliases.get(response_key,response_key)
    response=fixture['responses'].get(response_key)
    if response is not None:
        story += [P('Resposta fictícia','h3')]+code(response)
    if request_key=='upload_pdf_json':story += [P('O PDF do exemplo é mínimo e fictício. Anexar apenas uma vez; os transportes alternativos abaixo são opções para a mesma função, não passos adicionais do fluxo.','small')]
    if request_key=='update_shipment':story += [P('Antes de atualizar, substitua expected_version e expected_revision pelos valores do GET mais recente; o upload também altera a versão.','small')]

story += [PageBreak(),heading('Transportes alternativos para PDF',1),P('Os exemplos curl abaixo usam placeholders. Não inserir chaves reais no PDF, no código-fonte ou em comandos compartilhados. No fluxo efetivo, configure Authorization privadamente no conector.','small')]
story += code('curl -X POST "${BASE}/shipments/${SHIPMENT_ID}/documents" \\\n  -H "Authorization: Bearer <CHAVE_PRIVADA_TEST>" \\\n  -H "Idempotency-Key: bubble-pdf-0001" \\\n  -F "external_id=bubble-demo-pdf-001" \\\n  -F "kind=nf" \\\n  -F "file=@nf-exemplo.pdf;type=application/pdf"')
story += code('curl -X POST "${BASE}/shipments/${SHIPMENT_ID}/documents" \\\n  -H "Authorization: Bearer <CHAVE_PRIVADA_TEST>" \\\n  -H "Idempotency-Key: bubble-pdf-0001" \\\n  -H "Content-Type: application/pdf" \\\n  -H "X-File-Name: nf-exemplo.pdf" \\\n  -H "X-External-Id: bubble-demo-pdf-001" \\\n  -H "X-Document-Kind: nf" \\\n  --data-binary "@nf-exemplo.pdf"')

story += [PageBreak(),heading('05  /  Validação e formatos aceitos')]
validation=(SRC/'VALIDACAO-CNPJ-PDF.md').read_text(encoding='utf-8-sig')
story+=markdown(validation)
story += [heading('06  /  Evidência dos testes'),P('Build TypeScript aprovado e 111 testes locais isolados concluídos sem falhas, cancelamentos ou casos ignorados. Foram usados provedores em memória e HTTP em loopback; essa evidência não comprova login real no portal de homologação, conexão de provedores ou execução dos workflows no editor Bubble.')]
validation_json=json.loads((SRC/'VALIDACAO-BUBBLE-V2.json').read_text(encoding='utf-8-sig'))
story += [table([['Bateria','Testes']]+[[r['file'].replace('tests/',''),str(r['tests'])] for r in validation_json['suites']],[WIDTH*.8,WIDTH*.2]),Spacer(1,10)]
for line in ['Fluxo de matriz/filial, nova identidade, status, envio, PDF nos três modos e atualização por versão/revisão.','Perda de resposta, repetição idempotente, corpo conflitante, revogação, ambientes cruzados e falhas parciais dos provedores.','PDF de exatamente 5 MiB aceito com conferência de tamanho/hash; acima do limite recusado.','Rotas antigas de arquivos preservam o comportamento de pastas antigas e protegem os novos anexos da integração.','Os testes não usaram credenciais reais e não alteraram os dados da operação.']:
    story += [P('• '+line)]
story += [heading('07  /  Entrega e liberação operacional'),P('A documentação é acompanhada de OpenAPI, coleção Postman, exemplos fictícios e arquivo de status. As credenciais Development/Live são entregues separadamente por arquivo confidencial. Nunca enviar configuração de servidor, chave de cifragem ou conta de serviço Firebase ao integrador.'),
 P('Antes de executar: conferir STATUS-DA-ENTREGA.md, endpoint publicado, chave habilitada e ambiente correspondente. Homologar primeiro no Firebase/Auth/Storage e portal de teste separados. A publicação do código não ativa automaticamente escrita nem torna uma chave utilizável.'),
 P('O portal atual continua usando seus registros e permissões existentes. Os cadastros criados pela integração passam a usar o contrato das coleções do serviço; os painéis devem atualizar a consulta para exibir alterações externas. A documentação não autoriza resetar senhas existentes, fundir contas, limpar banco ou compensar falhas com exclusões automáticas.'),
 P('Arquivos técnicos do pacote','h2'),table([['Arquivo','Finalidade'],['INTEGRACAO-BUBBLE-V2.md','Guia de integração em formato editável.'],['bubble-v2.openapi.json','Contrato OpenAPI 3.0.3, com 10 caminhos e 11 operações.'],['bubble-v2.postman.json','Exemplos controlados de chamadas; base fictícia e chave vazia.'],['bubble-v2-initialize.json','Pedidos/respostas fictícios para schema e inicialização manual.'],['VALIDACAO-CNPJ-PDF.md','Regras de campos e política conservadora de PDF.'],['VALIDACAO-BUBBLE-V2.json / .md','Resultados e limites da validação local.'],['STATUS-DA-ENTREGA.md','Situação efetiva de publicação, flags, ativação e homologação.']],[WIDTH*.4,WIDTH*.6]),Spacer(1,14),P('Fim da documentação técnica. Para implementação, o contrato estruturado e as regras do guia devem ser avaliados juntos. Os exemplos não substituem os valores reais retornados por cada chamada.','small')]

doc=SectionDoc(str(args.output),pagesize=(PAGE_W,PAGE_H),leftMargin=LEFT,rightMargin=RIGHT,topMargin=80,bottomMargin=48,title='Megabox API v2 - Documentação de integração',author='Grupo Megabox',subject='Integração Bubble: clientes, filiais, acessos, envios e PDFs')
doc.multiBuild(story)
reader=PdfReader(str(args.output));texts=[p.extract_text() or '' for p in reader.pages]
all_text='\n'.join(texts)
assert len(reader.pages)>10
assert all(x in all_text for x in ['Idempotency-Key','initial_password','expected_revision','pdf_base64','RECOVERY_REQUIRED','STATUS-DA-ENTREGA.md'])
assert all(name in all_text for name in spec['components']['schemas'])
assert not re.search(r'mbx_bubble_(?:test|production)_[A-Za-z0-9_-]{43}',all_text)
assert '\ufffd' not in all_text
qa={'pdf':str(args.output),'pages':len(reader.pages),'operations':sum(len(x) for x in spec['paths'].values()),'schemas':len(spec['components']['schemas']),'schema_fields_including_nested':schema_field_count,'characters_extracted':len(all_text),'real_keys_in_pdf':False,'sha256':hashlib.sha256(args.output.read_bytes()).hexdigest(),'source_files':[x.name for x in SRC.glob('*') if x.name in ['INTEGRACAO-BUBBLE-V2.md','bubble-v2.openapi.json','bubble-v2-initialize.json','VALIDACAO-CNPJ-PDF.md','VALIDACAO-BUBBLE-V2.json']]}
(BASE/'tmp/pdfs').mkdir(parents=True,exist_ok=True)
(BASE/'tmp/pdfs/text-extracted.txt').write_text(all_text,encoding='utf-8')
(BASE/'tmp/pdfs/qa-pdf.json').write_text(json.dumps(qa,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(qa,ensure_ascii=True))
