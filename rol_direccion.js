/**
 * PORTAL DIRECCIÓN (ADMIN) - 10 MÓDULOS COMPLETOS
 */

function iniciarPortalDireccion(data) {
  const cont = document.getElementById("portalDireccion");
  const admin = data.adminData || { docentes: [], alumnos: [], movimientos: [], todasMaterias: [], todosComunicados: [], todasTareas: [] };

  cont.innerHTML = `
    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <h3 style="margin:0;">🏛️ Panel de Dirección</h3>
          <small style="color:var(--muted);">${data.usuario.nombre}</small>
        </div>
        <span class="badge info">ADMIN</span>
      </div>
      <div class="nav-pills" style="margin-top:12px;">
        <button class="nav-pill active" onclick="dirTab('panel', this)">📊 Panel General</button>
        <button class="nav-pill" onclick="dirTab('comDoc', this)">📢 Circulares Docentes</button>
        <button class="nav-pill" onclick="dirTab('comFam', this)">👨‍👩‍👧 Avisos Familias</button>
        <button class="nav-pill" onclick="dirTab('alumnos', this)">🎓 Alumnos</button>
        <button class="nav-pill" onclick="dirTab('movimientos', this)">🔄 Altas/Bajas</button>
        <button class="nav-pill" onclick="dirTab('docentes', this)">👩‍🏫 Quién Dicta Qué</button>
        <button class="nav-pill" onclick="dirTab('cursos', this)">📚 Cursos y Planillas</button>
        <button class="nav-pill" onclick="dirTab('contenido', this)">🗂️ Contenido</button>
        <button class="nav-pill" onclick="dirTab('reportes', this)">📥 Reportes MEC</button>
        <button class="nav-pill" onclick="dirTab('diagnostico', this)">🩺 Autodiagnóstico</button>
      </div>
    </div>

    <!-- 1. PANEL GENERAL -->
    <div id="dir_panel" class="dir-sec card">
      <h4>Vista Integral de la Institución</h4>
      <div class="grid-2" id="dirStats"></div>
      <h4 style="margin-top:16px;">Cursos, Turnos y Secciones Activas</h4>
      <div id="dirResumenCursos"></div>
    </div>

    <!-- 2. COMUNICADOS A DOCENTES (CON ACUSE DE LECTURA) -->
    <div id="dir_comDoc" class="dir-sec card hidden">
      <h4>Enviar Circular Interna a Docentes</h4>
      <label>Título de la Circular</label>
      <input type="text" id="dirTitDoc" placeholder="Ej: Reunión de Consejo de Profesores" />
      <label>Mensaje / Disposición</label>
      <textarea id="dirMsgDoc" rows="3" placeholder="Escriba el comunicado..."></textarea>
      <button onclick="dirEnviarAviso('DOCENTES')">Publicar Circular y Notificar</button>

      <h4 style="margin-top:18px;">Historial y Acuse de Lectura</h4>
      <div id="dirListaAcuses"></div>
    </div>

    <!-- 3. AVISOS A FAMILIAS -->
    <div id="dir_comFam" class="dir-sec card hidden">
      <h4>Publicar Comunicado General para Familias</h4>
      <div class="grid-2">
        <div>
          <label>Grado / Curso Destino</label>
          <select id="dirGradoFam"><option value="TODOS">Todos los Grados/Cursos</option></select>
        </div>
        <div>
          <label>Turno</label>
          <select id="dirTurnoFam"><option value="TODOS">Todos los Turnos</option></select>
        </div>
      </div>
      <label>Título del Aviso</label>
      <input type="text" id="dirTitFam" placeholder="Ej: Acto Cultural / Entrega de Libretas" />
      <label>Contenido del Comunicado</label>
      <textarea id="dirMsgFam" rows="3"></textarea>
      <button onclick="dirEnviarAviso('FAMILIAS')">Publicar Aviso a Familias</button>
    </div>

    <!-- 4. ALUMNOS (CARGAR / EXPORTAR) -->
    <div id="dir_alumnos" class="dir-sec card hidden">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <h4>Padrón General de Estudiantes</h4>
        <button class="small success" onclick="dirExportarAlumnos()">📥 Exportar Excel</button>
      </div>
      <input type="text" id="dirBuscarAlumno" placeholder="Buscar por nombre o cédula..." onkeyup="dirFiltrarAlumnos()" />
      <div id="dirTablaAlumnos" style="margin-top:10px; overflow-x:auto;"></div>
    </div>

    <!-- 5. MOVIMIENTOS (ALTAS Y BAJAS) -->
    <div id="dir_movimientos" class="dir-sec card hidden">
      <h4>Registrar Alta, Traslado o Baja de Estudiante</h4>
      <div class="grid-2">
        <div>
          <label>Tipo de Movimiento</label>
          <select id="movTipo">
            <option value="ALTA_INGRESO">Alta / Nuevo Ingreso</option>
            <option value="TRASLADO">Traslado a otra institución</option>
            <option value="BAJA_RETIRO">Baja / Retiro</option>
          </select>
        </div>
        <div>
          <label>CI del Estudiante (sin puntos)</label>
          <input type="number" id="movCi" />
        </div>
      </div>
      <label>Apellidos y Nombres</label>
      <input type="text" id="movNombre" placeholder="Ej: Pérez Gómez, Ana María" />
      <div class="grid-2">
        <div><label>Grado / Curso</label><input type="text" id="movGrado" placeholder="Ej: 9.º Grado" /></div>
        <div><label>Sección</label><input type="text" id="movSeccion" value="A" /></div>
        <div><label>Turno</label><input type="text" id="movTurno" value="Mañana" /></div>
        <div><label>CI Encargado</label><input type="number" id="movCiEnc" /></div>
        <div><label>Nombre Encargado</label><input type="text" id="movNomEnc" /></div>
        <div><label>WhatsApp Encargado (595...)</label><input type="text" id="movWsp" placeholder="595981..." /></div>
      </div>
      <label>Observación / Motivo</label>
      <input type="text" id="movObs" />
      <button onclick="dirGuardarMovimiento()">Guardar Movimiento en Padrón</button>

      <h4 style="margin-top:18px;">Historial de Movimientos</h4>
      <div id="dirListaMovimientos"></div>
    </div>

    <!-- 6. DOCENTES (QUIÉN DICTA QUÉ) -->
    <div id="dir_docentes" class="dir-sec card hidden">
      <h4>Asignación de Docentes por Curso y Materia</h4>
      <div class="grid-2">
        <div>
          <label>Docente</label>
          <select id="asigDocente"></select>
        </div>
        <div>
          <label>Nivel</label>
          <select id="asigNivel">
            <option value="INICIAL">Nivel Inicial</option>
            <option value="EEB" selected>Escolar Básica (1.º a 9.º)</option>
            <option value="MEDIA">Nivel Medio (1.º a 3.º)</option>
          </select>
        </div>
        <div><label>Grado / Curso</label><input type="text" id="asigGrado" placeholder="Ej: 5.º Grado o 2.º Curso BTC" /></div>
        <div><label>Sección</label><input type="text" id="asigSeccion" value="A" /></div>
        <div><label>Turno</label><input type="text" id="asigTurno" value="Mañana" /></div>
        <div><label>Materia / Área</label><input type="text" id="asigMateria" placeholder="Ej: Matemática" /></div>
      </div>
      <button onclick="dirGuardarAsignacion()">Asignar Materia al Docente</button>
      <div id="dirListaAsignaciones" style="margin-top:14px;"></div>
    </div>

    <!-- 7. CURSOS Y PLANILLAS -->
    <div id="dir_cursos" class="dir-sec card hidden">
      <h4>Cursos Activos y Conexión con Google Sheets</h4>
      <p style="font-size:0.88rem; color:var(--muted);">
        Institución: <strong>${APP.escuela.nombre}</strong> (${APP.escuela.id})<br/>
        Rango de Grados Habilitado: <strong>${APP.escuela.rangoGrados}</strong> | Turnos: <strong>${APP.escuela.turnos.join(", ")}</strong>
      </p>
      <div id="dirTablaCursos"></div>
    </div>

    <!-- 8. CONTENIDO PUBLICADO (ARCHIVAR / RECUPERAR) -->
    <div id="dir_contenido" class="dir-sec card hidden">
      <h4>Control de Tareas y Comunicados Publicados</h4>
      <div id="dirListaContenido"></div>
    </div>

    <!-- 9. REPORTES (EXCEL MEC) -->
    <div id="dir_reportes" class="dir-sec card hidden">
      <h4>Generación de Planillas Compatibles con Formato MEC</h4>
      <p style="font-size:0.88rem; color:var(--muted);">Descargue el padrón de matriculación y nómina por grado/turno listo para importar o auditar en Excel.</p>
      <button onclick="dirExportarAlumnos()">📥 Descargar Nómina General de Alumnos (Excel CSV)</button>
      <button class="secondary" onclick="dirExportarDocentes()">📥 Descargar Plantel Docente y Cátedras (Excel CSV)</button>
    </div>

    <!-- 10. AUTODIAGNÓSTICO -->
    <div id="dir_diagnostico" class="dir-sec card hidden">
      <h4>Autodiagnóstico de Conectividad y Planillas</h4>
      <p style="font-size:0.88rem; color:var(--muted);">Verifica en tiempo real la respuesta de la API Maestra y de la base de datos de esta institución.</p>
      <button onclick="dirEjecutarDiagnostico()">🩺 Ejecutar Prueba del Sistema</button>
      <div id="dirResultadoDiag" style="margin-top:12px;"></div>
    </div>
  `;

  renderDireccionDatos(admin);
}

