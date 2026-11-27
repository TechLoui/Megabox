"""Create a private, concise production handoff; never embed secrets in source."""
from pathlib import Path
from datetime import datetime, timezone, timedelta
import argparse
import hashlib
import html
import json
import re

from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[3]
parser = argparse.ArgumentParser()
parser.add_argument('--credentials', required=True, type=Path)
parser.add_argument('--verification', required=True, type=Path)
parser.add_argument('--expires-at', required=True, help='Validade ISO 8601 confirmada na configuração privada do servidor')
parser.add_argument('--output', type=Path, default=ROOT/'output/pdf/megabox-api-producao.private.pdf')
args = parser.parse_args()
output = args.output.resolve()
# This PDF contains the authorized recipient's live key. Keep it out of web/Git roots.
if output.is_relative_to(ROOT) and not output.is_relative_to(ROOT/'output'):
    raise SystemExit('O PDF privado deve ficar em output/ ou fora do repositório.')
credentials = json.loads(args.credentials.read_text(encoding='utf-8-sig'))
entry = next(item for item in credentials['credentials'] if item['environment'] == 'production')
authorization = entry['authorization_header']
assert re.fullmatch(r'Bearer mbx_bubble_production_[A-Za-z0-9_-]{43}', authorization)
live = json.loads(args.verification.read_text(encoding='utf-8-sig'))
assert live['production_key_authenticated'] and live['production_provider_configured']
assert live['production_write_enabled'] and live['actual_firestore_read_verified']
assert live['production_write_requests_performed'] == 0
checked = datetime.fromisoformat(live['checked_at_utc'].replace('Z', '+00:00')).astimezone(timezone(timedelta(hours=-3)))
stamp = checked.strftime('%d/%m/%Y às %H:%M') + ' (São Paulo)'
expiry = datetime.fromisoformat(args.expires_at.replace('Z', '+00:00'))
assert expiry.tzinfo is not None
expiry_stamp = expiry.astimezone(timezone(timedelta(hours=-3))).strftime('%d/%m/%Y às %H:%M:%S') + ' (São Paulo)'

fonts = Path('C:/Windows/Fonts')
for family, filename in [('Segoe', 'segoeui.ttf'), ('SegoeBold', 'segoeuib.ttf'), ('Mono', 'consola.ttf')]:
    pdfmetrics.registerFont(TTFont(family, str(fonts/filename)))
pdfmetrics.registerFontFamily('Segoe', normal='Segoe', bold='SegoeBold', italic='Segoe', boldItalic='SegoeBold')
PURPLE = colors.HexColor('#730790')
INK = colors.HexColor('#251c2c')
MUTED = colors.HexColor('#726778')
SOFT = colors.HexColor('#f5eef8')
LINE = colors.HexColor('#e8ddec')
W, H = 595.2756, 841.8898
M = 42
WIDTH = W-2*M
BASE = 'https://megabox-production.up.railway.app/api/integrations/bubble/v2'
styles = {
    'body': ParagraphStyle('Body', fontName='Segoe', fontSize=9.2, leading=13.2, textColor=INK, spaceAfter=7),
    'small': ParagraphStyle('Small', fontName='Segoe', fontSize=8.2, leading=11.5, textColor=MUTED, spaceAfter=6),
    'title': ParagraphStyle('Title', fontName='SegoeBold', fontSize=22, leading=27, textColor=PURPLE, spaceAfter=12),
    'h2': ParagraphStyle('Heading', fontName='SegoeBold', fontSize=12, leading=16, textColor=INK, spaceBefore=10, spaceAfter=7, keepWithNext=True),
    'cell': ParagraphStyle('Cell', fontName='Segoe', fontSize=8.4, leading=11.5, textColor=INK),
    'th': ParagraphStyle('TableHead', fontName='SegoeBold', fontSize=8.4, leading=11.5, textColor=colors.white),
    'code': ParagraphStyle('Code', fontName='Mono', fontSize=8, leading=10.6, textColor=INK),
}

