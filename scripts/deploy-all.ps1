# Script para desplegar todos los microservicios y frontend
# Uso: .\scripts\deploy-all.ps1

Write-Host "==================================" -ForegroundColor Cyan
Write-Host "KambioP2P - Despliegue Completo" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""

$ErrorActionPreference = "Stop"

# Desplegar microservicio de usuarios
Write-Host "[1/5] Despliegu microservicio de Usuarios..." -ForegroundColor Yellow
Set-Location backend\usuarios
npm install
serverless deploy --aws-profile default
if ($LASTEXITCODE -ne 0) { 
    Write-Host "Error desplegando Usuarios" -ForegroundColor Red
    exit 1 
}
Set-Location ..\..
Write-Host "✓ Usuarios desplegado" -ForegroundColor Green
Write-Host ""

# Desplegar microservicio de mercado
Write-Host "[2/5] Desplegando microservicio de Mercado..." -ForegroundColor Yellow
Set-Location backend\mercado
npm install
serverless deploy --aws-profile default
if ($LASTEXITCODE -ne 0) { 
    Write-Host "Error desplegando Mercado" -ForegroundColor Red
    exit 1 
}
Set-Location ..\..
Write-Host "✓ Mercado desplegado" -ForegroundColor Green
Write-Host ""

# Desplegar microservicio de transacciones
Write-Host "[3/5] Desplegando microservicio de Transacciones..." -ForegroundColor Yellow
Set-Location backend\transacciones
npm install
serverless deploy --aws-profile default
if ($LASTEXITCODE -ne 0) { 
    Write-Host "Error desplegando Transacciones" -ForegroundColor Red
    exit 1 
}
Set-Location ..\..
Write-Host "✓ Transacciones desplegado" -ForegroundColor Green
Write-Host ""

# Desplegar microservicio de disputas
Write-Host "[4/5] Desplegando microservicio de Disputas..." -ForegroundColor Yellow
Set-Location backend\disputas
npm install
serverless deploy --aws-profile default
if ($LASTEXITCODE -ne 0) { 
    Write-Host "Error desplegando Disputas" -ForegroundColor Red
    exit 1 
}
Set-Location ..\..
Write-Host "✓ Disputas desplegado" -ForegroundColor Green
Write-Host ""

# Desplegar frontend
Write-Host "[5/5] Desplegando Frontend..." -ForegroundColor Yellow
Write-Host ""
Write-Host "IMPORTANTE: Actualiza las URLs de las APIs en frontend/src/config.js" -ForegroundColor Cyan
Write-Host "Presiona Enter para continuar con el despliegue del frontend..." -ForegroundColor Cyan
Read-Host

Set-Location frontend
npm install
npm run build
npm install
serverless deploy --aws-profile default
if ($LASTEXITCODE -ne 0) { 
    Write-Host "Error desplegando Frontend" -ForegroundColor Red
    exit 1 
}
Set-Location ..
Write-Host "✓ Frontend desplegado" -ForegroundColor Green
Write-Host ""

Write-Host "==================================" -ForegroundColor Green
Write-Host "✓ Despliegue Completado" -ForegroundColor Green
Write-Host "==================================" -ForegroundColor Green
Write-Host ""
Write-Host "Revisa las URLs generadas arriba para acceder a tu aplicación" -ForegroundColor Cyan
