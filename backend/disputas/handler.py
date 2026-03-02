import json
import os
import uuid
from datetime import datetime
import boto3

dynamodb = boto3.resource('dynamodb')
disputes_table = dynamodb.Table(os.environ['DISPUTES_TABLE'])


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


def open_dispute(event, context):
    """POST /disputes/open - Abre un ticket vinculado a un trade_id"""
    try:
        data = json.loads(event['body'])
        
        trade_id = data.get('trade_id')
        reporter_id = data.get('reporter_id')
        reason = data.get('reason')
        evidence_url = data.get('evidence_url', '')
        
        if not all([trade_id, reporter_id, reason]):
            return cors_response(400, {'message': 'Faltan campos requeridos'})
        
        # Verificar si ya existe una disputa para este trade
        existing = disputes_table.query(
            IndexName='trade-index',
            KeyConditionExpression='trade_id = :trade_id',
            ExpressionAttributeValues={':trade_id': trade_id}
        )
        
        if existing.get('Items'):
            return cors_response(400, {'message': 'Ya existe una disputa para esta transacción'})
        
        # Crear disputa
        dispute_id = str(uuid.uuid4())
        dispute_data = {
            'id': dispute_id,
            'trade_id': trade_id,
            'reporter_id': reporter_id,
            'reason': reason,
            'evidence_url': evidence_url,
            'status': 'PENDING',
            'created_at': datetime.utcnow().isoformat(),
            'updated_at': datetime.utcnow().isoformat()
        }
        
        disputes_table.put_item(Item=dispute_data)
        
        # En producción, notificar a agente de soporte vía SNS o SES
        
        return cors_response(200, {
            'message': 'Disputa creada. Un agente revisará el caso.',
            'dispute': dispute_data
        })
        
    except Exception as e:
        print(f"Error en open_dispute: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def get_dispute(event, context):
    """GET /disputes/{id} - Seguimiento del estado de la disputa"""
    try:
        dispute_id = event['pathParameters']['id']
        
        response = disputes_table.get_item(Key={'id': dispute_id})
        
        if 'Item' not in response:
            return cors_response(404, {'message': 'Disputa no encontrada'})
        
        dispute = response['Item']
        
        return cors_response(200, {
            'dispute': dispute
        })
        
    except Exception as e:
        print(f"Error en get_dispute: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})


def resolve_dispute(event, context):
    """POST /disputes/{id}/resolve - El mediador dicta una resolución"""
    try:
        dispute_id = event['pathParameters']['id']
        data = json.loads(event['body'])
        
        resolution = data.get('resolution')  # 'REFUND' o 'RELEASE'
        moderator_notes = data.get('moderator_notes', '')
        moderator_id = data.get('moderator_id')
        
        if not all([resolution, moderator_id]):
            return cors_response(400, {'message': 'Faltan campos requeridos'})
        
        if resolution not in ['REFUND', 'RELEASE']:
            return cors_response(400, {'message': 'Resolución inválida'})
        
        # Obtener disputa
        response = disputes_table.get_item(Key={'id': dispute_id})
        
        if 'Item' not in response:
            return cors_response(404, {'message': 'Disputa no encontrada'})
        
        dispute = response['Item']
        
        if dispute['status'] != 'PENDING':
            return cors_response(400, {'message': 'Esta disputa ya fue resuelta'})
        
        # Actualizar disputa
        disputes_table.update_item(
            Key={'id': dispute_id},
            UpdateExpression='SET #status = :status, resolution = :resolution, moderator_id = :mod_id, moderator_notes = :notes, resolved_at = :resolved, updated_at = :updated',
            ExpressionAttributeNames={'#status': 'status'},
            ExpressionAttributeValues={
                ':status': 'RESOLVED',
                ':resolution': resolution,
                ':mod_id': moderator_id,
                ':notes': moderator_notes,
                ':resolved': datetime.utcnow().isoformat(),
                ':updated': datetime.utcnow().isoformat()
            }
        )
        
        # En producción, actualizar el estado del trade correspondiente
        # llamando al microservicio de transacciones
        
        return cors_response(200, {
            'message': f'Disputa resuelta: {resolution}',
            'resolution': resolution
        })
        
    except Exception as e:
        print(f"Error en resolve_dispute: {str(e)}")
        return cors_response(500, {'message': 'Error interno del servidor'})