def esc(value):
    return html.escape(str(value)).replace('\n', '<br/>')

def p(value, style='body'):
    return Paragraph(value, styles[style])

def code(value):
    if isinstance(value, dict):
        value = json.dumps(value, indent=2, ensure_ascii=False)
    lines = [Paragraph(esc(line).replace(' ', '&#160;') or '&#160;', styles['code']) for line in value.splitlines()]
    block = Table([[lines]], colWidths=[WIDTH])
    block.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), SOFT), ('BOX', (0,0), (-1,-1), .5, LINE),
        ('LEFTPADDING', (0,0), (-1,-1), 11), ('RIGHTPADDING', (0,0), (-1,-1), 11),
        ('TOPPADDING', (0,0), (-1,-1), 9), ('BOTTOMPADDING', (0,0), (-1,-1), 9),
    ]))
    return [block, Spacer(1, 8)]

def table(rows, widths):
    result = Table([[p(esc(cell), 'th' if i == 0 else 'cell') for cell in row] for i, row in enumerate(rows)], colWidths=widths, repeatRows=1, hAlign='LEFT')
    result.setStyle(TableStyle([
        ('BACKGROUND',(0,0),(-1,0),PURPLE), ('ROWBACKGROUNDS',(0,1),(-1,-1),[SOFT,colors.white]),
        ('VALIGN',(0,0),(-1,-1),'TOP'), ('LEFTPADDING',(0,0),(-1,-1),8),
        ('RIGHTPADDING',(0,0),(-1,-1),8), ('TOPPADDING',(0,0),(-1,-1),7),
        ('BOTTOMPADDING',(0,0),(-1,-1),7), ('LINEBELOW',(0,0),(-1,-1),.4,LINE),
    ]))
    return [result, Spacer(1, 8)]

def header(c, doc):
    c.saveState()
    c.setFillColor(PURPLE)
    c.rect(0, H-5, W, 5, fill=1, stroke=0)
    c.drawImage(str(ROOT/'docs/api/assets/logo_megabox.png'), M, H-64, width=122, height=48, preserveAspectRatio=True, mask='auto')
    c.setFont('Segoe', 8)
    c.setFillColor(MUTED)
    c.drawRightString(W-M, H-31, 'API v2 | Produção')
    c.drawRightString(W-M, H-45, 'Entrega à equipe integradora')
    c.setStrokeColor(LINE)
    c.line(M, H-72, W-M, H-72)
    c.setFont('Segoe', 7.5)
    c.drawString(M, 27, 'CONFIDENCIAL - credencial de produção / uso exclusivo da integração')
    c.drawRightString(W-M, 27, f'{doc.page} / 5')
    c.restoreState()

story = []
def add(*items): story.extend(items)
def title(text): add(p(text, 'title'))
def heading(text): add(p(text, 'h2'))
def paragraph(text, style='body'): add(p(text, style))

