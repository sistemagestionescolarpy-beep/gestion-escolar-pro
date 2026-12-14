/**
 * PORTALES DE ESTUDIANTES (7 MÓDULOS) Y PADRES / ENCARGADOS (9 MÓDULOS)
 */

// ==================== 3. PORTAL ESTUDIANTES ====================
function iniciarPortalEstudiante(data) {
  const cont = document.getElementById("portalEstudiante");
  const al = data.alumno;

  cont.innerHTML = `
    <div class="card">
      <h3 style="margin:0;">🎓 Hola, ${al.Apellidos_Nombres}</h3>
      <small style="color:var(--muted);">${al.Grado_Curso} "${al.Seccion}" — Turno ${al.Turno}</small>
      <div class="nav-pills" style="margin-top:12px;">
        <button class="nav-pill active" onclick="estTab('inicio', this)">🏠 Inicio</button>
        <button class="nav-pill" onclick="estTab('tareas', this)">📝 Mis Tareas</button>
        <button class="nav-pill" onclick="estTab('notas', this)">📊 Mis Notas</button>
        <button class="nav-pill" onclick="estTab('asistencia', this)">📅 Mi Asistencia</button>
        <button class="nav-pill" onclick="estTab('uniforme', this)">👔 Uniforme (Mi Kit)</button>
        <button class="nav-pill" onclick="estTab('avisos', this)">📢 Avisos</button>
        <button class="nav-pill" onclick="estTab('recursos', this)">📚 Cuadernillos MEC</button>
      </div>
    </div>

    <div id="est_inicio" class="est-sec card"></div>
    <div id="est_tareas" class="est-sec card hidden"></div>
    <div id="est_notas" class="est-sec card hidden"></div>
    <div id="est_asistencia" class="est-sec card hidden"></div>
    <div id="est_uniforme" class="est-sec card hidden"></div>
    <div id="est_avisos" class="est-sec card hidden"></div>
    <div id="est_recursos" class="est-sec card hidden"></div>
  `;

  renderDatosFamilia(data, "est");
}

function estTab(sec, btn) {
  document.querySelectorAll(".est-sec").forEach(el => el.classList.add("hidden"));
  document.getElementById("est_" + sec).classList.remove("hidden");
  btn.parentElement.querySelectorAll(".nav-pill").forEach(p => p.classList.remove("active"));
  btn.classList.add("active");
}

// ==================== 4. PORTAL PADRES / ENCARGADOS ====================
function iniciarPortalEncargado(data) {
  const cont = document.getElementById("portalEncargado");
  const al = data.alumno;

  cont.innerHTML = `
    <div class="card">
      <h3 style="margin:0;">👨‍👩‍👧 Portal de Familias</h3>
      <small style="color:var(--muted);">Estudiante: <strong>${al.Apellidos_Nombres}</strong> (${al.Grado_Curso} "${al.Seccion}" - ${al.Turno})</small>
      <div class="nav-pills" style="margin-top:12px;">
        <button class="nav-pill active" onclick="padTab('inicio', this)">🏠 Inicio</button>
        <button class="nav-pill" onclick="padTab('avisos', this)">📢 Avisos Escuela</button>
        <button class="nav-pill" onclick="padTab('tareas', this)">📝 Tareas (Lectura)</button>
        <button class="nav-pill" onclick="padTab('asistencia', this)">📅 Asistencia</button>
        <button class="nav-pill" onclick="padTab('notas', this)">📊 Calificaciones</button>
        <button class="nav-pill" onclick="padTab('informes', this)">📄 Informes</button>
        <button class="nav-pill" onclick="padTab('uniforme', this)">👔 Uniforme y Aporte</button>
        <button class="nav-pill" onclick="padTab('recursos', this)">📚 Cuadernillos MEC</button>
        <button class="nav-pill" onclick="padTab('mensajes', this)">💬 Mensajes Docente</button>
      </div>
    </div>

    <div id="pad_inicio" class="pad-sec card"></div>
    <div id="pad_avisos" class="pad-sec card hidden"></div>
    <div id="pad_tareas" class="pad-sec card hidden"></div>
    <div id="pad_asistencia" class="pad-sec card hidden"></div>
    <div id="pad_notas" class="pad-sec card hidden"></div>
    <div id="pad_informes" class="pad-sec card hidden"></div>
    <div id="pad_uniforme" class="pad-sec card hidden"></div>
    <div id="pad_recursos" class="pad-sec card hidden"></div>
    <div id="pad_mensajes" class="pad-sec card hidden"></div>
  `;

  renderDatosFamilia(data, "pad");
}

