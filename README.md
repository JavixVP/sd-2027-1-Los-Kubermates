# Kubertickets

Proyecto de Sistemas Distribuidos de **Los Kubermates**. Es una plataforma de prueba para que los asistentes consulten eventos, aparten lugares durante un tiempo limitado y realicen un pago simulado. Si el pago se aprueba, se genera un boleto y una notificacion.

Los asistentes son los unicos usuarios. La pagina "Crear evento de prueba" sirve para preparar datos durante la demostracion; no es un panel de organizadores.

## Tecnologias

- Python y FastAPI (seis servicios).
- PostgreSQL para usuarios, eventos, reservas, pagos y boletos. Cada servicio utiliza su propia base.
- MongoDB para notificaciones.
- Traefik como gateway y balanceador de Reservas (tres copias).
- Frontend HTML, CSS y JavaScript, servido con nginx.
- Docker Compose para ejecutar todo.


## Inicio en Windows (Git Bash) o terminal

Descomprime la carpeta y abre una terminal dentro de `kubertickets`.

```bash
docker compose up --build -d
docker compose ps
```

La primera ejecucion puede tardar mientras se descargan las imagenes y se crean las bases. Espera a que los contenedores esten saludables.

- Interfaz: http://localhost:3000
- Gateway: http://localhost:8080/api/eventos
- Dashboard de Traefik: http://localhost:8081/dashboard/


## Operaciones principales

| Operacion | Metodo y ruta |
|---|---|
| Crear asistente | `POST /api/usuarios` |
| Consultar asistentes | `GET /api/usuarios` |
| Crear evento de prueba | `POST /api/eventos` |
| Listar eventos | `GET /api/eventos` |
| Consultar un evento | `GET /api/eventos/{id}` |
| Reservar lugar | `POST /api/reservas` |
| Consultar reserva | `GET /api/reservas/{id}` |
| Pagar una reserva | `POST /api/reservas/{id}/pago` |
| Cancelar reserva pendiente | `POST /api/reservas/{id}/cancelar?usuario_id={usuario_id}` |
| Mis reservas | `GET /api/reservas?usuario_id={id}` |
| Boleto | `GET /api/boletos/{reserva_id}` |
| Notificaciones | `GET /api/notificaciones?usuario_id={id}` |



## Estados de una reservacion

- `PENDIENTE`: apartado temporal, esperando pago.
- `PAGO_EN_PROCESO`: la solicitud de pago ya se envio y se esta confirmando su resultado.
- `CONFIRMADA`: pago aprobado; boleto disponible o pendiente de reintento.
- `FALLIDA`: pago rechazado o anulado al comprobar que no se proceso; el lugar se libera.
- `CANCELADA`: el usuario cancelo una reserva pendiente; el lugar se libera.
- `EXPIRADA`: vencio el tiempo de apartado sin iniciar el pago; el lugar se libera.

Un timeout **no equivale** a un pago rechazado. Si Pagos no responde, la reserva queda `PAGO_EN_PROCESO` y un proceso periodico consulta si el pago fue registrado. Si encuentra un pago aprobado, confirma la compra; si encuentra un pago rechazado, libera el cupo. Si Pagos responde que no hay ningun registro, el proceso crea una anulacion idempotente antes de liberar el lugar, para evitar que un intento tardio termine cobrando despues de la liberacion. La base de Pagos permite un solo registro por reserva.

Mientras el resultado sea incierto, el cupo permanece apartado, incluso si pasan los 60 segundos configurados. Si Pagos sigue caido, **no se libera automaticamente** porque la compra podria haberse aprobado antes de la caida. Esto prioriza evitar la sobreventa y los cobros sin boleto.

El bloqueo en PostgreSQL dura solo lo necesario para actualizar el cupo; la reserva temporal se controla con una fecha de expiracion. Los intentos de generar un boleto o una notificacion usan identificadores estables para evitar duplicados.

## Simulacion de fallos

Para probar que una compra aprobada no se pierde cuando falla la generacion del boleto:

```bash
docker compose stop boletos
```

Realiza una compra desde la pagina. La reserva debe quedar confirmada con boleto pendiente. Luego ejecuta:

```bash
docker compose start boletos
```

El barrido de Reservas intenta generar el boleto nuevamente. No cobra por segunda vez.

Para comprobar un pago sin respuesta, deteniendo temporalmente el servicio:

```bash
docker compose stop pagos
```

Al intentar pagar, la reserva puede quedar en `PAGO_EN_PROCESO`. Despues:

```bash
docker compose start pagos
```

El proceso periodico busca el pago existente. Si no se registro ningun pago, lo anula y libera el cupo; si se aprobo, confirma la reserva. Es una simulacion para la materia, no una integracion bancaria real.