title('Conectar o Bubble à Megabox')
paragraph('Guia prático para cadastrar clientes e filiais, criar o acesso do cliente e enviar pedidos, notas fiscais e boletos em PDF. <b>Ambiente: produção.</b>')
heading('1. Endereço e credencial')
paragraph('URL base. Acrescente ao final o caminho indicado nas próximas páginas.', 'small')
add(*code(BASE))
paragraph('Use este cabeçalho em todas as chamadas. A chave abaixo já está ativa.', 'small')
add(*code('Authorization: ' + authorization))
paragraph('<b>Validade configurada:</b> ' + esc(expiry_stamp) + '. Combine a substituição da chave antes desse prazo.', 'small')
heading('2. Configurar o API Connector')
paragraph('<b>Autenticação:</b> “Private key in header”. Nome: <b>Authorization</b>. Valor: copie o cabeçalho acima a partir de <b>Bearer</b>, incluindo o espaço e a chave completa. Associe esta credencial ao ambiente <b>Live</b>.')
paragraph('Execute as chamadas como <b>Action em workflows de servidor</b>. Marque a credencial como privada e use HTTPS. Para JSON, envie <b>Content-Type: application/json</b>; nas respostas, use <b>Accept: application/json</b>. Requisições vindas diretamente do navegador são recusadas.')
paragraph('Todo <b>POST/PATCH</b> exige também <b>Idempotency-Key</b>, uma chave estável para aquela ação. Exemplo: <b>mbx:cliente:ID_BUBBLE:v1</b>. A página 5 explica repetição e conflitos.')
paragraph('Nas URLs deste guia, {account_id}, {shipment_id} e {operation_id} indicam IDs retornados. No API Connector, configure-os como parâmetros <b>[account_id]</b>, <b>[shipment_id]</b> e <b>[operation_id]</b>.', 'small')
heading('3. Conferir a conexão antes de cadastrar')
add(*table([
    ['Chamada GET', 'Resultado esperado'],
    ['/status', 'HTTP 200; environment="production"; configured=true; write_enabled=true.'],
    ['/statuses', 'HTTP 200; lista items com os status atuais do banco.'],
], [100, WIDTH-100]))
paragraph('<b>Situação conferida:</b> ' + esc(stamp) + '. A chave autenticou, a leitura real retornou ' + str(live['shipment_statuses_returned']) + ' status e a escrita está habilitada. O campo <b>connection_verified</b> de /status é sempre false; a leitura de /statuses é a conferência efetiva de acesso ao banco.', 'small')
paragraph('<b>Importante:</b> esta credencial grava dados reais. Não use “Initialize Call” para experimentar POST/PATCH em produção. Para os tipos, use o arquivo <b>megabox-respostas-exemplo.json</b> que acompanha este PDF: copie somente o objeto <b>responses.nome_da_chamada</b> desejado para a resposta manual. Os valores são fictícios. Não há ambiente de homologação isolado disponível.', 'small')
paragraph('Referência de configuração: <link href="https://manual.bubble.io/help-guides/integrations/api/the-api-connector/authentication" color="#730790"><u>Manual oficial do Bubble - autenticação</u></link> e <link href="https://manual.bubble.io/help-guides/security/api-security/api-connector-security" color="#730790"><u>segurança do API Connector</u></link>.', 'small')

add(PageBreak())
title('Clientes e filiais')
paragraph('Os corpos abaixo são modelos: substitua todos os valores entre &lt; &gt; pelos dados corretos. <b>Não são pedidos prontos para executar.</b> CNPJ e IDs devem permanecer como texto.')
heading('1. Consultar pelo CNPJ')
add(*code('GET /clients/lookup?cnpj=<CNPJ>'))
paragraph('Se autorizado, o retorno fornece <b>account_id</b> (conta) e <b>branch_id</b> (matriz/filial). Guarde esses IDs no Bubble. Um <b>404</b> pode indicar cadastro fora do escopo, não apenas ausência no banco.')
paragraph('<b>Clientes antigos:</b> precisam ser vinculados e autorizados pela Megabox antes do uso. Não recrie nem redefina acessos existentes para contornar erro. CNPJ ou e-mail já utilizado pode gerar <b>409</b>.')
heading('2. Criar cliente e matriz: POST /clients')
add(*code({
    'external_id': '<ID_ESTAVEL_DO_CLIENTE_NO_BUBBLE>',
    'cnpj': '<CNPJ_VALIDO>',
    'legal_name': '<RAZAO_SOCIAL>',
    'contact_name': '<NOME_DO_RESPONSAVEL>',
    'email': '<EMAIL_DE_CONTATO>',
    'phone': '<TELEFONE>',
    'address': '<ENDERECO>',
    'city': '<CIDADE>',
    'state': '<UF>'
}))
paragraph('Todos os campos acima são obrigatórios. <b>branch_name</b> é opcional; padrão: Matriz. CNPJ precisa ter dígitos verificadores válidos; a validação não consulta a Receita. UF: duas letras válidas, como GO.')
paragraph('<b>Resposta:</b> account_id, client_id, branch_id, external_id, cnpj, created, operation_id e idempotency_replayed. Na matriz, os três IDs cadastrais são iguais. <b>Esse passo não cria o login.</b>')
heading('3. Criar filial: POST /clients/{account_id}/branches')
add(*code({
    'external_id': '<ID_ESTAVEL_DA_FILIAL_NO_BUBBLE>',
    'cnpj': '<CNPJ_VALIDO_DA_FILIAL>',
    'branch_name': '<NOME_DA_FILIAL>',
    'address': '<ENDERECO>',
    'city': '<CIDADE>',
    'state': '<UF>'
}))
paragraph('Guarde o <b>branch_id</b> retornado e mantenha o mesmo account_id da conta. Contatos e razão social podem ser enviados; quando omitidos, são herdados da conta. <b>Uma conta possui um login e várias filiais.</b>', 'small')

