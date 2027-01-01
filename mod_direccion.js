/**
 * PORTAL DIRECCIÓN (mod_direccion.js) — v3.5
 * - Usa APP.escuela como única fuente de verdad (sin tokens ni correos hardcodeados)
 * - NO sobrescribe window.recargarDatosApp (corrige el bug que sacaba a docentes/familias)
 * - Usa construirNavegacion() para soporte completo en móvil ("Más" + botón flotante)
 * - Incluye los 11 módulos institucionales + Autodiagnóstico (Paso 6 de la Guía de Alta)
 * - Selector desplegable dinámico Ciclo → Grado/Curso
 * - Búsqueda de alumnos sin pérdida de foco y exportación CSV compatible con Excel
 * - Conecta "Accesos familias" a obtenerResumenAccesosEscuela() de saas_core.js
 */

const CATALOGO_GRADOS_360 = {
  INICIAL: ["Pre-Jardín", "Jardín", "Preescolar"],
  CICLO_1: ["1.° Grado", "2.° Grado", "3.° Grado"],
  CICLO_2: ["4.° Grado", "5.° Grado", "6.° Grado"],
  CICLO_3: ["7.° Grado", "8.° Grado", "9.° Grado"],
  MEDIO:   ["1.° Curso", "2.° Curso", "3.° Curso"]
};

const CICLOS_OPCIONES_360 = [
  "Inicial (Pre-Jardín, Jardín, Preescolar)",
  "EEB — 1.° Ciclo (1.°, 2.° y 3.° Grado)",
  "EEB — 2.° Ciclo (4.°, 5.° y 6.° Grado)",
  "EEB — 3.° Ciclo (7.°, 8.° y 9.° Grado)",
  "Nivel Medio (1.°, 2.° y 3.° Curso)"
];

window.DIR_STATE = null;

function dirResetCtx_() {
  window.DIR_STATE = null;
}

