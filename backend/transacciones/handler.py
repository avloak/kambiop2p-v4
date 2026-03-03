import json
import os
import uuid
from datetime import datetime
from decimal import Decimal, InvalidOperation
import boto3
from botocore.exceptions import ClientError

dynamodb = boto3.resource('dynamodb')
trades_table = dynamodb.Table(os.environ['TRADES_TABLE'])
bank_accounts_table = dynamodb.Table(os.environ['BANK_ACCOUNTS_TABLE'])
offers_table = dynamodb.Table(os.environ['OFFERS_TABLE'])
wallets_table = dynamodb.Table(os.environ['WALLETS_TABLE'])
reputation_table = dynamodb.Table(os.environ['REPUTATION_TABLE'])
dynamodb_client = boto3.client('dynamodb')
WALLETS_TABLE_NAME = os.environ['WALLETS_TABLE']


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


def transfer_wallet_funds(seller_id, buyer_id, amount):
    """Debitar y acreditar wallets mediante una transacción atómica"""
    timestamp = datetime.utcnow().isoformat()
    amount_str = str(amount)

    dynamodb_client.transact_write_items(
        TransactItems=[
            {
                'Update': {
                    'TableName': WALLETS_TABLE_NAME,
                    'Key': {'user_id': {'S': seller_id}},
                    'UpdateExpression': 'SET balance = balance - :amount, updated_at = :updated',
                    'ConditionExpression': 'is_active = :active AND balance >= :amount',
                    'ExpressionAttributeValues': {
                        ':amount': {'N': amount_str},
                        ':active': {'BOOL': True},
                        ':updated': {'S': timestamp}
                    },
                    'ReturnValuesOnConditionCheckFailure': 'ALL_OLD'
                }
            },
            {
                'Update': {
                    'TableName': WALLETS_TABLE_NAME,
                    'Key': {'user_id': {'S': buyer_id}},
                    'UpdateExpression': 'SET balance = if_not_exists(balance, :zero) + :amount, updated_at = :updated',
                    'ConditionExpression': 'is_active = :active',
                    'ExpressionAttributeValues': {
                        ':amount': {'N': amount_str},
                        ':zero': {'N': '0'},
                        ':active': {'BOOL': True},
                        ':updated': {'S': timestamp}
                    },
                    'ReturnValuesOnConditionCheckFailure': 'ALL_OLD'
                }
            }
        ]
    )


def update_reputation_score(user_id, rating):
    """Actualiza el promedio de reputación de un usuario"""
    try:
        response = reputation_table.get_item(Key={'user_id': user_id})
        item = response.get('Item', {})
        current_avg = float(item.get('score_avg', 0))
        current_total = int(item.get('total_trades', 0))

        new_total = current_total + 1
        new_avg = ((current_avg * current_total) + rating) / new_total if new_total else rating

        reputation_table.update_item(
            Key={'user_id': user_id},
            UpdateExpression='SET score_avg = :avg, total_trades = :total',
            ExpressionAttributeValues={
                ':avg': Decimal(str(round(new_avg, 2))),
                ':total': new_total
            }
        )
    except Exception as e:
        print(f"Error actualizando reputación de {user_id}: {str(e)}")


def close_offer(offer_id):
    """Marcar oferta como cerrada una vez concluida"""
    try:
        offers_table.update_item(
            Key={'id': offer_id},
            UpdateExpression='SET #status = :closed, updated_at = :updated REMOVE current_trade_id',
            ExpressionAttributeNames={'#status': 'status'},
            ExpressionAttributeValues={
                ':closed': 'CLOSED',
                ':updated': datetime.utcnow().isoformat()
            }
        )
    except Exception as e:
        print(f"Error cerrando oferta {offer_id}: {str(e)}")


