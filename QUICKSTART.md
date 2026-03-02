# 🚀 KambioP2P - Inicio Rápido

## ¿Qué es KambioP2P?

Plataforma P2P para intercambio de dólares y soles en Perú con:
- ✅ Sistema Escrow seguro
- ✅ Mejores tasas que bancos
- ✅ 4 microservicios serverless
- ✅ Frontend React responsivo

## 📦 Instalación Rápida

### Opción 1: Script Automatizado (Recomendado)

```powershell
# Desplegar todo
.\scripts\deploy-all.ps1
```

### Opción 2: Manual

```bash
# 1. Desplegar backend
cd backend/usuarios && npm install && serverless deploy
cd ../mercado && npm install && serverless deploy
cd ../transacciones && npm install && serverless deploy
cd ../disputas && npm install && serverless deploy

# 2. Actualizar URLs en frontend/src/config.js

# 3. Desplegar frontend
cd ../../frontend
npm install && npm run build && serverless deploy
```

## 📖 Documentación

- [DEPLOYMENT.md](DEPLOYMENT.md) - Guía detallada de despliegue
- [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) - Arquitectura completa

## 🎯 Funcionalidades

1. **Landing Page**: Calculadora de ahorro vs bancos
2. **Registro**: En 2 pasos con validación
3. **Mercado**: Ofertas en tiempo real
4. **Transacciones**: Sistema Escrow automático
5. **Disputas**: Resolución de conflictos
6. **Cuentas**: Gestión multi-banco

## 🏗️ Tecnologías

**Frontend**: React, React Router, Axios, AWS S3
**Backend**: Python, AWS Lambda, API Gateway, DynamoDB
**DevOps**: Serverless Framework

## 📱 Páginas Implementadas

- `/` - Landing Page con calculadora
- `/register` - Registro (2 pasos)
- `/login` - Login
- `/market` - Mercado de ofertas
- `/my-offers` - Mis ofertas publicadas
- `/trades` - Mis transacciones
- `/profile/:id` - Perfil de usuario
- `/bank-accounts` - Cuentas bancarias

## 🔑 Variables de Entorno

Después del despliegue, actualiza [frontend/src/config.js](frontend/src/config.js) con las URLs de API Gateway generadas.

## 🧹 Limpiar Recursos

```powershell
.\scripts\cleanup.ps1
```

## 📞 Soporte

Ver documentación completa en [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md)

---

**Desarrollado con ❤️ usando AWS Serverless**