function dirTab(sec, btn) {
  document.querySelectorAll(".dir-sec").forEach(el => el.classList.add("hidden"));
  document.getElementById("dir_" + sec).classList.remove("hidden");
  btn.parentElement.querySelectorAll(".nav-pill").forEach(p => p.classList.remove("active"));
  btn.classList.add("active");
}

function renderDireccionDatos(admin) {
  const activos = admin.alumnos.filter(a => String(a.Estado).toUpperCase() === "ACTIVO");
  const cursosUnicos = [...new Set(admin.todasMaterias.map(m => `${m.Grado_Curso} "${m.Seccion}" (${m.Turno})`))];

  // 1. Stats Panel General
  document.getElementById("dirStats").innerHTML = `
    <div class="stat-box"><strong>${activos.length}</strong><span>Estudiantes Activos</span></div>
    <div class="stat-box"><strong>${admin.docentes.length}</strong><span>Docentes Registrados</span></div>
    <div class="stat-box"><strong>${cursosUnicos.length}</strong><span>Cursos / Secciones</span></div>
    <div class="stat-box"><strong>${admin.todasMaterias.length}</strong><span>Cátedras / Áreas</span></div>
  `;

  document.getElementById("dirResumenCursos").innerHTML = cursosUnicos.map(c => {
    const cant = activos.filter(a => `${a.Grado_Curso} "${a.Seccion}" (${a.Turno})` === c).length;
    return `<div class="row-item"><strong>${c}</strong><span class="badge ok">${cant} alumnos</span></div>`;
  }).join("") || "<small>Sin cursos configurados aún.</small>";

  // Selectores de grados y turnos
  const gradosSet = [...new Set(admin.todasMaterias.map(m => m.Grado_Curso))];
  const selGrado = document.getElementById("dirGradoFam");
  gradosSet.forEach(g => selGrado.innerHTML += `<option value="${g}">${g}</option>`);
  const selTurno = document.getElementById("dirTurnoFam");
  APP.escuela.turnos.forEach(t => selTurno.innerHTML += `<option value="${t}">${t}</option>`);

  // 2. Acuses de lectura
  const circulares = admin.todosComunicados.filter(c => c.Destinatario_Rol === "DOCENTES" || c.Destinatario_Rol === "TODOS");
  document.getElementById("dirListaAcuses").innerHTML = circulares.slice().reverse().map(c => {
    let leidos = [];
    try { leidos = JSON.parse(c.Leido_Por_JSON || "[]"); } catch (e) {}
    return `
      <div class="row-item">
        <div>
          <strong>${c.Titulo}</strong> (${c.Fecha})<br/>
          <small style="color:var(--muted)">Leído por: ${leidos.length} docente(s) ${leidos.map(l => l.nombre).join(", ")}</small>
        </div>
        <span class="badge ${c.Estado === 'ACTIVO' ? 'ok' : 'warn'}">${c.Estado}</span>
      </div>
    `;
  }).join("") || "<small>No hay circulares enviadas.</small>";

  // 4. Tabla Alumnos
  window._dirAlumnosCache = admin.alumnos;
  dirFiltrarAlumnos();

  // 5. Movimientos
  document.getElementById("dirListaMovimientos").innerHTML = admin.movimientos.slice().reverse().map(m => `
    <div class="row-item">
      <div><strong>${m.Apellidos_Nombres}</strong> (CI: ${m.CI_Alumno})<br/><small>${m.Fecha} - ${m.Grado_Curso} (${m.Observacion})</small></div>
      <span class="badge info">${m.Tipo_Movimiento}</span>
    </div>
  `).join("") || "<small>Sin movimientos registrados.</small>";

  // 6. Docentes y Asignaciones
  const selDoc = document.getElementById("asigDocente");
  selDoc.innerHTML = admin.docentes.map(d => `<option value="${d.CI}">${d.Nombre_Completo} (CI: ${d.CI})</option>`).join("");
  document.getElementById("dirListaAsignaciones").innerHTML = admin.todasMaterias.map(m => `
    <div class="row-item">
      <span><strong>${m.Grado_Curso} "${m.Seccion}" (${m.Turno})</strong> - ${m.Materia}</span>
      <small>CI Doc: ${m.CI_Docente}</small>
    </div>
  `).join("");

  // 7. Cursos
  document.getElementById("dirTablaCursos").innerHTML = document.getElementById("dirResumenCursos").innerHTML;

  // 8. Contenido (Tareas y Comunicados)
  const itemsCont = [
    ...admin.todosComunicados.map(c => ({ hoja: "COMUNICADOS", id: c.ID_Aviso, titulo: "Aviso: " + c.Titulo, estado: c.Estado })),
    ...admin.todasTareas.map(t => ({ hoja: "TAREAS", id: t.ID_Tarea, titulo: "Tarea: " + t.Titulo + " (" + t.Grado_Curso + ")", estado: t.Estado }))
  ];
  document.getElementById("dirListaContenido").innerHTML = itemsCont.map(it => {
    const proxEstado = it.estado === "ACTIVO" ? "ARCHIVADO" : "ACTIVO";
    return `
      <div class="row-item">
        <span>${it.titulo} <span class="badge ${it.estado === 'ACTIVO' ? 'ok' : 'warn'}">${it.estado}</span></span>
        <button class="small secondary" onclick="dirCambiarEstado('${it.hoja}', '${it.id}', '${proxEstado}')">
          ${it.estado === "ACTIVO" ? "Archivar" : "Recuperar"}
        </button>
      </div>
    `;
  }).join("") || "<small>Sin publicaciones.</small>";
}

