# KambioP2P - Guía de Despliegue

## Requisitos Previos

1. **Node.js** (v16 o superior)
2. **Python** (3.9)
3. **AWS CLI** configurado
4. **Cuenta AWS** con el rol `LabRole`

## Instalación Global de Serverless

```bash
npm install -g serverless
```

## Despliegue del Backend

Cada microservicio se despliega independientemente:

### 1. Microservicio de Usuarios

```bash
cd backend/usuarios
npm install
serverless deploy --aws-profile default
```

Esto creará:
- API Gateway endpoint
- 4 funciones Lambda (register, login, getProfile, updateReputation)
- 3 tablas DynamoDB (Users, Profiles, Reputation)

**Copiar la URL del API Gateway** que aparece al finalizar el despliegue.

### 2. Microservicio de Mercado

```bash
cd ../mercado
npm install
serverless deploy --aws-profile default
```

Esto creará:
- API Gateway endpoint
- 4 funciones Lambda (getOffers, createOffer, deleteOffer, getMarketRates)
- 2 tablas DynamoDB (Offers, ExternalRates)

**Copiar la URL del API Gateway**.

### 3. Microservicio de Transacciones

```bash
cd ../transacciones
npm install
serverless deploy --aws-profile default
```

Esto creará:
- API Gateway endpoint
- 7 funciones Lambda
- 2 tablas DynamoDB (Trades, BankAccounts)

**Copiar la URL del API Gateway**.

### 4. Microservicio de Disputas

```bash
cd ../disputas
npm install
serverless deploy --aws-profile default
```

Esto creará:
- API Gateway endpoint
- 3 funciones Lambda (openDispute, getDispute, resolveDispute)
- 1 tabla DynamoDB (Disputes)

**Copiar la URL del API Gateway**.

## Despliegue del Frontend

### 1. Configurar las URLs de las APIs

Editar el archivo `frontend/src/config.js` y reemplazar las URLs con las obtenidas en los pasos anteriores:

```javascript
const API_CONFIG = {
  usuarios: 'https://XXXXXXXX.execute-api.us-east-1.amazonaws.com/dev',
  mercado: 'https://YYYYYYYY.execute-api.us-east-1.amazonaws.com/dev',
  transacciones: 'https://ZZZZZZZZ.execute-api.us-east-1.amazonaws.com/dev',
  disputas: 'https://WWWWWWWW.execute-api.us-east-1.amazonaws.com/dev'
};
```

### 2. Construir y Desplegar

```bash
cd ../../frontend
npm install
npm run build
npm install
serverless deploy --aws-profile default
```

Esto creará:
- Bucket S3 público
- Subirá los archivos del build
- Configurará el bucket como sitio web estático

**Copiar la URL del sitio web** que aparece al finalizar.

## URLs de Prueba

Una vez desplegado, podrás acceder a:

- **Frontend**: `http://kambiop2p-frontend-dev.s3-website-us-east-1.amazonaws.com`
- **API Usuarios**: `https://XXXXXXXX.execute-api.us-east-1.amazonaws.com/dev`
- **API Mercado**: `https://YYYYYYYY.execute-api.us-east-1.amazonaws.com/dev`
- **API Transacciones**: `https://ZZZZZZZZ.execute-api.us-east-1.amazonaws.com/dev`
- **API Disputas**: `https://WWWWWWWW.execute-api.us-east-1.amazonaws.com/dev`

## Verificar el Despliegue

### Probar Backend

```bash
# Probar endpoint de tasas de mercado
curl https://YYYYYYYY.execute-api.us-east-1.amazonaws.com/dev/market/rates

# Probar registro de usuario
curl -X POST https://XXXXXXXX.execute-api.us-east-1.amazonaws.com/dev/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "dni": "12345678",
    "full_name": "Usuario Test",
    "birth_date": "1990-01-01"
  }'
```

### Probar Frontend

Abre la URL del sitio en tu navegador y verifica:
1. La calculadora de ahorro en la página de inicio
2. El registro de nuevos usuarios
3. El listado de ofertas en el mercado

## Eliminar Recursos

Para eliminar todos los recursos creados (y evitar costos):

```bash
# Eliminar frontend
cd frontend
serverless remove --aws-profile default

# Eliminar cada microservicio
cd ../backend/usuarios
serverless remove --aws-profile default

cd ../mercado
serverless remove --aws-profile default

cd ../transacciones
serverless remove --aws-profile default

cd ../disputas
serverless remove --aws-profile default
```

## Troubleshooting

### Error: "Cannot assume role LabRole"

Asegúrate de que el rol LabRole existe en tu cuenta AWS. Si usas AWS Academy, verifica que estés en una sesión activa.

### Error: "Module not found"

Ejecuta `npm install` en cada directorio antes de desplegar.

### CORS Errors en el Frontend

Verifica que todos los handlers de Lambda incluyan los encabezados CORS correctos en las respuestas.

### Cambios no se reflejan

Después de modificar el código:
1. Backend: `serverless deploy --aws-profile default`
2. Frontend: `npm run build` y luego `serverless deploy --aws-profile default`

## Mejoras para Producción

1. **Autenticación**: Implementar JWT tokens
2. **Validación**: Agregar validación de esquemas con JSON Schema
3. **Logging**: Implementar CloudWatch Logs detallados
4. **Monitoring**: Configurar alarmas en CloudWatch
5. **CDN**: Agregar CloudFront para el frontend
6. **SSL**: Configurar certificados SSL/TLS
7. **Dominio**: Configurar un dominio personalizado
8. **Tests**: Agregar tests unitarios y de integración
9. **CI/CD**: Configurar pipeline de despliegue automático
10. **API Real**: Integrar API real de tipos de cambio bancarios