def seller_has_bank_account(user_id):
    response = bank_accounts_table.query(
        IndexName='user-index',
        KeyConditionExpression='user_id = :user_id',
        ExpressionAttributeValues={':user_id': user_id}
    )
    return len(response.get('Items', [])) > 0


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

        # Verificar wallets
        seller_wallet = wallets_table.get_item(Key={'user_id': seller_id}).get('Item')
        buyer_wallet = wallets_table.get_item(Key={'user_id': buyer_id}).get('Item')
        seller_wallet_enabled = bool(seller_wallet and seller_wallet.get('is_active'))
        buyer_wallet_enabled = bool(buyer_wallet and buyer_wallet.get('is_active'))
        settlement_mode = 'WALLET' if seller_wallet_enabled and buyer_wallet_enabled else 'ESCROW'

        if settlement_mode == 'ESCROW' and not seller_has_bank_account(seller_id):
            return cors_response(400, {
                'message': 'El vendedor debe registrar una cuenta bancaria para operar con fondos en custodia'
            })
        
        trade_id = str(uuid.uuid4())
        now_iso = datetime.utcnow().isoformat()
        trade_data = {
            'id': trade_id,
            'offer_id': offer_id,
            'buyer_id': buyer_id,
            'seller_id': seller_id,
            'escrow_status': 'PENDING',
            'settlement_mode': settlement_mode,
            'buyer_wallet_enabled': buyer_wallet_enabled,
            'seller_wallet_enabled': seller_wallet_enabled,
            'amount_fiat': amount,
            'rate': rate,
            'currency': currency,
            'created_at': now_iso,
            'updated_at': now_iso
        }
        
        target_status = 'IN_ESCROW' if settlement_mode == 'ESCROW' else 'CLOSED'
        try:
            offers_table.update_item(
                Key={'id': offer_id},
                UpdateExpression='SET #status = :status, current_trade_id = :trade_id, updated_at = :updated',
                ConditionExpression='#status = :open',
                ExpressionAttributeNames={'#status': 'status'},
                ExpressionAttributeValues={
                    ':status': target_status,
                    ':trade_id': trade_id,
                    ':updated': now_iso,
                    ':open': 'OPEN'
                }
            )
        except ClientError as e:
            if e.response['Error']['Code'] == 'ConditionalCheckFailedException':
                return cors_response(409, {'message': 'La oferta ya fue tomada por otro usuario'})
            raise

        if settlement_mode == 'WALLET':
            try:
                transfer_wallet_funds(seller_id, buyer_id, amount)
                trade_data['escrow_status'] = 'COMPLETED'
                trade_data['completed_at'] = datetime.utcnow().isoformat()
                trade_data['wallet_settlement_at'] = trade_data['completed_at']
            except ClientError as e:
                # Revertir estado de la oferta
                offers_table.update_item(
                    Key={'id': offer_id},
                    UpdateExpression='SET #status = :open, updated_at = :updated REMOVE current_trade_id',
                    ExpressionAttributeNames={'#status': 'status'},
                    ExpressionAttributeValues={
                        ':open': 'OPEN',
                        ':updated': datetime.utcnow().isoformat()
                    }
                )
                return cors_response(400, {
                    'message': 'No se pudo debitar la wallet del vendedor. Verifica fondos disponibles.'
                })
            except Exception as e:
                offers_table.update_item(
                    Key={'id': offer_id},
                    UpdateExpression='SET #status = :open, updated_at = :updated REMOVE current_trade_id',
                    ExpressionAttributeNames={'#status': 'status'},
                    ExpressionAttributeValues={
                        ':open': 'OPEN',
                        ':updated': datetime.utcnow().isoformat()
                    }
                )
                print(f"Error inesperado en transferencia de wallet: {str(e)}")
                return cors_response(500, {'message': 'Error al liquidar mediante wallets'})
        
        trades_table.put_item(Item=trade_data)

        if settlement_mode == 'WALLET':
            close_offer(offer_id)
        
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
        
        if trade.get('settlement_mode') != 'ESCROW':
            return cors_response(400, {'message': 'Esta transacción se liquidó mediante wallets'})

        # Verificar que es el comprador
        if trade['buyer_id'] != user_id:
            return cors_response(403, {'message': 'No autorizado'})
        
        if trade.get('escrow_status') != 'PENDING':
            return cors_response(400, {'message': 'La transacción ya fue confirmada'})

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
        
        if trade.get('settlement_mode') != 'ESCROW':
            return cors_response(400, {'message': 'Esta transacción se liquidó mediante wallets'})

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

        close_offer(trade['offer_id'])
        
        return cors_response(200, {
            'message': 'Fondos liberados. Transacción completada.',
            'escrow_status': 'COMPLETED'
        })
        
    except Exception as e:
        print(f"Error en release_funds: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def rate_trade(event, context):
    """POST /trades/{id}/rate - Calificar a la contraparte"""
    try:
        trade_id = event['pathParameters']['id']
        data = json.loads(event['body'])
        rater_id = data.get('rater_id')
        rating = data.get('rating')
        comment = data.get('comment', '')

        if not rater_id or rating is None:
            return cors_response(400, {'message': 'rater_id y rating son requeridos'})

        try:
            rating_value = int(rating)
        except (TypeError, ValueError):
            return cors_response(400, {'message': 'El rating debe ser un número entero'})

        if not (1 <= rating_value <= 5):
            return cors_response(400, {'message': 'El rating debe estar entre 1 y 5'})

        response = trades_table.get_item(Key={'id': trade_id})
        if 'Item' not in response:
            return cors_response(404, {'message': 'Transacción no encontrada'})

        trade = response['Item']

        if trade.get('escrow_status') != 'COMPLETED':
            return cors_response(400, {'message': 'Solo puedes calificar transacciones completadas'})

        is_buyer = trade['buyer_id'] == rater_id
        is_seller = trade['seller_id'] == rater_id

        if not (is_buyer or is_seller):
            return cors_response(403, {'message': 'No autorizado'})

        rating_attr = '#buyer_rating' if is_buyer else '#seller_rating'
        comment_attr = '#buyer_comment' if is_buyer else '#seller_comment'
        timestamp_attr = '#buyer_rated_at' if is_buyer else '#seller_rated_at'
        already_rated = trade.get('buyer_rating_value') if is_buyer else trade.get('seller_rating_value')

        if already_rated is not None:
            return cors_response(400, {'message': 'Ya registraste una calificación para esta transacción'})

        names = {
            rating_attr: 'buyer_rating_value' if is_buyer else 'seller_rating_value',
            comment_attr: 'buyer_rating_comment' if is_buyer else 'seller_rating_comment',
            timestamp_attr: 'buyer_rated_at' if is_buyer else 'seller_rated_at'
        }

        trades_table.update_item(
            Key={'id': trade_id},
            UpdateExpression='SET {rating} = :rating, {comment} = :comment, {timestamp} = :rated_at, updated_at = :updated'.format(
                rating=rating_attr,
                comment=comment_attr,
                timestamp=timestamp_attr
            ),
            ConditionExpression='attribute_not_exists({})'.format(rating_attr),
            ExpressionAttributeNames=names,
            ExpressionAttributeValues={
                ':rating': rating_value,
                ':comment': comment,
                ':rated_at': datetime.utcnow().isoformat(),
                ':updated': datetime.utcnow().isoformat()
            }
        )

        counterpart_id = trade['seller_id'] if is_buyer else trade['buyer_id']
        update_reputation_score(counterpart_id, rating_value)

        return cors_response(200, {'message': 'Calificación registrada con éxito'})

    except ClientError as e:
        if e.response['Error']['Code'] == 'ConditionalCheckFailedException':
            return cors_response(400, {'message': 'Ya existe una calificación registrada'})
        print(f"Error en rate_trade (ClientError): {str(e)}")
        return cors_response(500, {'message': 'Error al registrar la calificación'})
    except Exception as e:
        print(f"Error en rate_trade: {str(e)}")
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
        
        accounts = decimal_to_float(response.get('Items', []))
        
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
        available_funds = data.get('available_funds', 0)
        
        if not all([user_id, bank_name, account_number]):
            return cors_response(400, {'message': 'Faltan campos requeridos'})

        try:
            available_decimal = Decimal(str(available_funds))
        except (InvalidOperation, ValueError):
            return cors_response(400, {'message': 'Formato de fondos inválido'})
        if available_decimal < 0:
            return cors_response(400, {'message': 'Los fondos disponibles no pueden ser negativos'})
        
        # Crear cuenta bancaria
        account_id = str(uuid.uuid4())
        account_data = {
            'id': account_id,
            'user_id': user_id,
            'bank_name': bank_name,
            'account_number': account_number,
            'currency_type': currency_type,
            'available_funds': available_decimal,
            'created_at': datetime.utcnow().isoformat()
        }
        
        bank_accounts_table.put_item(Item=account_data)
        
        return cors_response(200, {
            'message': 'Cuenta bancaria agregada',
            'account': decimal_to_float(account_data)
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