add(PageBreak())
title('Acesso do cliente e envios')
heading('1. Criar acesso: POST /clients/{account_id}/users')
add(*code({'email': '<EMAIL_DO_LOGIN>', 'display_name': '<NOME_DO_CLIENTE>'}))
paragraph('<b>email</b> é obrigatório; <b>display_name</b> é opcional. Cria somente uma identidade nova. A API não recupera senha, não redefine usuário existente e não cria vendedor ou administrador.')
add(*table([
    ['Retorno', 'Uso no Bubble'],
    ['uid / account_id', 'Identificar o usuário e a conta.'],
    ['login_email / login_url', 'E-mail de entrada e endereço correto do portal.'],
    ['initial_password', 'Senha inicial gerada para o novo acesso.'],
    ['password_setup_link', 'Link para o cliente definir sua própria senha.'],
], [150, WIDTH-150]))
paragraph('<b>Entrega do acesso:</b> a API retorna senha/link, mas <b>não dispara e-mail</b>. O workflow responsável deve entregá-los ao cliente por canal autorizado, com seu provedor de e-mail. Não guarde senha/link em logs, campos comuns ou exemplos do Connector.', 'small')
paragraph('A resposta sensível pode ser recuperada pela repetição do mesmo POST por <b>15 minutos</b>. Depois, senha/link voltam como null. Esse prazo não faz a senha expirar nem obriga troca automática.', 'small')
heading('2. Consultar status: GET /statuses')
paragraph('Use o valor <b>name</b> exato de um item da lista <b>items</b>, incluindo acentos e letras maiúsculas. Não envie o id do status nem fixe os nomes dos exemplos.')
heading('3. Criar envio: POST /shipments')
add(*code({
    'external_id': '<ID_ESTAVEL_DO_ENVIO_NO_BUBBLE>',
    'account_id': '<ACCOUNT_ID_RETORNADO>',
    'branch_id': '<BRANCH_ID_RETORNADO>',
    'code': '<CODIGO_DO_ENVIO>',
    'eta': '2026-12-02',
    'status': '<NAME_EXATO_DE_GET_STATUSES>',
    'order_number': '<NUMERO_DO_PEDIDO>',
    'invoice_number': '<NUMERO_DA_NF>',
    'invoice_date': '2026-11-27',
    'description': '<DESCRICAO>'
}))
paragraph('Obrigatórios: external_id, account_id, branch_id, code, eta e status. Os outros campos são opcionais. <b>eta</b> é a previsão de entrega; <b>invoice_date</b> é a data da NF. Datas usam <b>AAAA-MM-DD</b>. Pedido, NF e código de envio são campos separados.', 'small')
paragraph('<b>Resposta:</b> guarde <b>id</b> como shipment_id, além de <b>version</b>, <b>revision</b> e operation_id. Novos cadastros entram sem vendedor; a Megabox deve atribuí-lo para aparecer na carteira comercial.', 'small')

