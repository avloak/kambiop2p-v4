# KambioP2P v4

Plataforma P2P para intercambio de dólares y soles en Perú.

## Estructura del Proyecto

```
kambiop2p-v4/
├── frontend/                 # React SPA hospedada en S3
├── backend/
│   ├── usuarios/            # Microservicio de autenticación y perfiles
│   ├── mercado/             # Microservicio de ofertas y cotizaciones
│   ├── transacciones/       # Microservicio de trades y cuentas bancarias
│   └── disputas/            # Microservicio de resolución de conflictos
└── README.md
```

## ⚠️ Importante: Requisitos Previos

Para que bcrypt funcione en Lambda, necesitas **Docker Desktop** instalado y corriendo:

1. Descarga Docker: https://www.docker.com/products/docker-desktop/
2. Instala y abre Docker Desktop
3. Espera que esté listo (ícono verde)

**¿No tienes Docker?** Ver alternativas en [BCRYPT_FIX.md](BCRYPT_FIX.md)

## Despliegue

### Backend (Microservicios)

#### Opción 1: Script Automatizado (Recomendado)
```bash
# Verifica Docker y despliega todo
.\scripts\fix-and-deploy.ps1
```

#### Opción 2: Manual
Cada microservicio se despliega independientemente:

```bash
cd backend/usuarios
npm install
serverless deploy --aws-profile default

cd ../mercado
serverless deploy --aws-profile default

cd ../transacciones
serverless deploy --aws-profile default

cd ../disputas
serverless deploy --aws-profile default
```

### Frontend
```bash
cd frontend
npm install
npm run build
serverless deploy --aws-profile default
```

## APIs

- **Usuarios**: `/auth/register`, `/user/profile/{id}`, `/user/reputation`
- **Mercado**: `/offers`, `/offers/create`, `/market/rates`, `/offers/{id}`
- **Transacciones**: `/trades/initiate`, `/trades/{id}/confirm-deposit`, `/trades/{id}/release-funds`, `/trades/bank-accounts`
- **Disputas**: `/disputes/open`, `/disputes/{id}`, `/disputes/{id}/resolve`

## Tecnologías

- **Frontend**: React, AWS S3, CloudFront
- **Backend**: Python 3.9, AWS Lambda, API Gateway, DynamoDB
- **Deployment**: Serverless Framework