function dirFiltrarAlumnos() {
  const q = (document.getElementById("dirBuscarAlumno").value || "").toLowerCase();
  const lista = (window._dirAlumnosCache || []).filter(a =>
    String(a.Apellidos_Nombres).toLowerCase().includes(q) || String(a.CI_Alumno).includes(q)
  );
  document.getElementById("dirTablaAlumnos").innerHTML = `
    <table>
      <tr><th>CI</th><th>Estudiante</th><th>Curso</th><th>Turno</th><th>Encargado</th><th>Estado</th></tr>
      ${lista.map(a => `
        <tr>
          <td>${a.CI_Alumno}</td><td>${a.Apellidos_Nombres}</td>
          <td>${a.Grado_Curso} "${a.Seccion}"</td><td>${a.Turno}</td>
          <td>${a.Nombre_Encargado || ""}</td><td>${a.Estado}</td>
        </tr>
      `).join("")}
    </table>
  `;
}

async function dirEnviarAviso(rolDestino) {
  const titulo = document.getElementById(rolDestino === "DOCENTES" ? "dirTitDoc" : "dirTitFam").value.trim();
  const mensaje = document.getElementById(rolDestino === "DOCENTES" ? "dirMsgDoc" : "dirMsgFam").value.trim();
  if (!titulo || !mensaje) return alert("Complete título y mensaje.");

  const grado = rolDestino === "FAMILIAS" ? document.getElementById("dirGradoFam").value : "TODOS";
  const turno = rolDestino === "FAMILIAS" ? document.getElementById("dirTurnoFam").value : "TODOS";

  await apiPostEscuela({
    action: "publicarComunicado",
    destinatario_rol: rolDestino,
    grado, turno, titulo, mensaje,
    autor: "Dirección - " + APP.sesion.usuario.nombre
  });
  alert("Publicado correctamente.");
}