function padTab(sec, btn) {
  document.querySelectorAll(".pad-sec").forEach(el => el.classList.add("hidden"));
  document.getElementById("pad_" + sec).classList.remove("hidden");
  btn.parentElement.querySelectorAll(".nav-pill").forEach(p => p.classList.remove("active"));
  btn.classList.add("active");
}

// RENDERIZADO COMPARTIDO CON CONTROL DE SOLO LECTURA PARA PADRES
function renderDatosFamilia(data, pref) {
  const pendientes = data.tareas.filter(t => !data.entregas.some(e => e.ID_Tarea === t.ID_Tarea));
  const presentes = data.asistencia.filter(a => a.Estado === "P").length;
  const ausentes = data.asistencia.filter(a => a.Estado === "A").length;

  // 1. INICIO
  document.getElementById(`${pref}_inicio`).innerHTML = `
    <h4>Resumen General</h4>
    <div class="grid-2">
      <div class="stat-box"><strong>${pendientes.length}</strong><span>Tareas Pendientes</span></div>
      <div class="stat-box"><strong>${data.calificaciones.length}</strong><span>Evaluaciones Calificadas</span></div>
      <div class="stat-box"><strong>${presentes}</strong><span>Asistencias (P)</span></div>
      <div class="stat-box"><strong>${ausentes}</strong><span>Ausencias (A)</span></div>
    </div>
  `;

  // 2. TAREAS (INTERACTIVAS PARA ESTUDIANTE / SOLO LECTURA PARA PADRES)
  const boxTareas = document.getElementById(`${pref}_tareas`);
  boxTareas.innerHTML = `<h4>${pref === "est" ? "Mis Tareas (Grado y Turno)" : "Seguimiento de Tareas (Solo Lectura)"}</h4>` +
    (data.tareas.map((t, idx) => {
      const entrega = data.entregas.find(e => e.ID_Tarea === t.ID_Tarea);
      return `
        <div class="card" style="border:1px solid var(--border);">
          <div style="display:flex; justify-content:space-between;">
            <strong>${t.Materia}: ${t.Titulo}</strong>
            <span class="badge ${entrega ? 'ok' : 'warn'}">${entrega ? `Entregado (${entrega.Puntaje_Obtenido}/${t.Total_Puntos} pts)` : `Vence: ${t.Fecha_Vencimiento}`}</span>
          </div>
          <small style="color:var(--muted);">Modalidad: ${t.Tipo_Tarea} | Puntaje Total: ${t.Total_Puntos} pts</small>
          ${pref === "est" && !entrega ? `<div id="resolver_box_${idx}" style="margin-top:10px;">${renderFormularioResolverTarea(t, idx)}</div>` : ""}
        </div>
      `;
    }).join("") || "<small>No hay tareas asignadas actualmente.</small>");

  // 3. NOTAS / BOLETÍN
  const mapaNotas = {};
  data.calificaciones.forEach(n => mapaNotas[n.ID_Eval] = n);
  document.getElementById(`${pref}_notas`).innerHTML = `<h4>Boletín de Calificaciones por Materia</h4>` +
    (data.evaluaciones.map(ev => {
      const n = mapaNotas[ev.ID_Eval];
      return `
        <div class="row-item">
          <div><strong>${ev.Materia}</strong><br/><small>${ev.Titulo_Actividad} (Etapa ${ev.Etapa})</small></div>
          <strong>${n ? `${n.Puntos_Logrados} / ${ev.Total_Puntos} pts` : `Pendiente (${ev.Total_Puntos} pts)`}</strong>
        </div>
      `;
    }).join("") || "<small>Aún no se registran evaluaciones.</small>");

  // 4. ASISTENCIA
  document.getElementById(`${pref}_asistencia`).innerHTML = `<h4>Registro de Asistencia</h4>` +
    (data.asistencia.slice().reverse().map(a => `
      <div class="row-item">
        <span>${String(a.Fecha).split("T")[0]} ${a.Observacion ? `(${a.Observacion})` : ""}</span>
        <span class="badge ${a.Estado === 'P' ? 'ok' : (a.Estado === 'A' ? 'err' : 'warn')}">${a.Estado}</span>
      </div>
    `).join("") || "<small>Sin registros de asistencia.</small>");

  // 5. UNIFORME Y APORTE VOLUNTARIO
  document.getElementById(`${pref}_uniforme`).innerHTML = `<h4>${pref === "est" ? "Control de Uniforme (Mi Kit)" : "Uniforme y Aporte Voluntario (Solo Lectura)"}</h4>` +
    (data.uniformeAporte.slice().reverse().map(u => `
      <div class="row-item">
        <span>Fecha: ${String(u.Fecha).split("T")[0]}</span>
        <div>
          <span class="badge ${u.Uniforme_Estado === 'Completo' ? 'ok' : 'warn'}">Uniforme: ${u.Uniforme_Estado}</span>
          ${pref === "pad" ? `<span class="badge info">Aporte: ${u.Aporte_Estado}</span>` : ""}
        </div>
      </div>
    `).join("") || "<small>Sin registros cargados.</small>");

  // 6. AVISOS
  document.getElementById(`${pref}_avisos`).innerHTML = `<h4>Comunicados y Avisos</h4>` +
    (data.comunicados.slice().reverse().map(c => `
      <div class="row-item">
        <div><strong>${c.Titulo}</strong> <small>(${c.Fecha} - ${c.Autor})</small><p style="margin:4px 0;">${c.Mensaje}</p></div>
      </div>
    `).join("") || "<small>No hay avisos nuevos.</small>");

  // 7. RECURSOS Y CUADERNILLOS MEC
  document.getElementById(`${pref}_recursos`).innerHTML = `<h4>Cuadernillos del MEC y Materiales de Apoyo</h4>` +
    (data.recursos.map(r => `
      <div class="row-item">
        <div><strong>${r.Titulo}</strong> <small>(${r.Materia})</small></div>
        <a href="${r.URL_Enlace}" target="_blank"><button class="small secondary">Abrir Material</button></a>
      </div>
    `).join("") || "<small>No hay materiales publicados para este grado.</small>");

  // 8 y 9. MÓDULOS EXCLUSIVOS DE PADRES (INFORMES TRIMESTRALES Y MENSAJES)
  if (pref === "pad") {
    document.getElementById("pad_informes").innerHTML = `<h4>Informes Trimestrales (Solo Lectura)</h4>` +
      (data.informes.map(inf => `
        <div class="card" style="background:#F8FAFC;">
          <strong>${inf.Materia} — ${inf.Etapa_Trimestre}</strong>
          <p style="margin:6px 0 0; font-size:0.9rem;">${inf.Texto_Informe}</p>
        </div>
      `).join("") || "<small>Aún no hay informes trimestrales emitidos.</small>");

    const docsUnicos = [...new Map(data.docentesCurso.map(d => [d.CI_Docente, d])).values()];
    document.getElementById("pad_mensajes").innerHTML = `
      <h4>Canal Directo con el Docente</h4>
      <label>Seleccione Docente / Materia</label>
      <select id="padDestDocente">
        ${docsUnicos.map(d => `<option value="${d.CI_Docente}">${d.Materia} (CI Doc: ${d.CI_Docente})</option>`).join("")}
      </select>
      <label>Consulta o Mensaje</label>
      <textarea id="padMsgTexto" rows="2" placeholder="Escriba su consulta para el docente..."></textarea>
      <button onclick="padEnviarMensaje()">Enviar Mensaje al Docente</button>
      <div style="margin-top:14px;">
        ${data.mensajes.slice().reverse().map(m => `
          <div class="row-item">
            <div><strong>${m.Remitente_Nombre}</strong> <small>(${m.Fecha_Hora})</small><br/><span>${m.Texto}</span></div>
          </div>
        `).join("")}
      </div>
    `;
  }
}

