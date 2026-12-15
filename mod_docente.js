/**
 * PORTAL DOCENTES (mod_docente.js) - ARCHIVO COMPLETO
 * Constructor visual por tarjetas (6 tipos de ítems idéntico al modelo Esc. 1281),
 * seguimiento en tiempo real y volcado directo a Planilla Oficial (ACT/PROY).
 */

window.DOC_CTX = {
  asig: null,
  curso: { alumnos: [], evaluaciones: [], calificaciones: [], tareas: [], entregas: [], informes: [], mensajes: [] },
  builder: null
};

const TIPOS_ITEM_360 = [
  { id: "unica",        ic: "🔘", nombre: "Selección única",    desc: "Una sola respuesta correcta." },
  { id: "multiple",     ic: "☑️", nombre: "Selección múltiple", desc: "Varias respuestas correctas." },
  { id: "doble",        ic: "⚖️", nombre: "Alternativa doble",  desc: "Verdadero/Falso o Sí/No." },
  { id: "pareamiento",  ic: "🔗", nombre: "Correspondencia",    desc: "Unir cada elemento con su par." },
  { id: "ordenamiento", ic: "🔢", nombre: "Jerarquización",     desc: "Poner los elementos en orden." },
  { id: "breve",        ic: "✍️", nombre: "Respuesta breve",    desc: "Completar o redactar respuesta." }
];

