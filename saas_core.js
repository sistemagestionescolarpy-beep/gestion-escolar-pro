/**
 * NÚCLEO SAAS MULTIESCUELA - PORTAL EDUCATIVO 360 (v3.5)
 * Acceso directo por enlace (?escuela=ESC_0001) o llave institucional privada.
 * Notificaciones con tono + refresco automático suave cada 60 s.
 */

const API_MAESTRA_URL = "https://script.google.com/macros/s/AKfycbwiZgWfwVe1XDlxETayXG540qoCj7pyZSJjBnCjiiOd5BKi60cf_ttsrmgq7IvElfhI/exec";
const LOGO_DEFAULT = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'><circle cx='40' cy='40' r='38' fill='%230F2A54'/><path d='M40 18L14 31l26 13 26-13-26-13zm-16 20v13c0 6.5 7.2 12 16 12s16-5.5 16-12V38l-16 8-16-8z' fill='%23ffffff'/></svg>";
const AUTO_REFRESCO_MS = 60000;
const TIMEOUT_MAESTRA_MS = 12000;
const TIMEOUT_LOGIN_MS = 25000;

window.APP = {
  escuela: null,
  rol: null,
  sesion: null,
  credenciales: null,
  vistaActual: "dashboard"
};

window._bootInicialEnCurso = true;
window._notifPollTimer = null;
window._recargandoEnCurso = false;

function coreEsc_(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function coreStorageGet_(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}

function coreStorageSet_(key, val) {
  try { localStorage.setItem(key, val); } catch (e) {}
}

function coreStorageRemove_(key) {
  try { localStorage.removeItem(key); } catch (e) {}
}

function limpiarEstadosModulos_() {
  if (typeof window.docResetCtx_ === "function") window.docResetCtx_();
  if (typeof window.dirResetCtx_ === "function") window.dirResetCtx_();
  if (typeof window.famResetCtx_ === "function") window.famResetCtx_();
  window.DOC_TODAS_TAREAS_CACHE = null;
  window.DIR_STATE = null;
  window.ESC_ACTUAL = null;
  ["estPin", "padrePinHijo", "docPin", "dirPin"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
}

window.addEventListener("DOMContentLoaded", () => {
  try {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister())).catch(() => {});
    }
    crearBotonMenuFlotante();

    const params = new URLSearchParams(window.location.search);
    const idUrl = params.get("escuela");
    const idGuardado = coreStorageGet_("saas_id_escuela");

    if (idUrl) {
      const limpio = idUrl.trim().toUpperCase();
      coreStorageSet_("saas_id_escuela", limpio);
      cargarConfigEscuela(limpio);
    } else if (idGuardado) {
      cargarConfigEscuela(idGuardado);
    } else {
      window._bootInicialEnCurso = false;
      mostrarPantallaLlaveEscuela();
    }
  } catch (e) {
    window._bootInicialEnCurso = false;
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
  const fab = document.getElementById("menuFab");
  if (fab) fab.style.display = (id === "screen-app") ? "flex" : "none";
}

function mostrarPantallaLlaveEscuela() {
  window._bootInicialEnCurso = false;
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
      `${API_MAESTRA_URL}?escuela=${encodeURIComponent(idEscuela)}&origin=${origen}&_t=${Date.now()}`,
      { signal: ctrl.signal, redirect: "follow" }
    );
    const data = await res.json();
    clearTimeout(timer);
    window._bootInicialEnCurso = false;

    if (data.status === "bloqueado" && data.escuela) {
      coreStorageSet_("saas_id_escuela", data.escuela.id);
      aplicarBranding(data.escuela);
      document.getElementById("blockLogo").src = data.escuela.logo || LOGO_DEFAULT;
      document.getElementById("blockMensaje").innerText = data.mensaje || "Servicio temporalmente suspendido.";
      mostrarPantalla("screen-bloqueado");
      return;
    }

    if (data.status === "activo" && data.escuela) {
      APP.escuela = data.escuela;
      window.ESC_ACTUAL = data.escuela; // Compatibilidad con módulos auxiliares
      coreStorageSet_("saas_id_escuela", data.escuela.id);
      const nuevaUrl = `${window.location.pathname}?escuela=${encodeURIComponent(data.escuela.id)}`;
      window.history.replaceState({}, document.title, nuevaUrl);
      aplicarBranding(APP.escuela);
      mostrarPantalla("screen-login");
      return;
    }

    coreStorageRemove_("saas_id_escuela");
    toast("❌ " + (data.mensaje || "Código de institución no encontrado."));
    mostrarPantallaLlaveEscuela();
  } catch (e) {
    clearTimeout(timer);
    window._bootInicialEnCurso = false;
    toast("⚠️ Tiempo agotado o error con el servidor maestro.");
    mostrarPantallaLlaveEscuela();
  }
}

