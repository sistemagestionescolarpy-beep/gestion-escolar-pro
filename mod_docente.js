/**
 * PORTAL DOCENTES (mod_docente.js) — v3.5
 * Correcciones clave:
 * - Valida respuestas {status:"ok"} en todos los POST (sin falsos ✅ de éxito)
 * - Guarda y restaura el índice de curso activo (DOC_CTX.idxCurso) al actualizar
 * - Selector de curso distingue Grado + Sección + Turno + Materia
 * - Revisión de examen conserva puntaje automático al calificar respuestas breves
 * - Editar tarea de CUADERNO no la convierte en INTERACTIVA
 * - Volcado a Planilla Oficial MEC permite actualizar la columna recién cargada y registra puntaje anterior real
 * - Coincidencia exacta de mismo examen (evita "Prueba 1" == "Prueba 10")
 * - Imprimir / PDF genera la evaluación completa con ítems y opciones
 * - WhatsApp utiliza la plantilla seleccionada y no rompe con apóstrofes
 * - Pre-rellena calificaciones y cotejo guardados
 * - Limpia caché al cerrar sesión (docResetCtx_)
 */

window.DOC_CTX = {
  idxCurso: 0,
  asig: null,
  curso: { alumnos: [], evaluaciones: [], calificaciones: [], tareas: [], entregas: [], informes: [], mensajes: [] },
  builder: null,
  notasPreviasRapida: {},
  colActualRapida: null,
  hojaModalVolcado: "",
  etapaActual: "E1",
  cargandoTodasTareas: false
};
window._docItemSeq = 0;

const TIPOS_ITEM_360 = [
  { id: "unica",        ic: "🔘", nombre: "Selección única",    desc: "Una sola respuesta correcta." },
  { id: "multiple",     ic: "☑️", nombre: "Selección múltiple", desc: "Varias respuestas correctas." },
  { id: "doble",        ic: "⚖️", nombre: "Alternativa doble",  desc: "Verdadero/Falso o Sí/No." },
  { id: "pareamiento",  ic: "🔗", nombre: "Correspondencia",    desc: "Unir cada elemento con su par." },
  { id: "ordenamiento", ic: "🔢", nombre: "Jerarquización",     desc: "Poner los elementos en orden." },
  { id: "breve",        ic: "✍️", nombre: "Respuesta breve",    desc: "Completar o redactar respuesta (revisa el docente)." }
];

function docResetCtx_() {
  window.DOC_CTX = {
    idxCurso: 0,
    asig: null,
    curso: { alumnos: [], evaluaciones: [], calificaciones: [], tareas: [], entregas: [], informes: [], mensajes: [] },
    builder: null,
    notasPreviasRapida: {},
    colActualRapida: null,
    hojaModalVolcado: "",
    etapaActual: "E1",
    cargandoTodasTareas: false
  };
  window.DOC_REV_ACTUAL = null;
  window.DOC_TODAS_TAREAS_CACHE = null;
}

function docEsc_(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/'/g, "&#39;");
}

