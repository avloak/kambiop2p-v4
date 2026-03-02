# Arquitectura de KambioP2P

## Diagrama de Arquitectura

```
┌─────────────────────────────────────────────────────────────────┐
│                         USUARIO FINAL                            │
│                    (Navegador Web / Móvil)                       │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                      FRONTEND (React)                            │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Landing Page │ Register │ Login │ Market │ Trades       │  │
│  │  Profile │ Bank Accounts │ My Offers                     │  │
│  └──────────────────────────────────────────────────────────┘  │
│                    Hosted on AWS S3                              │
└────────────────────────────┬────────────────────────────────────┘
                             │ HTTPS
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                    AWS API GATEWAY                               │
│  (4 APIs REST diferentes - una por microservicio)               │
└──┬────────┬────────┬────────┬────────────────────────────────────┘
   │        │        │        │
   ▼        ▼        ▼        ▼
┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐
│MS 1  │ │MS 2  │ │MS 3  │ │MS 4  │
│Users │ │Market│ │Trades│ │Disp. │
└──┬───┘ └──┬───┘ └──┬───┘ └──┬───┘
   │        │        │        │
   ▼        ▼        ▼        ▼
┌─────────────────────────────────────────────────────────────────┐
│                     AWS LAMBDA FUNCTIONS                         │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │ register │ login │ getProfile │ updateReputation         │  │
│  │ getOffers │ createOffer │ deleteOffer │ getMarketRates   │  │
│  │ getTrades │ initiateTrade │ confirmDeposit │ release     │  │
│  │ openDispute │ getDispute │ resolveDispute               │  │
│  └──────────────────────────────────────────────────────────┘  │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                     AMAZON DYNAMODB                              │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │ Users │ Profiles │ Reputation │ Offers │ ExternalRates   │  │
│  │ Trades │ BankAccounts │ Disputes                         │  │
│  └──────────────────────────────────────────────────────────┘  │
│                    (8 Tablas NoSQL)                              │
└─────────────────────────────────────────────────────────────────┘
```

## Flujo de una Transacción

```
COMPRADOR                    SISTEMA                      VENDEDOR
    │                           │                            │
    │ 1. Acepta Oferta         │                            │
    ├──────────────────────────>│                            │
    │                           │ Crea Trade (PENDING)       │
    │                           │ Bloquea fondos en Escrow   │
    │                           │                            │
    │ 2. Transfiere dinero      │                            │
    │    (Fuera del sistema)    │                            │
    │                           │                            │
    │ 3. Confirma Depósito      │                            │
    ├──────────────────────────>│                            │
    │                           │ Estado: FUNDS_IN_CUSTODY   │
    │                           ├────────────────────────────>│
    │                           │ 4. Notifica al Vendedor    │
    │                           │                            │
    │                           │ 5. Confirma Recepción      │
    │                           │<───────────────────────────┤
    │                           │                            │
    │                           │ Estado: COMPLETED          │
    │                           │ Libera fondos              │
    │                           │                            │
    │<──────────────────────────┤                            │
    │ 6. Solicita Calificación  │                            │
    │                           ├────────────────────────────>│
    │                           │ 6. Solicita Calificación   │
```

## Microservicio de Usuarios

```
POST /auth/register
  ├─> Validar datos
  ├─> Hash password (bcrypt)
  ├─> Crear registro en Users
  ├─> Crear registro en Profiles
  ├─> Crear registro en Reputation
  └─> Retornar usuario (sin password_hash)

POST /auth/login
  ├─> Buscar por email (GSI)
  ├─> Verificar password (bcrypt)
  └─> Retornar usuario

GET /user/profile/{id}
  ├─> Obtener de Users
  ├─> Obtener de Profiles
  ├─> Obtener de Reputation
  └─> Retornar perfil completo

PATCH /user/reputation
  ├─> Calcular nuevo promedio
  ├─> Actualizar score_avg
  └─> Incrementar total_trades
```

## Microservicio de Mercado

```
GET /offers
  ├─> Filtrar por tipo (BUY/SELL) [opcional]
  ├─> Filtrar por usuario [opcional]
  ├─> Query GSI status-created-index
  └─> Retornar ofertas ordenadas

POST /offers/create
  ├─> Validar datos
  ├─> Crear oferta (status: OPEN)
  ├─> [Simular] Bloquear fondos en Escrow
  └─> Retornar oferta creada

GET /market/rates
  ├─> [Simular] Consultar API bancaria
  ├─> Calcular promedio P2P del mercado
  └─> Retornar comparativa
```

## Microservicio de Transacciones

```
POST /trades/initiate
  ├─> Obtener datos de la oferta
  ├─> Crear Trade (PENDING)
  ├─> Marcar oferta como MATCHED
  └─> Retornar trade

POST /trades/{id}/confirm-deposit
  ├─> Verificar es el comprador
  ├─> Actualizar estado: FUNDS_IN_CUSTODY
  └─> [Futuro] Notificar vendedor

POST /trades/{id}/release-funds
  ├─> Verificar es el vendedor
  ├─> Verificar estado FUNDS_IN_CUSTODY
  ├─> Actualizar estado: COMPLETED
  ├─> [Simular] Transferir fondos
  └─> [Futuro] Solicitar calificación

GET/POST/DELETE /trades/bank-accounts
  └─> CRUD de cuentas bancarias vinculadas
```

## Microservicio de Disputas

```
POST /disputes/open
  ├─> Validar no existe disputa previa
  ├─> Crear Dispute (status: PENDING)
  ├─> Congelar liberación de fondos
  └─> [Futuro] Notificar agente de soporte

GET /disputes/{id}
  └─> Retornar estado y detalles

POST /disputes/{id}/resolve
  ├─> Verificar permisos de moderador
  ├─> Actualizar estado: RESOLVED
  ├─> Ejecutar resolución (REFUND/RELEASE)
  └─> [Futuro] Actualizar Trade
```

## Seguridad CORS

Todos los endpoints incluyen:
```python
{
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS'
}
```

## Índices DynamoDB

### Users Table
- Primary Key: `id` (HASH)
- GSI: `email-index` (email)

### Offers Table
- Primary Key: `id` (HASH)
- GSI: `status-created-index` (status, created_at)

### Trades Table
- Primary Key: `id` (HASH)
- GSI: `buyer-index` (buyer_id)
- GSI: `seller-index` (seller_id)

### Disputes Table
- Primary Key: `id` (HASH)
- GSI: `trade-index` (trade_id)
- GSI: `status-index` (status)

## Escalabilidad

- **Lambda**: Auto-scaling hasta 1000 concurrentes
- **API Gateway**: 10,000 req/s por defecto
- **DynamoDB**: Modo on-demand (auto-scaling)
- **S3**: Ilimitado

## Costos Estimados (AWS Free Tier)

- Lambda: 1M invocations/mes gratis
- API Gateway: 1M requests/mes gratis
- DynamoDB: 25GB + 25 unidades gratis
- S3: 5GB gratis

**Estimado para 1000 usuarios activos/mes**: < $5 USD
