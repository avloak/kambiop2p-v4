# Script para eliminar todos los recursos
# Uso: .\scripts\cleanup.ps1

Write-Host "==================================" -ForegroundColor Red
Write-Host "KambioP2P - Limpiar Recursos" -ForegroundColor Red
Write-Host "==================================" -ForegroundColor Red
Write-Host ""
Write-Host "ADVERTENCIA: Esto eliminará todos los recursos de AWS" -ForegroundColor Yellow
Write-Host "¿Estás seguro? (S/N): " -ForegroundColor Yellow -NoNewline
$confirmation = Read-Host

if ($confirmation -ne 'S' -and $confirmation -ne 's') {
    Write-Host "Operación cancelada" -ForegroundColor Cyan
    exit 0
}

$ErrorActionPreference = "Continue"

Write-Host ""
Write-Host "Eliminando Frontend..." -ForegroundColor Yellow
Set-Location frontend
serverless remove --aws-profile default
Set-Location ..
Write-Host "✓ Frontend eliminado" -ForegroundColor Green

Write-Host ""
Write-Host "Eliminando Usuarios..." -ForegroundColor Yellow
Set-Location backend\usuarios
serverless remove --aws-profile default
Set-Location ..\..
Write-Host "✓ Usuarios eliminado" -ForegroundColor Green

Write-Host ""
Write-Host "Eliminando Mercado..." -ForegroundColor Yellow
Set-Location backend\mercado
serverless remove --aws-profile default
Set-Location ..\..
Write-Host "✓ Mercado eliminado" -ForegroundColor Green

Write-Host ""
Write-Host "Eliminando Transacciones..." -ForegroundColor Yellow
Set-Location backend\transacciones
serverless remove --aws-profile default
Set-Location ..\..
Write-Host "✓ Transacciones eliminado" -ForegroundColor Green

Write-Host ""
Write-Host "Eliminando Disputas..." -ForegroundColor Yellow
Set-Location backend\disputas
serverless remove --aws-profile default
Set-Location ..
Write-Host "✓ Disputas eliminado" -ForegroundColor Green

Write-Host ""
Write-Host "==================================" -ForegroundColor Green
Write-Host "✓ Todos los recursos eliminados" -ForegroundColor Green
Write-Host "==================================" -ForegroundColor Green
