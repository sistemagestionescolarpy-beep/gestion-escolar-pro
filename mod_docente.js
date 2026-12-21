/**
 * PORTAL DOCENTES (mod_docente.js) - ARCHIVO COMPLETO (CON 2 ETAPAS E1/E2)
 * Incluye:
 * - Selector de etapa del año lectivo (1.ª Etapa E1 / 2.ª Etapa E2)
 * - Panel principal con TODAS las tareas y exámenes del docente (carga en paralelo, deduplicada)
 * - Detección automática del mismo examen/tarea al guardar en Planilla Oficial MEC
 *   (evita guardar el mismo examen en una columna distinta si se guarda por separado)
 * - Bloqueo automático (disabled) de las demás columnas que ya tienen puntajes guardados
 * - Lista de cotejo (10 indicadores):
 *   - Pegar indicadores en bloque desde Excel / Google Sheets (uno por línea)
 *   - Creación + recarga automática + respaldo en memoria + grilla I1..I10
 *   - Guardado en la App, envío directo a Planilla Oficial MEC e Impresión / PDF
 * - Carga rápida de notas en la app (Enter / Flechas) con:
 *   - Botón "Cargar notas actuales" de cualquier columna ACT/PROY
 *   - Envío directo a la Planilla Oficial MEC (ACT/PROY)
 *   - Transcripción automática del instrumento en la FILA 3 de cada ACT/PROY
 *   - Auditoría automática de cambios (anterior -> nuevo) en LOG_CAMBIOS_NOTAS
 * - Constructor visual de exámenes/tareas (6 tipos de ítems, sin opción A premarcada)
 *   + Material de lectura, Enlace de apoyo (YouTube / Drive / web) e Intentos permitidos
 * - Editar, eliminar e imprimir en PDF tareas (cuaderno e interactivas)
 * - Seguimiento detallado por alumno (ver examen resuelto ítem por ítem)
 * - Revisión y ajuste manual de puntaje en Respuestas Breves, Cuaderno y Selección Única
 * - Control diario de Uniforme compartido con Dirección (sin duplicar por día)
 * - Registro de Aporte Voluntario ACE (Pago Total / Pago Parcial / Pendiente)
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
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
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

  const { alumnos, evaluaciones, calificaciones, tareas, entregas, informes, mensajes } = DOC_CTX.curso;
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
        <div class="card-sub">Escriba el puntaje y presione <b>Enter</b> o <b>↓</b> para bajar al siguiente alumno. El nombre del instrumento se transcribirá en la <b>fila 3</b> de la columna seleccionada. Cada cambio queda registrado para Dirección.</div>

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
            <div style="flex:1"><b>${al.Apellidos_Nombres}</b><br><small style="color:var(--muted)">CI: ${al.CI_Alumno}</small></div>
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
        <div class="card-sub">Complete la capacidad y los indicadores, o <b>péguelos directamente desde Excel</b>. Al crear, se abrirá abajo la lista de alumnos para calificar.</div>
        <div class="grid2" style="margin-bottom:8px">
          <select id="cotEtapa" class="select"><option value="1">1.ª Etapa</option><option value="2">2.ª Etapa</option></select>
          <input id="cotFecha" type="date" class="input" value="${hoy}">
        </div>
        <input id="cotTitulo" class="input" placeholder="Título de la capacidad / actividad" style="margin-bottom:10px">

        <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:10px;margin-bottom:12px">
          <label style="font-size:12px;font-weight:700;color:var(--navy);display:block;margin-bottom:4px">📋 Pegar indicadores desde Excel / Google Sheets (uno por línea)</label>
          <textarea id="cotPegarExcel" class="textarea" rows="3" placeholder="Copie la columna de indicadores en Excel y péguela aquí (hasta 10 líneas)..." style="min-height:70px;margin-bottom:8px;background:#fff"></textarea>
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
        <div class="card-sub">Seleccione una lista de cotejo creada y marque los indicadores logrados por cada estudiante.</div>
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
        <div class="card-sub">Registro compartido con <b>Dirección</b>. Si vuelve a guardar al mismo estudiante en la misma fecha, el sistema <b>actualiza la misma fila</b> en Google Sheets (no duplica).</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
          <input id="uniFecha" type="date" class="input" value="${hoy}" style="width:180px">
          <button class="btn btn-primary" onclick="docMarcarTodosUniforme('Completo')">✅ Marcar todos Completo</button>
          <button class="btn btn-success" onclick="docGuardarUniforme()">💾 Guardar en REGISTRO_UNIFORME</button>
        </div>
        <div class="table-wrap">
          <table>
            <tr>
              <th>Estudiante (C.I.)</th>
              <th style="width:170px">Estado del Uniforme</th>
              <th>Observación</th>
            </tr>
            ${alumnos.map(al => `
              <tr>
                <td><b>${docEsc_(al.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">CI: ${al.CI_Alumno}</small></td>
                <td>
                  <select class="select uni-sel" data-ci="${al.CI_Alumno}" style="padding:7px 8px;font-size:12.5px">
                    <option value="Completo">Completo</option>
                    <option value="Incompleto">Incompleto</option>
                    <option value="Sin uniforme">Sin uniforme</option>
                  </select>
                </td>
                <td>
                  <input id="uniObs_${al.CI_Alumno}" class="input" placeholder="Ej: Falta corbata / calzado" style="padding:7px 8px;font-size:12.5px">
                </td>
              </tr>
            `).join("")}
          </table>
        </div>
        <button class="btn btn-success" style="width:100%;justify-content:center;margin-top:12px" onclick="docGuardarUniforme()">💾 Guardar control de uniforme en Google Sheets</button>
      </div>
    `;
  }

  if (sec === "aporte") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card" style="border-top:4px solid var(--green)">
        <div class="card-title">🤝 Registro de Aporte Voluntario (ACE / Cooperadora)</div>
        <div class="card-sub">Las familias ven su estado en modo <b>solo lectura</b> con mensajes motivadores.</div>
        <div class="grid2" style="margin-bottom:10px">
          <input id="apoEtapa" class="input" value="Cuota Anual ACE ${new Date().getFullYear()}" placeholder="Concepto / Etapa">
          <input id="apoFecha" type="date" class="input" value="${hoy}">
        </div>
        <div class="table-wrap">
          <table>
            <tr>
              <th>Estudiante</th>
              <th style="width:155px">Estado ACE</th>
              <th style="width:130px">Monto (Gs.)</th>
              <th>Observación / Recibo</th>
            </tr>
            ${alumnos.map(al => `
              <tr>
                <td><b>${docEsc_(al.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">CI: ${al.CI_Alumno}</small></td>
                <td>
                  <select class="select apo-sel" data-ci="${al.CI_Alumno}" style="padding:7px 8px;font-size:12.5px">
                    <option value="">-- Sin cambio --</option>
                    <option value="Pago Total">Pago Total</option>
                    <option value="Pago Parcial">Pago Parcial</option>
                    <option value="Pendiente">Pendiente</option>
                  </select>
                </td>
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
        ${alumnos.map(al => `
          <div class="list-item">
            <div style="flex:1"><b>${docEsc_(al.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">Enc: ${docEsc_(al.Nombre_Encargado || "—")} (${al.WhatsApp_Encargado || "Sin tel."})</small></div>
            <button class="btn btn-whatsapp" onclick="docAbrirWsp('${al.WhatsApp_Encargado}','${docEsc_(al.Apellidos_Nombres)}')">📲 Enviar</button>
          </div>
        `).join("")}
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
        <div style="margin-top:14px">
          ${mensajes.slice().reverse().map(m => `<div class="list-item"><div><b>${docEsc_(m.Remitente_Nombre)}</b> <small>(${m.Fecha_Hora})</small><br>${docEsc_(m.Texto)}</div></div>`).join("") || "<small>Sin mensajes aún.</small>"}
        </div>
      </div>
    `;
  }

  if (sec === "avisos") {
    const ci = String(APP.sesion.usuario.ci);
    c.innerHTML = `
      <div class="card">
        <div class="card-title">📢 Avisos de Dirección (con acuse de lectura)</div>
        ${(APP.sesion.comunicados || []).map(av => {
          let leidos = [];
          try { leidos = JSON.parse(av.Leido_Por_JSON || "[]"); } catch (e) {}
          const ok = leidos.some(l => String(l.ci) === ci);
          return `<div class="list-item"><div style="flex:1"><b>${docEsc_(av.Titulo)}</b> <small>(${av.Fecha})</small><p style="margin-top:4px;font-size:13px">${docEsc_(av.Mensaje)}</p></div>${ok ? `<span class="pill pill-green">✓ Leído</span>` : `<button class="btn btn-primary" onclick="docConfirmarAviso('${av.ID_Aviso}',this)">Confirmar lectura</button>`}</div>`;
        }).join("") || "<small>Sin circulares internas.</small>"}
      </div>
    `;
  }

  if (sec === "recursos") {
    c.innerHTML = `
      <div class="card">
        <div class="card-title">📚 Cuadernillos del MEC, PDFs y Plataformas</div>
        ${(APP.sesion.recursos || []).map(r => `
          <div class="list-item"><div style="flex:1"><b>${docEsc_(r.Titulo)}</b><br><small>${r.Grado_Curso} · ${r.Materia}</small></div><a href="${r.URL_Enlace}" target="_blank" class="btn btn-ghost">Abrir ${r.Tipo_Recurso} ↗</a></div>
        `).join("") || "<small>Aún no hay recursos cargados.</small>"}
      </div>
    `;
  }
}

/* ============================================================================
 * PANEL PRINCIPAL: TODAS LAS TAREAS DEL DOCENTE (CARGA EN PARALELO, DEDUPLICADA)
 * ========================================================================== */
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
      const promesas = asigsUnicas.map(({ idxCurso, asig }) => {
        const q = `action=getDatosCursoDocente&grado=${encodeURIComponent(asig.Grado_Curso)}&seccion=${encodeURIComponent(asig.Seccion)}&turno=${encodeURIComponent(asig.Turno)}&materia=${encodeURIComponent(asig.Materia)}&ci_docente=${encodeURIComponent(APP.sesion.usuario.ci)}&token=${encodeURIComponent(APP.escuela.token || "")}&_t=${Date.now()}`;
        return fetch(`${APP.escuela.urlScript}?${q}`)
          .then(r => r.json())
          .then(d => ({ idxCurso, asig, d }))
          .catch(() => null);
      });

      const resultados = await Promise.all(promesas);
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
          mapaTareas.set(claveTar, {
            idxCurso,
            asig,
            tarea: t,
            cantEntregas: ents.length,
            totalAlumnos: (d.alumnos || []).length,
            porRevisar: pend
          });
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
        <div style="font-size:12px;color:var(--muted);margin-top:2px">
          ${docEsc_(it.asig.Grado_Curso)} "${docEsc_(it.asig.Seccion)}" (${docEsc_(it.asig.Turno)}) — <b>${docEsc_(it.asig.Materia)}</b>
        </div>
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
    if (sel) {
      sel.value = idTarea;
      docRenderEntregas();
    }
    document.getElementById("cardSeguimiento")?.scrollIntoView({ behavior: "smooth" });
  }, 150);
}

/* ============================================================================
 * CARGA RÁPIDA DE NOTAS + CARGAR NOTAS ACTUALES (CON SALTO POR ENTER)
 * ========================================================================== */
