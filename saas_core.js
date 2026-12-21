/**
 * NÚCLEO SAAS MULTIESCUELA - PORTAL EDUCATIVO 360
 * Acceso directo por enlace (?escuela=ESC_0001) o llave institucional privada.
 * Notificaciones con tono + refresco automático suave cada 60 s (sin trabar UI).
 */

const API_MAESTRA_URL = "https://script.google.com/macros/s/AKfycbwiZgWfwVe1XDlxETayXG540qoCj7pyZSJjBnCjiiOd5BKi60cf_ttsrmgq7IvElfhI/exec";
const LOGO_DEFAULT = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'><circle cx='40' cy='40' r='38' fill='%230F2A54'/><path d='M40 18L14 31l26 13 26-13-26-13zm-16 20v13c0 6.5 7.2 12 16 12s16-5.5 16-12V38l-16 8-16-8z' fill='%23ffffff'/></svg>";
const AUTO_REFRESCO_MS = 60000;
const TIMEOUT_MAESTRA_MS = 12000;

window.APP = {
  escuela: null,
  rol: null,
  sesion: null,
  credenciales: null,
  vistaActual: "dashboard"
};

window._notifPollTimer = null;
window._recargandoEnCurso = false;

window.addEventListener("DOMContentLoaded", () => {
  try {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister())).catch(() => {});
    }
    crearBotonMenuFlotante();

    const params = new URLSearchParams(window.location.search);
    const idUrl = params.get("escuela");
    const idGuardado = localStorage.getItem("saas_id_escuela");

    if (idUrl) {
      const limpio = idUrl.trim().toUpperCase();
      localStorage.setItem("saas_id_escuela", limpio);
      cargarConfigEscuela(limpio);
    } else if (idGuardado) {
      cargarConfigEscuela(idGuardado);
    } else {
      mostrarPantallaLlaveEscuela();
    }
  } catch (e) {
    mostrarPantallaLlaveEscuela();
  }
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && APP.rol && APP.credenciales) {
    recargarDatosApp({ silencioso: true });
  }
});

function notifIniciarAutoRefresco_() {
  notifDetenerAutoRefresco_();
  window._notifPollTimer = setInterval(() => {
    if (document.hidden || !APP.rol || !APP.credenciales) return;
    recargarDatosApp({ silencioso: true });
  }, AUTO_REFRESCO_MS);
}

function notifDetenerAutoRefresco_() {
  if (window._notifPollTimer) {
    clearInterval(window._notifPollTimer);
    window._notifPollTimer = null;
  }
}

function mostrarPantalla(id) {
  ["screen-loading", "screen-selector", "screen-bloqueado", "screen-login", "screen-app"]
    .forEach(s => {
      const el = document.getElementById(s);
      if (el) el.style.display = (s === id) ? (s === "screen-app" ? "block" : "flex") : "none";
    });
}

function mostrarPantallaLlaveEscuela() {
  mostrarPantalla("screen-selector");
  setTimeout(() => {
    const inp = document.getElementById("inputCodigoEscuela");
    if (inp) inp.focus();
  }, 150);
}

function ingresarPorCodigoEscuela() {
  const inp = document.getElementById("inputCodigoEscuela");
  const codigo = (inp ? inp.value : "").trim().toUpperCase();
  if (!codigo) {
    return toast("⚠️ Escriba el código o llave de su institución.");
  }
  cargarConfigEscuela(codigo);
}

