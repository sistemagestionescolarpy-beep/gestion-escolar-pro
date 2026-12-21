/**
 * PORTAL DOCENTES (mod_docente.js) - ARCHIVO COMPLETO
 * Incluye:
 * - Selector de etapa (E1 / E2) y carga en paralelo deduplicada de tareas
 * - Carga rápida con navegación por Enter / flechas y carga de notas actuales
 * - Detección de mismo examen/columna + envío de hoja, es_mismo_examen y permitir_sobrescribir
 * - Constructor interactivo completo (6 tipos de ítems, opciones, correctas, puntos, intentos, material)
 * - Lista de cotejo (10 indicadores + pegar desde Excel), Uniforme, Aporte ACE, PDF y Auditoría
 */

window.DOC_CTX = {
  asig: null,
  curso: { alumnos: [], evaluaciones: [], calificaciones: [], tareas: [], entregas: [], informes: [], mensajes: [] },
  builder: null,
  notasPreviasRapida: {},
  colActualRapida: null,
  etapaActual: "E1",
  cargandoTodasTareas: false
};

const TIPOS_ITEM_360 = [
  { id: "unica",        ic: "🔘", nombre: "Selección única",    desc: "Una sola respuesta correcta." },
  { id: "multiple",     ic: "☑️", nombre: "Selección múltiple", desc: "Varias respuestas correctas." },
  { id: "doble",        ic: "⚖️", nombre: "Alternativa doble",  desc: "Verdadero/Falso o Sí/No." },
  { id: "pareamiento",  ic: "🔗", nombre: "Correspondencia",    desc: "Unir cada elemento con su par." },
  { id: "ordenamiento", ic: "🔢", nombre: "Jerarquización",     desc: "Poner los elementos en orden." },
  { id: "breve",        ic: "✍️", nombre: "Respuesta breve",    desc: "Completar o redactar respuesta (revisa el docente)." }
];

function iniciarModuloDocente(data) {
  const items = [
    { id: "panel", ic: "📊", label: "Panel", sub: "Resumen y curso" },
    { id: "asistencia", ic: "✅", label: "Asistencia", sub: "Toma de lista" },
    { id: "notasRapida", ic: "📝", label: "Carga rápida", sub: "Directo a Planilla MEC" },
    { id: "tareas", ic: "✨", label: "Tareas y Exámenes", sub: "Crear, revisar y volcar" },
    { id: "cotejo", ic: "☑️", label: "Lista de cotejo", sub: "10 indicadores" },
    { id: "notas", ic: "📈", label: "Calificaciones", sub: "Puntajes y Planilla MEC" },
    { id: "informes", ic: "📄", label: "Informes", sub: "Trimestrales" },
    { id: "uniforme", ic: "👕", label: "Uniforme", sub: "Control diario (sin duplicar)" },
    { id: "aporte", ic: "🤝", label: "Aporte ACE", sub: "Pago total / parcial / pend." },
    { id: "whatsapp", ic: "💬", label: "Aviso a familias", sub: "Por WhatsApp" },
    { id: "mensajes", ic: "✉️", label: "Mensajes", sub: "Padres y encargados" },
    { id: "avisos", ic: "📢", label: "Avisos Dirección", sub: "Con acuse de lectura" },
    { id: "recursos", ic: "📚", label: "Cuadernillos MEC", sub: "PDFs y plataformas" }
  ];
  construirNavegacion(items, renderVistaDocente);

  if (data.asignaciones && data.asignaciones.length > 0) {
    cargarCursoDocente(0).then(() => renderVistaDocente("panel"));
  } else {
    renderVistaDocente("panel");
  }
}

async function cargarCursoDocente(idx) {
  const asig = APP.sesion.asignaciones[idx];
  DOC_CTX.asig = asig;
  DOC_CTX.notasPreviasRapida = {};
  DOC_CTX.colActualRapida = null;
  const q = `action=getDatosCursoDocente&grado=${encodeURIComponent(asig.Grado_Curso)}&seccion=${encodeURIComponent(asig.Seccion)}&turno=${encodeURIComponent(asig.Turno)}&materia=${encodeURIComponent(asig.Materia)}&ci_docente=${encodeURIComponent(APP.sesion.usuario.ci)}&token=${encodeURIComponent(APP.escuela.token || "")}&_t=${Date.now()}`;
  const res = await fetch(`${APP.escuela.urlScript}?${q}`);
  DOC_CTX.curso = await res.json();
}

