import json
import os
import uuid
from datetime import datetime
from decimal import Decimal
import boto3
from botocore.exceptions import ClientError

dynamodb = boto3.resource('dynamodb')
trades_table = dynamodb.Table(os.environ['TRADES_TABLE'])
bank_accounts_table = dynamodb.Table(os.environ['BANK_ACCOUNTS_TABLE'])
offers_table = dynamodb.Table(os.environ['OFFERS_TABLE'])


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
    """Convertir objetos con Decimal a float"""
    if isinstance(obj, dict):
        return {k: decimal_to_float(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [decimal_to_float(item) for item in obj]
    elif isinstance(obj, Decimal):
        return float(obj)
    return obj


def get_trades(event, context):
    """GET /trades - Obtener transacciones de un usuario"""
    try:
        params = event.get('queryStringParameters') or {}
        user_id = params.get('user_id')
        
        if not user_id:
            return cors_response(400, {'message': 'user_id es requerido'})
        
        # Buscar como comprador
        buyer_response = trades_table.query(
            IndexName='buyer-index',
            KeyConditionExpression='buyer_id = :user_id',
            ExpressionAttributeValues={':user_id': user_id}
        )
        
        # Buscar como vendedor
        seller_response = trades_table.query(
            IndexName='seller-index',
            KeyConditionExpression='seller_id = :user_id',
            ExpressionAttributeValues={':user_id': user_id}
        )
        
        trades = buyer_response.get('Items', []) + seller_response.get('Items', [])
        trades = decimal_to_float(trades)
        
        # Ordenar por fecha
        trades.sort(key=lambda x: x.get('created_at', ''), reverse=True)
        
        return cors_response(200, {
            'trades': trades,
            'count': len(trades)
        })
        
    except Exception as e:
        print(f"Error en get_trades: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def initiate_trade(event, context):
    """POST /trades/initiate - Crea un contrato de intercambio entre dos usuarios"""
    try:
        data = json.loads(event['body'])
        
        offer_id = data.get('offer_id')
        buyer_id = data.get('buyer_id')
        
        if not all([offer_id, buyer_id]):
            return cors_response(400, {'message': 'Faltan campos requeridos'})

        # Obtener información real de la oferta en el mercado
        offer_response = offers_table.get_item(Key={'id': offer_id})
        if 'Item' not in offer_response:
            return cors_response(404, {'message': 'Oferta no encontrada'})

        offer = offer_response['Item']
        seller_id = offer.get('user_id')

        if not seller_id:
            return cors_response(400, {'message': 'La oferta no tiene vendedor asociado'})

        if seller_id == buyer_id:
            return cors_response(400, {'message': 'No puedes aceptar tu propia oferta'})

        if offer.get('status') != 'OPEN':
            return cors_response(400, {'message': 'La oferta ya no está disponible'})

        amount = offer.get('amount')
        rate = offer.get('rate')
        currency = offer.get('currency', 'USD')

        if amount is None or rate is None:
            return cors_response(400, {'message': 'La oferta no tiene monto o tipo de cambio válidos'})

        if not isinstance(amount, Decimal):
            amount = Decimal(str(amount))
        if not isinstance(rate, Decimal):
            rate = Decimal(str(rate))
        
        # Crear trade
        trade_id = str(uuid.uuid4())
        trade_data = {
            'id': trade_id,
            'offer_id': offer_id,
            'buyer_id': buyer_id,
            'seller_id': seller_id,
            'escrow_status': 'PENDING',
            'amount_fiat': amount,
            'rate': rate,
            'currency': currency,
            'created_at': datetime.utcnow().isoformat(),
            'updated_at': datetime.utcnow().isoformat()
        }
        
        trades_table.put_item(Item=trade_data)

        # Bloquear la oferta para que no pueda ser tomada por otros usuarios
        try:
            offers_table.update_item(
                Key={'id': offer_id},
                UpdateExpression='SET #status = :locked, current_trade_id = :trade_id, updated_at = :updated',
                ConditionExpression='#status = :open',
                ExpressionAttributeNames={'#status': 'status'},
                ExpressionAttributeValues={
                    ':locked': 'IN_ESCROW',
                    ':trade_id': trade_id,
                    ':updated': datetime.utcnow().isoformat(),
                    ':open': 'OPEN'
                }
            )
        except ClientError as e:
            if e.response['Error']['Code'] == 'ConditionalCheckFailedException':
                trades_table.delete_item(Key={'id': trade_id})
                return cors_response(409, {'message': 'La oferta ya fue tomada por otro usuario'})
            raise
        
        return cors_response(200, {
            'message': 'Transacción iniciada',
            'trade': decimal_to_float(trade_data)
        })
        
    except Exception as e:
        print(f"Error en initiate_trade: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def confirm_deposit(event, context):
    """POST /trades/{id}/confirm-deposit - El usuario notifica que envió el dinero"""
    try:
        trade_id = event['pathParameters']['id']
        data = json.loads(event['body'])
        user_id = data.get('user_id')
        
        # Obtener trade
        response = trades_table.get_item(Key={'id': trade_id})
        if 'Item' not in response:
            return cors_response(404, {'message': 'Transacción no encontrada'})
        
        trade = response['Item']
        
        # Verificar que es el comprador
        if trade['buyer_id'] != user_id:
            return cors_response(403, {'message': 'No autorizado'})
        
        # Actualizar estado
        trades_table.update_item(
            Key={'id': trade_id},
            UpdateExpression='SET escrow_status = :status, updated_at = :updated',
            ExpressionAttributeValues={
                ':status': 'FUNDS_IN_CUSTODY',
                ':updated': datetime.utcnow().isoformat()
            }
        )
        
        return cors_response(200, {
            'message': 'Depósito confirmado. Los fondos están en custodia.',
            'escrow_status': 'FUNDS_IN_CUSTODY'
        })
        
    except Exception as e:
        print(f"Error en confirm_deposit: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def release_funds(event, context):
    """POST /trades/{id}/release-funds - Libera los fondos del Escrow tras validación"""
    try:
        trade_id = event['pathParameters']['id']
        data = json.loads(event['body'])
        user_id = data.get('user_id')
        
        # Obtener trade
        response = trades_table.get_item(Key={'id': trade_id})
        if 'Item' not in response:
            return cors_response(404, {'message': 'Transacción no encontrada'})
        
        trade = response['Item']
        
        # Verificar que es el vendedor
        if trade['seller_id'] != user_id:
            return cors_response(403, {'message': 'No autorizado'})
        
        # Verificar estado
        if trade['escrow_status'] != 'FUNDS_IN_CUSTODY':
            return cors_response(400, {'message': 'Los fondos no están en custodia'})
        
        # Liberar fondos
        trades_table.update_item(
            Key={'id': trade_id},
            UpdateExpression='SET escrow_status = :status, completed_at = :completed, updated_at = :updated',
            ExpressionAttributeValues={
                ':status': 'COMPLETED',
                ':completed': datetime.utcnow().isoformat(),
                ':updated': datetime.utcnow().isoformat()
            }
        )
        
        return cors_response(200, {
            'message': 'Fondos liberados. Transacción completada.',
            'escrow_status': 'COMPLETED'
        })
        
    except Exception as e:
        print(f"Error en release_funds: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def get_bank_accounts(event, context):
    """GET /trades/bank-accounts - Gestiona las cuentas bancarias vinculadas"""
    try:
        params = event.get('queryStringParameters') or {}
        user_id = params.get('user_id')
        
        if not user_id:
            return cors_response(400, {'message': 'user_id es requerido'})
        
        response = bank_accounts_table.query(
            IndexName='user-index',
            KeyConditionExpression='user_id = :user_id',
            ExpressionAttributeValues={':user_id': user_id}
        )
        
        accounts = response.get('Items', [])
        
        return cors_response(200, {
            'accounts': accounts,
            'count': len(accounts)
        })
        
    except Exception as e:
        print(f"Error en get_bank_accounts: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def add_bank_account(event, context):
    """POST /trades/bank-accounts - Agregar cuenta bancaria"""
    try:
        data = json.loads(event['body'])
        
        user_id = data.get('user_id')
        bank_name = data.get('bank_name')
        account_number = data.get('account_number')
        currency_type = data.get('currency_type', 'PEN')
        
        if not all([user_id, bank_name, account_number]):
            return cors_response(400, {'message': 'Faltan campos requeridos'})
        
        # Crear cuenta bancaria
        account_id = str(uuid.uuid4())
        account_data = {
            'id': account_id,
            'user_id': user_id,
            'bank_name': bank_name,
            'account_number': account_number,
            'currency_type': currency_type,
            'created_at': datetime.utcnow().isoformat()
        }
        
        bank_accounts_table.put_item(Item=account_data)
        
        return cors_response(200, {
            'message': 'Cuenta bancaria agregada',
            'account': account_data
        })
        
    except Exception as e:
        print(f"Error en add_bank_account: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def delete_bank_account(event, context):
    """DELETE /trades/bank-accounts/{id} - Eliminar cuenta bancaria"""
    try:
        account_id = event['pathParameters']['id']
        
        # Eliminar cuenta
        bank_accounts_table.delete_item(Key={'id': account_id})
        
        return cors_response(200, {
            'message': 'Cuenta bancaria eliminada'
        })
        
    except Exception as e:
        print(f"Error en delete_bank_account: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})