function esModoDocente_() {
  const esc = (window.APP && APP.escuela) || {};
  const id = String(esc.id || "").trim().toUpperCase();
  return id.startsWith("DOC_") || id.startsWith("PROFE_");
}
window.esModoDocente_ = esModoDocente_;

function tienePermisoAdmin_() {
  if (!window.APP || !APP.sesion || !APP.sesion.usuario) return false;
  const uRol = String(APP.sesion.usuario.rol || "").toUpperCase();
  return APP.rol === "ADMIN" || (APP.rol === "DOCENTE" && esModoDocente_() && uRol === "ADMIN");
}
window.tienePermisoAdmin_ = tienePermisoAdmin_;

function aplicarBranding(esc) {
  const safeEsc = esc || {};
  const color = safeEsc.color || "#0F2A54";
  document.documentElement.style.setProperty("--navy", color);
  const meta = document.getElementById("metaThemeColor");
  if (meta) meta.setAttribute("content", color);

  const logoSrc = safeEsc.logo || LOGO_DEFAULT;
  document.getElementById("portadaLogo").src = logoSrc;
  document.getElementById("topLogo").src = logoSrc;

  const modoDoc = String(safeEsc.id || "").trim().toUpperCase().startsWith("DOC_")
    || String(safeEsc.id || "").trim().toUpperCase().startsWith("PROFE_");

  document.getElementById("portadaTituloCorto").innerText = modoDoc
    ? "AULA 360 · " + (safeEsc.id || "DOC").replace(/_/g, " ")
    : (safeEsc.id || "PORTAL").replace(/_/g, " ") + " · 360";
  const taglineEl = document.querySelector(".pt-tagline");
  if (taglineEl) taglineEl.innerText = modoDoc ? "MI AULA, MI COMUNIDAD" : "MI ESCUELA, MI COMUNIDAD";

  // Ocultar botón de Dirección en Modo Docente (todo se maneja en un solo panel)
  const btnDir = document.querySelector('.pt-role[data-role="director"]');
  const formDir = document.getElementById("form-director");
  if (btnDir) btnDir.style.display = modoDoc ? "none" : "flex";
  if (formDir && modoDoc) formDir.style.display = "none";

  const btnDoc = document.querySelector('.pt-role[data-role="docente"] small');
  if (btnDoc) btnDoc.innerText = modoDoc ? "panel completo de tus cursos" : "con cédula / correo y PIN";

  document.getElementById("portadaNombreInst").innerText = safeEsc.nombre || "INSTITUCIÓN EDUCATIVA";
  document.getElementById("portadaSubtitulo").innerText = safeEsc.subtitulo || (modoDoc ? "Plataforma Docente de Apoyo" : "Sistema Integral de Gestión Escolar");
  document.getElementById("portadaLema").innerText = safeEsc.lema || "Conectando familias, fortaleciendo la educación.";
  document.getElementById("portadaCiudad").innerText = safeEsc.ciudad || "PARAGUAY";
  document.getElementById("footNombreEscuela").innerText = safeEsc.nombre || "Portal Educativo 360";

  document.getElementById("brandName").innerText = safeEsc.nombre || "Portal 360";
  document.getElementById("brandSub").innerText = safeEsc.ciudad || (modoDoc ? "AULA DOCENTE 360" : "PORTAL EDUCATIVO 360");
  document.title = (safeEsc.nombre || "Portal") + " — Portal 360";
}

function cambiarEscuela() {
  notifDetenerAutoRefresco_();
  limpiarEstadosModulos_();
  coreStorageRemove_("saas_id_escuela");
  window.history.replaceState({}, document.title, window.location.pathname);
  APP.escuela = null;
  APP.sesion = null;
  APP.rol = null;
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
  const token = encodeURIComponent((APP.escuela && APP.escuela.token) || "");
  if (rol === "DOCENTE" || rol === "ADMIN") {
    return `${APP.escuela.urlScript}?action=loginDocente&ci=${encodeURIComponent(ci)}&pin=${encodeURIComponent(pin)}&token=${token}&_t=${Date.now()}`;
  }
  return `${APP.escuela.urlScript}?action=loginFamilia&rol=${encodeURIComponent(rol)}&ci=${encodeURIComponent(ci)}&pin=${encodeURIComponent(pin)}&token=${token}&_t=${Date.now()}`;
}