function docRenderListaNotasRapida() {
  const wrap = document.getElementById("docTablaNotasWrap");
  if (!wrap) return;

  const alumnos = (DOC_CTX.curso && DOC_CTX.curso.alumnos) ? DOC_CTX.curso.alumnos : [];
  const maxPts = Number(document.getElementById("nrTotalPts")?.value || 20);

  wrap.innerHTML = `
    <table>
      <tr>
        <th style="width:45px">#</th>
        <th>Estudiante</th>
        <th style="width:130px;text-align:center">Puntaje (0–${maxPts})</th>
        <th style="width:95px;text-align:center">Ausente</th>
      </tr>
      ${alumnos.map((a, i) => `
        <tr data-ci="${a.CI_Alumno}" data-nombre="${docEsc_(a.Apellidos_Nombres)}">
          <td style="color:var(--muted);font-weight:700">${i + 1}</td>
          <td><b>${docEsc_(a.Apellidos_Nombres)}</b><br><small style="color:var(--muted)">CI: ${a.CI_Alumno}</small></td>
          <td style="text-align:center">
            <input
              id="nrPts_${a.CI_Alumno}"
              class="input nr-inp-pt"
              type="number"
              min="0"
              max="${maxPts}"
              step="0.5"
              data-idx="${i}"
              placeholder="—"
              style="text-align:center;font-weight:700;padding:7px 6px"
              onkeydown="docNavegarNota(event, ${i})"
              oninput="docValidarTopeNota(this)"
            >
          </td>
          <td style="text-align:center">
            <input
              id="nrAus_${a.CI_Alumno}"
              type="checkbox"
              style="width:18px;height:18px;cursor:pointer"
              onchange="docToggleAusente('${a.CI_Alumno}', this.checked)"
            >
          </td>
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

  if (data.status !== "ok") {
    return toast("⚠️ " + (data.mensaje || "Planilla oficial no vinculada."));
  }

  openModal(`
    <h3 style="color:var(--navy);margin-bottom:6px">👁️ Cargar notas actuales de la planilla</h3>
    <p style="font-size:12.5px;color:var(--muted);margin-bottom:12px">
      Hoja detectada: <b>${data.hoja}</b> · Etapa: <b>${etapa}</b> · Elija la columna para traer los puntajes actuales y corregir solo al estudiante que necesite.
    </p>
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

  closeModal();
  toast("⏳ Cargando puntajes actuales...");
  const q = `action=getNotasColumnaOficial&hoja=${encodeURIComponent(hoja)}&etapa=${encodeURIComponent(etapa)}&col=${encodeURIComponent(col)}&token=${encodeURIComponent(APP.escuela.token || "")}&_t=${Date.now()}`;
  const res = await fetch(`${APP.escuela.urlScript}?${q}`);
  const data = await res.json();

  if (data.status !== "ok") {
    return toast("❌ " + (data.mensaje || "No se pudieron leer las notas actuales."));
  }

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
    if (data.notas && data.notas[ci] !== undefined) {
      inp.value = data.notas[ci];
      cargados++;
    } else {
      inp.value = "";
    }
  });

  const banner = document.getElementById("nrBannerCol");
  if (banner) {
    banner.style.display = "block";
    banner.innerHTML = `📌 Editando actualmente: <b>${label}</b> (${cargados} nota(s) cargadas de <b>${data.hoja}</b>). Al guardar, solo se registrarán en auditoría los alumnos cuyos puntajes cambien.`;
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
  document.querySelectorAll(".nr-inp-pt").forEach(inp => {
    inp.max = maxPts;
    docValidarTopeNota(inp);
  });
}

function docValidarTopeNota(inp) {
  const maxPts = Number(document.getElementById("nrTotalPts")?.value || 20);
  if (inp.value === "") return;
  const val = Number(inp.value);
  if (val > maxPts) {
    inp.value = maxPts;
    toast(`⚠️ El puntaje máximo es ${maxPts}`);
  } else if (val < 0) {
    inp.value = 0;
  }
}

function docToggleAusente(ci, esAusente) {
  const inp = document.getElementById(`nrPts_${ci}`);
  if (!inp) return;
  inp.disabled = esAusente;
  if (esAusente) inp.value = "";
}

function docCompletarVaciosCero() {
  document.querySelectorAll(".nr-inp-pt").forEach(inp => {
    if (!inp.disabled && inp.value === "") inp.value = "0";
  });
  toast("0️⃣ Casillas vacías completadas con 0");
}

/* ============================================================================
 * SEGUIMIENTO DETALLADO Y CALIFICACIÓN MANUAL DE RESPUESTA BREVE / CUADERNO
 * ========================================================================== */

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
        <div style="flex:1;min-width:180px">
          <b>${docEsc_(al.Apellidos_Nombres)}</b><br>
          <small style="color:var(--muted)">CI: ${ciAl} ${e ? `· Entregado: ${String(e.Fecha_Entrega).slice(0, 10)}` : ""}</small>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          ${e ? `
            <span class="pill ${pendRev ? 'pill-amber' : 'pill-green'}">
              ${pendRev ? '✍️ Por revisar' : '✅'} ${e.Puntaje_Obtenido} / ${tar.Total_Puntos} pts
            </span>
            <button class="btn btn-primary" style="padding:6px 11px;font-size:12px" onclick="docAbrirRevisionAlumno('${idTar}', '${ciAl}')">
              👁️ Revisar / Calificar
            </button>
          ` : `<span class="pill pill-gray">⏳ Pendiente</span>`}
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
      <div style="font-size:12.5px;color:var(--muted);margin-bottom:12px">
        Estudiante: <b>${docEsc_(al?.Apellidos_Nombres || ciAl)}</b> · Máximo: <b>${tar.Total_Puntos} pts</b>
      </div>
      ${ent.Foto_URL
        ? `<div style="margin-bottom:12px"><a href="${ent.Foto_URL}" target="_blank" class="btn btn-primary" style="width:100%;justify-content:center">🖼️ Abrir fotografía en Google Drive ↗</a></div>`
        : `<p style="color:var(--muted)">El alumno no adjuntó fotografía.</p>`}
      <label style="font-size:12px;font-weight:700">Puntaje asignado (0 a ${tar.Total_Puntos} pts):</label>
      <input type="number" id="revPuntajeManual" class="input" min="0" max="${tar.Total_Puntos}" step="0.5" value="${ent.Puntaje_Obtenido || 0}" style="margin:6px 0 14px">
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button class="btn btn-ghost" onclick="closeModal()">Cerrar</button>
        <button class="btn btn-success" onclick="docGuardarRevisionCuaderno('${idTar}', '${ciAl}')">💾 Guardar calificación</button>
      </div>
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
    let detalleHTML = "";
    let autoPts = 0;
    let estadoBadge = "";

    if (tipo === "unica") {
      const ops = p.opciones || [];
      const corr = Array.isArray(p.correctas) ? Number(p.correctas[0]) : -1;
      const ok = Number(resp) === corr;
      const ptsMostrar = manualPrev[p.id] !== undefined ? Number(manualPrev[p.id]) : (ok ? pts : 0);
      autoPts = ok ? pts : 0;
      const okMostrar = ptsMostrar > 0;
      estadoBadge = `<span id="badgeBreve_${p.id}" class="pill ${okMostrar ? 'pill-green' : 'pill-red'}">${okMostrar ? '✅' : '❌'} ${ptsMostrar}/${pts} pts</span>`;
      detalleHTML = `
        <div style="font-size:12.5px;margin-top:4px">
          Marcó: <b>${resp !== undefined && ops[resp] ? docEsc_(ops[resp]) : "(Sin responder)"}</b><br>
          Correcta: <span style="color:var(--green);font-weight:700">${ops[corr] ? docEsc_(ops[corr]) : "—"}</span>
        </div>
        <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn btn-success" style="padding:3px 8px;font-size:11px" onclick="docSetPuntajeBreve(${p.id}, ${pts}, ${pts})">✅ Dar por correcta (${pts} pts)</button>
          <button type="button" class="btn btn-ghost" style="padding:3px 8px;font-size:11px;color:#B91C1C" onclick="docSetPuntajeBreve(${p.id}, 0, ${pts})">❌ 0 pts</button>
        </div>
      `;
    } else if (tipo === "multiple") {
      const ops = p.opciones || [];
      const sel = Array.isArray(resp) ? resp.map(Number) : [];
      const okArr = (p.correctas || []).map(Number);
      const aciertos = okArr.filter(i => sel.includes(i)).length;
      const errores = sel.filter(i => !okArr.includes(i)).length;
      const frac = okArr.length ? Math.max(0, (aciertos - errores) / okArr.length) : 0;
      autoPts = Math.round(pts * frac * 10) / 10;
      const ptsMostrar = manualPrev[p.id] !== undefined ? Number(manualPrev[p.id]) : autoPts;
      estadoBadge = `<span id="badgeBreve_${p.id}" class="pill ${ptsMostrar === pts ? 'pill-green' : 'pill-amber'}">${ptsMostrar === pts ? '✅' : ''}${ptsMostrar}/${pts} pts</span>`;
      detalleHTML = `
        <div style="font-size:12.5px;margin-top:4px">
          Marcó: <b>${sel.length ? sel.map(i => docEsc_(ops[i])).join(", ") : "(Ninguna)"}</b><br>
          Correctas: <span style="color:var(--green);font-weight:700">${okArr.map(i => docEsc_(ops[i])).join(", ")}</span>
        </div>
      `;
    } else if (tipo === "doble" || tipo === "vf") {
      const ops = (Array.isArray(p.opciones) && p.opciones.length === 2) ? p.opciones : ["Verdadero", "Falso"];
      const ok = Number(resp) === Number(p.correcta);
      autoPts = ok ? pts : 0;
      const ptsMostrar = manualPrev[p.id] !== undefined ? Number(manualPrev[p.id]) : autoPts;
      const okMostrar = ptsMostrar > 0;
      estadoBadge = `<span id="badgeBreve_${p.id}" class="pill ${okMostrar ? 'pill-green' : 'pill-red'}">${okMostrar ? '✅' : '❌'} ${ptsMostrar}/${pts} pts</span>`;
      detalleHTML = `
        <div style="font-size:12.5px;margin-top:4px">
          Eligió: <b>${resp !== undefined && ops[resp] ? docEsc_(ops[resp]) : "(Sin responder)"}</b> ·
          Correcta: <span style="color:var(--green);font-weight:700">${ops[p.correcta] ? docEsc_(ops[p.correcta]) : "—"}</span>
        </div>
      `;
    } else if (tipo === "pareamiento" || tipo === "correspondencia") {
      const pares = p.pares || [];
      const dadas = Array.isArray(resp) ? resp : [];
      const bien = pares.filter((par, i) => String(dadas[i] || "").trim().toLowerCase() === String(par.der || "").trim().toLowerCase()).length;
      autoPts = pares.length ? Math.round(pts * (bien / pares.length) * 10) / 10 : 0;
      const ptsMostrar = manualPrev[p.id] !== undefined ? Number(manualPrev[p.id]) : autoPts;
      estadoBadge = `<span id="badgeBreve_${p.id}" class="pill ${ptsMostrar === pts ? 'pill-green' : 'pill-amber'}">${ptsMostrar}/${pts} pts</span>`;
      detalleHTML = pares.map((par, i) => `<div style="font-size:12px">${docEsc_(par.izq)} → <b>${docEsc_(dadas[i] || "—")}</b> ${String(dadas[i] || "").trim().toLowerCase() === String(par.der || "").trim().toLowerCase() ? "✅" : `❌ (era ${docEsc_(par.der)})`}</div>`).join("");
    } else if (tipo === "ordenamiento" || tipo === "jerarquizacion") {
      const items = p.items || [];
      const dados = Array.isArray(resp) ? resp : [];
      const bien = items.filter((_, pos) => Number(dados[pos]) === pos).length;
      autoPts = items.length ? Math.round(pts * (bien / items.length) * 10) / 10 : 0;
      const ptsMostrar = manualPrev[p.id] !== undefined ? Number(manualPrev[p.id]) : autoPts;
      estadoBadge = `<span id="badgeBreve_${p.id}" class="pill ${ptsMostrar === pts ? 'pill-green' : 'pill-amber'}">${ptsMostrar}/${pts} pts</span>`;
      detalleHTML = `<div style="font-size:12px">Orden del alumno: ${dados.map(k => docEsc_(items[k] || "")).join(" → ")}</div>`;
    } else {
      const ptsGuardados = manualPrev[p.id] !== undefined ? Number(manualPrev[p.id]) : 0;
      const yaCalificado = manualPrev[p.id] !== undefined;
      estadoBadge = `<span id="badgeBreve_${p.id}" class="pill ${yaCalificado ? 'pill-green' : 'pill-amber'}">${yaCalificado ? '✅ Calificado' : '✍️ Asignar puntaje'}: ${ptsGuardados}/${pts} pts</span>`;
      detalleHTML = `
        <div style="background:#fff;border:1.5px solid #93C5FD;border-radius:8px;padding:8px 10px;margin-top:6px;font-size:13px">
          <span style="font-size:11px;color:var(--muted);display:block">Respuesta escrita por el estudiante:</span>
          <b>${resp ? docEsc_(resp) : "<i style='color:var(--muted)'>(En blanco)</i>"}</b>
        </div>
        ${(p.aceptadas && p.aceptadas.length) ? `<div style="font-size:11px;color:var(--muted);margin-top:3px">Guía / respuesta esperada: ${docEsc_(p.aceptadas.join(" / "))}</div>` : ""}
        <div style="display:flex;align-items:center;gap:6px;margin-top:8px;flex-wrap:wrap">
          <span style="font-size:11.5px;font-weight:700">Puntaje:</span>
          <button type="button" class="btn btn-success" style="padding:4px 9px;font-size:11.5px" onclick="docSetPuntajeBreve(${p.id}, ${pts}, ${pts})">✅ Correcta (${pts} pts)</button>
          <button type="button" class="btn btn-ghost" style="padding:4px 9px;font-size:11.5px" onclick="docSetPuntajeBreve(${p.id}, ${Math.round(pts * 5) / 10}, ${pts})">🟡 Mitad (${Math.round(pts * 5) / 10})</button>
          <button type="button" class="btn btn-ghost" style="padding:4px 9px;font-size:11.5px;color:#B91C1C" onclick="docSetPuntajeBreve(${p.id}, 0, ${pts})">❌ 0 pts</button>
          <input type="number" id="inpBreve_${p.id}" class="input" min="0" max="${pts}" step="0.5" value="${ptsGuardados}" onchange="docSetPuntajeBreve(${p.id}, Number(this.value)||0, ${pts})" style="width:72px;padding:4px 6px;font-size:12px">
        </div>
      `;
    }

    return `
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px;margin-bottom:8px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
          <div style="font-size:13px;font-weight:700"><b>${idx + 1}.</b> ${docEsc_(p.q || "")}</div>
          ${estadoBadge}
        </div>
        ${detalleHTML}
      </div>
    `;
  }).join("");

  openModal(`
    <h3 style="color:var(--navy);margin:0 0 2px">👁️ Examen entregado — ${docEsc_(al?.Apellidos_Nombres || ciAl)}</h3>
    <div style="font-size:12px;color:var(--muted);margin-bottom:10px">
      ${docEsc_(tar.Titulo)} · Puntaje total actual: <b id="lblTotalRevision">${ent.Puntaje_Obtenido}</b> / <b>${tar.Total_Puntos} pts</b>
    </div>
    <div style="max-height:380px;overflow:auto;padding-right:2px">
      ${itemsHTML}
    </div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;padding-top:10px;border-top:1px solid var(--border)">
      <button class="btn btn-ghost" onclick="closeModal()">Cerrar</button>
      <button class="btn btn-success" onclick="docGuardarRevisionInteractiva()">💾 Guardar calificación final</button>
    </div>
  `);
  docRecalcularTotalRevision();
}

function docSetPuntajeBreve(pid, val, maxPts) {
  const limpio = Math.max(0, Math.min(maxPts, Number(val) || 0));
  window.DOC_REV_ACTUAL.manual[pid] = limpio;
  const inp = document.getElementById(`inpBreve_${pid}`);
  if (inp) inp.value = limpio;
  const badge = document.getElementById(`badgeBreve_${pid}`);
  if (badge) {
    badge.className = limpio > 0 ? "pill pill-green" : "pill pill-red";
    badge.textContent = `${limpio > 0 ? "✅" : "❌"} ${limpio}/${maxPts} pts`;
  }
  docRecalcularTotalRevision();
}

function docRecalcularTotalRevision() {
  const ctx = window.DOC_REV_ACTUAL;
  if (!ctx) return 0;
  let cfg = {};
  try { cfg = JSON.parse(ctx.tar.Consigna_Preguntas_JSON || "{}"); } catch (e) {}
  let total = 0;

  for (const p of (cfg.preguntas || [])) {
    const tipo = String(p.tipo || "unica").toLowerCase();
    const pts = Number(p.puntos || p.pts || 1);
    const resp = ctx.respObj[p.id];

    if (ctx.manual && ctx.manual[p.id] !== undefined) {
      total += Number(ctx.manual[p.id] || 0);
      continue;
    }

    if (tipo === "unica") {
      const corr = Array.isArray(p.correctas) ? Number(p.correctas[0]) : -1;
      if (Number(resp) === corr) total += pts;
    } else if (tipo === "multiple") {
      const sel = Array.isArray(resp) ? resp.map(Number) : [];
      const ok = (p.correctas || []).map(Number);
      if (ok.length) {
        const ac = ok.filter(i => sel.includes(i)).length;
        const err = sel.filter(i => !ok.includes(i)).length;
        total += Math.round(pts * Math.max(0, (ac - err) / ok.length) * 10) / 10;
      }
    } else if (tipo === "doble" || tipo === "vf") {
      if (Number(resp) === Number(p.correcta)) total += pts;
    } else if (tipo === "pareamiento" || tipo === "correspondencia") {
      const pares = p.pares || [];
      const dadas = Array.isArray(resp) ? resp : [];
      if (pares.length) {
        const bien = pares.filter((par, i) => String(dadas[i] || "").trim().toLowerCase() === String(par.der || "").trim().toLowerCase()).length;
        total += Math.round(pts * (bien / pares.length) * 10) / 10;
      }
    } else if (tipo === "ordenamiento" || tipo === "jerarquizacion") {
      const items = p.items || [];
      const dados = Array.isArray(resp) ? resp : [];
      if (items.length) {
        const bien = items.filter((_, pos) => Number(dados[pos]) === pos).length;
        total += Math.round(pts * (bien / items.length) * 10) / 10;
      }
    } else {
      total += Number(ctx.manual[p.id] || 0);
    }
  }

  total = Math.round(total * 10) / 10;
  const lbl = document.getElementById("lblTotalRevision");
  if (lbl) lbl.textContent = total;
  return total;
}

async function docGuardarRevisionInteractiva() {
  const ctx = window.DOC_REV_ACTUAL;
  if (!ctx) return;
  const nuevoTotal = docRecalcularTotalRevision();
  const nuevasResp = { ...ctx.respObj, __manual: ctx.manual };

  closeModal();
  toast("⏳ Guardando calificación en Drive...");
  await apiPostEscuela({
    action: "entregarTarea",
    id_tarea: ctx.idTar,
    ci_alumno: ctx.ciAl,
    respuestas: nuevasResp,
    foto_url: ctx.ent.Foto_URL || "",
    puntaje_obtenido: nuevoTotal,
    estado_revision: "CALIFICADO"
  });
  window.DOC_TODAS_TAREAS_CACHE = null;
  toast(`✅ Calificación actualizada: ${nuevoTotal} / ${ctx.tar.Total_Puntos} pts`);
  await docRefrescarEntregas();
}

async function docGuardarRevisionCuaderno(idTar, ciAl) {
  const pts = Number(document.getElementById("revPuntajeManual").value) || 0;
  const ent = (DOC_CTX.curso.entregas || []).find(e => String(e.ID_Tarea).trim() === String(idTar).trim() && String(e.CI_Alumno).replace(/\D/g, "") === String(ciAl).replace(/\D/g, ""));
  closeModal();
  toast("⏳ Guardando calificación en Drive...");
  await apiPostEscuela({
    action: "entregarTarea",
    id_tarea: idTar,
    ci_alumno: ciAl,
    respuestas: {},
    foto_url: ent?.Foto_URL || "",
    puntaje_obtenido: pts,
    estado_revision: "CALIFICADO"
  });
  window.DOC_TODAS_TAREAS_CACHE = null;
  toast(`✅ Calificación guardada: ${pts} pts`);
  await docRefrescarEntregas();
}

/* ============================================================================
 * CONSTRUCTOR VISUAL DE EXÁMENES Y TAREAS INTERACTIVAS (6 TIPOS DE ÍTEMS)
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
    items: []
  };
  docRenderBuilderModal();
}

function docNuevoItemBuilder(tipo) {
  const id = Date.now() + Math.floor(Math.random() * 999);
  const base = { id, tipo, q: "", puntos: 1, explicacion: "" };
  if (tipo === "unica")        return { ...base, opciones: ["", "", "", ""], correctas: [] };
  if (tipo === "multiple")     return { ...base, opciones: ["", "", "", ""], correctas: [] };
  if (tipo === "doble")        return { ...base, opciones: ["Verdadero", "Falso"], correcta: 0 };
  if (tipo === "pareamiento")  return { ...base, pares: [{ izq: "", der: "" }, { izq: "", der: "" }, { izq: "", der: "" }] };
  if (tipo === "ordenamiento") return { ...base, items: ["", "", ""] };
  if (tipo === "breve")        return { ...base, aceptadas: [""] };
  return base;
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
  const tmp = arr[idx];
  arr[idx] = arr[dest];
  arr[dest] = tmp;
  docRenderBuilderModal();
}

function docRenderBuilderModal() {
  const b = DOC_CTX.builder;
  const totalPts = b.items.reduce((s, it) => s + (Number(it.puntos) || 1), 0);
  const esEdicion = Boolean(b.id_tarea_edit);
  const maxInt = Number(b.maxIntentos || 0);

  openModal(`
    <h3 style="color:var(--navy);margin:0 0 2px">${esEdicion ? "✏️ Editar Evaluación / Tarea Interactiva" : "✨ Crear Evaluación / Tarea Interactiva"}</h3>
    <div style="font-size:12px;color:var(--muted);margin-bottom:10px">
      ${DOC_CTX.asig.Grado_Curso} "${DOC_CTX.asig.Seccion}" — <b>${DOC_CTX.asig.Materia}</b>
    </div>

    <label style="font-size:12px;font-weight:700">Título de la evaluación o tarea</label>
    <input class="input" value="${docEsc_(b.titulo)}" oninput="DOC_CTX.builder.titulo=this.value" placeholder="Ej: Evaluación de Proceso N° 1" style="margin:4px 0 10px">

    <div class="grid2" style="margin-bottom:10px">
      <div>
        <label style="font-size:12px;font-weight:700">Turno destino</label>
        <select class="select" onchange="DOC_CTX.builder.turno=this.value" style="margin-top:4px">
          <option value="Mañana" ${b.turno === "Mañana" ? "selected" : ""}>Solo Mañana</option>
          <option value="Tarde" ${b.turno === "Tarde" ? "selected" : ""}>Solo Tarde</option>
          <option value="Ambos" ${b.turno === "Ambos" ? "selected" : ""}>Ambos Turnos</option>
        </select>
      </div>
      <div>
        <label style="font-size:12px;font-weight:700">Fecha límite</label>
        <input type="date" class="input" value="${b.vence}" onchange="DOC_CTX.builder.vence=this.value" style="margin-top:4px">
      </div>
    </div>

    <div style="margin-bottom:10px">
      <label style="font-size:12px;font-weight:700">Intentos permitidos al estudiante</label>
      <select class="select" onchange="DOC_CTX.builder.maxIntentos=Number(this.value)" style="margin-top:4px">
        <option value="1" ${maxInt === 1 ? "selected" : ""}>1 intento (Evaluación / Examen)</option>
        <option value="2" ${maxInt === 2 ? "selected" : ""}>2 intentos</option>
        <option value="3" ${maxInt === 3 ? "selected" : ""}>3 intentos</option>
        <option value="0" ${maxInt === 0 ? "selected" : ""}>Sin límite (Práctica libre)</option>
      </select>
    </div>

    <div style="background:#F8FBFF;border:1px solid #BFDBFE;border-radius:10px;padding:10px;margin-bottom:10px">
      <b style="font-size:12px;color:#12336B">📖 Material de lectura o consigna general (opcional)</b>
      <textarea class="textarea" rows="2" oninput="DOC_CTX.builder.materialTexto=this.value" placeholder="Pegue aquí el texto base o indicaciones generales..." style="min-height:56px;margin-top:6px">${docEsc_(b.materialTexto)}</textarea>

      <label style="display:block;font-size:11.5px;font-weight:700;color:#12336B;margin-top:8px">🔗 Enlace de apoyo (YouTube, Google Drive o sitio web — opcional)</label>
      <input type="url" class="input" value="${docEsc_(b.materialEnlace || "")}" oninput="DOC_CTX.builder.materialEnlace=this.value" placeholder="https://www.youtube.com/watch?v=... o enlace de Drive" style="margin-top:4px;background:#fff">
    </div>

    <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:10px;margin-bottom:10px">
      <b style="font-size:12.5px;color:var(--navy)">Ítems agregados: ${b.items.length} · Total: ${totalPts} punto(s)</b>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
        ${TIPOS_ITEM_360.map(t => `<button class="btn btn-ghost" style="padding:6px 10px;font-size:11.5px;background:#fff" onclick="docAddItemBuilder('${t.id}')" title="${t.desc}">${t.ic} + ${t.nombre}</button>`).join("")}
      </div>
    </div>

    <div style="max-height:360px;overflow:auto;padding-right:2px">
      ${b.items.length ? b.items.map((it, i) => docRenderTarjetaItemBuilder(it, i)).join("")
        : `<div style="text-align:center;color:var(--muted);font-size:12.5px;padding:20px;border:1px dashed #CBD5E1;border-radius:10px">Toque uno de los 6 botones de arriba para agregar el primer ejercicio 👆</div>`}
    </div>

    <div style="display:flex;gap:8px;margin-top:12px">
      <button class="btn btn-primary" style="flex:1;justify-content:center;padding:12px" onclick="docPublicarBuilderInteractiva()">${esEdicion ? "💾 Guardar cambios" : `📤 Publicar evaluación (${b.items.length} ítems)`}</button>
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
    </div>
  `);
}

function docRenderTarjetaItemBuilder(it, i) {
  const info = TIPOS_ITEM_360.find(t => t.id === it.tipo) || { ic: "❓", nombre: it.tipo };
  const header = `
    <div style="border:1.5px solid #CBD5E1;border-radius:12px;padding:12px;margin-bottom:10px;background:#fff">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px">
        <b style="font-size:12.5px;color:var(--navy)">${i + 1}. ${info.ic} ${info.nombre}</b>
        <div style="display:flex;gap:4px;align-items:center">
          <span style="font-size:11px;color:var(--muted)">Pts:</span>
          <input class="input" type="number" min="1" step="1" value="${it.puntos}" onchange="DOC_CTX.builder.items[${i}].puntos=Number(this.value)||1;docRenderBuilderModal()" style="width:58px;padding:4px 6px;font-size:12px">
          <button class="btn btn-ghost" style="padding:4px 7px" onclick="docMoveItemBuilder(${i},-1)" ${i === 0 ? "disabled" : ""}>↑</button>
          <button class="btn btn-ghost" style="padding:4px 7px" onclick="docMoveItemBuilder(${i},1)">↓</button>
          <button class="btn btn-ghost" style="padding:4px 7px;color:#B91C1C" onclick="docDelItemBuilder(${i})">🗑️</button>
        </div>
      </div>
      <input class="input" value="${docEsc_(it.q)}" oninput="DOC_CTX.builder.items[${i}].q=this.value" placeholder="${it.tipo === 'breve' ? 'Escriba la pregunta abierta o consigna...' : 'Escriba la consigna o pregunta...'}" style="margin-bottom:8px">
  `;

  let body = "";
  if (it.tipo === "unica" || it.tipo === "multiple") {
    body = it.opciones.map((op, oi) => `
      <div style="display:flex;gap:6px;align-items:center;margin-bottom:5px">
        <input type="${it.tipo === 'unica' ? 'radio' : 'checkbox'}" name="bcor_${i}" ${(it.correctas || []).includes(oi) ? "checked" : ""}
          onchange="${it.tipo === 'unica'
            ? `DOC_CTX.builder.items[${i}].correctas=[${oi}]`
            : `const arr=DOC_CTX.builder.items[${i}].correctas; const k=arr.indexOf(${oi}); if(k>=0)arr.splice(k,1); else arr.push(${oi});`}"
          title="Marcar como respuesta correcta" style="width:16px;height:16px">
        <input class="input" value="${docEsc_(op)}" oninput="DOC_CTX.builder.items[${i}].opciones[${oi}]=this.value" placeholder="Opción ${String.fromCharCode(65 + oi)}" style="padding:6px 10px">
      </div>
    `).join("") + `
      <button class="btn btn-ghost" style="padding:4px 8px;font-size:11px;margin-top:2px" onclick="DOC_CTX.builder.items[${i}].opciones.push('');docRenderBuilderModal()">+ Añadir opción</button>
    `;
  } else if (it.tipo === "doble") {
    body = `
      <select class="select" onchange="DOC_CTX.builder.items[${i}].opciones=this.value==='SN'?['Sí','No']:['Verdadero','Falso'];docRenderBuilderModal()" style="margin-bottom:6px;padding:6px 10px">
        <option value="VF" ${(it.opciones || [])[0] !== "Sí" ? "selected" : ""}>Verdadero / Falso</option>
        <option value="SN" ${(it.opciones || [])[0] === "Sí" ? "selected" : ""}>Sí / No</option>
      </select>
      <div style="display:flex;gap:14px;font-size:12.5px">
        ${(it.opciones || ["Verdadero", "Falso"]).map((op, oi) => `
          <label style="display:flex;gap:5px;align-items:center;cursor:pointer">
            <input type="radio" name="bdob_${i}" ${it.correcta === oi ? "checked" : ""} onchange="DOC_CTX.builder.items[${i}].correcta=${oi}">
            <span><b>${op}</b> ${it.correcta === oi ? "(Correcta)" : ""}</span>
          </label>
        `).join("")}
      </div>
    `;
  } else if (it.tipo === "pareamiento") {
    body = it.pares.map((par, pi) => `
      <div style="display:flex;gap:6px;align-items:center;margin-bottom:5px">
        <input class="input" value="${docEsc_(par.izq)}" oninput="DOC_CTX.builder.items[${i}].pares[${pi}].izq=this.value" placeholder="Premisa ${pi + 1}" style="padding:6px 8px">
        <span>→</span>
        <input class="input" value="${docEsc_(par.der)}" oninput="DOC_CTX.builder.items[${i}].pares[${pi}].der=this.value" placeholder="Pareja ${pi + 1}" style="padding:6px 8px">
        <button class="btn btn-ghost" style="padding:4px 7px" onclick="DOC_CTX.builder.items[${i}].pares.splice(${pi},1);docRenderBuilderModal()">✕</button>
      </div>
    `).join("") + `<button class="btn btn-ghost" style="padding:4px 8px;font-size:11px" onclick="DOC_CTX.builder.items[${i}].pares.push({izq:'',der:''});docRenderBuilderModal()">+ Añadir par</button>`;
  } else if (it.tipo === "ordenamiento") {
    body = it.items.map((el, k) => `
      <div style="display:flex;gap:6px;align-items:center;margin-bottom:5px">
        <span style="width:22px;font-weight:800;font-size:12px;color:var(--navy)">${k + 1}.</span>
        <input class="input" value="${docEsc_(el)}" oninput="DOC_CTX.builder.items[${i}].items[${k}]=this.value" placeholder="Elemento en posición ${k + 1}" style="padding:6px 8px">
        <button class="btn btn-ghost" style="padding:4px 7px" onclick="DOC_CTX.builder.items[${i}].items.splice(${k},1);docRenderBuilderModal()">✕</button>
      </div>
    `).join("") + `<button class="btn btn-ghost" style="padding:4px 8px;font-size:11px" onclick="DOC_CTX.builder.items[${i}].items.push('');docRenderBuilderModal()">+ Añadir paso</button>`;
  } else if (it.tipo === "breve") {
    body = `
      <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;padding:7px 10px;font-size:11.5px;color:#92400E;margin-bottom:6px">
        ✍️ El estudiante redactará su respuesta y quedará pendiente para que usted la revise y asigne el puntaje.
      </div>
      <input class="input" value="${docEsc_(it.aceptadas[0] || "")}" oninput="DOC_CTX.builder.items[${i}].aceptadas[0]=this.value" placeholder="Criterio de corrección / respuesta guía para el docente (opcional)" style="padding:6px 8px;font-size:12px">
    `;
  }

  return header + body + `</div>`;
}

async function docPublicarBuilderInteractiva() {
  const b = DOC_CTX.builder;
  if (!b.titulo.trim()) return toast("Escriba un título para la evaluación.");
  if (!b.items.length) return toast("Agregue al menos un ítem.");

  const preguntas = [];
  for (let i = 0; i < b.items.length; i++) {
    const it = b.items[i];
    if (!it.q.trim()) return toast(`Falta el enunciado en el ítem ${i + 1}.`);
    const itemLimpio = {
      id: it.id,
      tipo: it.tipo,
      q: it.q.trim(),
      puntos: Number(it.puntos) || 1,
      explicacion: (it.explicacion || "").trim()
    };
    if (it.tipo === "unica" || it.tipo === "multiple") {
      const ops = it.opciones.map(o => o.trim()).filter(Boolean);
      if (ops.length < 2) return toast(`El ítem ${i + 1} necesita al menos 2 opciones.`);
      if (!(it.correctas || []).length) return toast(`Marque la respuesta correcta en el ítem ${i + 1}.`);
      itemLimpio.opciones = ops;
      itemLimpio.correctas = it.correctas.filter(idx => it.opciones[idx] && it.opciones[idx].trim());
    } else if (it.tipo === "doble") {
      itemLimpio.opciones = it.opciones || ["Verdadero", "Falso"];
      itemLimpio.correcta = Number(it.correcta) || 0;
    } else if (it.tipo === "pareamiento") {
      const pares = it.pares.filter(p => p.izq.trim() && p.der.trim()).map(p => ({ izq: p.izq.trim(), der: p.der.trim() }));
      if (pares.length < 2) return toast(`Complete al menos 2 pares en el ítem ${i + 1}.`);
      itemLimpio.pares = pares;
    } else if (it.tipo === "ordenamiento") {
      const elems = it.items.map(x => x.trim()).filter(Boolean);
      if (elems.length < 2) return toast(`Complete al menos 2 pasos en el ítem ${i + 1}.`);
      itemLimpio.items = elems;
      itemLimpio.mezcla = elems.map((_, k) => k).sort(() => Math.random() - 0.5);
    } else if (it.tipo === "breve") {
      itemLimpio.aceptadas = it.aceptadas.map(x => x.trim()).filter(Boolean);
    }
    preguntas.push(itemLimpio);
  }

  const totalPts = preguntas.reduce((s, p) => s + p.puntos, 0);
  const asig = DOC_CTX.asig;
  const editId = b.id_tarea_edit || "";

  closeModal();
  toast(editId ? "⏳ Guardando cambios en la tarea..." : "⏳ Publicando evaluación interactiva...");

  const res = await apiPostEscuela({
    action: editId ? "editarTarea" : "crearTarea",
    id_tarea: editId,
    fecha_vencimiento: b.vence,
    grado: asig.Grado_Curso,
    seccion: asig.Seccion,
    turno_destino: b.turno,
    materia: asig.Materia,
    titulo: b.titulo.trim(),
    tipo_tarea: "INTERACTIVA",
    consigna_preguntas: {
      maxIntentos: Number(b.maxIntentos || 0),
      materialTexto: b.materialTexto.trim(),
      materialEnlace: (b.materialEnlace || "").trim(),
      preguntas
    },
    total_puntos: totalPts,
    ci_docente: APP.sesion.usuario.ci
  });

  if (res && res.status === "error") {
    return toast("❌ " + (res.mensaje || "No se pudo guardar la tarea."));
  }

  window.DOC_TODAS_TAREAS_CACHE = null;
  toast(editId ? `✅ Tarea actualizada (${preguntas.length} ítems · ${totalPts} pts)` : `✅ Evaluación publicada (${preguntas.length} ítems · ${totalPts} pts)`);
  await cargarCursoDocente(document.getElementById("selCursoDocActivo")?.value || 0);
  renderVistaDocente("tareas");
}

function docAbrirModalCuaderno() {
  const hoy = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
  openModal(`
    <h3 style="color:var(--navy);margin:0 0 4px">📸 Nueva Tarea de Cuaderno</h3>
    <p style="font-size:12px;color:var(--muted);margin-bottom:10px">El alumno resuelve en su cuaderno y sube una fotografía a Google Drive.</p>
    <input id="cuadTit" class="input" placeholder="Título de la tarea" style="margin-bottom:8px">
    <textarea id="cuadDesc" class="textarea" rows="3" placeholder="Consigna detallada para el estudiante..." style="margin-bottom:8px"></textarea>
    <div class="grid2" style="margin-bottom:12px">
      <div><label style="font-size:12px;font-weight:700">Puntaje máximo</label><input id="cuadPts" type="number" class="input" value="5"></div>
      <div><label style="font-size:12px;font-weight:700">Fecha límite</label><input id="cuadVenc" type="date" class="input" value="${hoy}"></div>
    </div>
    <div style="display:flex;gap:8px">
      <button class="btn btn-primary" style="flex:1;justify-content:center" onclick="docPublicarCuaderno()">📤 Publicar tarea</button>
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
    </div>
  `);
}

async function docPublicarCuaderno() {
  const titulo = document.getElementById("cuadTit").value.trim();
  const consigna = document.getElementById("cuadDesc").value.trim();
  const totalPts = Number(document.getElementById("cuadPts").value) || 5;
  const vence = document.getElementById("cuadVenc").value;
  if (!titulo) return toast("Escriba un título.");
  const asig = DOC_CTX.asig;
  closeModal();
  toast("⏳ Publicando tarea...");
  await apiPostEscuela({
    action: "crearTarea", fecha_vencimiento: vence,
    grado: asig.Grado_Curso, seccion: asig.Seccion, turno_destino: asig.Turno,
    materia: asig.Materia, titulo, tipo_tarea: "CUADERNO",
    consigna_preguntas: { consigna }, total_puntos: totalPts, ci_docente: APP.sesion.usuario.ci
  });
  window.DOC_TODAS_TAREAS_CACHE = null;
  toast("✅ Tarea de cuaderno publicada");
  recargarDatosApp();
}

/* ============================================================================
 * EDITAR, ELIMINAR E IMPRIMIR EN PDF TAREAS (CUADERNO E INTERACTIVAS)
 * ========================================================================== */

function docAbrirEditarTarea(idTar) {
  const tar = (DOC_CTX.curso.tareas || []).find(t => String(t.ID_Tarea).trim() === String(idTar).trim());
  if (!tar) return toast("No se encontró la tarea.");

  let cfg = {};
  try { cfg = JSON.parse(tar.Consigna_Preguntas_JSON || "{}"); } catch (e) {}

  if (tar.Tipo_Tarea === "INTERACTIVA") {
    DOC_CTX.builder = {
      id_tarea_edit: String(tar.ID_Tarea).trim(),
      titulo: String(tar.Titulo || ""),
      turno: String(tar.Turno_Destino || DOC_CTX.asig.Turno || "Mañana"),
      vence: String(tar.Fecha_Vencimiento || "").slice(0, 10),
      maxIntentos: cfg.maxIntentos !== undefined ? Number(cfg.maxIntentos) : 1,
      materialTexto: String(cfg.materialTexto || ""),
      materialEnlace: String(cfg.materialEnlace || ""),
      items: Array.isArray(cfg.preguntas) ? JSON.parse(JSON.stringify(cfg.preguntas)) : []
    };
    docRenderBuilderModal();
  } else {
    const vence = String(tar.Fecha_Vencimiento || "").slice(0, 10);
    openModal(`
      <h3 style="color:var(--navy);margin:0 0 4px">✏️ Editar Tarea de Cuaderno</h3>
      <input id="cuadEditTit" class="input" value="${docEsc_(tar.Titulo || "")}" placeholder="Título de la tarea" style="margin:8px 0">
      <textarea id="cuadEditDesc" class="textarea" rows="3" placeholder="Consigna detallada..." style="margin-bottom:8px">${docEsc_(cfg.consigna || "")}</textarea>
      <div class="grid2" style="margin-bottom:12px">
        <div><label style="font-size:12px;font-weight:700">Puntaje máximo</label><input id="cuadEditPts" type="number" class="input" value="${Number(tar.Total_Puntos || 5)}"></div>
        <div><label style="font-size:12px;font-weight:700">Fecha límite</label><input id="cuadEditVenc" type="date" class="input" value="${vence}"></div>
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn btn-primary" style="flex:1;justify-content:center" onclick="docGuardarEdicionCuaderno('${docEsc_(idTar)}')">💾 Guardar cambios</button>
        <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      </div>
    `);
  }
}

async function docGuardarEdicionCuaderno(idTar) {
  const titulo = document.getElementById("cuadEditTit").value.trim();
  const consigna = document.getElementById("cuadEditDesc").value.trim();
  const totalPts = Number(document.getElementById("cuadEditPts").value) || 5;
  const vence = document.getElementById("cuadEditVenc").value;
  if (!titulo) return toast("Escriba un título.");
  const asig = DOC_CTX.asig;

  closeModal();
  toast("⏳ Guardando cambios...");
  const res = await apiPostEscuela({
    action: "editarTarea",
    id_tarea: idTar,
    fecha_vencimiento: vence,
    grado: asig.Grado_Curso,
    seccion: asig.Seccion,
    turno_destino: asig.Turno,
    materia: asig.Materia,
    titulo,
    tipo_tarea: "CUADERNO",
    consigna_preguntas: { consigna },
    total_puntos: totalPts,
    ci_docente: APP.sesion.usuario.ci
  });

  if (res && res.status === "error") {
    return toast("❌ " + (res.mensaje || "No se pudo actualizar la tarea."));
  }

  window.DOC_TODAS_TAREAS_CACHE = null;
  toast("✅ Tarea de cuaderno actualizada");
  await cargarCursoDocente(document.getElementById("selCursoDocActivo")?.value || 0);
  renderVistaDocente("tareas");
}

async function docEliminarTarea(idTar) {
  const tar = (DOC_CTX.curso.tareas || []).find(t => String(t.ID_Tarea).trim() === String(idTar).trim());
  const nom = tar ? tar.Titulo : idTar;
  if (!confirm(`¿Seguro que desea eliminar la tarea "${nom}"?\n\nEsta acción no se puede deshacer.`)) return;

  toast("⏳ Eliminando tarea...");
  const res = await apiPostEscuela({
    action: "eliminarTarea",
    id_tarea: idTar,
    ci_docente: APP.sesion.usuario.ci
  });

  if (res && res.status === "error") {
    return toast("❌ " + (res.mensaje || "El servidor no pudo eliminar la tarea."));
  }

  DOC_CTX.curso.tareas = (DOC_CTX.curso.tareas || []).filter(t => String(t.ID_Tarea).trim() !== String(idTar).trim());
  DOC_CTX.curso.entregas = (DOC_CTX.curso.entregas || []).filter(e => String(e.ID_Tarea).trim() !== String(idTar).trim());
  window.DOC_TODAS_TAREAS_CACHE = null;

  toast("🗑️ Tarea eliminada");
  renderVistaDocente("tareas");
}

function docImprimirTareaPDF(idTar) {
  const tar = (DOC_CTX.curso.tareas || []).find(t => String(t.ID_Tarea).trim() === String(idTar).trim());
  if (!tar) return toast("No se encontró la tarea.");

  let cfg = {};
  try { cfg = JSON.parse(tar.Consigna_Preguntas_JSON || "{}"); } catch (e) {}

  const asig = DOC_CTX.asig || {};
  const escuela = (window.APP && APP.escuela && APP.escuela.nombre) || "Institución Educativa";
  const docente = (window.APP && APP.sesion && APP.sesion.usuario && APP.sesion.usuario.nombre) || "";

  let cuerpoHTML = "";
  if (tar.Tipo_Tarea === "INTERACTIVA") {
    if (cfg.materialTexto) {
      cuerpoHTML += `<div class="material"><b>Material de lectura / Indicaciones:</b><br>${docEsc_(cfg.materialTexto).replace(/\n/g, "<br>")}</div>`;
    }
    if (cfg.materialEnlace) {
      cuerpoHTML += `<div class="material"><b>Enlace de apoyo:</b> ${docEsc_(cfg.materialEnlace)}</div>`;
    }
    const pregs = Array.isArray(cfg.preguntas) ? cfg.preguntas : [];
    cuerpoHTML += pregs.map((p, idx) => {
      const tipo = String(p.tipo || "unica").toLowerCase();
      const pts = Number(p.puntos || p.pts || 1);
      let opcionesHTML = "";

      if (tipo === "unica" || tipo === "multiple") {
        opcionesHTML = (p.opciones || []).map((op, oi) =>
          `<div class="opt">( &nbsp; ) <b>${String.fromCharCode(65 + oi)}.</b> ${docEsc_(op)}</div>`
        ).join("");
      } else if (tipo === "doble" || tipo === "vf") {
        const ops = (Array.isArray(p.opciones) && p.opciones.length === 2) ? p.opciones : ["Verdadero", "Falso"];
        opcionesHTML = `<div class="vf">( &nbsp; ) ${docEsc_(ops[0])} &nbsp;&nbsp;&nbsp;&nbsp; ( &nbsp; ) ${docEsc_(ops[1])}</div>`;
      } else if (tipo === "pareamiento" || tipo === "correspondencia") {
        const pares = p.pares || [];
        opcionesHTML = `<table class="par"><tr><th>Columna A</th><th>Columna B</th></tr>` +
          pares.map((par, pi) => `<tr><td><b>${pi + 1}.</b> ${docEsc_(par.izq)}</td><td>( &nbsp;&nbsp; ) ${docEsc_(par.der)}</td></tr>`).join("") +
          `</table>`;
      } else if (tipo === "ordenamiento" || tipo === "jerarquizacion") {
        const items = p.items || [];
        opcionesHTML = items.map(el => `<div class="opt">( &nbsp;&nbsp; ) ${docEsc_(el)}</div>`).join("");
      } else {
        opcionesHTML = `<div class="linea"></div><div class="linea"></div><div class="linea"></div>`;
      }

      return `
        <div class="item">
          <div class="item-q"><span><b>${idx + 1}.</b> ${docEsc_(p.q || "")}</span><span class="pts">(${pts} pto${pts === 1 ? "" : "s"})</span></div>
          ${opcionesHTML}
        </div>`;
    }).join("");
  } else {
    cuerpoHTML = `
      <div class="material"><b>Consigna:</b><br>${docEsc_(cfg.consigna || "").replace(/\n/g, "<br>")}</div>
      <div style="margin-top:16px"><b>Desarrollo:</b>${Array.from({ length: 12 }, () => `<div class="linea"></div>`).join("")}</div>`;
  }

  const win = window.open("", "_blank");
  if (!win) return toast("⚠️ Permita las ventanas emergentes para generar el PDF.");

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>${docEsc_(tar.Titulo || "Tarea")}</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  body { font-family: Arial, sans-serif; color: #0F172A; font-size: 11.5px; margin: 0; line-height: 1.45; }
  .head { border: 1.5px solid #0F2A54; border-radius: 6px; padding: 10px 12px; margin-bottom: 12px; }
  .head h2 { margin: 0 0 4px; font-size: 15px; color: #0F2A54; text-align: center; }
  .head h3 { margin: 0 0 8px; font-size: 12.5px; text-align: center; font-weight: bold; }
  .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; font-size: 11px; }
  .alumno { margin-top: 8px; padding-top: 6px; border-top: 1px solid #CBD5E1; display: grid; grid-template-columns: 2fr 1fr; gap: 12px; font-size: 11px; }
  .material { background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 6px; padding: 8px 10px; margin-bottom: 12px; }
  .item { margin-bottom: 12px; page-break-inside: avoid; }
  .item-q { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 5px; }
  .pts { color: #475569; font-size: 10.5px; white-space: nowrap; }
  .opt { margin: 3px 0 3px 16px; }
  .vf { margin: 4px 0 4px 16px; font-weight: bold; }
  .linea { border-bottom: 1px solid #94A3B8; height: 22px; margin: 2px 0; }
  table.par { width: 100%; border-collapse: collapse; margin-top: 4px; font-size: 11px; }
  table.par th, table.par td { border: 1px solid #94A3B8; padding: 5px 8px; }
  table.par th { background: #F1F5F9; text-align: left; }
  @media print { .no-print { display: none; } }
</style>
</head>
<body>
  <div class="no-print" style="margin-bottom:10px;text-align:right">
    <button onclick="window.print()" style="padding:7px 14px;background:#0F2A54;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:bold">🖨️ Imprimir / Guardar como PDF</button>
  </div>
  <div class="head">
    <h2>${docEsc_(escuela)}</h2>
    <h3>${docEsc_(tar.Titulo || "")}</h3>
    <div class="meta">
      <span><b>Materia:</b> ${docEsc_(asig.Materia || "")}</span>
      <span><b>Curso:</b> ${docEsc_(asig.Grado_Curso || "")} "${docEsc_(asig.Seccion || "")}" (${docEsc_(asig.Turno || "")})</span>
      <span><b>Docente:</b> ${docEsc_(docente)}</span>
      <span><b>Total de puntos:</b> ${Number(tar.Total_Puntos || 0)} pts</span>
    </div>
    <div class="alumno">
      <span><b>Estudiante:</b> _____________________________________________</span>
      <span><b>Puntaje:</b> _____ / ${Number(tar.Total_Puntos || 0)}</span>
    </div>
  </div>
  ${cuerpoHTML}
</body>
</html>`);
  win.document.close();
  setTimeout(() => { win.focus(); win.print(); }, 300);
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
    if (cargados === 0) {
      return toast("⚠️ Escriba al menos un puntaje antes de guardar en la planilla.");
    }
    tituloBuscar = (document.getElementById("nrInstrumento")?.value || "").trim();
  } else if (origen === "TAREA") {
    const idTar = String(document.getElementById("selTarSeg")?.value || "").trim();
    const tar = (DOC_CTX.curso.tareas || []).find(t => String(t.ID_Tarea).trim() === idTar);
    tituloBuscar = String(tar?.Titulo || "").trim();
  } else if (origen === "COTEJO") {
    const idEv = String(document.getElementById("selCotejoActivo")?.value || "").trim();
    const ev = (DOC_CTX.curso.evaluaciones || []).find(x => String(x.ID_Eval).trim() === idEv);
    tituloBuscar = String(ev?.Titulo_Actividad || "").trim();
  } else if (origen === "EVAL") {
    const idEv = String(document.getElementById("selEval")?.value || "").trim();
    const ev = (DOC_CTX.curso.evaluaciones || []).find(x => String(x.ID_Eval).trim() === idEv);
    tituloBuscar = String(ev?.Titulo_Actividad || "").trim();
  }

  toast("⏳ Leyendo columnas de la planilla oficial del MEC...");
  const q = `action=getSlotsOficial&grado=${encodeURIComponent(asig.Grado_Curso)}&seccion=${encodeURIComponent(asig.Seccion)}&turno=${encodeURIComponent(asig.Turno)}&materia=${encodeURIComponent(asig.Materia)}&etapa=${encodeURIComponent(etapa)}&token=${encodeURIComponent(APP.escuela.token || "")}`;
  const res = await fetch(`${APP.escuela.urlScript}?${q}`);
  const data = await res.json();

  if (data.status !== "ok") {
    return toast("⚠️ " + (data.mensaje || "Planilla oficial no vinculada."));
  }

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
      Hoja detectada: <b>${data.hoja}</b> · Etapa: <b>${etapa}</b> · Las demás columnas que ya tienen puntajes aparecen <b>🔒 deshabilitadas</b> para proteger los datos existentes.
    </p>
    ${slotMismoExamen ? `
      <div style="background:#EFF6FF;border:1px solid #93C5FD;color:#1E3A8A;border-radius:8px;padding:8px 10px;font-size:12px;margin-bottom:10px">
        🔄 <b>Mismo examen detectado:</b> ya estaba guardado en <b>${docEsc_(slotMismoExamen.label)}</b>. Se preseleccionó esa misma columna para no duplicar en otra.
      </div>
    ` : ""}
    <label style="font-size:12px;font-weight:700;display:block;margin-bottom:4px">Seleccione la casilla de destino (ACT o PROY):</label>
    <select id="selSlotOficial" class="select" style="margin-bottom:10px" ${!preseleccion ? "disabled" : ""}>
      ${slots.map(s => {
        const bloq = esBloqueado(s);
        const esEsta = slotMismoExamen && String(s.col) === String(slotMismoExamen.col);
        const selAttr = preseleccion && String(s.col) === String(preseleccion.col) ? "selected" : "";
        return `<option value="${s.col}" data-label="${docEsc_(s.label)}" ${bloq ? "disabled" : ""} ${selAttr}>${esEsta ? "🔄 " : ""}${s.label} — Máx actual: ${s.maxPt} pts (${s.cargados} notas)${esEsta ? " [Misma tarea]" : ""}</option>`;
      }).join("")}
    </select>
    ${!preseleccion ? `<div class="mini-alert" style="margin-bottom:12px">🔒 Todas las columnas detectadas ya tienen puntajes guardados en <b>${data.hoja}</b>.</div>` : ""}
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="docConfirmarVolcarOficial('${origen}')" ${!preseleccion ? "disabled" : ""}>💾 Escribir puntajes ahora</button>
    </div>
  `);
}

async function docConfirmarVolcarOficial(origen) {
  const selSlot = document.getElementById("selSlotOficial");
  if (!selSlot || !selSlot.value || selSlot.disabled) {
    return toast("🔒 No hay ninguna columna disponible seleccionada.");
  }
  const optSel = selSlot.options[selSlot.selectedIndex];
  if (optSel && optSel.disabled) {
    return toast("🔒 Esa columna está bloqueada porque ya tiene puntajes guardados.");
  }

  const col_destino = selSlot.value;
  const col_label = optSel?.dataset?.label || ("Columna " + col_destino);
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
    const esMismaCol = DOC_CTX.colActualRapida && String(DOC_CTX.colActualRapida.col) === String(col_destino) && DOC_CTX.colActualRapida.etapa === etapa;

    document.querySelectorAll(".nr-inp-pt").forEach(inp => {
      if (inp.disabled || inp.value === "") return;
      const tr = inp.closest("tr[data-ci]");
      if (!tr) return;
      const ci = String(tr.dataset.ci).replace(/\D/g, "");
      const nuevo = Number(inp.value);
      notas_por_ci[ci] = nuevo;

      const prev = esMismaCol && DOC_CTX.notasPreviasRapida[ci] !== undefined ? Number(DOC_CTX.notasPreviasRapida[ci]) : "—";
      if (prev === "—" || prev !== nuevo) {
        cambiosAudit.push({ ci_alumno: ci, nombre_alumno: tr.dataset.nombre || ci, puntaje_anterior: prev, puntaje_nuevo: nuevo });
      }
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
  const res = await apiPostEscuela({
    action: "volcarNotasAOficial",
    grado: asig.Grado_Curso, seccion: asig.Seccion, turno: asig.Turno,
    materia: asig.Materia, etapa, col_destino, max_pt, notas_por_ci,
    instrumento: instrumentoFila3, motivo
  });

  if (res.status === "ok") {
    apiPostEscuela({
      action: "registrarCambioNotas",
      ci_docente: APP.sesion.usuario?.ci || "",
      nombre_docente: APP.sesion.usuario?.nombre || "",
      grado_turno: `${asig.Grado_Curso} "${asig.Seccion}" (${asig.Turno})`,
      materia: asig.Materia,
      etapa,
      hoja_destino: res.hoja || asig.Materia,
      col_destino: Number(col_destino),
      columna_label: col_label,
      instrumento: instrumentoFila3,
      motivo,
      cambios: cambiosAudit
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
  const registros = Array.from(document.querySelectorAll(".doc-asist-sel")).map(s => ({
    fecha, hora, grado: asig.Grado_Curso, seccion: asig.Seccion, turno: asig.Turno,
    materia: asig.Materia, ci_alumno: s.dataset.ci, estado: s.value, registrado_por: APP.sesion.usuario.ci
  }));
  await apiPostEscuela({ action: "guardarAsistencia", modo, registros });
  toast("✅ Asistencia guardada en Drive");
}

async function docTrasladarAPlanilla() {
  const idTar = String(document.getElementById("selTarSeg")?.value || "").trim();
  const tarea = DOC_CTX.curso.tareas.find(t => String(t.ID_Tarea).trim() === idTar);
  const ents = DOC_CTX.curso.entregas.filter(e => String(e.ID_Tarea).trim() === idTar);
  if (!tarea || !ents.length) return toast("No hay entregas para trasladar.");
  await apiPostEscuela({
    action: "trasladarTareaAPlanilla", id_tarea: idTar, titulo: tarea.Titulo, total_puntos: tarea.Total_Puntos,
    grado: DOC_CTX.asig.Grado_Curso, seccion: DOC_CTX.asig.Seccion, turno: DOC_CTX.asig.Turno,
    materia: DOC_CTX.asig.Materia, entregas: ents
  });
  toast("📊 Puntajes guardados en Calificaciones App");
}

/* ============================================================================
 * LISTA DE COTEJO (10 INDICADORES) — PEGAR DESDE EXCEL + GRILLA + PDF
 * ========================================================================== */

function docPegarIndicadoresExcel() {
  const txt = String(document.getElementById("cotPegarExcel")?.value || "");
  const lineas = txt
    .split(/\r?\n/)
    .map(l => l.replace(/\t+/g, " ").trim())
    .filter(Boolean);

  if (!lineas.length) {
    return toast("⚠️ Pegue al menos una línea de indicadores desde Excel.");
  }

  const inputs = Array.from(document.querySelectorAll(".cot-ind"));
  inputs.forEach((inp, idx) => {
    inp.value = lineas[idx] || "";
  });

  const cargados = Math.min(lineas.length, inputs.length);
  toast(`✅ ${cargados} indicador(es) cargados desde Excel.`);
}

function docLimpiarIndicadoresCotejo() {
  const area = document.getElementById("cotPegarExcel");
  if (area) area.value = "";
  document.querySelectorAll(".cot-ind").forEach(inp => { inp.value = ""; });
  toast("🧹 Casillas limpiadas.");
}

async function docGuardarCotejo() {
  const titulo = document.getElementById("cotTitulo").value.trim();
  const textos = Array.from(document.querySelectorAll(".cot-ind")).map(i => i.value.trim()).filter(Boolean);
  if (!titulo || !textos.length) return toast("⚠️ Complete el título y al menos un indicador.");

  const btn = document.getElementById("btnCrearCotejo");
  if (btn) btn.disabled = true;

  const etapa = document.getElementById("cotEtapa").value;
  const fecha = document.getElementById("cotFecha").value;
  const indicadores = textos.map((txt, idx) => ({ id: idx + 1, txt, pts: 1 }));
  toast("⏳ Creando lista de cotejo en Drive...");

  const res = await apiPostEscuela({
    action: "crearEvaluacion",
    fecha,
    etapa,
    grado: DOC_CTX.asig.Grado_Curso,
    seccion: DOC_CTX.asig.Seccion,
    turno: DOC_CTX.asig.Turno,
    materia: DOC_CTX.asig.Materia,
    titulo,
    tipo: "LISTA_COTEJO_10",
    indicadores,
    total_puntos: indicadores.length
  });

  if (btn) btn.disabled = false;

  if (res && res.status === "error") {
    return toast("❌ " + (res.mensaje || "No se pudo crear la lista de cotejo."));
  }

  const idxCurso = document.getElementById("selCursoDocActivo")?.value || 0;
  await cargarCursoDocente(idxCurso);

  if (!Array.isArray(DOC_CTX.curso.evaluaciones)) DOC_CTX.curso.evaluaciones = [];
  const yaExiste = DOC_CTX.curso.evaluaciones.some(ev =>
    String(ev.Titulo_Actividad || "").trim().toLowerCase() === titulo.toLowerCase()
  );
  if (!yaExiste) {
    DOC_CTX.curso.evaluaciones.push({
      ID_Eval: (res && (res.id_eval || res.id)) || ("COT_" + Date.now()),
      Etapa: etapa,
      Fecha: fecha,
      Titulo_Actividad: titulo,
      Tipo: "LISTA_COTEJO_10",
      Total_Puntos: indicadores.length,
      Indicadores_JSON: JSON.stringify(indicadores)
    });
  }

  renderVistaDocente("cotejo");

  const sel = document.getElementById("selCotejoActivo");
  if (sel && sel.options.length > 0 && sel.value) {
    sel.selectedIndex = sel.options.length - 1;
    docRenderGrillaCotejo();
    document.getElementById("cardCalificarCotejo")?.scrollIntoView({ behavior: "smooth" });
  }
  toast("✅ Lista de cotejo creada. Ya puede marcar los indicadores.");
}

function docRenderGrillaCotejo() {
  const box = document.getElementById("boxGrillaCotejo");
  const idEv = String(document.getElementById("selCotejoActivo")?.value || "").trim();
  if (!box) return;
  if (!idEv) {
    box.innerHTML = `<div style="padding:12px;color:var(--muted);font-size:13px">Cree una lista de cotejo arriba para empezar a calificar a los alumnos.</div>`;
    return;
  }

  const ev = (DOC_CTX.curso.evaluaciones || []).find(x => String(x.ID_Eval).trim() === idEv);
  if (!ev) return;

  let indicadores = [];
  try {
    indicadores = JSON.parse(ev.Indicadores_JSON || ev.Indicadores || "[]");
  } catch (e) {}
  const totalPts = Number(ev.Total_Puntos || indicadores.length || 10);
  if (!Array.isArray(indicadores) || indicadores.length === 0) {
    indicadores = Array.from({ length: totalPts }, (_, i) => ({ id: i + 1, txt: `Indicador ${i + 1}`, pts: 1 }));
  }

  const alumnos = DOC_CTX.curso.alumnos || [];
  const calif = DOC_CTX.curso.calificaciones || [];

  box.innerHTML = `
    <div style="font-size:12px;color:var(--muted);margin-bottom:8px">
      ${indicadores.map((ind, i) => `<div><b>I${i + 1}:</b> ${docEsc_(ind.txt)}</div>`).join("")}
    </div>
    <div class="table-wrap">
      <table>
        <tr>
          <th style="min-width:190px">Estudiante</th>
          ${indicadores.map((_, i) => `<th style="text-align:center;width:44px">I${i + 1}</th>`).join("")}
          <th style="text-align:center;width:85px">Total</th>
        </tr>
        ${alumnos.map(al => {
          const ciAl = String(al.CI_Alumno).replace(/\D/g, "");
          const n = calif.find(x => String(x.ID_Eval).trim() === idEv && String(x.CI_Alumno).replace(/\D/g, "") === ciAl);
          const ptsGuardados = n ? Number(n.Puntos_Logrados || 0) : 0;
          return `
            <tr data-ci="${al.CI_Alumno}">
              <td><b>${docEsc_(al.Apellidos_Nombres)}</b></td>
              ${indicadores.map((_, i) => `
                <td style="text-align:center">
                  <input type="checkbox" class="cot-chk" data-ci="${al.CI_Alumno}" ${i < ptsGuardados ? "checked" : ""} onchange="docRecalcularFilaCotejo('${al.CI_Alumno}', ${totalPts})" style="width:18px;height:18px;cursor:pointer">
                </td>
              `).join("")}
              <td style="text-align:center"><b id="cotTot_${al.CI_Alumno}">${ptsGuardados}</b> / ${totalPts}</td>
            </tr>
          `;
        }).join("")}
      </table>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
      <button class="btn btn-primary" onclick="docGuardarPuntajesCotejo()">💾 Guardar en la App</button>
      <button class="btn btn-success" onclick="docAbrirModalVolcarOficial('COTEJO')">📤 Guardar en Planilla Oficial MEC (ACT/PROY)</button>
      <button class="btn btn-ghost" onclick="docImprimirCotejoPDF()">🖨️ Imprimir / PDF</button>
    </div>
  `;
}

function docRecalcularFilaCotejo(ci, totalPts) {
  const chks = document.querySelectorAll(`.cot-chk[data-ci="${ci}"]:checked`);
  const lbl = document.getElementById(`cotTot_${ci}`);
  if (lbl) lbl.textContent = chks.length;
}

async function docGuardarPuntajesCotejo() {
  const idEv = String(document.getElementById("selCotejoActivo")?.value || "").trim();
  if (!idEv) return toast("Seleccione una lista de cotejo.");

  const notas = [];
  document.querySelectorAll("#boxGrillaCotejo tr[data-ci]").forEach(tr => {
    const ci = tr.dataset.ci;
    const pts = document.querySelectorAll(`.cot-chk[data-ci="${ci}"]:checked`).length;
    notas.push({ id_eval: idEv, ci_alumno: ci, puntos_logrados: pts });
  });

  toast(`⏳ Guardando ${notas.length} calificación(es) de cotejo...`);
  const res = await apiPostEscuela({ action: "guardarCalificaciones", notas });
  if (res && res.status === "error") {
    return toast("❌ " + (res.mensaje || "No se pudieron guardar las calificaciones."));
  }
  toast(`✅ Calificaciones de lista de cotejo guardadas (${notas.length} alumnos).`);
}

function docImprimirCotejoPDF() {
  const idEv = String(document.getElementById("selCotejoActivo")?.value || "").trim();
  if (!idEv) return toast("Seleccione una lista de cotejo.");

  const ev = (DOC_CTX.curso.evaluaciones || []).find(x => String(x.ID_Eval).trim() === idEv);
  if (!ev) return toast("No se encontró la lista de cotejo.");

  let indicadores = [];
  try {
    indicadores = JSON.parse(ev.Indicadores_JSON || ev.Indicadores || "[]");
  } catch (e) {}
  const totalPts = Number(ev.Total_Puntos || indicadores.length || 10);
  if (!Array.isArray(indicadores) || indicadores.length === 0) {
    indicadores = Array.from({ length: totalPts }, (_, i) => ({ id: i + 1, txt: `Indicador ${i + 1}`, pts: 1 }));
  }

  const asig = DOC_CTX.asig || {};
  const escuela = (window.APP && APP.escuela && APP.escuela.nombre) || "Institución Educativa";
  const docente = (window.APP && APP.sesion && APP.sesion.usuario && APP.sesion.usuario.nombre) || "";
  const alumnos = DOC_CTX.curso.alumnos || [];

  const filasHTML = alumnos.map((al, idx) => {
    const chks = Array.from(document.querySelectorAll(`.cot-chk[data-ci="${al.CI_Alumno}"]`));
    const logrados = chks.filter(c => c.checked).length;
    const celdasInd = indicadores.map((_, i) => {
      const ok = chks[i] && chks[i].checked;
      return `<td style="text-align:center;font-weight:700;color:${ok ? '#166534' : '#94A3B8'}">${ok ? '✓' : '—'}</td>`;
    }).join("");
    return `
      <tr>
        <td style="text-align:center">${idx + 1}</td>
        <td>${docEsc_(al.Apellidos_Nombres)}</td>
        ${celdasInd}
        <td style="text-align:center;font-weight:700">${logrados} / ${totalPts}</td>
      </tr>`;
  }).join("");

  const win = window.open("", "_blank");
  if (!win) return toast("⚠️ Permita las ventanas emergentes para generar el PDF.");

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Lista de Cotejo - ${docEsc_(ev.Titulo_Actividad || "")}</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  body { font-family: Arial, sans-serif; color: #0F172A; font-size: 11px; margin: 0; }
  .head { border-bottom: 2px solid #0F2A54; padding-bottom: 8px; margin-bottom: 10px; }
  .head h2 { margin: 0 0 3px; font-size: 15px; color: #0F2A54; }
  .meta { display: flex; flex-wrap: wrap; gap: 16px; font-size: 11px; color: #334155; }
  .inds { margin: 8px 0 10px; padding: 8px 10px; background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 6px; columns: 2; column-gap: 18px; }
  .inds div { margin-bottom: 3px; break-inside: avoid; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { border: 1px solid #94A3B8; padding: 5px 6px; }
  th { background: #0F2A54; color: #FFFFFF; font-size: 10.5px; }
  tr:nth-child(even) td { background: #F8FAFC; }
  .firma { margin-top: 26px; display: flex; justify-content: space-between; font-size: 11px; }
  .firma div { width: 220px; text-align: center; border-top: 1px solid #334155; padding-top: 4px; }
  @media print { .no-print { display: none; } }
</style>
</head>
<body>
  <div class="no-print" style="margin-bottom:10px;text-align:right">
    <button onclick="window.print()" style="padding:7px 14px;background:#0F2A54;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:bold">🖨️ Imprimir / Guardar como PDF</button>
  </div>
  <div class="head">
    <h2>${docEsc_(escuela)} — LISTA DE COTEJO</h2>
    <div class="meta">
      <span><b>Materia:</b> ${docEsc_(asig.Materia || "")}</span>
      <span><b>Curso:</b> ${docEsc_(asig.Grado_Curso || "")} "${docEsc_(asig.Seccion || "")}" (${docEsc_(asig.Turno || "")})</span>
      <span><b>Etapa:</b> ${docEsc_(ev.Etapa || "")}</span>
      <span><b>Fecha:</b> ${docEsc_(ev.Fecha || "")}</span>
      <span><b>Docente:</b> ${docEsc_(docente)}</span>
    </div>
    <div style="margin-top:4px;font-size:11.5px"><b>Capacidad / Actividad:</b> ${docEsc_(ev.Titulo_Actividad || "")}</div>
  </div>
  <div class="inds">
    ${indicadores.map((ind, i) => `<div><b>I${i + 1}:</b> ${docEsc_(ind.txt)}</div>`).join("")}
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:28px">#</th>
        <th>Estudiante</th>
        ${indicadores.map((_, i) => `<th style="width:32px;text-align:center">I${i + 1}</th>`).join("")}
        <th style="width:62px;text-align:center">Total</th>
      </tr>
    </thead>
    <tbody>${filasHTML}</tbody>
  </table>
  <div class="firma">
    <div>Firma del/la Docente</div>
    <div>V.° B.° Dirección</div>
  </div>
</body>
</html>`);
  win.document.close();
  setTimeout(() => { win.focus(); win.print(); }, 300);
}

