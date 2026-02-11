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
- `POST /api/catalog` (seller)
- `PATCH /api/catalog/:id` (seller)
- `DELETE /api/catalog/:id` (seller)
- `GET /api/clients` (seller)
- `POST /api/clients` (seller)
- `GET /api/clients/me` (client)
- `GET /api/invites` (seller)
- `POST /api/invites` (seller)
- `POST /api/invites/link` (seller)
- `POST /api/invites/accept` (auth)
- `POST /api/auth/register` (auth)
- `GET /api/seller/me` (auth)
- `POST /api/seller/bootstrap` (bootstrap)
- `POST /api/seller/users/role` (seller)
- `GET /api/admin/me` (legacy)
- `POST /api/admin/bootstrap` (legacy)
- `POST /api/admin/role` (legacy/seller)
- `GET /api/documents` (seller/client)
- `POST /api/documents` (seller)
- `GET /api/shipments` (seller/client)
- `POST /api/shipments` (seller)
- `PATCH /api/shipments/:id` (seller/client)
- `POST /api/uploads/signed-url` (seller/client)
- `POST /api/uploads/complete` (seller/client)
- `POST /api/catalog/search`

## Auth
- Envie `Authorization: Bearer <firebase_id_token>`
- Use custom claims (`role: seller|client`) para controle de acesso.
- Bootstrap: o primeiro usuario autenticado que acessar `/api/seller/bootstrap` vira vendedor.
- Multi-tenancy: vendedores só acessam dados com `sellerId = <uid do vendedor>`.

## Estrutura sugerida (Firestore)

### clients (docId = uid)
- **uid** (docId, obrigatório)
- sellerId (obrigatório)
- name (obrigatório)
- email (obrigatório)
- company, phone, city
- status: Ativo | Pendente | Inativo
- createdAt, updatedAt

### sellers (docId = uid)
- email (obrigatório)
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
- clientId (obrigatório)
- sellerId (obrigatório)
- name (obrigatório)
- type (PDF/DOCX/etc)
- description
- url (obrigatório)
- createdAt

### shipments
- clientId (obrigatório)
- sellerId (obrigatório)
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
- role: client
- status: active | used | expired
- sellerId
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