add(PageBreak())
title('Anexos e atualização')
heading('1. Anexar NF ou boleto em PDF')
add(*code('POST /shipments/{shipment_id}/documents'))
paragraph('Escolha <b>um</b> dos formatos. Envie o conteúdo do arquivo, não apenas seu link. Cada documento tem um external_id e uma Idempotency-Key próprios.')
add(*table([
    ['Formato', 'Campos necessários'],
    ['multipart/form-data', 'file: arquivo binário; external_id: ID estável; kind: nf ou boleto. name é opcional (padrão: nome do arquivo). Deixe o cliente HTTP gerar o boundary.'],
    ['application/json', 'external_id, name, kind e pdf_base64. Modelo abaixo.'],
    ['application/pdf', 'Corpo binário; cabeçalhos X-File-Name, X-External-Id e X-Document-Kind. Use nome ASCII no cabeçalho.'],
], [125, WIDTH-125]))
add(*code({
    'external_id': '<ID_ESTAVEL_DO_DOCUMENTO>',
    'name': 'nota-fiscal.pdf',
    'kind': 'nf',
    'pdf_base64': '<CONTEUDO_BASE64_DO_PDF>'
}))
paragraph('<b>kind:</b> nf para nota fiscal ou boleto para boleto. Base64 deve ser puro, sem prefixo data:. <b>Limites:</b> 5 MiB por PDF; até 20 anexos e 50 MiB por envio. A API inspeciona o formato e pode recusar PDFs ativos, criptografados ou malformados.', 'small')
paragraph('<b>Resposta:</b> shipment_id, version, document (id, nome, tipo, tamanho e hash), replayed e operation_id. O GET do envio retorna esses metadados. Os PDFs ficam acessíveis pelo painel autorizado; <b>a v2 não oferece rota de download</b>.', 'small')
heading('2. Atualizar status, datas ou dados do envio')
paragraph('Primeiro consulte <b>GET /shipments/{shipment_id}</b>. Depois use <b>PATCH /shipments/{shipment_id}</b> com a versão e revisão recebidas:')
add(*code({
    'expected_version': 1,
    'expected_revision': '<REVISION_EXATA_DO_GET>',
    'status': '<NAME_EXATO_DE_GET_STATUSES>',
    'eta': '2026-12-03'
}))
paragraph('Envie pelo menos um campo editável. Permitidos: code, eta, status, order_number, invoice_number, invoice_date e description. Conta, filial e documents não podem ser trocados por PATCH. Após anexar um arquivo, faça novo GET antes de atualizar.', 'small')
paragraph('A integração recebe metadados e PDFs já emitidos. <b>Não emite NF, não gera nem registra boleto bancário e não processa pagamentos.</b>', 'small')