async function loginRol(rol) {
  if (!APP.escuela || !APP.escuela.urlScript) {
    return toast("⚠️ Esta institución aún no tiene vinculada su base de datos (URL_Script_Escuela).");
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

  window._bootInicialEnCurso = false;
  mostrarPantalla("screen-loading");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_LOGIN_MS);

  try {
    const res = await fetch(construirUrlLogin_(rol, ci, pin), {
      signal: ctrl.signal,
      redirect: "follow"
    });
    const text = await res.text();
    clearTimeout(timer);

    let data;
    try {
      data = JSON.parse(text);
    } catch (parseErr) {
      toast("⚠️ Respuesta inválida del servidor de la escuela. Verifique la implementación Web App.");
      mostrarPantalla("screen-login");
      return;
    }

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

    limpiarEstadosModulos_();
    window.ESC_ACTUAL = APP.escuela;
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
    clearTimeout(timer);
    const msg = e && e.name === "AbortError"
      ? "Tiempo de espera agotado al conectar con la escuela."
      : ("Error de conexión con la base de datos de la escuela: " + (e.message || e));
    toast("⚠️ " + msg);
    mostrarPantalla("screen-login");
  }
}

function registrarAccesoEnMaster(rol, data, ciFallback) {
  try {
    if (!APP.escuela || !APP.escuela.id) return;
    const alumno = (data && data.alumno) || {};
    const ci = alumno.CI_Alumno || alumno.CI || alumno.Cedula || ciFallback || "";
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

    fetch(`${API_MAESTRA_URL}?${qs.toString()}`, { redirect: "follow" }).catch(() => {});
  } catch (e) {
    console.warn("No se pudo registrar acceso:", e);
  }
}

async function obtenerResumenAccesosEscuela() {
  if (!APP.escuela || !APP.escuela.id) return { status: "error", resumen: [] };
  const origen = encodeURIComponent(window.location.hostname);
  const res = await fetch(
    `${API_MAESTRA_URL}?accion=resumen_accesos&escuela=${encodeURIComponent(APP.escuela.id)}&origin=${origen}&_t=${Date.now()}`,
    { redirect: "follow" }
  );
  return await res.json();
}

function iniciarAppConRol(rol, data, opciones = {}) {
  const nombreRaw = (rol === "DOCENTE" || rol === "ADMIN")
    ? ((data.usuario && data.usuario.nombre) || rol)
    : ((data.alumno && data.alumno.Apellidos_Nombres) || "Estudiante");
  const nombreCorto = (rol === "DOCENTE" || rol === "ADMIN")
    ? String(nombreRaw).split(" ")[0]
    : String(nombreRaw).split(",")[0];

  const rolChip = (rol === "DOCENTE" && esModoDocente_()) ? "DOCENTE" : rol;
  const iconos = { ADMIN: "🏫 ", DOCENTE: "👩‍🏫 ", ESTUDIANTE: "🎒 ", ENCARGADO: "👨‍👩‍👧 " };
  document.getElementById("userChip").innerText = (iconos[rolChip] || "") + nombreCorto;

  const ciUsuario = (data.usuario && data.usuario.ci) || (data.alumno && data.alumno.CI_Alumno) || "";
  if (typeof notifActualizarBotonesUI_ === "function") {
    notifActualizarBotonesUI_(ciUsuario);
  }

  mostrarPantalla("screen-app");
  if (rol === "ADMIN") {
    iniciarModuloDireccion(data, opciones.vista || null);
  } else if (rol === "DOCENTE") {
    iniciarModuloDocente(data, opciones);
  } else {
    iniciarModuloFamilia(data, opciones.vista || null);
  }
}

async function recargarDatosApp(opciones = {}) {
  if (!APP.rol || !APP.escuela || !APP.escuela.urlScript) return;
  if (window._recargandoEnCurso) return;
  window._recargandoEnCurso = true;

  const silencioso = Boolean(opciones.silencioso);
  if (!silencioso) toast("🔄 Actualizando datos...");

  const rolActual = APP.rol;
  const vistaPrevia = document.querySelector(".menu-btn.active")?.dataset?.nav || null;
  const idxCursoDocPrev = (window.DOC_CTX && Number.isInteger(window.DOC_CTX.idxCurso)) ? window.DOC_CTX.idxCurso : 0;

  try {
    let data = null;
    if (APP.credenciales && APP.credenciales.ci && APP.credenciales.pin) {
      const res = await fetch(
        construirUrlLogin_(APP.rol, APP.credenciales.ci, APP.credenciales.pin),
        { redirect: "follow" }
      );
      data = await res.json();
    }

    // Abortar si el usuario cerró sesión mientras llegaba la respuesta
    if (APP.rol !== rolActual) return;

    if (data && data.status === "ok") {
      APP.sesion = data;

      if (typeof notifEvaluarSesion === "function") {
        notifEvaluarSesion(data, { silencioso: false });
      }

      if (!silencioso) {
        iniciarAppConRol(APP.rol, data, { vista: vistaPrevia, idxCurso: idxCursoDocPrev });
        toast("✅ Datos actualizados");
      }
    } else if (!silencioso) {
      toast("⚠️ " + ((data && data.mensaje) || "No se pudo actualizar en este momento."));
    }
  } catch (e) {
    if (!silencioso) toast("⚠️ No se pudo actualizar en este momento.");
  } finally {
    window._recargandoEnCurso = false;
  }
}

