/**
 * NÚCLEO SAAS MULTIESCUELA - PORTAL EDUCATIVO 360
 * Controlado centralmente por sistemagestionescolar.py@gmail.com
 */

const API_MAESTRA_URL = "https://script.google.com/macros/s/AKfycbwiZgWfwVe1XDlxETayXG540qoCj7pyZSJjBnCjiiOd5BKi60cf_ttsrmgq7IvElfhI/exec";
const LOGO_DEFAULT = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'><circle cx='40' cy='40' r='38' fill='%230F2A54'/><path d='M40 18L14 31l26 13 26-13-26-13zm-16 20v13c0 6.5 7.2 12 16 12s16-5.5 16-12V38l-16 8-16-8z' fill='%23ffffff'/></svg>";

window.APP = {
  escuela: null,
  rol: null,
  sesion: null,
  vistaActual: "dashboard"
};

window.addEventListener("DOMContentLoaded", () => {
  // Desregistra service workers viejos para evitar cachés atascadas
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister()));
  }
  crearBotonMenuFlotante();

  const params = new URLSearchParams(window.location.search);
  const idUrl = params.get("escuela");
  const idGuardado = localStorage.getItem("saas_id_escuela");

  if (idUrl) {
    localStorage.setItem("saas_id_escuela", idUrl.toUpperCase());
    cargarConfigEscuela(idUrl.toUpperCase());
  } else if (idGuardado) {
    cargarConfigEscuela(idGuardado);
  } else {
    cargarSelectorEscuelas();
  }
});

function mostrarPantalla(id) {
  ["screen-loading", "screen-selector", "screen-bloqueado", "screen-login", "screen-app"]
    .forEach(s => {
      const el = document.getElementById(s);
      if (el) el.style.display = (s === id) ? (s === "screen-app" ? "block" : "flex") : "none";
    });
}

async function cargarSelectorEscuelas() {
  mostrarPantalla("screen-loading");
  try {
    const origen = encodeURIComponent(window.location.hostname);
    const res = await fetch(`${API_MAESTRA_URL}?origin=${origen}`);
    const data = await res.json();
    if (data.status !== "ok") {
      document.querySelector("#screen-loading h2").innerText = data.mensaje || "Acceso no autorizado.";
      return;
    }
    const cont = document.getElementById("listaEscuelas");
    cont.innerHTML = "";
    if (!data.escuelas || data.escuelas.length === 0) {
      cont.innerHTML = `<p style="color:var(--muted);font-size:13px">No hay instituciones activas disponibles en este momento.</p>`;
    } else {
      data.escuelas.forEach(esc => {
        const div = document.createElement("div");
        div.className = "school-item";
        div.innerHTML = `
          <img src="${esc.logo || LOGO_DEFAULT}" alt="Logo" />
          <div style="flex:1">
            <b style="font-size:14.5px;color:var(--navy)">${esc.nombre}</b><br/>
            <span style="font-size:11.5px;color:var(--muted)">${esc.subtitulo || ""} ${esc.ciudad ? "• " + esc.ciudad : ""}</span>
          </div>
          <span class="pill pill-blue">Entrar →</span>
        `;
        div.onclick = () => {
          localStorage.setItem("saas_id_escuela", esc.id);
          cargarConfigEscuela(esc.id);
        };
        cont.appendChild(div);
      });
    }
    mostrarPantalla("screen-selector");
  } catch (e) {
    document.querySelector("#screen-loading h2").innerText = "Error de conexión con el servidor maestro.";
  }
}

async function cargarConfigEscuela(idEscuela) {
  mostrarPantalla("screen-loading");
  try {
    const origen = encodeURIComponent(window.location.hostname);
    const res = await fetch(`${API_MAESTRA_URL}?escuela=${encodeURIComponent(idEscuela)}&origin=${origen}`);
    const data = await res.json();

    if (data.status === "bloqueado") {
      aplicarBranding(data.escuela);
      document.getElementById("blockLogo").src = data.escuela.logo || LOGO_DEFAULT;
      document.getElementById("blockMensaje").innerText = data.mensaje;
      mostrarPantalla("screen-bloqueado");
      return;
    }

    if (data.status === "activo") {
      APP.escuela = data.escuela;
      aplicarBranding(APP.escuela);
      mostrarPantalla("screen-login");
      return;
    }

    localStorage.removeItem("saas_id_escuela");
    cargarSelectorEscuelas();
  } catch (e) {
    document.querySelector("#screen-loading h2").innerText = "No se pudo verificar la institución.";
  }
}