// RESOLUCIÓN DE TAREAS EN LÍNEA (ESTUDIANTE)
function renderFormularioResolverTarea(tarea, idx) {
  let dataConsigna = {};
  try { dataConsigna = JSON.parse(tarea.Consigna_Preguntas_JSON || "{}"); } catch (e) {}

  if (tarea.Tipo_Tarea === "CUADERNO") {
    return `
      <p style="background:#F8FAFC; padding:10px; border-radius:8px;">${dataConsigna.consigna || ""}</p>
      <label>Subir Foto de la Tarea del Cuaderno</label>
      <input type="file" id="foto_tar_${idx}" accept="image/*" />
      <button onclick="estEnviarTareaCuaderno('${tarea.ID_Tarea}', ${idx})">Enviar Tarea con Foto</button>
    `;
  }

  const preguntas = dataConsigna.preguntas || [];
  return preguntas.map((p, pIdx) => `
    <div style="margin-bottom:10px; padding:8px; background:#F8FAFC; border-radius:8px;">
      <strong>${pIdx + 1}. ${p.enunciado}</strong> <small>(${p.pts} pts)</small>
      <input type="text" id="resp_${idx}_${pIdx}" placeholder="${p.opciones && p.opciones.length ? 'Opciones: ' + p.opciones.join(' / ') : 'Escriba su respuesta...'}" style="margin-top:6px;" />
    </div>
  `).join("") + `<button class="success" onclick="estEnviarTareaInteractiva('${tarea.ID_Tarea}', ${idx})">Finalizar y Autocalificar</button>`;
}