function logout() {
  notifDetenerAutoRefresco_();
  limpiarEstadosModulos_();
  APP.sesion = null;
  APP.rol = null;
  APP.credenciales = null;
  mostrarPantalla("screen-login");
  toast("👋 Sesión cerrada");
}

function construirNavegacion(items, callbackNavegar, vistaInicialId) {
  window._navCallback = callbackNavegar;
  window._navItems = items;

  const sidebar = document.getElementById("sidebar");
  const uNombre = (APP.rol === "ADMIN" || APP.rol === "DOCENTE")
    ? ((APP.sesion.usuario && APP.sesion.usuario.nombre) || APP.rol)
    : ((APP.sesion.alumno && APP.sesion.alumno.Apellidos_Nombres) || "Estudiante");
  const uSub = (APP.rol === "ADMIN" || APP.rol === "DOCENTE")
    ? APP.rol
    : `${(APP.sesion.alumno && APP.sesion.alumno.Grado_Curso) || ""} "${(APP.sesion.alumno && APP.sesion.alumno.Seccion) || ""}"`;

  const activaId = vistaInicialId && items.some(x => x.id === vistaInicialId)
    ? vistaInicialId
    : (items[0] ? items[0].id : "");

  sidebar.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;padding:6px 4px 12px;border-bottom:1px solid var(--border);margin-bottom:8px">
      <div class="avatar">${coreEsc_(String(uNombre).slice(0, 2).toUpperCase())}</div>
      <div style="line-height:1.15;min-width:0">
        <b style="font-size:13px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${coreEsc_(uNombre)}</b>
        <span style="font-size:11px;color:var(--muted)">${coreEsc_(uSub)}</span>
      </div>
    </div>
    <div class="menu-label">Menú Institucional</div>
    ${items.map(it => `
      <button type="button" class="menu-btn ${it.id === activaId ? "active" : ""}" data-nav="${coreEsc_(it.id)}" onclick="seleccionarMenu('${coreEsc_(it.id)}')">
        <span class="ic">${it.ic}</span>
        <span style="line-height:1.1">
          <span style="display:block">${coreEsc_(it.label)}</span>
          <span style="font-size:10.5px;color:var(--muted);font-weight:500">${coreEsc_(it.sub || "")}</span>
        </span>
      </button>
    `).join("")}
  `;

  const mnav = document.getElementById("mobileNav");
  const visibles = items.slice(0, 4);
  mnav.innerHTML = visibles.map(it => `
    <button type="button" class="mnav ${it.id === activaId ? "active" : ""}" data-nav="${coreEsc_(it.id)}" onclick="seleccionarMenu('${coreEsc_(it.id)}')">
      <i>${it.ic}</i><span>${coreEsc_(String(it.label).split(" ")[0])}</span>
    </button>
  `).join("") + `<button type="button" class="mnav" onclick="abrirMenuCompletoMovil()"><i>☰</i><span>Más</span></button>`;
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
        <button type="button" class="menu-btn" onclick="closeModal();seleccionarMenu('${coreEsc_(it.id)}')">
          <span class="ic">${it.ic}</span>
          <span><b>${coreEsc_(it.label)}</b><br><small style="color:var(--muted)">${coreEsc_(it.sub || "")}</small></span>
        </button>
      `).join("")}
    </div>
  `);
}

function crearBotonMenuFlotante() {
  if (document.getElementById("menuFab")) return;
  const b = document.createElement("button");
  b.id = "menuFab";
  b.type = "button";
  b.title = "Abrir menú completo";
  b.innerHTML = "☰";
  b.style.right = "16px";
  b.style.bottom = "82px";
  b.style.display = "none";
  b.onclick = () => {
    if (document.getElementById("screen-app").style.display !== "none") abrirMenuCompletoMovil();
  };
  document.body.appendChild(b);
}

async function apiPostEscuela(payload) {
  if (!APP.escuela || !APP.escuela.urlScript) {
    return { status: "error", mensaje: "No hay URL del script de la institución configurada." };
  }
  const bodyObj = Object.assign({}, payload || {}, { token: APP.escuela.token || "" });
  try {
    const res = await fetch(APP.escuela.urlScript, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(bodyObj)
    });
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch (e) {
      return { status: "error", mensaje: "Respuesta no JSON del servidor: " + text.slice(0, 140) };
    }
  } catch (e) {
    return { status: "error", mensaje: "Error de red al conectar con el servidor: " + (e.message || e) };
  }
}

function toast(msg) {
  const t = document.getElementById("toast");
  if (!t) return alert(msg);
  t.innerText = msg;
  t.style.display = "block";
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => { t.style.display = "none"; }, 3800);
}
window.showToast = toast;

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