function aplicarBranding(esc) {
  const color = esc.color || "#0F2A54";
  document.documentElement.style.setProperty("--navy", color);
  const meta = document.getElementById("metaThemeColor");
  if (meta) meta.setAttribute("content", color);

  const logoSrc = esc.logo || LOGO_DEFAULT;
  document.getElementById("portadaLogo").src = logoSrc;
  document.getElementById("topLogo").src = logoSrc;

  // Nombre corto para el título grande (ej: "PORTAL 360") y nombre completo abajo
  document.getElementById("portadaTituloCorto").innerText = esc.id.replace("_", " ") + " · 360";
  document.getElementById("portadaNombreInst").innerText = esc.nombre;
  document.getElementById("portadaSubtitulo").innerText = esc.subtitulo || "Sistema Integral de Gestión Escolar";
  document.getElementById("portadaLema").innerText = esc.lema || "Conectando familias, fortaleciendo la educación.";
  document.getElementById("portadaCiudad").innerText = esc.ciudad || "PARAGUAY";
  document.getElementById("footNombreEscuela").innerText = esc.nombre;

  document.getElementById("brandName").innerText = esc.nombre;
  document.getElementById("brandSub").innerText = esc.ciudad || "PORTAL EDUCATIVO 360";
  document.title = esc.nombre + " — Portal 360";
}

function cambiarEscuela() {
  localStorage.removeItem("saas_id_escuela");
  window.history.replaceState({}, document.title, window.location.pathname);
  APP.escuela = null;
  APP.sesion = null;
  cargarSelectorEscuelas();
}

function pickRole(r) {
  document.querySelectorAll(".pt-role").forEach(b => b.classList.remove("active"));
  const btn = document.querySelector(`.pt-role[data-role="${r}"]`);
  if (btn) btn.classList.add("active");

  ["estudiante", "padre", "docente", "director"].forEach(f => {
    const el = document.getElementById("form-" + f);
    if (el) el.style.display = (f === r) ? "block" : "none";
  });
}

async function loginRol(rol) {
  if (!APP.escuela || !APP.escuela.urlScript) {
    return toast("⚠️ Esta institución aún no tiene vinculada su base de datos.");
  }

  let url = "";
  const token = encodeURIComponent(APP.escuela.token || "");

  if (rol === "DOCENTE" || rol === "ADMIN") {
    const ci = document.getElementById(rol === "ADMIN" ? "dirCi" : "docCi").value.trim();
    const pin = document.getElementById(rol === "ADMIN" ? "dirPin" : "docPin").value.trim();
    if (!ci || !pin) return toast("Ingrese usuario/CI y PIN.");
    url = `${APP.escuela.urlScript}?action=loginDocente&ci=${encodeURIComponent(ci)}&pin=${encodeURIComponent(pin)}&token=${token}`;
  } else {
    const ci = document.getElementById(rol === "ESTUDIANTE" ? "estCodigo" : "padreCiHijo").value.trim();
    const pin = document.getElementById(rol === "ESTUDIANTE" ? "estPin" : "padrePinHijo").value.trim();
    if (!ci || !pin) return toast("Ingrese Cédula y PIN de 4 dígitos.");
    url = `${APP.escuela.urlScript}?action=loginFamilia&rol=${rol}&ci=${encodeURIComponent(ci)}&pin=${encodeURIComponent(pin)}&token=${token}`;
  }

  mostrarPantalla("screen-loading");
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (data.status !== "ok") {
      toast("❌ " + (data.mensaje || "Credenciales incorrectas."));
      mostrarPantalla("screen-login");
      return;
    }

    if (rol === "ADMIN" && String(data.usuario.rol).toUpperCase() !== "ADMIN") {
      toast("🔒 Su usuario no tiene permisos de Dirección.");
      mostrarPantalla("screen-login");
      return;
    }

    APP.rol = rol;
    APP.sesion = data;
    iniciarAppConRol(rol, data);
  } catch (e) {
    toast("⚠️ Error de conexión con la base de datos de la escuela: " + e.message);
    mostrarPantalla("screen-login");
  }
}

function iniciarAppConRol(rol, data) {
  const nombreCorto = (rol === "DOCENTE" || rol === "ADMIN")
    ? data.usuario.nombre.split(" ")[0]
    : data.alumno.Apellidos_Nombres.split(",")[0];

  const iconos = { ADMIN: "🏫 ", DOCENTE: "👩‍🏫 ", ESTUDIANTE: "🎒 ", ENCARGADO: "👨‍👩‍👧 " };
  document.getElementById("userChip").innerText = (iconos[rol] || "") + nombreCorto;

  mostrarPantalla("screen-app");
  if (rol === "ADMIN") iniciarModuloDireccion(data);
  else if (rol === "DOCENTE") iniciarModuloDocente(data);
  else iniciarModuloFamilia(rol, data);
}