function iniciarModuloDocente(data) {
  const items = [
    { id: "panel", ic: "📊", label: "Panel", sub: "Resumen y curso" },
    { id: "asistencia", ic: "✅", label: "Asistencia", sub: "Toma de lista" },
    { id: "tareas", ic: "✨", label: "Tareas y Exámenes", sub: "6 tipos de reactivos" },
    { id: "cotejo", ic: "☑️", label: "Lista de cotejo", sub: "10 indicadores" },
    { id: "notas", ic: "📈", label: "Calificaciones", sub: "Puntajes y Planilla Oficial" },
    { id: "informes", ic: "📄", label: "Informes", sub: "Trimestrales" },
    { id: "uniforme", ic: "👕", label: "Uniforme", sub: "Completo / incompleto" },
    { id: "aporte", ic: "🤝", label: "Aporte voluntario", sub: "Total / parcial / pend." },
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
  const q = `action=getDatosCursoDocente&grado=${encodeURIComponent(asig.Grado_Curso)}&seccion=${encodeURIComponent(asig.Seccion)}&turno=${encodeURIComponent(asig.Turno)}&materia=${encodeURIComponent(asig.Materia)}&ci_docente=${encodeURIComponent(APP.sesion.usuario.ci)}&token=${encodeURIComponent(APP.escuela.token || "")}&_t=${Date.now()}`;
  const res = await fetch(`${APP.escuela.urlScript}?${q}`);
  DOC_CTX.curso = await res.json();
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
    c.innerHTML = selectorCursoHTML + `
      <div class="kpis">
        <div class="kpi blue"><span>Alumnos</span><b>${alumnos.length}</b><small>${DOC_CTX.asig.Grado_Curso} "${DOC_CTX.asig.Seccion}"</small></div>
        <div class="kpi green"><span>Tareas Activas</span><b>${tareas.length}</b><small>${DOC_CTX.asig.Materia}</small></div>
        <div class="kpi amber"><span>Evaluaciones</span><b>${evaluaciones.length}</b><small>En planilla</small></div>
        <div class="kpi navy"><span>Mensajes</span><b>${mensajes.length}</b><small>De familias</small></div>
      </div>
      <div class="card">
        <div class="card-title">📋 Accesos rápidos del día</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
          <button class="btn btn-primary" onclick="seleccionarMenu('asistencia')">✅ Pasar Lista</button>
          <button class="btn btn-success" onclick="seleccionarMenu('tareas');docAbrirBuilderInteractiva()">✨ Crear Examen / Tarea Interactiva</button>
          <button class="btn btn-ghost" onclick="seleccionarMenu('cotejo')">☑️ Lista de Cotejo (10)</button>
          <button class="btn btn-whatsapp" onclick="seleccionarMenu('whatsapp')">💬 Avisos WhatsApp</button>
        </div>
      </div>
    `;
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
            <div class="card-title">✨ Tareas y Evaluaciones Interactivas</div>
            <div class="card-sub" style="margin:0">Construya cuestionarios con los 6 tipos de reactivos o tareas con foto de cuaderno</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-ghost" onclick="docAbrirModalCuaderno()">📸 + Tarea de Cuaderno</button>
            <button class="btn btn-primary" onclick="docAbrirBuilderInteractiva()">✨ + Crear Examen / Tarea Interactiva</button>
          </div>
        </div>

        <div style="margin-top:14px">
          ${tareas.map(t => {
            const idTar = String(t.ID_Tarea).trim();
            const cantEnt = entregas.filter(e => String(e.ID_Tarea).trim() === idTar).length;
            let cfg = {};
            try { cfg = JSON.parse(t.Consigna_Preguntas_JSON || "{}"); } catch (e) {}
            const cantItems = (cfg.preguntas || []).length;
            return `
              <div class="list-item" style="align-items:flex-start;border-left:4px solid ${t.Tipo_Tarea === 'INTERACTIVA' ? 'var(--green)' : 'var(--blue)'}">
                <div class="avatar">${t.Tipo_Tarea === "INTERACTIVA" ? "✨" : "📸"}</div>
                <div style="flex:1">
                  <b>${t.Titulo}</b>
                  <span class="pill ${t.Tipo_Tarea === 'INTERACTIVA' ? 'pill-green' : 'pill-gray'}">${t.Tipo_Tarea === 'INTERACTIVA' ? 'INTERACTIVA' : 'CUADERNO'}</span>
                  <div style="font-size:12px;color:var(--muted);margin-top:3px">
                    Turno: ${t.Turno_Destino} · Puntaje total: <b>${t.Total_Puntos} pts</b> ${cantItems ? `· ${cantItems} ítems` : ""}
                  </div>
                  <div style="margin-top:6px">
                    <span class="pill pill-blue">📊 ${cantEnt} / ${alumnos.length} entregados</span>
                  </div>
                </div>
                <button class="btn btn-ghost" onclick="document.getElementById('selTarSeg').value='${idTar}';docRenderEntregas()">Ver entregas</button>
              </div>
            `;
          }).join("") || "<p style='color:var(--muted);font-size:13px'>No hay tareas publicadas en esta materia todavía.</p>"}
        </div>
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
          <div class="card-title" style="margin:0">📥 Seguimiento por alumno y envío a planilla</div>
          <button class="btn btn-ghost" onclick="docRefrescarEntregas()">🔄 Recargar entregas</button>
        </div>
        <select id="selTarSeg" class="select" onchange="docRenderEntregas()" style="margin-bottom:10px">
          ${tareas.map(t => `<option value="${t.ID_Tarea}">${t.Titulo} (${t.Tipo_Tarea} · ${t.Total_Puntos} pts)</option>`).join("") || "<option value=''>Sin tareas</option>"}
        </select>
        <div id="boxEntregas"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
          <button class="btn btn-ghost" onclick="docTrasladarAPlanilla()">📊 Guardar en Calificaciones App</button>
          <button class="btn btn-success" onclick="docAbrirModalVolcarOficial('TAREA')">📤 Escribir directo en Planilla Oficial (ACT/PROY)</button>
        </div>
      </div>
    `;
    docRenderEntregas();
  }

  if (sec === "cotejo") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card">
        <div class="card-title">☑️ Lista de cotejo (10 indicadores institucionales)</div>
        <div class="card-sub">Cada indicador vale 1 punto y luego puedes enviarlo directo a la Planilla Oficial del grado</div>
        <div class="grid2" style="margin-bottom:8px">
          <select id="cotEtapa" class="select"><option value="1">1.ª Etapa</option><option value="2">2.ª Etapa</option></select>
          <input id="cotFecha" type="date" class="input" value="${hoy}">
        </div>
        <input id="cotTitulo" class="input" placeholder="Título de la capacidad / actividad" style="margin-bottom:10px">
        ${Array.from({ length: 10 }, (_, i) => `<input class="input cot-ind" placeholder="Indicador ${i + 1}" style="margin-bottom:6px">`).join("")}
        <button class="btn btn-primary" style="width:100%;justify-content:center;margin-top:8px" onclick="docGuardarCotejo()">💾 Crear lista de cotejo</button>
      </div>
    `;
  }

  if (sec === "notas") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card">
        <div class="card-title">📈 Calificaciones por materia y Planilla Oficial</div>
        <select id="selEval" class="select" onchange="docRenderNotas()" style="margin-bottom:10px">
          ${evaluaciones.map(ev => `<option value="${ev.ID_Eval}">Etapa ${ev.Etapa} — ${ev.Titulo_Actividad} (${ev.Total_Puntos} pts)</option>`).join("") || "<option value=''>Sin evaluaciones</option>"}
        </select>
        <div id="boxGrillaNotas"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
          <button class="btn btn-primary" onclick="docGuardarNotas()">💾 Guardar en App</button>
          <button class="btn btn-success" onclick="docAbrirModalVolcarOficial('EVAL')">📤 Escribir directo en Planilla Oficial (ACT/PROY)</button>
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
          <select id="infAl" class="select">${alumnos.map(al => `<option value="${al.CI_Alumno}">${al.Apellidos_Nombres}</option>`).join("")}</select>
        </div>
        <textarea id="infTxt" class="textarea" placeholder="Redacte el informe pedagógico trimestral..." style="margin-bottom:10px"></textarea>
        <button class="btn btn-primary" onclick="docGuardarInforme()">💾 Guardar informe</button>
      </div>
    `;
  }

  if (sec === "uniforme") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card">
        <div class="card-title">👕 Control diario de uniforme</div>
        <input id="uniFecha" type="date" class="input" value="${hoy}" style="margin-bottom:10px">
        ${alumnos.map(al => `
          <div class="list-item">
            <div style="flex:1"><b>${al.Apellidos_Nombres}</b></div>
            <select class="select uni-sel" data-ci="${al.CI_Alumno}" style="width:170px">
              <option value="Completo">✅ Completo</option>
              <option value="Incompleto">⚠️ Incompleto</option>
            </select>
          </div>
        `).join("")}
        <button class="btn btn-primary" style="width:100%;justify-content:center;margin-top:10px" onclick="docGuardarUniforme()">💾 Guardar en carpeta UNIFORME</button>
      </div>
    `;
  }

  if (sec === "aporte") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card">
        <div class="card-title">🤝 Registro de aporte voluntario</div>
        <select id="apoEtapa" class="select" style="margin-bottom:10px"><option value="Anual 2027">Aporte Anual</option><option value="1ra Etapa">1.ª Etapa</option><option value="2da Etapa">2.ª Etapa</option></select>
        ${alumnos.map(al => `
          <div class="list-item">
            <div style="flex:1"><b>${al.Apellidos_Nombres}</b></div>
            <select class="select apo-sel" data-ci="${al.CI_Alumno}" style="width:160px">
              <option value="Total">✅ Total</option>
              <option value="Parcial">🟡 Parcial</option>
              <option value="Pendiente">⏳ Pendiente</option>
            </select>
          </div>
        `).join("")}
        <button class="btn btn-primary" style="width:100%;justify-content:center;margin-top:10px" onclick="docGuardarAporte()">💾 Guardar en carpeta APORTE VOLUNTARIO</button>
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
            <div style="flex:1"><b>${al.Apellidos_Nombres}</b><br><small style="color:var(--muted)">Enc: ${al.Nombre_Encargado || "—"} (${al.WhatsApp_Encargado || "Sin tel."})</small></div>
            <button class="btn btn-whatsapp" onclick="docAbrirWsp('${al.WhatsApp_Encargado}','${al.Apellidos_Nombres}')">📲 Enviar</button>
          </div>
        `).join("")}
      </div>
    `;
  }

  if (sec === "mensajes") {
    c.innerHTML = selectorCursoHTML + `
      <div class="card">
        <div class="card-title">✉️ Mensajes con padres y encargados</div>
        <select id="msgAl" class="select" style="margin-bottom:8px">${alumnos.map(al => `<option value="${al.CI_Alumno}">${al.Apellidos_Nombres}</option>`).join("")}</select>
        <input id="msgTxt" class="input" placeholder="Escriba su mensaje o respuesta..." style="margin-bottom:8px">
        <button class="btn btn-primary" onclick="docEnviarMsg()">📤 Enviar mensaje</button>
        <div style="margin-top:14px">
          ${mensajes.slice().reverse().map(m => `<div class="list-item"><div><b>${m.Remitente_Nombre}</b> <small>(${m.Fecha_Hora})</small><br>${m.Texto}</div></div>`).join("") || "<small>Sin mensajes aún.</small>"}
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
          return `<div class="list-item"><div style="flex:1"><b>${av.Titulo}</b> <small>(${av.Fecha})</small><p style="margin-top:4px;font-size:13px">${av.Mensaje}</p></div>${ok ? `<span class="pill pill-green">✓ Leído</span>` : `<button class="btn btn-primary" onclick="docConfirmarAviso('${av.ID_Aviso}',this)">Confirmar lectura</button>`}</div>`;
        }).join("") || "<small>Sin circulares internas.</small>"}
      </div>
    `;
  }

  if (sec === "recursos") {
    c.innerHTML = `
      <div class="card">
        <div class="card-title">📚 Cuadernillos del MEC, PDFs y Plataformas</div>
        ${(APP.sesion.recursos || []).map(r => `
          <div class="list-item"><div style="flex:1"><b>${r.Titulo}</b><br><small>${r.Grado_Curso} · ${r.Materia}</small></div><a href="${r.URL_Enlace}" target="_blank" class="btn btn-ghost">Abrir ${r.Tipo_Recurso} ↗</a></div>
        `).join("") || "<small>Aún no hay recursos cargados.</small>"}
      </div>
    `;
  }
}

