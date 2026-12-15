/**
 * PORTAL DOCENTES (DE GRADO Y CATEDRÁTICOS) - ARCHIVO COMPLETO ACTUALIZADO
 * Sincroniza entregas de tareas con normalización de CI e IDs y volcado a Planilla Oficial.
 */

window.DOC_CTX = {
  asig: null,
  curso: { alumnos: [], evaluaciones: [], calificaciones: [], tareas: [], entregas: [], informes: [], mensajes: [] },
  preguntas: []
};

function iniciarModuloDocente(data) {
  const items = [
    { id: "panel", ic: "📊", label: "Panel", sub: "Resumen y curso" },
    { id: "asistencia", ic: "✅", label: "Asistencia", sub: "Toma de lista" },
    { id: "tareas", ic: "✨", label: "Tareas", sub: "Interactivas y cuaderno" },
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
          <button class="btn btn-success" onclick="seleccionarMenu('tareas')">✨ Crear Tarea</button>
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
        <div class="card-title">✨ Crear nueva tarea</div>
        <div class="grid2" style="margin-bottom:8px">
          <div><label style="font-size:12px;font-weight:700">Modalidad</label>
            <select id="tarTipo" class="select" onchange="document.getElementById('boxInteractiva').style.display=this.value==='INTERACTIVA'?'block':'none';document.getElementById('boxCuaderno').style.display=this.value==='CUADERNO'?'block':'none';">
              <option value="INTERACTIVA">⚡ Interactiva (6 tipos autocorregibles)</option>
              <option value="CUADERNO">📸 Cuaderno (Entrega con foto a Drive)</option>
            </select>
          </div>
          <div><label style="font-size:12px;font-weight:700">Filtro por Turno</label>
            <select id="tarTurno" class="select">
              <option value="Mañana" ${DOC_CTX.asig.Turno === "Mañana" ? "selected" : ""}>Solo Mañana</option>
              <option value="Tarde" ${DOC_CTX.asig.Turno === "Tarde" ? "selected" : ""}>Solo Tarde</option>
              <option value="Ambos">Ambos Turnos</option>
            </select>
          </div>
        </div>
        <div class="grid2" style="margin-bottom:8px">
          <input id="tarTitulo" class="input" placeholder="Título de la tarea">
          <input id="tarVenc" type="date" class="input" value="${hoy}">
        </div>

        <div id="boxCuaderno" style="display:none">
          <textarea id="tarConsigna" class="textarea" placeholder="Consigna tradicional para el cuaderno..." style="margin-bottom:8px"></textarea>
          <input id="tarPtsCuad" type="number" class="input" value="5" placeholder="Puntaje máximo">
        </div>

        <div id="boxInteractiva" style="background:#F8FAFC;border:1px solid var(--border);border-radius:12px;padding:12px;margin-top:8px">
          <b style="font-size:13px">Constructor de cuestionario autocorregible</b>
          <div class="grid2" style="margin:8px 0">
            <select id="qTipo" class="select">
              <option value="UNICA">1. Selección única</option>
              <option value="MULTIPLE">2. Selección múltiple</option>
              <option value="VF">3. Alternativa doble (V/F)</option>
              <option value="CORRESPONDENCIA">4. Correspondencia (A=B; C=D)</option>
              <option value="JERARQUIZACION">5. Jerarquización (Paso 1, Paso 2)</option>
              <option value="BREVE">6. Respuesta breve</option>
            </select>
            <input id="qPts" type="number" class="input" value="2" placeholder="Puntos del ítem">
          </div>
          <input id="qEnunciado" class="input" placeholder="Enunciado o pregunta" style="margin-bottom:6px">
          <input id="qOpciones" class="input" placeholder="Opciones separadas por coma (si aplica)" style="margin-bottom:6px">
          <input id="qCorrecta" class="input" placeholder="Respuesta correcta exacta" style="margin-bottom:8px">
          <button class="btn btn-ghost" onclick="docAddPregunta()">➕ Añadir ítem</button>
          <div id="qPreview" style="margin-top:8px"></div>
        </div>

        <button class="btn btn-primary" style="width:100%;justify-content:center;margin-top:12px" onclick="docPublicarTarea()">📤 Publicar tarea</button>
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
          <div class="card-title" style="margin:0">📥 Seguimiento y traslado a planilla</div>
          <button class="btn btn-ghost" onclick="docRefrescarEntregas()">🔄 Recargar entregas</button>
        </div>
        <select id="selTarSeg" class="select" onchange="docRenderEntregas()" style="margin-bottom:10px">
          ${tareas.map(t => `<option value="${t.ID_Tarea}">${t.Titulo} (${t.Tipo_Tarea} · Turno: ${t.Turno_Destino})</option>`).join("") || "<option value=''>Sin tareas</option>"}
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

async function docRefrescarEntregas() {
  const idx = document.getElementById("selCursoDocActivo")?.value || 0;
  toast("⏳ Actualizando entregas desde Drive...");
  await cargarCursoDocente(idx);
  docRenderEntregas();
  toast("✅ Entregas actualizadas");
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

function docAddPregunta() {
  const tipo = document.getElementById("qTipo").value;
  const pts = Number(document.getElementById("qPts").value) || 1;
  const enunciado = document.getElementById("qEnunciado").value.trim();
  const correcta = document.getElementById("qCorrecta").value.trim();
  const opciones = document.getElementById("qOpciones").value.split(",").map(x => x.trim()).filter(Boolean);
  if (!enunciado || !correcta) return toast("Complete enunciado y respuesta correcta.");
  DOC_CTX.preguntas.push({ id: DOC_CTX.preguntas.length + 1, tipo, pts, enunciado, opciones, correcta });
  document.getElementById("qEnunciado").value = "";
  document.getElementById("qPreview").innerHTML = DOC_CTX.preguntas.map((p, i) => `<div style="font-size:12px;padding:4px 0"><b>${i + 1}. [${p.tipo}]</b> ${p.enunciado} (${p.pts} pts)</div>`).join("");
}

async function docPublicarTarea() {
  const asig = DOC_CTX.asig;
  const tipo = document.getElementById("tarTipo").value;
  const titulo = document.getElementById("tarTitulo").value.trim();
  if (!titulo) return toast("Escriba un título.");
  const consigna = tipo === "INTERACTIVA"
    ? { preguntas: DOC_CTX.preguntas }
    : { consigna: document.getElementById("tarConsigna").value.trim() };
  const totalPts = tipo === "INTERACTIVA"
    ? DOC_CTX.preguntas.reduce((s, p) => s + p.pts, 0)
    : Number(document.getElementById("tarPtsCuad").value) || 5;

  await apiPostEscuela({
    action: "crearTarea", fecha_vencimiento: document.getElementById("tarVenc").value,
    grado: asig.Grado_Curso, seccion: asig.Seccion, turno_destino: document.getElementById("tarTurno").value,
    materia: asig.Materia, titulo, tipo_tarea: tipo, consigna_preguntas: consigna,
    total_puntos: totalPts, ci_docente: APP.sesion.usuario.ci
  });
  DOC_CTX.preguntas = [];
  toast("✅ Tarea publicada");
  recargarDatosApp();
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