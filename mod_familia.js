/**
 * PORTALES DE ESTUDIANTES (7 MÓDULOS) Y PADRES / ENCARGADOS (9 MÓDULOS)
 */

function iniciarModuloFamilia(rol, data) {
  const esPadre = (rol === "ENCARGADO");
  const items = esPadre ? [
    { id: "inicio", ic: "🏠", label: "Inicio", sub: "Resumen de mi hijo/a" },
    { id: "avisos", ic: "📢", label: "Avisos escuela", sub: "Comunicados" },
    { id: "tareas", ic: "✨", label: "Tareas", sub: "Solo lectura" },
    { id: "asistencia", ic: "✅", label: "Asistencia", sub: "Solo lectura" },
    { id: "notas", ic: "📊", label: "Calificaciones", sub: "Solo lectura" },
    { id: "informes", ic: "📄", label: "Informes", sub: "Trimestrales" },
    { id: "uniforme", ic: "👕", label: "Uniforme y Aporte", sub: "Solo lectura" },
    { id: "recursos", ic: "📚", label: "Cuadernillos MEC", sub: "Solo lectura" },
    { id: "mensajes", ic: "✉️", label: "Mensajes", sub: "Escribir al docente" }
  ] : [
    { id: "inicio", ic: "🏠", label: "Inicio", sub: "Mi progreso" },
    { id: "tareas", ic: "✨", label: "Mis tareas", sub: "Resolver y subir foto" },
    { id: "notas", ic: "📊", label: "Mis notas", sub: "Boletín" },
    { id: "asistencia", ic: "✅", label: "Mi asistencia", sub: "Registro mensual" },
    { id: "uniforme", ic: "👕", label: "Uniforme (Mi kit)", sub: "Mi registro" },
    { id: "avisos", ic: "📢", label: "Avisos", sub: "De mis docentes" },
    { id: "recursos", ic: "📚", label: "Cuadernillos MEC", sub: "Material de estudio" }
  ];

  construirNavegacion(items, sec => renderVistaFamilia(sec, esPadre, data));
  renderVistaFamilia("inicio", esPadre, data);
}

