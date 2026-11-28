const API_BASE = window.KT_API_BASE || "/api";

class ErrorApi extends Error {
  constructor(mensaje, status) {
    super(mensaje);
    this.status = status;
  }
}

async function solicitar(ruta, opciones = {}) {
  const resp = await fetch(`${API_BASE}${ruta}`, {
    headers: { "Content-Type": "application/json", ...(opciones.headers || {}) },
    ...opciones,
  });

  let cuerpo = null;
  const texto = await resp.text();
  if (texto) {
    try { cuerpo = JSON.parse(texto); } catch { cuerpo = texto; }
  }

  if (!resp.ok) {
    const detalle = resp.status >= 500
      ? "No podemos atender tu solicitud en este momento. Inténtalo más tarde."
      : resp.status === 422
        ? "Revisa los datos e inténtalo nuevamente."
        : (cuerpo && typeof cuerpo.detail === "string" && cuerpo.detail)
          || "No pudimos completar la solicitud. Inténtalo de nuevo.";
    throw new ErrorApi(detalle, resp.status);
  }
  return cuerpo;
}

const api = {
  // Usuarios
  crearUsuario: (nombre, correo) =>
    solicitar("/usuarios", { method: "POST", body: JSON.stringify({ nombre, correo }) }),
  buscarUsuarioPorCorreo: (correo) =>
    solicitar(`/usuarios?correo=${encodeURIComponent(correo)}`),
  obtenerUsuario: (id) => solicitar(`/usuarios/${id}`),

  // Eventos
  listarEventos: () => solicitar("/eventos"),
  obtenerEvento: (id) => solicitar(`/eventos/${id}`),
  crearEvento: (datos) => solicitar("/eventos", { method: "POST", body: JSON.stringify(datos) }),

  // Reservas
  crearReserva: (eventoId, usuarioId) =>
    solicitar("/reservas", {
      method: "POST",
      body: JSON.stringify({ evento_id: eventoId, usuario_id: usuarioId }),
    }),
  obtenerReserva: (id) => solicitar(`/reservas/${id}`),
  pagarReserva: (id, resultado = "aprobado") =>
    solicitar(`/reservas/${id}/pago?resultado_forzado=${encodeURIComponent(resultado)}`, { method: "POST" }),
  cancelarReserva: (id, usuarioId) =>
    solicitar(`/reservas/${id}/cancelar?usuario_id=${encodeURIComponent(usuarioId)}`, { method: "POST" }),
  listarReservasDe: (usuarioId) => solicitar(`/reservas?usuario_id=${usuarioId}`),

  // Boletos
  obtenerBoleto: (reservaId) => solicitar(`/boletos/${reservaId}`),

  // Notificaciones
  listarNotificaciones: (usuarioId) => solicitar(`/notificaciones?usuario_id=${usuarioId}`),
};