async function estEnviarTareaInteractiva(idTarea, idx) {
  const tarea = APP.sesion.tareas[idx];
  const preguntas = JSON.parse(tarea.Consigna_Preguntas_JSON).preguntas || [];
  let puntaje = 0;
  const respuestas = {};

  preguntas.forEach((p, pIdx) => {
    const r = (document.getElementById(`resp_${idx}_${pIdx}`).value || "").trim();
    respuestas[p.id] = r;
    if (r.toLowerCase() === String(p.correcta).trim().toLowerCase()) {
      puntaje += Number(p.pts);
    }
  });

  await apiPostEscuela({
    action: "entregarTarea",
    id_tarea: idTarea,
    ci_alumno: APP.sesion.alumno.CI_Alumno,
    respuestas,
    puntaje_obtenido: puntaje,
    estado_revision: "AUTOCORREGIDO"
  });
  alert(`¡Tarea enviada! Puntaje obtenido automáticamente: ${puntaje} / ${tarea.Total_Puntos} pts.`);
  iniciarSesion(); // Recarga los datos actualizados
}

async function estEnviarTareaCuaderno(idTarea, idx) {
  const fileInput = document.getElementById(`foto_tar_${idx}`);
  if (!fileInput.files || !fileInput.files[0]) return alert("Seleccione una foto de su cuaderno.");

  // Comprime la imagen en el navegador antes de enviarla para no ocupar espacio
  const dataUrlComprimida = await comprimirImagen(fileInput.files[0], 700, 0.65);
  await apiPostEscuela({
    action: "entregarTarea",
    id_tarea: idTarea,
    ci_alumno: APP.sesion.alumno.CI_Alumno,
    foto_url: dataUrlComprimida,
    puntaje_obtenido: 0,
    estado_revision: "PENDIENTE_REVISION"
  });
  alert("Foto de tarea enviada al docente.");
  iniciarSesion();
}

function comprimirImagen(file, maxWidth, quality) {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = e => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function padEnviarMensaje() {
  const texto = document.getElementById("padMsgTexto").value.trim();
  if (!texto) return alert("Escriba un mensaje.");
  await apiPostEscuela({
    action: "enviarMensaje",
    ci_alumno: APP.sesion.alumno.CI_Alumno,
    remitente_rol: "ENCARGADO",
    remitente_nombre: APP.sesion.alumno.Nombre_Encargado || "Encargado",
    destinatario_ci: document.getElementById("padDestDocente").value,
    texto
  });
  alert("Mensaje enviado al docente.");
  iniciarSesion();
}