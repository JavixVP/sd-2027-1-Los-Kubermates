import asyncio
import logging
import os
from uuid import UUID

import httpx

from . import db, flujo, orquestacion

logger = logging.getLogger('reservas.tareas')
BARRIDO_SEGUNDOS = int(os.environ.get('BARRIDO_SEGUNDOS', '3'))
PAGO_VERIFICACION_SEGUNDOS = int(os.environ.get('PAGO_VERIFICACION_SEGUNDOS', '12'))


async def expirar_pendientes(evento_id: UUID | None = None, reserva_id: UUID | None = None) -> int:
    condiciones = ["estado = 'PENDIENTE'", 'expira_en <= now()']
    parametros = []
    if evento_id:
        parametros.append(evento_id)
        condiciones.append(f'evento_id = ${len(parametros)}')
    if reserva_id:
        parametros.append(reserva_id)
        condiciones.append(f'id = ${len(parametros)}')
    filtro = ' AND '.join(condiciones)
    cantidad = 0
    async with db.pool().acquire() as con:
        async with con.transaction():
            vencidas = await con.fetch(
                f'SELECT id, evento_id FROM reservas WHERE {filtro} '
                'ORDER BY expira_en LIMIT 100 FOR UPDATE SKIP LOCKED', *parametros,
            )
            for fila in vencidas:
                await con.execute("UPDATE reservas SET estado = 'EXPIRADA' WHERE id = $1", fila['id'])
                await con.execute(
                    'UPDATE disponibilidad SET disponibles = disponibles + 1 WHERE evento_id = $1',
                    fila['evento_id'],
                )
                cantidad += 1
    return cantidad


async def _reconciliar_pago(cliente: httpx.AsyncClient, fila) -> None:
    reserva_id = fila['id']
    resultado = await orquestacion.consultar_pago(cliente, reserva_id)
    if resultado is None:
        monto = fila['pago_monto']
        if monto is None:
            monto = await orquestacion.precio_evento(cliente, fila['evento_id'])
        if monto is None:
            return
        resultado = await orquestacion.procesar_pago(
            cliente, reserva_id, fila['evento_id'], fila['usuario_id'],
            monto, fila['pago_resultado_forzado'],
        )
    if resultado is not None and resultado.ok:
        await flujo.finalizar_pago(reserva_id, resultado)
        await flujo.asegurar_resultado(cliente, reserva_id)


async def _ciclo(cliente: httpx.AsyncClient) -> None:
    while True:
        try:
            await expirar_pendientes()
            async with db.pool().acquire() as con:
                en_proceso = await con.fetch(
                    "SELECT id, evento_id, usuario_id, pago_monto, pago_resultado_forzado "
                    "FROM reservas WHERE estado = 'PAGO_EN_PROCESO' "
                    "AND pago_iniciado_en <= now() - ($1::int * interval '1 second') "
                    'ORDER BY pago_iniciado_en LIMIT 20', PAGO_VERIFICACION_SEGUNDOS,
                )
                pendientes = await con.fetch(
                    "SELECT id FROM reservas WHERE (estado = 'CONFIRMADA' AND "
                    "(boleto_estado = 'PENDIENTE' OR notificado = false)) "
                    "OR (estado = 'FALLIDA' AND notificado = false) LIMIT 20"
                )
            for fila in en_proceso:
                await _reconciliar_pago(cliente, fila)
            for fila in pendientes:
                await flujo.asegurar_resultado(cliente, fila['id'])
        except Exception:
            logger.exception('Error en el barrido de Reservas')
        await asyncio.sleep(BARRIDO_SEGUNDOS)


def iniciar_barrido(cliente: httpx.AsyncClient) -> asyncio.Task:
    return asyncio.create_task(_ciclo(cliente))