/* ============================================================================
 * CONSTRUCTOR VISUAL DE EXÁMENES Y TAREAS INTERACTIVAS (MODELO ESC. 1281)
 * Cada clic en un botón de tipo agrega una tarjeta completa con sus propios campos.
 * ========================================================================== */

function docAbrirBuilderInteractiva() {
  const hoy = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
  DOC_CTX.builder = {
    titulo: "",
    turno: DOC_CTX.asig.Turno || "Mañana",
    vence: hoy,
    tiempo: "20 min",
    intentos: 2,
    materialTexto: "",
    materialUrl: "",
    items: []
  };
  docRenderBuilderModal();
}

function docNuevoItemBuilder(tipo) {
  const id = Date.now() + Math.floor(Math.random() * 999);
  const base = { id, tipo, q: "", puntos: 1, explicacion: "" };
  if (tipo === "unica")        return { ...base, opciones: ["", "", "", ""], correctas: [0] };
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

  openModal(`
    <h3 style="color:var(--navy);margin:0 0 2px">✨ Crear Evaluación / Tarea Interactiva</h3>
    <div style="font-size:12px;color:var(--muted);margin-bottom:10px">
      ${DOC_CTX.asig.Grado_Curso} "${DOC_CTX.asig.Seccion}" — <b>${DOC_CTX.asig.Materia}</b>
    </div>

    <label style="font-size:12px;font-weight:700">Título de la evaluación o tarea</label>
    <input class="input" value="${docEsc_(b.titulo)}" oninput="DOC_CTX.builder.titulo=this.value" placeholder="Ej: Evaluación de Proceso N° 1 — Comprensión Lectora" style="margin:4px 0 10px">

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

    <div style="background:#F8FBFF;border:1px solid #BFDBFE;border-radius:10px;padding:10px;margin-bottom:10px">
      <b style="font-size:12px;color:#12336B">📖 Material de lectura o consigna general (opcional)</b>
      <textarea class="textarea" rows="2" oninput="DOC_CTX.builder.materialTexto=this.value" placeholder="Pegue aquí el texto base o indicaciones generales para el estudiante..." style="min-height:56px;margin-top:6px">${docEsc_(b.materialTexto)}</textarea>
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
      <button class="btn btn-primary" style="flex:1;justify-content:center;padding:12px" onclick="docPublicarBuilderInteractiva()">📤 Publicar evaluación (${b.items.length} ítems)</button>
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
      <input class="input" value="${docEsc_(it.q)}" oninput="DOC_CTX.builder.items[${i}].q=this.value" placeholder="${it.tipo === 'breve' ? 'Enunciado (puede usar ___ para el espacio a completar)' : 'Escriba la consigna o pregunta...'}" style="margin-bottom:8px">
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
      <div style="font-size:11px;color:var(--muted);margin-top:4px">${it.tipo === "multiple" ? "Marque TODAS las casillas correctas." : "Marque el círculo de la única opción correcta."}</div>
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
    `).join("") + `
      <button class="btn btn-ghost" style="padding:4px 8px;font-size:11px" onclick="DOC_CTX.builder.items[${i}].items.push('');docRenderBuilderModal()">+ Añadir paso</button>
      <div style="font-size:11px;color:var(--muted);margin-top:4px">Escríbalos en el ORDEN CORRECTO (1.º arriba, último abajo). Al alumno le saldrán mezclados.</div>
    `;
  } else if (it.tipo === "breve") {
    body = it.aceptadas.map((ac, k) => `
      <div style="display:flex;gap:6px;align-items:center;margin-bottom:5px">
        <span style="font-size:11px;color:var(--muted);min-width:75px">Resp. válida ${k + 1}:</span>
        <input class="input" value="${docEsc_(ac)}" oninput="DOC_CTX.builder.items[${i}].aceptadas[${k}]=this.value" placeholder="Respuesta esperada exacta" style="padding:6px 8px">
      </div>
    `).join("") + `<button class="btn btn-ghost" style="padding:4px 8px;font-size:11px" onclick="DOC_CTX.builder.items[${i}].aceptadas.push('');docRenderBuilderModal()">+ Otra respuesta válida</button>`;
  }

  return header + body + `
      <input class="input" value="${docEsc_(it.explicacion || "")}" oninput="DOC_CTX.builder.items[${i}].explicacion=this.value" placeholder="Explicación o retroalimentación al corregir (opcional)" style="margin-top:8px;font-size:11.5px;padding:6px 8px">
    </div>
  `;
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
      const acep = it.aceptadas.map(x => x.trim()).filter(Boolean);
      if (!acep.length) return toast(`Escriba una respuesta válida en el ítem ${i + 1}.`);
      itemLimpio.aceptadas = acep;
    }
    preguntas.push(itemLimpio);
  }

  const totalPts = preguntas.reduce((s, p) => s + p.puntos, 0);
  const asig = DOC_CTX.asig;

  closeModal();
  toast("⏳ Publicando evaluación interactiva...");
  await apiPostEscuela({
    action: "crearTarea",
    fecha_vencimiento: b.vence,
    grado: asig.Grado_Curso,
    seccion: asig.Seccion,
    turno_destino: b.turno,
    materia: asig.Materia,
    titulo: b.titulo.trim(),
    tipo_tarea: "INTERACTIVA",
    consigna_preguntas: { materialTexto: b.materialTexto.trim(), preguntas },
    total_puntos: totalPts,
    ci_docente: APP.sesion.usuario.ci
  });
  toast(`✅ Evaluación publicada (${preguntas.length} ítems · ${totalPts} pts)`);
  recargarDatosApp();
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
  toast("✅ Tarea de cuaderno publicada");
  recargarDatosApp();
}

