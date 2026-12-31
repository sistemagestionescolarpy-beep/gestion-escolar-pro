/**
 * NOTIFICACIONES 360 (notificaciones_360.js) — v3.5
 * Tono suave por Web Audio API + detector de nuevos Mensajes y Avisos.
 * Aislado por colegio (ID_ESCUELA), rol y usuario (CI).
 * Incluye acceso seguro a localStorage para navegadores en modo privado.
 */

window.NOTIF_360 = {
  audioCtx: null,
  cooldownMs: 4000,
  ultimaReproduccion: 0
};

function notifStorageGet_(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}

function notifStorageSet_(key, val) {
  try { localStorage.setItem(key, val); } catch (e) {}
}

function notifClaveScope_(usuarioId) {
  const esc = String((window.APP && APP.escuela && (APP.escuela.id || APP.escuela.token)) || "ESC_DEF")
    .trim()
    .toUpperCase();
  const rol = String((window.APP && APP.rol) || "ROL").trim().toUpperCase();
  const ci = String(
    usuarioId ||
    (window.APP && APP.sesion && APP.sesion.usuario && APP.sesion.usuario.ci) ||
    (window.APP && APP.sesion && APP.sesion.alumno && APP.sesion.alumno.CI_Alumno) ||
    "ANON"
  ).replace(/\D/g, "") || "ANON";
  return `${esc}__${rol}__${ci}`;
}

function notifEstaHabilitado_(usuarioId) {
  const key = "notif_sound_360_" + notifClaveScope_(usuarioId);
  const val = notifStorageGet_(key);
  return val === null ? true : val === "1";
}

function notifSetHabilitado_(activo, usuarioId) {
  const key = "notif_sound_360_" + notifClaveScope_(usuarioId);
  notifStorageSet_(key, activo ? "1" : "0");
  notifActualizarBotonesUI_(usuarioId);
  if (activo) {
    notifDesbloquearAudio_();
    notifReproducirTono_("aviso");
  }
}

function notifAlternarSonido(usuarioId) {
  const habilitado = !notifEstaHabilitado_(usuarioId);
  notifSetHabilitado_(habilitado, usuarioId);
  if (typeof toast === "function") {
    toast(habilitado ? "🔔 Tono de avisos activado" : "🔕 Tono de avisos silenciado");
  }
}

function notifDesbloquearAudio_() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!NOTIF_360.audioCtx) {
      NOTIF_360.audioCtx = new AudioCtx();
    }
    if (NOTIF_360.audioCtx.state === "suspended") {
      NOTIF_360.audioCtx.resume().catch(() => {});
    }
  } catch (e) {}
}

document.addEventListener("pointerdown", () => notifDesbloquearAudio_(), { once: true, passive: true });
document.addEventListener("keydown", () => notifDesbloquearAudio_(), { once: true, passive: true });

function notifReproducirTono_(tipo = "mensaje") {
  const ahora = Date.now();
  if (ahora - NOTIF_360.ultimaReproduccion < NOTIF_360.cooldownMs) return;
  NOTIF_360.ultimaReproduccion = ahora;

  try {
    notifDesbloquearAudio_();
    const ctx = NOTIF_360.audioCtx;
    if (!ctx) return;

    const freqs = tipo === "aviso" ? [587.33, 880] : [659.25, 783.99];
    const start = ctx.currentTime;

    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, start + i * 0.14);

      gain.gain.setValueAtTime(0.0001, start + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.08, start + i * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + i * 0.14 + 0.32);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start + i * 0.14);
      osc.stop(start + i * 0.14 + 0.35);
    });
  } catch (e) {}
}

function notifLeerVistos_(canal, usuarioId) {
  const key = `notif_seen_${canal}_360_` + notifClaveScope_(usuarioId);
  try {
    const arr = JSON.parse(notifStorageGet_(key) || "[]");
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch (e) {
    return new Set();
  }
}

function notifGuardarVistos_(canal, setIds, usuarioId) {
  const key = `notif_seen_${canal}_360_` + notifClaveScope_(usuarioId);
  const recortado = Array.from(setIds).slice(-200);
  notifStorageSet_(key, JSON.stringify(recortado));
}

function notifProcesarColeccion(canal, items, campoId, usuarioId, opciones = {}) {
  const lista = Array.isArray(items) ? items : [];
  const idsActuales = lista
    .map(it => String((it && it[campoId]) || "").trim())
    .filter(Boolean);

  const vistos = notifLeerVistos_(canal, usuarioId);
  const scopeKey = "notif_init_360_" + canal + "_" + notifClaveScope_(usuarioId);
  const yaInicializado = notifStorageGet_(scopeKey) === "1";

  if (!yaInicializado) {
    idsActuales.forEach(id => vistos.add(id));
    notifGuardarVistos_(canal, vistos, usuarioId);
    notifStorageSet_(scopeKey, "1");
    return { nuevos: 0, idsNuevos: [] };
  }

  const idsNuevos = idsActuales.filter(id => !vistos.has(id));
  if (idsNuevos.length > 0) {
    idsNuevos.forEach(id => vistos.add(id));
    notifGuardarVistos_(canal, vistos, usuarioId);

    if (notifEstaHabilitado_(usuarioId)) {
      notifReproducirTono_(canal === "avisos" ? "aviso" : "mensaje");
    }
    if (typeof opciones.onNuevo === "function") {
      opciones.onNuevo(idsNuevos.length, idsNuevos);
    }
  }

  return { nuevos: idsNuevos.length, idsNuevos };
}

function notifEvaluarSesion(data, opciones = {}) {
  if (!data || typeof data !== "object") return;
  const ciUsuario = (data.usuario && data.usuario.ci) || (data.alumno && data.alumno.CI_Alumno) || "";
  const silencioso = Boolean(opciones.silencioso);

  const avisos = Array.isArray(data.comunicados) ? data.comunicados : [];
  const mensajes = Array.isArray(data.mensajes) ? data.mensajes : [];

  notifProcesarColeccion("avisos", avisos, "ID_Aviso", ciUsuario, {
    onNuevo: (cant) => {
      if (!silencioso && typeof toast === "function") toast(`📢 ${cant} aviso(s) nuevo(s)`);
    }
  });

  notifProcesarColeccion("mensajes", mensajes, "ID_Msg", ciUsuario, {
    onNuevo: (cant) => {
      if (!silencioso && typeof toast === "function") toast(`✉️ ${cant} mensaje(s) nuevo(s)`);
    }
  });

  notifActualizarBotonesUI_(ciUsuario);
}

function notifActualizarBotonesUI_(usuarioId) {
  const activo = notifEstaHabilitado_(usuarioId);
  document.querySelectorAll(".notif-toggle-btn").forEach(btn => {
    btn.textContent = activo ? "🔔 Tono ON" : "🔕 Tono OFF";
  });
}
