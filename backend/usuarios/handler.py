import json
import os
import uuid
import bcrypt
from datetime import datetime
import boto3
from decimal import Decimal, InvalidOperation
from botocore.exceptions import ClientError

dynamodb = boto3.resource('dynamodb')
users_table = dynamodb.Table(os.environ['USERS_TABLE'])
profiles_table = dynamodb.Table(os.environ['PROFILES_TABLE'])
reputation_table = dynamodb.Table(os.environ['REPUTATION_TABLE'])
wallets_table = dynamodb.Table(os.environ['WALLETS_TABLE'])


def cors_response(status_code, body):
    """Agregar encabezados CORS a todas las respuestas"""
    return {
        'statusCode': status_code,
        'headers': {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
            'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
            'Content-Type': 'application/json'
        },
        'body': json.dumps(body, default=str)
    }


def decimal_to_float(obj):
    """Convertir Decimals a float para JSON"""
    if isinstance(obj, dict):
        return {k: decimal_to_float(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [decimal_to_float(item) for item in obj]
    if isinstance(obj, Decimal):
        return float(obj)
    return obj


def ensure_wallet_exists(user_id):
    """Garantiza que exista un registro de wallet para el usuario"""
    response = wallets_table.get_item(Key={'user_id': user_id})
    if 'Item' in response:
        return response['Item']

    wallet = {
        'user_id': user_id,
        'currency': 'USD',
        'balance': Decimal('0'),
        'is_active': False,
        'created_at': datetime.utcnow().isoformat(),
        'updated_at': datetime.utcnow().isoformat()
    }
    wallets_table.put_item(Item=wallet)
    return wallet


def register(event, context):
    """POST /auth/register - Registro de nuevo usuario"""
    try:
        data = json.loads(event['body'])
        
        email = data.get('email')
        password = data.get('password')
        dni = data.get('dni')
        full_name = data.get('full_name')
        birth_date = data.get('birth_date')
        
        if not all([email, password, dni, full_name, birth_date]):
            return cors_response(400, {'message': 'Faltan campos requeridos'})
        
        # Verificar si el email ya existe
        response = users_table.query(
            IndexName='email-index',
            KeyConditionExpression='email = :email',
            ExpressionAttributeValues={':email': email}
        )
        
        if response['Items']:
            return cors_response(400, {'message': 'El email ya está registrado'})
        
        # Crear usuario
        user_id = str(uuid.uuid4())
        password_hash = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
        
        user_data = {
            'id': user_id,
            'email': email,
            'password_hash': password_hash,
            'status': 'ACTIVE',
            'created_at': datetime.utcnow().isoformat()
        }
        
        profile_data = {
            'user_id': user_id,
            'dni': dni,
            'full_name': full_name,
            'birth_date': birth_date
        }
        
        reputation_data = {
            'user_id': user_id,
            'score_avg': Decimal('5.0'),
            'total_trades': 0,
            'ratings': []
        }
        
        # Guardar en DynamoDB
        users_table.put_item(Item=user_data)
        profiles_table.put_item(Item=profile_data)
        reputation_table.put_item(Item=reputation_data)
        wallets_table.put_item(Item={
            'user_id': user_id,
            'currency': 'USD',
            'balance': Decimal('0'),
            'is_active': False,
            'created_at': datetime.utcnow().isoformat(),
            'updated_at': datetime.utcnow().isoformat()
        })
        
        # No retornar password_hash
        del user_data['password_hash']
        
        return cors_response(200, {
            'message': 'Usuario registrado con éxito',
            'user': {
                'id': user_id,
                'email': email,
                'status': 'ACTIVE'
            }
        })
        
    except Exception as e:
        print(f"Error en register: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def login(event, context):
    """POST /auth/login - Inicio de sesión"""
    try:
        data = json.loads(event['body'])
        
        email = data.get('email')
        password = data.get('password')
        
        if not email or not password:
            return cors_response(400, {'message': 'Email y contraseña requeridos'})
        
        # Buscar usuario por email
        response = users_table.query(
            IndexName='email-index',
            KeyConditionExpression='email = :email',
            ExpressionAttributeValues={':email': email}
        )
        
        if not response['Items']:
            return cors_response(401, {'message': 'Credenciales inválidas'})
        
        user = response['Items'][0]
        
        # Verificar contraseña
        if not bcrypt.checkpw(password.encode('utf-8'), user['password_hash'].encode('utf-8')):
            return cors_response(401, {'message': 'Credenciales inválidas'})
        
        # No retornar password_hash
        del user['password_hash']
        
        return cors_response(200, {
            'message': 'Login exitoso',
            'user': user
        })
        
    except Exception as e:
        print(f"Error en login: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def get_profile(event, context):
    """GET /user/profile/{id} - Obtener perfil y reputación de usuario"""
    try:
        user_id = event['pathParameters']['id']
        
        # Obtener usuario
        user_response = users_table.get_item(Key={'id': user_id})
        if 'Item' not in user_response:
            return cors_response(404, {'message': 'Usuario no encontrado'})
        
        user = user_response['Item']
        del user['password_hash']  # No exponer password
        
        # Obtener perfil
        profile_response = profiles_table.get_item(Key={'user_id': user_id})
        profile = profile_response.get('Item', {})
        
        # Obtener reputación
        reputation_response = reputation_table.get_item(Key={'user_id': user_id})
        reputation = reputation_response.get('Item', {
            'score_avg': Decimal('0'),
            'total_trades': 0
        })
        
        return cors_response(200, {
            'user': user,
            'profile': profile,
            'reputation': {
                'score_avg': float(reputation.get('score_avg', 0)),
                'total_trades': int(reputation.get('total_trades', 0))
            }
        })
        
    except Exception as e:
        print(f"Error en get_profile: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def update_reputation(event, context):
    """PATCH /user/reputation - Actualizar score tras una transacción"""
    try:
        data = json.loads(event['body'])
        
        user_id = data.get('user_id')
        rating = data.get('rating')  # 1-5
        comment = data.get('comment', '')
        
        if not user_id or not rating:
            return cors_response(400, {'message': 'user_id y rating son requeridos'})
        
        if rating < 1 or rating > 5:
            return cors_response(400, {'message': 'Rating debe estar entre 1 y 5'})
        
        # Obtener reputación actual
        reputation_response = reputation_table.get_item(Key={'user_id': user_id})
        
        if 'Item' not in reputation_response:
            # Crear reputación si no existe
            reputation = {
                'user_id': user_id,
                'score_avg': Decimal('0'),
                'total_trades': 0,
                'ratings': []
            }
        else:
            reputation = reputation_response['Item']
        
        # Agregar nueva calificación
        current_avg = float(reputation.get('score_avg', 0))
        current_total = int(reputation.get('total_trades', 0))
        
        new_total = current_total + 1
        new_avg = ((current_avg * current_total) + rating) / new_total
        
        # Actualizar
        reputation_table.update_item(
            Key={'user_id': user_id},
            UpdateExpression='SET score_avg = :avg, total_trades = :total',
            ExpressionAttributeValues={
                ':avg': Decimal(str(round(new_avg, 2))),
                ':total': new_total
            }
        )
        
        return cors_response(200, {
            'message': 'Reputación actualizada',
            'new_score': round(new_avg, 2),
            'total_trades': new_total
        })
        
    except Exception as e:
        print(f"Error en update_reputation: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def get_wallet(event, context):
    """GET /wallets/{id} - Obtener información de la wallet"""
    try:
        user_id = event['pathParameters']['id']
        wallet = decimal_to_float(ensure_wallet_exists(user_id))
        return cors_response(200, {'wallet': wallet})

    except Exception as e:
        print(f"Error en get_wallet: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def activate_wallet(event, context):
    """POST /wallets/activate - Activa la wallet de un usuario"""
    try:
        data = json.loads(event['body'])
        user_id = data.get('user_id')
        currency = data.get('currency', 'USD')

        if not user_id:
            return cors_response(400, {'message': 'user_id es requerido'})

        ensure_wallet_exists(user_id)
        wallets_table.update_item(
            Key={'user_id': user_id},
            UpdateExpression='SET is_active = :active, currency = :currency, updated_at = :updated',
            ExpressionAttributeValues={
                ':active': True,
                ':currency': currency,
                ':updated': datetime.utcnow().isoformat()
            }
        )

        wallet = wallets_table.get_item(Key={'user_id': user_id})['Item']
        return cors_response(200, {
            'message': 'Wallet activada con éxito',
            'wallet': decimal_to_float(wallet)
        })

    except Exception as e:
        print(f"Error en activate_wallet: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def deposit_wallet(event, context):
    """POST /wallets/deposit - Añade fondos a la wallet"""
    try:
        data = json.loads(event['body'])
        user_id = data.get('user_id')
        amount = data.get('amount')

        if not user_id or amount is None:
            return cors_response(400, {'message': 'user_id y amount son requeridos'})

        try:
            amount_decimal = Decimal(str(amount))
        except (InvalidOperation, ValueError):
            return cors_response(400, {'message': 'Monto inválido'})
        if amount_decimal <= 0:
            return cors_response(400, {'message': 'El monto debe ser mayor a cero'})

        ensure_wallet_exists(user_id)
        wallets_table.update_item(
            Key={'user_id': user_id},
            UpdateExpression='SET balance = if_not_exists(balance, :zero) + :amount, updated_at = :updated',
            ConditionExpression='is_active = :active',
            ExpressionAttributeValues={
                ':amount': amount_decimal,
                ':zero': Decimal('0'),
                ':updated': datetime.utcnow().isoformat(),
                ':active': True
            }
        )

        response = wallets_table.get_item(Key={'user_id': user_id})
        return cors_response(200, {
            'message': 'Depósito aplicado',
            'wallet': decimal_to_float(response['Item'])
        })

    except ClientError as e:
        if e.response['Error']['Code'] == 'ConditionalCheckFailedException':
            return cors_response(400, {'message': 'Activa tu wallet antes de depositar fondos'})
        print(f"Error en deposit_wallet (ClientError): {str(e)}")
        return cors_response(500, {'message': 'Error al procesar depósito'})
    except Exception as e:
        print(f"Error en deposit_wallet: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})