function docEsc_(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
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
  const asigs = APP.sesion.asignaciones || [];
  if (!asigs.length) {
    c.innerHTML = `<div class="card"><div class="card-title">👩‍🏫 Sin cátedras asignadas</div><p style="color:var(--muted)">Solicite a Dirección que le asigne su grado o materias en el módulo "Docentes" o "Cursos y planillas".</p></div>`;
    return;
  }

  const selectorCursoHTML = `
    <div class="card" style="padding:12px 16px;background:#EFF6FF;border-color:#BFDBFE">
      <label style="font-size:11.5px;font-weight:700;color:var(--navy);display:block;margin-bottom:4px">CURSO Y MATERIA ACTIVA:</label>
      <select id="selCursoDocActivo" class="select" onchange="cargarCursoDocente(this.value).then(()=>renderVistaDocente('${sec}'))">
        ${asigs.map((m, i) => `<option value="${i}" ${DOC_CTX.asig && DOC_CTX.asig.Materia === m.Materia && DOC_CTX.asig.Grado_Curso === m.Grado_Curso ? "selected" : ""}>${m.Grado_Curso} "${m.Seccion}" (${m.Turno}) — ${m.Materia}</option>`).join("")}
      </select>
    </div>
  `;

  const { alumnos, evaluaciones, tareas, entregas, mensajes } = DOC_CTX.curso;
  const hoy = new Date().toISOString().split("T")[0];

  if (sec === "panel") {
    const porRevisar = entregas.filter(e => String(e.Estado_Revision || "").toUpperCase() === "PENDIENTE_REVISION").length;
    c.innerHTML = selectorCursoHTML + `
      <div class="kpis">
        <div class="kpi blue"><span>Alumnos</span><b>${alumnos.length}</b><small>${DOC_CTX.asig.Grado_Curso} "${DOC_CTX.asig.Seccion}"</small></div>
        <div class="kpi green"><span>Tareas / Exámenes</span><b>${tareas.length}</b><small>${DOC_CTX.asig.Materia}</small></div>
        <div class="kpi amber"><span>Por revisar</span><b>${porRevisar}</b><small>Respuestas breves / fotos</small></div>
        <div class="kpi navy"><span>Mensajes</span><b>${mensajes.length}</b><small>De familias</small></div>
      </div>
      <div class="card">
        <div class="card-title">📋 Accesos rápidos del día</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
          <button class="btn btn-primary" onclick="seleccionarMenu('asistencia')">✅ Pasar Lista</button>
          <button class="btn btn-success" onclick="seleccionarMenu('notasRapida')">📝 Carga Rápida de Notas</button>
          <button class="btn btn-ghost" onclick="seleccionarMenu('tareas');docAbrirBuilderInteractiva()">✨ Crear Examen / Tarea</button>
          <button class="btn btn-ghost" onclick="seleccionarMenu('uniforme')">👕 Control Uniforme</button>
          <button class="btn btn-ghost" onclick="seleccionarMenu('tareas')">📥 Revisar Entregas (${entregas.length})</button>
          <button class="btn btn-ghost" onclick="seleccionarMenu('cotejo')">☑️ Lista de Cotejo (10)</button>
        </div>
      </div>
      <div class="card" style="margin-top:12px;border-top:4px solid var(--green)">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px">
          <div>
            <div class="card-title" style="margin:0">📚 Todas mis tareas y exámenes (todos mis cursos)</div>
            <div class="card-sub" style="margin:0">Acceso directo sin necesidad de cambiar la materia arriba</div>
          </div>
          <button class="btn btn-ghost" onclick="docCargarTodasTareasPanel(true)">🔄 Actualizar lista</button>
        </div>
        <div id="boxTodasTareasPanel"><small style="color:var(--muted)">⏳ Cargando tareas de todos sus cursos...</small></div>
      </div>
    `;
    setTimeout(() => docCargarTodasTareasPanel(false), 120);
  }

  if (sec === "notasRapida") {
    const etapaSel = DOC_CTX.etapaActual || "E1";
    c.innerHTML = selectorCursoHTML + `
      <div class="card" style="border-top:4px solid var(--blue)">
        <div class="card-title">📝 Carga Rápida de Notas (Directo a la hoja de la materia)</div>
        <div class="card-sub">Escriba el puntaje y presione <b>Enter</b> o <b>↓</b> para bajar al siguiente alumno. El nombre del instrumento se transcribirá en la <b>fila 3</b> de la columna seleccionada.</div>
        <div style="margin-bottom:8px">
          <label style="font-size:11.5px;font-weight:700;color:var(--navy)">Etapa del año lectivo</label>
          <select id="nrEtapa" class="select" onchange="docCambiarEtapaRapida(this.value)">
            <option value="E1" ${etapaSel === "E1" ? "selected" : ""}>1.ª Etapa (Feb–Jun)</option>
            <option value="E2" ${etapaSel === "E2" ? "selected" : ""}>2.ª Etapa (Jul–Nov)</option>
          </select>
        </div>
        <div class="grid2" style="margin-bottom:8px">
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Instrumento / Motivo (se copia en fila 3)</label>
            <input id="nrInstrumento" class="input" placeholder="Ej: Prueba Escrita 1 / Trabajo extra">
          </div>
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Total de puntos</label>
            <input id="nrTotalPts" type="number" min="1" class="input" value="20" oninput="docActualizarMaxPuntajes()">
          </div>
        </div>
        <div id="nrBannerCol" style="display:none;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:8px;padding:8px 12px;margin-bottom:10px;font-size:12.5px;color:#1E3A8A"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
          <button class="btn btn-primary" onclick="docAbrirModalCargarActuales()">👁️ Cargar notas actuales</button>
          <button class="btn btn-success" onclick="docAbrirModalVolcarOficial('RAPIDA')">📤 Guardar en Planilla Oficial MEC (ACT/PROY)</button>
          <button class="btn btn-ghost" onclick="docCompletarVaciosCero()">0️⃣ Completar vacíos con 0</button>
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
              <option value="MATERIA">Por Materia (${DOC_CTX.asig.Materia})</option>
            </select>
          </div>
        </div>
        ${alumnos.map((al, idx) => `
          <div class="list-item">
            <div class="avatar">${idx + 1}</div>
            <div style="flex:1"><b>${docEsc_(al.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">CI: ${al.CI_Alumno}</small></div>
            <select class="select doc-asist-sel" data-ci="${al.CI_Alumno}" style="width:155px">
              <option value="P">✅ Presente (P)</option>
              <option value="A">❌ Ausente (A)</option>
              <option value="T">🕒 Tardía (T)</option>
              <option value="J">📝 Justificado (J)</option>
            </select>
          </div>
        `).join("")}
        <button class="btn btn-primary" style="width:100%;justify-content:center;margin-top:10px" onclick="docGuardarAsistencia()">💾 Guardar asistencia en Drive</button>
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
            <button class="btn btn-ghost" onclick="docAbrirModalCuaderno()">📸 + Tarea de Cuaderno</button>
            <button class="btn btn-primary" onclick="docAbrirBuilderInteractiva()">✨ + Crear Examen / Tarea Interactiva</button>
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
                <div style="flex:1">
                  <b>${docEsc_(t.Titulo)}</b>
                  <span class="pill ${t.Tipo_Tarea === 'INTERACTIVA' ? 'pill-green' : 'pill-gray'}">${t.Tipo_Tarea === 'INTERACTIVA' ? 'INTERACTIVA' : 'CUADERNO'}</span>
                  <div style="font-size:12px;color:var(--muted);margin-top:3px">
                    Turno: ${t.Turno_Destino} · Puntaje total: <b>${t.Total_Puntos} pts</b> ${cantItems ? `· ${cantItems} ítems` : ""} ${t.Tipo_Tarea === "INTERACTIVA" ? `· Intentos: <b>${maxInt > 0 ? maxInt : "Ilimitados"}</b>` : ""}
                  </div>
                  ${cfg.materialEnlace ? `<div style="font-size:11.5px;margin-top:3px"><a href="${docEsc_(cfg.materialEnlace)}" target="_blank" rel="noopener">🔗 Enlace de apoyo ↗</a></div>` : ""}
                  <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">
                    <span class="pill pill-blue">📊 ${entsTar.length} / ${alumnos.length} entregados</span>
                    ${pendRev > 0 ? `<span class="pill pill-amber">✍️ ${pendRev} por calificar respuesta breve</span>` : ""}
                  </div>
                </div>
                <div style="display:flex;flex-direction:column;gap:6px;min-width:120px">
                  <button class="btn btn-primary" style="padding:6px 10px;font-size:12px;justify-content:center" onclick="document.getElementById('selTarSeg').value='${idTar}';docRenderEntregas();document.getElementById('cardSeguimiento').scrollIntoView({behavior:'smooth'})">👁️ Revisar</button>
                  <button class="btn btn-ghost" style="padding:6px 10px;font-size:12px;justify-content:center" onclick="docImprimirTareaPDF('${idTar}')">🖨️ Imprimir / PDF</button>
                  <button class="btn btn-ghost" style="padding:6px 10px;font-size:12px;justify-content:center" onclick="docAbrirEditarTarea('${idTar}')">✏️ Editar</button>
                  <button class="btn btn-ghost" style="padding:6px 10px;font-size:12px;color:#B91C1C;justify-content:center" onclick="docEliminarTarea('${idTar}')">🗑️ Eliminar</button>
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
          <button class="btn btn-ghost" onclick="docRefrescarEntregas()">🔄 Recargar entregas</button>
        </div>
        <select id="selTarSeg" class="select" onchange="docRenderEntregas()" style="margin-bottom:10px">
          ${tareas.map(t => `<option value="${t.ID_Tarea}">${docEsc_(t.Titulo)} (${t.Tipo_Tarea} · ${t.Total_Puntos} pts)</option>`).join("") || "<option value=''>Sin tareas</option>"}
        </select>
        <div id="boxEntregas"></div>
        <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border);display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between">
          <span style="font-size:12px;color:var(--muted)">Una vez calificadas las entregas, envíe los puntajes a la planilla:</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-ghost" onclick="docTrasladarAPlanilla()">📊 Guardar en Calificaciones App</button>
            <button class="btn btn-success" onclick="docAbrirModalVolcarOficial('TAREA')">📤 Guardar en Planilla Oficial MEC (ACT/PROY)</button>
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
        <button id="btnCrearCotejo" class="btn btn-primary" style="width:100%;justify-content:center;margin-top:8px" onclick="docGuardarCotejo()">💾 Crear lista de cotejo y calificar</button>
      </div>
      <div class="card" id="cardCalificarCotejo" style="border-top:4px solid var(--green)">
        <div class="card-title">✅ Calificar con Lista de Cotejo</div>
        <select id="selCotejoActivo" class="select" onchange="docRenderGrillaCotejo()" style="margin-bottom:12px">
          ${cotejos.map(ev => `<option value="${ev.ID_Eval}">Etapa ${ev.Etapa} — ${docEsc_(ev.Titulo_Actividad)} (${ev.Total_Puntos} pts)</option>`).join("") || `<option value="">(Aún no hay listas de cotejo creadas en esta materia)</option>`}
        </select>
        <div id="boxGrillaCotejo"></div>
      </div>
    `;
    docRenderGrillaCotejo();
  }

  if (sec === "notas") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card">
        <div class="card-title">📈 Calificaciones por materia y Planilla Oficial MEC</div>
        <select id="selEval" class="select" onchange="docRenderNotas()" style="margin-bottom:10px">
          ${evaluaciones.map(ev => `<option value="${ev.ID_Eval}">Etapa ${ev.Etapa} — ${docEsc_(ev.Titulo_Actividad)} (${ev.Total_Puntos} pts)</option>`).join("") || "<option value=''>Sin evaluaciones</option>"}
        </select>
        <div id="boxGrillaNotas"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
          <button class="btn btn-primary" onclick="docGuardarNotas()">💾 Guardar en App</button>
          <button class="btn btn-success" onclick="docAbrirModalVolcarOficial('EVAL')">📤 Escribir directo en Planilla Oficial MEC (ACT/PROY)</button>
        </div>
      </div>
    `;
    docRenderNotas();
  }

  if (sec === "informes") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card">
        <div class="card-title">📄 Informes trimestrales por alumno</div>
        <div class="grid2" style="margin-bottom:8px">
          <select id="infTrim" class="select"><option value="1er Trimestre">1.er Trimestre</option><option value="2do Trimestre">2.do Trimestre</option><option value="3er Trimestre">3.er Trimestre</option></select>
          <select id="infAl" class="select">${alumnos.map(al => `<option value="${al.CI_Alumno}">${docEsc_(al.Apellidos_Nombres)}</option>`).join("")}</select>
        </div>
        <textarea id="infTxt" class="textarea" placeholder="Redacte el informe pedagógico trimestral..." style="margin-bottom:10px"></textarea>
        <button class="btn btn-primary" onclick="docGuardarInforme()">💾 Guardar informe</button>
      </div>
    `;
  }

  if (sec === "uniforme") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card" style="border-top:4px solid var(--blue)">
        <div class="card-title">👕 Control Diario de Uniforme (REGISTRO_UNIFORME)</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
          <input id="uniFecha" type="date" class="input" value="${hoy}" style="width:180px">
          <button class="btn btn-primary" onclick="docMarcarTodosUniforme('Completo')">✅ Marcar todos Completo</button>
          <button class="btn btn-success" onclick="docGuardarUniforme()">💾 Guardar en REGISTRO_UNIFORME</button>
        </div>
        <div class="table-wrap">
          <table>
            <tr><th>Estudiante (C.I.)</th><th style="width:170px">Estado del Uniforme</th><th>Observación</th></tr>
            ${alumnos.map(al => `
              <tr>
                <td><b>${docEsc_(al.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">CI: ${al.CI_Alumno}</small></td>
                <td><select class="select uni-sel" data-ci="${al.CI_Alumno}" style="padding:7px 8px;font-size:12.5px"><option value="Completo">Completo</option><option value="Incompleto">Incompleto</option><option value="Sin uniforme">Sin uniforme</option></select></td>
                <td><input id="uniObs_${al.CI_Alumno}" class="input" placeholder="Ej: Falta corbata / calzado" style="padding:7px 8px;font-size:12.5px"></td>
              </tr>
            `).join("")}
          </table>
        </div>
      </div>
    `;
  }

  if (sec === "aporte") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card" style="border-top:4px solid var(--green)">
        <div class="card-title">🤝 Registro de Aporte Voluntario (ACE / Cooperadora)</div>
        <div class="grid2" style="margin-bottom:10px">
          <input id="apoEtapa" class="input" value="Cuota Anual ACE ${new Date().getFullYear()}">
          <input id="apoFecha" type="date" class="input" value="${hoy}">
        </div>
        <div class="table-wrap">
          <table>
            <tr><th>Estudiante</th><th style="width:155px">Estado ACE</th><th style="width:130px">Monto (Gs.)</th><th>Observación / Recibo</th></tr>
            ${alumnos.map(al => `
              <tr>
                <td><b>${docEsc_(al.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">CI: ${al.CI_Alumno}</small></td>
                <td><select class="select apo-sel" data-ci="${al.CI_Alumno}" style="padding:7px 8px;font-size:12.5px"><option value="">-- Sin cambio --</option><option value="Pago Total">Pago Total</option><option value="Pago Parcial">Pago Parcial</option><option value="Pendiente">Pendiente</option></select></td>
                <td><input id="apoMonto_${al.CI_Alumno}" type="number" min="0" step="1000" class="input" placeholder="0" style="padding:7px 8px;font-size:12.5px"></td>
                <td><input id="apoObs_${al.CI_Alumno}" class="input" placeholder="Ej: Recibo N.º 125" style="padding:7px 8px;font-size:12.5px"></td>
              </tr>
            `).join("")}
          </table>
        </div>
        <button class="btn btn-success" style="width:100%;justify-content:center;margin-top:12px" onclick="docGuardarAporte()">💾 Guardar en REGISTRO_APORTE</button>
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
        ${alumnos.map(al => `<div class="list-item"><div style="flex:1"><b>${docEsc_(al.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">Enc: ${docEsc_(al.Nombre_Encargado || "—")} (${al.WhatsApp_Encargado || "Sin tel."})</small></div><button class="btn btn-whatsapp" onclick="docAbrirWsp('${al.WhatsApp_Encargado}','${docEsc_(al.Apellidos_Nombres)}')">📲 Enviar</button></div>`).join("")}
      </div>
    `;
  }

  if (sec === "mensajes") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card">
        <div class="card-title">✉️ Mensajes con padres y encargados</div>
        <select id="msgAl" class="select" style="margin-bottom:8px">${alumnos.map(al => `<option value="${al.CI_Alumno}">${docEsc_(al.Apellidos_Nombres)}</option>`).join("")}</select>
        <input id="msgTxt" class="input" placeholder="Escriba su mensaje o respuesta..." style="margin-bottom:8px">
        <button class="btn btn-primary" onclick="docEnviarMsg()">📤 Enviar mensaje</button>
        <div style="margin-top:14px">${mensajes.slice().reverse().map(m => `<div class="list-item"><div><b>${docEsc_(m.Remitente_Nombre)}</b> <small>(${m.Fecha_Hora})</small><br>${docEsc_(m.Texto)}</div></div>`).join("") || "<small>Sin mensajes aún.</small>"}</div>
      </div>
    `;
  }

  if (sec === "avisos") {
    const ci = String(APP.sesion.usuario.ci);
    c.innerHTML = `<div class="card"><div class="card-title">📢 Avisos de Dirección (con acuse de lectura)</div>${(APP.sesion.comunicados || []).map(av => {
      let leidos = [];
      try { leidos = JSON.parse(av.Leido_Por_JSON || "[]"); } catch (e) {}
      const ok = leidos.some(l => String(l.ci) === ci);
      return `<div class="list-item"><div style="flex:1"><b>${docEsc_(av.Titulo)}</b> <small>(${av.Fecha})</small><p style="margin-top:4px;font-size:13px">${docEsc_(av.Mensaje)}</p></div>${ok ? `<span class="pill pill-green">✓ Leído</span>` : `<button class="btn btn-primary" onclick="docConfirmarAviso('${av.ID_Aviso}',this)">Confirmar lectura</button>`}</div>`;
    }).join("") || "<small>Sin circulares internas.</small>"}</div>`;
  }

  if (sec === "recursos") {
    c.innerHTML = `<div class="card"><div class="card-title">📚 Cuadernillos del MEC, PDFs y Plataformas</div>${(APP.sesion.recursos || []).map(r => `<div class="list-item"><div style="flex:1"><b>${docEsc_(r.Titulo)}</b><br><small>${r.Grado_Curso} · ${r.Materia}</small></div><a href="${r.URL_Enlace}" target="_blank" class="btn btn-ghost">Abrir ${r.Tipo_Recurso} ↗</a></div>`).join("") || "<small>Aún no hay recursos cargados.</small>"}</div>`;
  }
}

async function docCargarTodasTareasPanel(forzar) {
  const box = document.getElementById("boxTodasTareasPanel");
  if (!box) return;
  const asigsRaw = APP.sesion.asignaciones || [];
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
        return fetch(`${APP.escuela.urlScript}?${q}`).then(r => r.json()).then(d => ({ idxCurso, asig, d })).catch(() => null);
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
        <span class="pill ${it.tarea.Tipo_Tarea === 'INTERACTIVA' ? 'pill-green' : 'pill-gray'}">${it.tarea.Tipo_Tarea}</span>
        <div style="font-size:12px;color:var(--muted);margin-top:2px">${docEsc_(it.asig.Grado_Curso)} "${docEsc_(it.asig.Seccion)}" (${docEsc_(it.asig.Turno)}) — <b>${docEsc_(it.asig.Materia)}</b></div>
        <div style="margin-top:4px;display:flex;gap:6px;flex-wrap:wrap">
          <span class="pill pill-blue">📊 ${it.cantEntregas} / ${it.totalAlumnos} entregados</span>
          ${it.porRevisar > 0 ? `<span class="pill pill-amber">✍️ ${it.porRevisar} por revisar</span>` : ""}
        </div>
      </div>
      <button class="btn btn-primary" onclick="docIrATareaDesdePanel(${it.idxCurso}, '${it.tarea.ID_Tarea}')">👁️ Ir a revisar</button>
    </div>
  `).join("");
}

async function docIrATareaDesdePanel(idxCurso, idTarea) {
  await cargarCursoDocente(idxCurso);
  seleccionarMenu("tareas");
  setTimeout(() => {
    const sel = document.getElementById("selTarSeg");
    if (sel) { sel.value = idTarea; docRenderEntregas(); }
    document.getElementById("cardSeguimiento")?.scrollIntoView({ behavior: "smooth" });
  }, 150);
}

function docRenderListaNotasRapida() {
  const wrap = document.getElementById("docTablaNotasWrap");
  if (!wrap) return;
  const alumnos = (DOC_CTX.curso && DOC_CTX.curso.alumnos) ? DOC_CTX.curso.alumnos : [];
  const maxPts = Number(document.getElementById("nrTotalPts")?.value || 20);
  wrap.innerHTML = `
    <table>
      <tr><th style="width:45px">#</th><th>Estudiante</th><th style="width:130px;text-align:center">Puntaje (0–${maxPts})</th><th style="width:95px;text-align:center">Ausente</th></tr>
      ${alumnos.map((a, i) => `
        <tr data-ci="${a.CI_Alumno}" data-nombre="${docEsc_(a.Apellidos_Nombres)}">
          <td style="color:var(--muted);font-weight:700">${i + 1}</td>
          <td><b>${docEsc_(a.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">CI: ${a.CI_Alumno}</small></td>
          <td style="text-align:center"><input id="nrPts_${a.CI_Alumno}" class="input nr-inp-pt" type="number" min="0" max="${maxPts}" step="0.5" data-idx="${i}" placeholder="—" style="text-align:center;font-weight:700;padding:7px 6px" onkeydown="docNavegarNota(event, ${i})" oninput="docValidarTopeNota(this)"></td>
          <td style="text-align:center"><input id="nrAus_${a.CI_Alumno}" type="checkbox" style="width:18px;height:18px;cursor:pointer" onchange="docToggleAusente('${a.CI_Alumno}', this.checked)"></td>
        </tr>
      `).join("") || `<tr><td colspan="4" style="padding:14px;text-align:center;color:var(--muted)">No hay estudiantes activos en este curso.</td></tr>`}
    </table>
  `;
}

async function docAbrirModalCargarActuales() {
  const asig = DOC_CTX.asig;
  const etapa = docGetEtapaActiva_();
  toast("⏳ Leyendo columnas de la planilla oficial...");
  const q = `action=getSlotsOficial&grado=${encodeURIComponent(asig.Grado_Curso)}&seccion=${encodeURIComponent(asig.Seccion)}&turno=${encodeURIComponent(asig.Turno)}&materia=${encodeURIComponent(asig.Materia)}&etapa=${encodeURIComponent(etapa)}&token=${encodeURIComponent(APP.escuela.token || "")}`;
  const res = await fetch(`${APP.escuela.urlScript}?${q}`);
  const data = await res.json();
  if (data.status !== "ok") return toast("⚠️ " + (data.mensaje || "Planilla oficial no vinculada."));
  openModal(`
    <h3 style="color:var(--navy);margin-bottom:6px">👁️ Cargar notas actuales de la planilla</h3>
    <select id="selSlotCargarActual" class="select" style="margin-bottom:14px">
      ${data.slots.map(s => `<option value="${s.col}" data-label="${docEsc_(s.label)}" data-max="${s.maxPt || 20}">${s.label} — Máx actual: ${s.maxPt} pts (${s.cargados} notas)</option>`).join("")}
    </select>
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-primary" onclick="docConfirmarCargarActuales('${docEsc_(data.hoja)}')">⬇️ Traer notas</button>
    </div>
  `);
}

async function docConfirmarCargarActuales(hoja) {
  const sel = document.getElementById("selSlotCargarActual");
  const col = sel.value;
  const opt = sel.options[sel.selectedIndex];
  const label = opt.dataset.label || ("Columna " + col);
  const maxPt = Number(opt.dataset.max || 0);
  const etapa = docGetEtapaActiva_();
  const asig = DOC_CTX.asig;
  closeModal();
  toast("⏳ Cargando puntajes actuales...");
  const q = `action=getNotasColumnaOficial&grado=${encodeURIComponent(asig.Grado_Curso)}&seccion=${encodeURIComponent(asig.Seccion)}&turno=${encodeURIComponent(asig.Turno)}&hoja=${encodeURIComponent(hoja)}&etapa=${encodeURIComponent(etapa)}&col=${encodeURIComponent(col)}&token=${encodeURIComponent(APP.escuela.token || "")}&_t=${Date.now()}`;
  const res = await fetch(`${APP.escuela.urlScript}?${q}`);
  const data = await res.json();
  if (data.status !== "ok") return toast("❌ " + (data.mensaje || "No se pudieron leer las notas actuales."));
  DOC_CTX.notasPreviasRapida = data.notas || {};
  DOC_CTX.colActualRapida = { col, label, hoja: data.hoja, etapa };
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
    banner.innerHTML = `📌 Editando actualmente: <b>${label}</b> (${cargados} nota(s) cargadas de <b>${data.hoja}</b>).`;
  }
  toast(`✅ ${cargados} nota(s) cargadas desde ${label}`);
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
  document.querySelectorAll(".nr-inp-pt").forEach(inp => { if (!inp.disabled && inp.value === "") inp.value = "0"; });
  toast("0️⃣ Casillas vacías completadas con 0");
}

async function docRefrescarEntregas() {
  const idx = document.getElementById("selCursoDocActivo")?.value || 0;
  toast("⏳ Actualizando entregas desde Drive...");
  await cargarCursoDocente(idx);
  docRenderEntregas();
  toast("✅ Entregas actualizadas");
}

function docRenderEntregas() {
  const idTar = String(document.getElementById("selTarSeg")?.value || "").trim();
  const box = document.getElementById("boxEntregas");
  if (!box || !idTar) return;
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
        <div style="flex:1;min-width:180px"><b>${docEsc_(al.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">CI: ${ciAl} ${e ? `· Entregado: ${String(e.Fecha_Entrega).slice(0, 10)}` : ""}</small></div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          ${e ? `<span class="pill ${pendRev ? 'pill-amber' : 'pill-green'}">${pendRev ? '✍️ Por revisar' : '✅'} ${e.Puntaje_Obtenido} / ${tar.Total_Puntos} pts</span><button class="btn btn-primary" style="padding:6px 11px;font-size:12px" onclick="docAbrirRevisionAlumno('${idTar}', '${ciAl}')">👁️ Revisar / Calificar</button>` : `<span class="pill pill-gray">⏳ Pendiente</span>`}
        </div>
      </div>
    `;
  }).join("");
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
      <div style="font-size:12.5px;color:var(--muted);margin-bottom:12px">Estudiante: <b>${docEsc_(al?.Apellidos_Nombres || ciAl)}</b> · Máximo: <b>${tar.Total_Puntos} pts</b></div>
      ${ent.Foto_URL ? `<div style="margin-bottom:12px"><a href="${ent.Foto_URL}" target="_blank" class="btn btn-primary" style="width:100%;justify-content:center">🖼️ Abrir fotografía en Google Drive ↗</a></div>` : `<p style="color:var(--muted)">El alumno no adjuntó fotografía.</p>`}
      <label style="font-size:12px;font-weight:700">Puntaje asignado (0 a ${tar.Total_Puntos} pts):</label>
      <input type="number" id="revPuntajeManual" class="input" min="0" max="${tar.Total_Puntos}" step="0.5" value="${ent.Puntaje_Obtenido || 0}" style="margin:6px 0 14px">
      <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-ghost" onclick="closeModal()">Cerrar</button><button class="btn btn-success" onclick="docGuardarRevisionCuaderno('${idTar}', '${ciAl}')">💾 Guardar calificación</button></div>
    `);
    return;
  }
  const pregs = cfg.preguntas || [];
  const manualPrev = respObj.__manual || {};
  window.DOC_REV_ACTUAL = { idTar, ciAl, tar, ent, respObj, manual: { ...manualPrev } };
  const itemsHTML = pregs.map((p, idx) => {
    const tipo = String(p.tipo || "unica").toLowerCase();
    const pts = Number(p.puntos || p.pts || 1);
    const resp = respObj[p.id];
    const ptsGuardados = manualPrev[p.id] !== undefined ? Number(manualPrev[p.id]) : 0;
    return `
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px;margin-bottom:8px">
        <div style="font-size:13px;font-weight:700"><b>${idx + 1}.</b> ${docEsc_(p.q || "")} <span class="pill pill-blue">${pts} pts</span></div>
        <div style="font-size:12px;margin-top:4px">Respuesta: <b>${docEsc_(typeof resp === "object" ? JSON.stringify(resp) : (resp ?? "(En blanco)"))}</b></div>
        ${tipo === "breve" ? `<div style="margin-top:6px;display:flex;gap:6px;align-items:center"><input type="number" id="inpBreve_${p.id}" class="input" min="0" max="${pts}" step="0.5" value="${ptsGuardados}" onchange="docSetPuntajeBreve(${p.id}, Number(this.value)||0, ${pts})" style="width:80px;padding:4px 6px;font-size:12px"></div>` : ""}
      </div>
    `;
  }).join("");
  openModal(`
    <h3 style="color:var(--navy);margin:0 0 2px">👁️ Examen entregado — ${docEsc_(al?.Apellidos_Nombres || ciAl)}</h3>
    <div style="font-size:12px;color:var(--muted);margin-bottom:10px">${docEsc_(tar.Titulo)} · Puntaje total actual: <b id="lblTotalRevision">${ent.Puntaje_Obtenido}</b> / <b>${tar.Total_Puntos} pts</b></div>
    <div style="max-height:380px;overflow:auto">${itemsHTML}</div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn btn-ghost" onclick="closeModal()">Cerrar</button><button class="btn btn-success" onclick="docGuardarRevisionInteractiva()">💾 Guardar calificación final</button></div>
  `);
}

function docSetPuntajeBreve(pid, val, maxPts) {
  const limpio = Math.max(0, Math.min(maxPts, Number(val) || 0));
  window.DOC_REV_ACTUAL.manual[pid] = limpio;
  const lbl = document.getElementById("lblTotalRevision");
  if (lbl) lbl.textContent = Object.values(window.DOC_REV_ACTUAL.manual).reduce((a, b) => a + Number(b || 0), 0);
}

async function docGuardarRevisionInteractiva() {
  const ctx = window.DOC_REV_ACTUAL;
  if (!ctx) return;
  const nuevoTotal = Number(document.getElementById("lblTotalRevision")?.textContent || ctx.ent.Puntaje_Obtenido || 0);
  closeModal();
  toast("⏳ Guardando calificación en Drive...");
  await apiPostEscuela({ action: "entregarTarea", id_tarea: ctx.idTar, ci_alumno: ctx.ciAl, respuestas: { ...ctx.respObj, __manual: ctx.manual }, foto_url: ctx.ent.Foto_URL || "", puntaje_obtenido: nuevoTotal, estado_revision: "CALIFICADO" });
  window.DOC_TODAS_TAREAS_CACHE = null;
  toast(`✅ Calificación actualizada: ${nuevoTotal} / ${ctx.tar.Total_Puntos} pts`);
  await docRefrescarEntregas();
}

async function docGuardarRevisionCuaderno(idTar, ciAl) {
  const pts = Number(document.getElementById("revPuntajeManual").value) || 0;
  const ent = (DOC_CTX.curso.entregas || []).find(e => String(e.ID_Tarea).trim() === String(idTar).trim() && String(e.CI_Alumno).replace(/\D/g, "") === String(ciAl).replace(/\D/g, ""));
  closeModal();
  toast("⏳ Guardando calificación en Drive...");
  await apiPostEscuela({ action: "entregarTarea", id_tarea: idTar, ci_alumno: ciAl, respuestas: {}, foto_url: ent?.Foto_URL || "", puntaje_obtenido: pts, estado_revision: "CALIFICADO" });
  window.DOC_TODAS_TAREAS_CACHE = null;
  toast(`✅ Calificación guardada: ${pts} pts`);
  await docRefrescarEntregas();
}

/* ============================================================================
 * CONSTRUCTOR INTERACTIVO COMPLETO (6 TIPOS DE ÍTEMS)
 * ========================================================================== */
function docAbrirBuilderInteractiva() {
  const hoy = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
  DOC_CTX.builder = {
    id_tarea_edit: "",
    titulo: "",
    turno: DOC_CTX.asig.Turno || "Mañana",
    vence: hoy,
    maxIntentos: 1,
    materialTexto: "",
    materialEnlace: "",
    items: [docNuevoItemBuilder("unica")]
  };
  docRenderBuilderModal();
}

function docNuevoItemBuilder(tipo) {
  const id = Date.now() + Math.floor(Math.random() * 9999);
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

function docAddParBuilder(i) {
  const it = DOC_CTX.builder.items[i];
  it.pares = it.pares || [];
  it.pares.push({ izq: "", der: "" });
  docRenderBuilderModal();
}

function docAddOrdenBuilder(i) {
  const it = DOC_CTX.builder.items[i];
  it.items = it.items || [];
  it.items.push("");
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
        <div class="grid2" style="margin-bottom:6px">
          <input class="input" value="${docEsc_(par.izq)}" oninput="DOC_CTX.builder.items[${i}].pares[${pi}].izq=this.value" placeholder="Concepto ${pi + 1}" style="padding:7px 9px;font-size:12.5px">
          <input class="input" value="${docEsc_(par.der)}" oninput="DOC_CTX.builder.items[${i}].pares[${pi}].der=this.value" placeholder="Pareja ${pi + 1}" style="padding:7px 9px;font-size:12.5px">
        </div>
      `).join("")}
      <button type="button" class="btn btn-ghost" style="padding:4px 9px;font-size:11px" onclick="docAddParBuilder(${i})">+ Agregar par</button>
    `;
  } else if (tipo === "ordenamiento") {
    const itemsOrd = it.items || [];
    editorCuerpo = `
      ${itemsOrd.map((txt, oi) => `
        <input class="input" value="${docEsc_(txt)}" oninput="DOC_CTX.builder.items[${i}].items[${oi}]=this.value" placeholder="Paso en orden ${oi + 1}" style="margin-bottom:6px;padding:7px 9px;font-size:12.5px">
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
          <input type="number" min="0.5" step="0.5" class="input" value="${Number(it.puntos || 1)}" oninput="DOC_CTX.builder.items[${i}].puntos=Number(this.value)||1" style="width:72px;padding:4px 6px;font-size:12px;text-align:center" title="Puntos">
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

function docRenderBuilderModal() {
  const b = DOC_CTX.builder;
  const totalPts = b.items.reduce((s, it) => s + (Number(it.puntos) || 1), 0);
  openModal(`
    <h3 style="color:var(--navy);margin:0 0 8px">${b.id_tarea_edit ? "✏️ Editar Evaluación Interactiva" : "✨ Crear Evaluación Interactiva"}</h3>
    <input class="input" value="${docEsc_(b.titulo)}" oninput="DOC_CTX.builder.titulo=this.value" placeholder="Título de la evaluación (se usa al volcar a MEC)" style="margin-bottom:8px">
    <div class="grid2" style="margin-bottom:8px">
      <div>
        <label style="font-size:11px;font-weight:700;color:var(--muted)">Turno destino</label>
        <select class="select" onchange="DOC_CTX.builder.turno=this.value">
          <option value="Mañana" ${b.turno === "Mañana" ? "selected" : ""}>Mañana</option>
          <option value="Tarde" ${b.turno === "Tarde" ? "selected" : ""}>Tarde</option>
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
      <button type="button" class="btn btn-primary" style="flex:1;justify-content:center" onclick="docPublicarBuilderInteractiva()">📤 Publicar (${totalPts} pts)</button>
      <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
    </div>
  `);
}

async function docPublicarBuilderInteractiva() {
  const b = DOC_CTX.builder;
  if (!b.titulo.trim() || !b.items.length) return toast("⚠️ Complete título y al menos un ítem.");
  const totalPts = b.items.reduce((s, p) => s + (Number(p.puntos) || 1), 0);
  const asig = DOC_CTX.asig;
  closeModal();
  toast("⏳ Guardando evaluación interactiva...");
  await apiPostEscuela({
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
  window.DOC_TODAS_TAREAS_CACHE = null;
  await cargarCursoDocente(document.getElementById("selCursoDocActivo")?.value || 0);
  renderVistaDocente("tareas");
  toast("✅ Evaluación publicada");
}

function docAbrirModalCuaderno() {
  const hoy = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
  openModal(`
    <h3 style="color:var(--navy)">📸 Nueva Tarea de Cuaderno</h3>
    <input id="cuadTit" class="input" placeholder="Título" style="margin:8px 0">
    <textarea id="cuadDesc" class="textarea" rows="3" placeholder="Consigna para el cuaderno..." style="margin-bottom:8px"></textarea>
    <div class="grid2" style="margin-bottom:10px">
      <input id="cuadPts" type="number" class="input" value="5">
      <input id="cuadVenc" type="date" class="input" value="${hoy}">
    </div>
    <button class="btn btn-primary" onclick="docPublicarCuaderno()">📤 Publicar</button>
  `);
}

async function docPublicarCuaderno() {
  const asig = DOC_CTX.asig;
  closeModal();
  await apiPostEscuela({
    action: "crearTarea",
    fecha_vencimiento: document.getElementById("cuadVenc").value,
    grado: asig.Grado_Curso,
    seccion: asig.Seccion,
    turno_destino: asig.Turno,
    materia: asig.Materia,
    titulo: document.getElementById("cuadTit").value.trim(),
    tipo_tarea: "CUADERNO",
    consigna_preguntas: { consigna: document.getElementById("cuadDesc").value.trim() },
    total_puntos: Number(document.getElementById("cuadPts").value) || 5,
    ci_docente: APP.sesion.usuario.ci
  });
  window.DOC_TODAS_TAREAS_CACHE = null;
  recargarDatosApp();
}

function docAbrirEditarTarea(idTar) {
  const tar = (DOC_CTX.curso.tareas || []).find(t => String(t.ID_Tarea).trim() === String(idTar).trim());
  if (!tar) return;
  let cfg = {};
  try { cfg = JSON.parse(tar.Consigna_Preguntas_JSON || "{}"); } catch (e) {}
  DOC_CTX.builder = {
    id_tarea_edit: String(tar.ID_Tarea).trim(),
    titulo: tar.Titulo || "",
    turno: tar.Turno_Destino || DOC_CTX.asig.Turno,
    vence: String(tar.Fecha_Vencimiento || "").slice(0, 10),
    maxIntentos: cfg.maxIntentos || 1,
    materialTexto: cfg.materialTexto || "",
    materialEnlace: cfg.materialEnlace || "",
    items: cfg.preguntas || []
  };
  docRenderBuilderModal();
}

async function docEliminarTarea(idTar) {
  if (!confirm("¿Eliminar esta tarea?")) return;
  await apiPostEscuela({ action: "eliminarTarea", id_tarea: idTar, ci_docente: APP.sesion.usuario.ci });
  DOC_CTX.curso.tareas = (DOC_CTX.curso.tareas || []).filter(t => String(t.ID_Tarea).trim() !== String(idTar).trim());
  window.DOC_TODAS_TAREAS_CACHE = null;
  renderVistaDocente("tareas");
}

function docImprimirTareaPDF(idTar) {
  const tar = (DOC_CTX.curso.tareas || []).find(t => String(t.ID_Tarea).trim() === String(idTar).trim());
  if (!tar) return;
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(`<html><body><h2>${docEsc_(tar.Titulo)}</h2><p>Puntaje: ${tar.Total_Puntos} pts</p><script>window.print()<\/script></body></html>`);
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
    const tar = (DOC_CTX.curso.tareas || []).find(t => String(t.ID_Tarea).trim() === idTar);
    tituloBuscar = String(tar?.Titulo || "").trim();
  } else if (origen === "COTEJO") {
    const idEv = String(document.getElementById("selCotejoActivo")?.value || "").trim();
    const ev = (DOC_CTX.curso.evaluaciones || []).find(x => String(x.ID_Eval).trim() === idEv);
    tituloBuscar = String(ev?.Titulo_Actividad || "").trim();
  } else {
    const idEv = String(document.getElementById("selEval")?.value || "").trim();
    const ev = (DOC_CTX.curso.evaluaciones || []).find(x => String(x.ID_Eval).trim() === idEv);
    tituloBuscar = String(ev?.Titulo_Actividad || "").trim();
  }

  toast("⏳ Leyendo columnas de la planilla oficial del MEC...");
  const q = `action=getSlotsOficial&grado=${encodeURIComponent(asig.Grado_Curso)}&seccion=${encodeURIComponent(asig.Seccion)}&turno=${encodeURIComponent(asig.Turno)}&materia=${encodeURIComponent(asig.Materia)}&etapa=${encodeURIComponent(etapa)}&token=${encodeURIComponent(APP.escuela.token || "")}`;
  const res = await fetch(`${APP.escuela.urlScript}?${q}`);
  const data = await res.json();
  if (data.status !== "ok") return toast("⚠️ " + (data.mensaje || "Planilla oficial no vinculada."));

  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  const claveBuscada = norm(tituloBuscar);
  const slots = data.slots || [];
  const slotMismoExamen = claveBuscada
    ? slots.find(s => {
        const textoCol = norm([s.label, s.titulo, s.instrumento, s.subtitulo].filter(Boolean).join(" "));
        return textoCol && textoCol.includes(claveBuscada);
      })
    : null;

  const esBloqueado = s => {
    if (slotMismoExamen && String(s.col) === String(slotMismoExamen.col)) return false;
    return Boolean(s.bloqueada || Number(s.cargados || 0) > 0);
  };

  const libres = slots.filter(s => !esBloqueado(s));
  const colDef = DOC_CTX.colActualRapida ? String(DOC_CTX.colActualRapida.col) : "";
  const preseleccion = slotMismoExamen || libres.find(s => String(s.col) === colDef) || libres[0] || null;

  openModal(`
    <h3 style="color:var(--navy);margin-bottom:6px">📤 Guardar directamente en Planilla Oficial MEC</h3>
    <p style="font-size:12.5px;color:var(--muted);margin-bottom:10px">
      Hoja detectada: <b>${data.hoja}</b> · Etapa: <b>${etapa}</b> · Las demás columnas que ya tienen puntajes aparecen <b>🔒 deshabilitadas</b>.
    </p>
    ${slotMismoExamen ? `
      <div style="background:#EFF6FF;border:1px solid #93C5FD;color:#1E3A8A;border-radius:8px;padding:8px 10px;font-size:12px;margin-bottom:10px">
        🔄 <b>Mismo examen detectado:</b> ya estaba guardado en <b>${docEsc_(slotMismoExamen.label)}</b>. Se preseleccionó esa misma columna para actualizarla sin duplicar.
      </div>
    ` : ""}
    <select id="selSlotOficial" class="select" style="margin-bottom:10px" ${!preseleccion ? "disabled" : ""}>
      ${slots.map(s => {
        const bloq = esBloqueado(s);
        const esEsta = slotMismoExamen && String(s.col) === String(slotMismoExamen.col);
        const selAttr = preseleccion && String(s.col) === String(preseleccion.col) ? "selected" : "";
        return `<option value="${s.col}" data-label="${docEsc_(s.label)}" data-mismo="${esEsta ? "1" : "0"}" ${bloq ? "disabled" : ""} ${selAttr}>${esEsta ? "🔄 " : ""}${s.label} — Máx actual: ${s.maxPt} pts (${s.cargados} notas)${esEsta ? " [Misma tarea]" : ""}</option>`;
      }).join("")}
    </select>
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="docConfirmarVolcarOficial('${origen}')" ${!preseleccion ? "disabled" : ""}>💾 Escribir puntajes ahora</button>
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
      notas_por_ci[ci] = nuevo;
      cambiosAudit.push({ ci_alumno: ci, nombre_alumno: tr.dataset.nombre || ci, puntaje_anterior: "—", puntaje_nuevo: nuevo });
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
  const hojaDetectada = (DOC_CTX.colActualRapida && DOC_CTX.colActualRapida.hoja) || "";
  const res = await apiPostEscuela({
    action: "volcarNotasAOficial",
    grado: asig.Grado_Curso, seccion: asig.Seccion, turno: asig.Turno,
    materia: asig.Materia, hoja: hojaDetectada, etapa, col_destino, max_pt, notas_por_ci,
    instrumento: instrumentoFila3, motivo,
    es_mismo_examen: esMismoExamenModal,
    permitir_sobrescribir: esMismoExamenModal
  });

  if (res.status === "ok") {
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
    toast(`✅ ${res.escritos} puntajes guardados en ${res.hoja} (${col_label})`);
  } else {
    toast("❌ " + (res.mensaje || "No se pudo escribir en la planilla."));
  }
}

async function docGuardarAsistencia() {
  const asig = DOC_CTX.asig;
  const fecha = document.getElementById("docAsisFecha").value;
  const modo = document.getElementById("docAsisModo").value;
  const hora = new Date().toTimeString().slice(0, 5);
  const registros = Array.from(document.querySelectorAll(".doc-asist-sel")).map(s => ({ fecha, hora, grado: asig.Grado_Curso, seccion: asig.Seccion, turno: asig.Turno, materia: asig.Materia, ci_alumno: s.dataset.ci, estado: s.value, registrado_por: APP.sesion.usuario.ci }));
  await apiPostEscuela({ action: "guardarAsistencia", modo, registros });
  toast("✅ Asistencia guardada en Drive");
}
async function docTrasladarAPlanilla() {
  const idTar = String(document.getElementById("selTarSeg")?.value || "").trim();
  const tarea = DOC_CTX.curso.tareas.find(t => String(t.ID_Tarea).trim() === idTar);
  const ents = DOC_CTX.curso.entregas.filter(e => String(e.ID_Tarea).trim() === idTar);
  if (!tarea || !ents.length) return toast("No hay entregas para trasladar.");
  await apiPostEscuela({ action: "trasladarTareaAPlanilla", id_tarea: idTar, titulo: tarea.Titulo, total_puntos: tarea.Total_Puntos, grado: DOC_CTX.asig.Grado_Curso, seccion: DOC_CTX.asig.Seccion, turno: DOC_CTX.asig.Turno, materia: DOC_CTX.asig.Materia, entregas: ents });
  toast("📊 Puntajes guardados en Calificaciones App");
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
  const indicadores = textos.map((txt, idx) => ({ id: idx + 1, txt, pts: 1 }));
  await apiPostEscuela({ action: "crearEvaluacion", fecha: document.getElementById("cotFecha").value, etapa: document.getElementById("cotEtapa").value, grado: DOC_CTX.asig.Grado_Curso, seccion: DOC_CTX.asig.Seccion, turno: DOC_CTX.asig.Turno, materia: DOC_CTX.asig.Materia, titulo, tipo: "LISTA_COTEJO_10", indicadores, total_puntos: indicadores.length });
  await cargarCursoDocente(document.getElementById("selCursoDocActivo")?.value || 0);
  renderVistaDocente("cotejo");
}
function docRenderGrillaCotejo() {
  const box = document.getElementById("boxGrillaCotejo");
  const idEv = String(document.getElementById("selCotejoActivo")?.value || "").trim();
  if (!box || !idEv) return;
  const ev = (DOC_CTX.curso.evaluaciones || []).find(x => String(x.ID_Eval).trim() === idEv);
  if (!ev) return;
  const totalPts = Number(ev.Total_Puntos || 10);
  box.innerHTML = `<div class="table-wrap"><table><tr><th>Estudiante</th>${Array.from({ length: totalPts }, (_, i) => `<th>I${i + 1}</th>`).join("")}<th>Total</th></tr>${(DOC_CTX.curso.alumnos || []).map(al => `<tr data-ci="${al.CI_Alumno}"><td><b>${docEsc_(al.Apellidos_Nombres)}</b></td>${Array.from({ length: totalPts }, () => `<td><input type="checkbox" class="cot-chk" data-ci="${al.CI_Alumno}" onchange="docRecalcularFilaCotejo('${al.CI_Alumno}')"></td>`).join("")}<td><b id="cotTot_${al.CI_Alumno}">0</b></td></tr>`).join("")}</table></div><div style="display:flex;gap:8px;margin-top:10px"><button class="btn btn-primary" onclick="docGuardarPuntajesCotejo()">💾 Guardar</button><button class="btn btn-success" onclick="docAbrirModalVolcarOficial('COTEJO')">📤 Guardar en Planilla Oficial MEC</button></div>`;
}
function docRecalcularFilaCotejo(ci) {
  const lbl = document.getElementById(`cotTot_${ci}`);
  if (lbl) lbl.textContent = document.querySelectorAll(`.cot-chk[data-ci="${ci}"]:checked`).length;
}
async function docGuardarPuntajesCotejo() {
  const idEv = String(document.getElementById("selCotejoActivo")?.value || "").trim();
  const notas = Array.from(document.querySelectorAll("#boxGrillaCotejo tr[data-ci]")).map(tr => ({ id_eval: idEv, ci_alumno: tr.dataset.ci, puntos_logrados: document.querySelectorAll(`.cot-chk[data-ci="${tr.dataset.ci}"]:checked`).length }));
  await apiPostEscuela({ action: "guardarCalificaciones", notas });
  toast("✅ Cotejo guardado");
}
function docRenderNotas() {
  const idEv = String(document.getElementById("selEval")?.value || "").trim();
  const ev = DOC_CTX.curso.evaluaciones.find(x => String(x.ID_Eval).trim() === idEv);
  const box = document.getElementById("boxGrillaNotas");
  if (!box || !ev) return;
  box.innerHTML = DOC_CTX.curso.alumnos.map(al => `<div class="list-item"><div style="flex:1"><b>${docEsc_(al.Apellidos_Nombres)}</b></div><input type="number" class="input nota-inp" data-ci="${al.CI_Alumno}" max="${ev.Total_Puntos}" style="width:90px"></div>`).join("");
}
async function docGuardarNotas() {
  const idEv = document.getElementById("selEval")?.value;
  const notas = Array.from(document.querySelectorAll(".nota-inp")).filter(i => i.value !== "").map(i => ({ id_eval: idEv, ci_alumno: i.dataset.ci, puntos_logrados: Number(i.value) }));
  await apiPostEscuela({ action: "guardarCalificaciones", notas });
  toast("💾 Calificaciones guardadas");
}
async function docGuardarInforme() {
  await apiPostEscuela({ action: "guardarInforme", trimestre: document.getElementById("infTrim").value, grado: DOC_CTX.asig.Grado_Curso, seccion: DOC_CTX.asig.Seccion, ci_alumno: document.getElementById("infAl").value, materia: DOC_CTX.asig.Materia, texto: document.getElementById("infTxt").value.trim(), ci_docente: APP.sesion.usuario.ci });
  toast("💾 Informe guardado");
}
function docMarcarTodosUniforme(estado) { document.querySelectorAll(".uni-sel").forEach(sel => { sel.value = estado; }); }
async function docGuardarUniforme() {
  const fecha = document.getElementById("uniFecha").value;
  const registros = Array.from(document.querySelectorAll(".uni-sel")).map(s => ({ fecha, grado: DOC_CTX.asig.Grado_Curso, seccion: DOC_CTX.asig.Seccion, turno: DOC_CTX.asig.Turno, ci_alumno: s.dataset.ci, estado: s.value, observacion: (document.getElementById(`uniObs_${s.dataset.ci}`)?.value || "").trim(), registrado_por: "Docente — " + (APP.sesion.usuario.nombre || APP.sesion.usuario.ci) }));
  await apiPostEscuela({ action: "guardarUniforme", registros });
  toast("✅ Uniforme guardado");
}
async function docGuardarAporte() {
  const etapa = (document.getElementById("apoEtapa")?.value || "").trim() || ("ACE_" + new Date().getFullYear());
  const fecha = document.getElementById("apoFecha")?.value || new Date().toISOString().split("T")[0];
  const registros = [];
  document.querySelectorAll(".apo-sel").forEach(s => {
    if (!s.value) return;
    const ci = s.dataset.ci;
    registros.push({ fecha, etapa, grado: DOC_CTX.asig.Grado_Curso, seccion: DOC_CTX.asig.Seccion, turno: DOC_CTX.asig.Turno, ci_alumno: ci, estado: s.value, monto: Number(document.getElementById(`apoMonto_${ci}`)?.value || 0), observacion: (document.getElementById(`apoObs_${ci}`)?.value || "").trim() });
  });
  if (!registros.length) return toast("⚠️ Seleccione al menos un estado.");
  await apiPostEscuela({ action: "guardarAporte", registros });
  toast("✅ Aporte ACE guardado");
}
function docAbrirWsp(tel, nombre) {
  if (!tel) return toast("Sin número de WhatsApp.");
  window.open(`https://wa.me/${String(tel).replace(/\D/g, "")}?text=${encodeURIComponent(`Hola, le saludamos de ${APP.escuela.nombre} por ${nombre}.`)}`, "_blank");
}
async function docEnviarMsg() {
  const ciAl = document.getElementById("msgAl").value;
  const texto = document.getElementById("msgTxt").value.trim();
  if (!texto) return;
  await apiPostEscuela({ action: "enviarMensaje", ci_alumno: ciAl, destinatario_ci: "", remitente_rol: "DOCENTE", remitente_nombre: APP.sesion.usuario.nombre, texto });
  document.getElementById("msgTxt").value = "";
  recargarDatosApp();
}
async function docConfirmarAviso(idAviso, btn) {
  await apiPostEscuela({ action: "confirmarLecturaAviso", id_aviso: idAviso, ci: APP.sesion.usuario.ci, nombre: APP.sesion.usuario.nombre });
  btn.outerHTML = `<span class="pill pill-green">✓ Leído</span>`;
}