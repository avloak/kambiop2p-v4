# KambioP2P - Plataforma P2P de Intercambio de Divisas

## 📋 Descripción del Proyecto

KambioP2P es una plataforma digital peer-to-peer que facilita el intercambio seguro de dólares y soles en el mercado peruano. La plataforma ofrece:

- 💰 **Mejores tasas** que los bancos tradicionales
- 🔒 **Sistema Escrow** para proteger fondos
- ⚡ **Transacciones rápidas** en minutos
- 🏦 **Integración multi-banco** (BCP, Interbank, BBVA, Scotiabank)
- ⭐ **Sistema de reputación** para confianza entre usuarios

## 🏗️ Arquitectura

### Frontend
- **Framework**: React 18
- **Routing**: React Router v6
- **HTTP Client**: Axios
- **Hosting**: AWS S3 + Website Hosting
- **Deployment**: Serverless Framework

### Backend (4 Microservicios)

#### 1. Microservicio de Usuarios
- **Endpoints**: 
  - `POST /auth/register` - Registro de usuarios
  - `POST /auth/login` - Inicio de sesión
  - `GET /user/profile/{id}` - Obtener perfil
  - `PATCH /user/reputation` - Actualizar reputación
- **Tablas DynamoDB**:
  - Users (id, email, password_hash, status)
  - Profiles (user_id, dni, full_name, birth_date)
  - Reputation (user_id, score_avg, total_trades)

#### 2. Microservicio de Mercado
- **Endpoints**:
  - `GET /offers` - Listar ofertas
  - `POST /offers/create` - Crear oferta
  - `DELETE /offers/{id}` - Eliminar oferta
  - `GET /market/rates` - Obtener tasas de cambio
- **Tablas DynamoDB**:
  - Offers (id, user_id, type, currency, amount, rate, status)
  - ExternalRates (bank_name, buy_rate, sell_rate)

#### 3. Microservicio de Transacciones
- **Endpoints**:
  - `GET /trades` - Listar transacciones
  - `POST /trades/initiate` - Iniciar transacción
  - `POST /trades/{id}/confirm-deposit` - Confirmar depósito
  - `POST /trades/{id}/release-funds` - Liberar fondos
  - `GET/POST/DELETE /trades/bank-accounts` - Gestionar cuentas
- **Tablas DynamoDB**:
  - Trades (id, offer_id, buyer_id, seller_id, escrow_status)
  - BankAccounts (id, user_id, bank_name, account_number)

#### 4. Microservicio de Disputas
- **Endpoints**:
  - `POST /disputes/open` - Abrir disputa
  - `GET /disputes/{id}` - Ver disputa
  - `POST /disputes/{id}/resolve` - Resolver disputa
- **Tablas DynamoDB**:
  - Disputes (id, trade_id, reporter_id, reason, status)

## 🚀 Funcionalidades Principales

### 1. Landing Page y Registro
- Calculadora de ahorro comparativa con bancos
- Registro en 2 pasos (credenciales + datos personales)
- Validación de formularios

### 2. Marketplace P2P
- Visualización de ofertas en tiempo real (actualización cada 5s)
- Filtros por tipo de operación (Compra/Venta)
- Creación de ofertas propias
- Sistema de reputación visible

### 3. Gestión de Transacciones
- Estados: PENDING → FUNDS_IN_CUSTODY → COMPLETED
- Confirmación de depósito por comprador
- Liberación de fondos por vendedor
- Sistema Escrow automático

### 4. Sistema de Disputas
- Apertura de incidencias después de 15 minutos
- Congelamiento automático de fondos
- Resolución por agentes de soporte

### 5. Gestión Bancaria
- Vinculación de cuentas (BCP, Interbank, BBVA, Scotiabank)
- Soporte para PEN y USD
- Verificación de cuentas

## 📱 Diseño Responsivo

Toda la interfaz está optimizada para:
- 📱 **Mobile**: < 768px
- 💻 **Tablet**: 768px - 1024px
- 🖥️ **Desktop**: > 1024px

## 🛠️ Stack Tecnológico

### Frontend
```
React 18
React Router DOM 6
Axios
CSS3 (Responsive)
```

### Backend
```
Python 3.9
AWS Lambda
Amazon API Gateway
Amazon DynamoDB
Boto3 (AWS SDK)
bcrypt (Password Hashing)
```

### DevOps
```
Serverless Framework
AWS S3 (Static Hosting)
AWS IAM (LabRole)
```

## 📂 Estructura del Proyecto

```
kambiop2p-v4/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   └── Navbar.js
│   │   ├── pages/
│   │   │   ├── LandingPage.js
│   │   │   ├── Register.js
│   │   │   ├── Login.js
│   │   │   ├── Market.js
│   │   │   ├── MyOffers.js
│   │   │   ├── Trades.js
│   │   │   ├── Profile.js
│   │   │   └── BankAccounts.js
│   │   ├── App.js
│   │   └── config.js
│   ├── package.json
│   └── serverless.yml
├── backend/
│   ├── usuarios/
│   │   ├── handler.py
│   │   ├── requirements.txt
│   │   ├── package.json
│   │   └── serverless.yml
│   ├── mercado/
│   │   ├── handler.py
│   │   ├── requirements.txt
│   │   ├── package.json
│   │   └── serverless.yml
│   ├── transacciones/
│   │   ├── handler.py
│   │   ├── requirements.txt
│   │   ├── package.json
│   │   └── serverless.yml
│   └── disputas/
│       ├── handler.py
│       ├── requirements.txt
│       ├── package.json
│       └── serverless.yml
├── README.md
├── DEPLOYMENT.md
└── .gitignore
```

## 🔒 Seguridad

- ✅ Contraseñas hasheadas con bcrypt
- ✅ Validación de inputs en frontend y backend
- ✅ Sistema Escrow para protección de fondos
- ✅ CORS configurado correctamente
- ✅ Roles IAM con permisos mínimos necesarios

## 🌟 Características Destacadas

1. **Actualización en Tiempo Real**: Las ofertas se actualizan automáticamente cada 5 segundos
2. **UX Optimizada**: Registro en pasos para mejor experiencia en móviles
3. **Sistema de Reputación**: Calificación de 1-5 estrellas después de cada transacción
4. **Alertas Visuales**: Feedback inmediato al usuario con alertas de éxito/error
5. **Arquitectura Serverless**: Escalabilidad automática y pago por uso

## 📊 Flujo de Usuario

1. Usuario visita la landing page
2. Usa la calculadora para ver ahorros vs bancos
3. Se registra en 2 pasos
4. Navega al mercado de ofertas
5. Crea su propia oferta o acepta una existente
6. Confirma el depósito/recepción de fondos
7. Sistema libera fondos automáticamente
8. Califica la experiencia con la contraparte

## 🎯 Próximos Pasos

- [ ] Implementar autenticación JWT
- [ ] Agregar notificaciones en tiempo real (WebSockets)
- [ ] Integrar API real de tipos de cambio
- [ ] Implementar KYC (Know Your Customer)
- [ ] Agregar chat entre usuarios
- [ ] Dashboard de administrador
- [ ] Analytics y métricas
- [ ] Tests automatizados

## 📝 Licencia

Este proyecto es un prototipo educativo para demostración de arquitectura serverless.

## 👥 Autor

Desarrollado como proyecto de demostración Full Stack AWS Serverless.
