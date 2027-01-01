/**
 * PORTAL ESTUDIANTES Y FAMILIAS (mod_familia.js) — v3.5 UNIFICADO
 * Combina lo mejor de las dos versiones anteriores y corrige sus bugs críticos:
 * - Boletín Oficial MEC de 7 columnas (B a H, sin Col I) coincidente con la Libreta PDF
 * - Impresión Libreta Oficial PDF con ciudad dinámica de la escuela
 * - Aporte Voluntario / ACE en modo SOLO LECTURA con mensajes motivadores
 * - Estudiante: 6 tipos de ítems interactivos (única, múltiple, doble, correspondencia,
 *   jerarquización, respuesta breve) + fotos de cuaderno con compresión automática
 * - Padre / Encargado: modo SOLO LECTURA + mensajes al docente
 * - Mejoras integradas: validación de enlaces seguros, materialTexto + materialEnlace,
 *   límite de intentos (maxIntentos), botón de confirmar lectura en Avisos
 * - Bug crítico corregido: sin doble disparo en <label>+<input> radio/checkbox
 * - Bug crítico corregido: IDs de pregunta citados como string seguro
 * - Valida respuestas {status:"ok"} en todos los POST
 */

window.FAM_EXAM = {
  respuestas: {},
  reintentando: {}
};

function famResetCtx_() {
  window.FAM_EXAM = { respuestas: {}, reintentando: {} };
  window._famCargandoBoletin = false;
  window.FAM_ETAPA_LIBRETA = "E1";
}

window.FAM_ETAPA_LIBRETA = "E1";

function famEtiquetaEtapa_(etapa) {
  if (etapa === "E1") return "1.ª Etapa";
  if (etapa === "E2") return "2.ª Etapa";
  return "1.ª y 2.ª Etapa";
}

function famRenderSelectEtapaLibreta_() {
  const et = window.FAM_ETAPA_LIBRETA || "E1";
  return `
    <select id="selEtapaLibreta" class="select" style="width:auto;min-width:170px;padding:7px 10px;font-size:12.5px;font-weight:700" onchange="famCambiarEtapaLibreta(this.value)">
      <option value="E1" ${et === "E1" ? "selected" : ""}>1.ª Etapa (E1)</option>
      <option value="E2" ${et === "E2" ? "selected" : ""}>2.ª Etapa (E2)</option>
      <option value="TODAS" ${et === "TODAS" ? "selected" : ""}>Ambas Etapas (E1 y E2)</option>
    </select>
  `;
}

async function famCambiarEtapaLibreta(etapa) {
  window.FAM_ETAPA_LIBRETA = (etapa === "E1" || etapa === "E2") ? etapa : "TODAS";
  if (window.APP && APP.sesion) {
    APP.sesion.notasOficialesMEC = { vinculado: false, cargando: true, etapa: window.FAM_ETAPA_LIBRETA, materias: [] };
  }
  const tabAct = document.querySelector(".menu-btn.active")?.dataset?.nav;
  if (tabAct === "notas") renderVistaFamilia("notas");
  await famCargarBoletinMEC_(false, window.FAM_ETAPA_LIBRETA);
}

function famIniciarReintento(idTar) {
  FAM_EXAM.reintentando[String(idTar).trim()] = true;
  FAM_EXAM.respuestas[String(idTar).trim()] = {};
  renderVistaFamilia("tareas");
}

function iniciarModuloFamilia(data, vistaInicial) {
  const esPadre = data.rolIngreso === "ENCARGADO";
  const items = [
    { id: "inicio",     ic: "🏠", label: "Inicio",                          sub: esPadre ? "Solo lectura · Encargado" : "Mi progreso" },
    { id: "tareas",     ic: "✨", label: esPadre ? "Tareas del hijo/a" : "Mis tareas", sub: esPadre ? "Solo lectura" : "Evaluaciones y entregas" },
    { id: "notas",      ic: "📊", label: esPadre ? "Calificaciones" : "Mis notas",     sub: "Planilla Oficial MEC" },
    { id: "asistencia", ic: "✅", label: esPadre ? "Asistencia" : "Mi asistencia",     sub: esPadre ? "Solo lectura" : "Registro mensual" },
    { id: "uniforme",   ic: "👕", label: "Uniforme",                        sub: esPadre ? "Solo lectura" : "Control diario" },
    ...(esPadre ? [{ id: "aporte", ic: "🤝", label: "Aporte ACE", sub: "Solo lectura · Cooperadora" }] : []),
    { id: "avisos",     ic: "📢", label: "Avisos",                          sub: "De docentes y dirección" },
    ...(esPadre ? [{ id: "mensajes", ic: "✉️", label: "Mensajes", sub: "Escribir al docente" }] : []),
    { id: "recursos",   ic: "📚", label: "Cuadernillos MEC",                sub: "Material de estudio" }
  ];
  const activa = vistaInicial && items.some(x => x.id === vistaInicial) ? vistaInicial : "inicio";
  construirNavegacion(items, renderVistaFamilia, activa);
  renderVistaFamilia(activa);
  // Cargar el Boletín Oficial MEC en segundo plano para que el login sea instantáneo
  if (data && data.notasOficialesMEC && data.notasOficialesMEC.cargando) {
    famCargarBoletinMEC_(false);
  }
}

window._famCargandoBoletin = false;

async function famCargarBoletinMEC_(forzar, etapaParam) {
  if (window._famCargandoBoletin && !etapaParam) return;
  const s = window.APP && APP.sesion;
  if (!s || !s.alumno || !APP.escuela || !APP.escuela.urlScript) return;
  const etapa = (etapaParam === "E1" || etapaParam === "E2" || etapaParam === "TODAS")
    ? etapaParam
    : (window.FAM_ETAPA_LIBRETA || "E1");
  window.FAM_ETAPA_LIBRETA = etapa;
  window._famCargandoBoletin = true;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45000);
  try {
    const al = s.alumno;
    const q = `action=getBoletinMEC&ci=${encodeURIComponent(al.CI_Alumno || "")}&grado=${encodeURIComponent(al.Grado_Curso || "")}&seccion=${encodeURIComponent(al.Seccion || "")}&turno=${encodeURIComponent(al.Turno || "")}&etapa=${encodeURIComponent(etapa)}&forzar=${forzar ? "1" : "0"}&token=${encodeURIComponent(APP.escuela.token || "")}&_t=${Date.now()}`;
    const res = await fetch(`${APP.escuela.urlScript}?${q}`, { signal: ctrl.signal, redirect: "follow" });
    const data = await res.json();
    clearTimeout(timer);
    // Ignorar respuesta vieja si el usuario cambió de etapa mientras llegaba
    if (window.FAM_ETAPA_LIBRETA !== etapa) return;
    if (data && data.status === "ok" && data.notasOficialesMEC) {
      APP.sesion.notasOficialesMEC = data.notasOficialesMEC;
      const tabAct = document.querySelector(".menu-btn.active")?.dataset?.nav;
      if (APP.rol === "ESTUDIANTE" || APP.rol === "ENCARGADO") {
        if (tabAct === "notas" || tabAct === "inicio") renderVistaFamilia(tabAct);
      }
      if (forzar) toast(`✅ Boletín (${famEtiquetaEtapa_(etapa)}) actualizado`);
    } else if (forzar) {
      toast("⚠️ " + ((data && data.mensaje) || "No se pudo leer la planilla oficial."));
    }
  } catch (e) {
    clearTimeout(timer);
    if (window.FAM_ETAPA_LIBRETA !== etapa) return;
    if (APP.sesion && APP.sesion.notasOficialesMEC && APP.sesion.notasOficialesMEC.cargando) {
      APP.sesion.notasOficialesMEC = {
        vinculado: false,
        error: e && e.name === "AbortError" ? "Tiempo de espera agotado al leer la planilla oficial." : (e.message || String(e))
      };
      const tabAct = document.querySelector(".menu-btn.active")?.dataset?.nav;
      if (tabAct === "notas") renderVistaFamilia("notas");
    }
    if (forzar) toast("⚠️ No se pudo actualizar el boletín en este momento.");
  } finally {
    window._famCargandoBoletin = false;
  }
}

function famFormatearFecha_(f) {
  if (!f) return "Sin fecha límite";
  const s = String(f).trim();
  if (s.includes("T")) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      const dd = String(d.getUTCDate()).padStart(2, "0");
      const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
      const yyyy = d.getUTCFullYear();
      return `${dd}/${mm}/${yyyy}`;
    }
  }
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return s;
}

function famNormTexto_(t) {
  return String(t == null ? "" : t).toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,;:!¡?¿"'()\[\]]/g, " ")
    .replace(/\s+/g, " ").trim();
}

