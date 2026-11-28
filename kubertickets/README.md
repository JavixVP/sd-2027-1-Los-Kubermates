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

## Requisitos

- Docker Desktop con contenedores Linux y Docker Compose.
- Puertos libres: 3000, 8080 y 8081.

## Inicio en Windows (Git Bash) o terminal

Descomprime la carpeta y abre una terminal dentro de `kubertickets`.

```bash
docker compose pull
docker compose up --build -d
docker compose ps
```

La primera ejecucion puede tardar mientras se descargan las imagenes y se crean las bases. Espera a que los contenedores esten saludables.

- Interfaz: http://localhost:3000
- Gateway: http://localhost:8080/api/eventos
- Dashboard de Traefik (solo en tu equipo): http://localhost:8081/dashboard/

La interfaz hace sus solicitudes a `/api/...` en el puerto 3000. Nginx las envia a Traefik dentro de Docker, asi que el navegador no necesita configurar CORS ni conocer los servicios.

## Comprobar que se corrigio Traefik

```bash
docker compose logs traefik --tail=60
docker compose ps
```

En `http://localhost:8081/dashboard/`, revisa **HTTP > Routers**. Deben aparecer `usuarios@docker`, `eventos@docker`, `reservas@docker`, `boletos@docker` y `notificaciones@docker`. Si solo aparecen `api@internal` y `dashboard@internal`, Traefik no esta descubriendo contenedores.

Esta version utiliza **Traefik v3.7.19**. La version anterior (v3.1) puede fallar con Docker Engine 29 porque intenta utilizar una API demasiado antigua. No habilites `tcp://localhost:2375` sin TLS ni desactives las protecciones de Docker Desktop para resolverlo: el acceso directo al daemon da control sobre los contenedores.

Para forzar que Docker descargue la imagen nueva:

```bash
docker compose pull traefik
docker compose up -d --force-recreate traefik
```

Si siguen apareciendo contenedores antiguos de otra prueba, primero ejecuta `docker compose down` **en esta carpeta** y despues vuelve a levantarlo. No uses `down -v` salvo que quieras eliminar los datos guardados de este proyecto.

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

Pagos es interno: lo llama Reservas por la red de Docker. Para demostrar una compra rechazada sin depender del azar usa `POST /api/reservas/{id}/pago?resultado_forzado=rechazado`. Sin ese parametro, una compra de precio positivo se aprueba.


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