function docEsc_(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/* ============================================================================
 * SEGUIMIENTO, VOLCADO A PLANILLA OFICIAL Y DEMÁS ACCIONES DOCENTES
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
  const ents = (DOC_CTX.curso.entregas || []).filter(e => String(e.ID_Tarea).trim() === idTar);
  box.innerHTML = (DOC_CTX.curso.alumnos || []).map(al => {
    const ciAl = String(al.CI_Alumno).replace(/\D/g, "");
    const e = ents.find(x => String(x.CI_Alumno).replace(/\D/g, "") === ciAl);
    return `<div class="list-item"><div style="flex:1"><b>${al.Apellidos_Nombres}</b> ${e && e.Foto_URL ? `· <a href="${e.Foto_URL}" target="_blank">Ver foto Drive ↗</a>` : ""}</div><span class="pill ${e ? 'pill-green' : 'pill-amber'}">${e ? e.Puntaje_Obtenido + ' pts' : 'Pendiente'}</span></div>`;
  }).join("");
}

async function docAbrirModalVolcarOficial(origen) {
  const asig = DOC_CTX.asig;
  toast("⏳ Leyendo columnas de la planilla oficial...");
  const q = `action=getSlotsOficial&grado=${encodeURIComponent(asig.Grado_Curso)}&seccion=${encodeURIComponent(asig.Seccion)}&turno=${encodeURIComponent(asig.Turno)}&materia=${encodeURIComponent(asig.Materia)}&token=${encodeURIComponent(APP.escuela.token || "")}`;
  const res = await fetch(`${APP.escuela.urlScript}?${q}`);
  const data = await res.json();

  if (data.status !== "ok") {
    return toast("⚠️ " + (data.mensaje || "Planilla oficial no vinculada."));
  }

  openModal(`
    <h3 style="color:var(--navy);margin-bottom:6px">📤 Guardar directamente en Planilla Oficial</h3>
    <p style="font-size:12.5px;color:var(--muted);margin-bottom:12px">
      Hoja detectada: <b>${data.hoja}</b> · Los puntajes se escribirán en la fila de cada alumno según su cédula.
    </p>
    <label style="font-size:12px;font-weight:700;display:block;margin-bottom:4px">Seleccione la casilla de destino:</label>
    <select id="selSlotOficial" class="select" style="margin-bottom:14px">
      ${data.slots.map(s => `<option value="${s.col}">${s.label} — Máx actual: ${s.maxPt} pts (${s.cargados} notas)</option>`).join("")}
    </select>
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="docConfirmarVolcarOficial('${origen}')">💾 Escribir puntajes ahora</button>
    </div>
  `);
}

async function docConfirmarVolcarOficial(origen) {
  const col_destino = document.getElementById("selSlotOficial").value;
  const asig = DOC_CTX.asig;
  const notas_por_ci = {};
  let max_pt = 0;

  if (origen === "TAREA") {
    const idTar = String(document.getElementById("selTarSeg").value || "").trim();
    const tar = DOC_CTX.curso.tareas.find(t => String(t.ID_Tarea).trim() === idTar);
    max_pt = Number(tar?.Total_Puntos || 0);
    DOC_CTX.curso.entregas.filter(e => String(e.ID_Tarea).trim() === idTar).forEach(e => {
      notas_por_ci[String(e.CI_Alumno).replace(/\D/g, "")] = Number(e.Puntaje_Obtenido || 0);
    });
  } else {
    const idEv = String(document.getElementById("selEval").value || "").trim();
    const ev = DOC_CTX.curso.evaluaciones.find(x => String(x.ID_Eval).trim() === idEv);
    max_pt = Number(ev?.Total_Puntos || 0);
    document.querySelectorAll(".nota-inp").forEach(inp => {
      if (inp.value !== "") notas_por_ci[String(inp.dataset.ci).replace(/\D/g, "")] = Number(inp.value);
    });
  }

  closeModal();
  toast("⏳ Escribiendo notas en la planilla oficial...");
  const res = await apiPostEscuela({
    action: "volcarNotasAOficial",
    grado: asig.Grado_Curso, seccion: asig.Seccion, turno: asig.Turno,
    materia: asig.Materia, col_destino, max_pt, notas_por_ci
  });

  if (res.status === "ok") {
    toast(`✅ ${res.escritos} puntajes guardados en ${res.hoja} (Columna ${res.colLetra})`);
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

async function docGuardarCotejo() {
  const titulo = document.getElementById("cotTitulo").value.trim();
  const textos = Array.from(document.querySelectorAll(".cot-ind")).map(i => i.value.trim()).filter(Boolean);
  if (!titulo || !textos.length) return toast("Complete título e indicadores.");
  const indicadores = textos.map((txt, idx) => ({ id: idx + 1, txt, pts: 1 }));
  await apiPostEscuela({
    action: "crearEvaluacion", fecha: document.getElementById("cotFecha").value,
    etapa: document.getElementById("cotEtapa").value, grado: DOC_CTX.asig.Grado_Curso,
    seccion: DOC_CTX.asig.Seccion, turno: DOC_CTX.asig.Turno, materia: DOC_CTX.asig.Materia,
    titulo, tipo: "LISTA_COTEJO_10", indicadores, total_puntos: indicadores.length
  });
  toast("✅ Lista de cotejo creada");
}

function docRenderNotas() {
  const idEv = String(document.getElementById("selEval")?.value || "").trim();
  const ev = DOC_CTX.curso.evaluaciones.find(x => String(x.ID_Eval).trim() === idEv);
  const box = document.getElementById("boxGrillaNotas");
  if (!box || !ev) return;
  box.innerHTML = DOC_CTX.curso.alumnos.map(al => {
    const ciAl = String(al.CI_Alumno).replace(/\D/g, "");
    const n = DOC_CTX.curso.calificaciones.find(x => String(x.ID_Eval).trim() === idEv && String(x.CI_Alumno).replace(/\D/g, "") === ciAl);
    return `<div class="list-item"><div style="flex:1"><b>${al.Apellidos_Nombres}</b></div><input type="number" class="input nota-inp" data-ci="${al.CI_Alumno}" value="${n ? n.Puntos_Logrados : ''}" max="${ev.Total_Puntos}" style="width:90px"></div>`;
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

async function docGuardarUniforme() {
  const fecha = document.getElementById("uniFecha").value;
  const registros = Array.from(document.querySelectorAll(".uni-sel")).map(s => ({
    fecha, grado: DOC_CTX.asig.Grado_Curso, seccion: DOC_CTX.asig.Seccion, turno: DOC_CTX.asig.Turno,
    ci_alumno: s.dataset.ci, estado: s.value, registrado_por: APP.sesion.usuario.ci
  }));
  await apiPostEscuela({ action: "guardarUniforme", registros });
  toast("💾 Registro guardado en UNIFORME");
}

async function docGuardarAporte() {
  const etapa = document.getElementById("apoEtapa").value;
  const fecha = new Date().toISOString().split("T")[0];
  const registros = Array.from(document.querySelectorAll(".apo-sel")).map(s => ({
    fecha, etapa, grado: DOC_CTX.asig.Grado_Curso, seccion: DOC_CTX.asig.Seccion, turno: DOC_CTX.asig.Turno,
    ci_alumno: s.dataset.ci, estado: s.value
  }));
  await apiPostEscuela({ action: "guardarAporte", registros });
  toast("💾 Registro guardado en APORTE VOLUNTARIO");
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
  const texto = document.getElementById("msgTxt").value.trim();
  if (!texto) return;
  await apiPostEscuela({
    action: "enviarMensaje", ci_alumno: document.getElementById("msgAl").value,
    remitente_rol: "DOCENTE", remitente_nombre: APP.sesion.usuario.nombre, texto
  });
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