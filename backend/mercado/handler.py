import json
import os
import uuid
from datetime import datetime
from decimal import Decimal
import boto3

dynamodb = boto3.resource('dynamodb')
offers_table = dynamodb.Table(os.environ['OFFERS_TABLE'])
rates_table = dynamodb.Table(os.environ['EXTERNAL_RATES_TABLE'])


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
    if isinstance(obj, Decimal):
        return float(obj)
    raise TypeError


def get_offers(event, context):
    """GET /offers - Lista ofertas activas con filtros"""
    try:
        params = event.get('queryStringParameters') or {}
        offer_type = params.get('type')  # BUY or SELL
        user_id = params.get('user_id')
        
        # Buscar ofertas activas
        if offer_type:
            response = offers_table.query(
                IndexName='status-created-index',
                KeyConditionExpression='#status = :status',
                FilterExpression='#type = :type',
                ExpressionAttributeNames={
                    '#status': 'status',
                    '#type': 'type'
                },
                ExpressionAttributeValues={
                    ':status': 'OPEN',
                    ':type': offer_type
                },
                ScanIndexForward=False  # Más recientes primero
            )
        elif user_id:
            # Ofertas de un usuario específico
            response = offers_table.scan(
                FilterExpression='user_id = :user_id',
                ExpressionAttributeValues={':user_id': user_id}
            )
        else:
            # Todas las ofertas activas
            response = offers_table.query(
                IndexName='status-created-index',
                KeyConditionExpression='#status = :status',
                ExpressionAttributeNames={'#status': 'status'},
                ExpressionAttributeValues={':status': 'OPEN'},
                ScanIndexForward=False
            )
        
        offers = response.get('Items', [])
        
        # Convertir Decimal a float
        offers_clean = []
        for offer in offers:
            offer_clean = {}
            for key, value in offer.items():
                if isinstance(value, Decimal):
                    offer_clean[key] = float(value)
                else:
                    offer_clean[key] = value
            offers_clean.append(offer_clean)
        
        return cors_response(200, {
            'offers': offers_clean,
            'count': len(offers_clean)
        })
        
    except Exception as e:
        print(f"Error en get_offers: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def create_offer(event, context):
    """POST /offers/create - Publica una nueva intención de cambio"""
    try:
        data = json.loads(event['body'])
        
        user_id = data.get('user_id')
        offer_type = data.get('type')  # BUY or SELL
        currency = data.get('currency', 'USD')
        amount = data.get('amount')
        rate = data.get('rate')
        
        if not all([user_id, offer_type, amount, rate]):
            return cors_response(400, {'message': 'Faltan campos requeridos'})
        
        if offer_type not in ['BUY', 'SELL']:
            return cors_response(400, {'message': 'Tipo de oferta inválido'})
        
        # Crear oferta
        offer_id = str(uuid.uuid4())
        offer_data = {
            'id': offer_id,
            'user_id': user_id,
            'type': offer_type,
            'currency': currency,
            'amount': Decimal(str(amount)),
            'rate': Decimal(str(rate)),
            'status': 'OPEN',
            'created_at': datetime.utcnow().isoformat()
        }
        
        offers_table.put_item(Item=offer_data)
        
        # Convertir para respuesta
        offer_response = {k: (float(v) if isinstance(v, Decimal) else v) 
                         for k, v in offer_data.items()}
        
        return cors_response(200, {
            'message': 'Oferta creada con éxito',
            'offer': offer_response
        })
        
    except Exception as e:
        print(f"Error en create_offer: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def delete_offer(event, context):
    """DELETE /offers/{id} - Elimina o pausa una oferta"""
    try:
        offer_id = event['pathParameters']['id']
        
        # Verificar que existe
        response = offers_table.get_item(Key={'id': offer_id})
        if 'Item' not in response:
            return cors_response(404, {'message': 'Oferta no encontrada'})
        
        # Eliminar oferta
        offers_table.delete_item(Key={'id': offer_id})
        
        return cors_response(200, {
            'message': 'Oferta eliminada con éxito'
        })
        
    except Exception as e:
        print(f"Error en delete_offer: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def get_market_rates(event, context):
    """GET /market/rates - Consulta tipos de cambio externos para Calculadora de Ahorro"""
    try:
        # Simular tasa bancaria (en producción, consultar API real)
        # Por ahora retornamos valores de ejemplo
        
        bank_rate = {
            'bank_name': 'Promedio Bancario',
            'buy_rate': 3.720,  # Banco compra USD
            'sell_rate': 3.750,  # Banco vende USD
            'timestamp': datetime.utcnow().isoformat()
        }
        
        # Obtener mejor tasa P2P del mercado
        response = offers_table.query(
            IndexName='status-created-index',
            KeyConditionExpression='#status = :status',
            ExpressionAttributeNames={'#status': 'status'},
            ExpressionAttributeValues={':status': 'OPEN'},
            Limit=10
        )
        
        offers = response.get('Items', [])
        
        # Calcular mejor tasa disponible
        best_p2p_rate = 3.735  # Default
        if offers:
            rates = [float(offer['rate']) for offer in offers]
            best_p2p_rate = sum(rates) / len(rates)
        
        return cors_response(200, {
            'bank_rate': bank_rate,
            'best_p2p_rate': round(best_p2p_rate, 3)
        })
        
    except Exception as e:
        print(f"Error en get_market_rates: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})
