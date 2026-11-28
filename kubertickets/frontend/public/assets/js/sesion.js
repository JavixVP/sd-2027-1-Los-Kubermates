const CLAVE_SESION = "kt_sesion";

const Sesion = {
  obtener() {
    try {
      const crudo = localStorage.getItem(CLAVE_SESION);
      return crudo ? JSON.parse(crudo) : null;
    } catch {
      return null;
    }
  },
  establecer(usuario) {
    localStorage.setItem(CLAVE_SESION, JSON.stringify(usuario));
  },
  cerrar() {
    localStorage.removeItem(CLAVE_SESION);
  },
  estaActiva() {
    return !!Sesion.obtener();
  },
};

function inicialesDe(nombre) {
  return nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

/* Pinta el chip de usuario en la barra de navegación de cualquier página que
 * incluya un elemento con id="chip-cuenta". */
function pintarChipCuenta() {
  const contenedor = document.getElementById("chip-cuenta");
  if (!contenedor) return;
  const usuario = Sesion.obtener();
  if (!usuario) {
    contenedor.innerHTML = `<a href="/cuenta" class="boton boton-primario boton-chico">Entrar</a>`;
    return;
  }
  contenedor.innerHTML = `
    <a href="/cuenta" class="chip-usuario" title="Cambiar de cuenta">
      <span class="chip-usuario__avatar">${inicialesDe(usuario.nombre) || "?"}</span>
      <span>${usuario.nombre}</span>
    </a>`;
}

/* Marca como activo el enlace de nav cuyo href coincide con la página actual. */
function marcarNavActivo() {
  const actual = window.location.pathname.replace(/\/index\.html?$/, "/").replace(/\.html$/, "");
  document.querySelectorAll(".nav-enlaces a").forEach((enlace) => {
    const href = enlace.getAttribute("href").replace(/\.html$/, "");
    if (href === actual || (href === "/" && actual === "")) {
      enlace.classList.add("activo");
    }
  });
}

function activarMenuMovil() {
  const boton = document.querySelector(".menu-hamburguesa");
  const barra = document.querySelector(".barra-nav");
  if (!boton || !barra) return;
  boton.addEventListener("click", () => barra.classList.toggle("menu-abierto"));
}

document.addEventListener("DOMContentLoaded", () => {
  pintarChipCuenta();
  marcarNavActivo();
  activarMenuMovil();
});