async function dirGuardarMovimiento() {
  const tipo = document.getElementById("movTipo").value;
  const ci = document.getElementById("movCi").value.trim();
  const nombre = document.getElementById("movNombre").value.trim();
  if (!ci || !nombre) return alert("Complete CI y Apellidos/Nombres.");

  const estadoAlumno = (tipo === "ALTA_INGRESO") ? "ACTIVO" : (tipo === "TRASLADO" ? "TRASLADADO" : "RETIRADO");
  await apiPostEscuela({
    action: "adminGuardarAlumno",
    ci_alumno: ci,
    apellidos_nombres: nombre,
    grado: document.getElementById("movGrado").value.trim(),
    seccion: document.getElementById("movSeccion").value.trim(),
    turno: document.getElementById("movTurno").value.trim(),
    nombre_encargado: document.getElementById("movNomEnc").value.trim(),
    ci_encargado: document.getElementById("movCiEnc").value.trim(),
    whatsapp: document.getElementById("movWsp").value.trim(),
    estado: estadoAlumno,
    registrar_movimiento: true,
    tipo_movimiento: tipo,
    observacion: document.getElementById("movObs").value.trim()
  });
  alert("Movimiento registrado en el padrón.");
}

async function dirGuardarAsignacion() {
  const materia = document.getElementById("asigMateria").value.trim();
  const grado = document.getElementById("asigGrado").value.trim();
  if (!materia || !grado) return alert("Complete Grado/Curso y Materia.");

  await apiPostEscuela({
    action: "adminGuardarAsignacion",
    nivel: document.getElementById("asigNivel").value,
    grado,
    seccion: document.getElementById("asigSeccion").value.trim(),
    turno: document.getElementById("asigTurno").value.trim(),
    materia,
    ci_docente: document.getElementById("asigDocente").value
  });
  alert("Asignación guardada.");
}