add(PageBreak())
title('Repetição, erros e liberação')
heading('1. Evitar duplicações')
paragraph('<b>external_id</b> identifica a entidade no Bubble e deve permanecer estável. <b>Idempotency-Key</b> identifica uma ação: use uma por criação, anexo ou atualização, com 8 a 128 caracteres (letras, números, ponto, dois-pontos, hífen ou sublinhado). Não use a mesma chave em endpoints diferentes.')
paragraph('<b>external_id:</b> até 180 caracteres, somente letras, números, ponto, hífen e sublinhado. O primeiro caractere não pode ser ponto. Dois-pontos são aceitos apenas na Idempotency-Key, não em external_id.', 'small')
paragraph('Em timeout, repita <b>o mesmo corpo e a mesma chave</b>. Se houver operation_id, consulte <b>GET /operations/{operation_id}</b>. Estados RUNNING e RECOVERY_REQUIRED exigem conferência antes de outra ação; não gere outra chave para forçar a tentativa. Essa consulta não retorna senha/link.')
add(*table([
    ['HTTP', 'O que fazer'],
    ['200 / 201', 'Sucesso. Guarde os IDs retornados; não presuma sucesso antes da resposta.'],
    ['400 / 415 / 422', 'Revisar JSON, Content-Type, campos, CNPJ, datas e PDF.'],
    ['401 / 403', 'Conferir chave privada, autorização e execução no servidor.'],
    ['404', 'Conferir ID e escopo. Cadastro antigo pode precisar de vinculação.'],
    ['409', 'Conflito. Ler error/message. Se version_conflict ou revision_conflict: novo GET, resolver conflito e preparar atualização com nova chave. Não recriar cliente/usuário existente.'],
    ['413 / 423', 'Arquivo acima do limite / escrita bloqueada. Corrigir tamanho ou acionar a Megabox.'],
    ['429', 'Aguardar Retry-After (atualmente 60 segundos).'],
    ['503', 'Configuração/provedor/recuperação: conferir operation_id e recovery_required antes de nova tentativa.'],
], [70, WIDTH-70]))
paragraph('Erros retornam <b>error</b> (código) e <b>message</b> (explicação). Quando aplicável: operation_id e recovery_required. Há limite de 120 requisições por minuto/chave/instância e 60 novas operações por minuto; distribua envios em fila.', 'small')
heading('2. O que falta para concluir a integração')
paragraph('<b>Equipe Bubble:</b> configurar chamadas e workflows, armazenar os IDs, enviar os bytes dos PDFs e implementar a entrega do acesso por e-mail/canal autorizado. Para clientes antigos, combinar antes a vinculação com a Megabox.')
paragraph('<b>Validação conjunta:</b> executar um fluxo real controlado: cliente/matriz → filial → acesso → login no portal → envio → NF e boleto → atualização → conferência nos painéis. Validar também que a repetição da mesma ação não duplica o registro.')
paragraph('<b>Já conferido:</b> build TypeScript e 111 testes locais passaram; 8 verificações de ativação passaram, incluindo autenticação e leitura real do banco. <b>O fluxo completo de escrita real desta API ainda não foi homologado.</b> Nenhum cliente, usuário, envio ou arquivo de produção foi alterado nessa conferência.', 'small')
paragraph('A API já funciona no serviço atual da Railway. A publicação do novo site PHP na Hostinger é independente; ao entregar o acesso, utilize sempre o login_url recebido da API. A chave de teste não está sendo enviada: não existe ambiente de teste isolado configurado.', 'small')

output.parent.mkdir(parents=True, exist_ok=True)
doc = SimpleDocTemplate(str(output), pagesize=(W,H), rightMargin=M, leftMargin=M, topMargin=91, bottomMargin=47,
    title='Megabox - API de produção - Guia para integração', author='Grupo Megabox', subject='Documento confidencial para a equipe integradora')
doc.build(story, onFirstPage=header, onLaterPages=header)
reader = PdfReader(output)
text = '\n'.join(page.extract_text() or '' for page in reader.pages)
assert len(reader.pages) == 5, f'Esperadas 5 páginas, recebidas {len(reader.pages)}'
assert authorization.split()[1] in text, 'A chave precisa ser extraível sem quebras.'
assert 'mbx_bubble_test_' not in text
assert all((page.extract_text() or '').strip() for page in reader.pages)
fixtures = json.loads((ROOT/'docs/api/bubble-v2-initialize.json').read_text(encoding='utf-8-sig'))
samples = {
    'aviso': 'EXEMPLOS FICTICIOS para definir tipos manualmente no API Connector. Copie somente responses.<nome_da_chamada>. O objeto externo nao e resposta da API. Nao executar pedidos reais nem copiar os valores para producao.',
    'responses': fixtures['responses'],
}
samples_text = json.dumps(samples, ensure_ascii=False, indent=2) + '\n'
assert authorization.split()[1] not in samples_text
assert 'mbx_bubble_' not in samples_text
sample_output = output.parent/'megabox-respostas-exemplo.json'
sample_output.write_text(samples_text, encoding='utf-8')
print(json.dumps({'path':str(output), 'pages':len(reader.pages), 'production_key_embedded':True, 'test_key_embedded':False,
    'sha256':hashlib.sha256(output.read_bytes()).hexdigest(), 'sample_responses':str(sample_output), 'credential_value_logged':False}, ensure_ascii=False, indent=2))
