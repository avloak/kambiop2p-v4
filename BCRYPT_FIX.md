# Solución al Error "No module named 'bcrypt'"

## 🔍 Problema

Lambda no puede importar bcrypt porque es una librería con código C que debe compilarse para Linux (Amazon Linux 2).

```
[ERROR] Runtime.ImportModuleError: Unable to import module 'handler': No module named 'bcrypt'
```

## ✅ Solución Implementada

He actualizado la configuración de `serverless.yml` para usar **Lambda Layers** con Docker:

```yaml
custom:
  pythonRequirements:
    dockerizePip: true      # Usa Docker para compilar
    layer: true             # Crea un Lambda Layer
    zip: true               # Empaqueta correctamente
    slim: true              # Optimiza el tamaño
    strip: false            # No elimina símbolos de debug
    pythonBin: python3      # Usa Python 3
```

## 🐳 Opción 1: Usar Docker (RECOMENDADO)

### Requisitos
- Docker Desktop instalado en Windows
- Docker Desktop debe estar **corriendo**

### Pasos

1. **Instalar Docker Desktop**:
   - Descarga: https://www.docker.com/products/docker-desktop/
   - Instala y reinicia Windows
   - Abre Docker Desktop y espera que esté listo

2. **Verificar Docker**:
   ```powershell
   docker --version
   # Debe mostrar: Docker version 24.x.x
   ```

3. **Redesplegar el microservicio**:
   ```powershell
   cd backend/usuarios
   serverless deploy --aws-profile default
   ```

Docker compilará bcrypt automáticamente para Linux y lo empaquetará en un Lambda Layer.

## 🔧 Opción 2: Sin Docker (Alternativa Simple)

Si no puedes instalar Docker, cambia bcrypt por una alternativa pura Python:

### Modificar `requirements.txt`:
```txt
# Reemplazar:
# bcrypt>=4.0.0

# Por:
passlib>=1.7.4
argon2-cffi>=21.3.0
```

### Modificar `handler.py`:
```python
# Reemplazar:
# import bcrypt
# password_hash = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
# bcrypt.checkpw(password.encode('utf-8'), user['password_hash'].encode('utf-8'))

# Por:
from passlib.hash import argon2

# Para hashear:
password_hash = argon2.hash(password)

# Para verificar:
argon2.verify(password, user['password_hash'])
```

## 🚀 Opción 3: Usar Lambda Layer Precompilado

Usa un Lambda Layer público con bcrypt ya compilado:

### Agregar a `serverless.yml`:
```yaml
functions:
  register:
    handler: handler.register
    layers:
      - arn:aws:lambda:us-east-1:770693421928:layer:Klayers-p39-bcrypt:8
    events:
      - http:
          path: auth/register
          method: post
          cors: true
```

**Nota**: El ARN del layer puede variar según la región. Verifica en: https://api.klayers.cloud/api/v2/p3.9/layers/latest/us-east-1/bcrypt

## 📋 Verificación Post-Despliegue

Después de redesplegar, verifica que funcionó:

```powershell
# Ver logs en tiempo real
serverless logs -f register --tail

# Probar el endpoint
curl -X POST https://TU_API_URL/dev/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "dni": "12345678",
    "full_name": "Usuario Test",
    "birth_date": "1990-01-01"
  }'
```

Si ves este log, significa que funcionó:
```
INIT_START Runtime Version: python:3.9.v130
START RequestId: ...
END RequestId: ...
REPORT RequestId: ... Duration: 500ms ...
```

## ⚡ Despliegue Rápido con Docker

```powershell
# Terminal 1: Asegúrate de que Docker Desktop esté corriendo

# Terminal 2: Despliega
cd backend/usuarios
npm install
serverless deploy --aws-profile default

cd ../mercado
npm install
serverless deploy --aws-profile default

cd ../transacciones
npm install
serverless deploy --aws-profile default

cd ../disputas
npm install
serverless deploy --aws-profile default
```

## 🎯 Recomendación

**Para producción**: Usa Docker (Opción 1). Es la solución más segura y compatible.

**Para desarrollo rápido sin Docker**: Usa passlib/argon2 (Opción 2) temporalmente.

**Para no complicarte**: Usa Lambda Layer público (Opción 3).

## 🔍 Troubleshooting

### Error: "docker: command not found"
- Docker no está instalado o no está en PATH
- Solución: Instala Docker Desktop y reinicia la terminal

### Error: "Cannot connect to the Docker daemon"
- Docker Desktop no está corriendo
- Solución: Abre Docker Desktop y espera que esté listo

### Error persiste después de redesplegar
- Limpia caché de Serverless:
  ```powershell
  rm -r .serverless
  serverless deploy --aws-profile default --force
  ```

### Error: "Layers not supported in region"
- Algunas regiones no soportan Layers
- Solución: Cambia `layer: true` a `layer: false` en serverless.yml

## 📞 Siguiente Paso

Elige una opción y ejecútala. **Opción 1 (Docker)** es la recomendada.

Si todo funciona, el error CORS desaparecerá porque Lambda podrá ejecutar el código y retornar los headers CORS correctamente.