function docRenderNotas() {
  const idEv = String(document.getElementById("selEval")?.value || "").trim();
  const ev = DOC_CTX.curso.evaluaciones.find(x => String(x.ID_Eval).trim() === idEv);
  const box = document.getElementById("boxGrillaNotas");
  if (!box || !ev) return;
  box.innerHTML = DOC_CTX.curso.alumnos.map(al => {
    const ciAl = String(al.CI_Alumno).replace(/\D/g, "");
    const n = DOC_CTX.curso.calificaciones.find(x => String(x.ID_Eval).trim() === idEv && String(x.CI_Alumno).replace(/\D/g, "") === ciAl);
    return `<div class="list-item"><div style="flex:1"><b>${docEsc_(al.Apellidos_Nombres)}</b></div><input type="number" class="input nota-inp" data-ci="${al.CI_Alumno}" value="${n ? n.Puntos_Logrados : ''}" max="${ev.Total_Puntos}" style="width:90px"></div>`;
  }).join("");
}

async function docGuardarNotas() {
  const idEv = document.getElementById("selEval")?.value;
  const notas = Array.from(document.querySelectorAll(".nota-inp")).filter(i => i.value !== "").map(i => ({
    id_eval: idEv, ci_alumno: i.dataset.ci, puntos_logrados: Number(i.value)
  }));
  await apiPostEscuela({ action: "guardarCalificaciones", notas });
  toast("💾 Calificaciones guardadas");
}

