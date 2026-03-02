# Script para desplegar solo el backend
# Uso: .\scripts\deploy-backend.ps1

Write-Host "==================================" -ForegroundColor Cyan
Write-Host "KambioP2P - Despliegue Backend" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""

$ErrorActionPreference = "Stop"

# Desplegar microservicio de usuarios
Write-Host "[1/4] Desplegando microservicio de Usuarios..." -ForegroundColor Yellow
Set-Location backend\usuarios
npm install
serverless deploy --aws-profile default
Set-Location ..\..
Write-Host "✓ Usuarios desplegado" -ForegroundColor Green
Write-Host ""

# Desplegar microservicio de mercado
Write-Host "[2/4] Desplegando microservicio de Mercado..." -ForegroundColor Yellow
Set-Location backend\mercado
npm install
serverless deploy --aws-profile default
Set-Location ..\..
Write-Host "✓ Mercado desplegado" -ForegroundColor Green
Write-Host ""

# Desplegar microservicio de transacciones
Write-Host "[3/4] Desplegando microservicio de Transacciones..." -ForegroundColor Yellow
Set-Location backend\transacciones
npm install
serverless deploy --aws-profile default
Set-Location ..\..
Write-Host "✓ Transacciones desplegado" -ForegroundColor Green
Write-Host ""

# Desplegar microservicio de disputas
Write-Host "[4/4] Desplegando microservicio de Disputas..." -ForegroundColor Yellow
Set-Location backend\disputas
npm install
serverless deploy --aws-profile default
Set-Location ..
Write-Host "✓ Disputas desplegado" -ForegroundColor Green
Write-Host ""

Write-Host "==================================" -ForegroundColor Green
Write-Host "✓ Backend Desplegado" -ForegroundColor Green
Write-Host "==================================" -ForegroundColor Green