function renderVistaFamilia(sec, esPadre, data) {
  const c = document.getElementById("appContent");
  const al = data.alumno;
  const pendientes = data.tareas.filter(t => !data.entregas.some(e => e.ID_Tarea === t.ID_Tarea));
  const presentes = data.asistencia.filter(a => a.Estado === "P").length;

  const bannerHeader = `
    <div style="background:linear-gradient(135deg,${esPadre ? '#166534,#059669' : '#0F2A54,#1D4ED8'});color:white;border-radius:16px;padding:16px;margin-bottom:14px">
      <b style="font-size:17px">${esPadre ? '👨‍👩‍👧 ' + al.Apellidos_Nombres : '🎒 ¡Hola, ' + al.Apellidos_Nombres + '!'}</b><br/>
      <span style="font-size:12.5px;opacity:0.9">${al.Grado_Curso} "${al.Seccion}" — Turno ${al.Turno} ${esPadre ? '· Modo Solo Lectura' : ''}</span>
    </div>
  `;

  if (sec === "inicio") {
    c.innerHTML = bannerHeader + `
      <div class="kpis">
        <div class="kpi amber"><span>Tareas Pendientes</span><b>${pendientes.length}</b><small>De ${data.tareas.length} asignadas</small></div>
        <div class="kpi green"><span>Calificaciones</span><b>${data.calificaciones.length}</b><small>Evaluaciones cargadas</small></div>
        <div class="kpi blue"><span>Asistencias (P)</span><b>${presentes}</b><small>De ${data.asistencia.length} días</small></div>
        <div class="kpi navy"><span>Avisos</span><b>${data.comunicados.length}</b><small>Vigentes</small></div>
      </div>
    `;
  }

  if (sec === "tareas") {
    c.innerHTML = bannerHeader + `
      <div class="card">
        <div class="card-title">✨ ${esPadre ? "Seguimiento de tareas (Solo lectura)" : "Mis tareas"}</div>
        ${data.tareas.map((t, idx) => {
          const ent = data.entregas.find(e => e.ID_Tarea === t.ID_Tarea);
          return `
            <div class="quiz-card">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
                <b>${t.Materia}: ${t.Titulo}</b>
                <span class="pill ${ent ? 'pill-green' : 'pill-amber'}">${ent ? `Entregado (${ent.Puntaje_Obtenido}/${t.Total_Puntos} pts)` : `Vence: ${t.Fecha_Vencimiento}`}</span>
              </div>
              <small style="color:var(--muted)">Modalidad: ${t.Tipo_Tarea} · Puntaje: ${t.Total_Puntos} pts</small>
              ${!esPadre && !ent ? `<div style="margin-top:10px">${renderFormResolver(t, idx)}</div>` : ""}
            </div>
          `;
        }).join("") || "<small>No hay tareas asignadas.</small>"}
      </div>
    `;
  }

  if (sec === "notas") {
    const mapa = {};
    data.calificaciones.forEach(n => mapa[n.ID_Eval] = n);
    c.innerHTML = bannerHeader + `
      <div class="card">
        <div class="card-title">📊 Boletín de calificaciones</div>
        ${data.evaluaciones.map(ev => {
          const n = mapa[ev.ID_Eval];
          return `<div class="list-item"><div style="flex:1"><b>${ev.Materia}</b><br><small>${ev.Titulo_Actividad} (Etapa ${ev.Etapa})</small></div><b>${n ? `${n.Puntos_Logrados} / ${ev.Total_Puntos} pts` : `Pendiente (${ev.Total_Puntos} pts)`}</b></div>`;
        }).join("") || "<small>Sin evaluaciones registradas.</small>"}
      </div>
    `;
  }

  if (sec === "asistencia") {
    c.innerHTML = bannerHeader + `
      <div class="card">
        <div class="card-title">✅ Registro de asistencia</div>
        ${data.asistencia.slice().reverse().map(a => `
          <div class="list-item"><div style="flex:1">${String(a.Fecha).split("T")[0]}</div><span class="pill ${a.Estado === 'P' ? 'pill-green' : (a.Estado === 'A' ? 'pill-red' : 'pill-amber')}">${a.Estado}</span></div>
        `).join("") || "<small>Sin registros.</small>"}
      </div>
    `;
  }

  if (sec === "uniforme") {
    c.innerHTML = bannerHeader + `
      <div class="card">
        <div class="card-title">👕 ${esPadre ? "Uniforme y Aporte Voluntario (Solo lectura)" : "Control de Uniforme (Mi Kit)"}</div>
        ${data.uniforme.slice().reverse().map(u => `
          <div class="list-item"><div style="flex:1">Uniforme · ${String(u.Fecha).split("T")[0]}</div><span class="pill ${u.Estado_Uniforme === 'Completo' ? 'pill-green' : 'pill-amber'}">${u.Estado_Uniforme}</span></div>
        `).join("") || "<small>Sin registros de uniforme.</small>"}
        ${esPadre ? `<h4 style="margin-top:14px">🤝 Aporte voluntario</h4>` + (data.aporte.map(ap => `
          <div class="list-item"><div style="flex:1">${String(ap.Fecha).split("T")[0]}</div><span class="pill pill-blue">${ap.Estado_Aporte}</span></div>
        `).join("") || "<small>Sin registros de aporte.</small>") : ""}
      </div>
    `;
  }

  if (sec === "informes") {
    c.innerHTML = bannerHeader + `
      <div class="card">
        <div class="card-title">📄 Informes trimestrales</div>
        ${data.informes.map(inf => `<div class="list-item"><div><b>${inf.Materia} — ${inf.Etapa_Trimestre}</b><p style="margin-top:4px;font-size:13px">${inf.Texto_Informe}</p></div></div>`).join("") || "<small>Sin informes emitidos aún.</small>"}
      </div>
    `;
  }

  if (sec === "avisos") {
    c.innerHTML = bannerHeader + `
      <div class="card">
        <div class="card-title">📢 Comunicados y avisos</div>
        ${data.comunicados.slice().reverse().map(av => `<div class="list-item"><div><b>${av.Titulo}</b> <small>(${av.Fecha})</small><p style="margin-top:4px;font-size:13px">${av.Mensaje}</p></div></div>`).join("") || "<small>Sin avisos nuevos.</small>"}
      </div>
    `;
  }

  if (sec === "recursos") {
    c.innerHTML = bannerHeader + `
      <div class="card">
        <div class="card-title">📚 Cuadernillos del MEC y materiales</div>
        ${data.recursos.map(r => `<div class="list-item"><div style="flex:1"><b>${r.Titulo}</b><br><small>${r.Materia}</small></div><a href="${r.URL_Enlace}" target="_blank" class="btn btn-primary">Abrir ↗</a></div>`).join("") || "<small>Sin cuadernillos publicados para este grado.</small>"}
      </div>
    `;
  }

  if (sec === "mensajes" && esPadre) {
    const docs = [...new Map(data.docentesCurso.map(d => [d.CI_Docente, d])).values()];
    c.innerHTML = bannerHeader + `
      <div class="card">
        <div class="card-title">✉️ Canal directo con el docente</div>
        <select id="padDocDest" class="select" style="margin-bottom:8px">${docs.map(d => `<option value="${d.CI_Docente}">${d.Materia} (Docente CI: ${d.CI_Docente})</option>`).join("")}</select>
        <textarea id="padMsgTxt" class="textarea" placeholder="Escriba su consulta para el docente..." style="margin-bottom:8px"></textarea>
        <button class="btn btn-primary" onclick="padEnviarMsg()">📤 Enviar consulta</button>
        <div style="margin-top:14px">
          ${data.mensajes.slice().reverse().map(m => `<div class="list-item"><div><b>${m.Remitente_Nombre}</b> <small>(${m.Fecha_Hora})</small><br>${m.Texto}</div></div>`).join("")}
        </div>
      </div>
    `;
  }
}