function escapeHtml360(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function dirGetEscuela_() {
  return (window.APP && APP.escuela) ? APP.escuela : {};
}

function dirGetStorageKeyPlanillas_() {
  const escId = dirGetEscuela_().id || "SIN_ESCUELA";
  return "PORTAL360_PLANILLAS_" + escId;
}

function leerPlanillasLocales360() {
  try {
    const raw = localStorage.getItem(dirGetStorageKeyPlanillas_());
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

function guardarPlanillasLocales360(lista) {
  try {
    localStorage.setItem(dirGetStorageKeyPlanillas_(), JSON.stringify(lista || []));
  } catch (_) {}
}

function obtenerGradosPermitidos360(cicloSeleccionado, rangoGrados) {
  const textoCiclo = String(cicloSeleccionado || "");
  const rango = String(rangoGrados || "1-3M").toUpperCase();

  if (textoCiclo.includes("Inicial")) return CATALOGO_GRADOS_360.INICIAL;
  if (textoCiclo.includes("1.° Ciclo")) return CATALOGO_GRADOS_360.CICLO_1;
  if (textoCiclo.includes("2.° Ciclo")) return CATALOGO_GRADOS_360.CICLO_2;
  if (textoCiclo.includes("3.° Ciclo")) return CATALOGO_GRADOS_360.CICLO_3;
  if (textoCiclo.includes("Medio") || textoCiclo.includes("Curso")) return CATALOGO_GRADOS_360.MEDIO;

  const base = [
    ...CATALOGO_GRADOS_360.CICLO_1,
    ...CATALOGO_GRADOS_360.CICLO_2,
    ...CATALOGO_GRADOS_360.CICLO_3
  ];
  if (rango.includes("M") || rango.includes("MEDIO") || rango.includes("1-3M")) {
    return [...base, ...CATALOGO_GRADOS_360.MEDIO];
  }
  return base;
}

function renderSelectorGradoCurso360(idSelect, cicloSeleccionado, rangoGrados, valorActual) {
  const grados = obtenerGradosPermitidos360(cicloSeleccionado, rangoGrados);
  const actual = String(valorActual || "");
  const opts = grados
    .map(g => `<option value="${escapeHtml360(g)}" ${g === actual ? "selected" : ""}>${escapeHtml360(g)}</option>`)
    .join("");
  return `
    <select id="${idSelect}" class="select">
      <option value="">-- Seleccione Grado o Curso --</option>
      ${opts}
    </select>
  `;
}

function extraerIdSheet360(urlOrId) {
  const txt = String(urlOrId || "").trim();
  const m = txt.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return m ? m[1] : txt;
}

function obtenerEstadoDireccion360() {
  if (!window.DIR_STATE) {
    window.DIR_STATE = {
      tab: "panel",
      planillas: leerPlanillasLocales360(),
      alumnos: [],
      docentes: [],
      accesosFamilias: null,
      filtroAlumno: "",
      cargando: false,
      ultimoErrorSync: "",
      diagnostico: null
    };
  }
  return window.DIR_STATE;
}

function dirItemsMenu_() {
  return [
    { id: "panel",           ic: "📊", label: "Panel general",        sub: "Vista integral" },
    { id: "resumen_mec",     ic: "📈", label: "Resumen MEC (1–5)",    sub: "Aprobados por materia" },
    { id: "cursos",          ic: "📑", label: "Cursos y planillas",   sub: "Exigencia % y Sheets" },
    { id: "docentes",        ic: "👩‍🏫", label: "Docentes",             sub: "Plantel y cátedras" },
    { id: "alumnos",         ic: "👥", label: "Alumnos",              sub: "Padrón / exportar" },
    { id: "familias",        ic: "👁️", label: "Accesos familias",     sub: "Ingresos a la app" },
    { id: "auditoria",       ic: "🕵️", label: "Auditoría notas",      sub: "Cambios por docente" },
    { id: "uniforme",        ic: "👕", label: "Uniforme",             sub: "Control diario (sin duplicar)" },
    { id: "aporte",          ic: "🤝", label: "Aporte ACE",           sub: "Cobro y control" },
    { id: "movimientos",     ic: "🎓", label: "Movimientos",          sub: "Altas y bajas" },
    { id: "comunicados_doc", ic: "📢", label: "Comunicados docentes", sub: "Con acuse de lectura" },
    { id: "avisos_fam",      ic: "📣", label: "Avisos a familias",    sub: "Comunicados generales" },
    { id: "diagnostico",     ic: "🩺", label: "Autodiagnóstico",      sub: "Estado de conexión" }
  ];
}

function iniciarModuloDireccion(data, tabInicial) {
  const st = obtenerEstadoDireccion360();
  if (data && typeof data === "object") {
    if (Array.isArray(data.docentes)) st.docentes = data.docentes;
    if (Array.isArray(data.alumnos)) st.alumnos = data.alumnos;
    if (Array.isArray(data.planillas) && data.planillas.length) {
      st.planillas = data.planillas;
      guardarPlanillasLocales360(st.planillas);
    }
  }

  const vista = tabInicial || st.tab || "panel";
  st.tab = vista;
  const items = dirItemsMenu_();
  construirNavegacion(items, (sec) => renderDireccion(document.getElementById("appContent"), sec), vista);
  renderDireccion(document.getElementById("appContent"), vista);
  sincronizarResumenDireccion360({ silencioso: true });
  return true;
}

function dirPuedeAdmin_() {
  if (typeof window.tienePermisoAdmin_ === "function") return window.tienePermisoAdmin_();
  return Boolean(window.APP && APP.rol === "ADMIN");
}

function dirEnVistaAdminActiva_() {
  if (window.APP && APP.rol === "ADMIN") return true;
  const nav = document.querySelector(".menu-btn.active")?.dataset?.nav || "";
  return nav.startsWith("dir_");
}

async function sincronizarResumenDireccion360(opciones = {}) {
  const esc = dirGetEscuela_();
  if (!esc.urlScript || !dirPuedeAdmin_()) return { ok: false, mensaje: "Sin URL del script configurada." };

  const st = obtenerEstadoDireccion360();
  if (st.cargando) return { ok: false, mensaje: "Sincronización en curso." };
  st.cargando = true;
  st.ultimoErrorSync = "";
  const silencioso = Boolean(opciones.silencioso);
  if (!silencioso) toast("⏳ Sincronizando datos de administración...");

  try {
    const sep = esc.urlScript.includes("?") ? "&" : "?";
    const url = `${esc.urlScript}${sep}action=getResumenDireccion&token=${encodeURIComponent(esc.token || "")}&_t=${Date.now()}`;
    const res = await fetch(url, { redirect: "follow" });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      st.ultimoErrorSync = "El servidor no devolvió JSON válido.";
      if (!silencioso) toast("⚠️ " + st.ultimoErrorSync);
      return { ok: false, mensaje: st.ultimoErrorSync };
    }

    // No sobrescribir UI si el usuario cambió de rol o cerró sesión
    if (!dirPuedeAdmin_()) return { ok: false, mensaje: "Sesión cambiada." };

    if (data && data.status === "ok") {
      if (Array.isArray(data.alumnos)) st.alumnos = data.alumnos;
      if (Array.isArray(data.docentes)) st.docentes = data.docentes;
      if (Array.isArray(data.planillas)) {
        st.planillas = data.planillas;
        guardarPlanillasLocales360(st.planillas);
      }
      if (Array.isArray(data.auditoria)) st.auditoria = data.auditoria;
      if (Array.isArray(data.uniforme)) st.uniforme = data.uniforme;
      if (Array.isArray(data.aporte)) st.aporte = data.aporte;
      if (Array.isArray(data.movimientos)) st.movimientos = data.movimientos;
      if (Array.isArray(data.comunicados)) st.comunicados = data.comunicados;

      if (dirEnVistaAdminActiva_()) {
        renderDireccion(document.getElementById("appContent"), st.tab);
      }
      if (!silencioso) toast("✅ Padrón y datos sincronizados");
      return { ok: true, data };
    }

    st.ultimoErrorSync = (data && data.mensaje) || "El backend no devolvió status ok para getResumenDireccion.";
    if (!silencioso) toast("⚠️ " + st.ultimoErrorSync);
    return { ok: false, mensaje: st.ultimoErrorSync };
  } catch (err) {
    st.ultimoErrorSync = err.message || String(err);
    if (!silencioso) toast("⚠️ Error al sincronizar: " + st.ultimoErrorSync);
    return { ok: false, mensaje: st.ultimoErrorSync };
  } finally {
    st.cargando = false;
  }
}

function renderDireccion(container, tabName) {
  const st = obtenerEstadoDireccion360();
  if (tabName) st.tab = tabName;
  const target = (container && container.nodeType === 1) ? container : document.getElementById("appContent");
  if (!target) return;

  if (st.tab === "resumen_mec") {
    renderResumenMEC360(target);
    return;
  }
  if (st.tab === "cursos" || st.tab === "planillas") {
    renderCursosYPlanillas360(target);
    return;
  }
  if (st.tab === "alumnos") {
    renderAlumnosDireccion360(target);
    return;
  }
  if (st.tab === "docentes") {
    renderDocentesDireccion360(target);
    return;
  }
  if (st.tab === "familias") {
    renderAccesosFamilias360(target);
    return;
  }
  if (st.tab === "diagnostico") {
    renderAutodiagnostico360(target);
    return;
  }
  if (["auditoria", "uniforme", "aporte", "movimientos", "comunicados_doc", "avisos_fam"].includes(st.tab)) {
    renderModuloSecundarioDireccion360(target, st.tab);
    return;
  }

  renderPanelDireccion360(target);
}

function renderPanelDireccion360(container) {
  const st = obtenerEstadoDireccion360();
  const esc = dirGetEscuela_();
  container.innerHTML = `
    <div class="kpis">
      <div class="kpi blue"><span>Institución</span><b>${escapeHtml360(esc.id || "—")}</b><small>${escapeHtml360(esc.nombre || "")}</small></div>
      <div class="kpi green"><span>Planillas vinculadas</span><b>${st.planillas.length}</b><small>Hojas oficiales</small></div>
      <div class="kpi amber"><span>Estudiantes</span><b>${st.alumnos.length}</b><small>Padrón cargado</small></div>
      <div class="kpi navy"><span>Docentes</span><b>${st.docentes.length}</b><small>Plantel activo</small></div>
    </div>
    ${st.ultimoErrorSync ? `<div class="mini-alert mini-alert-red">⚠️ Último aviso de sincronización: <b>${escapeHtml360(st.ultimoErrorSync)}</b></div>` : ""}
    <div class="card">
      <div class="card-title">🏫 Panel General de Dirección</div>
      <div class="card-sub">Vincule las planillas oficiales por ciclo, grado y turno para habilitar el padrón y las cátedras.</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button type="button" class="btn btn-primary" onclick="seleccionarMenu('cursos')">📑 Ir a Cursos y planillas</button>
        <button type="button" class="btn btn-ghost" onclick="seleccionarMenu('alumnos')">👥 Ver Alumnos</button>
        <button type="button" class="btn btn-ghost" onclick="seleccionarMenu('familias')">👁️ Accesos familias</button>
        <button type="button" class="btn btn-ghost" onclick="seleccionarMenu('diagnostico')">🩺 Autodiagnóstico</button>
        <button type="button" class="btn btn-ghost" onclick="sincronizarResumenDireccion360()">🔄 Sincronizar padrón</button>
      </div>
    </div>
  `;
}

function renderCursosYPlanillas360(container) {
  const st = obtenerEstadoDireccion360();
  const esc = dirGetEscuela_();
  const rango = esc.rangoGrados || "1-3M";
  const turnos = Array.isArray(esc.turnos) && esc.turnos.length
    ? esc.turnos
    : (typeof esc.turnos === "string" && esc.turnos.trim()
        ? esc.turnos.split(",").map(s => s.trim()).filter(Boolean)
        : ["Mañana", "Tarde"]);
  const cicloDefault = CICLOS_OPCIONES_360[2];

  container.innerHTML = `
    <div class="card">
      <div class="card-title">📑 Vincular Planilla Oficial de Grado (Todos los Ciclos y Niveles)</div>
      <div class="card-sub">Seleccione ciclo, grado o curso, sección y turno sin errores de escritura.</div>

      <div class="grid2" style="margin-bottom:10px">
        <select id="selCicloVinc" class="select" onchange="onCambioCicloVinculacion360()">
          ${CICLOS_OPCIONES_360.map(c => `<option value="${escapeHtml360(c)}" ${c === cicloDefault ? "selected" : ""}>${escapeHtml360(c)}</option>`).join("")}
        </select>
        <div id="wrapGradoCursoVinc">
          ${renderSelectorGradoCurso360("selGradoCursoVinc", cicloDefault, rango, "")}
        </div>
      </div>

      <div class="grid2" style="margin-bottom:10px">
        <select id="selSeccionVinc" class="select">
          <option value="A">A</option>
          <option value="B">B</option>
          <option value="C">C</option>
          <option value="Única">Única</option>
        </select>
        <select id="selTurnoVinc" class="select">
          ${turnos.map(t => `<option value="${escapeHtml360(t)}">${escapeHtml360(t)}</option>`).join("")}
        </select>
      </div>

      <div class="grid2" style="margin-bottom:10px">
        <input id="inpHojaNominaVinc" class="input" placeholder="Hoja nómina (dejar vacío para detectar sola)">
        <select id="selDocenteTitularVinc" class="select">
          <option value="">-- Docente titular opcional para cargar materias --</option>
          ${st.docentes.map(d => `<option value="${escapeHtml360(d.ci || d.CI_Docente || "")}">${escapeHtml360(d.nombre || d.Nombre_Completo || d.ci || d.CI_Docente || "Docente")}</option>`).join("")}
        </select>
      </div>

      <input id="inpUrlSheetVinc" class="input" placeholder="Pegue aquí el enlace o ID de Google Sheets" style="margin-bottom:12px">

      <button id="btnVincularPlanilla360" type="button" class="btn btn-primary" onclick="vincularPlanillaOficial360()">
        🔗 Vincular, detectar materias y estirar alumnos
      </button>
    </div>

    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
        <div>
          <div class="card-title" style="margin:0">⚖️ Exigencia (%) por Grado y Materia (Motor Interno MEC)</div>
          <div class="card-sub" style="margin:0">Configure el % mínimo de aprobación en Capacidades (ej. 60, 70, 75 u 80%). Las planillas externas de Google Sheets ahora son opcionales.</div>
        </div>
        <button type="button" class="btn btn-ghost" onclick="dirCargarExigencias_()">🔄 Cargar materias</button>
      </div>
      <div id="boxExigenciasDir360"><small style="color:var(--muted)">⏳ Cargando configuración de exigencias...</small></div>
    </div>

    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
        <div class="card-title" style="margin:0">✅ Planillas oficiales conectadas (opcional)</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-success" onclick="importarAlumnosDesdePlanillas360()">📥 Importar alumnos de todas</button>
          <button type="button" class="btn btn-ghost" onclick="sincronizarResumenDireccion360()">🔄 Actualizar desde servidor</button>
        </div>
      </div>
      <div id="listaPlanillasConectadas360">${renderListaPlanillas360(st.planillas)}</div>
    </div>
  `;
  dirCargarExigencias_();
}

async function dirCargarExigencias_() {
  const box = document.getElementById("boxExigenciasDir360");
  const esc = dirGetEscuela_();
  if (!box || !esc.urlScript) return;
  try {
    const sep = esc.urlScript.includes("?") ? "&" : "?";
    const res = await fetch(`${esc.urlScript}${sep}action=getConfigExigencias&token=${encodeURIComponent(esc.token || "")}&_t=${Date.now()}`, { redirect: "follow" });
    const data = await res.json();
    if (!data || data.status !== "ok" || !(data.materias || []).length) {
      box.innerHTML = `<div class="mini-alert mini-alert-blue">Sin materias registradas en <b>CONFIG_MATERIAS</b> todavía.</div>`;
      return;
    }
    box.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Grado/Curso</th><th>Sección</th><th>Turno</th><th>Materia</th><th style="width:120px;text-align:center">Exigencia (%)</th><th style="width:100px"></th></tr></thead>
          <tbody>
            ${data.materias.map((m, i) => `
              <tr>
                <td>${escapeHtml360(m.grado)}</td>
                <td>${escapeHtml360(m.seccion)}</td>
                <td>${escapeHtml360(m.turno)}</td>
                <td><b>${escapeHtml360(m.materia)}</b></td>
                <td style="text-align:center"><input id="inpExig_${i}" type="number" min="1" max="100" class="input" value="${escapeHtml360(m.exigenciaPct)}" style="text-align:center;padding:6px"></td>
                <td style="text-align:center"><button type="button" class="btn btn-primary" style="padding:6px 10px;font-size:12px" onclick="dirGuardarExigencia_(${i}, '${escapeHtml360(m.grado)}', '${escapeHtml360(m.seccion)}', '${escapeHtml360(m.turno)}', '${escapeHtml360(m.materia)}')">Guardar</button></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  } catch (e) {
    box.innerHTML = `<div class="mini-alert mini-alert-red">Error al cargar exigencias: ${escapeHtml360(e.message || e)}</div>`;
  }
}

async function dirGuardarExigencia_(idx, grado, seccion, turno, materia) {
  const val = Number(document.getElementById(`inpExig_${idx}`)?.value || 70);
  if (!val || val < 1 || val > 100) return toast("⚠️ Ingrese un porcentaje entre 1 y 100.");
  const res = await apiPostEscuela({ action: "guardarExigenciaMateria", grado, seccion, turno, materia, exigencia: val });
  if (res && res.status === "ok") {
    toast(`✅ Exigencia de ${materia} actualizada a ${res.exigenciaPct}%`);
  } else {
    toast("❌ " + ((res && res.mensaje) || "No se pudo guardar."));
  }
}

async function renderResumenMEC360(container, etapaOpt) {
  const etapa = etapaOpt || (window.DIR_STATE && window.DIR_STATE.etapaResumen) || "E1";
  if (window.DIR_STATE) window.DIR_STATE.etapaResumen = etapa;
  container.innerHTML = `
    <div class="card" style="border-top:4px solid var(--navy)">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
        <div>
          <div class="card-title" style="margin:0">📈 Resumen General de Calificaciones MEC (1–5)</div>
          <div class="card-sub" style="margin:0">Reemplaza la pestaña <b>RESUMEN</b> sin límite de fila 27 — cuenta a todos los estudiantes activos.</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <select id="selEtapaResumenMEC" class="select" style="width:auto;min-width:140px;padding:7px 10px;font-size:12.5px;font-weight:700" onchange="renderResumenMEC360(document.getElementById('appContent'), this.value)">
            <option value="E1" ${etapa === "E1" ? "selected" : ""}>1.ª Etapa (E1)</option>
            <option value="E2" ${etapa === "E2" ? "selected" : ""}>2.ª Etapa (E2)</option>
          </select>
          <button type="button" class="btn btn-ghost" onclick="renderResumenMEC360(document.getElementById('appContent'), '${etapa}')">🔄 Actualizar</button>
          <button type="button" class="btn btn-success" onclick="dirExportarResumenMECCSV_()">📥 Excel</button>
        </div>
      </div>
      <div id="boxResumenMEC360"><small style="color:var(--muted)">⏳ Calculando resumen institucional...</small></div>
    </div>
  `;
  const box = document.getElementById("boxResumenMEC360");
  const esc = dirGetEscuela_();
  try {
    const sep = esc.urlScript.includes("?") ? "&" : "?";
    const res = await fetch(`${esc.urlScript}${sep}action=getResumenInstitucionalMEC&etapa=${encodeURIComponent(etapa)}&token=${encodeURIComponent(esc.token || "")}&_t=${Date.now()}`, { redirect: "follow" });
    const data = await res.json();
    if (!data || data.status !== "ok") {
      box.innerHTML = `<div class="mini-alert mini-alert-red">${escapeHtml360((data && data.mensaje) || "No se pudo obtener el resumen.")}</div>`;
      return;
    }
    window.DIR_RESUMEN_MEC_CACHE = data;
    const filas = data.filas || [];
    if (!filas.length) {
      box.innerHTML = `<div class="mini-alert mini-alert-blue">Sin materias registradas en <b>CONFIG_MATERIAS</b>.</div>`;
      return;
    }
    box.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Materia</th><th>Grado/Secc./Turno</th><th style="text-align:center">Exig.</th><th style="text-align:center">1</th><th style="text-align:center">2</th><th style="text-align:center">3</th><th style="text-align:center">4</th><th style="text-align:center">5</th><th style="text-align:center">Aprob. (2–5)</th><th style="text-align:center">Sin eval.</th><th style="text-align:center">Total</th></tr></thead>
          <tbody>
            ${filas.map(f => `
              <tr>
                <td><b>${escapeHtml360(f.materia)}</b></td>
                <td>${escapeHtml360(f.grado)} "${escapeHtml360(f.seccion)}" (${escapeHtml360(f.turno)})</td>
                <td style="text-align:center">${f.exigenciaPct}%</td>
                <td style="text-align:center;color:${f.n1 > 0 ? '#991B1B' : '#64748B'}"><b>${f.n1}</b></td>
                <td style="text-align:center">${f.n2}</td>
                <td style="text-align:center">${f.n3}</td>
                <td style="text-align:center">${f.n4}</td>
                <td style="text-align:center"><b>${f.n5}</b></td>
                <td style="text-align:center"><span class="pill pill-green">${f.aprobados}</span></td>
                <td style="text-align:center">${f.sinEvaluar}</td>
                <td style="text-align:center"><b>${f.total}</b></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  } catch (e) {
    box.innerHTML = `<div class="mini-alert mini-alert-red">Error: ${escapeHtml360(e.message || e)}</div>`;
  }
}

function dirExportarResumenMECCSV_() {
  const d = window.DIR_RESUMEN_MEC_CACHE;
  if (!d || !(d.filas || []).length) return toast("⚠️ No hay resumen para exportar.");
  const rows = [["Materia", "Grado", "Seccion", "Turno", "Exigencia%", "1", "2", "3", "4", "5", "Aprobados_2_5", "SinEvaluar", "Total"]]
    .concat(d.filas.map(f => [f.materia, f.grado, f.seccion, f.turno, f.exigenciaPct, f.n1, f.n2, f.n3, f.n4, f.n5, f.aprobados, f.sinEvaluar, f.total]));
  descargarExcelCSV(`Resumen_MEC_${d.etapa}.csv`, rows);
}

function onCambioCicloVinculacion360() {
  const ciclo = (document.getElementById("selCicloVinc") || {}).value || "";
  const wrap = document.getElementById("wrapGradoCursoVinc");
  const rango = dirGetEscuela_().rangoGrados || "1-3M";
  if (wrap) {
    wrap.innerHTML = renderSelectorGradoCurso360("selGradoCursoVinc", ciclo, rango, "");
  }
}

function renderListaPlanillas360(lista) {
  if (!lista || !lista.length) {
    return `<div class="card-sub" style="margin:0">Ninguna planilla oficial vinculada todavía.</div>`;
  }
  return lista.map((p, idx) => `
    <div class="list-item">
      <div class="avatar">📄</div>
      <div style="flex:1;min-width:200px">
        <b>${escapeHtml360(p.gradoCurso || p.Grado_Curso || "")} · Sección ${escapeHtml360(p.seccion || p.Seccion || "")} (${escapeHtml360(p.turno || p.Turno || "")})</b>
        <div style="font-size:12px;color:var(--muted)">ID: ${escapeHtml360(p.sheetId || p.ID_Sheet || "")}${(p.hoja || p.Hoja_Nomina) ? " · Hoja: " + escapeHtml360(p.hoja || p.Hoja_Nomina) : ""}</div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" class="btn btn-success" style="padding:7px 11px;font-size:12px" onclick="importarAlumnosDesdePlanillas360(${idx})">📥 Importar alumnos</button>
        <button type="button" class="btn btn-ghost" style="padding:7px 11px;font-size:12px" onclick="eliminarPlanilla360(${idx})">Quitar de vista</button>
      </div>
    </div>
  `).join("");
}

async function vincularPlanillaOficial360() {
  const st = obtenerEstadoDireccion360();
  const ciclo = (document.getElementById("selCicloVinc") || {}).value || "";
  const gradoCurso = (document.getElementById("selGradoCursoVinc") || {}).value || "";
  const seccion = (document.getElementById("selSeccionVinc") || {}).value || "A";
  const turno = (document.getElementById("selTurnoVinc") || {}).value || "Mañana";
  const hoja = ((document.getElementById("inpHojaNominaVinc") || {}).value || "").trim();
  const docenteCi = (document.getElementById("selDocenteTitularVinc") || {}).value || "";
  const rawSheet = ((document.getElementById("inpUrlSheetVinc") || {}).value || "").trim();
  const sheetId = extraerIdSheet360(rawSheet);

  if (!gradoCurso) return toast("⚠️ Seleccione un Grado o Curso.");
  if (!sheetId) return toast("⚠️ Ingrese el enlace o ID de Google Sheets.");

  const btn = document.getElementById("btnVincularPlanilla360");
  if (btn) btn.disabled = true;

  const registro = {
    ciclo,
    gradoCurso,
    seccion,
    turno,
    hoja,
    docenteCi,
    sheetId,
    actualizado: new Date().toISOString()
  };

  toast("⏳ Vinculando planilla en el servidor del colegio...");
  const res = await apiPostEscuela(Object.assign({ action: "vincularPlanilla" }, registro));

  if (btn) btn.disabled = false;

  if (res && res.status === "ok") {
    const idxExistente = st.planillas.findIndex(
      x => (x.gradoCurso || x.Grado_Curso) === gradoCurso && (x.seccion || x.Seccion) === seccion && (x.turno || x.Turno) === turno
    );
    if (idxExistente >= 0) st.planillas[idxExistente] = registro;
    else st.planillas.push(registro);
    guardarPlanillasLocales360(st.planillas);

    const listaEl = document.getElementById("listaPlanillasConectadas360");
    if (listaEl) listaEl.innerHTML = renderListaPlanillas360(st.planillas);
    toast("✅ " + (res.mensaje || `Planilla vinculada: ${gradoCurso} (${turno})`));
    sincronizarResumenDireccion360({ silencioso: true });
  } else {
    toast("❌ No se pudo vincular en Drive: " + ((res && res.mensaje) || "Verifique permisos de Editor en la planilla y el backend."));
  }
}

async function eliminarPlanilla360(idx) {
  const st = obtenerEstadoDireccion360();
  const item = st.planillas[idx];
  if (!item) return;
  if (!confirm(`¿Desvincular la planilla de ${item.gradoCurso || ""} "${item.seccion || ""}" (${item.turno || ""})?`)) return;

  const res = await apiPostEscuela({
    action: "eliminarPlanilla",
    gradoCurso: item.gradoCurso || item.Grado_Curso || "",
    seccion: item.seccion || item.Seccion || "",
    turno: item.turno || item.Turno || ""
  });

  if (res && res.status === "ok") {
    st.planillas = Array.isArray(res.planillas) ? res.planillas : st.planillas.filter((_, i) => i !== idx);
    guardarPlanillasLocales360(st.planillas);
    const listaEl = document.getElementById("listaPlanillasConectadas360");
    if (listaEl) listaEl.innerHTML = renderListaPlanillas360(st.planillas);
    toast("🗑️ Planilla desvinculada");
  } else {
    toast("❌ No se pudo desvincular: " + ((res && res.mensaje) || "Intente nuevamente."));
  }
}

function dirFiltrarAlumnosLista_() {
  const st = obtenerEstadoDireccion360();
  const filtro = String(st.filtroAlumno || "").toLowerCase().trim();
  return (st.alumnos || []).filter(a => !filtro || JSON.stringify(a).toLowerCase().includes(filtro));
}

function dirActualizarTablaAlumnosDom_() {
  const filtrados = dirFiltrarAlumnosLista_();
  const cnt = document.getElementById("dirAlumnosCount");
  if (cnt) cnt.textContent = `${filtrados.length} registros totales`;
  const wrap = document.getElementById("dirAlumnosTablaWrap");
  if (!wrap) return;
  if (!filtrados.length) {
    wrap.innerHTML = `<div class="mini-alert mini-alert-blue">No hay estudiantes para mostrar. Verifique la pestaña <b>ALUMNOS</b> en la planilla oficial y pulse <b>Sincronizar</b>.</div>`;
    return;
  }
  wrap.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>CI</th><th>Apellidos y Nombres</th><th>Grado/Curso</th><th>Sección</th><th>Turno</th><th style="text-align:center;width:110px">Acción</th></tr></thead>
        <tbody>
          ${filtrados.map(a => {
            const ci = String(a.ci || a.CI_Alumno || "").trim();
            const nom = String(a.nombre || a.Apellidos_Nombres || "").trim();
            return `
            <tr>
              <td>${escapeHtml360(ci)}</td>
              <td><b>${escapeHtml360(nom)}</b></td>
              <td>${escapeHtml360(a.grado || a.Grado_Curso || "")}</td>
              <td>${escapeHtml360(a.seccion || a.Seccion || "")}</td>
              <td>${escapeHtml360(a.turno || a.Turno || "")}</td>
              <td style="text-align:center">
                <button type="button" class="btn btn-ghost" style="padding:5px 9px;font-size:11.5px;color:#B91C1C" onclick="dirAbrirModalQuitarAlumno('${escapeHtml360(ci)}')">🗑️ Quitar</button>
              </td>
            </tr>
          `;
          }).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function dirAbrirModalQuitarAlumno(ci) {
  const st = obtenerEstadoDireccion360();
  const al = (st.alumnos || []).find(a => String(a.ci || a.CI_Alumno || "").replace(/\D/g, "") === String(ci).replace(/\D/g, ""));
  if (!al) return;
  const nom = al.nombre || al.Apellidos_Nombres || ci;
  openModal(`
    <h3 style="color:var(--navy);margin-bottom:6px">Quitar estudiante de la app</h3>
    <p style="font-size:13px;color:#334155;margin-bottom:10px">
      Estudiante: <b>${escapeHtml360(nom)}</b> (C.I.: <b>${escapeHtml360(ci)}</b>)
    </p>
    <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Motivo (queda guardado en Movimientos)</label>
    <input id="inpMotivoBajaDir" class="input" value="Eliminado de planilla oficial MEC" style="margin:6px 0 12px">
    <div style="display:grid;gap:8px">
      <button type="button" class="btn btn-amber" style="justify-content:center" onclick="dirConfirmarQuitarAlumnos(['${escapeHtml360(ci)}'], 'BAJA', document.getElementById('inpMotivoBajaDir').value)">🟡 Dar de baja (INACTIVO — Recomendado, conserva historial)</button>
      <button type="button" class="btn btn-danger" style="justify-content:center" onclick="dirConfirmarQuitarAlumnos(['${escapeHtml360(ci)}'], 'ELIMINAR', document.getElementById('inpMotivoBajaDir').value)">🔴 Eliminar fila definitivamente de ALUMNOS</button>
      <button type="button" class="btn btn-ghost" style="justify-content:center" onclick="closeModal()">Cancelar</button>
    </div>
  `);
}

async function dirConfirmarQuitarAlumnos(cis, modo, motivo) {
  if (!Array.isArray(cis) || !cis.length) return toast("⚠️ Seleccione al menos un estudiante.");
  if (modo === "ELIMINAR" && !confirm(`¿Eliminar definitivamente ${cis.length} fila(s) de la hoja ALUMNOS? Esta acción no se puede deshacer.`)) return;

  closeModal();
  toast(modo === "ELIMINAR" ? "⏳ Eliminando estudiante(s)..." : "⏳ Dando de baja estudiante(s)...");
  const res = await apiPostEscuela({
    action: "eliminarAlumnos",
    cis,
    modo,
    motivo: motivo || "Actualización según planilla oficial MEC",
    autor: (window.APP && APP.sesion && APP.sesion.usuario && APP.sesion.usuario.nombre) || "Dirección"
  });
  if (res && res.status === "ok") {
    const st = obtenerEstadoDireccion360();
    if (Array.isArray(res.alumnos)) st.alumnos = res.alumnos;
    toast(`✅ ${res.afectados} estudiante(s) ${modo === "ELIMINAR" ? "eliminado(s)" : "dado(s) de baja"}`);
    if (st.tab === "alumnos") renderAlumnosDireccion360(document.getElementById("appContent"));
    else if (st.tab === "panel") renderPanelDireccion360(document.getElementById("appContent"));
  } else {
    toast("❌ " + ((res && res.mensaje) || "No se pudo completar la operación."));
  }
}

async function dirDepurarSegunMEC360() {
  toast("⏳ Comparando padrón de la app con las planillas oficiales del MEC...");
  const res = await apiPostEscuela({ action: "compararAlumnosConPlanillas" });
  if (!res || res.status !== "ok") {
    return toast("❌ " + ((res && res.mensaje) || "No se pudo comparar con las planillas."));
  }
  const sobrantes = res.sobrantes || [];
  const resumenHTML = (res.resumenPlanillas || []).map(p =>
    p.ok
      ? `<div style="font-size:11.5px;color:#334155">📄 <b>${escapeHtml360(p.planilla)}</b> (hoja <i>${escapeHtml360(p.hoja)}</i>): ${p.total} alumno(s)</div>`
      : `<div style="font-size:11.5px;color:#991B1B">❌ ${escapeHtml360(p.planilla)}: ${escapeHtml360(p.error)}</div>`
  ).join("");

  if (!sobrantes.length) {
    openModal(`
      <h3 style="color:var(--navy);margin-bottom:6px">✅ Padrón sincronizado</h3>
      <div class="mini-alert mini-alert-green">Todos los estudiantes activos de la app (${res.totalApp}) coinciden con las planillas oficiales del MEC.</div>
      ${resumenHTML}
      <div style="display:flex;justify-content:flex-end;margin-top:12px"><button type="button" class="btn btn-primary" onclick="closeModal()">Cerrar</button></div>
    `);
    return;
  }

  openModal(`
    <h3 style="color:var(--navy);margin-bottom:6px">🧹 Alumnos que ya NO están en la planilla MEC (${sobrantes.length})</h3>
    <div style="margin-bottom:8px">${resumenHTML}</div>
    <p style="font-size:12px;color:var(--muted);margin-bottom:8px">Desmarque los que desee conservar. Los que queden marcados serán dados de baja o eliminados.</p>
    <div style="max-height:280px;overflow:auto;border:1px solid var(--border);border-radius:10px;padding:6px;margin-bottom:10px">
      ${sobrantes.map(s => `
        <label style="display:flex;gap:8px;align-items:center;padding:6px;border-bottom:1px solid #F1F5F9;cursor:pointer;font-size:12.5px">
          <input type="checkbox" class="chk-depurar-al" value="${escapeHtml360(s.ci)}" checked>
          <span><b>${escapeHtml360(s.nombre)}</b> — C.I.: ${escapeHtml360(s.ci)} <small style="color:var(--muted)">(${escapeHtml360(s.grado)} "${escapeHtml360(s.seccion)}" ${escapeHtml360(s.turno)})</small></span>
        </label>
      `).join("")}
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
      <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button type="button" class="btn btn-amber" onclick="dirEjecutarDepuracion_('BAJA')">🟡 Dar de baja marcados</button>
      <button type="button" class="btn btn-danger" onclick="dirEjecutarDepuracion_('ELIMINAR')">🔴 Eliminar marcados</button>
    </div>
  `);
}

function dirEjecutarDepuracion_(modo) {
  const cis = Array.from(document.querySelectorAll(".chk-depurar-al:checked")).map(el => el.value);
  dirConfirmarQuitarAlumnos(cis, modo, "Eliminado de planilla oficial MEC (depuración)");
}

async function importarAlumnosDesdePlanillas360(idxPlanilla) {
  const st = obtenerEstadoDireccion360();
  const payload = { action: "importarAlumnosDesdePlanillas" };
  let etiqueta = "todas las planillas vinculadas";

  if (typeof idxPlanilla === "number" && st.planillas[idxPlanilla]) {
    const p = st.planillas[idxPlanilla];
    payload.sheetId = p.sheetId || p.ID_Sheet || "";
    payload.gradoCurso = p.gradoCurso || p.Grado_Curso || "";
    payload.seccion = p.seccion || p.Seccion || "";
    payload.turno = p.turno || p.Turno || "";
    payload.hoja = p.hoja || p.Hoja_Nomina || "";
    etiqueta = `${payload.gradoCurso} "${payload.seccion}" (${payload.turno})`;
  }

  toast(`⏳ Importando estudiantes desde ${etiqueta}...`);
  const res = await apiPostEscuela(payload);
  if (res && res.status === "ok") {
    if (Array.isArray(res.alumnos)) st.alumnos = res.alumnos;
    const detHTML = (res.detalle || []).map(d =>
      d.ok
        ? `<div style="font-size:12px;margin-top:4px">✅ <b>${escapeHtml360(d.planilla)}</b> (hoja <i>${escapeHtml360(d.hoja)}</i>): <b>${d.agregados}</b> nuevo(s), ${d.yaExistentes} ya existían (total detectados: ${d.detectados}).</div>`
        : `<div style="font-size:12px;margin-top:4px;color:#991B1B">❌ <b>${escapeHtml360(d.planilla)}</b>: ${escapeHtml360(d.error)}</div>`
    ).join("");

    openModal(`
      <h3 style="color:var(--navy);margin-bottom:6px">📥 Importación de alumnos completada</h3>
      <div class="mini-alert mini-alert-green" style="margin-top:4px">
        <b>${res.agregados}</b> estudiante(s) nuevo(s) agregado(s) a <b>ALUMNOS</b> · <b>${res.yaExistentes}</b> ya estaban registrados (sin duplicar ni modificar sus PINes o WhatsApp).
      </div>
      ${detHTML}
      <p style="font-size:11.5px;color:var(--muted);margin-top:10px">
        🔑 Los alumnos nuevos se crean con <b>Estado = ACTIVO</b> y <b>PIN inicial = últimos 4 dígitos de su C.I.</b>
      </p>
      <div style="display:flex;justify-content:flex-end;margin-top:12px">
        <button type="button" class="btn btn-primary" onclick="closeModal()">Listo</button>
      </div>
    `);

    if (st.tab === "alumnos") renderAlumnosDireccion360(document.getElementById("appContent"));
    else if (st.tab === "panel") renderPanelDireccion360(document.getElementById("appContent"));
  } else {
    toast("❌ No se pudo importar: " + ((res && res.mensaje) || "Verifique permisos de las planillas."));
  }
}

function renderAlumnosDireccion360(container) {
  const st = obtenerEstadoDireccion360();
  container.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px">
        <div>
          <div class="card-title">👥 Padrón general de estudiantes</div>
          <div id="dirAlumnosCount" class="card-sub" style="margin:0">${dirFiltrarAlumnosLista_().length} registros totales</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-primary" onclick="importarAlumnosDesdePlanillas360()">📥 Importar desde planillas oficiales</button>
          <button type="button" class="btn btn-amber" onclick="dirDepurarSegunMEC360()">🧹 Depurar según MEC</button>
          <button type="button" class="btn btn-ghost" onclick="sincronizarResumenDireccion360()">🔄 Sincronizar</button>
          <button type="button" class="btn btn-success" onclick="exportarAlumnosCsv360()">📥 Exportar Excel</button>
        </div>
      </div>
      <input id="inpFiltroAlumnosDir" class="input" placeholder="Buscar por apellido, nombre o cédula..." value="${escapeHtml360(st.filtroAlumno)}" oninput="window.DIR_STATE.filtroAlumno=this.value;dirActualizarTablaAlumnosDom_()" style="margin-bottom:12px">
      <div id="dirAlumnosTablaWrap"></div>
    </div>
  `;
  dirActualizarTablaAlumnosDom_();
}

function renderDocentesDireccion360(container) {
  const st = obtenerEstadoDireccion360();
  container.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px">
        <div>
          <div class="card-title">👩‍🏫 Plantel docente y cátedras</div>
          <div class="card-sub" style="margin:0">${st.docentes.length} docentes cargados.</div>
        </div>
        <button type="button" class="btn btn-ghost" onclick="sincronizarResumenDireccion360()">🔄 Sincronizar</button>
      </div>
      ${st.docentes.length ? st.docentes.map(d => `
        <div class="list-item">
          <div class="avatar">DOC</div>
          <div>
            <b>${escapeHtml360(d.nombre || d.Nombre_Completo || "Docente")}</b>
            <div style="font-size:12px;color:var(--muted)">CI: ${escapeHtml360(d.ci || d.CI_Docente || "")} · Rol: ${escapeHtml360(d.rol || d.Rol || "DOCENTE")}</div>
          </div>
        </div>
      `).join("") : `<div class="mini-alert">Configure o sincronice la hoja DOCENTES para listar el plantel.</div>`}
    </div>
  `;
}

async function renderAccesosFamilias360(container) {
  container.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
        <div>
          <div class="card-title">👁️ Accesos de familias a la app</div>
          <div class="card-sub" style="margin:0">Ingresos registrados en la hoja maestra (MASTER_CLIENTES_APP)</div>
        </div>
        <button type="button" class="btn btn-ghost" onclick="renderAccesosFamilias360(document.getElementById('appContent'))">🔄 Actualizar</button>
      </div>
      <div id="boxAccesosFam360"><small style="color:var(--muted)">⏳ Consultando registros en el servidor maestro...</small></div>
    </div>
  `;
  const box = document.getElementById("boxAccesosFam360");
  try {
    const res = await obtenerResumenAccesosEscuela();
    if (!box) return;
    const lista = (res && Array.isArray(res.resumen)) ? res.resumen : [];
    if (!res || res.status !== "ok") {
      box.innerHTML = `<div class="mini-alert">No se pudo leer el historial maestro (${escapeHtml360((res && res.mensaje) || "sin datos")}).</div>`;
      return;
    }
    if (!lista.length) {
      box.innerHTML = `<div class="mini-alert mini-alert-blue">Todavía no hay ingresos de estudiantes ni padres registrados para esta institución.</div>`;
      return;
    }
    box.innerHTML = `
      <div class="mini-alert mini-alert-blue" style="margin-top:0">Total de ingresos registrados: <b>${escapeHtml360(res.totalEventos != null ? res.totalEventos : lista.length)}</b></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Estudiante</th><th>CI</th><th>Curso</th><th>Rol</th><th>Ingresos</th><th>Dispositivo</th><th>Último ingreso</th></tr></thead>
          <tbody>
            ${lista.map(r => `
              <tr>
                <td><b>${escapeHtml360(r.nombre || "")}</b></td>
                <td>${escapeHtml360(r.ci || "")}</td>
                <td>${escapeHtml360(r.grado || "")}</td>
                <td><span class="pill pill-blue">${escapeHtml360(r.rol || "")}</span></td>
                <td style="text-align:center"><b>${escapeHtml360(r.totalIngresos != null ? r.totalIngresos : 1)}</b></td>
                <td>${escapeHtml360(r.dispositivo || "")}</td>
                <td>${escapeHtml360(r.ultimoIngreso || r.fecha || r.Fecha_Hora || "")}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  } catch (e) {
    if (box) box.innerHTML = `<div class="mini-alert mini-alert-red">Error al consultar accesos: ${escapeHtml360(e.message || e)}</div>`;
  }
}

function renderAutodiagnostico360(container) {
  const esc = dirGetEscuela_();
  const st = obtenerEstadoDireccion360();
  const d = st.diagnostico;

  container.innerHTML = `
    <div class="card" style="border-top:4px solid var(--navy)">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px">
        <div>
          <div class="card-title">🩺 Autodiagnóstico de Conexión</div>
          <div class="card-sub" style="margin:0">Verificación del enlace con la hoja maestra, el motor cliente y las bases en Drive.</div>
        </div>
        <button type="button" class="btn btn-primary" onclick="ejecutarAutodiagnostico360()">▶️ Ejecutar verificación</button>
      </div>
      <div class="list-item">
        <div style="flex:1">
          <b>ID de Institución:</b> ${escapeHtml360(esc.id || "(Sin definir)")}<br>
          <b>Nombre:</b> ${escapeHtml360(esc.nombre || "(Sin definir)")}<br>
          <b>URL Script Cliente:</b> <span style="word-break:break-all;font-size:12px;color:var(--muted)">${escapeHtml360(esc.urlScript || "(Vacía)")}</span>
        </div>
        <span class="pill ${esc.urlScript ? "pill-green" : "pill-red"}">${esc.urlScript ? "Configurado" : "Falta URL"}</span>
      </div>
      <div id="boxResultadoDiag360">
        ${d ? `
          <div class="mini-alert ${d.ok ? "mini-alert-green" : "mini-alert-red"}">
            <b>${d.ok ? "✅ Conectado" : "❌ Con observaciones"}</b> (${escapeHtml360(d.fecha)})<br>
            ${escapeHtml360(d.detalle)}
          </div>
        ` : `<div class="mini-alert mini-alert-blue">Pulse <b>Ejecutar verificación</b> para probar la conexión en tiempo real.</div>`}
      </div>
    </div>
  `;
}

async function ejecutarAutodiagnostico360() {
  const st = obtenerEstadoDireccion360();
  const esc = dirGetEscuela_();
  const box = document.getElementById("boxResultadoDiag360");
  if (box) box.innerHTML = `<div class="mini-alert mini-alert-blue">⏳ Probando conexión con el backend del colegio...</div>`;

  const t0 = Date.now();
  let detalleDiag = "";
  try {
    const sep = esc.urlScript.includes("?") ? "&" : "?";
    const rDiag = await fetch(`${esc.urlScript}${sep}action=diagnostico&token=${encodeURIComponent(esc.token || "")}&_t=${Date.now()}`, { redirect: "follow" });
    const dDiag = await rDiag.json();
    if (dDiag && dDiag.status === "ok" && dDiag.checks) {
      detalleDiag = Object.keys(dDiag.checks).map(k => {
        const c = dDiag.checks[k];
        const est = c.ok ? `✅ ${c.nombre}` : (c.configurado ? `❌ ${c.error}` : "⚪ No configurado");
        return `${k}: ${est}`;
      }).join(" · ");
    }
  } catch (e) {}

  const sync = await sincronizarResumenDireccion360({ silencioso: true });
  const ms = Date.now() - t0;

  st.diagnostico = {
    ok: sync.ok,
    fecha: new Date().toLocaleTimeString("es-PY"),
    detalle: sync.ok
      ? `Respuesta recibida en ${ms} ms · ${st.alumnos.length} alumno(s), ${st.docentes.length} docente(s), ${st.planillas.length} planilla(s).${detalleDiag ? " | " + detalleDiag : ""}`
      : `Sin confirmación de getResumenDireccion (${ms} ms): ${sync.mensaje}`
  };
  if (st.tab === "diagnostico") {
    renderAutodiagnostico360(document.getElementById("appContent"));
  }
}

async function dirPublicarComunicado_(destinatario) {
  const titulo = (document.getElementById("dirAvisoTitulo")?.value || "").trim();
  const mensaje = (document.getElementById("dirAvisoMensaje")?.value || "").trim();
  if (!titulo || !mensaje) return toast("⚠️ Complete título y mensaje.");

  const res = await apiPostEscuela({
    action: "publicarComunicado",
    destinatario,
    grado_destino: "TODOS",
    autor: (window.APP && APP.sesion && APP.sesion.usuario && APP.sesion.usuario.nombre) || "Dirección",
    titulo,
    mensaje
  });
  if (res && res.status === "ok") {
    toast("📢 Comunicado publicado");
    await sincronizarResumenDireccion360({ silencioso: true });
    renderDireccion(document.getElementById("appContent"), obtenerEstadoDireccion360().tab);
  } else {
    toast("❌ No se pudo publicar: " + ((res && res.mensaje) || "Intente nuevamente."));
  }
}

function dirAporteCursosDisponibles_() {
  const st = obtenerEstadoDireccion360();
  const mapa = new Map();
  (st.alumnos || []).forEach(a => {
    const g = String(a.grado || a.Grado_Curso || "").trim();
    const s = String(a.seccion || a.Seccion || "").trim();
    const t = String(a.turno || a.Turno || "").trim();
    const clave = `${g}|${s}|${t}`;
    if (!mapa.has(clave)) mapa.set(clave, { clave, grado: g, seccion: s, turno: t });
  });
  return Array.from(mapa.values());
}

function dirRenderTablaAporteRegistro_() {
  const wrap = document.getElementById("dirAporteAlumnosWrap");
  if (!wrap) return;
  const st = obtenerEstadoDireccion360();
  const cursoSel = (document.getElementById("dirApoCurso")?.value || "").trim();
  const alumnos = (st.alumnos || []).filter(a => {
    if (!cursoSel) return true;
    const g = String(a.grado || a.Grado_Curso || "").trim();
    const s = String(a.seccion || a.Seccion || "").trim();
    const t = String(a.turno || a.Turno || "").trim();
    return `${g}|${s}|${t}` === cursoSel;
  });
  if (!alumnos.length) {
    wrap.innerHTML = `<div class="mini-alert mini-alert-blue">No hay alumnos en el filtro seleccionado.</div>`;
    return;
  }
  wrap.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Estudiante</th><th style="width:155px">Estado ACE</th><th style="width:130px">Monto (Gs.)</th><th>Observación / Recibo</th></tr></thead>
        <tbody>
          ${alumnos.map(al => {
            const ci = String(al.ci || al.CI_Alumno || "").trim();
            const g = String(al.grado || al.Grado_Curso || "").trim();
            const s = String(al.seccion || al.Seccion || "").trim();
            const t = String(al.turno || al.Turno || "").trim();
            return `
              <tr>
                <td><b>${escapeHtml360(al.nombre || al.Apellidos_Nombres || "")}</b><br><small style="color:var(--muted)">CI: ${escapeHtml360(ci)} · ${escapeHtml360(g)} "${escapeHtml360(s)}" (${escapeHtml360(t)})</small></td>
                <td>
                  <select class="select dir-apo-sel" data-ci="${escapeHtml360(ci)}" data-grado="${escapeHtml360(g)}" data-seccion="${escapeHtml360(s)}" data-turno="${escapeHtml360(t)}" style="padding:7px 8px;font-size:12.5px">
                    <option value="">-- Sin cambio --</option>
                    <option value="Pago Total">Pago Total</option>
                    <option value="Pago Parcial">Pago Parcial</option>
                    <option value="Pendiente">Pendiente</option>
                  </select>
                </td>
                <td><input id="dirApoMonto_${escapeHtml360(ci)}" type="number" min="0" step="1000" class="input" placeholder="0" style="padding:7px 8px;font-size:12.5px"></td>
                <td><input id="dirApoObs_${escapeHtml360(ci)}" class="input" placeholder="Ej: Recibo N.º 125" style="padding:7px 8px;font-size:12.5px"></td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    </div>
  `;
}

async function dirGuardarAporte_() {
  const etapa = (document.getElementById("dirApoEtapa")?.value || "").trim() || ("ACE_" + new Date().getFullYear());
  const fecha = document.getElementById("dirApoFecha")?.value || new Date().toISOString().split("T")[0];
  const registros = [];
  document.querySelectorAll(".dir-apo-sel").forEach(sel => {
    if (!sel.value) return;
    const ci = sel.dataset.ci;
    registros.push({
      fecha, etapa,
      grado: sel.dataset.grado || "",
      seccion: sel.dataset.seccion || "",
      turno: sel.dataset.turno || "",
      ci_alumno: ci,
      estado: sel.value,
      monto: Number(document.getElementById(`dirApoMonto_${ci}`)?.value || 0),
      observacion: (document.getElementById(`dirApoObs_${ci}`)?.value || "").trim()
    });
  });
  if (!registros.length) return toast("⚠️ Seleccione al menos un estado de aporte.");
  const btn = document.getElementById("btnDirGuardarAporte");
  if (btn) btn.disabled = true;
  toast("⏳ Guardando aportes en REGISTRO_APORTE...");
  const res = await apiPostEscuela({ action: "guardarAporte", registros });
  if (btn) btn.disabled = false;
  if (res && res.status === "ok") {
    toast(`✅ ${registros.length} aporte(s) guardado(s) en REGISTRO_APORTE`);
    await sincronizarResumenDireccion360({ silencioso: true });
    renderModuloSecundarioDireccion360(document.getElementById("appContent"), "aporte");
  } else {
    toast("❌ No se pudo guardar: " + ((res && res.mensaje) || "Intente nuevamente."));
  }
}

function renderModuloSecundarioDireccion360(container, tabName) {
  const st = obtenerEstadoDireccion360();
  const titulos = {
    auditoria:       ["🕵️ Auditoría de notas", "Registro de cambios de calificaciones realizados por docentes."],
    uniforme:        ["👕 Control de uniforme", "Seguimiento diario institucional sin duplicados."],
    aporte:          ["🤝 Aporte ACE (Exclusivo Dirección)", "Registro oficial de pago total, parcial o pendiente."],
    movimientos:     ["🎓 Movimientos", "Altas, bajas y pases de estudiantes."],
    comunicados_doc: ["📢 Comunicados docentes", "Envíos internos con acuse de lectura."],
    avisos_fam:      ["📣 Avisos a familias", "Comunicados generales para toda la comunidad."]
  };
  const info = titulos[tabName] || ["📌 Módulo institucional", "Sección habilitada en el menú de Dirección."];
  const esComunicado = tabName === "comunicados_doc" || tabName === "avisos_fam";
  const destForm = tabName === "comunicados_doc" ? "DOCENTES" : "FAMILIAS";
  const registros = esComunicado ? (st.comunicados || []) : (st[tabName] || []);
  const hoy = new Date().toISOString().split("T")[0];

  let bloqueFormulario = "";
  if (esComunicado) {
    bloqueFormulario = `
      <div class="card" style="background:#F8FAFC">
        <div class="card-title" style="font-size:14.5px">✍️ Nuevo ${tabName === "comunicados_doc" ? "comunicado interno" : "aviso a familias"}</div>
        <input id="dirAvisoTitulo" class="input" placeholder="Título del aviso" style="margin:8px 0">
        <textarea id="dirAvisoMensaje" class="textarea" placeholder="Escriba el mensaje completo..." style="margin-bottom:8px"></textarea>
        <button type="button" class="btn btn-primary" onclick="dirPublicarComunicado_('${destForm}')">📤 Publicar ahora</button>
      </div>
    `;
  } else if (tabName === "aporte") {
    const cursos = dirAporteCursosDisponibles_();
    bloqueFormulario = `
      <div class="card" style="border-top:4px solid var(--green)">
        <div class="card-title">🤝 Registrar Aporte Voluntario (ACE / Cooperadora)</div>
        <div class="card-sub">Gestión exclusiva de Dirección. Las familias solo visualizan su estado en modo lectura.</div>
        <div class="grid2" style="margin-bottom:10px">
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Concepto / Etapa</label>
            <input id="dirApoEtapa" class="input" value="Cuota Anual ACE ${new Date().getFullYear()}">
          </div>
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Fecha</label>
            <input id="dirApoFecha" type="date" class="input" value="${hoy}">
          </div>
        </div>
        <div style="margin-bottom:10px">
          <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Filtrar por grado / curso</label>
          <select id="dirApoCurso" class="select" onchange="dirRenderTablaAporteRegistro_()">
            <option value="">-- Todos los estudiantes (${(st.alumnos || []).length}) --</option>
            ${cursos.map(c => `<option value="${escapeHtml360(c.clave)}">${escapeHtml360(c.grado)} "${escapeHtml360(c.seccion)}" (${escapeHtml360(c.turno)})</option>`).join("")}
          </select>
        </div>
        <div id="dirAporteAlumnosWrap"></div>
        <button id="btnDirGuardarAporte" type="button" class="btn btn-success" style="width:100%;justify-content:center;margin-top:12px" onclick="dirGuardarAporte_()">💾 Guardar en REGISTRO_APORTE</button>
      </div>
    `;
  }

  container.innerHTML = bloqueFormulario + `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
        <div>
          <div class="card-title" style="margin:0">${tabName === "aporte" ? "📋 Historial de aportes registrados" : info[0]}</div>
          <div class="card-sub" style="margin:0">${info[1]}</div>
        </div>
        <button type="button" class="btn btn-ghost" onclick="sincronizarResumenDireccion360()">🔄 Sincronizar</button>
      </div>
      ${Array.isArray(registros) && registros.length ? `
        <div class="table-wrap">
          <table>
            <thead><tr>${Object.keys(registros[0]).slice(0, 7).map(k => `<th>${escapeHtml360(k)}</th>`).join("")}</tr></thead>
            <tbody>
              ${registros.slice(0, 120).map(row => `<tr>${Object.keys(registros[0]).slice(0, 7).map(k => `<td>${escapeHtml360(row[k])}</td>`).join("")}</tr>`).join("")}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="mini-alert mini-alert-blue">
          Aún no hay registros guardados para esta sección.
        </div>
      `}
    </div>
  `;

  if (tabName === "aporte") {
    dirRenderTablaAporteRegistro_();
  }
}

function exportarAlumnosCsv360() {
  const filtrados = dirFiltrarAlumnosLista_();
  const filas = [["CI", "Apellidos y Nombres", "Grado/Curso", "Sección", "Turno"]].concat(
    filtrados.map(f => [
      f.ci || f.CI_Alumno || "",
      f.nombre || f.Apellidos_Nombres || "",
      f.grado || f.Grado_Curso || "",
      f.seccion || f.Seccion || "",
      f.turno || f.Turno || ""
    ])
  );
  if (typeof descargarExcelCSV === "function") {
    descargarExcelCSV("padron_alumnos_360.csv", filas);
  }
}

window.iniciarModuloDireccion = iniciarModuloDireccion;
window.renderDireccion = renderDireccion;
window.sincronizarResumenDireccion360 = sincronizarResumenDireccion360;
window.dirResetCtx_ = dirResetCtx_;