async function docGuardarInforme() {
  await apiPostEscuela({
    action: "guardarInforme", trimestre: document.getElementById("infTrim").value,
    grado: DOC_CTX.asig.Grado_Curso, seccion: DOC_CTX.asig.Seccion,
    ci_alumno: document.getElementById("infAl").value, materia: DOC_CTX.asig.Materia,
    texto: document.getElementById("infTxt").value.trim(), ci_docente: APP.sesion.usuario.ci
  });
  toast("💾 Informe guardado");
}

function docMarcarTodosUniforme(estado) {
  document.querySelectorAll(".uni-sel").forEach(sel => { sel.value = estado; });
  toast(`✅ Todos marcados como "${estado}"`);
}

async function docGuardarUniforme() {
  const fecha = document.getElementById("uniFecha").value;
  const registros = Array.from(document.querySelectorAll(".uni-sel")).map(s => ({
    fecha,
    grado: DOC_CTX.asig.Grado_Curso,
    seccion: DOC_CTX.asig.Seccion,
    turno: DOC_CTX.asig.Turno,
    ci_alumno: s.dataset.ci,
    estado: s.value,
    observacion: (document.getElementById(`uniObs_${s.dataset.ci}`)?.value || "").trim(),
    registrado_por: "Docente — " + (APP.sesion.usuario.nombre || APP.sesion.usuario.ci)
  }));
  toast(`⏳ Guardando ${registros.length} registro(s) de uniforme...`);
  const res = await apiPostEscuela({ action: "guardarUniforme", registros });
  if (res.status === "ok") {
    toast(`✅ Uniforme guardado en REGISTRO_UNIFORME (${registros.length} alumnos · ${fecha})`);
  } else {
    toast("❌ " + (res.mensaje || "No se pudo guardar el uniforme."));
  }
}