function renderFormResolver(t, idx) {
  let obj = {};
  try { obj = JSON.parse(t.Consigna_Preguntas_JSON || "{}"); } catch (e) {}
  if (t.Tipo_Tarea === "CUADERNO") {
    return `
      <p style="background:#F8FAFC;padding:10px;border-radius:8px;font-size:13px">${obj.consigna || ""}</p>
      <input type="file" id="foto_tar_${idx}" accept="image/*" class="input" style="margin:8px 0">
      <button class="btn btn-primary" onclick="estSubirCuaderno('${t.ID_Tarea}',${idx})">📸 Subir foto a Drive</button>
    `;
  }
  const pregs = obj.preguntas || [];
  return pregs.map((p, pIdx) => `
    <div style="margin-bottom:8px;padding:8px;background:#F8FAFC;border-radius:8px">
      <b style="font-size:13px">${pIdx + 1}. ${p.enunciado}</b> <small>(${p.pts} pts)</small>
      <input type="text" id="resp_${idx}_${pIdx}" class="input" placeholder="${p.opciones && p.opciones.length ? 'Opciones: ' + p.opciones.join(' / ') : 'Tu respuesta...'}" style="margin-top:4px">
    </div>
  `).join("") + `<button class="btn btn-success" onclick="estEnviarInteractiva('${t.ID_Tarea}',${idx})">✅ Enviar y autocalificar</button>`;
}

async function estEnviarInteractiva(idTarea, idx) {
  const t = APP.sesion.tareas[idx];
  const pregs = JSON.parse(t.Consigna_Preguntas_JSON).preguntas || [];
  let pts = 0;
  const resps = {};
  pregs.forEach((p, pIdx) => {
    const r = (document.getElementById(`resp_${idx}_${pIdx}`).value || "").trim();
    resps[p.id] = r;
    if (r.toLowerCase() === String(p.correcta).trim().toLowerCase()) pts += Number(p.pts);
  });
  await apiPostEscuela({
    action: "entregarTarea", id_tarea: idTarea, ci_alumno: APP.sesion.alumno.CI_Alumno,
    respuestas: resps, puntaje_obtenido: pts, estado_revision: "AUTOCORREGIDO"
  });
  toast(`🎉 Puntaje obtenido: ${pts} / ${t.Total_Puntos} pts`);
  recargarDatosApp();
}

async function estSubirCuaderno(idTarea, idx) {
  const inp = document.getElementById(`foto_tar_${idx}`);
  if (!inp.files || !inp.files[0]) return toast("Seleccione una foto.");
  toast("⏳ Subiendo foto a Google Drive...");
  const reader = new FileReader();
  reader.onload = async e => {
    await apiPostEscuela({
      action: "entregarTarea", id_tarea: idTarea, ci_alumno: APP.sesion.alumno.CI_Alumno,
      foto_url: e.target.result, puntaje_obtenido: 0, estado_revision: "PENDIENTE_REVISION"
    });
    toast("✅ Foto guardada en Drive");
    recargarDatosApp();
  };
  reader.readAsDataURL(inp.files[0]);
}

async function padEnviarMsg() {
  const texto = document.getElementById("padMsgTxt").value.trim();
  if (!texto) return toast("Escriba un mensaje.");
  await apiPostEscuela({
    action: "enviarMensaje", ci_alumno: APP.sesion.alumno.CI_Alumno,
    remitente_rol: "ENCARGADO", remitente_nombre: APP.sesion.alumno.Nombre_Encargado || "Encargado",
    destinatario_ci: document.getElementById("padDocDest").value, texto
  });
  toast("📤 Consulta enviada");
  recargarDatosApp();
}