async function cargarConfigEscuela(idEscuela) {
  mostrarPantalla("screen-loading");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MAESTRA_MS);

  try {
    const origen = encodeURIComponent(window.location.hostname);
    const res = await fetch(
      `${API_MAESTRA_URL}?escuela=${encodeURIComponent(idEscuela)}&origin=${origen}`,
      { signal: ctrl.signal, redirect: "follow" }
    );
    const data = await res.json();
    clearTimeout(timer);

    if (data.status === "bloqueado") {
      localStorage.setItem("saas_id_escuela", data.escuela.id);
      aplicarBranding(data.escuela);
      document.getElementById("blockLogo").src = data.escuela.logo || LOGO_DEFAULT;
      document.getElementById("blockMensaje").innerText = data.mensaje;
      mostrarPantalla("screen-bloqueado");
      return;
    }

    if (data.status === "activo") {
      APP.escuela = data.escuela;
      localStorage.setItem("saas_id_escuela", data.escuela.id);
      const nuevaUrl = `${window.location.pathname}?escuela=${encodeURIComponent(data.escuela.id)}`;
      window.history.replaceState({}, document.title, nuevaUrl);
      aplicarBranding(APP.escuela);
      mostrarPantalla("screen-login");
      return;
    }

    localStorage.removeItem("saas_id_escuela");
    toast("❌ " + (data.mensaje || "Código de institución no encontrado."));
    mostrarPantallaLlaveEscuela();
  } catch (e) {
    clearTimeout(timer);
    toast("⚠️ Tiempo agotado o error con el servidor maestro.");
    mostrarPantallaLlaveEscuela();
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

  document.getElementById("portadaTituloCorto").innerText = (esc.id || "PORTAL").replace("_", " ") + " · 360";
  document.getElementById("portadaNombreInst").innerText = esc.nombre || "INSTITUCIÓN EDUCATIVA";
  document.getElementById("portadaSubtitulo").innerText = esc.subtitulo || "Sistema Integral de Gestión Escolar";
  document.getElementById("portadaLema").innerText = esc.lema || "Conectando familias, fortaleciendo la educación.";
  document.getElementById("portadaCiudad").innerText = esc.ciudad || "PARAGUAY";
  document.getElementById("footNombreEscuela").innerText = esc.nombre || "Portal Educativo 360";

  document.getElementById("brandName").innerText = esc.nombre || "Portal 360";
  document.getElementById("brandSub").innerText = esc.ciudad || "PORTAL EDUCATIVO 360";
  document.title = (esc.nombre || "Portal") + " — Portal 360";
}