async function recargarDatosApp() {
  if (!APP.rol) return;
  toast("🔄 Actualizando datos...");
  await loginRol(APP.rol);
}

function logout() {
  APP.sesion = null;
  APP.rol = null;
  mostrarPantalla("screen-login");
  toast("👋 Sesión cerrada");
}

// RENDERIZADO DE MENÚ LATERAL Y BARRA MÓVIL INFERIOR (ESTILO SAGRADO 360)
function construirNavegacion(items, callbackNavegar) {
  window._navCallback = callbackNavegar;
  window._navItems = items;

  const sidebar = document.getElementById("sidebar");
  const uNombre = (APP.rol === "ADMIN" || APP.rol === "DOCENTE") ? APP.sesion.usuario.nombre : APP.sesion.alumno.Apellidos_Nombres;
  const uSub = (APP.rol === "ADMIN" || APP.rol === "DOCENTE") ? APP.rol : `${APP.sesion.alumno.Grado_Curso} "${APP.sesion.alumno.Seccion}"`;

  sidebar.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;padding:6px 4px 12px;border-bottom:1px solid var(--border);margin-bottom:8px">
      <div class="avatar">${uNombre.slice(0, 2).toUpperCase()}</div>
      <div style="line-height:1.15;min-width:0">
        <b style="font-size:13px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${uNombre}</b>
        <span style="font-size:11px;color:var(--muted)">${uSub}</span>
      </div>
    </div>
    <div class="menu-label">Menú Institucional</div>
    ${items.map((it, idx) => `
      <button class="menu-btn ${idx === 0 ? "active" : ""}" data-nav="${it.id}" onclick="seleccionarMenu('${it.id}')">
        <span class="ic">${it.ic}</span>
        <span style="line-height:1.1">
          <span style="display:block">${it.label}</span>
          <span style="font-size:10.5px;color:var(--muted);font-weight:500">${it.sub || ""}</span>
        </span>
      </button>
    `).join("")}
  `;

  const mnav = document.getElementById("mobileNav");
  const visibles = items.slice(0, 4);
  mnav.innerHTML = visibles.map((it, idx) => `
    <button class="mnav ${idx === 0 ? "active" : ""}" data-nav="${it.id}" onclick="seleccionarMenu('${it.id}')">
      <i>${it.ic}</i><span>${it.label.split(" ")[0]}</span>
    </button>
  `).join("") + `<button class="mnav" onclick="abrirMenuCompletoMovil()"><i>☰</i><span>Más</span></button>`;
}

function seleccionarMenu(id) {
  document.querySelectorAll(".menu-btn, .mnav").forEach(b => {
    b.classList.toggle("active", b.dataset.nav === id);
  });
  if (window._navCallback) window._navCallback(id);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function abrirMenuCompletoMovil() {
  const items = window._navItems || [];
  openModal(`
    <h3 style="margin-bottom:10px">☰ Todas las secciones</h3>
    <div style="display:grid;gap:6px">
      ${items.map(it => `
        <button class="menu-btn" onclick="closeModal();seleccionarMenu('${it.id}')">
          <span class="ic">${it.ic}</span>
          <span><b>${it.label}</b><br><small style="color:var(--muted)">${it.sub || ""}</small></span>
        </button>
      `).join("")}
    </div>
  `);
}

function crearBotonMenuFlotante() {
  if (document.getElementById("menuFab")) return;
  const b = document.createElement("button");
  b.id = "menuFab";
  b.innerHTML = "☰";
  b.style.right = "16px";
  b.style.bottom = "82px";
  b.onclick = () => {
    if (document.getElementById("screen-app").style.display !== "none") abrirMenuCompletoMovil();
  };
  document.body.appendChild(b);
}

// HELPERS GLOBALES
async function apiPostEscuela(payload) {
  payload.token = APP.escuela.token || "";
  const res = await fetch(APP.escuela.urlScript, {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return await res.json();
}

function toast(msg) {
  const t = document.getElementById("toast");
  if (!t) return alert(msg);
  t.innerText = msg;
  t.style.display = "block";
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => { t.style.display = "none"; }, 3500);
}

function openModal(html) {
  document.getElementById("modalBox").innerHTML = html;
  document.getElementById("modalBg").style.display = "flex";
}

function closeModal() {
  document.getElementById("modalBg").style.display = "none";
}

function descargarExcelCSV(nombreArchivo, filasArray) {
  const csv = "\uFEFF" + filasArray.map(fila =>
    fila.map(celda => `"${String(celda ?? "").replace(/"/g, '""')}"`).join(";")
  ).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = nombreArchivo;
  link.click();
}
