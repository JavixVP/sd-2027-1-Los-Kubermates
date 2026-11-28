/* Utilidades de interfaz compartidas: toasts, formateo y tarjetas de evento. */

function asegurarContenedorToasts() {
  let contenedor = document.getElementById("contenedor-toasts");
  if (!contenedor) {
    contenedor = document.createElement("div");
    contenedor.id = "contenedor-toasts";
    document.body.appendChild(contenedor);
  }
  return contenedor;
}

function mostrarToast(mensaje, tipo = "info", duracionMs = 4200) {
  const contenedor = asegurarContenedorToasts();
  const toast = document.createElement("div");
  toast.className = `toast ${tipo}`;
  toast.textContent = mensaje;
  contenedor.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transition = "opacity .25s ease";
    setTimeout(() => toast.remove(), 250);
  }, duracionMs);
}

function formatoFecha(iso) {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatoFechaCorta(iso) {
  try {
    return new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatoMoneda(valor) {
  const n = typeof valor === "string" ? parseFloat(valor) : valor;
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
}

const PALETA_PORTADAS = [
  "linear-gradient(135deg,#7c5cff,#22d3ee)",
  "linear-gradient(135deg,#fb7185,#fbbf24)",
  "linear-gradient(135deg,#34d399,#22d3ee)",
  "linear-gradient(135deg,#5b8dff,#7c5cff)",
  "linear-gradient(135deg,#fbbf24,#fb7185)",
];

function portadaPara(semilla) {
  let hash = 0;
  for (const c of String(semilla)) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return PALETA_PORTADAS[hash % PALETA_PORTADAS.length];
}

function insigniaDeCupo(cupo, capacidad) {
  if (cupo === null || cupo === undefined) {
    return `<span class="insignia insignia-neutral">Disponibilidad por confirmar</span>`;
  }
  if (cupo <= 0) return `<span class="insignia insignia-peligro">Sin cupo</span>`;
  if (capacidad && cupo / capacidad <= 0.2) {
    return `<span class="insignia insignia-alerta">¡Últimos ${cupo} lugares!</span>`;
  }
  return `<span class="insignia insignia-exito">${cupo} lugares disponibles</span>`;
}

function insigniaDeEstadoReserva(estado) {
  const mapa = {
    PENDIENTE: ["insignia-alerta", "Pendiente de pago"],
    PAGO_EN_PROCESO: ["insignia-alerta", "Confirmando pago"],
    CONFIRMADA: ["insignia-exito", "Confirmada"],
    FALLIDA: ["insignia-peligro", "Pago no completado"],
    CANCELADA: ["insignia-neutral", "Cancelada"],
    EXPIRADA: ["insignia-neutral", "Tiempo agotado"],
  };
  const [clase, etiqueta] = mapa[estado] || ["insignia-neutral", estado];
  return `<span class="insignia ${clase}">${etiqueta}</span>`;
}

function tarjetaEventoHTML(evento) {
  const agotado = evento.cupo_restante !== null && evento.cupo_restante <= 0;
  return `
    <a class="tarjeta-evento" href="/evento?id=${evento.id}">
      <div class="tarjeta-evento__portada" style="background:${portadaPara(evento.id)}">
        <span class="tarjeta-evento__fecha-chip">${formatoFechaCorta(evento.fecha)}</span>
      </div>
      <div class="tarjeta-evento__cuerpo">
        <h3 class="tarjeta-evento__nombre">${escaparHTML(evento.nombre)}</h3>
        <div class="tarjeta-evento__meta">
          <span>📍 ${escaparHTML(evento.lugar)}</span>
          <span>🗓️ ${formatoFecha(evento.fecha)}</span>
        </div>
        <div class="tarjeta-evento__meta">
          ${insigniaDeCupo(evento.cupo_restante, evento.capacidad)}
        </div>
        <div class="tarjeta-evento__pie">
          <div class="precio">${formatoMoneda(evento.precio)}</div>
          <span class="boton boton-secundario boton-chico" ${agotado ? "aria-disabled='true'" : ""}>
            ${agotado ? "Ver detalle" : "Reservar →"}
          </span>
        </div>
      </div>
    </a>`;
}

function escaparHTML(texto) {
  const div = document.createElement("div");
  div.textContent = texto ?? "";
  return div.innerHTML;
}

function parametroURL(nombre) {
  return new URLSearchParams(window.location.search).get(nombre);
}

function esqueletoTarjetas(n = 6) {
  return Array.from({ length: n })
    .map(
      () => `
      <div class="tarjeta-evento">
        <div class="esqueleto" style="height:140px"></div>
        <div class="tarjeta-evento__cuerpo">
          <div class="esqueleto" style="height:18px;width:70%"></div>
          <div class="esqueleto" style="height:12px;width:50%"></div>
          <div class="esqueleto" style="height:12px;width:40%"></div>
        </div>
      </div>`
    )
    .join("");
}