function cambiarEscuela() {
  notifDetenerAutoRefresco_();
  localStorage.removeItem("saas_id_escuela");
  window.history.replaceState({}, document.title, window.location.pathname);
  APP.escuela = null;
  APP.sesion = null;
  APP.credenciales = null;
  const inp = document.getElementById("inputCodigoEscuela");
  if (inp) inp.value = "";
  mostrarPantallaLlaveEscuela();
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

function construirUrlLogin_(rol, ci, pin) {
  const token = encodeURIComponent(APP.escuela.token || "");
  if (rol === "DOCENTE" || rol === "ADMIN") {
    return `${APP.escuela.urlScript}?action=loginDocente&ci=${encodeURIComponent(ci)}&pin=${encodeURIComponent(pin)}&token=${token}`;
  }
  return `${APP.escuela.urlScript}?action=loginFamilia&rol=${rol}&ci=${encodeURIComponent(ci)}&pin=${encodeURIComponent(pin)}&token=${token}`;
}

async function loginRol(rol) {
  if (!APP.escuela || !APP.escuela.urlScript) {
    return toast("⚠️ Esta institución aún no tiene vinculada su base de datos.");
  }

  let ci = "";
  let pin = "";

  if (rol === "DOCENTE" || rol === "ADMIN") {
    ci = document.getElementById(rol === "ADMIN" ? "dirCi" : "docCi").value.trim();
    pin = document.getElementById(rol === "ADMIN" ? "dirPin" : "docPin").value.trim();
    if (!ci || !pin) return toast("Ingrese usuario/CI y PIN.");
  } else {
    ci = document.getElementById(rol === "ESTUDIANTE" ? "estCodigo" : "padreCiHijo").value.trim();
    pin = document.getElementById(rol === "ESTUDIANTE" ? "estPin" : "padrePinHijo").value.trim();
    if (!ci || !pin) return toast("Ingrese Cédula y PIN de 4 dígitos.");
  }

  mostrarPantalla("screen-loading");
  try {
    const res = await fetch(construirUrlLogin_(rol, ci, pin), { redirect: "follow" });
    const data = await res.json();
    if (data.status !== "ok") {
      toast("❌ " + (data.mensaje || "Credenciales incorrectas."));
      mostrarPantalla("screen-login");
      return;
    }

    if (rol === "ADMIN" && String((data.usuario && data.usuario.rol) || "").toUpperCase() !== "ADMIN") {
      toast("🔒 Su usuario no tiene permisos de Dirección.");
      mostrarPantalla("screen-login");
      return;
    }

    APP.rol = rol;
    APP.sesion = data;
    APP.credenciales = { rol, ci, pin };

    if (typeof notifEvaluarSesion === "function") {
      notifEvaluarSesion(data, { silencioso: true });
    }

    if (rol === "ENCARGADO" || rol === "ESTUDIANTE") {
      registrarAccesoEnMaster(rol, data, ci);
    }

    iniciarAppConRol(rol, data);
    notifIniciarAutoRefresco_();
  } catch (e) {
    toast("⚠️ Error de conexión con la base de datos de la escuela: " + e.message);
    mostrarPantalla("screen-login");
  }
}

function registrarAccesoEnMaster(rol, data, ciFallback) {
  try {
    if (!APP.escuela || !APP.escuela.id) return;
    const alumno = data.alumno || {};
    const ci = alumno.CI || alumno.Cedula || ciFallback || "";
    const nombre = alumno.Apellidos_Nombres || "";
    const grado = [alumno.Grado_Curso || "", alumno.Seccion || "", alumno.Turno || ""]
      .filter(Boolean)
      .join(" ");
    const dispositivo = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "Móvil" : "PC";
    const origen = encodeURIComponent(window.location.hostname);

    const qs = new URLSearchParams({
      accion: "log_acceso",
      escuela: APP.escuela.id,
      rol: rol,
      ci: String(ci),
      nombre: String(nombre),
      grado: String(grado),
      dispositivo: dispositivo,
      origin: origen
    });

    fetch(`${API_MAESTRA_URL}?${qs.toString()}`).catch(() => {});
  } catch (e) {
    console.warn("No se pudo registrar acceso:", e);
  }
}

async function obtenerResumenAccesosEscuela() {
  if (!APP.escuela || !APP.escuela.id) return { status: "error", resumen: [] };
  const origen = encodeURIComponent(window.location.hostname);
  const res = await fetch(`${API_MAESTRA_URL}?accion=resumen_accesos&escuela=${encodeURIComponent(APP.escuela.id)}&origin=${origen}`);
  return await res.json();
}

function iniciarAppConRol(rol, data) {
  const nombreCorto = (rol === "DOCENTE" || rol === "ADMIN")
    ? data.usuario.nombre.split(" ")[0]
    : data.alumno.Apellidos_Nombres.split(",")[0];

  const iconos = { ADMIN: "🏫 ", DOCENTE: "👩‍🏫 ", ESTUDIANTE: "🎒 ", ENCARGADO: "👨‍👩‍👧 " };
  document.getElementById("userChip").innerText = (iconos[rol] || "") + nombreCorto;

  const ciUsuario = (data.usuario && data.usuario.ci) || (data.alumno && data.alumno.CI_Alumno) || "";
  if (typeof notifActualizarBotonesUI_ === "function") {
    notifActualizarBotonesUI_(ciUsuario);
  }

  mostrarPantalla("screen-app");
  if (rol === "ADMIN") iniciarModuloDireccion(data);
  else if (rol === "DOCENTE") iniciarModuloDocente(data);
  else iniciarModuloFamilia(data);
}

async function recargarDatosApp(opciones = {}) {
  if (!APP.rol || !APP.escuela || !APP.escuela.urlScript) return;
  if (window._recargandoEnCurso) return;
  window._recargandoEnCurso = true;

  const silencioso = Boolean(opciones.silencioso);
  if (!silencioso) toast("🔄 Actualizando datos...");

  try {
    let data = null;
    if (APP.credenciales && APP.credenciales.ci && APP.credenciales.pin) {
      const url = construirUrlLogin_(APP.rol, APP.credenciales.ci, APP.credenciales.pin) + "&_t=" + Date.now();
      const res = await fetch(url, { redirect: "follow" });
      data = await res.json();
    }

    if (data && data.status === "ok") {
      APP.sesion = data;

      if (typeof notifEvaluarSesion === "function") {
        notifEvaluarSesion(data, { silencioso: false });
      }

      if (!silencioso) {
        const vistaPrevia = document.querySelector(".menu-btn.active")?.dataset?.nav;
        iniciarAppConRol(APP.rol, data);
        if (vistaPrevia && typeof seleccionarMenu === "function") {
          seleccionarMenu(vistaPrevia);
        }
        toast("✅ Datos actualizados");
      }
    }
  } catch (e) {
    if (!silencioso) toast("⚠️ No se pudo actualizar en este momento.");
  } finally {
    window._recargandoEnCurso = false;
  }
}

function logout() {
  notifDetenerAutoRefresco_();
  APP.sesion = null;
  APP.rol = null;
  APP.credenciales = null;
  mostrarPantalla("screen-login");
  toast("👋 Sesión cerrada");
}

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

async function apiPostEscuela(payload) {
  payload.token = (APP.escuela && APP.escuela.token) || "";
  const res = await fetch(APP.escuela.urlScript, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch (e) {
    return { status: "error", mensaje: "Respuesta no JSON del servidor: " + text.slice(0, 140) };
  }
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