function famEsc_(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/'/g, "&#39;");
}

function famUrlSegura_(url) {
  const u = String(url || "").trim();
  return /^https?:\/\//i.test(u) ? u : "";
}

function famFormatoGs_(monto) {
  const n = Number(monto || 0);
  return "Gs. " + n.toLocaleString("es-PY");
}

function famIntentosKey_(idTar) {
  const escId = (window.APP && APP.escuela && APP.escuela.id) || "ESC";
  const ci = (window.APP && APP.sesion && APP.sesion.alumno && APP.sesion.alumno.CI_Alumno) || "";
  return `intentos360_${escId}_${ci}_${String(idTar).trim()}`;
}

function famIntentosUsados_(idTar, entregas) {
  const idLimpio = String(idTar).trim();
  let localCount = 0;
  try { localCount = Number(localStorage.getItem(famIntentosKey_(idLimpio)) || 0); } catch (e) {}
  const ent = (entregas || []).find(e => String(e.ID_Tarea).trim() === idLimpio);
  let srvCount = ent ? 1 : 0;
  try {
    const r = JSON.parse(ent?.Respuestas_JSON || "{}");
    if (Number(r.__intentos || 0) > srvCount) srvCount = Number(r.__intentos);
  } catch (e) {}
  return Math.max(localCount, srvCount);
}

function famInfoMotivacionAporte_(estadoRaw) {
  const up = String(estadoRaw || "Pendiente").toUpperCase();
  if (up.includes("TOTAL")) {
    return {
      etiqueta: "Pago Total", pillCls: "pill-green",
      bg: "#F0FDF4", border: "#BBF7D0", accent: "#059669", color: "#14532D",
      icono: "🌟",
      titulo: "¡Muchas gracias por su compromiso!",
      texto: "Su aporte voluntario ACE está al día y ayuda directamente a mejorar los espacios y materiales para todos los estudiantes."
    };
  }
  if (up.includes("PARCIAL")) {
    return {
      etiqueta: "Pago Parcial", pillCls: "pill-amber",
      bg: "#FFFBEB", border: "#FDE68A", accent: "#D97706", color: "#78350F",
      icono: "💛",
      titulo: "¡Gracias por su valioso aporte!",
      texto: "Ya registramos su entrega parcial. Cuando le sea posible, podrá completar el saldo en la comisión ACE. ¡Entre todos construimos una mejor escuela!"
    };
  }
  return {
    etiqueta: "Pendiente", pillCls: "pill-red",
    bg: "#EFF6FF", border: "#BFDBFE", accent: "#1D4ED8", color: "#1E3A8A",
    icono: "🤝",
    titulo: "Aporte Voluntario ACE — Comunidad Educativa",
    texto: "Recordamos con cariño que su aporte voluntario ACE es de gran ayuda para las mejoras y actividades de nuestros niños y niñas. Cuando pueda acercarse a colaborar, será bienvenido. ¡Gracias por ser parte de nuestra comunidad!"
  };
}

