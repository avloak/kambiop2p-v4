# Script para verificar Docker y redesplegar con bcrypt arreglado
# Uso: .\scripts\fix-and-deploy.ps1

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  KambioP2P - Fix bcrypt & Redesplegar" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Verificar si Docker está disponible
Write-Host "[1/4] Verificando Docker..." -ForegroundColor Yellow
$dockerInstalled = $false
try {
    $dockerVersion = docker --version 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✓ Docker encontrado: $dockerVersion" -ForegroundColor Green
        
        # Verificar si Docker está corriendo
        $dockerRunning = docker ps 2>$null
        if ($LASTEXITCODE -eq 0) {
            Write-Host "✓ Docker está corriendo" -ForegroundColor Green
            $dockerInstalled = $true
        } else {
            Write-Host "✗ Docker está instalado pero NO está corriendo" -ForegroundColor Red
            Write-Host "  Por favor abre Docker Desktop y espera que esté listo" -ForegroundColor Yellow
            Write-Host ""
            Write-Host "Presiona Enter cuando Docker esté listo, o Ctrl+C para cancelar..." -ForegroundColor Cyan
            Read-Host
            
            # Verificar nuevamente
            $dockerRunning = docker ps 2>$null
            if ($LASTEXITCODE -eq 0) {
                Write-Host "✓ Docker está corriendo ahora" -ForegroundColor Green
                $dockerInstalled = $true
            } else {
                Write-Host "✗ Docker sigue sin estar disponible" -ForegroundColor Red
                $dockerInstalled = $false
            }
        }
    }
} catch {
    Write-Host "✗ Docker no está instalado" -ForegroundColor Red
}

Write-Host ""

if (-not $dockerInstalled) {
    Write-Host "========================================" -ForegroundColor Yellow
    Write-Host "  Docker NO Disponible" -ForegroundColor Yellow
    Write-Host "========================================" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Para continuar, tienes estas opciones:" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "1. Instalar Docker Desktop (RECOMENDADO)" -ForegroundColor White
    Write-Host "   Descarga: https://www.docker.com/products/docker-desktop/" -ForegroundColor Gray
    Write-Host "   Luego ejecuta este script nuevamente" -ForegroundColor Gray
    Write-Host ""
    Write-Host "2. Usar alternativa sin Docker (passlib)" -ForegroundColor White
    Write-Host "   Ejecuta: .\scripts\use-passlib-instead.ps1" -ForegroundColor Gray
    Write-Host ""
    Write-Host "3. Usar Lambda Layer precompilado" -ForegroundColor White
    Write-Host "   Ver instrucciones en: BCRYPT_FIX.md (Opción 3)" -ForegroundColor Gray
    Write-Host ""
    exit 1
}

# Docker está disponible, continuar con el despliegue
Write-Host "[2/4] Limpiando caché de Serverless..." -ForegroundColor Yellow
@('usuarios', 'mercado', 'transacciones', 'disputas') | ForEach-Object {
    $path = "backend\$_\.serverless"
    if (Test-Path $path) {
        Remove-Item -Recurse -Force $path
        Write-Host "  ✓ Limpiado: backend\$_\.serverless" -ForegroundColor Green
    }
}
Write-Host ""

Write-Host "[3/4] Instalando dependencias..." -ForegroundColor Yellow
@('usuarios', 'mercado', 'transacciones', 'disputas') | ForEach-Object {
    Write-Host "  Instalando en backend\$_..." -ForegroundColor Gray
    Set-Location "backend\$_"
    npm install --silent 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "  ✓ backend\$_" -ForegroundColor Green
    }
    Set-Location ..\..
}
Write-Host ""

Write-Host "[4/4] Desplegando microservicios con Docker..." -ForegroundColor Yellow
Write-Host ""

$services = @('usuarios', 'mercado', 'transacciones', 'disputas')
$index = 1

foreach ($service in $services) {
    Write-Host "[$index/$($services.Count)] Desplegando $service..." -ForegroundColor Cyan
    Set-Location "backend\$service"
    
    serverless deploy --aws-profile default
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✓ $service desplegado con éxito" -ForegroundColor Green
    } else {
        Write-Host "✗ Error desplegando $service" -ForegroundColor Red
        Write-Host "Revisa los logs arriba para más detalles" -ForegroundColor Yellow
        Set-Location ..\..
        exit 1
    }
    
    Set-Location ..\..
    Write-Host ""
    $index++
}

Write-Host "========================================" -ForegroundColor Green
Write-Host "  ✓ Despliegue Completado" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Ahora bcrypt está compilado correctamente para Lambda" -ForegroundColor Cyan
Write-Host ""
Write-Host "Prueba el registro nuevamente desde el frontend" -ForegroundColor Cyan
Write-Host ""
Write-Host "Para ver logs en tiempo real:" -ForegroundColor Gray
Write-Host "  cd backend\usuarios" -ForegroundColor Gray
Write-Host "  serverless logs -f register --tail" -ForegroundColor Gray
