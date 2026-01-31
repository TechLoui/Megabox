# Megabox Backend

Backend inicial para Railway + Firebase Auth/Storage/Firestore.

## Requisitos
- Node 18+
- Conta Firebase com service account

## Variaveis de ambiente
Copie `.env.example` e preencha os valores.

## Scripts
- `npm run dev`
- `npm run build`
- `npm run start`

## Rotas principais
- `GET /api/health`
- `GET /api/catalog`
- `GET /api/catalog/:id`
- `POST /api/catalog` (admin)
- `PATCH /api/catalog/:id` (admin)
- `DELETE /api/catalog/:id` (admin)
- `GET /api/partners` (admin)
- `POST /api/partners` (admin)
- `GET /api/partners/me` (admin/partner)
- `GET /api/invites` (admin)
- `POST /api/invites` (admin)
- `POST /api/invites/link` (admin)
- `POST /api/invites/accept` (auth)
- `POST /api/auth/register` (auth)
- `GET /api/admin/me` (auth)
- `POST /api/admin/role` (admin ou bootstrap)
- `POST /api/admin/bootstrap` (bootstrap)
- `GET /api/documents` (admin/partner)
- `POST /api/documents` (admin)
- `GET /api/shipments` (admin/partner)
- `POST /api/shipments` (admin)
- `PATCH /api/shipments/:id` (admin/partner)
- `POST /api/uploads/signed-url` (admin/partner)
- `POST /api/uploads/complete` (admin/partner)
- `POST /api/catalog/search`

## Auth
- Envie `Authorization: Bearer <firebase_id_token>`
- Use custom claims (`role: admin|partner`) para controle de acesso.
- Bootstrap: configure `ADMIN_EMAILS` para permitir setar o primeiro admin.

## Estrutura sugerida (Firestore)

### partners (docId = uid)
- **uid** (docId, obrigatório)
- name (obrigatório)
- email (obrigatório)
- company, phone, city
- status: Ativo | Pendente | Inativo
- createdAt, updatedAt

### catalog
- name (obrigatório)
- type: Produto | Serviço (obrigatório)
- category
- description
- images: string[]
- nameLower, slug, keywords (auto)
- status: active | draft
- createdAt, updatedAt

### documents
- partnerId (obrigatório)
- name (obrigatório)
- type (PDF/DOCX/etc)
- description
- url (obrigatório)
- createdAt

### shipments
- partnerId (obrigatório)
- code (obrigatório)
- description
- eta (obrigatório)
- status: Em transito | Aguardando confirmacao | Entregue | Problema
- photos: string[]
- issueDescription, issuePhotos
- confirmedAt
- createdAt, updatedAt

### invites
- email (obrigatório)
- name
- token (obrigatório)
- role: partner
- status: active | used | expired
- createdBy
- createdAt, expiresAt, usedAt, usedBy
### uploads
- path (obrigatório)
- contentType
- size
- relatedType, relatedId
- description
- tags: string[]
- ownerId, ownerRole
- createdAt