async function docGuardarAporte() {
  const etapa = (document.getElementById("apoEtapa")?.value || "").trim() || ("ACE_" + new Date().getFullYear());
  const fecha = document.getElementById("apoFecha")?.value || new Date().toISOString().split("T")[0];
  const registros = [];

  document.querySelectorAll(".apo-sel").forEach(s => {
    const estado = s.value;
    if (!estado) return;
    const ci = s.dataset.ci;
    registros.push({
      fecha,
      etapa,
      grado: DOC_CTX.asig.Grado_Curso,
      seccion: DOC_CTX.asig.Seccion,
      turno: DOC_CTX.asig.Turno,
      ci_alumno: ci,
      estado,
      monto: Number(document.getElementById(`apoMonto_${ci}`)?.value || 0),
      observacion: (document.getElementById(`apoObs_${ci}`)?.value || "").trim()
    });
  });

  if (registros.length === 0) {
    return toast("⚠️ Seleccione al menos un estado (Pago Total, Pago Parcial o Pendiente).");
  }

  toast(`⏳ Guardando ${registros.length} registro(s) de Aporte ACE...`);
  const res = await apiPostEscuela({ action: "guardarAporte", registros });
  if (res.status === "ok") {
    toast(`✅ ${registros.length} aporte(s) ACE guardados en REGISTRO_APORTE`);
  } else {
    toast("❌ " + (res.mensaje || "No se pudo guardar el aporte."));
  }
}

