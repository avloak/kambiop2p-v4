# Script alternativo para usar passlib en lugar de bcrypt (sin Docker)
# Uso: .\scripts\use-passlib-instead.ps1

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Cambiar a passlib (sin Docker)" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "ADVERTENCIA: Esta es una solución temporal" -ForegroundColor Yellow
Write-Host "Para producción se recomienda usar bcrypt con Docker" -ForegroundColor Yellow
Write-Host ""
Write-Host "¿Continuar? (S/N):" -ForegroundColor Cyan -NoNewline
$confirm = Read-Host
if ($confirm -ne 'S' -and $confirm -ne 's') {
    Write-Host "Operación cancelada" -ForegroundColor Yellow
    exit 0
}

Write-Host ""
Write-Host "Nota: Necesitarás hacer los siguientes cambios manualmente:" -ForegroundColor Yellow
Write-Host ""
Write-Host "1. Edita: backend\usuarios\requirements.txt" -ForegroundColor White
Write-Host "   Reemplaza:" -ForegroundColor Gray
Write-Host "     bcrypt>=4.0.0" -ForegroundColor Red
Write-Host "   Por:" -ForegroundColor Gray
Write-Host "     passlib>=1.7.4" -ForegroundColor Green
Write-Host "     argon2-cffi>=21.3.0" -ForegroundColor Green
Write-Host ""
Write-Host "2. Edita: backend\usuarios\handler.py" -ForegroundColor White
Write-Host "   Línea 4 - Reemplaza:" -ForegroundColor Gray
Write-Host "     import bcrypt" -ForegroundColor Red
Write-Host "   Por:" -ForegroundColor Gray
Write-Host "     from passlib.hash import argon2" -ForegroundColor Green
Write-Host ""
Write-Host "   Línea ~56 - Reemplaza:" -ForegroundColor Gray
Write-Host "     password_hash = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')" -ForegroundColor Red
Write-Host "   Por:" -ForegroundColor Gray
Write-Host "     password_hash = argon2.hash(password)" -ForegroundColor Green
Write-Host ""
Write-Host "   Línea ~120 - Reemplaza:" -ForegroundColor Gray
Write-Host "     if not bcrypt.checkpw(password.encode('utf-8'), user['password_hash'].encode('utf-8')):" -ForegroundColor Red
Write-Host "   Por:" -ForegroundColor Gray
Write-Host "     if not argon2.verify(password, user['password_hash']):" -ForegroundColor Green
Write-Host ""
Write-Host "3. Despliega nuevamente:" -ForegroundColor White
Write-Host "   cd backend\usuarios" -ForegroundColor Gray
Write-Host "   serverless deploy --aws-profile default" -ForegroundColor Gray
Write-Host ""
Write-Host "Presiona Enter cuando hayas hecho los cambios..." -ForegroundColor Cyan
Read-Host

Write-Host ""
Write-Host "✓ Instrucciones mostradas" -ForegroundColor Green
Write-Host ""
Write-Host "Ver también: BCRYPT_FIX.md para más detalles" -ForegroundColor Cyan