function docNorm_(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function docCheckOk_(res, okMsg) {
  if (res && res.status === "ok") {
    if (okMsg) toast(okMsg);
    return true;
  }
  toast("❌ " + ((res && res.mensaje) || "El servidor no pudo guardar el cambio."));
  return false;
}

function docTurnosDisponibles_() {
  const esc = (window.APP && APP.escuela) || {};
  if (Array.isArray(esc.turnos) && esc.turnos.length) return esc.turnos;
  if (typeof esc.turnos === "string" && esc.turnos.trim()) {
    return esc.turnos.split(",").map(s => s.trim()).filter(Boolean);
  }
  return ["Mañana", "Tarde"];
}

function docEsModoUnificado_() {
  return typeof window.esModoDocente_ === "function"
    && window.esModoDocente_()
    && String((window.APP && APP.sesion && APP.sesion.usuario && APP.sesion.usuario.rol) || "").toUpperCase() === "ADMIN";
}

function iniciarModuloDocente(data, opciones = {}) {
  const modoUnif = docEsModoUnificado_();

  if (modoUnif && typeof window.obtenerEstadoDireccion360 === "function") {
    const st = window.obtenerEstadoDireccion360();
    if (data && typeof data === "object") {
      if (Array.isArray(data.alumnos)) st.alumnos = data.alumnos;
      if (Array.isArray(data.docentes)) st.docentes = data.docentes;
      if (Array.isArray(data.planillas) && data.planillas.length) {
        st.planillas = data.planillas;
        if (typeof guardarPlanillasLocales360 === "function") guardarPlanillasLocales360(st.planillas);
      }
    }
    if (typeof window.sincronizarResumenDireccion360 === "function") {
      window.sincronizarResumenDireccion360({ silencioso: true });
    }
  }

  const items = [
    { id: "panel",       ic: "📊", label: "Panel",             sub: "Resumen y curso" },
    { id: "asistencia",  ic: "✅", label: "Asistencia",        sub: "Toma de lista" },
    { id: "notasRapida", ic: "📝", label: "Carga rápida",      sub: "Directo a Planilla MEC" },
    { id: "tareas",      ic: "✨", label: "Tareas y Exámenes", sub: "Crear, revisar y volcar" },
    { id: "cotejo",      ic: "☑️", label: "Lista de cotejo",   sub: "10 indicadores" },
    { id: "notas",       ic: "📈", label: "Calificaciones",    sub: "Puntajes y Planilla MEC" },
    { id: "informes",    ic: "📄", label: "Informes",          sub: "Trimestrales" },
    { id: "uniforme",    ic: "👕", label: "Uniforme",          sub: "Control diario (sin duplicar)" },
    { id: "whatsapp",    ic: "💬", label: "Aviso a familias",  sub: "Por WhatsApp" },
    { id: "mensajes",    ic: "✉️", label: "Mensajes",          sub: "Padres y encargados" },
    { id: "avisos",      ic: "📢", label: modoUnif ? "Avisos publicados" : "Avisos Dirección", sub: modoUnif ? "Ver / confirmar" : "Con acuse de lectura" },
    { id: "recursos",    ic: "📚", label: "Cuadernillos / Recursos", sub: "Agregar enlaces y PDFs" },
    ...(modoUnif ? [
      { id: "dir_resumen_mec", ic: "📈", label: "Resumen MEC (1–5)",  sub: "Aprobados y notas" },
      { id: "dir_cursos",      ic: "📑", label: "Mis planillas / Exig.", sub: "Exigencia % y Sheets" },
      { id: "dir_alumnos",     ic: "👥", label: "Mis alumnos",        sub: "Importar / depurar" },
      { id: "dir_avisos",      ic: "📣", label: "Publicar avisos",    sub: "A familias y alumnos" },
      { id: "dir_familias",    ic: "👁️", label: "Accesos familias",   sub: "Ingresos a la app" },
      { id: "dir_diagnostico", ic: "🩺", label: "Autodiagnóstico",    sub: "Estado de conexión" }
    ] : [])
  ];

  const vistaInicial = (opciones && opciones.vista) ? opciones.vista : "panel";
  construirNavegacion(items, renderVistaDocente, vistaInicial);

  const asigs = (data && data.asignaciones) || [];
  if (asigs.length > 0) {
    const idxDeseado = (opciones && Number.isInteger(opciones.idxCurso) && opciones.idxCurso < asigs.length)
      ? opciones.idxCurso
      : 0;
    cargarCursoDocente(idxDeseado).then(() => renderVistaDocente(vistaInicial));
  } else {
    renderVistaDocente(vistaInicial);
  }
}

async function cargarCursoDocente(idx) {
  const asigs = (APP.sesion && APP.sesion.asignaciones) || [];
  const i = Math.max(0, Math.min(Number(idx) || 0, Math.max(0, asigs.length - 1)));
  const asig = asigs[i];
  if (!asig) return false;

  DOC_CTX.idxCurso = i;
  DOC_CTX.asig = asig;
  DOC_CTX.notasPreviasRapida = {};
  DOC_CTX.colActualRapida = null;

  try {
    const q = `action=getDatosCursoDocente&grado=${encodeURIComponent(asig.Grado_Curso)}&seccion=${encodeURIComponent(asig.Seccion)}&turno=${encodeURIComponent(asig.Turno)}&materia=${encodeURIComponent(asig.Materia)}&ci_docente=${encodeURIComponent(APP.sesion.usuario.ci)}&token=${encodeURIComponent(APP.escuela.token || "")}&_t=${Date.now()}`;
    const res = await fetch(`${APP.escuela.urlScript}?${q}`, { redirect: "follow" });
    const d = await res.json();
    if (!d || d.status === "error") {
      toast("⚠️ " + ((d && d.mensaje) || "No se pudieron cargar los datos del curso."));
      return false;
    }
    DOC_CTX.curso = {
      alumnos: Array.isArray(d.alumnos) ? d.alumnos : [],
      evaluaciones: Array.isArray(d.evaluaciones) ? d.evaluaciones : [],
      calificaciones: Array.isArray(d.calificaciones) ? d.calificaciones : [],
      tareas: Array.isArray(d.tareas) ? d.tareas : [],
      entregas: Array.isArray(d.entregas) ? d.entregas : [],
      informes: Array.isArray(d.informes) ? d.informes : [],
      mensajes: Array.isArray(d.mensajes) ? d.mensajes : []
    };
    return true;
  } catch (e) {
    toast("⚠️ Error de red al cargar el curso: " + (e.message || e));
    return false;
  }
}

function docGetEtapaActiva_() {
  const sel = document.getElementById("nrEtapa");
  if (sel && sel.value) {
    DOC_CTX.etapaActual = sel.value;
    return sel.value;
  }
  return DOC_CTX.etapaActual || "E1";
}

function docCambiarEtapaRapida(val) {
  DOC_CTX.etapaActual = val || "E1";
  DOC_CTX.colActualRapida = null;
  DOC_CTX.notasPreviasRapida = {};
  const b = document.getElementById("nrBannerCol");
  if (b) b.style.display = "none";
}

function renderVistaDocente(sec) {
  const c = document.getElementById("appContent");

  // En Modo Docente Independiente, las pestañas de administración se renderizan directo en el mismo panel
  if (docEsModoUnificado_() && String(sec || "").startsWith("dir_") && typeof renderDireccion === "function") {
    const mapaDir = {
      dir_resumen_mec: "resumen_mec",
      dir_cursos: "cursos",
      dir_alumnos: "alumnos",
      dir_avisos: "avisos_fam",
      dir_familias: "familias",
      dir_diagnostico: "diagnostico"
    };
    const tabDir = mapaDir[sec];
    if (tabDir) {
      renderDireccion(c, tabDir);
      return;
    }
  }

  const asigs = (APP.sesion && APP.sesion.asignaciones) || [];
  if (!asigs.length) {
    if (docEsModoUnificado_()) {
      c.innerHTML = `
        <div class="card" style="border-top:4px solid var(--blue)">
          <div class="card-title">👩‍🏫 ¡Bienvenido a tu Aula Digital 360!</div>
          <p style="color:var(--muted);margin-bottom:12px">Todavía no tienes materias cargadas en <b>CONFIG_MATERIAS</b>. Puedes comenzar vinculando tu planilla del MEC e importando tus alumnos desde aquí mismo:</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-primary" onclick="seleccionarMenu('dir_cursos')">📑 Mis planillas MEC</button>
            <button type="button" class="btn btn-success" onclick="seleccionarMenu('dir_alumnos')">👥 Mis alumnos</button>
            <button type="button" class="btn btn-ghost" onclick="seleccionarMenu('dir_diagnostico')">🩺 Autodiagnóstico</button>
          </div>
        </div>
      `;
    } else {
      c.innerHTML = `<div class="card"><div class="card-title">👩‍🏫 Sin cátedras asignadas</div><p style="color:var(--muted)">Solicite a Dirección que le asigne su grado o materias en el módulo "Docentes" o "Cursos y planillas".</p></div>`;
    }
    return;
  }

  const selectorCursoHTML = `
    <div class="card" style="padding:12px 16px;background:#EFF6FF;border-color:#BFDBFE">
      <label style="font-size:11.5px;font-weight:700;color:var(--navy);display:block;margin-bottom:4px">CURSO Y MATERIA ACTIVA:</label>
      <select id="selCursoDocActivo" class="select" onchange="cargarCursoDocente(Number(this.value)).then(()=>renderVistaDocente('${sec}'))">
        ${asigs.map((m, i) => `<option value="${i}" ${i === DOC_CTX.idxCurso ? "selected" : ""}>${docEsc_(m.Grado_Curso)} "${docEsc_(m.Seccion)}" (${docEsc_(m.Turno)}) — ${docEsc_(m.Materia)}</option>`).join("")}
      </select>
    </div>
  `;

  const { alumnos, evaluaciones, tareas, entregas, mensajes } = DOC_CTX.curso;
  const hoy = new Date().toISOString().split("T")[0];

  if (sec === "panel") {
    const porRevisar = entregas.filter(e => String(e.Estado_Revision || "").toUpperCase() === "PENDIENTE_REVISION").length;
    c.innerHTML = selectorCursoHTML + `
      <div class="kpis">
        <div class="kpi blue"><span>Alumnos</span><b>${alumnos.length}</b><small>${docEsc_(DOC_CTX.asig.Grado_Curso)} "${docEsc_(DOC_CTX.asig.Seccion)}"</small></div>
        <div class="kpi green"><span>Tareas / Exámenes</span><b>${tareas.length}</b><small>${docEsc_(DOC_CTX.asig.Materia)}</small></div>
        <div class="kpi amber"><span>Por revisar</span><b>${porRevisar}</b><small>Respuestas breves / fotos</small></div>
        <div class="kpi navy"><span>Mensajes</span><b>${mensajes.length}</b><small>De familias</small></div>
      </div>
      <div class="card">
        <div class="card-title">📋 Accesos rápidos del día</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
          <button type="button" class="btn btn-primary" onclick="seleccionarMenu('asistencia')">✅ Pasar Lista</button>
          <button type="button" class="btn btn-success" onclick="seleccionarMenu('notasRapida')">📝 Carga Rápida de Notas</button>
          <button type="button" class="btn btn-ghost" onclick="seleccionarMenu('tareas');docAbrirBuilderInteractiva()">✨ Crear Examen / Tarea</button>
          <button type="button" class="btn btn-ghost" onclick="seleccionarMenu('uniforme')">👕 Control Uniforme</button>
          <button type="button" class="btn btn-ghost" onclick="seleccionarMenu('tareas')">📥 Revisar Entregas (${entregas.length})</button>
          <button type="button" class="btn btn-ghost" onclick="seleccionarMenu('cotejo')">☑️ Lista de Cotejo (10)</button>
        </div>
      </div>
      <div class="card" style="margin-top:12px;border-top:4px solid var(--green)">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px">
          <div>
            <div class="card-title" style="margin:0">📚 Todas mis tareas y exámenes (todos mis cursos)</div>
            <div class="card-sub" style="margin:0">Acceso directo sin necesidad de cambiar la materia arriba</div>
          </div>
          <button type="button" class="btn btn-ghost" onclick="docCargarTodasTareasPanel(true)">🔄 Actualizar lista</button>
        </div>
        <div id="boxTodasTareasPanel"><small style="color:var(--muted)">⏳ Cargando tareas de todos sus cursos...</small></div>
      </div>
    `;
    setTimeout(() => docCargarTodasTareasPanel(false), 120);
  }

  if (sec === "notasRapida") {
    const etapaSel = DOC_CTX.etapaActual || "E1";
    const catSel = DOC_CTX.categoriaRapida || "CAPACIDAD";
    c.innerHTML = selectorCursoHTML + `
      <div class="card" style="border-top:4px solid var(--blue)">
        <div class="card-title">📝 Carga Rápida de Notas (Motor Interno MEC — sin hojas externas)</div>
        <div class="card-sub">Guarda directo en la App y calcula automáticamente la calificación 1–5 según la <b>Exigencia %</b> de la materia. Si aún usas planilla externa MEC, también puedes volcarla opcionalmente.</div>
        <div class="grid2" style="margin-bottom:8px">
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--navy)">Etapa del año lectivo</label>
            <select id="nrEtapa" class="select" onchange="docCambiarEtapaRapida(this.value)">
              <option value="E1" ${etapaSel === "E1" ? "selected" : ""}>1.ª Etapa (Feb–Jun)</option>
              <option value="E2" ${etapaSel === "E2" ? "selected" : ""}>2.ª Etapa (Jul–Nov)</option>
            </select>
          </div>
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--navy)">Categoría MEC</label>
            <select id="nrCategoria" class="select" onchange="docCambiarCategoriaRapida(this.value)">
              <option value="CAPACIDAD" ${catSel === "CAPACIDAD" ? "selected" : ""}>📘 Capacidad (70%)</option>
              <option value="CLASE" ${catSel === "CLASE" ? "selected" : ""}>✅ Actividad en clase (checks Logrado)</option>
              <option value="PROYECTO" ${catSel === "PROYECTO" ? "selected" : ""}>🏆 Proyecto Institucional (30%)</option>
            </select>
          </div>
        </div>
        <div class="grid2" style="margin-bottom:8px">
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Instrumento / Nombre de la actividad</label>
            <input id="nrInstrumento" class="input" placeholder="Ej: Prueba Escrita 1 / Proyecto Feria / Tarea en clase">
          </div>
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Total de puntos</label>
            <input id="nrTotalPts" type="number" min="0.5" step="0.5" class="input" value="${catSel === "CLASE" ? 1 : 20}" oninput="docActualizarMaxPuntajes()" ${catSel === "CLASE" ? "disabled" : ""}>
          </div>
        </div>
        <div id="nrBannerCol" style="display:none;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:8px;padding:8px 12px;margin-bottom:10px;font-size:12.5px;color:#1E3A8A"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
          <button id="btnGuardarInternoMEC" type="button" class="btn btn-success" onclick="docGuardarEnMotorInternoMEC()">💾 Guardar en la App (Calcula 1–5)</button>
          <button type="button" class="btn btn-ghost" onclick="docCompletarVaciosCero()">${catSel === "CLASE" ? "✅ Marcar todos Logrado" : "0️⃣ Completar vacíos con 0"}</button>
          <button type="button" class="btn btn-ghost" onclick="docAbrirModalCargarActuales()">👁️ Cargar externa</button>
          <button type="button" class="btn btn-primary" onclick="docAbrirModalVolcarOficial('RAPIDA')">📤 Volcar externa (opc.)</button>
        </div>
        <div id="docTablaNotasWrap" class="table-wrap"></div>
      </div>
    `;
    docRenderListaNotasRapida();
  }

  if (sec === "asistencia") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card">
        <div class="card-title">✅ Toma de lista diaria</div>
        <div class="grid2" style="margin-bottom:10px">
          <div><label style="font-size:12px;font-weight:700">Fecha</label><input type="date" id="docAsisFecha" class="input" value="${hoy}"></div>
          <div><label style="font-size:12px;font-weight:700">Tipo de registro</label>
            <select id="docAsisModo" class="select">
              <option value="OFICIAL">Oficial del día (visible a familias)</option>
              <option value="MATERIA">Por Materia (${docEsc_(DOC_CTX.asig.Materia)})</option>
            </select>
          </div>
        </div>
        ${alumnos.map((al, idx) => `
          <div class="list-item">
            <div class="avatar">${idx + 1}</div>
            <div style="flex:1"><b>${docEsc_(al.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">CI: ${docEsc_(al.CI_Alumno)}</small></div>
            <select class="select doc-asist-sel" data-ci="${docEsc_(al.CI_Alumno)}" style="width:155px">
              <option value="P">✅ Presente (P)</option>
              <option value="A">❌ Ausente (A)</option>
              <option value="T">🕒 Tardía (T)</option>
              <option value="J">📝 Justificado (J)</option>
            </select>
          </div>
        `).join("") || `<p style="color:var(--muted)">No hay estudiantes activos en este curso.</p>`}
        <button type="button" class="btn btn-primary" style="width:100%;justify-content:center;margin-top:10px" onclick="docGuardarAsistencia()" ${!alumnos.length ? "disabled" : ""}>💾 Guardar asistencia en Drive</button>
      </div>
    `;
  }

  if (sec === "tareas") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
          <div>
            <div class="card-title">✨ Tareas y Evaluaciones</div>
            <div class="card-sub" style="margin:0">Cree exámenes interactivos o tareas de cuaderno, imprima en PDF, edite, elimine, revise respuestas breves y envíe notas a la Planilla MEC</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-ghost" onclick="docAbrirModalCuaderno()">📸 + Tarea de Cuaderno</button>
            <button type="button" class="btn btn-primary" onclick="docAbrirBuilderInteractiva()">✨ + Crear Examen / Tarea Interactiva</button>
          </div>
        </div>
        <div style="margin-top:14px">
          ${tareas.map(t => {
            const idTar = String(t.ID_Tarea).trim();
            const entsTar = entregas.filter(e => String(e.ID_Tarea).trim() === idTar);
            const pendRev = entsTar.filter(e => String(e.Estado_Revision || "").toUpperCase() === "PENDIENTE_REVISION").length;
            let cfg = {};
            try { cfg = JSON.parse(t.Consigna_Preguntas_JSON || "{}"); } catch (e) {}
            const cantItems = (cfg.preguntas || []).length;
            const maxInt = Number(cfg.maxIntentos || 0);
            return `
              <div class="list-item" style="align-items:flex-start;border-left:4px solid ${t.Tipo_Tarea === 'INTERACTIVA' ? 'var(--green)' : 'var(--blue)'}">
                <div class="avatar">${t.Tipo_Tarea === "INTERACTIVA" ? "✨" : "📸"}</div>
                <div style="flex:1;min-width:190px">
                  <b>${docEsc_(t.Titulo)}</b>
                  <span class="pill ${t.Tipo_Tarea === 'INTERACTIVA' ? 'pill-green' : 'pill-gray'}">${t.Tipo_Tarea === 'INTERACTIVA' ? 'INTERACTIVA' : 'CUADERNO'}</span>
                  <div style="font-size:12px;color:var(--muted);margin-top:3px">
                    Turno: ${docEsc_(t.Turno_Destino)} · Puntaje total: <b>${docEsc_(t.Total_Puntos)} pts</b> ${cantItems ? `· ${cantItems} ítems` : ""} ${t.Tipo_Tarea === "INTERACTIVA" ? `· Intentos: <b>${maxInt > 0 ? maxInt : "Ilimitados"}</b>` : ""}
                  </div>
                  ${cfg.materialEnlace && /^https?:\/\//i.test(String(cfg.materialEnlace).trim()) ? `<div style="font-size:11.5px;margin-top:3px"><a href="${docEsc_(cfg.materialEnlace)}" target="_blank" rel="noopener noreferrer">🔗 Enlace de apoyo ↗</a></div>` : ""}
                  <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">
                    <span class="pill pill-blue">📊 ${entsTar.length} / ${alumnos.length} entregados</span>
                    ${pendRev > 0 ? `<span class="pill pill-amber">✍️ ${pendRev} por calificar respuesta breve</span>` : ""}
                  </div>
                </div>
                <div style="display:flex;flex-direction:column;gap:6px;min-width:120px">
                  <button type="button" class="btn btn-primary" style="padding:6px 10px;font-size:12px;justify-content:center" onclick="document.getElementById('selTarSeg').value='${docEsc_(idTar)}';docRenderEntregas();document.getElementById('cardSeguimiento').scrollIntoView({behavior:'smooth'})">👁️ Revisar</button>
                  <button type="button" class="btn btn-ghost" style="padding:6px 10px;font-size:12px;justify-content:center" onclick="docImprimirTareaPDF('${docEsc_(idTar)}')">🖨️ Imprimir / PDF</button>
                  <button type="button" class="btn btn-ghost" style="padding:6px 10px;font-size:12px;justify-content:center" onclick="docAbrirEditarTarea('${docEsc_(idTar)}')">✏️ Editar</button>
                  <button type="button" class="btn btn-ghost" style="padding:6px 10px;font-size:12px;color:#B91C1C;justify-content:center" onclick="docEliminarTarea('${docEsc_(idTar)}')">🗑️ Eliminar</button>
                </div>
              </div>
            `;
          }).join("") || "<p style='color:var(--muted);font-size:13px'>No hay tareas publicadas en esta materia todavía.</p>"}
        </div>
      </div>
      <div class="card" id="cardSeguimiento">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
          <div>
            <div class="card-title" style="margin:0">📥 Seguimiento, calificación manual y Planilla Oficial MEC</div>
            <div class="card-sub" style="margin:0">Toque <b>Revisar / Calificar</b> en cada alumno para ver su examen y puntuar respuestas breves</div>
          </div>
          <button type="button" class="btn btn-ghost" onclick="docRefrescarEntregas()">🔄 Recargar entregas</button>
        </div>
        <select id="selTarSeg" class="select" onchange="docRenderEntregas()" style="margin-bottom:10px">
          ${tareas.map(t => `<option value="${docEsc_(t.ID_Tarea)}">${docEsc_(t.Titulo)} (${docEsc_(t.Tipo_Tarea)} · ${docEsc_(t.Total_Puntos)} pts)</option>`).join("") || "<option value=''>Sin tareas</option>"}
        </select>
        <div id="boxEntregas"></div>
        <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border);display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between">
          <span style="font-size:12px;color:var(--muted)">Una vez calificadas las entregas, envíe los puntajes a la planilla:</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-ghost" onclick="docTrasladarAPlanilla()">📊 Guardar en Calificaciones App</button>
            <button type="button" class="btn btn-success" onclick="docAbrirModalVolcarOficial('TAREA')">📤 Guardar en Planilla Oficial MEC (ACT/PROY)</button>
          </div>
        </div>
      </div>
    `;
    docRenderEntregas();
  }

  if (sec === "cotejo") {
    const cotejos = (evaluaciones || []).filter(ev => {
      const txt = JSON.stringify(ev || {}).toUpperCase();
      return txt.includes("COTEJO") || Boolean(ev.Indicadores_JSON || ev.Indicadores);
    });
    c.innerHTML = selectorCursoHTML + `
      <div class="card">
        <div class="card-title">☑️ Lista de cotejo (10 indicadores institucionales)</div>
        <div class="card-sub">Complete la capacidad y los indicadores, o <b>péguelos directamente desde Excel</b>.</div>
        <div class="grid2" style="margin-bottom:8px">
          <select id="cotEtapa" class="select"><option value="1">1.ª Etapa</option><option value="2">2.ª Etapa</option></select>
          <input id="cotFecha" type="date" class="input" value="${hoy}">
        </div>
        <div style="margin-bottom:8px">
          <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Categoría MEC</label>
          <select id="cotCategoria" class="select">
            <option value="CAPACIDAD">📘 Capacidad (70%)</option>
            <option value="PROYECTO">🏆 Proyecto Institucional (30%)</option>
          </select>
        </div>
        <input id="cotTitulo" class="input" placeholder="Título de la capacidad / actividad" style="margin-bottom:10px">
        <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:10px;margin-bottom:12px">
          <label style="font-size:12px;font-weight:700;color:var(--navy);display:block;margin-bottom:4px">📋 Pegar indicadores desde Excel / Google Sheets (uno por línea)</label>
          <textarea id="cotPegarExcel" class="textarea" rows="3" placeholder="Copie la columna de indicadores en Excel y péguela aquí..." style="min-height:70px;margin-bottom:8px;background:#fff"></textarea>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <button type="button" class="btn btn-primary" onclick="docPegarIndicadoresExcel()">⬇️ Cargar indicadores en la lista</button>
            <button type="button" class="btn btn-ghost" onclick="docLimpiarIndicadoresCotejo()">🧹 Limpiar casillas</button>
          </div>
        </div>
        ${Array.from({ length: 10 }, (_, i) => `<input class="input cot-ind" placeholder="Indicador ${i + 1}" style="margin-bottom:6px">`).join("")}
        <button id="btnCrearCotejo" type="button" class="btn btn-primary" style="width:100%;justify-content:center;margin-top:8px" onclick="docGuardarCotejo()">💾 Crear lista de cotejo y calificar</button>
      </div>
      <div class="card" id="cardCalificarCotejo" style="border-top:4px solid var(--green)">
        <div class="card-title">✅ Calificar con Lista de Cotejo</div>
        <select id="selCotejoActivo" class="select" onchange="docRenderGrillaCotejo()" style="margin-bottom:12px">
          ${cotejos.map(ev => `<option value="${docEsc_(ev.ID_Eval)}">Etapa ${docEsc_(ev.Etapa)} — ${docEsc_(ev.Titulo_Actividad)} (${docEsc_(ev.Total_Puntos)} pts)</option>`).join("") || `<option value="">(Aún no hay listas de cotejo creadas en esta materia)</option>`}
        </select>
        <div id="boxGrillaCotejo"></div>
      </div>
    `;
    docRenderGrillaCotejo();
  }

  if (sec === "notas") {
    const etapaSel = DOC_CTX.etapaActual || "E1";
    c.innerHTML = selectorCursoHTML + `
      <div class="card" style="border-top:4px solid var(--navy)">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
          <div>
            <div class="card-title" style="margin:0">📊 Planilla Oficial MEC Integrada (Cálculo automático 1–5)</div>
            <div class="card-sub" style="margin:0">Calculado dentro de la app con el porcentaje de exigencia de esta materia — sin depender de hojas externas.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <select id="selEtapaPlanillaInt" class="select" style="width:auto;min-width:140px;padding:7px 10px;font-size:12.5px;font-weight:700" onchange="DOC_CTX.etapaActual=this.value;docCargarPlanillaInternaMEC()">
              <option value="E1" ${etapaSel === "E1" ? "selected" : ""}>1.ª Etapa (E1)</option>
              <option value="E2" ${etapaSel === "E2" ? "selected" : ""}>2.ª Etapa (E2)</option>
            </select>
            <button type="button" class="btn btn-ghost" onclick="docCargarPlanillaInternaMEC()">🔄 Actualizar</button>
            <button type="button" class="btn btn-ghost" onclick="docExportarPlanillaInternaCSV()">📥 Excel</button>
            <button type="button" class="btn btn-primary" onclick="docImprimirPlanillaInternaPDF()">🖨️ PDF</button>
          </div>
        </div>
        <div id="boxPlanillaInternaMEC"><small style="color:var(--muted)">⏳ Calculando planilla y calificaciones 1–5...</small></div>
      </div>

      <div class="card">
        <div class="card-title">✏️ Editar evaluación individual</div>
        <select id="selEval" class="select" onchange="docRenderNotas()" style="margin-bottom:10px">
          ${evaluaciones.map(ev => `<option value="${docEsc_(ev.ID_Eval)}">Etapa ${docEsc_(ev.Etapa)} — ${docEsc_(ev.Titulo_Actividad)} (${docEsc_(ev.Total_Puntos)} pts)</option>`).join("") || "<option value=''>Sin evaluaciones</option>"}
        </select>
        <div id="boxGrillaNotas"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
          <button type="button" class="btn btn-primary" onclick="docGuardarNotas()">💾 Guardar en App</button>
          <button type="button" class="btn btn-success" onclick="docAbrirModalVolcarOficial('EVAL')">📤 Volcar a externa (opc.)</button>
        </div>
      </div>
    `;
    docRenderNotas();
    docCargarPlanillaInternaMEC();
  }

  if (sec === "informes") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card">
        <div class="card-title">📄 Informes trimestrales por alumno</div>
        <div class="grid2" style="margin-bottom:8px">
          <select id="infTrim" class="select"><option value="1er Trimestre">1.er Trimestre</option><option value="2do Trimestre">2.do Trimestre</option><option value="3er Trimestre">3.er Trimestre</option></select>
          <select id="infAl" class="select">${alumnos.map(al => `<option value="${docEsc_(al.CI_Alumno)}">${docEsc_(al.Apellidos_Nombres)}</option>`).join("")}</select>
        </div>
        <textarea id="infTxt" class="textarea" placeholder="Redacte el informe pedagógico trimestral..." style="margin-bottom:10px"></textarea>
        <button type="button" class="btn btn-primary" onclick="docGuardarInforme()">💾 Guardar informe</button>
      </div>
    `;
  }

  if (sec === "uniforme") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card" style="border-top:4px solid var(--blue)">
        <div class="card-title">👕 Control Diario de Uniforme (REGISTRO_UNIFORME)</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
          <input id="uniFecha" type="date" class="input" value="${hoy}" style="width:180px">
          <button type="button" class="btn btn-primary" onclick="docMarcarTodosUniforme('Completo')">✅ Marcar todos Completo</button>
          <button type="button" class="btn btn-success" onclick="docGuardarUniforme()" ${!alumnos.length ? "disabled" : ""}>💾 Guardar en REGISTRO_UNIFORME</button>
        </div>
        <div class="table-wrap">
          <table>
            <tr><th>Estudiante (C.I.)</th><th style="width:170px">Estado del Uniforme</th><th>Observación</th></tr>
            ${alumnos.map(al => `
              <tr>
                <td><b>${docEsc_(al.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">CI: ${docEsc_(al.CI_Alumno)}</small></td>
                <td><select class="select uni-sel" data-ci="${docEsc_(al.CI_Alumno)}" style="padding:7px 8px;font-size:12.5px"><option value="Completo">Completo</option><option value="Incompleto">Incompleto</option><option value="Sin uniforme">Sin uniforme</option></select></td>
                <td><input id="uniObs_${docEsc_(al.CI_Alumno)}" class="input" placeholder="Ej: Falta corbata / calzado" style="padding:7px 8px;font-size:12.5px"></td>
              </tr>
            `).join("") || `<tr><td colspan="3" style="text-align:center;color:var(--muted)">No hay estudiantes activos.</td></tr>`}
          </table>
        </div>
      </div>
    `;
  }

  if (sec === "whatsapp") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card">
        <div class="card-title">💬 Aviso directo a familias por WhatsApp</div>
        <select id="wspPlantilla" class="select" style="margin-bottom:10px">
          <option value="ausencia">Recordatorio de ausencia en clase</option>
          <option value="tarea">Aviso de tarea pendiente</option>
          <option value="reunion">Citación a entrevista</option>
          <option value="felicitacion">Felicitación por desempeño</option>
        </select>
        ${alumnos.map((al, i) => `<div class="list-item"><div style="flex:1"><b>${docEsc_(al.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">Enc: ${docEsc_(al.Nombre_Encargado || "—")} (${docEsc_(al.WhatsApp_Encargado || "Sin tel.")})</small></div><button type="button" class="btn btn-whatsapp" onclick="docAbrirWspIdx(${i})">📲 Enviar</button></div>`).join("") || `<p style="color:var(--muted)">Sin alumnos.</p>`}
      </div>
    `;
  }

  if (sec === "mensajes") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card">
        <div class="card-title">✉️ Mensajes con padres y encargados</div>
        <select id="msgAl" class="select" style="margin-bottom:8px">${alumnos.map(al => `<option value="${docEsc_(al.CI_Alumno)}">${docEsc_(al.Apellidos_Nombres)}</option>`).join("")}</select>
        <input id="msgTxt" class="input" placeholder="Escriba su mensaje o respuesta..." style="margin-bottom:8px" onkeypress="if(event.key==='Enter')docEnviarMsg()">
        <button type="button" class="btn btn-primary" onclick="docEnviarMsg()">📤 Enviar mensaje</button>
        <div style="margin-top:14px">${mensajes.slice().reverse().map(m => `<div class="list-item"><div><b>${docEsc_(m.Remitente_Nombre)}</b> <small>(${docEsc_(m.Fecha_Hora)})</small><br>${docEsc_(m.Texto)}</div></div>`).join("") || "<small>Sin mensajes aún.</small>"}</div>
      </div>
    `;
  }

  if (sec === "avisos") {
    const ci = String(APP.sesion.usuario.ci);
    c.innerHTML = `<div class="card"><div class="card-title">📢 Avisos de Dirección (con acuse de lectura)</div>${(APP.sesion.comunicados || []).map(av => {
      let leidos = [];
      try { leidos = JSON.parse(av.Leido_Por_JSON || "[]"); } catch (e) {}
      const ok = leidos.some(l => String(l.ci) === ci);
      return `<div class="list-item"><div style="flex:1"><b>${docEsc_(av.Titulo)}</b> <small>(${docEsc_(av.Fecha)})</small><p style="margin-top:4px;font-size:13px">${docEsc_(av.Mensaje)}</p></div>${ok ? `<span class="pill pill-green">✓ Leído</span>` : `<button type="button" class="btn btn-primary" onclick="docConfirmarAviso('${docEsc_(av.ID_Aviso)}',this)">Confirmar lectura</button>`}</div>`;
    }).join("") || "<small>Sin circulares internas.</small>"}</div>`;
  }

  if (sec === "recursos") {
    const recursos = (APP.sesion && Array.isArray(APP.sesion.recursos)) ? APP.sesion.recursos : [];
    const asigAct = DOC_CTX.asig || {};
    c.innerHTML = selectorCursoHTML + `
      <div class="card" style="border-top:4px solid var(--blue)">
        <div class="card-title">➕ Agregar Cuadernillo, PDF o Enlace de Recurso</div>
        <div class="card-sub">Comparta enlaces de Google Drive, cuadernillos MEC, videos educativos o plataformas con sus estudiantes y familias.</div>
        <div class="grid2" style="margin-bottom:8px">
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Título del recurso / cuaderno</label>
            <input id="recTitulo" class="input" placeholder="Ej: Cuadernillo de Matemática Unidad 3">
          </div>
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Tipo</label>
            <select id="recTipo" class="select">
              <option value="CUADERNILLO">📚 Cuadernillo MEC / Guía</option>
              <option value="PDF">📄 Documento PDF</option>
              <option value="ENLACE">🔗 Enlace web / Drive</option>
              <option value="VIDEO">🎬 Video educativo</option>
              <option value="PLATAFORMA">💻 Plataforma interactiva</option>
            </select>
          </div>
        </div>
        <div class="grid2" style="margin-bottom:8px">
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Grado / Curso</label>
            <input id="recGrado" class="input" value="${docEsc_(asigAct.Grado_Curso || "TODOS")}">
          </div>
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Materia</label>
            <input id="recMateria" class="input" value="${docEsc_(asigAct.Materia || "GENERAL")}">
          </div>
        </div>
        <div style="margin-bottom:10px">
          <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Enlace (URL completa con https://)</label>
          <input id="recUrl" type="url" class="input" placeholder="https://drive.google.com/... o https://...">
        </div>
        <button id="btnAgregarRecurso" type="button" class="btn btn-primary" onclick="docAgregarRecurso()">📤 Agregar recurso / cuadernillo</button>
      </div>
      <div class="card">
        <div class="card-title">📚 Cuadernillos del MEC, PDFs y Enlaces publicados</div>
        ${recursos.map((r, i) => `
          <div class="list-item">
            <div class="avatar">${r.Tipo_Recurso === "VIDEO" ? "🎬" : (r.Tipo_Recurso === "PDF" ? "📄" : (r.Tipo_Recurso === "ENLACE" ? "🔗" : "📚"))}</div>
            <div style="flex:1;min-width:180px">
              <b>${docEsc_(r.Titulo)}</b>
              <br><small style="color:var(--muted)">${docEsc_(r.Grado_Curso)} · ${docEsc_(r.Materia)} · ${docEsc_(r.Tipo_Recurso || "ENLACE")}</small>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              ${/^https?:\/\//i.test(String(r.URL_Enlace || "").trim()) ? `<a href="${docEsc_(r.URL_Enlace)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">Abrir ↗</a>` : ""}
              <button type="button" class="btn btn-ghost" style="color:#B91C1C" onclick="docEliminarRecurso(${i})">🗑️</button>
            </div>
          </div>
        `).join("") || "<small style='color:var(--muted)'>Aún no hay recursos cargados.</small>"}
      </div>
    `;
  }
}

async function docCargarTodasTareasPanel(forzar) {
  const box = document.getElementById("boxTodasTareasPanel");
  if (!box) return;
  const asigsRaw = (APP.sesion && APP.sesion.asignaciones) || [];
  if (!asigsRaw.length) {
    box.innerHTML = `<small style="color:var(--muted)">No tiene cursos asignados.</small>`;
    return;
  }
  if (DOC_CTX.cargandoTodasTareas) return;
  if (forzar || !window.DOC_TODAS_TAREAS_CACHE) {
    DOC_CTX.cargandoTodasTareas = true;
    const mapaAsigs = new Map();
    asigsRaw.forEach((a, i) => {
      const clave = [a.Grado_Curso, a.Seccion, a.Turno, a.Materia].map(x => String(x || "").trim().toUpperCase()).join("|");
      if (!mapaAsigs.has(clave)) mapaAsigs.set(clave, { idxCurso: i, asig: a });
    });
    const asigsUnicas = Array.from(mapaAsigs.values());
    box.innerHTML = `<small style="color:var(--muted)">⏳ Cargando ${asigsUnicas.length} curso(s) en paralelo...</small>`;
    try {
      const resultados = await Promise.all(asigsUnicas.map(({ idxCurso, asig }) => {
        const q = `action=getDatosCursoDocente&grado=${encodeURIComponent(asig.Grado_Curso)}&seccion=${encodeURIComponent(asig.Seccion)}&turno=${encodeURIComponent(asig.Turno)}&materia=${encodeURIComponent(asig.Materia)}&ci_docente=${encodeURIComponent(APP.sesion.usuario.ci)}&token=${encodeURIComponent(APP.escuela.token || "")}&_t=${Date.now()}`;
        return fetch(`${APP.escuela.urlScript}?${q}`, { redirect: "follow" }).then(r => r.json()).then(d => ({ idxCurso, asig, d })).catch(() => null);
      }));
      const mapaTareas = new Map();
      resultados.forEach(res => {
        if (!res || !res.d) return;
        const { idxCurso, asig, d } = res;
        (d.tareas || []).forEach(t => {
          const idTar = String(t.ID_Tarea || "").trim();
          const claveTar = [asig.Grado_Curso, asig.Seccion, asig.Turno, asig.Materia, idTar].map(x => String(x || "").trim().toUpperCase()).join("|");
          if (mapaTareas.has(claveTar)) return;
          const ents = (d.entregas || []).filter(e => String(e.ID_Tarea).trim() === idTar);
          const pend = ents.filter(e => String(e.Estado_Revision || "").toUpperCase() === "PENDIENTE_REVISION").length;
          mapaTareas.set(claveTar, { idxCurso, asig, tarea: t, cantEntregas: ents.length, totalAlumnos: (d.alumnos || []).length, porRevisar: pend });
        });
      });
      window.DOC_TODAS_TAREAS_CACHE = Array.from(mapaTareas.values());
    } finally {
      DOC_CTX.cargandoTodasTareas = false;
    }
  }
  const items = window.DOC_TODAS_TAREAS_CACHE || [];
  if (!items.length) {
    box.innerHTML = `<small style="color:var(--muted)">Aún no ha creado tareas en ninguno de sus cursos.</small>`;
    return;
  }
  box.innerHTML = items.map(it => `
    <div class="list-item" style="flex-wrap:wrap;gap:8px;border-left:4px solid ${it.tarea.Tipo_Tarea === 'INTERACTIVA' ? 'var(--green)' : 'var(--blue)'}">
      <div style="flex:1;min-width:200px">
        <b>${docEsc_(it.tarea.Titulo)}</b>
        <span class="pill ${it.tarea.Tipo_Tarea === 'INTERACTIVA' ? 'pill-green' : 'pill-gray'}">${docEsc_(it.tarea.Tipo_Tarea)}</span>
        <div style="font-size:12px;color:var(--muted);margin-top:2px">${docEsc_(it.asig.Grado_Curso)} "${docEsc_(it.asig.Seccion)}" (${docEsc_(it.asig.Turno)}) — <b>${docEsc_(it.asig.Materia)}</b></div>
        <div style="margin-top:4px;display:flex;gap:6px;flex-wrap:wrap">
          <span class="pill pill-blue">📊 ${it.cantEntregas} / ${it.totalAlumnos} entregados</span>
          ${it.porRevisar > 0 ? `<span class="pill pill-amber">✍️ ${it.porRevisar} por revisar</span>` : ""}
        </div>
      </div>
      <button type="button" class="btn btn-primary" onclick="docIrATareaDesdePanel(${it.idxCurso}, '${docEsc_(it.tarea.ID_Tarea)}')">👁️ Ir a revisar</button>
    </div>
  `).join("");
}

async function docIrATareaDesdePanel(idxCurso, idTarea) {
  await cargarCursoDocente(idxCurso);
  seleccionarMenu("tareas");
  const sel = document.getElementById("selTarSeg");
  if (sel) { sel.value = idTarea; docRenderEntregas(); }
  document.getElementById("cardSeguimiento")?.scrollIntoView({ behavior: "smooth" });
}

function docCambiarCategoriaRapida(cat) {
  DOC_CTX.categoriaRapida = (cat === "PROYECTO" || cat === "CLASE") ? cat : "CAPACIDAD";
  renderVistaDocente("notasRapida");
}

function docRenderListaNotasRapida() {
  const wrap = document.getElementById("docTablaNotasWrap");
  if (!wrap) return;
  const alumnos = (DOC_CTX.curso && DOC_CTX.curso.alumnos) ? DOC_CTX.curso.alumnos : [];
  const cat = DOC_CTX.categoriaRapida || "CAPACIDAD";
  const maxPts = Number(document.getElementById("nrTotalPts")?.value || 20);

  if (cat === "CLASE") {
    wrap.innerHTML = `
      <table>
        <tr><th style="width:45px">#</th><th>Estudiante</th><th style="width:140px;text-align:center">Logrado (1 pto)</th></tr>
        ${alumnos.map((a, i) => `
          <tr data-ci="${docEsc_(a.CI_Alumno)}" data-nombre="${docEsc_(a.Apellidos_Nombres)}">
            <td style="color:var(--muted);font-weight:700">${i + 1}</td>
            <td><b>${docEsc_(a.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">CI: ${docEsc_(a.CI_Alumno)}</small></td>
            <td style="text-align:center"><input type="checkbox" class="nr-chk-clase" data-ci="${docEsc_(a.CI_Alumno)}" style="width:20px;height:20px;cursor:pointer"></td>
          </tr>
        `).join("") || `<tr><td colspan="3" style="padding:14px;text-align:center;color:var(--muted)">No hay estudiantes activos en este curso.</td></tr>`}
      </table>
    `;
    return;
  }

  wrap.innerHTML = `
    <table>
      <tr><th style="width:45px">#</th><th>Estudiante</th><th style="width:130px;text-align:center">Puntaje (0–${maxPts})</th><th style="width:95px;text-align:center">Ausente</th></tr>
      ${alumnos.map((a, i) => `
        <tr data-ci="${docEsc_(a.CI_Alumno)}" data-nombre="${docEsc_(a.Apellidos_Nombres)}">
          <td style="color:var(--muted);font-weight:700">${i + 1}</td>
          <td><b>${docEsc_(a.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">CI: ${docEsc_(a.CI_Alumno)}</small></td>
          <td style="text-align:center"><input id="nrPts_${docEsc_(a.CI_Alumno)}" class="input nr-inp-pt" type="number" min="0" max="${maxPts}" step="0.5" data-idx="${i}" placeholder="—" style="text-align:center;font-weight:700;padding:7px 6px" onkeydown="docNavegarNota(event, ${i})" oninput="docValidarTopeNota(this)"></td>
          <td style="text-align:center"><input id="nrAus_${docEsc_(a.CI_Alumno)}" type="checkbox" style="width:18px;height:18px;cursor:pointer" onchange="docToggleAusente('${docEsc_(a.CI_Alumno)}', this.checked)"></td>
        </tr>
      `).join("") || `<tr><td colspan="4" style="padding:14px;text-align:center;color:var(--muted)">No hay estudiantes activos en este curso.</td></tr>`}
    </table>
  `;
}

async function docGuardarEnMotorInternoMEC() {
  const asig = DOC_CTX.asig;
  const etapa = docGetEtapaActiva_();
  const categoria = document.getElementById("nrCategoria")?.value || DOC_CTX.categoriaRapida || "CAPACIDAD";
  const titulo = (document.getElementById("nrInstrumento")?.value || "").trim();
  if (!titulo) return toast("⚠️ Escriba el nombre del instrumento o actividad.");

  const total_puntos = categoria === "CLASE" ? 1 : Number(document.getElementById("nrTotalPts")?.value || 20);
  const notas_por_ci = {};
  if (categoria === "CLASE") {
    document.querySelectorAll(".nr-chk-clase").forEach(chk => {
      notas_por_ci[chk.dataset.ci] = chk.checked ? 1 : 0;
    });
  } else {
    document.querySelectorAll(".nr-inp-pt").forEach(inp => {
      const tr = inp.closest("tr[data-ci]");
      if (!tr || inp.disabled || inp.value === "") return;
      notas_por_ci[tr.dataset.ci] = Number(inp.value);
    });
  }
  if (!Object.keys(notas_por_ci).length) return toast("⚠️ Cargue al menos un puntaje o marque una casilla.");

  const btn = document.getElementById("btnGuardarInternoMEC");
  if (btn) btn.disabled = true;
  toast("⏳ Guardando actividad en el Motor Interno MEC...");
  const res = await apiPostEscuela({
    action: "guardarPlanillaInterna",
    grado: asig.Grado_Curso, seccion: asig.Seccion, turno: asig.Turno, materia: asig.Materia,
    etapa, categoria, titulo, total_puntos, notas_por_ci
  });
  if (btn) btn.disabled = false;
  if (docCheckOk_(res, `✅ "${titulo}" guardado en Motor MEC (${res.guardados} alumno/s). Ver en Calificaciones.`)) {
    const inpT = document.getElementById("nrInstrumento");
    if (inpT) inpT.value = "";
    await cargarCursoDocente(DOC_CTX.idxCurso);
  }
}

async function docCargarPlanillaInternaMEC() {
  const box = document.getElementById("boxPlanillaInternaMEC");
  if (!box || !DOC_CTX.asig) return;
  const asig = DOC_CTX.asig;
  const etapa = document.getElementById("selEtapaPlanillaInt")?.value || DOC_CTX.etapaActual || "E1";
  box.innerHTML = `<small style="color:var(--muted)">⏳ Calculando planilla (${etapa})...</small>`;
  try {
    const q = `action=getPlanillaInternaMEC&grado=${encodeURIComponent(asig.Grado_Curso)}&seccion=${encodeURIComponent(asig.Seccion)}&turno=${encodeURIComponent(asig.Turno)}&materia=${encodeURIComponent(asig.Materia)}&etapa=${encodeURIComponent(etapa)}&token=${encodeURIComponent(APP.escuela.token || "")}&_t=${Date.now()}`;
    const res = await fetch(`${APP.escuela.urlScript}?${q}`, { redirect: "follow" });
    const data = await res.json();
    if (!data || data.status !== "ok") {
      box.innerHTML = `<div class="mini-alert mini-alert-red">${docEsc_((data && data.mensaje) || "Error al calcular planilla.")}</div>`;
      return;
    }
    DOC_CTX.planillaInterna = data;
    const rn = data.resumenNotas || {};
    const evs = data.evaluaciones || [];
    const filas = data.filas || [];
    const pillNota = n => n === "" ? "pill-gray" : (n >= 4 ? "pill-green" : (n >= 2 ? "pill-blue" : "pill-red"));
    const tagCat = cat => cat === "PROYECTO" ? "PROY" : (cat === "CLASE" ? "CLA" : "CAP");

    box.innerHTML = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;align-items:center">
        <span class="pill pill-blue">Exigencia: <b>${data.exigenciaPct}%</b> (mín. ${data.minCap} / ${data.capPT} pts en Capacidades)</span>
        <span class="pill pill-green">Aprobados (2–5): <b>${rn.aprobados || 0}</b> / ${rn.total || 0}</span>
        <span class="pill pill-red">1: <b>${rn["1"] || 0}</b></span>
        <span class="pill pill-gray">2: <b>${rn["2"] || 0}</b> · 3: <b>${rn["3"] || 0}</b> · 4: <b>${rn["4"] || 0}</b> · 5: <b>${rn["5"] || 0}</b></span>
      </div>
      ${evs.length ? `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Estudiante</th>
                ${evs.map(ev => `<th style="text-align:center;min-width:74px" title="${docEsc_(ev.Titulo_Actividad)}"><span style="font-size:9.5px;opacity:.85">${tagCat(ev.Categoria)} (${ev.Total_Puntos})</span><br>${docEsc_(String(ev.Titulo_Actividad).slice(0, 12))} <button type="button" onclick="docEliminarEvalInterna('${docEsc_(ev.ID_Eval)}')" title="Eliminar columna" style="background:none;border:none;color:#FCA5A5;cursor:pointer;font-weight:900">×</button></th>`).join("")}
                <th style="text-align:center">CAP PC<br><small>(${data.capPT})</small></th>
                <th style="text-align:center">PROY PC<br><small>(${data.proyPT})</small></th>
                <th style="text-align:center">TOTAL<br><small>(${data.totalPT})</small></th>
                <th style="text-align:center;background:#1E3A8A">CALIF<br><small>(1–5)</small></th>
              </tr>
            </thead>
            <tbody>
              ${filas.map((f, i) => `
                <tr>
                  <td>${i + 1}</td>
                  <td><b>${docEsc_(f.nombre)}</b><br><small style="color:var(--muted)">CI: ${docEsc_(f.ci)}</small></td>
                  ${evs.map(ev => `<td style="text-align:center">${f.notasPorEval[ev.ID_Eval] !== "" ? docEsc_(f.notasPorEval[ev.ID_Eval]) : "—"}</td>`).join("")}
                  <td style="text-align:center;font-weight:700">${docEsc_(f.capPC)}</td>
                  <td style="text-align:center;font-weight:700">${docEsc_(f.proyPC)}</td>
                  <td style="text-align:center;font-weight:700">${docEsc_(f.totalPC)}</td>
                  <td style="text-align:center"><span class="pill ${pillNota(f.nota)}" style="font-size:13.5px;font-weight:800">${f.nota === "" ? "—" : f.nota}</span></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      ` : `<div class="mini-alert mini-alert-blue">Aún no hay evaluaciones cargadas para <b>${etapa}</b>. Ve a <b>Carga rápida</b> y guarda tu primera actividad, proyecto o lista de cotejo.</div>`}
    `;
  } catch (e) {
    box.innerHTML = `<div class="mini-alert mini-alert-red">Error de red: ${docEsc_(e.message || e)}</div>`;
  }
}

async function docEliminarEvalInterna(idEval) {
  if (!confirm("¿Eliminar esta columna/evaluación y sus puntajes? Esta acción no se puede deshacer.")) return;
  const res = await apiPostEscuela({ action: "eliminarEvaluacion", id_eval: idEval });
  if (docCheckOk_(res, "🗑️ Evaluación eliminada")) {
    await cargarCursoDocente(DOC_CTX.idxCurso);
    docCargarPlanillaInternaMEC();
  }
}

function docExportarPlanillaInternaCSV() {
  const d = DOC_CTX.planillaInterna;
  if (!d || !d.filas || !d.filas.length) return toast("⚠️ No hay datos para exportar.");
  const evs = d.evaluaciones || [];
  const header = ["#", "CI", "Estudiante"].concat(evs.map(e => `${e.Titulo_Actividad} (${e.Categoria} ${e.Total_Puntos})`)).concat(["CAP_PC", "PROY_PC", "CAP_PT", "PROY_PT", "TOTAL_PC", "CALIFICACION"]);
  const rows = [header].concat(d.filas.map((f, i) => [i + 1, f.ci, f.nombre].concat(evs.map(e => f.notasPorEval[e.ID_Eval] ?? "")).concat([f.capPC, f.proyPC, f.capPT, f.proyPT, f.totalPC, f.nota])));
  descargarExcelCSV(`Planilla_MEC_${d.materia}_${d.etapa}.csv`, rows);
}

function docImprimirPlanillaInternaPDF() {
  const d = DOC_CTX.planillaInterna;
  if (!d || !d.filas || !d.filas.length) return toast("⚠️ No hay datos para imprimir.");
  const evs = d.evaluaciones || [];
  const escNombre = (APP.escuela && APP.escuela.nombre) || "Institución Educativa";
  const escCiudad = (APP.escuela && APP.escuela.ciudad) || "Paraguay";
  const win = window.open("", "_blank", "width=1050,height=740");
  if (!win) return toast("⚠️ Permita ventanas emergentes para imprimir.");
  win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Planilla MEC ${docEsc_(d.materia)}</title>
    <style>body{font-family:Arial,sans-serif;font-size:10.5px;margin:18px;color:#0F172A}h1{margin:2px 0;font-size:16px;color:#0F2A54}table{width:100%;border-collapse:collapse;margin-top:10px}th{background:#0F2A54;color:#fff;padding:5px 4px;border:1px solid #0F2A54;font-size:9.5px}td{border:1px solid #94A3B8;padding:4px;text-align:center}td.l{text-align:left}.res{margin-top:10px;font-size:11px;padding:7px;border:1px solid #CBD5E1;background:#F8FAFC}@media print{@page{size:A4 landscape;margin:10mm}.no-print{display:none!important}}</style>
    </head><body>
    <div class="no-print" style="text-align:right;margin-bottom:8px"><button onclick="window.print()" style="background:#059669;color:#fff;border:none;padding:8px 14px;border-radius:6px;cursor:pointer;font-weight:bold">🖨️ Guardar PDF / Imprimir</button></div>
    <div style="text-align:center;border-bottom:2px solid #0F2A54;padding-bottom:6px"><div>${docEsc_(escNombre)} — ${docEsc_(escCiudad)}</div><h1>PLANILLA DE CALIFICACIONES — ${docEsc_(d.materia)} (${docEsc_(d.etapa)})</h1><div>${docEsc_(d.grado)} "${docEsc_(d.seccion)}" (${docEsc_(d.turno)}) · Exigencia: <b>${d.exigenciaPct}%</b> (mín. ${d.minCap}/${d.capPT} pts en Capacidades)</div></div>
    <table><thead><tr><th>#</th><th class="l">Estudiante</th><th>C.I.</th>${evs.map(e => `<th>${docEsc_(e.Titulo_Actividad)}<br>(${e.Total_Puntos})</th>`).join("")}<th>CAP PC</th><th>PROY PC</th><th>CAP PT</th><th>PROY PT</th><th>TOTAL</th><th>CALIF</th></tr></thead><tbody>
    ${d.filas.map((f, i) => `<tr><td>${i + 1}</td><td class="l"><b>${docEsc_(f.nombre)}</b></td><td>${docEsc_(f.ci)}</td>${evs.map(e => `<td>${f.notasPorEval[e.ID_Eval] !== "" ? docEsc_(f.notasPorEval[e.ID_Eval]) : ""}</td>`).join("")}<td>${f.capPC}</td><td>${f.proyPC}</td><td>${f.capPT}</td><td>${f.proyPT}</td><td><b>${f.totalPC}</b></td><td><b>${f.nota === "" ? "—" : f.nota}</b></td></tr>`).join("")}
    </tbody></table>
    <div class="res"><b>Resumen:</b> Nota 1: ${d.resumenNotas["1"]} · Nota 2: ${d.resumenNotas["2"]} · Nota 3: ${d.resumenNotas["3"]} · Nota 4: ${d.resumenNotas["4"]} · Nota 5: ${d.resumenNotas["5"]} · <b>Aprobados (2–5): ${d.resumenNotas.aprobados} / ${d.resumenNotas.total}</b></div>
    <script>window.onload=function(){setTimeout(function(){window.print();},250);};<\/script></body></html>`);
  win.document.close();
}

async function docAbrirModalCargarActuales() {
  const asig = DOC_CTX.asig;
  const etapa = docGetEtapaActiva_();
  toast("⏳ Leyendo columnas de la planilla oficial...");
  try {
    const q = `action=getSlotsOficial&grado=${encodeURIComponent(asig.Grado_Curso)}&seccion=${encodeURIComponent(asig.Seccion)}&turno=${encodeURIComponent(asig.Turno)}&materia=${encodeURIComponent(asig.Materia)}&etapa=${encodeURIComponent(etapa)}&token=${encodeURIComponent(APP.escuela.token || "")}&_t=${Date.now()}`;
    const res = await fetch(`${APP.escuela.urlScript}?${q}`, { redirect: "follow" });
    const data = await res.json();
    if (!data || data.status !== "ok") return toast("⚠️ " + ((data && data.mensaje) || "Planilla oficial no vinculada."));
    openModal(`
      <h3 style="color:var(--navy);margin-bottom:6px">👁️ Cargar notas actuales de la planilla</h3>
      <select id="selSlotCargarActual" class="select" style="margin-bottom:14px">
        ${(data.slots || []).map(s => `<option value="${docEsc_(s.col)}" data-label="${docEsc_(s.label)}" data-max="${docEsc_(s.maxPt || 20)}" data-inst="${docEsc_(s.instrumento || s.titulo || "")}">${docEsc_(s.label)} — Máx actual: ${docEsc_(s.maxPt)} pts (${docEsc_(s.cargados)} notas)</option>`).join("")}
      </select>
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
        <button type="button" class="btn btn-primary" onclick="docConfirmarCargarActuales('${docEsc_(data.hoja)}')">⬇️ Traer notas</button>
      </div>
    `);
  } catch (e) {
    toast("⚠️ Error al leer la planilla oficial: " + (e.message || e));
  }
}

async function docConfirmarCargarActuales(hoja) {
  const sel = document.getElementById("selSlotCargarActual");
  if (!sel || !sel.value) return;
  const col = sel.value;
  const opt = sel.options[sel.selectedIndex];
  const label = opt.dataset.label || ("Columna " + col);
  const maxPt = Number(opt.dataset.max || 0);
  const inst = opt.dataset.inst || "";
  const etapa = docGetEtapaActiva_();
  const asig = DOC_CTX.asig;
  closeModal();
  toast("⏳ Cargando puntajes actuales...");
  try {
    const q = `action=getNotasColumnaOficial&grado=${encodeURIComponent(asig.Grado_Curso)}&seccion=${encodeURIComponent(asig.Seccion)}&turno=${encodeURIComponent(asig.Turno)}&hoja=${encodeURIComponent(hoja)}&etapa=${encodeURIComponent(etapa)}&col=${encodeURIComponent(col)}&token=${encodeURIComponent(APP.escuela.token || "")}&_t=${Date.now()}`;
    const res = await fetch(`${APP.escuela.urlScript}?${q}`, { redirect: "follow" });
    const data = await res.json();
    if (!data || data.status !== "ok") return toast("❌ " + ((data && data.mensaje) || "No se pudieron leer las notas actuales."));
    DOC_CTX.notasPreviasRapida = data.notas || {};
    DOC_CTX.colActualRapida = { col: String(col), label, hoja: data.hoja || hoja, etapa };
    if (inst) {
      const inpInst = document.getElementById("nrInstrumento");
      if (inpInst && !inpInst.value.trim()) inpInst.value = inst;
    }
    if (maxPt > 0) {
      const inpMax = document.getElementById("nrTotalPts");
      if (inpMax) inpMax.value = maxPt;
      docActualizarMaxPuntajes();
    }
    let cargados = 0;
    document.querySelectorAll("#docTablaNotasWrap tr[data-ci]").forEach(tr => {
      const ci = String(tr.dataset.ci).replace(/\D/g, "");
      const inp = document.getElementById(`nrPts_${tr.dataset.ci}`);
      const chk = document.getElementById(`nrAus_${tr.dataset.ci}`);
      if (!inp) return;
      if (chk) chk.checked = false;
      inp.disabled = false;
      if (data.notas && data.notas[ci] !== undefined) { inp.value = data.notas[ci]; cargados++; } else { inp.value = ""; }
    });
    const banner = document.getElementById("nrBannerCol");
    if (banner) {
      banner.style.display = "block";
      banner.innerHTML = `📌 Editando actualmente: <b>${docEsc_(label)}</b> (${cargados} nota(s) cargadas de <b>${docEsc_(data.hoja || hoja)}</b>).`;
    }
    toast(`✅ ${cargados} nota(s) cargadas desde ${label}`);
  } catch (e) {
    toast("⚠️ Error al leer puntajes: " + (e.message || e));
  }
}

function docNavegarNota(e, idxActual) {
  if (e.key === "Enter" || e.key === "ArrowDown") {
    e.preventDefault();
    const sig = document.querySelector(`.nr-inp-pt[data-idx="${idxActual + 1}"]`);
    if (sig && !sig.disabled) sig.focus();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    const ant = document.querySelector(`.nr-inp-pt[data-idx="${idxActual - 1}"]`);
    if (ant && !ant.disabled) ant.focus();
  }
}

function docActualizarMaxPuntajes() {
  const maxPts = Number(document.getElementById("nrTotalPts")?.value || 20);
  document.querySelectorAll(".nr-inp-pt").forEach(inp => { inp.max = maxPts; docValidarTopeNota(inp); });
}

function docValidarTopeNota(inp) {
  const maxPts = Number(document.getElementById("nrTotalPts")?.value || 20);
  if (inp.value === "") return;
  const val = Number(inp.value);
  if (val > maxPts) { inp.value = maxPts; toast(`⚠️ El puntaje máximo es ${maxPts}`); }
  else if (val < 0) { inp.value = 0; }
}

function docToggleAusente(ci, esAusente) {
  const inp = document.getElementById(`nrPts_${ci}`);
  if (!inp) return;
  inp.disabled = esAusente;
  if (esAusente) inp.value = "";
}

function docCompletarVaciosCero() {
  if ((DOC_CTX.categoriaRapida || "CAPACIDAD") === "CLASE") {
    document.querySelectorAll(".nr-chk-clase").forEach(chk => { chk.checked = true; });
    toast("✅ Todos marcados como Logrado");
    return;
  }
  document.querySelectorAll(".nr-inp-pt").forEach(inp => { if (!inp.disabled && inp.value === "") inp.value = "0"; });
  toast("0️⃣ Casillas vacías completadas con 0");
}

async function docRefrescarEntregas() {
  toast("⏳ Actualizando entregas desde Drive...");
  await cargarCursoDocente(DOC_CTX.idxCurso);
  docRenderEntregas();
  toast("✅ Entregas actualizadas");
}

function docRenderEntregas() {
  const idTar = String(document.getElementById("selTarSeg")?.value || "").trim();
  const box = document.getElementById("boxEntregas");
  if (!box) return;
  if (!idTar) {
    box.innerHTML = `<small style="color:var(--muted)">No hay tareas seleccionadas todavía.</small>`;
    return;
  }
  const tar = (DOC_CTX.curso.tareas || []).find(t => String(t.ID_Tarea).trim() === idTar) || {};
  const ents = (DOC_CTX.curso.entregas || []).filter(e => String(e.ID_Tarea).trim() === idTar);
  box.innerHTML = (DOC_CTX.curso.alumnos || []).map((al, idx) => {
    const ciAl = String(al.CI_Alumno).replace(/\D/g, "");
    const e = ents.find(x => String(x.CI_Alumno).replace(/\D/g, "") === ciAl);
    const estRev = String(e?.Estado_Revision || "").toUpperCase();
    const pendRev = estRev === "PENDIENTE_REVISION";
    return `
      <div class="list-item" style="flex-wrap:wrap;gap:8px">
        <div class="avatar">${idx + 1}</div>
        <div style="flex:1;min-width:180px"><b>${docEsc_(al.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">CI: ${docEsc_(ciAl)} ${e ? `· Entregado: ${docEsc_(String(e.Fecha_Entrega).slice(0, 10))}` : ""}</small></div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          ${e ? `<span class="pill ${pendRev ? 'pill-amber' : 'pill-green'}">${pendRev ? '✍️ Por revisar' : '✅'} ${docEsc_(e.Puntaje_Obtenido)} / ${docEsc_(tar.Total_Puntos)} pts</span><button type="button" class="btn btn-primary" style="padding:6px 11px;font-size:12px" onclick="docAbrirRevisionAlumno('${docEsc_(idTar)}', '${docEsc_(ciAl)}')">👁️ Revisar / Calificar</button>` : `<span class="pill pill-gray">⏳ Pendiente</span>`}
        </div>
      </div>
    `;
  }).join("") || `<small style="color:var(--muted)">Sin alumnos en el curso.</small>`;
}

function docCalcularPtsAutoPregunta_(p, resp) {
  const tipo = String(p.tipo || "unica").toLowerCase();
  const pts = Number(p.puntos || p.pts || 1);
  if (tipo === "unica") {
    const corr = Array.isArray(p.correctas) ? Number(p.correctas[0]) : -1;
    return Number(resp) === corr ? pts : 0;
  }
  if (tipo === "multiple") {
    const sel = Array.isArray(resp) ? resp.map(Number) : [];
    const ok = (p.correctas || []).map(Number);
    if (!ok.length) return 0;
    const aciertos = ok.filter(i => sel.includes(i)).length;
    const errores = sel.filter(i => !ok.includes(i)).length;
    const frac = Math.max(0, (aciertos - errores) / ok.length);
    return Math.round(pts * frac * 10) / 10;
  }
  if (tipo === "doble" || tipo === "vf") {
    return Number(resp) === Number(p.correcta) ? pts : 0;
  }
  if (tipo === "pareamiento" || tipo === "correspondencia") {
    const pares = p.pares || [];
    const dadas = Array.isArray(resp) ? resp : [];
    if (!pares.length) return 0;
    const bien = pares.filter((par, i) => docNorm_(dadas[i]) === docNorm_(par.der)).length;
    return Math.round(pts * (bien / pares.length) * 10) / 10;
  }
  if (tipo === "ordenamiento" || tipo === "jerarquizacion") {
    const items = p.items || [];
    const dados = Array.isArray(resp) ? resp : [];
    if (!items.length) return 0;
    const bien = items.filter((_, pos) => Number(dados[pos]) === pos).length;
    return Math.round(pts * (bien / items.length) * 10) / 10;
  }
  return null; // breve (manual)
}

function docAbrirRevisionAlumno(idTar, ciAl) {
  const tar = (DOC_CTX.curso.tareas || []).find(t => String(t.ID_Tarea).trim() === String(idTar).trim());
  const al = (DOC_CTX.curso.alumnos || []).find(a => String(a.CI_Alumno).replace(/\D/g, "") === String(ciAl).replace(/\D/g, ""));
  const ent = (DOC_CTX.curso.entregas || []).find(e => String(e.ID_Tarea).trim() === String(idTar).trim() && String(e.CI_Alumno).replace(/\D/g, "") === String(ciAl).replace(/\D/g, ""));
  if (!tar || !ent) return toast("No se encontró la entrega.");
  let cfg = {};
  try { cfg = JSON.parse(tar.Consigna_Preguntas_JSON || "{}"); } catch (e) {}
  let respObj = {};
  try { respObj = JSON.parse(ent.Respuestas_JSON || "{}"); } catch (e) {}

  if (tar.Tipo_Tarea !== "INTERACTIVA") {
    openModal(`
      <h3 style="color:var(--navy);margin:0 0 4px">📸 Revisión de Tarea de Cuaderno</h3>
      <div style="font-size:12.5px;color:var(--muted);margin-bottom:12px">Estudiante: <b>${docEsc_(al?.Apellidos_Nombres || ciAl)}</b> · Máximo: <b>${docEsc_(tar.Total_Puntos)} pts</b></div>
      ${ent.Foto_URL ? `<div style="margin-bottom:12px"><a href="${docEsc_(ent.Foto_URL)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary" style="width:100%;justify-content:center">🖼️ Abrir fotografía en Google Drive ↗</a></div>` : `<p style="color:var(--muted)">El alumno no adjuntó fotografía.</p>`}
      <label style="font-size:12px;font-weight:700">Puntaje asignado (0 a ${docEsc_(tar.Total_Puntos)} pts):</label>
      <input type="number" id="revPuntajeManual" class="input" min="0" max="${docEsc_(tar.Total_Puntos)}" step="0.5" value="${docEsc_(ent.Puntaje_Obtenido || 0)}" style="margin:6px 0 14px">
      <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn btn-ghost" onclick="closeModal()">Cerrar</button><button type="button" class="btn btn-success" onclick="docGuardarRevisionCuaderno('${docEsc_(idTar)}', '${docEsc_(ciAl)}')">💾 Guardar calificación</button></div>
    `);
    return;
  }

  const pregs = cfg.preguntas || [];
  const manualPrev = respObj.__manual || {};
  let ptsAutoTotal = 0;
  const manualActual = { ...manualPrev };

  const itemsHTML = pregs.map((p, idx) => {
    const tipo = String(p.tipo || "unica").toLowerCase();
    const pts = Number(p.puntos || p.pts || 1);
    const resp = respObj[p.id];
    const auto = docCalcularPtsAutoPregunta_(p, resp);
    if (auto !== null) ptsAutoTotal += auto;
    const ptsGuardados = manualPrev[p.id] !== undefined ? Number(manualPrev[p.id]) : 0;
    const textoResp = (tipo === "unica" || tipo === "doble" || tipo === "vf") && Array.isArray(p.opciones) && resp !== undefined
      ? (p.opciones[Number(resp)] ?? resp)
      : (tipo === "multiple" && Array.isArray(p.opciones) && Array.isArray(resp)
          ? resp.map(oi => p.opciones[Number(oi)] ?? oi).join(", ")
          : (typeof resp === "object" ? JSON.stringify(resp) : (resp ?? "(En blanco)")));

    return `
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px;margin-bottom:8px">
        <div style="font-size:13px;font-weight:700;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
          <span><b>${idx + 1}.</b> ${docEsc_(p.q || "")}</span>
          <span>
            ${auto !== null
              ? `<span class="pill ${auto >= pts ? "pill-green" : (auto > 0 ? "pill-amber" : "pill-red")}">${auto} / ${pts} pts (Auto)</span>`
              : `<span class="pill pill-blue">${pts} pts (Manual)</span>`}
          </span>
        </div>
        <div style="font-size:12px;margin-top:4px">Respuesta: <b>${docEsc_(textoResp)}</b></div>
        ${tipo === "breve" ? `<div style="margin-top:6px;display:flex;gap:8px;align-items:center"><label style="font-size:11.5px;color:var(--muted)">Puntaje asignado:</label><input type="number" class="input doc-inp-breve" data-pid="${docEsc_(p.id)}" data-max="${pts}" min="0" max="${pts}" step="0.5" value="${ptsGuardados}" oninput="docRecalcularRevision_()" style="width:90px;padding:5px 7px;font-size:12.5px"></div>` : ""}
      </div>
    `;
  }).join("");

  ptsAutoTotal = Math.round(ptsAutoTotal * 10) / 10;
  window.DOC_REV_ACTUAL = { idTar, ciAl, tar, ent, respObj, ptsAuto: ptsAutoTotal, manual: manualActual };

  const sumManual = Object.values(manualActual).reduce((a, b) => a + (Number(b) || 0), 0);
  const totalInicial = Math.round((ptsAutoTotal + sumManual) * 10) / 10;

  openModal(`
    <h3 style="color:var(--navy);margin:0 0 2px">👁️ Examen entregado — ${docEsc_(al?.Apellidos_Nombres || ciAl)}</h3>
    <div style="font-size:12px;color:var(--muted);margin-bottom:10px">
      ${docEsc_(tar.Titulo)} · Auto: <b>${ptsAutoTotal} pts</b> · Puntaje total final: <b id="lblTotalRevision">${totalInicial}</b> / <b>${docEsc_(tar.Total_Puntos)} pts</b>
    </div>
    <div style="max-height:380px;overflow:auto">${itemsHTML}</div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">
      <button type="button" class="btn btn-ghost" onclick="closeModal()">Cerrar</button>
      <button type="button" class="btn btn-success" onclick="docGuardarRevisionInteractiva()">💾 Guardar calificación final</button>
    </div>
  `);
}

function docRecalcularRevision_() {
  const ctx = window.DOC_REV_ACTUAL;
  if (!ctx) return;
  let sumManual = 0;
  document.querySelectorAll(".doc-inp-breve").forEach(inp => {
    const pid = inp.dataset.pid;
    const maxPts = Number(inp.dataset.max || 0);
    let val = Number(inp.value) || 0;
    if (val > maxPts) { val = maxPts; inp.value = maxPts; }
    if (val < 0) { val = 0; inp.value = 0; }
    ctx.manual[pid] = val;
    sumManual += val;
  });
  const total = Math.round((ctx.ptsAuto + sumManual) * 10) / 10;
  const lbl = document.getElementById("lblTotalRevision");
  if (lbl) lbl.textContent = total;
}

async function docGuardarRevisionInteractiva() {
  const ctx = window.DOC_REV_ACTUAL;
  if (!ctx) return;
  docRecalcularRevision_();
  const sumManual = Object.values(ctx.manual).reduce((a, b) => a + (Number(b) || 0), 0);
  const nuevoTotal = Math.round((ctx.ptsAuto + sumManual) * 10) / 10;
  closeModal();
  toast("⏳ Guardando calificación en Drive...");
  const res = await apiPostEscuela({
    action: "entregarTarea",
    id_tarea: ctx.idTar,
    ci_alumno: ctx.ciAl,
    respuestas: { ...ctx.respObj, __manual: ctx.manual },
    foto_url: ctx.ent.Foto_URL || "",
    puntaje_obtenido: nuevoTotal,
    estado_revision: "CALIFICADO"
  });
  if (docCheckOk_(res, `✅ Calificación actualizada: ${nuevoTotal} / ${ctx.tar.Total_Puntos} pts`)) {
    window.DOC_TODAS_TAREAS_CACHE = null;
    await docRefrescarEntregas();
  }
}

async function docGuardarRevisionCuaderno(idTar, ciAl) {
  const pts = Number(document.getElementById("revPuntajeManual").value) || 0;
  const ent = (DOC_CTX.curso.entregas || []).find(e => String(e.ID_Tarea).trim() === String(idTar).trim() && String(e.CI_Alumno).replace(/\D/g, "") === String(ciAl).replace(/\D/g, ""));
  closeModal();
  toast("⏳ Guardando calificación en Drive...");
  const res = await apiPostEscuela({
    action: "entregarTarea",
    id_tarea: idTar,
    ci_alumno: ciAl,
    respuestas: {},
    foto_url: ent?.Foto_URL || "",
    puntaje_obtenido: pts,
    estado_revision: "CALIFICADO"
  });
  if (docCheckOk_(res, `✅ Calificación guardada: ${pts} pts`)) {
    window.DOC_TODAS_TAREAS_CACHE = null;
    await docRefrescarEntregas();
  }
}

/* ============================================================================
 * CONSTRUCTOR INTERACTIVO COMPLETO (6 TIPOS DE ÍTEMS)
 * ========================================================================== */
function docAbrirBuilderInteractiva() {
  const hoy = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
  DOC_CTX.builder = {
    id_tarea_edit: "",
    titulo: "",
    turno: DOC_CTX.asig.Turno || docTurnosDisponibles_()[0],
    vence: hoy,
    maxIntentos: 1,
    materialTexto: "",
    materialEnlace: "",
    items: [docNuevoItemBuilder("unica")]
  };
  docRenderBuilderModal();
}

function docNuevoItemBuilder(tipo) {
  const id = Date.now() * 100 + (++window._docItemSeq % 100);
  const base = { id, tipo, q: "", puntos: 1, explicacion: "" };
  if (tipo === "unica" || tipo === "multiple") return { ...base, opciones: ["", "", "", ""], correctas: [] };
  if (tipo === "doble") return { ...base, opciones: ["Verdadero", "Falso"], correcta: 0 };
  if (tipo === "pareamiento") return { ...base, pares: [{ izq: "", der: "" }, { izq: "", der: "" }] };
  if (tipo === "ordenamiento") return { ...base, items: ["", "", ""] };
  return { ...base, aceptadas: [""] };
}

function docAddItemBuilder(tipo) {
  DOC_CTX.builder.items.push(docNuevoItemBuilder(tipo));
  docRenderBuilderModal();
}

function docDelItemBuilder(idx) {
  DOC_CTX.builder.items.splice(idx, 1);
  docRenderBuilderModal();
}

function docMoveItemBuilder(idx, dir) {
  const arr = DOC_CTX.builder.items;
  const dest = idx + dir;
  if (dest < 0 || dest >= arr.length) return;
  [arr[idx], arr[dest]] = [arr[dest], arr[idx]];
  docRenderBuilderModal();
}

function docToggleCorrectaUnica(i, oi) {
  DOC_CTX.builder.items[i].correctas = [oi];
  docRenderBuilderModal();
}

function docToggleCorrectaMultiple(i, oi) {
  const it = DOC_CTX.builder.items[i];
  const arr = Array.isArray(it.correctas) ? it.correctas.slice() : [];
  const k = arr.indexOf(oi);
  if (k >= 0) arr.splice(k, 1); else arr.push(oi);
  it.correctas = arr.sort((a, b) => a - b);
  docRenderBuilderModal();
}

function docAddOpcionBuilder(i) {
  const it = DOC_CTX.builder.items[i];
  it.opciones = it.opciones || [];
  it.opciones.push("");
  docRenderBuilderModal();
}

function docDelOpcionBuilder(i, oi) {
  const it = DOC_CTX.builder.items[i];
  if (!it.opciones || it.opciones.length <= 2) return toast("⚠️ Debe tener al menos 2 opciones.");
  it.opciones.splice(oi, 1);
  it.correctas = (it.correctas || []).filter(c => c !== oi).map(c => c > oi ? c - 1 : c);
  docRenderBuilderModal();
}

function docAddParBuilder(i) {
  const it = DOC_CTX.builder.items[i];
  it.pares = it.pares || [];
  it.pares.push({ izq: "", der: "" });
  docRenderBuilderModal();
}

function docDelParBuilder(i, pi) {
  const it = DOC_CTX.builder.items[i];
  if (!it.pares || it.pares.length <= 2) return toast("⚠️ Debe tener al menos 2 pares.");
  it.pares.splice(pi, 1);
  docRenderBuilderModal();
}

function docAddOrdenBuilder(i) {
  const it = DOC_CTX.builder.items[i];
  it.items = it.items || [];
  it.items.push("");
  docRenderBuilderModal();
}

function docDelOrdenBuilder(i, oi) {
  const it = DOC_CTX.builder.items[i];
  if (!it.items || it.items.length <= 2) return toast("⚠️ Debe tener al menos 2 elementos.");
  it.items.splice(oi, 1);
  docRenderBuilderModal();
}

function docRenderItemEditor_(it, i) {
  const tipo = String(it.tipo || "unica").toLowerCase();
  const info = TIPOS_ITEM_360.find(t => t.id === tipo) || TIPOS_ITEM_360[0];
  let editorCuerpo = "";

  if (tipo === "unica" || tipo === "multiple") {
    const ops = it.opciones || [];
    const corrs = Array.isArray(it.correctas) ? it.correctas : [];
    editorCuerpo = `
      <div style="font-size:11.5px;color:var(--muted);margin-bottom:6px">Marque la(s) opción(es) correcta(s):</div>
      ${ops.map((op, oi) => {
        const esCorr = corrs.includes(oi);
        return `
          <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px">
            <button type="button" class="btn ${esCorr ? "btn-success" : "btn-ghost"}" style="padding:5px 9px;font-size:11px" onclick="${tipo === "unica" ? `docToggleCorrectaUnica(${i},${oi})` : `docToggleCorrectaMultiple(${i},${oi})`}">${esCorr ? "✓" : String.fromCharCode(65 + oi)}</button>
            <input class="input" value="${docEsc_(op)}" oninput="DOC_CTX.builder.items[${i}].opciones[${oi}]=this.value" placeholder="Opción ${String.fromCharCode(65 + oi)}" style="padding:7px 9px;font-size:12.5px">
            <button type="button" class="btn btn-ghost" style="padding:4px 7px;font-size:11px;color:#B91C1C" onclick="docDelOpcionBuilder(${i},${oi})">✕</button>
          </div>
        `;
      }).join("")}
      <button type="button" class="btn btn-ghost" style="padding:4px 9px;font-size:11px" onclick="docAddOpcionBuilder(${i})">+ Agregar opción</button>
    `;
  } else if (tipo === "doble") {
    const ops = it.opciones || ["Verdadero", "Falso"];
    editorCuerpo = `
      <div class="grid2" style="margin-bottom:6px">
        <input class="input" value="${docEsc_(ops[0] || "Verdadero")}" oninput="DOC_CTX.builder.items[${i}].opciones[0]=this.value" style="padding:7px 9px;font-size:12.5px">
        <input class="input" value="${docEsc_(ops[1] || "Falso")}" oninput="DOC_CTX.builder.items[${i}].opciones[1]=this.value" style="padding:7px 9px;font-size:12.5px">
      </div>
      <select class="select" onchange="DOC_CTX.builder.items[${i}].correcta=Number(this.value)" style="padding:7px 9px;font-size:12.5px">
        <option value="0" ${Number(it.correcta) === 0 ? "selected" : ""}>Correcta: ${docEsc_(ops[0] || "Verdadero")}</option>
        <option value="1" ${Number(it.correcta) === 1 ? "selected" : ""}>Correcta: ${docEsc_(ops[1] || "Falso")}</option>
      </select>
    `;
  } else if (tipo === "pareamiento") {
    const pares = it.pares || [];
    editorCuerpo = `
      ${pares.map((par, pi) => `
        <div style="display:flex;gap:6px;margin-bottom:6px;align-items:center">
          <input class="input" value="${docEsc_(par.izq)}" oninput="DOC_CTX.builder.items[${i}].pares[${pi}].izq=this.value" placeholder="Concepto ${pi + 1}" style="padding:7px 9px;font-size:12.5px">
          <input class="input" value="${docEsc_(par.der)}" oninput="DOC_CTX.builder.items[${i}].pares[${pi}].der=this.value" placeholder="Pareja ${pi + 1}" style="padding:7px 9px;font-size:12.5px">
          <button type="button" class="btn btn-ghost" style="padding:4px 7px;font-size:11px;color:#B91C1C" onclick="docDelParBuilder(${i},${pi})">✕</button>
        </div>
      `).join("")}
      <button type="button" class="btn btn-ghost" style="padding:4px 9px;font-size:11px" onclick="docAddParBuilder(${i})">+ Agregar par</button>
    `;
  } else if (tipo === "ordenamiento") {
    const itemsOrd = it.items || [];
    editorCuerpo = `
      ${itemsOrd.map((txt, oi) => `
        <div style="display:flex;gap:6px;margin-bottom:6px;align-items:center">
          <input class="input" value="${docEsc_(txt)}" oninput="DOC_CTX.builder.items[${i}].items[${oi}]=this.value" placeholder="Paso en orden ${oi + 1}" style="padding:7px 9px;font-size:12.5px">
          <button type="button" class="btn btn-ghost" style="padding:4px 7px;font-size:11px;color:#B91C1C" onclick="docDelOrdenBuilder(${i},${oi})">✕</button>
        </div>
      `).join("")}
      <button type="button" class="btn btn-ghost" style="padding:4px 9px;font-size:11px" onclick="docAddOrdenBuilder(${i})">+ Agregar elemento</button>
    `;
  } else {
    const acep = (it.aceptadas || [""]).join(" | ");
    editorCuerpo = `
      <input class="input" value="${docEsc_(acep)}" oninput="DOC_CTX.builder.items[${i}].aceptadas=this.value.split('|').map(s=>s.trim()).filter(Boolean)" placeholder="Respuestas aceptadas separadas por | (opcional; revisa el docente)" style="padding:7px 9px;font-size:12.5px">
    `;
  }

  return `
    <div style="border:1.5px solid #CBD5E1;border-radius:12px;padding:10px 12px;margin-bottom:10px;background:#F8FAFC">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
        <span class="pill pill-blue">${info.ic} Ítem ${i + 1} · ${info.nombre}</span>
        <div style="display:flex;gap:4px;align-items:center">
          <input type="number" min="0.5" step="0.5" class="input" value="${Number(it.puntos || 1)}" oninput="DOC_CTX.builder.items[${i}].puntos=Number(this.value)||1;docActualizarTotalBuilder_()" style="width:72px;padding:4px 6px;font-size:12px;text-align:center" title="Puntos">
          <button type="button" class="btn btn-ghost" style="padding:4px 8px;font-size:11px" onclick="docMoveItemBuilder(${i},-1)">↑</button>
          <button type="button" class="btn btn-ghost" style="padding:4px 8px;font-size:11px" onclick="docMoveItemBuilder(${i},1)">↓</button>
          <button type="button" class="btn btn-ghost" style="padding:4px 8px;font-size:11px;color:#B91C1C" onclick="docDelItemBuilder(${i})">✕</button>
        </div>
      </div>
      <input class="input" value="${docEsc_(it.q)}" oninput="DOC_CTX.builder.items[${i}].q=this.value" placeholder="Enunciado de la pregunta ${i + 1}" style="margin-bottom:8px;background:#fff">
      ${editorCuerpo}
      <input class="input" value="${docEsc_(it.explicacion || "")}" oninput="DOC_CTX.builder.items[${i}].explicacion=this.value" placeholder="Retroalimentación / explicación (opcional)" style="margin-top:8px;padding:6px 9px;font-size:12px;background:#fff">
    </div>
  `;
}

function docActualizarTotalBuilder_() {
  const b = DOC_CTX.builder;
  const totalPts = b.items.reduce((s, it) => s + (Number(it.puntos) || 1), 0);
  const btn = document.getElementById("btnPublicarBuilder360");
  if (btn) btn.textContent = `📤 Publicar (${totalPts} pts)`;
}

function docRenderBuilderModal() {
  const b = DOC_CTX.builder;
  const turnos = docTurnosDisponibles_();
  if (b.turno && !turnos.includes(b.turno)) turnos.push(b.turno);
  const totalPts = b.items.reduce((s, it) => s + (Number(it.puntos) || 1), 0);

  openModal(`
    <h3 style="color:var(--navy);margin:0 0 8px">${b.id_tarea_edit ? "✏️ Editar Evaluación Interactiva" : "✨ Crear Evaluación Interactiva"}</h3>
    <input class="input" value="${docEsc_(b.titulo)}" oninput="DOC_CTX.builder.titulo=this.value" placeholder="Título de la evaluación (se usa al volcar a MEC)" style="margin-bottom:8px">
    <div class="grid2" style="margin-bottom:8px">
      <div>
        <label style="font-size:11px;font-weight:700;color:var(--muted)">Turno destino</label>
        <select class="select" onchange="DOC_CTX.builder.turno=this.value">
          ${turnos.map(t => `<option value="${docEsc_(t)}" ${b.turno === t ? "selected" : ""}>${docEsc_(t)}</option>`).join("")}
        </select>
      </div>
      <div>
        <label style="font-size:11px;font-weight:700;color:var(--muted)">Fecha de vencimiento</label>
        <input type="date" class="input" value="${docEsc_(b.vence)}" oninput="DOC_CTX.builder.vence=this.value">
      </div>
      <div>
        <label style="font-size:11px;font-weight:700;color:var(--muted)">Intentos permitidos (0 = ilimitados)</label>
        <input type="number" min="0" class="input" value="${Number(b.maxIntentos || 0)}" oninput="DOC_CTX.builder.maxIntentos=Number(this.value)||0">
      </div>
      <div>
        <label style="font-size:11px;font-weight:700;color:var(--muted)">Enlace de apoyo (opcional)</label>
        <input class="input" value="${docEsc_(b.materialEnlace || "")}" oninput="DOC_CTX.builder.materialEnlace=this.value" placeholder="https://...">
      </div>
    </div>
    <textarea class="textarea" rows="2" oninput="DOC_CTX.builder.materialTexto=this.value" placeholder="Lectura o consigna general (opcional)" style="margin-bottom:10px;min-height:60px">${docEsc_(b.materialTexto || "")}</textarea>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
      ${TIPOS_ITEM_360.map(t => `<button type="button" class="btn btn-ghost" style="padding:5px 8px;font-size:11px" onclick="docAddItemBuilder('${t.id}')">${t.ic} + ${t.nombre}</button>`).join("")}
    </div>
    <div style="max-height:340px;overflow:auto">${b.items.map((it, i) => docRenderItemEditor_(it, i)).join("")}</div>
    <div style="display:flex;gap:8px;margin-top:10px">
      <button id="btnPublicarBuilder360" type="button" class="btn btn-primary" style="flex:1;justify-content:center" onclick="docPublicarBuilderInteractiva()">📤 Publicar (${totalPts} pts)</button>
      <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
    </div>
  `);
}

async function docPublicarBuilderInteractiva() {
  const b = DOC_CTX.builder;
  if (!b.titulo.trim()) return toast("⚠️ Escriba un título para la evaluación.");
  if (!b.items.length) return toast("⚠️ Agregue al menos un ítem.");

  for (let i = 0; i < b.items.length; i++) {
    const it = b.items[i];
    if (!String(it.q || "").trim()) return toast(`⚠️ Falta el enunciado del ítem ${i + 1}.`);
    if ((it.tipo === "unica" || it.tipo === "multiple") && (!Array.isArray(it.correctas) || !it.correctas.length)) {
      return toast(`⚠️ Marque al menos una respuesta correcta en el ítem ${i + 1}.`);
    }
  }

  const totalPts = b.items.reduce((s, p) => s + (Number(p.puntos) || 1), 0);
  const asig = DOC_CTX.asig;
  closeModal();
  toast("⏳ Guardando evaluación interactiva...");
  const res = await apiPostEscuela({
    action: b.id_tarea_edit ? "editarTarea" : "crearTarea",
    id_tarea: b.id_tarea_edit || "",
    fecha_vencimiento: b.vence,
    grado: asig.Grado_Curso,
    seccion: asig.Seccion,
    turno_destino: b.turno,
    materia: asig.Materia,
    titulo: b.titulo.trim(),
    tipo_tarea: "INTERACTIVA",
    consigna_preguntas: {
      maxIntentos: Number(b.maxIntentos || 0),
      materialTexto: b.materialTexto,
      materialEnlace: b.materialEnlace,
      preguntas: b.items
    },
    total_puntos: totalPts,
    ci_docente: APP.sesion.usuario.ci
  });

  if (docCheckOk_(res, "✅ Evaluación publicada")) {
    window.DOC_TODAS_TAREAS_CACHE = null;
    await cargarCursoDocente(DOC_CTX.idxCurso);
    renderVistaDocente("tareas");
  }
}

function docAbrirModalCuaderno(tareaExistente) {
  const hoy = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
  let cfg = {};
  if (tareaExistente) {
    try { cfg = JSON.parse(tareaExistente.Consigna_Preguntas_JSON || "{}"); } catch (e) {}
  }
  const turnos = docTurnosDisponibles_();
  const turnoAct = (tareaExistente && tareaExistente.Turno_Destino) || DOC_CTX.asig.Turno || turnos[0];
  if (!turnos.includes(turnoAct)) turnos.push(turnoAct);

  openModal(`
    <h3 style="color:var(--navy)">${tareaExistente ? "✏️ Editar Tarea de Cuaderno" : "📸 Nueva Tarea de Cuaderno"}</h3>
    <input id="cuadIdEdit" type="hidden" value="${docEsc_(tareaExistente ? tareaExistente.ID_Tarea : "")}">
    <input id="cuadTit" class="input" placeholder="Título" value="${docEsc_(tareaExistente ? tareaExistente.Titulo : "")}" style="margin:8px 0">
    <textarea id="cuadDesc" class="textarea" rows="3" placeholder="Consigna para el cuaderno..." style="margin-bottom:8px">${docEsc_(cfg.consigna || "")}</textarea>
    <input id="cuadEnlace" type="url" class="input" placeholder="Enlace de apoyo / video / Drive (opcional, https://...)" value="${docEsc_(cfg.materialEnlace || "")}" style="margin-bottom:8px">
    <div class="grid2" style="margin-bottom:10px">
      <input id="cuadPts" type="number" min="1" class="input" value="${docEsc_(tareaExistente ? tareaExistente.Total_Puntos : 5)}">
      <input id="cuadVenc" type="date" class="input" value="${docEsc_(tareaExistente ? String(tareaExistente.Fecha_Vencimiento || "").slice(0, 10) : hoy)}">
    </div>
    <select id="cuadTurno" class="select" style="margin-bottom:10px">
      ${turnos.map(t => `<option value="${docEsc_(t)}" ${t === turnoAct ? "selected" : ""}>${docEsc_(t)}</option>`).join("")}
    </select>
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button type="button" class="btn btn-primary" onclick="docPublicarCuaderno()">${tareaExistente ? "💾 Guardar cambios" : "📤 Publicar"}</button>
    </div>
  `);
}

async function docPublicarCuaderno() {
  const titulo = (document.getElementById("cuadTit")?.value || "").trim();
  const idEdit = (document.getElementById("cuadIdEdit")?.value || "").trim();
  if (!titulo) return toast("⚠️ Ingrese un título para la tarea.");

  const enlace = (document.getElementById("cuadEnlace")?.value || "").trim();
  if (enlace && !/^https?:\/\//i.test(enlace)) {
    return toast("⚠️ El enlace debe comenzar con http:// o https://");
  }

  const asig = DOC_CTX.asig;
  closeModal();
  toast("⏳ Guardando tarea de cuaderno...");
  const res = await apiPostEscuela({
    action: idEdit ? "editarTarea" : "crearTarea",
    id_tarea: idEdit,
    fecha_vencimiento: document.getElementById("cuadVenc").value,
    grado: asig.Grado_Curso,
    seccion: asig.Seccion,
    turno_destino: document.getElementById("cuadTurno").value || asig.Turno,
    materia: asig.Materia,
    titulo,
    tipo_tarea: "CUADERNO",
    consigna_preguntas: {
      consigna: document.getElementById("cuadDesc").value.trim(),
      materialEnlace: enlace
    },
    total_puntos: Number(document.getElementById("cuadPts").value) || 5,
    ci_docente: APP.sesion.usuario.ci
  });

  if (docCheckOk_(res, idEdit ? "✅ Tarea actualizada" : "✅ Tarea de cuaderno publicada")) {
    window.DOC_TODAS_TAREAS_CACHE = null;
    await cargarCursoDocente(DOC_CTX.idxCurso);
    renderVistaDocente("tareas");
  }
}

function docAbrirEditarTarea(idTar) {
  const tar = (DOC_CTX.curso.tareas || []).find(t => String(t.ID_Tarea).trim() === String(idTar).trim());
  if (!tar) return;
  if (String(tar.Tipo_Tarea || "").toUpperCase() !== "INTERACTIVA") {
    docAbrirModalCuaderno(tar);
    return;
  }
  let cfg = {};
  try { cfg = JSON.parse(tar.Consigna_Preguntas_JSON || "{}"); } catch (e) {}
  DOC_CTX.builder = {
    id_tarea_edit: String(tar.ID_Tarea).trim(),
    titulo: tar.Titulo || "",
    turno: tar.Turno_Destino || DOC_CTX.asig.Turno,
    vence: String(tar.Fecha_Vencimiento || "").slice(0, 10),
    maxIntentos: cfg.maxIntentos !== undefined ? Number(cfg.maxIntentos) : 1,
    materialTexto: cfg.materialTexto || "",
    materialEnlace: cfg.materialEnlace || "",
    items: Array.isArray(cfg.preguntas) ? cfg.preguntas : []
  };
  docRenderBuilderModal();
}

async function docEliminarTarea(idTar) {
  if (!confirm("¿Eliminar esta tarea permanentemente?")) return;
  const res = await apiPostEscuela({ action: "eliminarTarea", id_tarea: idTar, ci_docente: APP.sesion.usuario.ci });
  if (docCheckOk_(res, "🗑️ Tarea eliminada")) {
    DOC_CTX.curso.tareas = (DOC_CTX.curso.tareas || []).filter(t => String(t.ID_Tarea).trim() !== String(idTar).trim());
    window.DOC_TODAS_TAREAS_CACHE = null;
    renderVistaDocente("tareas");
  }
}

function docImprimirTareaPDF(idTar) {
  const tar = (DOC_CTX.curso.tareas || []).find(t => String(t.ID_Tarea).trim() === String(idTar).trim());
  if (!tar) return;
  let cfg = {};
  try { cfg = JSON.parse(tar.Consigna_Preguntas_JSON || "{}"); } catch (e) {}
  const pregs = Array.isArray(cfg.preguntas) ? cfg.preguntas : [];
  const win = window.open("", "_blank", "width=900,height=720");
  if (!win) return toast("⚠️ Permita ventanas emergentes para imprimir.");

  const cuerpoHTML = tar.Tipo_Tarea === "INTERACTIVA"
    ? pregs.map((p, idx) => {
        const tipo = String(p.tipo || "unica").toLowerCase();
        let detalle = "";
        if (tipo === "unica" || tipo === "multiple") {
          detalle = (p.opciones || []).map((op, oi) => `<div style="margin:4px 0 4px 18px">☐ <b>${String.fromCharCode(65 + oi)}.</b> ${docEsc_(op)}</div>`).join("");
        } else if (tipo === "doble" || tipo === "vf") {
          const ops = p.opciones || ["Verdadero", "Falso"];
          detalle = `<div style="margin:6px 0 4px 18px">☐ ${docEsc_(ops[0])} &nbsp;&nbsp;&nbsp; ☐ ${docEsc_(ops[1])}</div>`;
        } else if (tipo === "pareamiento" || tipo === "correspondencia") {
          const pares = p.pares || [];
          const der = pares.map(x => x.der).slice().sort();
          detalle = `<table style="width:100%;border-collapse:collapse;margin-top:6px"><tr><th style="border:1px solid #94A3B8;padding:4px">Columna A</th><th style="border:1px solid #94A3B8;padding:4px">Columna B</th></tr>` +
            pares.map((par, pi) => `<tr><td style="border:1px solid #94A3B8;padding:5px">( &nbsp; ) ${docEsc_(par.izq)}</td><td style="border:1px solid #94A3B8;padding:5px">${pi + 1}. ${docEsc_(der[pi] || "")}</td></tr>`).join("") + `</table>`;
        } else if (tipo === "ordenamiento" || tipo === "jerarquizacion") {
          detalle = (p.items || []).map(it => `<div style="margin:4px 0 4px 18px">( &nbsp; ) ${docEsc_(it)}</div>`).join("");
        } else {
          detalle = `<div style="border-bottom:1px solid #64748B;height:26px;margin:8px 0"></div><div style="border-bottom:1px solid #64748B;height:26px;margin:8px 0"></div>`;
        }
        return `<div style="margin-bottom:14px;page-break-inside:avoid"><b>${idx + 1}. ${docEsc_(p.q)}</b> <small>(${Number(p.puntos || p.pts || 1)} pts)</small>${detalle}</div>`;
      }).join("")
    : `<div style="padding:12px;border:1px solid #CBD5E1;border-radius:8px;white-space:pre-wrap">${docEsc_(cfg.consigna || "")}</div>`;

  win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>${docEsc_(tar.Titulo)}</title>
    <style>body{font-family:Arial,sans-serif;color:#0F172A;margin:24px;line-height:1.4}h1{font-size:19px;margin:4px 0;color:#0F2A54}.meta{border:1px solid #94A3B8;padding:10px;margin:12px 0;font-size:12.5px}@media print{.no-print{display:none}}</style>
    </head><body>
    <div class="no-print" style="text-align:right;margin-bottom:10px"><button onclick="window.print()" style="padding:8px 14px;background:#0F2A54;color:#fff;border:none;border-radius:6px;cursor:pointer">🖨️ Imprimir / Guardar PDF</button></div>
    <div style="text-align:center;border-bottom:2px solid #0F2A54;padding-bottom:8px">
      <div style="font-size:12px;color:#475569;text-transform:uppercase">${docEsc_((APP.escuela && APP.escuela.nombre) || "Institución Educativa")}</div>
      <h1>${docEsc_(tar.Titulo)}</h1>
      <div style="font-size:12px">${docEsc_(DOC_CTX.asig.Materia)} · ${docEsc_(DOC_CTX.asig.Grado_Curso)} "${docEsc_(DOC_CTX.asig.Seccion)}" (${docEsc_(tar.Turno_Destino)}) · Total: <b>${docEsc_(tar.Total_Puntos)} pts</b></div>
    </div>
    <div class="meta"><b>Nombre y Apellido:</b> ___________________________________________ &nbsp; <b>C.I.:</b> _______________ &nbsp; <b>Fecha:</b> ____/____/______</div>
    ${cfg.materialTexto ? `<div style="background:#F8FAFC;border-left:4px solid #1D4ED8;padding:10px;margin-bottom:14px;white-space:pre-wrap;font-size:13px">${docEsc_(cfg.materialTexto)}</div>` : ""}
    ${cuerpoHTML}
    <script>window.onload=function(){setTimeout(function(){window.print();},250);};<\/script>
  </body></html>`);
  win.document.close();
}

/* ============================================================================
 * VOLCADO DIRECTO A PLANILLA OFICIAL DEL MEC + RECONOCIMIENTO DE MISMA TAREA
 * ========================================================================== */
async function docAbrirModalVolcarOficial(origen) {
  const asig = DOC_CTX.asig;
  const etapa = docGetEtapaActiva_();
  let tituloBuscar = "";

  if (origen === "RAPIDA") {
    const cargados = Array.from(document.querySelectorAll(".nr-inp-pt")).filter(inp => !inp.disabled && inp.value !== "").length;
    if (cargados === 0) return toast("⚠️ Escriba al menos un puntaje antes de guardar en la planilla.");
    tituloBuscar = (document.getElementById("nrInstrumento")?.value || "").trim();
  } else if (origen === "TAREA") {
    const idTar = String(document.getElementById("selTarSeg")?.value || "").trim();
    if (!idTar) return toast("⚠️ Seleccione una tarea.");
    const tar = (DOC_CTX.curso.tareas || []).find(t => String(t.ID_Tarea).trim() === idTar);
    const ents = (DOC_CTX.curso.entregas || []).filter(e => String(e.ID_Tarea).trim() === idTar);
    if (!ents.length) return toast("⚠️ Esta tarea aún no tiene entregas para volcar.");
    tituloBuscar = String(tar?.Titulo || "").trim();
  } else if (origen === "COTEJO") {
    const idEv = String(document.getElementById("selCotejoActivo")?.value || "").trim();
    if (!idEv) return toast("⚠️ Seleccione una lista de cotejo.");
    const ev = (DOC_CTX.curso.evaluaciones || []).find(x => String(x.ID_Eval).trim() === idEv);
    tituloBuscar = String(ev?.Titulo_Actividad || "").trim();
  } else {
    const idEv = String(document.getElementById("selEval")?.value || "").trim();
    if (!idEv) return toast("⚠️ Seleccione una evaluación.");
    const ev = (DOC_CTX.curso.evaluaciones || []).find(x => String(x.ID_Eval).trim() === idEv);
    tituloBuscar = String(ev?.Titulo_Actividad || "").trim();
  }

  toast("⏳ Leyendo columnas de la planilla oficial del MEC...");
  let data;
  try {
    const q = `action=getSlotsOficial&grado=${encodeURIComponent(asig.Grado_Curso)}&seccion=${encodeURIComponent(asig.Seccion)}&turno=${encodeURIComponent(asig.Turno)}&materia=${encodeURIComponent(asig.Materia)}&etapa=${encodeURIComponent(etapa)}&token=${encodeURIComponent(APP.escuela.token || "")}&_t=${Date.now()}`;
    const res = await fetch(`${APP.escuela.urlScript}?${q}`, { redirect: "follow" });
    data = await res.json();
  } catch (e) {
    return toast("⚠️ Error de red al leer la planilla oficial: " + (e.message || e));
  }
  if (!data || data.status !== "ok") return toast("⚠️ " + ((data && data.mensaje) || "Planilla oficial no vinculada."));

  DOC_CTX.hojaModalVolcado = data.hoja || "";
  const claveBuscada = docNorm_(tituloBuscar);
  const slots = data.slots || [];
  const colCargadaRapida = (origen === "RAPIDA" && DOC_CTX.colActualRapida && DOC_CTX.colActualRapida.etapa === etapa)
    ? String(DOC_CTX.colActualRapida.col)
    : "";

  // Coincidencia segura: primero por columna cargada en Carga Rápida, luego igualdad exacta de título/instrumento
  let slotMismoExamen = colCargadaRapida
    ? slots.find(s => String(s.col) === colCargadaRapida)
    : null;

  if (!slotMismoExamen && claveBuscada) {
    slotMismoExamen = slots.find(s => {
      const candidatos = [s.instrumento, s.titulo, s.subtitulo].filter(Boolean).map(docNorm_);
      return candidatos.some(c => c === claveBuscada);
    }) || null;
  }

  const esBloqueado = s => {
    if (slotMismoExamen && String(s.col) === String(slotMismoExamen.col)) return false;
    return Boolean(s.bloqueada || Number(s.cargados || 0) > 0);
  };

  const libres = slots.filter(s => !esBloqueado(s));
  const preseleccion = slotMismoExamen || libres[0] || null;

  openModal(`
    <h3 style="color:var(--navy);margin-bottom:6px">📤 Guardar directamente en Planilla Oficial MEC</h3>
    <p style="font-size:12.5px;color:var(--muted);margin-bottom:10px">
      Hoja detectada: <b>${docEsc_(data.hoja)}</b> · Etapa: <b>${docEsc_(etapa)}</b> · Las demás columnas que ya tienen puntajes aparecen <b>🔒 deshabilitadas</b>.
    </p>
    ${slotMismoExamen ? `
      <div style="background:#EFF6FF;border:1px solid #93C5FD;color:#1E3A8A;border-radius:8px;padding:8px 10px;font-size:12px;margin-bottom:10px">
        🔄 <b>Actualización de misma columna detectada:</b> <b>${docEsc_(slotMismoExamen.label)}</b>. Se preseleccionó esa columna para actualizar sin duplicar.
      </div>
    ` : ""}
    <select id="selSlotOficial" class="select" style="margin-bottom:10px" ${!preseleccion ? "disabled" : ""}>
      ${slots.map(s => {
        const bloq = esBloqueado(s);
        const esEsta = slotMismoExamen && String(s.col) === String(slotMismoExamen.col);
        const selAttr = preseleccion && String(s.col) === String(preseleccion.col) ? "selected" : "";
        return `<option value="${docEsc_(s.col)}" data-label="${docEsc_(s.label)}" data-mismo="${esEsta ? "1" : "0"}" ${bloq ? "disabled" : ""} ${selAttr}>${esEsta ? "🔄 " : (bloq ? "🔒 " : "")}${docEsc_(s.label)} — Máx actual: ${docEsc_(s.maxPt)} pts (${docEsc_(s.cargados)} notas)${esEsta ? " [Actualizar]" : ""}</option>`;
      }).join("")}
    </select>
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button type="button" class="btn btn-success" onclick="docConfirmarVolcarOficial('${origen}')" ${!preseleccion ? "disabled" : ""}>💾 Escribir puntajes ahora</button>
    </div>
  `);
}

async function docConfirmarVolcarOficial(origen) {
  const selSlot = document.getElementById("selSlotOficial");
  if (!selSlot || !selSlot.value || selSlot.disabled) return toast("🔒 No hay ninguna columna disponible seleccionada.");
  const optSel = selSlot.options[selSlot.selectedIndex];
  if (optSel && optSel.disabled) return toast("🔒 Esa columna está bloqueada porque ya tiene puntajes guardados.");

  const col_destino = selSlot.value;
  const col_label = optSel?.dataset?.label || ("Columna " + col_destino);
  const esMismoExamenModal = optSel?.dataset?.mismo === "1";
  const asig = DOC_CTX.asig;
  const etapa = docGetEtapaActiva_();
  const notas_por_ci = {};
  const cambiosAudit = [];
  let max_pt = 0;
  let motivo = "Volcado desde App";
  let instrumentoFila3 = "";

  if (origen === "TAREA") {
    const idTar = String(document.getElementById("selTarSeg").value || "").trim();
    const tar = DOC_CTX.curso.tareas.find(t => String(t.ID_Tarea).trim() === idTar);
    max_pt = Number(tar?.Total_Puntos || 0);
    instrumentoFila3 = String(tar?.Titulo || "").trim();
    motivo = "Tarea: " + (tar?.Titulo || idTar);
    DOC_CTX.curso.entregas.filter(e => String(e.ID_Tarea).trim() === idTar).forEach(e => {
      const ci = String(e.CI_Alumno).replace(/\D/g, "");
      const pt = Number(e.Puntaje_Obtenido || 0);
      notas_por_ci[ci] = pt;
      const al = DOC_CTX.curso.alumnos.find(a => String(a.CI_Alumno).replace(/\D/g, "") === ci);
      cambiosAudit.push({ ci_alumno: ci, nombre_alumno: al?.Apellidos_Nombres || ci, puntaje_anterior: "—", puntaje_nuevo: pt });
    });
  } else if (origen === "RAPIDA") {
    max_pt = Number(document.getElementById("nrTotalPts")?.value || 20);
    instrumentoFila3 = (document.getElementById("nrInstrumento")?.value || "").trim();
    motivo = instrumentoFila3 || "Carga rápida desde App";
    document.querySelectorAll(".nr-inp-pt").forEach(inp => {
      if (inp.disabled || inp.value === "") return;
      const tr = inp.closest("tr[data-ci]");
      if (!tr) return;
      const ci = String(tr.dataset.ci).replace(/\D/g, "");
      const nuevo = Number(inp.value);
      const prev = (DOC_CTX.notasPreviasRapida && DOC_CTX.notasPreviasRapida[ci] !== undefined)
        ? DOC_CTX.notasPreviasRapida[ci]
        : "—";
      notas_por_ci[ci] = nuevo;
      cambiosAudit.push({ ci_alumno: ci, nombre_alumno: tr.dataset.nombre || ci, puntaje_anterior: prev, puntaje_nuevo: nuevo });
    });
  } else if (origen === "COTEJO") {
    const idEv = String(document.getElementById("selCotejoActivo")?.value || "").trim();
    const ev = (DOC_CTX.curso.evaluaciones || []).find(x => String(x.ID_Eval).trim() === idEv);
    max_pt = Number(ev?.Total_Puntos || 10);
    instrumentoFila3 = String(ev?.Titulo_Actividad || "Lista de cotejo").trim();
    motivo = "Lista de cotejo: " + instrumentoFila3;
    document.querySelectorAll("#boxGrillaCotejo tr[data-ci]").forEach(tr => {
      const ci = String(tr.dataset.ci).replace(/\D/g, "");
      const pt = document.querySelectorAll(`.cot-chk[data-ci="${tr.dataset.ci}"]:checked`).length;
      notas_por_ci[ci] = pt;
      const al = (DOC_CTX.curso.alumnos || []).find(a => String(a.CI_Alumno).replace(/\D/g, "") === ci);
      cambiosAudit.push({ ci_alumno: ci, nombre_alumno: al?.Apellidos_Nombres || ci, puntaje_anterior: "—", puntaje_nuevo: pt });
    });
  } else {
    const idEv = String(document.getElementById("selEval").value || "").trim();
    const ev = DOC_CTX.curso.evaluaciones.find(x => String(x.ID_Eval).trim() === idEv);
    max_pt = Number(ev?.Total_Puntos || 0);
    instrumentoFila3 = String(ev?.Titulo_Actividad || "").trim();
    motivo = "Evaluación: " + (ev?.Titulo_Actividad || idEv);
    document.querySelectorAll(".nota-inp").forEach(inp => {
      if (inp.value !== "") {
        const ci = String(inp.dataset.ci).replace(/\D/g, "");
        const pt = Number(inp.value);
        notas_por_ci[ci] = pt;
        const al = DOC_CTX.curso.alumnos.find(a => String(a.CI_Alumno).replace(/\D/g, "") === ci);
        cambiosAudit.push({ ci_alumno: ci, nombre_alumno: al?.Apellidos_Nombres || ci, puntaje_anterior: "—", puntaje_nuevo: pt });
      }
    });
  }

  closeModal();
  toast("⏳ Escribiendo notas en la planilla oficial del MEC...");
  const hojaDetectada = DOC_CTX.hojaModalVolcado || "";
  const res = await apiPostEscuela({
    action: "volcarNotasAOficial",
    grado: asig.Grado_Curso, seccion: asig.Seccion, turno: asig.Turno,
    materia: asig.Materia, hoja: hojaDetectada, etapa, col_destino, max_pt, notas_por_ci,
    instrumento: instrumentoFila3, motivo,
    es_mismo_examen: esMismoExamenModal,
    permitir_sobrescribir: esMismoExamenModal
  });

  if (docCheckOk_(res, `✅ ${res.escritos || Object.keys(notas_por_ci).length} puntajes guardados en ${res.hoja || hojaDetectada} (${col_label})`)) {
    apiPostEscuela({
      action: "registrarCambioNotas",
      grado: asig.Grado_Curso, seccion: asig.Seccion, turno: asig.Turno,
      ci_docente: APP.sesion.usuario?.ci || "",
      nombre_docente: APP.sesion.usuario?.nombre || "",
      grado_turno: `${asig.Grado_Curso} "${asig.Seccion}" (${asig.Turno})`,
      materia: asig.Materia, etapa,
      hoja_destino: res.hoja || asig.Materia,
      col_destino: Number(col_destino), columna_label: col_label,
      instrumento: instrumentoFila3, motivo, cambios: cambiosAudit
    }).catch(() => {});
  }
}

async function docGuardarAsistencia() {
  const asig = DOC_CTX.asig;
  const fecha = document.getElementById("docAsisFecha").value;
  const modo = document.getElementById("docAsisModo").value;
  const hora = new Date().toTimeString().slice(0, 5);
  const registros = Array.from(document.querySelectorAll(".doc-asist-sel")).map(s => ({
    fecha, hora,
    grado: asig.Grado_Curso, seccion: asig.Seccion, turno: asig.Turno, materia: asig.Materia,
    ci_alumno: s.dataset.ci, estado: s.value, registrado_por: APP.sesion.usuario.ci
  }));
  if (!registros.length) return toast("⚠️ No hay alumnos para registrar asistencia.");
  const res = await apiPostEscuela({ action: "guardarAsistencia", modo, registros });
  docCheckOk_(res, "✅ Asistencia guardada en Drive");
}

async function docTrasladarAPlanilla() {
  const idTar = String(document.getElementById("selTarSeg")?.value || "").trim();
  const tarea = DOC_CTX.curso.tareas.find(t => String(t.ID_Tarea).trim() === idTar);
  const ents = DOC_CTX.curso.entregas.filter(e => String(e.ID_Tarea).trim() === idTar);
  if (!tarea || !ents.length) return toast("No hay entregas para trasladar.");
  const res = await apiPostEscuela({
    action: "trasladarTareaAPlanilla",
    id_tarea: idTar, titulo: tarea.Titulo, total_puntos: tarea.Total_Puntos,
    grado: DOC_CTX.asig.Grado_Curso, seccion: DOC_CTX.asig.Seccion, turno: DOC_CTX.asig.Turno,
    materia: DOC_CTX.asig.Materia, etapa: docGetEtapaActiva_(), categoria: "CAPACIDAD", entregas: ents
  });
  docCheckOk_(res, "📊 Puntajes guardados en Calificaciones App");
}

function docPegarIndicadoresExcel() {
  const lineas = String(document.getElementById("cotPegarExcel")?.value || "").split(/\r?\n/).map(l => l.replace(/\t+/g, " ").trim()).filter(Boolean);
  if (!lineas.length) return toast("⚠️ Pegue al menos una línea.");
  document.querySelectorAll(".cot-ind").forEach((inp, idx) => { inp.value = lineas[idx] || ""; });
  toast(`✅ ${Math.min(lineas.length, 10)} indicador(es) cargados.`);
}

function docLimpiarIndicadoresCotejo() {
  const area = document.getElementById("cotPegarExcel");
  if (area) area.value = "";
  document.querySelectorAll(".cot-ind").forEach(inp => { inp.value = ""; });
}

async function docGuardarCotejo() {
  const titulo = document.getElementById("cotTitulo").value.trim();
  const textos = Array.from(document.querySelectorAll(".cot-ind")).map(i => i.value.trim()).filter(Boolean);
  if (!titulo || !textos.length) return toast("⚠️ Complete el título y al menos un indicador.");
  const btn = document.getElementById("btnCrearCotejo");
  if (btn) btn.disabled = true;
  const indicadores = textos.map((txt, idx) => ({ id: idx + 1, txt, pts: 1 }));
  const catCotejo = document.getElementById("cotCategoria")?.value || "CAPACIDAD";
  const res = await apiPostEscuela({
    action: "crearEvaluacion",
    fecha: document.getElementById("cotFecha").value,
    etapa: document.getElementById("cotEtapa").value,
    grado: DOC_CTX.asig.Grado_Curso, seccion: DOC_CTX.asig.Seccion, turno: DOC_CTX.asig.Turno,
    materia: DOC_CTX.asig.Materia, titulo,
    tipo: catCotejo === "PROYECTO" ? "PROYECTO_COTEJO_10" : "LISTA_COTEJO_10",
    indicadores, total_puntos: indicadores.length
  });
  if (btn) btn.disabled = false;
  if (docCheckOk_(res, "✅ Lista de cotejo creada")) {
    await cargarCursoDocente(DOC_CTX.idxCurso);
    renderVistaDocente("cotejo");
    if (res.id_eval) {
      const sel = document.getElementById("selCotejoActivo");
      if (sel) { sel.value = res.id_eval; docRenderGrillaCotejo(); }
    }
  }
}

function docRenderGrillaCotejo() {
  const box = document.getElementById("boxGrillaCotejo");
  const idEv = String(document.getElementById("selCotejoActivo")?.value || "").trim();
  if (!box) return;
  if (!idEv) {
    box.innerHTML = `<small style="color:var(--muted)">Cree una lista de cotejo arriba para comenzar a calificar.</small>`;
    return;
  }
  const ev = (DOC_CTX.curso.evaluaciones || []).find(x => String(x.ID_Eval).trim() === idEv);
  if (!ev) return;
  let inds = [];
  try { inds = JSON.parse(ev.Indicadores_JSON || ev.Indicadores || "[]"); } catch (e) {}
  const totalPts = Number(ev.Total_Puntos || inds.length || 10);
  const califs = DOC_CTX.curso.calificaciones || [];

  const leyendaHTML = `
    <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-left:4px solid var(--navy);border-radius:10px;padding:10px 14px;margin-bottom:12px">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px">
        <b style="color:var(--navy);font-size:13px">📋 Referencia de Indicadores — ${docEsc_(ev.Titulo_Actividad)}</b>
        <span class="pill pill-blue">Etapa ${docEsc_(ev.Etapa)} · ${totalPts} pts</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:6px;font-size:12px;color:#334155">
        ${Array.from({ length: totalPts }, (_, i) => {
          const txt = (inds[i] && inds[i].txt) ? inds[i].txt : `Indicador ${i + 1}`;
          return `<div style="background:#fff;border:1px solid #E2E8F0;border-radius:8px;padding:5px 8px"><b style="color:var(--blue)">I${i + 1}:</b> ${docEsc_(txt)}</div>`;
        }).join("")}
      </div>
    </div>
  `;

  box.innerHTML = leyendaHTML + `
    <div class="table-wrap">
      <table>
        <tr>
          <th>Estudiante</th>
          ${Array.from({ length: totalPts }, (_, i) => {
            const txt = (inds[i] && inds[i].txt) ? inds[i].txt : `Indicador ${i + 1}`;
            return `<th style="text-align:center;min-width:44px" title="${docEsc_(txt)}">I${i + 1}</th>`;
          }).join("")}
          <th style="text-align:center">Total</th>
        </tr>
        ${(DOC_CTX.curso.alumnos || []).map(al => {
          const ciRaw = String(al.CI_Alumno || "");
          const ciLimpio = ciRaw.replace(/\D/g, "");
          const calPrev = califs.find(c => String(c.ID_Eval).trim() === idEv && String(c.CI_Alumno).replace(/\D/g, "") === ciLimpio);
          let det = {};
          if (calPrev && (calPrev.Detalle_JSON || calPrev.Detalle)) {
            try { det = JSON.parse(calPrev.Detalle_JSON || calPrev.Detalle || "{}"); } catch (e) {}
          }
          const checks = Array.from({ length: totalPts }, (_, i) => {
            const key = "I" + (i + 1);
            const marcado = Boolean(det[key] === true || det[key] === 1);
            const txt = (inds[i] && inds[i].txt) ? inds[i].txt : `Indicador ${i + 1}`;
            return `<td style="text-align:center"><input type="checkbox" class="cot-chk" data-ci="${docEsc_(ciRaw)}" data-ind="${key}" title="${docEsc_(key + ": " + txt)}" ${marcado ? "checked" : ""} onchange="docRecalcularFilaCotejo('${docEsc_(ciRaw)}')"></td>`;
          });
          const totPrev = Object.keys(det).length
            ? Array.from({ length: totalPts }, (_, i) => (det["I" + (i + 1)] ? 1 : 0)).reduce((a, b) => a + b, 0)
            : (calPrev && calPrev.Puntos_Logrados !== undefined ? calPrev.Puntos_Logrados : 0);
          return `
            <tr data-ci="${docEsc_(ciRaw)}">
              <td><b>${docEsc_(al.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">CI: ${docEsc_(ciRaw)}</small></td>
              ${checks.join("")}
              <td style="text-align:center"><b id="cotTot_${docEsc_(ciRaw)}">${docEsc_(totPrev)}</b></td>
            </tr>
          `;
        }).join("")}
      </table>
    </div>
    <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
      <button type="button" class="btn btn-primary" onclick="docGuardarPuntajesCotejo()">💾 Guardar</button>
      <button type="button" class="btn btn-ghost" onclick="docImprimirCotejoPDF()">🖨️ Generar PDF / Imprimir</button>
      <button type="button" class="btn btn-success" onclick="docAbrirModalVolcarOficial('COTEJO')">📤 Guardar en Planilla Oficial MEC</button>
    </div>
  `;
}

function docRecalcularFilaCotejo(ci) {
  const lbl = document.getElementById(`cotTot_${ci}`);
  if (lbl) lbl.textContent = document.querySelectorAll(`.cot-chk[data-ci="${ci}"]:checked`).length;
}

async function docGuardarPuntajesCotejo() {
  const idEv = String(document.getElementById("selCotejoActivo")?.value || "").trim();
  if (!idEv) return toast("⚠️ Seleccione una lista de cotejo.");
  const notas = Array.from(document.querySelectorAll("#boxGrillaCotejo tr[data-ci]")).map(tr => {
    const ci = tr.dataset.ci;
    const detalle = {};
    let total = 0;
    document.querySelectorAll(`.cot-chk[data-ci="${ci}"]`).forEach(chk => {
      const k = chk.dataset.ind || "";
      if (k) detalle[k] = chk.checked;
      if (chk.checked) total++;
    });
    return { id_eval: idEv, ci_alumno: ci, detalle, puntos_logrados: total };
  });
  const res = await apiPostEscuela({ action: "guardarCalificaciones", notas });
  if (docCheckOk_(res, "✅ Lista de cotejo guardada")) {
    await cargarCursoDocente(DOC_CTX.idxCurso);
    docRenderGrillaCotejo();
  }
}

function docImprimirCotejoPDF() {
  const idEv = String(document.getElementById("selCotejoActivo")?.value || "").trim();
  if (!idEv) return toast("⚠️ Seleccione una lista de cotejo para generar el PDF.");
  const ev = (DOC_CTX.curso.evaluaciones || []).find(x => String(x.ID_Eval).trim() === idEv);
  if (!ev) return;
  let inds = [];
  try { inds = JSON.parse(ev.Indicadores_JSON || ev.Indicadores || "[]"); } catch (e) {}
  const totalPts = Number(ev.Total_Puntos || inds.length || 10);
  const asig = DOC_CTX.asig || {};
  const escNombre = (APP.escuela && APP.escuela.nombre) || "Institución Educativa";
  const escCiudad = (APP.escuela && APP.escuela.ciudad) || "Paraguay";
  const fechaEv = String(ev.Fecha || new Date().toISOString().split("T")[0]).slice(0, 10);

  const filasAl = (DOC_CTX.curso.alumnos || []).map((al, idx) => {
    const ci = String(al.CI_Alumno || "");
    const chks = Array.from(document.querySelectorAll(`.cot-chk[data-ci="${ci}"]`));
    let sum = 0;
    const celdas = Array.from({ length: totalPts }, (_, i) => {
      const ok = chks[i] ? chks[i].checked : false;
      if (ok) sum++;
      return `<td style="text-align:center;font-weight:bold;color:${ok ? '#166534' : '#94A3B8'}">${ok ? "L" : "—"}</td>`;
    }).join("");
    return `<tr>
      <td style="text-align:center">${idx + 1}</td>
      <td><b>${docEsc_(al.Apellidos_Nombres)}</b></td>
      <td style="text-align:center">${docEsc_(ci)}</td>
      ${celdas}
      <td style="text-align:center;font-weight:800">${sum} / ${totalPts}</td>
    </tr>`;
  }).join("");

  const win = window.open("", "_blank", "width=1024,height=740");
  if (!win) return toast("⚠️ Permita ventanas emergentes para generar el PDF.");
  win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">
    <title>Lista de Cotejo — ${docEsc_(ev.Titulo_Actividad)}</title>
    <style>
      body{font-family:Arial,Helvetica,sans-serif;color:#0F172A;margin:20px;font-size:11.5px}
      .hdr{text-align:center;border-bottom:2px solid #0F2A54;padding-bottom:8px;margin-bottom:12px}
      .hdr h2{margin:0;font-size:13px;color:#0F2A54;text-transform:uppercase}
      .hdr h1{margin:4px 0;font-size:18px}
      .meta{width:100%;border-collapse:collapse;margin-bottom:10px}
      .meta td{border:1px solid #CBD5E1;padding:5px 8px}
      .inds{background:#F8FAFC;border:1px solid #94A3B8;padding:8px 12px;margin-bottom:12px}
      .inds ol{margin:4px 0 0 18px;padding:0;columns:2;column-gap:24px}
      .inds li{margin-bottom:3px;font-size:11px}
      table.grid{width:100%;border-collapse:collapse}
      table.grid th{background:#0F2A54;color:#fff;padding:6px 4px;border:1px solid #0F2A54;font-size:10.5px}
      table.grid td{border:1px solid #94A3B8;padding:5px 4px}
      .firmas{display:flex;justify-content:space-between;margin-top:42px;padding:0 40px;text-align:center}
      .fb{width:220px;border-top:1px solid #334155;padding-top:5px}
      @media print{@page{size:A4 landscape;margin:12mm}.no-print{display:none!important}}
    </style></head><body>
    <div class="no-print" style="text-align:right;margin-bottom:10px">
      <button onclick="window.print()" style="background:#059669;color:#fff;border:none;padding:9px 16px;border-radius:8px;font-weight:bold;cursor:pointer">🖨️ Guardar como PDF / Imprimir</button>
    </div>
    <div class="hdr">
      <h2>${docEsc_(escNombre)} — ${docEsc_(escCiudad)}</h2>
      <h1>LISTA DE COTEJO — ${docEsc_(ev.Titulo_Actividad)}</h1>
      <div><b>Materia:</b> ${docEsc_(asig.Materia || "")} · <b>Grado/Curso:</b> ${docEsc_(asig.Grado_Curso || "")} "${docEsc_(asig.Seccion || "")}" (${docEsc_(asig.Turno || "")}) · <b>Etapa:</b> ${docEsc_(ev.Etapa)} · <b>Fecha:</b> ${docEsc_(fechaEv)}</div>
    </div>
    <div class="inds">
      <b>Indicadores evaluados (L = Logrado · — = No logrado / Pendiente):</b>
      <ol>${Array.from({ length: totalPts }, (_, i) => `<li>${docEsc_((inds[i] && inds[i].txt) ? inds[i].txt : "Indicador " + (i + 1))}</li>`).join("")}</ol>
    </div>
    <table class="grid">
      <thead><tr><th>#</th><th style="text-align:left">Estudiante</th><th>C.I.</th>${Array.from({ length: totalPts }, (_, i) => `<th>I${i + 1}</th>`).join("")}<th>Total</th></tr></thead>
      <tbody>${filasAl}</tbody>
    </table>
    <div class="firmas"><div class="fb">Firma del / de la Docente</div><div class="fb">Sello Institucional</div><div class="fb">Dirección</div></div>
    <script>window.onload=function(){setTimeout(function(){window.print();},250);};<\/script>
  </body></html>`);
  win.document.close();
}

function docRenderNotas() {
  const idEv = String(document.getElementById("selEval")?.value || "").trim();
  const ev = (DOC_CTX.curso.evaluaciones || []).find(x => String(x.ID_Eval).trim() === idEv);
  const box = document.getElementById("boxGrillaNotas");
  if (!box) return;
  if (!ev) {
    box.innerHTML = `<small style="color:var(--muted)">Aún no hay evaluaciones registradas en esta materia.</small>`;
    return;
  }
  const califs = DOC_CTX.curso.calificaciones || [];
  box.innerHTML = (DOC_CTX.curso.alumnos || []).map(al => {
    const ciLimpio = String(al.CI_Alumno).replace(/\D/g, "");
    const c = califs.find(x => String(x.ID_Eval).trim() === idEv && String(x.CI_Alumno).replace(/\D/g, "") === ciLimpio);
    const val = (c && c.Puntos_Logrados !== undefined) ? c.Puntos_Logrados : "";
    return `<div class="list-item"><div style="flex:1"><b>${docEsc_(al.Apellidos_Nombres)}</b></div><input type="number" class="input nota-inp" data-ci="${docEsc_(al.CI_Alumno)}" min="0" max="${docEsc_(ev.Total_Puntos)}" step="0.5" value="${docEsc_(val)}" style="width:90px"></div>`;
  }).join("");
}

async function docGuardarNotas() {
  const idEv = document.getElementById("selEval")?.value;
  if (!idEv) return toast("⚠️ Seleccione una evaluación.");
  const notas = Array.from(document.querySelectorAll(".nota-inp")).filter(i => i.value !== "").map(i => ({ id_eval: idEv, ci_alumno: i.dataset.ci, puntos_logrados: Number(i.value) }));
  if (!notas.length) return toast("⚠️ Escriba al menos una calificación.");
  const res = await apiPostEscuela({ action: "guardarCalificaciones", notas });
  docCheckOk_(res, "💾 Calificaciones guardadas");
}

async function docGuardarInforme() {
  const texto = document.getElementById("infTxt").value.trim();
  if (!texto) return toast("⚠️ Escriba el informe pedagógico.");
  const res = await apiPostEscuela({
    action: "guardarInforme",
    trimestre: document.getElementById("infTrim").value,
    grado: DOC_CTX.asig.Grado_Curso, seccion: DOC_CTX.asig.Seccion,
    ci_alumno: document.getElementById("infAl").value,
    materia: DOC_CTX.asig.Materia, texto,
    ci_docente: APP.sesion.usuario.ci
  });
  if (docCheckOk_(res, "💾 Informe guardado")) {
    document.getElementById("infTxt").value = "";
  }
}

function docMarcarTodosUniforme(estado) {
  document.querySelectorAll(".uni-sel").forEach(sel => { sel.value = estado; });
}

async function docGuardarUniforme() {
  const fecha = document.getElementById("uniFecha").value;
  const registros = Array.from(document.querySelectorAll(".uni-sel")).map(s => ({
    fecha,
    grado: DOC_CTX.asig.Grado_Curso, seccion: DOC_CTX.asig.Seccion, turno: DOC_CTX.asig.Turno,
    ci_alumno: s.dataset.ci, estado: s.value,
    observacion: (document.getElementById(`uniObs_${s.dataset.ci}`)?.value || "").trim(),
    registrado_por: "Docente — " + (APP.sesion.usuario.nombre || APP.sesion.usuario.ci)
  }));
  if (!registros.length) return toast("⚠️ No hay alumnos para guardar.");
  const res = await apiPostEscuela({ action: "guardarUniforme", registros });
  docCheckOk_(res, "✅ Uniforme guardado");
}

async function docAgregarRecurso() {
  const titulo = (document.getElementById("recTitulo")?.value || "").trim();
  const tipo_recurso = (document.getElementById("recTipo")?.value || "ENLACE").trim();
  const grado = (document.getElementById("recGrado")?.value || "TODOS").trim();
  const materia = (document.getElementById("recMateria")?.value || "GENERAL").trim();
  const url_enlace = (document.getElementById("recUrl")?.value || "").trim();
  if (!titulo || !url_enlace) return toast("⚠️ Complete el título y el enlace del recurso.");
  if (!/^https?:\/\//i.test(url_enlace)) return toast("⚠️ El enlace debe comenzar con http:// o https://");

  const btn = document.getElementById("btnAgregarRecurso");
  if (btn) btn.disabled = true;
  toast("⏳ Publicando recurso / cuadernillo...");
  const res = await apiPostEscuela({
    action: "agregarRecurso",
    titulo, tipo_recurso, grado, materia, url_enlace,
    ci_docente: APP.sesion.usuario.ci
  });
  if (btn) btn.disabled = false;
  if (docCheckOk_(res, "✅ Recurso agregado y visible para estudiantes y familias")) {
    if (Array.isArray(res.recursos)) APP.sesion.recursos = res.recursos;
    renderVistaDocente("recursos");
  }
}

async function docEliminarRecurso(idx) {
  const r = (APP.sesion && APP.sesion.recursos) ? APP.sesion.recursos[idx] : null;
  if (!r) return;
  if (!confirm(`¿Eliminar el recurso "${r.Titulo || ""}"?`)) return;
  const res = await apiPostEscuela({
    action: "eliminarRecurso",
    id_recurso: r.ID_Recurso || "",
    url_enlace: r.URL_Enlace || ""
  });
  if (docCheckOk_(res, "🗑️ Recurso eliminado")) {
    if (Array.isArray(res.recursos)) APP.sesion.recursos = res.recursos;
    renderVistaDocente("recursos");
  }
}

function docAbrirWspIdx(idx) {
  const al = (DOC_CTX.curso.alumnos || [])[idx];
  if (!al) return;
  const tel = String(al.WhatsApp_Encargado || "").replace(/\D/g, "");
  if (!tel) return toast("Sin número de WhatsApp.");
  const tipo = document.getElementById("wspPlantilla")?.value || "aviso";
  const esc = (APP.escuela && APP.escuela.nombre) || "la institución";
  const nombre = al.Apellidos_Nombres || "el estudiante";
  const plantillas = {
    ausencia: `Hola, le saludamos de ${esc}. Le informamos que ${nombre} registró ausencia en la clase de ${DOC_CTX.asig.Materia}.`,
    tarea: `Hola, le saludamos de ${esc}. Le recordamos que ${nombre} tiene una tarea pendiente en ${DOC_CTX.asig.Materia}.`,
    reunion: `Hola, le saludamos de ${esc}. Solicitamos coordinar una entrevista sobre el progreso de ${nombre} en ${DOC_CTX.asig.Materia}.`,
    felicitacion: `Hola, le saludamos de ${esc}. ¡Felicitamos a ${nombre} por su excelente desempeño en ${DOC_CTX.asig.Materia}!`
  };
  const msg = plantillas[tipo] || `Hola, le saludamos de ${esc} por ${nombre}.`;
  window.open(`https://wa.me/${tel}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
}

async function docEnviarMsg() {
  const ciAl = document.getElementById("msgAl").value;
  const texto = document.getElementById("msgTxt").value.trim();
  if (!texto) return;
  const res = await apiPostEscuela({
    action: "enviarMensaje",
    ci_alumno: ciAl, destinatario_ci: "",
    remitente_rol: "DOCENTE", remitente_nombre: APP.sesion.usuario.nombre, texto
  });
  if (docCheckOk_(res, "📤 Mensaje enviado")) {
    document.getElementById("msgTxt").value = "";
    await cargarCursoDocente(DOC_CTX.idxCurso);
    renderVistaDocente("mensajes");
  }
}

async function docConfirmarAviso(idAviso, btn) {
  const res = await apiPostEscuela({
    action: "confirmarLecturaAviso",
    id_aviso: idAviso, ci: APP.sesion.usuario.ci, nombre: APP.sesion.usuario.nombre
  });
  if (docCheckOk_(res, "✓ Lectura confirmada")) {
    btn.outerHTML = `<span class="pill pill-green">✓ Leído</span>`;
  }
}

window.docResetCtx_ = docResetCtx_;
