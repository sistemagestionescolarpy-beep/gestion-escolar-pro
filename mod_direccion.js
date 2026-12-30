/**
 * mod_direccion.js — Portal Educativo 360 (v3.4)
 * - Exporta iniciarModuloDireccion() y renderDireccion()
 * - Restaura los 11 módulos del menú institucional
 * - Selector desplegable dinámico de Grado o Curso por ciclo y rangoGrados
 * - Carga automática de alumnos, docentes y planillas desde el backend del cliente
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

function escapeHtml360(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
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

function getStorageKeyPlanillas360() {
  const escId = (window.ESC_ACTUAL && window.ESC_ACTUAL.id) || "ESC_001";
  return "PORTAL360_PLANILLAS_" + escId;
}

function leerPlanillasLocales360() {
  try {
    const raw = localStorage.getItem(getStorageKeyPlanillas360());
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

function guardarPlanillasLocales360(lista) {
  try {
    localStorage.setItem(getStorageKeyPlanillas360(), JSON.stringify(lista || []));
  } catch (_) {}
}

function extraerIdSheet360(urlOrId) {
  const txt = String(urlOrId || "").trim();
  const m = txt.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return m ? m[1] : txt;
}

function obtenerEstadoDireccion360() {
  window.DIR_STATE = window.DIR_STATE || {
    tab: "panel",
    planillas: leerPlanillasLocales360(),
    alumnos: [],
    docentes: [],
    filtroAlumno: "",
    cargando: false
  };
  return window.DIR_STATE;
}

function resolverContenedorDireccion360(container) {
  if (container && container.nodeType === 1) return container;
  return document.getElementById("appContent") || document.body;
}

function obtenerUrlScriptCliente360() {
  if (window.ESC_ACTUAL && window.ESC_ACTUAL.urlScript) return window.ESC_ACTUAL.urlScript;
  if (window.URL_SCRIPT_ESCUELA) return window.URL_SCRIPT_ESCUELA;
  return "";
}

function obtenerTokenEscuela360() {
  if (window.ESC_ACTUAL && window.ESC_ACTUAL.token) return window.ESC_ACTUAL.token;
  return "LIC_ESC001_2027";
}

async function sincronizarResumenDireccion360() {
  const urlBase = obtenerUrlScriptCliente360();
  if (!urlBase) return;
  const st = obtenerEstadoDireccion360();
  st.cargando = true;
  try {
    const sep = urlBase.includes("?") ? "&" : "?";
    const res = await fetch(
      urlBase + sep + "action=getResumenDireccion&token=" + encodeURIComponent(obtenerTokenEscuela360())
    );
    const data = await res.json();
    if (data && data.status === "ok") {
      if (Array.isArray(data.alumnos)) st.alumnos = data.alumnos;
      if (Array.isArray(data.docentes)) st.docentes = data.docentes;
      if (Array.isArray(data.planillas) && data.planillas.length) {
        st.planillas = data.planillas;
        guardarPlanillasLocales360(st.planillas);
      }
      renderDireccion(resolverContenedorDireccion360(null), st.tab);
    }
  } catch (err) {
    console.warn("Sincronización Dirección:", err);
  } finally {
    st.cargando = false;
  }
}

function pintarMenuDireccion360(tabActiva) {
  const sidebar = document.getElementById("sidebar");
  const mobileNav = document.getElementById("mobileNav");
  const items = [
    { id: "panel", icon: "📊", label: "Panel general", sub: "Vista integral" },
    { id: "cursos", icon: "📑", label: "Cursos y planillas", sub: "Vincular Google Sheets" },
    { id: "docentes", icon: "👩‍🏫", label: "Docentes", sub: "Plantel y cátedras" },
    { id: "alumnos", icon: "👥", label: "Alumnos", sub: "Padrón / exportar" },
    { id: "familias", icon: "👁️", label: "Accesos familias", sub: "Ingresos a la app" },
    { id: "auditoria", icon: "🕵️", label: "Auditoría notas", sub: "Cambios por docente" },
    { id: "uniforme", icon: "👕", label: "Uniforme", sub: "Control diario (sin duplicar)" },
    { id: "aporte", icon: "🤝", label: "Aporte ACE", sub: "Cobro y control" },
    { id: "movimientos", icon: "🎓", label: "Movimientos", sub: "Altas y bajas" },
    { id: "comunicados_doc", icon: "📢", label: "Comunicados docentes", sub: "Con acuse de lectura" },
    { id: "avisos_fam", icon: "📣", label: "Avisos a familias", sub: "Comunicados generales" }
  ];

  if (sidebar) {
    sidebar.innerHTML =
      `<div class="menu-label">Menú Institucional</div>` +
      items
        .map(
          it => `
        <button type="button" class="menu-btn ${it.id === tabActiva ? "active" : ""}" onclick="navegarDireccion360('${it.id}')">
          <span class="ic">${it.icon}</span>
          <span><b>${it.label}</b><br><small style="color:var(--muted);font-weight:500">${it.sub}</small></span>
        </button>`
        )
        .join("");
  }

  if (mobileNav) {
    mobileNav.innerHTML = [items[0], items[1], items[2], items[3]]
      .map(
        it => `
      <button type="button" class="mnav ${it.id === tabActiva ? "active" : ""}" onclick="navegarDireccion360('${it.id}')">
        <i>${it.icon}</i><span>${it.label}</span>
      </button>`
      )
      .concat(
        `<button type="button" class="mnav" onclick="if(typeof logout==='function')logout()"><i>🚪</i><span>Salir</span></button>`
      )
      .join("");
  }
}

function navegarDireccion360(tabName) {
  renderDireccion(resolverContenedorDireccion360(null), tabName);
}

function renderDireccion(container, tabName) {
  const st = obtenerEstadoDireccion360();
  if (tabName) st.tab = tabName;
  const target = resolverContenedorDireccion360(container);
  pintarMenuDireccion360(st.tab);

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
  if (
    ["familias", "auditoria", "uniforme", "aporte", "movimientos", "comunicados_doc", "avisos_fam"].includes(
      st.tab
    )
  ) {
    renderModuloSecundarioDireccion360(target, st.tab);
    return;
  }

  renderPanelDireccion360(target);
}

function iniciarModuloDireccion(sesionOrEscuela, tabInicial) {
  const st = obtenerEstadoDireccion360();
  if (sesionOrEscuela && typeof sesionOrEscuela === "object") {
    if (sesionOrEscuela.escuela && typeof sesionOrEscuela.escuela === "object") {
      window.ESC_ACTUAL = Object.assign({}, window.ESC_ACTUAL || {}, sesionOrEscuela.escuela);
    }
    if (Array.isArray(sesionOrEscuela.docentes)) st.docentes = sesionOrEscuela.docentes;
    if (Array.isArray(sesionOrEscuela.alumnos)) st.alumnos = sesionOrEscuela.alumnos;
    window.SESION_DIRECCION = sesionOrEscuela;
  }

  const loading = document.getElementById("screen-loading");
  const login = document.getElementById("screen-login");
  const app = document.getElementById("screen-app");
  if (loading) loading.style.display = "none";
  if (login) login.style.display = "none";
  if (app) app.style.display = "block";

  const chip = document.getElementById("userChip");
  if (chip) chip.textContent = "Dirección";

  renderDireccion(resolverContenedorDireccion360(null), tabInicial || st.tab || "panel");
  sincronizarResumenDireccion360();
  return true;
}

function renderPanelDireccion360(container) {
  const st = obtenerEstadoDireccion360();
  const esc = window.ESC_ACTUAL || { id: "ESC_001", nombre: "COLEGIO MODELO DEMO" };
  container.innerHTML = `
    <div class="kpis">
      <div class="kpi blue"><span>Institución</span><b>${escapeHtml360(esc.id)}</b><small>${escapeHtml360(esc.nombre || "")}</small></div>
      <div class="kpi green"><span>Planillas vinculadas</span><b>${st.planillas.length}</b><small>Hojas oficiales</small></div>
      <div class="kpi amber"><span>Estudiantes</span><b>${st.alumnos.length}</b><small>Padrón cargado</small></div>
      <div class="kpi navy"><span>Docentes</span><b>${st.docentes.length}</b><small>Plantel activo</small></div>
    </div>
    <div class="card">
      <div class="card-title">🏫 Panel General de Dirección</div>
      <div class="card-sub">Vincule las planillas oficiales por ciclo, grado y turno para habilitar el padrón y las cátedras.</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn btn-primary" onclick="navegarDireccion360('cursos')">📑 Ir a Cursos y planillas</button>
        <button class="btn btn-ghost" onclick="navegarDireccion360('alumnos')">👥 Ver Alumnos</button>
        <button class="btn btn-ghost" onclick="sincronizarResumenDireccion360()">🔄 Sincronizar padrón</button>
      </div>
    </div>
  `;
}

function renderCursosYPlanillas360(container) {
  const st = obtenerEstadoDireccion360();
  const esc = window.ESC_ACTUAL || {};
  const rango = esc.rangoGrados || "1-3M";
  const turnos = Array.isArray(esc.turnos) && esc.turnos.length ? esc.turnos : ["Mañana", "Tarde"];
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
          ${st.docentes.map(d => `<option value="${escapeHtml360(d.ci || "")}">${escapeHtml360(d.nombre || d.ci || "Docente")}</option>`).join("")}
        </select>
      </div>

      <input id="inpUrlSheetVinc" class="input" placeholder="Pegue aquí el enlace o ID de Google Sheets (ej: 18b0PUCLEQXan4tFUEngsrOIywJVJLArlhR27QIvLtt4)" style="margin-bottom:12px">

      <button class="btn btn-primary" onclick="vincularPlanillaOficial360()">
        🔗 Vincular, detectar materias y estirar alumnos
      </button>
    </div>

    <div class="card">
      <div class="card-title">✅ Planillas oficiales conectadas</div>
      <div id="listaPlanillasConectadas360">${renderListaPlanillas360(st.planillas)}</div>
    </div>
  `;
}

function onCambioCicloVinculacion360() {
  const ciclo = (document.getElementById("selCicloVinc") || {}).value || "";
  const wrap = document.getElementById("wrapGradoCursoVinc");
  const rango = (window.ESC_ACTUAL && window.ESC_ACTUAL.rangoGrados) || "1-3M";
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
        <b>${escapeHtml360(p.gradoCurso || "")} · Sección ${escapeHtml360(p.seccion || "")} (${escapeHtml360(p.turno || "")})</b>
        <div style="font-size:12px;color:var(--muted)">ID: ${escapeHtml360(p.sheetId || "")}${p.hoja ? " · Hoja: " + escapeHtml360(p.hoja) : ""}</div>
      </div>
      <button class="btn btn-ghost" onclick="eliminarPlanilla360(${idx})">Quitar</button>
    </div>
  `).join("");
}

function vincularPlanillaOficial360() {
  const st = obtenerEstadoDireccion360();
  const ciclo = (document.getElementById("selCicloVinc") || {}).value || "";
  const gradoCurso = (document.getElementById("selGradoCursoVinc") || {}).value || "";
  const seccion = (document.getElementById("selSeccionVinc") || {}).value || "A";
  const turno = (document.getElementById("selTurnoVinc") || {}).value || "Mañana";
  const hoja = ((document.getElementById("inpHojaNominaVinc") || {}).value || "").trim();
  const docenteCi = (document.getElementById("selDocenteTitularVinc") || {}).value || "";
  const rawSheet = ((document.getElementById("inpUrlSheetVinc") || {}).value || "").trim();
  const sheetId = extraerIdSheet360(rawSheet);

  if (!gradoCurso) {
    if (typeof showToast === "function") showToast("Seleccione un Grado o Curso.");
    return;
  }
  if (!sheetId) {
    if (typeof showToast === "function") showToast("Ingrese el enlace o ID de Google Sheets.");
    return;
  }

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

  const idxExistente = st.planillas.findIndex(
    x => x.gradoCurso === gradoCurso && x.seccion === seccion && x.turno === turno
  );
  if (idxExistente >= 0) st.planillas[idxExistente] = registro;
  else st.planillas.push(registro);

  guardarPlanillasLocales360(st.planillas);

  const listaEl = document.getElementById("listaPlanillasConectadas360");
  if (listaEl) listaEl.innerHTML = renderListaPlanillas360(st.planillas);

  const urlBase = obtenerUrlScriptCliente360();
  if (urlBase) {
    fetch(urlBase, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(Object.assign({ action: "vincularPlanilla", token: obtenerTokenEscuela360() }, registro))
    }).catch(() => {});
  }

  if (typeof showToast === "function") showToast("Planilla vinculada: " + gradoCurso + " (" + turno + ")");
}

function eliminarPlanilla360(idx) {
  const st = obtenerEstadoDireccion360();
  st.planillas.splice(idx, 1);
  guardarPlanillasLocales360(st.planillas);
  const listaEl = document.getElementById("listaPlanillasConectadas360");
  if (listaEl) listaEl.innerHTML = renderListaPlanillas360(st.planillas);
}

function renderAlumnosDireccion360(container) {
  const st = obtenerEstadoDireccion360();
  const filtro = String(st.filtroAlumno || "").toLowerCase();
  const filtrados = (st.alumnos || []).filter(a =>
    JSON.stringify(a).toLowerCase().includes(filtro)
  );

  container.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px">
        <div>
          <div class="card-title">👥 Padrón general de estudiantes</div>
          <div class="card-sub" style="margin:0">${filtrados.length} registros totales</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-ghost" onclick="sincronizarResumenDireccion360()">🔄 Sincronizar</button>
          <button class="btn btn-success" onclick="exportarAlumnosCsv360()">📥 Exportar Excel</button>
        </div>
      </div>
      <input class="input" placeholder="Buscar por apellido, nombre o cédula..." value="${escapeHtml360(st.filtroAlumno)}" oninput="window.DIR_STATE.filtroAlumno=this.value;renderAlumnosDireccion360(document.getElementById('appContent'))" style="margin-bottom:12px">
      ${filtrados.length ? `
        <div class="table-wrap">
          <table>
            <thead><tr><th>CI</th><th>Apellidos y Nombres</th><th>Grado/Curso</th><th>Sección</th><th>Turno</th></tr></thead>
            <tbody>
              ${filtrados.map(a => `
                <tr>
                  <td>${escapeHtml360(a.ci || a.CI_Alumno || "")}</td>
                  <td><b>${escapeHtml360(a.nombre || a.Apellidos_Nombres || "")}</b></td>
                  <td>${escapeHtml360(a.grado || a.Grado_Curso || "")}</td>
                  <td>${escapeHtml360(a.seccion || a.Seccion || "")}</td>
                  <td>${escapeHtml360(a.turno || a.Turno || "")}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      ` : `<div class="mini-alert mini-alert-blue">No hay estudiantes para mostrar. Verifique la pestaña <b>ALUMNOS</b> en la planilla oficial y pulse <b>Sincronizar</b>.</div>`}
    </div>
  `;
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
        <button class="btn btn-ghost" onclick="sincronizarResumenDireccion360()">🔄 Sincronizar</button>
      </div>
      ${st.docentes.length ? st.docentes.map(d => `
        <div class="list-item">
          <div class="avatar">DOC</div>
          <div><b>${escapeHtml360(d.nombre || "Docente")}</b><div style="font-size:12px;color:var(--muted)">CI: ${escapeHtml360(d.ci || "")} · Rol: ${escapeHtml360(d.rol || "DOCENTE")}</div></div>
        </div>
      `).join("") : `<div class="mini-alert">Configure o sincronice la hoja DOCENTES para listar el plantel.</div>`}
    </div>
  `;
}

function renderModuloSecundarioDireccion360(container, tabName) {
  const titulos = {
    familias: ["👁️ Accesos familias", "Control de ingresos de padres y tutores al portal."],
    auditoria: ["🕵️ Auditoría notas", "Registro de cambios de calificaciones por docente."],
    uniforme: ["👕 Control de uniforme", "Seguimiento diario sin duplicados."],
    aporte: ["🤝 Aporte ACE", "Estado de cobro total, parcial o pendiente."],
    movimientos: ["🎓 Movimientos", "Altas, bajas y pases de estudiantes."],
    comunicados_doc: ["📢 Comunicados docentes", "Envíos internos con acuse de lectura."],
    avisos_fam: ["📣 Avisos a familias", "Comunicados generales para toda la comunidad."]
  };
  const info = titulos[tabName] || ["📌 Módulo institucional", "Sección habilitada en el menú de Dirección."];
  container.innerHTML = `
    <div class="card">
      <div class="card-title">${info[0]}</div>
      <div class="card-sub">${info[1]}</div>
      <div class="mini-alert mini-alert-blue">Módulo restaurado en el menú institucional. Conecte su hoja específica en <b>Código.gs</b> del cliente (<code>ansotopy01@gmail.com</code>) para persistencia en Google Sheets.</div>
    </div>
  `;
}

function exportarAlumnosCsv360() {
  const st = obtenerEstadoDireccion360();
  const filas = st.alumnos || [];
  const csv = ["CI,Nombre,Grado,Seccion,Turno"].concat(
    filas.map(f =>
      [f.ci || f.CI_Alumno || "", f.nombre || f.Apellidos_Nombres || "", f.grado || "", f.seccion || "", f.turno || ""]
        .map(v => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    )
  ).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "padron_alumnos_360.csv";
  a.click();
}

window.iniciarModuloDireccion = iniciarModuloDireccion;
window.renderDireccion = renderDireccion;
window.navegarDireccion360 = navegarDireccion360;
window.sincronizarResumenDireccion360 = sincronizarResumenDireccion360;
window.recargarDatosApp = function () {
  sincronizarResumenDireccion360();
  if (typeof showToast === "function") showToast("Sincronizando datos...");
};