function docAbrirWsp(tel, nombre) {
  if (!tel) return toast("Sin número de WhatsApp registrado.");
  const tipo = document.getElementById("wspPlantilla").value;
  const msgs = {
    ausencia: `Hola, le saludamos de ${APP.escuela.nombre}. Le informamos que ${nombre} registró ausencia hoy en ${DOC_CTX.asig.Materia}.`,
    tarea: `Hola, le recordamos desde ${APP.escuela.nombre} que ${nombre} tiene una tarea pendiente en ${DOC_CTX.asig.Materia}.`,
    reunion: `Estimada familia de ${nombre}, solicitamos su presencia en ${APP.escuela.nombre}.`,
    felicitacion: `¡Felicitaciones! Desde ${APP.escuela.nombre} destacamos el desempeño de ${nombre} en ${DOC_CTX.asig.Materia}.`
  };
  window.open(`https://wa.me/${String(tel).replace(/\D/g, "")}?text=${encodeURIComponent(msgs[tipo])}`, "_blank");
}

async function docEnviarMsg() {
  const ciAl = document.getElementById("msgAl").value;
  const texto = document.getElementById("msgTxt").value.trim();
  if (!texto) return;
  const al = (DOC_CTX.curso.alumnos || []).find(a => String(a.CI_Alumno) === String(ciAl));
  const destCi = (al && al.CI_Encargado) ? String(al.CI_Encargado).replace(/\D/g, "") : "";
  await apiPostEscuela({
    action: "enviarMensaje", ci_alumno: ciAl, destinatario_ci: destCi,
    remitente_rol: "DOCENTE", remitente_nombre: APP.sesion.usuario.nombre, texto
  });
  document.getElementById("msgTxt").value = "";
  toast("📤 Mensaje enviado");
  recargarDatosApp();
}

async function docConfirmarAviso(idAviso, btn) {
  await apiPostEscuela({
    action: "confirmarLecturaAviso", id_aviso: idAviso,
    ci: APP.sesion.usuario.ci, nombre: APP.sesion.usuario.nombre
  });
  btn.outerHTML = `<span class="pill pill-green">✓ Leído</span>`;
}