function famComprimirImagen_(file, maxDim = 1400, calidad = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => resolve(e.target.result); // Fallback al original
      img.onload = () => {
        try {
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", calidad));
        } catch (err) {
          resolve(e.target.result);
        }
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function renderVistaFamilia(sec) {
  const c = document.getElementById("appContent");
  const s = APP.sesion || {};
  const al = s.alumno || {};
  const tareas = Array.isArray(s.tareas) ? s.tareas : [];
  const entregas = Array.isArray(s.entregas) ? s.entregas : [];
  const asistencia = Array.isArray(s.asistencia) ? s.asistencia : [];
  const uniforme = Array.isArray(s.uniforme) ? s.uniforme : [];
  const aporte = Array.isArray(s.aporte) ? s.aporte : [];
  const calificaciones = Array.isArray(s.calificaciones) ? s.calificaciones : [];
  const evaluaciones = Array.isArray(s.evaluaciones) ? s.evaluaciones : [];
  const comunicados = Array.isArray(s.comunicados) ? s.comunicados : [];
  const mensajes = Array.isArray(s.mensajes) ? s.mensajes : [];
  const docentesCurso = Array.isArray(s.docentesCurso) ? s.docentesCurso : [];
  const recursos = Array.isArray(s.recursos) ? s.recursos : [];
  const esPadre = s.rolIngreso === "ENCARGADO";

  if (sec === "inicio") {
    const pendientes = tareas.filter(t => !entregas.some(e => String(e.ID_Tarea).trim() === String(t.ID_Tarea).trim()));
    const presentes = asistencia.filter(a => a.Estado === "P").length;
    const cantMatOficial = (s.notasOficialesMEC && s.notasOficialesMEC.materias) ? s.notasOficialesMEC.materias.length : 0;
    const aportesPagados = aporte.filter(ap => String(ap.Estado_Aporte || "").toUpperCase().includes("TOTAL")).length;

    c.innerHTML = `
      <div class="card" style="background:linear-gradient(135deg,${esPadre ? '#166534,#059669' : 'var(--navy),var(--blue)'});color:#fff">
        <div style="font-size:18px;font-weight:800">${esPadre ? "Portal de Padres y Encargados" : "¡Hola, " + famEsc_(al.Apellidos_Nombres) + "!"}</div>
        <div style="font-size:13px;opacity:.92;margin-top:4px">
          Estudiante: <b>${famEsc_(al.Apellidos_Nombres)}</b> · ${famEsc_(al.Grado_Curso)} "${famEsc_(al.Seccion)}" — Turno ${famEsc_(al.Turno)}
        </div>
        ${esPadre ? `<div style="margin-top:8px"><span class="pill" style="background:rgba(255,255,255,.2);color:#fff;border:1px solid rgba(255,255,255,.3)">👁️ Modo Solo Lectura + Mensajes al Docente</span></div>` : ""}
      </div>

      ${esPadre ? `
        <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-left:4px solid #059669;padding:10px 14px;border-radius:10px;font-size:12.5px;color:#14532D;margin-bottom:14px">
          👪 <b>Cuenta de Familia (Solo lectura):</b> Usted puede supervisar tareas, evaluaciones, asistencia, uniforme, aporte ACE y calificaciones oficiales de su hijo/a.
        </div>
      ` : ""}

      <div class="kpis">
        <div class="kpi amber"><span>Evaluaciones / Tareas</span><b>${pendientes.length}</b><small>Pendientes de entrega</small></div>
        <div class="kpi green"><span>Asistencias</span><b>${presentes}</b><small>Días presentes</small></div>
        <div class="kpi blue"><span>Materias MEC</span><b>${cantMatOficial}</b><small>Planilla Oficial vinculada</small></div>
        ${esPadre ? `<div class="kpi navy"><span>Aporte ACE</span><b>${aportesPagados}</b><small>Cuotas al día</small></div>` : `<div class="kpi navy"><span>Avisos</span><b>${comunicados.length}</b><small>Circulares</small></div>`}
      </div>

      <div class="card">
        <div class="card-title">⚡ Accesos rápidos</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-primary" onclick="seleccionarMenu('tareas')">✨ ${esPadre ? "Supervisar tareas (" + pendientes.length + " pend.)" : "Ver evaluaciones (" + pendientes.length + ")"}</button>
          <button type="button" class="btn btn-success" onclick="seleccionarMenu('notas')">📊 Boletín Oficial MEC</button>
          ${cantMatOficial > 0 ? `<button type="button" class="btn btn-primary" onclick="famImprimirLibretaPDF()">🖨️ Imprimir Libreta MEC (PDF)</button>` : ""}
          ${esPadre ? `<button type="button" class="btn btn-amber" onclick="seleccionarMenu('aporte')">🤝 Ver Aporte ACE</button>` : ""}
          ${esPadre ? `<button type="button" class="btn btn-ghost" onclick="seleccionarMenu('mensajes')">✉️ Escribir al docente</button>` : ""}
        </div>
      </div>
    `;
  }

  if (sec === "tareas") {
    if (esPadre) {
      const bannerPadre = `
        <div class="card" style="background:#EFF6FF;border:1px solid #BFDBFE;padding:12px 16px">
          <div style="font-size:13px;font-weight:800;color:var(--navy)">👁️ Seguimiento de Tareas y Evaluaciones — Modo Solo Lectura</div>
          <div style="font-size:12px;color:#334155;margin-top:2px">
            Aquí visualiza el cumplimiento y las notas de <b>${famEsc_(al.Apellidos_Nombres)}</b>. Para realizar o entregar tareas, el estudiante debe ingresar con su propio perfil.
          </div>
        </div>
      `;

      const listaSoloLectura = tareas.map(t => {
        const idTar = String(t.ID_Tarea).trim();
        const ent = entregas.find(e => String(e.ID_Tarea).trim() === idTar);
        let cfg = {};
        try { cfg = JSON.parse(t.Consigna_Preguntas_JSON || "{}"); } catch (e) {}
        const fechaVenc = famFormatearFecha_(t.Fecha_Vencimiento);
        const pendRev = ent && String(ent.Estado_Revision || "").toUpperCase() === "PENDIENTE_REVISION";
        const cantItems = (cfg.preguntas || []).length;
        const enlaceSeguro = famUrlSegura_(cfg.materialEnlace);

        return `
          <div class="card" style="border-left:5px solid ${ent ? (pendRev ? 'var(--amber)' : 'var(--green)') : '#94A3B8'}">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px">
              <div style="flex:1;min-width:200px">
                <span style="font-size:11px;font-weight:800;color:var(--blue);text-transform:uppercase">${famEsc_(t.Materia)} · ${t.Tipo_Tarea === "INTERACTIVA" ? "Evaluación interactiva" : "Trabajo de cuaderno"}</span>
                <div class="card-title" style="margin-top:2px">${famEsc_(t.Titulo)}</div>
                <div class="card-sub" style="margin:0">
                  Fecha límite: <b>${famEsc_(fechaVenc)}</b> · Puntaje máximo: <b>${famEsc_(t.Total_Puntos)} pts</b> ${cantItems ? `· ${cantItems} ítems` : ""}
                </div>
              </div>
              <div>
                ${ent
                  ? `<span class="pill ${pendRev ? 'pill-amber' : 'pill-green'}" style="font-size:12.5px;padding:6px 12px">
                      ${pendRev ? "⏳ Entregado (en revisión docente):" : "✅ Calificado:"} ${famEsc_(ent.Puntaje_Obtenido)} / ${famEsc_(t.Total_Puntos)} pts
                    </span>`
                  : `<span class="pill pill-red" style="font-size:12px;padding:6px 12px">⏳ Pendiente de entrega</span>`}
              </div>
            </div>

            ${(cfg.consigna || cfg.materialTexto || enlaceSeguro) ? `
              <div style="background:#F8FAFC;border:1px solid var(--border);border-radius:8px;padding:10px;font-size:12.5px;margin-top:10px;color:#334155">
                ${cfg.consigna ? `<div><b>Consigna:</b> ${famEsc_(cfg.consigna)}</div>` : ""}
                ${cfg.materialTexto ? `<div style="margin-top:4px;white-space:pre-wrap">${famEsc_(cfg.materialTexto)}</div>` : ""}
                ${enlaceSeguro ? `<div style="margin-top:6px"><a href="${famEsc_(enlaceSeguro)}" target="_blank" rel="noopener noreferrer">🔗 Abrir enlace de apoyo ↗</a></div>` : ""}
              </div>
            ` : ""}

            <div style="margin-top:12px;padding-top:10px;border-top:1px dashed var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
              <span style="font-size:11.5px;color:var(--muted)">
                ${ent
                  ? `Entregado el ${famEsc_(famFormatearFecha_(ent.Fecha_Entrega))} · Solo lectura`
                  : `🔒 Solo lectura: debe resolverlo ${famEsc_(al.Apellidos_Nombres)} desde su cuenta`}
              </span>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                ${ent && famUrlSegura_(ent.Foto_URL) ? `<a href="${famEsc_(famUrlSegura_(ent.Foto_URL))}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost" style="padding:6px 10px;font-size:12px">🖼️ Ver foto enviada ↗</a>` : ""}
                <button type="button" class="btn btn-ghost" style="padding:6px 10px;font-size:12px" onclick="seleccionarMenu('mensajes')">✉️ Consultar al docente</button>
              </div>
            </div>
          </div>
        `;
      }).join("") || `<div class="card"><div class="card-title">✨ Sin tareas registradas</div><p style="color:var(--muted)">El curso aún no tiene tareas o evaluaciones asignadas.</p></div>`;

      c.innerHTML = bannerPadre + listaSoloLectura;
      return;
    }

    c.innerHTML = tareas.map(t => {
      const idTar = String(t.ID_Tarea).trim();
      const ent = entregas.find(e => String(e.ID_Tarea).trim() === idTar);
      let cfg = {};
      try { cfg = JSON.parse(t.Consigna_Preguntas_JSON || "{}"); } catch (e) {}
      const fechaVenc = famFormatearFecha_(t.Fecha_Vencimiento);
      const enlaceSeguro = famUrlSegura_(cfg.materialEnlace);
      const maxInt = Number(cfg.maxIntentos || 0);
      const usados = famIntentosUsados_(idTar, entregas);
      const agotado = maxInt > 0 && usados >= maxInt;

      const enReintento = Boolean(FAM_EXAM.reintentando && FAM_EXAM.reintentando[idTar]);
      const puedeReintentar = t.Tipo_Tarea === "INTERACTIVA" && (maxInt === 0 || usados < maxInt);

      if (ent && !enReintento) {
        const pendRev = String(ent.Estado_Revision || "").toUpperCase() === "PENDIENTE_REVISION";
        return `
          <div class="card" style="border-left:5px solid ${pendRev ? 'var(--amber)' : 'var(--green)'}">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
              <div>
                <span style="font-size:11px;font-weight:800;color:var(--blue);text-transform:uppercase;letter-spacing:.5px">${famEsc_(t.Materia)}</span>
                <div class="card-title" style="margin-top:2px">${famEsc_(t.Titulo)}</div>
                <div class="card-sub" style="margin:0">
                  Entregado el ${famEsc_(famFormatearFecha_(ent.Fecha_Entrega))} · ${pendRev ? "Esperando calificación docente" : "Calificado"}
                  ${t.Tipo_Tarea === "INTERACTIVA" ? ` · Intentos: <b>${usados}${maxInt > 0 ? "/" + maxInt : " (ilimitados)"}</b>` : ""}
                </div>
              </div>
              <div style="text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:6px">
                <span class="pill ${pendRev ? 'pill-amber' : 'pill-green'}" style="font-size:13px;padding:6px 12px">
                  ${pendRev ? '⏳ Parcial:' : '✅'} ${famEsc_(ent.Puntaje_Obtenido)} / ${famEsc_(t.Total_Puntos)} pts
                </span>
                ${puedeReintentar ? `<button type="button" class="btn btn-primary" style="padding:6px 12px;font-size:12px" onclick="famIniciarReintento('${famEsc_(idTar)}')">🔄 Nuevo intento</button>` : ""}
              </div>
            </div>
            ${ent.Foto_URL && famUrlSegura_(ent.Foto_URL) ? `<div style="margin-top:10px"><a href="${famEsc_(famUrlSegura_(ent.Foto_URL))}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">🖼️ Ver evidencia adjunta en Drive ↗</a></div>` : ""}
          </div>
        `;
      }

      if (t.Tipo_Tarea === "INTERACTIVA") {
        const pregs = Array.isArray(cfg.preguntas) ? cfg.preguntas : [];
        if (!FAM_EXAM.respuestas[idTar]) FAM_EXAM.respuestas[idTar] = {};
        const respTar = FAM_EXAM.respuestas[idTar];

        pregs.forEach(p => {
          const pid = String(p.id);
          const tipo = String(p.tipo || "").toLowerCase();
          if ((tipo === "ordenamiento" || tipo === "jerarquizacion") && !Array.isArray(respTar[pid])) {
            const itemsOrd = p.items || [];
            respTar[pid] = (Array.isArray(p.mezcla) && p.mezcla.length === itemsOrd.length)
              ? p.mezcla.slice()
              : itemsOrd.map((_, k) => k);
          }
        });

        return `
          <div class="card" style="border:1.5px solid #CBD5E1;box-shadow:0 4px 14px rgba(15,23,42,.05);padding:0;overflow:hidden;margin-bottom:18px">
            <div style="background:#F8FAFC;border-bottom:2px solid var(--navy);padding:16px 20px">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px">
                <div>
                  <div style="font-size:11px;font-weight:800;color:var(--navy);text-transform:uppercase;letter-spacing:.8px">${famEsc_((APP.escuela && APP.escuela.nombre) || "Institución Educativa")}</div>
                  <div style="font-size:18px;font-weight:800;color:#0F172A;margin-top:2px">${famEsc_(t.Materia)} — ${famEsc_(t.Titulo)}</div>
                </div>
                <div style="text-align:right">
                  <span class="pill pill-blue" style="font-size:12px">Total: ${famEsc_(t.Total_Puntos)} puntos · ${pregs.length} ítems</span>
                  <div style="font-size:11.5px;color:var(--muted);margin-top:4px">
                    Fecha límite: <b>${famEsc_(fechaVenc)}</b>${maxInt > 0 ? ` · Intentos: <b>${usados}/${maxInt}</b>` : ""}
                  </div>
                </div>
              </div>
              <div style="margin-top:10px;padding-top:10px;border-top:1px dashed #CBD5E1;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:12.5px;color:#334155">
                <span><b>Estudiante:</b> ${famEsc_(al.Apellidos_Nombres)}</span>
                <span><b>Curso:</b> ${famEsc_(al.Grado_Curso)} "${famEsc_(al.Seccion)}" · Turno ${famEsc_(al.Turno)}</span>
              </div>
            </div>

            ${(cfg.materialTexto || enlaceSeguro) ? `
              <div style="margin:14px 20px 0;padding:12px 14px;border:1px solid #BFDBFE;border-left:4px solid var(--blue);border-radius:10px;background:#F8FBFF">
                <b style="display:block;color:var(--navy);font-size:12.5px;margin-bottom:4px">📖 Material de lectura / Consigna:</b>
                ${cfg.materialTexto ? `<div style="font-size:13.5px;line-height:1.6;white-space:pre-wrap;color:#1E293B">${famEsc_(cfg.materialTexto)}</div>` : ""}
                ${enlaceSeguro ? `
                  <div style="margin-top:8px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
                    <span style="font-size:12px;color:#1E3A8A;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0"><b>🔗 Enlace:</b> ${famEsc_(enlaceSeguro)}</span>
                    <a href="${famEsc_(enlaceSeguro)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary" style="padding:5px 10px;font-size:12px">Abrir enlace ↗</a>
                  </div>
                ` : ""}
              </div>
            ` : ""}

            <div style="background:#EFF6FF;padding:8px 20px;margin-top:14px;font-size:12px;color:#1E3A8A;border-top:1px solid #DBEAFE;border-bottom:1px solid #DBEAFE">
              📌 <b>Instrucciones:</b> Lea atentamente cada ítem y seleccione, ordene o redacte su respuesta antes de pulsar <i>Finalizar y entregar evaluación</i>.
            </div>

            <div style="padding:18px 20px">
              ${pregs.map((q, idx) => famRenderPreguntaCard_(idTar, q, idx)).join("")}

              <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
                <span style="font-size:12px;color:var(--muted)">Verifique todas sus respuestas antes de enviar.</span>
                <button type="button" class="btn btn-success" style="padding:11px 22px;font-size:14px" onclick="famEnviarInteractiva('${famEsc_(idTar)}')">✅ Finalizar y entregar evaluación</button>
              </div>
            </div>
          </div>
        `;
      }

      const enlaceCuad = famUrlSegura_(cfg.materialEnlace);
      return `
        <div class="card" style="border-left:5px solid var(--blue)">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:8px">
            <div>
              <span style="font-size:11px;font-weight:800;color:var(--blue);text-transform:uppercase">${famEsc_(t.Materia)} · Trabajo de Cuaderno</span>
              <div class="card-title" style="margin-top:2px">${famEsc_(t.Titulo)}</div>
            </div>
            <span class="pill pill-amber">Vence: ${famEsc_(fechaVenc)} · ${famEsc_(t.Total_Puntos)} pts</span>
          </div>
          <div style="background:#F8FAFC;border:1px solid var(--border);border-radius:10px;padding:12px;font-size:13.5px;margin-bottom:12px;line-height:1.5">
            <b>Consigna:</b> ${famEsc_(cfg.consigna || "Realice la actividad en su cuaderno y adjunte una fotografía clara.")}
            ${enlaceCuad ? `<div style="margin-top:8px"><a href="${famEsc_(enlaceCuad)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost" style="padding:5px 10px;font-size:12px">🔗 Abrir enlace de apoyo ↗</a></div>` : ""}
          </div>
          <label style="font-size:12px;font-weight:700;display:block;margin-bottom:6px">📸 Seleccionar fotografía de la tarea realizada:</label>
          <input type="file" id="foto_${famEsc_(idTar)}" accept="image/*" capture="environment" class="input" style="margin-bottom:10px">
          <button type="button" class="btn btn-primary" onclick="famSubirFotoCuaderno('${famEsc_(idTar)}')">📤 Subir evidencia a Drive</button>
        </div>
      `;
    }).join("") || `<div class="card"><div class="card-title">✨ Sin evaluaciones ni tareas pendientes</div><p style="color:var(--muted)">No hay actividades asignadas por el momento.</p></div>`;
  }

  if (sec === "notas") {
    const mec = s.notasOficialesMEC || null;
    const h = (mec && Array.isArray(mec.headers) && mec.headers.length >= 7)
      ? mec.headers
      : ["Área o Materia", "Calificaciones", "Capacidades 70% PC", "Proyectos 30% PC", "Capacidades PT", "Proyectos PT", "Capacidades y Proyectos PT"];

    const valCelda = (v, def) => (v !== null && v !== undefined && String(v) !== "") ? famEsc_(v) : def;

    const bloqueOficialMEC = (mec && mec.cargando) ? `
      <div class="card" style="border-top:4px solid var(--navy)">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px">
          <div class="card-title" style="margin:0">🏛️ Boletín Oficial — Planilla del MEC</div>
          ${famRenderSelectEtapaLibreta_()}
        </div>
        <p style="font-size:13px;color:var(--muted);margin:6px 0 0">⏳ Cargando calificaciones de <b>${famEtiquetaEtapa_(window.FAM_ETAPA_LIBRETA)}</b> desde la planilla oficial del colegio...</p>
      </div>
    ` : (mec && mec.vinculado) ? `
      <div class="card" style="border-top:4px solid var(--navy)">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px">
          <div>
            <div class="card-title">🏛️ Boletín Oficial — Planilla del MEC</div>
            <div class="card-sub" style="margin:0">${mec.origen === "APP_MEC" ? "Calculado por <b>Motor Interno MEC (App)</b>" : `Planilla: <b>${famEsc_(mec.nombrePlanilla || "Planilla Oficial de Grado")}</b>`} · <b>${famEtiquetaEtapa_(mec.etapa || window.FAM_ETAPA_LIBRETA)}</b></div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            ${famRenderSelectEtapaLibreta_()}
            <button type="button" class="btn btn-primary" onclick="famActualizarPlanillaNotas()">🔄 Actualizar</button>
            <button type="button" class="btn btn-success" onclick="famImprimirLibretaPDF()">🖨️ Imprimir Libreta (PDF)</button>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <tr>
              <th>${famEsc_(h[0])}</th>
              <th style="text-align:center;background:#1E3A8A">${famEsc_(h[1])}</th>
              <th style="text-align:center">${famEsc_(h[2])}</th>
              <th style="text-align:center">${famEsc_(h[3])}</th>
              <th style="text-align:center">${famEsc_(h[4])}</th>
              <th style="text-align:center">${famEsc_(h[5])}</th>
              <th style="text-align:center">${famEsc_(h[6])}</th>
            </tr>
            ${(mec.materias || []).map(m => {
              const notaNum = Number(m.colC);
              const pillCalif = m.colC !== "" && m.colC != null && !isNaN(notaNum) ? (notaNum >= 2 ? "pill-green" : "pill-red") : "pill-amber";
              return `
                <tr>
                  <td><b>${famEsc_(m.materia)}</b></td>
                  <td style="text-align:center"><span class="pill ${pillCalif}" style="font-size:13.5px;font-weight:800">${valCelda(m.colC, "—")}</span></td>
                  <td style="text-align:center;font-weight:600">${valCelda(m.colD, "0")}</td>
                  <td style="text-align:center;font-weight:600">${valCelda(m.colE, "0")}</td>
                  <td style="text-align:center">${valCelda(m.colF, "0")}</td>
                  <td style="text-align:center">${valCelda(m.colG, "0")}</td>
                  <td style="text-align:center;font-weight:800;color:var(--navy)">${valCelda(m.colH, "0")}</td>
                </tr>
              `;
            }).join("") || `<tr><td colspan='7'>No se encontraron datos para la cédula <b>${famEsc_(al.CI_Alumno)}</b> en la hoja de consulta.</td></tr>`}
          </table>
        </div>

        ${mec.observacion ? `
          <div style="margin-top:10px;background:#F8FAFC;border:1px solid var(--border);border-radius:8px;padding:10px;font-size:12.5px">
            <b>Observación:</b> ${famEsc_(mec.observacion)}
          </div>
        ` : ""}
        ${!(mec.materias || []).length ? `
          <div style="margin-top:10px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;padding:10px;font-size:12px;color:#78350F">
            ℹ️ No se detectaron filas de materias en <b>${famEsc_(mec.hojaUsada || "CONSULTA ALUMNO/A")}</b>
            ${mec.celdaCI ? ` (celda de búsqueda CI: <b>${famEsc_(mec.celdaCI)}</b>)` : ""}. Verifique que la hoja tenga el encabezado <b>MATERIA</b> y la cédula <b>${famEsc_(al.CI_Alumno)}</b> cargada en la planilla oficial.
            ${mec.debugPreview ? `<pre style="margin-top:8px;padding:8px;background:#FFFFFF;border:1px solid #FDE68A;border-radius:6px;font-size:10.5px;overflow:auto;white-space:pre-wrap;color:#0F172A">${famEsc_(mec.debugPreview)}</pre>` : ""}
          </div>
        ` : ""}
      </div>
    ` : `
      <div class="card" style="background:#FFFBEB;border-color:#FDE68A">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px">
          <div class="card-title" style="color:#92400E;margin:0">🏛️ Planilla Oficial del MEC</div>
          ${famRenderSelectEtapaLibreta_()}
        </div>
        <p style="font-size:13px;color:#78350F;margin:0 0 10px 0">
          ${mec && mec.error
            ? "Detalle técnico de conexión: <b>" + famEsc_(mec.error) + "</b>"
            : "Aún no se recibió respuesta de la Planilla Oficial."}
        </p>
        <button type="button" class="btn btn-primary" onclick="famActualizarPlanillaNotas()">🔄 Actualizar desde la planilla</button>
      </div>
    `;

    const bloqueApp = `
      <div class="card">
        <div class="card-title">📱 Actividades y Evaluaciones en la App</div>
        <div class="card-sub">Registros internos cargados en la plataforma ${esPadre ? "(Solo lectura)" : ""}</div>
        <div class="table-wrap">
          <table>
            <tr><th>Materia</th><th>Actividad / Evaluación</th><th>Etapa</th><th>Logrado</th><th>Total</th></tr>
            ${calificaciones.map(n => {
              const ev = evaluaciones.find(e => String(e.ID_Eval).trim() === String(n.ID_Eval).trim()) || {};
              return `<tr><td><b>${famEsc_(ev.Materia || "—")}</b></td><td>${famEsc_(ev.Titulo_Actividad || n.ID_Eval)}</td><td>${famEsc_(ev.Etapa || "1")}</td><td><span class="pill pill-blue">${famEsc_(n.Puntos_Logrados)} pts</span></td><td>${famEsc_(ev.Total_Puntos || "—")} pts</td></tr>`;
            }).join("") || "<tr><td colspan='5'>Aún no hay evaluaciones internas registradas.</td></tr>"}
          </table>
        </div>
      </div>
    `;

    c.innerHTML = bloqueOficialMEC + bloqueApp;
  }

  if (sec === "asistencia") {
    const mapEst = {
      P: { txt: "Presente", cls: "pill-green" },
      A: { txt: "Ausente", cls: "pill-red" },
      T: { txt: "Tardía", cls: "pill-amber" },
      J: { txt: "Justificado", cls: "pill-blue" }
    };
    c.innerHTML = `
      <div class="card">
        <div class="card-title">✅ Registro de asistencia ${esPadre ? "(Solo lectura)" : ""}</div>
        ${asistencia.slice().reverse().map(a => {
          const info = mapEst[a.Estado] || { txt: a.Estado, cls: "pill-gray" };
          return `<div class="list-item"><div style="flex:1"><b>${famEsc_(famFormatearFecha_(a.Fecha))}</b><br><small style="color:var(--muted)">${famEsc_(a.Observacion || "Asistencia regular")}</small></div><span class="pill ${info.cls}">${famEsc_(info.txt)}</span></div>`;
        }).join("") || "<p style='color:var(--muted)'>Sin registros de asistencia cargados.</p>"}
      </div>
    `;
  }

  if (sec === "uniforme") {
    c.innerHTML = `
      <div class="card">
        <div class="card-title">👕 Registro diario de uniforme ${esPadre ? "(Solo lectura)" : ""}</div>
        ${uniforme.slice().reverse().map(u => `<div class="list-item"><div style="flex:1"><b>${famEsc_(famFormatearFecha_(u.Fecha))}</b>${u.Observacion ? `<br><small style="color:var(--muted)">${famEsc_(u.Observacion)}</small>` : ""}</div><span class="pill ${u.Estado_Uniforme === 'Completo' ? 'pill-green' : 'pill-amber'}">${famEsc_(u.Estado_Uniforme)}</span></div>`).join("") || "<p style='color:var(--muted)'>Sin registros de uniforme.</p>"}
      </div>
    `;
  }

  if (sec === "aporte") {
    const totalAbonado = aporte.reduce((acc, ap) => acc + (Number(ap.Monto_Gs) || 0), 0);
    const ultimoReg = aporte.length > 0 ? aporte[aporte.length - 1] : { Estado_Aporte: "Pendiente" };
    const mot = famInfoMotivacionAporte_(ultimoReg.Estado_Aporte);

    c.innerHTML = `
      <div style="background:${mot.bg};border:1px solid ${mot.border};border-left:5px solid ${mot.accent};padding:14px 16px;border-radius:14px;color:${mot.color};margin-bottom:14px">
        <div style="font-size:14.5px;font-weight:800;margin-bottom:4px">${mot.icono} ${mot.titulo}</div>
        <div style="font-size:13px;line-height:1.5">${mot.texto}</div>
        <div style="font-size:11px;opacity:.8;margin-top:6px">🔒 Consulta en modo solo lectura · Registrado por la Asociación de Cooperación Escolar (ACE)</div>
      </div>

      <div class="kpis" style="grid-template-columns:repeat(2,1fr)">
        <div class="kpi green"><span>Total Aportado Registrado</span><b>${famFormatoGs_(totalAbonado)}</b><small>Comprobantes asentados en sistema</small></div>
        <div class="kpi blue"><span>Estado Actual ACE</span><b>${mot.etiqueta}</b><small>${aporte.length} registro(s) en el año</small></div>
      </div>

      <div class="card">
        <div class="card-title">📋 Historial de Aportes Voluntarios (ACE)</div>
        <div class="table-wrap">
          <table>
            <tr>
              <th>Concepto / Etapa</th>
              <th>Fecha</th>
              <th>Estado</th>
              <th>Monto Abonado</th>
              <th>Observación / N.º Recibo</th>
            </tr>
            ${aporte.slice().reverse().map(ap => {
              const etapa = String(ap.ID_Apo || "").split("_").slice(1).join(" ") || "Aporte ACE";
              const info = famInfoMotivacionAporte_(ap.Estado_Aporte);
              return `
                <tr>
                  <td><b>${famEsc_(etapa)}</b></td>
                  <td>${famEsc_(famFormatearFecha_(ap.Fecha))}</td>
                  <td><span class="pill ${info.pillCls}">${famEsc_(ap.Estado_Aporte || info.etiqueta)}</span></td>
                  <td><b>${famFormatoGs_(ap.Monto_Gs)}</b></td>
                  <td>${famEsc_(ap.Observacion || "—")}</td>
                </tr>
              `;
            }).join("") || `<tr><td colspan='5'>Aún no se registran entregas para este estudiante. ¡Gracias por acompañar la educación de su hijo/a!</td></tr>`}
          </table>
        </div>
      </div>
    `;
  }

  if (sec === "avisos") {
    const ci = String(al.CI_Alumno || "");
    c.innerHTML = `
      <div class="card">
        <div class="card-title">📢 Avisos y circulares institucionales</div>
        ${comunicados.slice().reverse().map(av => {
          let leidos = [];
          try { leidos = JSON.parse(av.Leido_Por_JSON || "[]"); } catch (e) {}
          const ok = leidos.some(l => String(l.ci) === ci);
          return `
            <div class="list-item" style="align-items:flex-start">
              <div style="flex:1">
                <b>${famEsc_(av.Titulo)}</b> <small style="color:var(--muted)">(${famEsc_(famFormatearFecha_(av.Fecha))})</small>
                <p style="margin-top:4px;font-size:13.5px">${famEsc_(av.Mensaje)}</p>
              </div>
              ${ok ? `<span class="pill pill-green">✓ Leído</span>` : `<button type="button" class="btn btn-primary" onclick="famConfirmarAviso('${famEsc_(av.ID_Aviso)}', this)">Confirmar lectura</button>`}
            </div>
          `;
        }).join("") || "<p style='color:var(--muted)'>Sin avisos publicados.</p>"}
      </div>
    `;
  }

  if (sec === "mensajes") {
    c.innerHTML = `
      <div class="card">
        <div class="card-title">✉️ Comunicación con docentes</div>
        <select id="famDocDest" class="select" style="margin-bottom:8px">
          ${docentesCurso.map(d => `<option value="${famEsc_(d.CI_Docente)}">Docente de ${famEsc_(d.Materia)}</option>`).join("") || `<option value="">Docente del curso</option>`}
        </select>
        <input id="famMsgTxt" class="input" placeholder="Escriba su consulta o justificativo..." style="margin-bottom:8px" onkeypress="if(event.key==='Enter')famEnviarMensaje()">
        <button type="button" class="btn btn-primary" onclick="famEnviarMensaje()">📤 Enviar mensaje</button>
        <div style="margin-top:14px">
          ${mensajes.slice().reverse().map(m => `<div class="list-item"><div><b>${famEsc_(m.Remitente_Nombre)}</b> <small>(${famEsc_(m.Fecha_Hora)})</small><br>${famEsc_(m.Texto)}</div></div>`).join("") || "<small>Sin mensajes previos.</small>"}
        </div>
      </div>
    `;
  }

  if (sec === "recursos") {
    c.innerHTML = `
      <div class="card">
        <div class="card-title">📚 Cuadernillos del MEC y materiales de apoyo</div>
        ${recursos.map(r => {
          const safeUrl = famUrlSegura_(r.URL_Enlace);
          return `<div class="list-item"><div style="flex:1"><b>${famEsc_(r.Titulo)}</b><br><small>${famEsc_(r.Materia)}</small></div>${safeUrl ? `<a href="${famEsc_(safeUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">Abrir ↗</a>` : ""}</div>`;
        }).join("") || "<p style='color:var(--muted)'>No hay cuadernillos cargados aún.</p>"}
      </div>
    `;
  }
}

async function famActualizarPlanillaNotas() {
  const etapa = window.FAM_ETAPA_LIBRETA || "E1";
  toast(`⏳ Actualizando notas (${famEtiquetaEtapa_(etapa)}) desde la Planilla Oficial del MEC...`);
  await famCargarBoletinMEC_(true, etapa);
}

function famDescargarLibretaHTML_(htmlCompleto, nombreAl) {
  try {
    const et = window.FAM_ETAPA_LIBRETA || "E1";
    const blob = new Blob([htmlCompleto], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Libreta_MEC_" + et + "_" + String(nombreAl || "Estudiante").replace(/[^a-zA-Z0-9_-]+/g, "_") + ".html";
    a.click();
  } catch (e) {}
}

function famImprimirLibretaPDF() {
  const s = APP.sesion || {};
  const al = s.alumno || {};
  const mec = s.notasOficialesMEC || {};
  const materias = mec.materias || [];
  const h = (Array.isArray(mec.headers) && mec.headers.length >= 7)
    ? mec.headers
    : ["Área o Materia", "Calificaciones", "Capacidades 70% PC", "Proyectos 30% PC", "Capacidades PT", "Proyectos PT", "Capacidades y Proyectos PT"];

  if (!materias.length) {
    return toast("⚠️ No hay calificaciones cargadas para imprimir.");
  }

  const valCelda = (v, def) => (v !== null && v !== undefined && String(v) !== "") ? famEsc_(v) : def;
  const fechaHoy = new Date().toLocaleDateString("es-PY", { day: "2-digit", month: "2-digit", year: "numeric" });

  const filasHTML = materias.map((m, idx) => `
    <tr style="background:${idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC'}">
      <td style="text-align:left;font-weight:700;padding:8px 10px;border:1px solid #94A3B8">${famEsc_(m.materia)}</td>
      <td style="text-align:center;font-weight:800;font-size:14px;padding:8px;border:1px solid #94A3B8;background:#FEF9C3">${valCelda(m.colC, "—")}</td>
      <td style="text-align:center;padding:8px;border:1px solid #94A3B8">${valCelda(m.colD, "0")}</td>
      <td style="text-align:center;padding:8px;border:1px solid #94A3B8">${valCelda(m.colE, "0")}</td>
      <td style="text-align:center;padding:8px;border:1px solid #94A3B8">${valCelda(m.colF, "0")}</td>
      <td style="text-align:center;padding:8px;border:1px solid #94A3B8">${valCelda(m.colG, "0")}</td>
      <td style="text-align:center;font-weight:700;padding:8px;border:1px solid #94A3B8">${valCelda(m.colH, "0")}</td>
    </tr>
  `).join("");

  const htmlDoc = `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <title>Libreta de Calificaciones — ${famEsc_(al.Apellidos_Nombres)}</title>
      <style>
        body { font-family: Arial, Helvetica, sans-serif; color: #0F172A; margin: 24px; }
        .header { text-align: center; border-bottom: 2px solid #0F2A54; padding-bottom: 12px; margin-bottom: 16px; }
        .header h2 { margin: 0; font-size: 16px; color: #0F2A54; text-transform: uppercase; letter-spacing: 0.5px; }
        .header h1 { margin: 4px 0; font-size: 20px; color: #0F172A; }
        .header p { margin: 2px 0; font-size: 12px; color: #475569; }
        .datos { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 12.5px; }
        .datos td { padding: 6px 10px; border: 1px solid #CBD5E1; }
        .notas { width: 100%; border-collapse: collapse; font-size: 12px; }
        .notas th { background: #0F2A54; color: #FFFFFF; padding: 8px 6px; border: 1px solid #0F2A54; font-size: 11px; text-transform: uppercase; }
        .obs { margin-top: 14px; padding: 10px; border: 1px solid #94A3B8; font-size: 12px; min-height: 36px; }
        .firmas { display: flex; justify-content: space-between; margin-top: 56px; padding: 0 30px; font-size: 12px; text-align: center; }
        .firma-box { width: 220px; border-top: 1px solid #334155; padding-top: 6px; }
        .escala { margin-top: 18px; font-size: 10.5px; color: #475569; border-top: 1px dashed #CBD5E1; padding-top: 8px; }
        @media print {
          @page { size: A4 portrait; margin: 14mm; }
          .no-print { display: none !important; }
        }
      </style>
    </head>
    <body>
      <div class="no-print" style="text-align:right;margin-bottom:12px">
        <button onclick="window.print()" style="background:#059669;color:#fff;border:none;padding:10px 18px;border-radius:8px;font-weight:bold;cursor:pointer;font-size:13px">🖨️ Guardar como PDF / Imprimir ahora</button>
      </div>

      <div class="header">
        <h2>Ministerio de Educación y Ciencias — República del Paraguay</h2>
        <h1>${famEsc_((APP.escuela && APP.escuela.nombre) || "Institución Educativa")}</h1>
        <p>${famEsc_((APP.escuela && APP.escuela.ciudad) || "Paraguay")} · <b>LIBRETA OFICIAL DE CALIFICACIONES — ${famEsc_(famEtiquetaEtapa_(mec.etapa || window.FAM_ETAPA_LIBRETA).toUpperCase())}</b></p>
      </div>

      <table class="datos">
        <tr>
          <td style="width:65%"><b>Estudiante:</b> ${famEsc_(al.Apellidos_Nombres)}</td>
          <td style="width:35%"><b>C.I. N.º:</b> ${famEsc_(al.CI_Alumno)}</td>
        </tr>
        <tr>
          <td><b>Grado / Curso:</b> ${famEsc_(al.Grado_Curso)} "${famEsc_(al.Seccion)}" — Turno ${famEsc_(al.Turno)}</td>
          <td><b>Fecha de emisión:</b> ${fechaHoy}</td>
        </tr>
      </table>

      <table class="notas">
        <thead>
          <tr>
            <th style="text-align:left">${famEsc_(h[0])}</th>
            <th>${famEsc_(h[1])}</th>
            <th>${famEsc_(h[2])}</th>
            <th>${famEsc_(h[3])}</th>
            <th>${famEsc_(h[4])}</th>
            <th>${famEsc_(h[5])}</th>
            <th>${famEsc_(h[6])}</th>
          </tr>
        </thead>
        <tbody>
          ${filasHTML}
        </tbody>
      </table>

      <div class="obs">
        <b>Observaciones:</b> ${famEsc_(mec.observacion || "Sin observaciones.")}
      </div>

      <div class="firmas">
        <div class="firma-box">Firma del / de la Docente</div>
        <div class="firma-box">Sello Institucional</div>
        <div class="firma-box">Dirección</div>
      </div>

      <div class="escala">
        <b>Escala de Calificaciones MEC:</b> 1 (Insuficiente) · 2 (Aceptable) · 3 (Bueno) · 4 (Muy Bueno) · 5 (Excelente).
        Documento emitido desde el Sistema de Gestión Escolar · ${famEsc_(mec.nombrePlanilla || "")}.
      </div>

      <script>
        window.onload = function() { setTimeout(function() { window.print(); }, 300); };
      <\/script>
    </body>
    </html>
  `;

  const win = window.open("", "_blank", "width=900,height=720");
  if (!win) {
    toast("⚠️ Ventana emergente bloqueada: descargando libreta para abrir e imprimir...");
    famDescargarLibretaHTML_(htmlDoc, al.Apellidos_Nombres);
    return;
  }
  win.document.write(htmlDoc);
  win.document.close();
}

function famRenderPreguntaCard_(idTar, p, idx) {
  const pid = String(p.id);
  const tipo = String(p.tipo || "unica").toLowerCase();
  const pts = Number(p.puntos || p.pts || 1);
  const enun = String(p.q || p.enunciado || "").trim();
  const enunCap = enun ? enun.charAt(0).toUpperCase() + enun.slice(1) : "";
  const respActual = (FAM_EXAM.respuestas[idTar] || {})[pid];

  const metaTipo = {
    unica:           "🔘 Selección única",
    multiple:        "☑️ Selección múltiple",
    doble:           "⚖️ Alternativa doble",
    vf:              "⚖️ Alternativa doble",
    pareamiento:     "🔗 Correspondencia",
    correspondencia: "🔗 Correspondencia",
    ordenamiento:    "🔢 Jerarquización",
    jerarquizacion:  "🔢 Jerarquización",
    breve:           "✍️ Respuesta breve (revisa el docente)"
  }[tipo] || "📝 Ítem";

  let cuerpo = "";

  if (tipo === "unica") {
    const ops = p.opciones || [];
    cuerpo = ops.map((op, oi) => {
      const sel = respActual === oi;
      return `
        <label style="display:flex;align-items:center;gap:10px;padding:10px 12px;border:2px solid ${sel ? 'var(--blue)' : '#E2E8F0'};border-radius:10px;background:${sel ? '#EFF6FF' : '#fff'};margin-bottom:7px;cursor:pointer;font-size:13.5px;font-weight:600">
          <input type="radio" name="q_${famEsc_(idTar)}_${famEsc_(pid)}" ${sel ? "checked" : ""} onchange="famSetResp('${famEsc_(idTar)}', '${famEsc_(pid)}', ${oi})" style="accent-color:var(--blue);width:16px;height:16px">
          <span><b style="color:var(--navy)">${String.fromCharCode(65 + oi)}.</b> ${famEsc_(op)}</span>
        </label>
      `;
    }).join("");
  } else if (tipo === "multiple") {
    const ops = p.opciones || [];
    const selArr = Array.isArray(respActual) ? respActual : [];
    cuerpo = `<div style="font-size:11.5px;color:var(--blue);margin-bottom:6px">☑️ Puede marcar más de una opción correcta.</div>` +
      ops.map((op, oi) => {
        const sel = selArr.includes(oi);
        return `
          <label style="display:flex;align-items:center;gap:10px;padding:10px 12px;border:2px solid ${sel ? 'var(--blue)' : '#E2E8F0'};border-radius:10px;background:${sel ? '#EFF6FF' : '#fff'};margin-bottom:7px;cursor:pointer;font-size:13.5px;font-weight:600">
            <input type="checkbox" ${sel ? "checked" : ""} onchange="famToggleMulti('${famEsc_(idTar)}', '${famEsc_(pid)}', ${oi})" style="accent-color:var(--blue);width:16px;height:16px">
            <span><b style="color:var(--navy)">${String.fromCharCode(65 + oi)}.</b> ${famEsc_(op)}</span>
          </label>
        `;
      }).join("");
  } else if (tipo === "doble" || tipo === "vf") {
    const ops = (Array.isArray(p.opciones) && p.opciones.length === 2) ? p.opciones : ["Verdadero", "Falso"];
    cuerpo = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;max-width:420px">
        ${ops.map((op, oi) => {
          const sel = respActual === oi;
          return `
            <label style="display:flex;align-items:center;justify-content:center;gap:8px;padding:10px 12px;border:2px solid ${sel ? 'var(--blue)' : '#CBD5E1'};border-radius:10px;background:${sel ? '#EFF6FF' : '#fff'};cursor:pointer;font-size:13.5px;font-weight:700">
              <input type="radio" name="q_${famEsc_(idTar)}_${famEsc_(pid)}" ${sel ? "checked" : ""} onchange="famSetResp('${famEsc_(idTar)}', '${famEsc_(pid)}', ${oi})" style="accent-color:var(--blue)">
              <span>${oi === 0 ? "✅" : "❌"} ${famEsc_(op)}</span>
            </label>
          `;
        }).join("")}
      </div>
    `;
  } else if (tipo === "pareamiento" || tipo === "correspondencia") {
    const pares = p.pares || [];
    const derechas = pares.map(x => x.der).slice().sort();
    const dadas = Array.isArray(respActual) ? respActual : [];
    cuerpo = `<div style="font-size:11.5px;color:var(--blue);margin-bottom:8px">🔗 Seleccione la pareja que corresponde a cada elemento.</div>` +
      pares.map((par, pi) => `
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap">
          <span style="flex:1;min-width:130px;background:#fff;border:1px solid #E2E8F0;padding:8px 10px;border-radius:8px;font-weight:700;font-size:13px">${famEsc_(par.izq)}</span>
          <span style="font-weight:800;color:var(--muted)">→</span>
          <select class="select" style="flex:1;min-width:150px" onchange="famSetPar('${famEsc_(idTar)}', '${famEsc_(pid)}', ${pi}, this.value)">
            <option value="">-- Elegir pareja --</option>
            ${derechas.map(d => `<option value="${famEsc_(d)}" ${dadas[pi] === d ? "selected" : ""}>${famEsc_(d)}</option>`).join("")}
          </select>
        </div>
      `).join("");
  } else if (tipo === "ordenamiento" || tipo === "jerarquizacion") {
    const items = p.items || [];
    const orden = Array.isArray(respActual) && respActual.length === items.length ? respActual : items.map((_, k) => k);
    cuerpo = `<div style="font-size:11.5px;color:var(--blue);margin-bottom:8px">🔢 Ordene los elementos usando las flechas ↑ y ↓ (el 1.º arriba es el primero).</div>` +
      orden.map((itemIdx, pos) => `
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px">
          <span style="width:26px;height:26px;border-radius:50%;background:#DBEAFE;color:var(--navy);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px">${pos + 1}</span>
          <span style="flex:1;background:#fff;border:1px solid #E2E8F0;padding:8px 12px;border-radius:8px;font-size:13px;font-weight:600">${famEsc_(items[itemIdx])}</span>
          <button type="button" class="btn btn-ghost" style="padding:6px 10px" onclick="famMoverOrden('${famEsc_(idTar)}', '${famEsc_(pid)}', ${pos}, -1)" ${pos === 0 ? "disabled" : ""}>↑</button>
          <button type="button" class="btn btn-ghost" style="padding:6px 10px" onclick="famMoverOrden('${famEsc_(idTar)}', '${famEsc_(pid)}', ${pos}, 1)" ${pos === orden.length - 1 ? "disabled" : ""}>↓</button>
        </div>
      `).join("");
  } else {
    cuerpo = `
      <textarea class="textarea" rows="3" oninput="famSetTextoBreve('${famEsc_(idTar)}', '${famEsc_(pid)}', this.value)" placeholder="Redacte aquí su respuesta..." style="background:#fff;min-height:74px">${famEsc_(respActual || "")}</textarea>
    `;
  }

  return `
    <div id="cardQ_${famEsc_(idTar)}_${famEsc_(pid)}" style="background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:14px;padding:14px 16px;margin-bottom:14px">
      <div style="display:flex;align-items:flex-start;gap:10px;margin-bottom:4px">
        <span style="background:var(--navy);color:#fff;width:26px;min-width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800">${idx + 1}</span>
        <div style="flex:1;font-weight:800;font-size:14.5px;color:#0F172A;line-height:1.35">${famEsc_(enunCap)}</div>
      </div>
      <div style="font-size:11px;color:var(--muted);margin:0 0 10px 36px">${metaTipo} · <b>${pts} ${pts === 1 ? "pto" : "pts"}</b></div>
      <div style="margin-left:4px">${cuerpo}</div>
    </div>
  `;
}

function famEnsureRespTar_(idTar) {
  if (!FAM_EXAM.respuestas[idTar]) FAM_EXAM.respuestas[idTar] = {};
  return FAM_EXAM.respuestas[idTar];
}

function famSetResp(idTar, pid, val) {
  if (APP.sesion.rolIngreso === "ENCARGADO") return;
  famEnsureRespTar_(idTar)[String(pid)] = val;
  renderVistaFamilia("tareas");
}

function famSetTextoBreve(idTar, pid, val) {
  if (APP.sesion.rolIngreso === "ENCARGADO") return;
  famEnsureRespTar_(idTar)[String(pid)] = val;
}

function famToggleMulti(idTar, pid, oi) {
  if (APP.sesion.rolIngreso === "ENCARGADO") return;
  const r = famEnsureRespTar_(idTar);
  const kPid = String(pid);
  const arr = Array.isArray(r[kPid]) ? r[kPid].slice() : [];
  const k = arr.indexOf(oi);
  if (k >= 0) arr.splice(k, 1); else arr.push(oi);
  r[kPid] = arr.sort((a, b) => a - b);
  renderVistaFamilia("tareas");
}

function famSetPar(idTar, pid, pi, val) {
  if (APP.sesion.rolIngreso === "ENCARGADO") return;
  const r = famEnsureRespTar_(idTar);
  const kPid = String(pid);
  const arr = Array.isArray(r[kPid]) ? r[kPid].slice() : [];
  arr[pi] = val;
  r[kPid] = arr;
}

function famMoverOrden(idTar, pid, pos, dir) {
  if (APP.sesion.rolIngreso === "ENCARGADO") return;
  const r = famEnsureRespTar_(idTar);
  const kPid = String(pid);
  const arr = (r[kPid] || []).slice();
  const dest = pos + dir;
  if (dest < 0 || dest >= arr.length) return;
  const tmp = arr[pos];
  arr[pos] = arr[dest];
  arr[dest] = tmp;
  r[kPid] = arr;
  renderVistaFamilia("tareas");
}

async function famEnviarInteractiva(idTarea) {
  if (APP.sesion.rolIngreso === "ENCARGADO") {
    return toast("🔒 Solo lectura: las evaluaciones las envía únicamente el estudiante.");
  }
  const tarea = (APP.sesion.tareas || []).find(t => String(t.ID_Tarea).trim() === String(idTarea).trim());
  if (!tarea) return toast("⚠️ No se encontró la evaluación.");
  const cfg = JSON.parse(tarea.Consigna_Preguntas_JSON || "{}");
  const maxInt = Number(cfg.maxIntentos || 0);
  const usados = famIntentosUsados_(idTarea, APP.sesion.entregas || []);
  if (maxInt > 0 && usados >= maxInt) {
    return toast(`🔒 Ya alcanzó el límite de ${maxInt} intento(s) permitidos.`);
  }

  const respTar = FAM_EXAM.respuestas[String(idTarea).trim()] || {};
  let puntaje = 0;
  let tieneBreve = false;

  for (const p of (cfg.preguntas || [])) {
    const tipo = String(p.tipo || "unica").toLowerCase();
    const pts = Number(p.puntos || p.pts || 1);
    const resp = respTar[String(p.id)];

    if (tipo === "unica") {
      const corr = Array.isArray(p.correctas) ? Number(p.correctas[0]) : -1;
      if (Number(resp) === corr) puntaje += pts;
    } else if (tipo === "multiple") {
      const sel = Array.isArray(resp) ? resp.map(Number) : [];
      const ok = (p.correctas || []).map(Number);
      if (ok.length > 0) {
        const aciertos = ok.filter(i => sel.includes(i)).length;
        const errores = sel.filter(i => !ok.includes(i)).length;
        const frac = Math.max(0, (aciertos - errores) / ok.length);
        puntaje += Math.round(pts * frac * 10) / 10;
      }
    } else if (tipo === "doble" || tipo === "vf") {
      if (Number(resp) === Number(p.correcta)) puntaje += pts;
    } else if (tipo === "pareamiento" || tipo === "correspondencia") {
      const pares = p.pares || [];
      const dadas = Array.isArray(resp) ? resp : [];
      if (pares.length > 0) {
        const bien = pares.filter((par, i) => famNormTexto_(dadas[i]) === famNormTexto_(par.der)).length;
        puntaje += Math.round(pts * (bien / pares.length) * 10) / 10;
      }
    } else if (tipo === "ordenamiento" || tipo === "jerarquizacion") {
      const items = p.items || [];
      const dados = Array.isArray(resp) ? resp : [];
      if (items.length > 0) {
        const bien = items.filter((_, pos) => Number(dados[pos]) === pos).length;
        puntaje += Math.round(pts * (bien / items.length) * 10) / 10;
      }
    } else {
      tieneBreve = true;
    }
  }

  puntaje = Math.round(puntaje * 10) / 10;
  const nuevoIntento = usados + 1;
  toast("⏳ Enviando evaluación...");
  const res = await apiPostEscuela({
    action: "entregarTarea",
    id_tarea: idTarea,
    ci_alumno: APP.sesion.alumno.CI_Alumno,
    respuestas: { ...respTar, __intentos: nuevoIntento },
    puntaje_obtenido: puntaje,
    estado_revision: tieneBreve ? "PENDIENTE_REVISION" : "AUTOCORREGIDO"
  });

  if (res && res.status === "ok") {
    try { localStorage.setItem(famIntentosKey_(idTarea), String(nuevoIntento)); } catch (e) {}
    delete FAM_EXAM.respuestas[String(idTarea).trim()];
    if (FAM_EXAM.reintentando) delete FAM_EXAM.reintentando[String(idTarea).trim()];
    toast(tieneBreve
      ? `✅ Enviada (${puntaje} pts automáticos · Respuesta breve pendiente de revisión docente)`
      : `✅ Evaluación entregada · Puntaje: ${puntaje} / ${tarea.Total_Puntos} pts`);
    await recargarDatosApp();
  } else {
    toast("❌ No se pudo enviar la evaluación: " + ((res && res.mensaje) || "Intente nuevamente."));
  }
}

async function famSubirFotoCuaderno(idTarea) {
  if (APP.sesion.rolIngreso === "ENCARGADO") {
    return toast("🔒 Solo lectura: la evidencia debe subirla el estudiante desde su cuenta.");
  }
  const input = document.getElementById(`foto_${idTarea}`);
  if (!input || !input.files || !input.files[0]) return toast("Seleccione una foto de su cuaderno primero.");
  try {
    toast("⏳ Optimizando y subiendo fotografía a Google Drive...");
    const base64 = await famComprimirImagen_(input.files[0], 1400, 0.78);
    const res = await apiPostEscuela({
      action: "entregarTarea",
      id_tarea: idTarea,
      ci_alumno: APP.sesion.alumno.CI_Alumno,
      foto_url: base64,
      puntaje_obtenido: 0,
      estado_revision: "PENDIENTE_REVISION"
    });
    if (res && res.status === "ok") {
      toast("✅ Tarea enviada · Pendiente de revisión docente");
      await recargarDatosApp();
    } else {
      toast("❌ No se pudo subir la foto: " + ((res && res.mensaje) || "Intente con una imagen más liviana."));
    }
  } catch (err) {
    toast("⚠️ Error al procesar la fotografía: " + (err.message || err));
  }
}

async function famConfirmarAviso(idAviso, btn) {
  const al = APP.sesion.alumno || {};
  const res = await apiPostEscuela({
    action: "confirmarLecturaAviso",
    id_aviso: idAviso,
    ci: al.CI_Alumno,
    nombre: al.Apellidos_Nombres
  });
  if (res && res.status === "ok") {
    btn.outerHTML = `<span class="pill pill-green">✓ Leído</span>`;
    toast("✓ Lectura confirmada");
  } else {
    toast("❌ No se pudo confirmar lectura.");
  }
}

async function famEnviarMensaje() {
  const inp = document.getElementById("famMsgTxt");
  const texto = (inp ? inp.value : "").trim();
  if (!texto) return;
  const res = await apiPostEscuela({
    action: "enviarMensaje",
    ci_alumno: APP.sesion.alumno.CI_Alumno,
    remitente_rol: "ENCARGADO",
    remitente_nombre: APP.sesion.alumno.Nombre_Encargado || "Encargado de " + APP.sesion.alumno.Apellidos_Nombres,
    destinatario_ci: document.getElementById("famDocDest")?.value || "",
    texto
  });
  if (res && res.status === "ok") {
    if (inp) inp.value = "";
    toast("📤 Mensaje enviado al docente");
    await recargarDatosApp();
  } else {
    toast("❌ No se pudo enviar el mensaje: " + ((res && res.mensaje) || "Intente nuevamente."));
  }
}

window.famResetCtx_ = famResetCtx_;