async function dirCambiarEstado(hoja, id, nuevoEstado) {
  await apiPostEscuela({ action: "adminCambiarEstadoContenido", hoja, id, nuevo_estado: nuevoEstado });
  alert("Estado actualizado a " + nuevoEstado);
}

function dirExportarAlumnos() {
  const filas = [["CI_Alumno", "Apellidos_Nombres", "Grado_Curso", "Seccion", "Turno", "Encargado", "CI_Encargado", "WhatsApp", "Estado"]];
  (APP.sesion.adminData.alumnos || []).forEach(a => {
    filas.push([a.CI_Alumno, a.Apellidos_Nombres, a.Grado_Curso, a.Seccion, a.Turno, a.Nombre_Encargado, a.CI_Encargado, a.WhatsApp_Encargado, a.Estado]);
  });
  descargarExcelCSV(`Nomina_MEC_${APP.escuela.id}.csv`, filas);
}

function dirExportarDocentes() {
  const filas = [["Grado_Curso", "Seccion", "Turno", "Materia", "CI_Docente"]];
  (APP.sesion.adminData.todasMaterias || []).forEach(m => {
    filas.push([m.Grado_Curso, m.Seccion, m.Turno, m.Materia, m.CI_Docente]);
  });
  descargarExcelCSV(`Catedras_Docentes_${APP.escuela.id}.csv`, filas);
}

async function dirEjecutarDiagnostico() {
  const out = document.getElementById("dirResultadoDiag");
  out.innerHTML = "Probando conexiones...";
  const t0 = performance.now();
  try {
    const res = await fetch(`${APP.escuela.urlScript}?action=ping`);
    const data = await res.json();
    const ms = Math.round(performance.now() - t0);
    out.innerHTML = `
      <div class="badge ok">✅ Sistema Operativo (${ms} ms)</div>
      <p style="font-size:0.88rem; margin-top:8px;">
        • API Maestra: Conectada (Estado: ${APP.escuela.estado})<br/>
        • Planilla Interna: ${data.mensaje} (${data.hojas_activas} pestañas verificadas)
      </p>
    `;
  } catch (e) {
    out.innerHTML = `<div class="badge err">❌ Error de conexión con la planilla de la escuela</div>`;
  }
}
