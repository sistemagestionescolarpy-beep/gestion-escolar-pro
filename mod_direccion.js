/**
 * PORTAL DIRECCIÓN (mod_direccion.js) - ARCHIVO COMPLETO
 * Incluye: Planillas Oficiales (multi-grado/turno), Docentes (por grado completo o
 * por materia oficial sin texto libre), Alumnos, Accesos de Familias,
 * Auditoría de Notas (LOG_CAMBIOS_NOTAS), Aporte ACE, Control de Uniforme,
 * Movimientos, Comunicados, Reportes MEC y Autodiagnóstico.
 */

window._dirMateriasOficialCache = null;

function iniciarModuloDireccion(data) {
  const items = [
    { id: "panel", ic: "📊", label: "Panel general", sub: "Vista integral" },
    { id: "cursos", ic: "📚", label: "Cursos y planillas", sub: "Vincular Google Sheets" },
    { id: "docentes", ic: "👩‍🏫", label: "Docentes", sub: "Plantel y cátedras" },
    { id: "alumnos", ic: "👥", label: "Alumnos", sub: "Padrón / exportar" },
    { id: "accesos", ic: "👁️", label: "Accesos familias", sub: "Ingresos a la app" },
    { id: "auditoriaNotas", ic: "🕵️", label: "Auditoría notas", sub: "Cambios por docente" },
    { id: "uniforme", ic: "👕", label: "Uniforme", sub: "Control diario (sin duplicar)" },
    { id: "aporte", ic: "🤝", label: "Aporte ACE", sub: "Cobro y control" },
    { id: "movimientos", ic: "🎓", label: "Movimientos", sub: "Altas y bajas" },
    { id: "comDoc", ic: "📢", label: "Comunicados docentes", sub: "Con acuse de lectura" },
    { id: "comFam", ic: "👨‍👩‍👧", label: "Avisos a familias", sub: "Comunicados generales" },
    { id: "contenido", ic: "🗂️", label: "Contenido publicado", sub: "Archivar / recuperar" },
    { id: "reportes", ic: "📈", label: "Reportes MEC", sub: "Exportar Excel" },
    { id: "diagnostico", ic: "🩺", label: "Autodiagnóstico", sub: "Probar sistema" }
  ];
  construirNavegacion(items, renderVistaDireccion);
  renderVistaDireccion("panel");
}

function renderVistaDireccion(sec) {
  const c = document.getElementById("appContent");
  const admin = APP.sesion.adminData || {
    docentes: [], alumnos: [], movimientos: [], todasMaterias: [],
    todosComunicados: [], todasTareas: [], planillasGrados: []
  };
  const activos = (admin.alumnos || []).filter(a => String(a.Estado).toUpperCase() === "ACTIVO");
  const cursosUnicos = [...new Set((admin.todasMaterias || []).map(m => `${m.Grado_Curso} "${m.Seccion}" (${m.Turno})`))];

  if (sec === "panel") {
    c.innerHTML = `
      <div class="kpis">
        <div class="kpi blue"><span>Estudiantes Activos</span><b>${activos.length}</b><small>Padrón vigente</small></div>
        <div class="kpi green"><span>Docentes</span><b>${(admin.docentes || []).length}</b><small>Plantel activo</small></div>
        <div class="kpi amber"><span>Cursos / Secciones</span><b>${cursosUnicos.length}</b><small>${(APP.escuela.turnos || []).join(" / ")}</small></div>
        <div class="kpi navy"><span>Planillas Oficiales</span><b>${(admin.planillasGrados || []).length}</b><small>Grados conectados</small></div>
      </div>
      <div class="card">
        <div class="card-title">📊 Vista integral de cursos, turnos y secciones</div>
        <div class="card-sub">Distribución de matrícula activa por sección</div>
        ${cursosUnicos.map(cur => {
          const cant = activos.filter(a => `${a.Grado_Curso} "${a.Seccion}" (${a.Turno})` === cur).length;
          return `<div class="list-item"><div class="avatar">🏫</div><div style="flex:1"><b>${cur}</b></div><span class="pill pill-green">${cant} alumnos</span></div>`;
        }).join("") || "<p style='color:var(--muted)'>Vaya a <b>Cursos y planillas</b> para vincular la planilla oficial de su primer grado.</p>"}
      </div>
    `;
  }

  if (sec === "auditoriaNotas") {
    c.innerHTML = `
      <div class="card" style="border-top:4px solid var(--navy)">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
          <div>
            <div class="card-title">🕵️ Auditoría de Modificaciones de Notas</div>
            <div class="card-sub" style="margin:0">Historial completo de todos los puntajes cargados o modificados por los docentes desde la app (<b>LOG_CAMBIOS_NOTAS</b>)</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-primary" onclick="dirCargarAuditoriaNotas()">🔄 Actualizar</button>
            <button class="btn btn-success" onclick="dirExportarAuditoriaNotasCSV()">📥 Exportar Excel</button>
          </div>
        </div>
        <input id="audBuscar" class="input" placeholder="🔍 Filtrar por docente, alumno, materia o columna..." onkeyup="dirRenderTablaAuditoriaNotas()" style="margin-bottom:10px">
        <div id="dirTablaAuditoriaWrap" class="table-wrap">
          <div style="padding:18px;text-align:center;color:var(--muted)">⏳ Consultando historial de modificaciones...</div>
        </div>
      </div>
    `;
    dirCargarAuditoriaNotas();
  }

  if (sec === "cursos") {
    const vinculos = admin.planillasGrados || [];
    c.innerHTML = `
      <div class="card">
        <div class="card-title">📚 Vincular Planilla Oficial de Grado (Todos los Ciclos y Niveles)</div>
        <div class="card-sub">Estira automáticamente la nómina de alumnos (filas 5–65) y detecta las materias propias de ese ciclo</div>
        <div class="grid2" style="margin-bottom:8px">
          <select id="pgNivel" class="select">
            <option value="INICIAL">Nivel Inicial (Pre-Jardín / Jardín / Preescolar)</option>
            <option value="EEB1">EEB — 1.º Ciclo (1.º, 2.º y 3.º Grado)</option>
            <option value="EEB2">EEB — 2.º Ciclo (4.º, 5.º y 6.º Grado)</option>
            <option value="EEB3" selected>EEB — 3.º Ciclo (7.º, 8.º y 9.º Grado)</option>
            <option value="MEDIA">Nivel Medio (1.º, 2.º y 3.º Curso)</option>
          </select>
          <input id="pgGrado" class="input" placeholder="Grado o Curso (Ej: 1.º Grado / 9.º Grado / 1.º Curso)">
          <input id="pgSeccion" class="input" value="A" placeholder="Sección">
          <select id="pgTurno" class="select">
            ${(APP.escuela.turnos || ["Mañana", "Tarde"]).map(t => `<option value="${t}">${t}</option>`).join("")}
          </select>
          <input id="pgHoja" class="input" placeholder="Hoja nómina (dejar vacío para detectar sola)">
          <select id="pgDocDefault" class="select">
            <option value="">-- Docente titular opcional para cargar materias --</option>
            ${(admin.docentes || []).map(d => `<option value="${d.CI}">${d.Nombre_Completo} (CI: ${d.CI})</option>`).join("")}
          </select>
        </div>
        <input id="pgUrl" class="input" placeholder="Pegue aquí el enlace de Google Sheets (docs.google.com/spreadsheets/d/...)" style="margin-bottom:10px">
        <button class="btn btn-primary" onclick="dirVincularPlanillaGrado()">🔗 Vincular, detectar materias y estirar alumnos</button>
      </div>

      <div class="card">
        <div class="card-title">✅ Planillas oficiales conectadas</div>
        ${vinculos.map(v => `
          <div class="list-item">
            <div style="flex:1">
              <b>${v.Grado_Curso} "${v.Seccion}" (${v.Turno})</b><br>
              <small style="color:var(--muted)">Hoja nómina: ${v.Hoja_Nomina || "Automática"} · Última sinc: ${v.Ultima_Sinc || "—"}</small>
            </div>
            <button class="btn btn-ghost" onclick="dirResincronizarGrado('${v.Grado_Curso}','${v.Seccion}','${v.Turno}','${v.ID_Planilla_Oficial}','${v.Hoja_Nomina || ""}')">🔄 Re-estirar nómina</button>
          </div>
        `).join("") || "<small style='color:var(--muted)'>Ninguna planilla oficial vinculada todavía.</small>"}
      </div>
    `;
  }

  if (sec === "docentes") {
    const mapaCursos = {};
    (admin.planillasGrados || []).forEach(v => {
      const k = `${v.Grado_Curso}||${v.Seccion}||${v.Turno}`;
      mapaCursos[k] = {
        grado: v.Grado_Curso,
        seccion: v.Seccion,
        turno: v.Turno,
        nivel: v.Nivel || "EEB"
      };
    });
    (admin.todasMaterias || []).forEach(m => {
      const k = `${m.Grado_Curso}||${m.Seccion}||${m.Turno}`;
      if (!mapaCursos[k]) {
        mapaCursos[k] = {
          grado: m.Grado_Curso,
          seccion: m.Seccion,
          turno: m.Turno,
          nivel: m.Nivel || "EEB"
        };
      }
    });
    const listaCursos = Object.entries(mapaCursos).map(([key, val]) => ({ key, ...val }));

    c.innerHTML = `
      <div class="card">
        <div class="card-title">➕ Registrar nuevo docente</div>
        <div class="grid2" style="margin-bottom:8px">
          <input id="newDocCi" class="input" placeholder="Cédula de Identidad (sin puntos)">
          <input id="newDocNom" class="input" placeholder="Nombre y Apellido completo">
          <input id="newDocCorreo" class="input" placeholder="Correo electrónico">
          <input id="newDocPin" class="input" value="1234" placeholder="PIN de ingreso (4 dígitos)">
          <input id="newDocTel" class="input" placeholder="Teléfono / WhatsApp">
          <select id="newDocRol" class="select"><option value="DOCENTE">Docente</option><option value="ADMIN">Administrador / Dirección</option></select>
        </div>
        <button class="btn btn-success" onclick="dirCrearDocente()">💾 Guardar docente</button>
      </div>

      <div class="card" style="border-top:4px solid var(--blue)">
        <div class="card-title">👩‍🏫 Asignar grado o materia a docente (Sin errores de tipeo)</div>
        <div class="card-sub">
          Seleccione un curso ya vinculado. Para <b>1.º a 6.º grado</b> puede asignar <b>todas las materias oficiales</b> de una sola vez; desde <b>7.º grado</b> puede asignar por materia específica.
        </div>

        ${listaCursos.length === 0 ? `
          <div class="mini-alert">
            ⚠️ Todavía no hay cursos vinculados. Vaya primero a <b>Cursos y planillas</b> para conectar la planilla oficial del grado.
          </div>
        ` : `
          <div class="grid2" style="margin-bottom:10px">
            <div>
              <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Docente</label>
              <select id="asigDocente" class="select">
                ${(admin.docentes || []).map(d => `<option value="${d.CI}">${d.Nombre_Completo} (CI: ${d.CI})</option>`).join("")}
              </select>
            </div>
            <div>
              <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Curso / Sección vinculada</label>
              <select id="asigCursoKey" class="select" onchange="dirCargarMateriasOficialSelect(true)">
                ${listaCursos.map(cur => `<option value="${cur.key}" data-nivel="${cur.nivel}">${cur.grado} "${cur.seccion}" (${cur.turno})</option>`).join("")}
              </select>
            </div>
            <div>
              <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Modo de asignación</label>
              <select id="asigModo" class="select" onchange="dirToggleModoAsignacion()">
                <option value="grado">Por grado completo (todas las materias — 1.º a 6.º)</option>
                <option value="materia">Por materia / cátedra específica (7.º en adelante)</option>
              </select>
            </div>
            <div id="wrapAsigMateria" style="display:none">
              <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Materia oficial detectada</label>
              <select id="asigMateria" class="select">
                <option value="">⏳ Cargando materias desde la planilla oficial...</option>
              </select>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <button id="btnGuardarAsig" class="btn btn-primary" onclick="dirGuardarAsignacion()">➕ Guardar asignación</button>
            <button class="btn btn-ghost" onclick="dirCargarMateriasOficialSelect(true)">🔄 Recargar materias de la planilla</button>
            <span id="asigEstadoMat" style="font-size:11.5px;color:var(--muted)"></span>
          </div>
        `}
      </div>

      <div class="card">
        <div class="card-title">📚 Asignaciones vigentes</div>
        ${(admin.todasMaterias || []).map(m => `
          <div class="list-item"><div style="flex:1"><b>${m.Grado_Curso} "${m.Seccion}" (${m.Turno})</b> — ${m.Materia}</div><span class="pill pill-gray">CI Doc: ${m.CI_Docente}</span></div>
        `).join("") || "<small style='color:var(--muted)'>Sin asignaciones registradas.</small>"}
      </div>
    `;

    if (listaCursos.length > 0) {
      dirCargarMateriasOficialSelect(false);
    }
  }

  if (sec === "alumnos") {
    c.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
          <div><div class="card-title">👥 Padrón general de estudiantes</div><div class="card-sub" style="margin:0">${(admin.alumnos || []).length} registros totales</div></div>
          <button class="btn btn-success" onclick="dirExportarAlumnos()">📥 Exportar Excel</button>
        </div>
        <input id="dirBuscarAl" class="input" placeholder="🔍 Buscar por apellido, nombre o cédula..." onkeyup="dirFiltrarTablaAl()" style="margin-bottom:10px">
        <div id="dirTablaAlWrap" class="table-wrap"></div>
      </div>
    `;
    dirFiltrarTablaAl();
  }

  if (sec === "accesos") {
    c.innerHTML = `
      <div class="kpis" id="accKpis">
        <div class="kpi blue"><span>Total Ingresos</span><b id="accTotalEventos">...</b><small>Accesos registrados</small></div>
        <div class="kpi green"><span>Familias Activas</span><b id="accTotalFamilias">...</b><small>Con al menos 1 ingreso</small></div>
        <div class="kpi amber"><span>Matrícula Activa</span><b>${activos.length}</b><small>Padrón vigente</small></div>
        <div class="kpi navy"><span>Sin ingresar aún</span><b id="accSinIngreso">...</b><small>Acompañamiento</small></div>
      </div>
      <div class="card" style="border-top:4px solid var(--blue)">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
          <div>
            <div class="card-title">👁️ Acompañamiento de Ingresos — Familias</div>
            <div class="card-sub" style="margin:0">Cuántas veces ingresó cada familia a la app y la fecha de su último acceso (${APP.escuela.id})</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-primary" onclick="dirCargarAccesosFamilias()">🔄 Actualizar</button>
            <button class="btn btn-success" onclick="dirExportarAccesosCSV()">📥 Exportar Excel</button>
          </div>
        </div>
        <input id="accBuscar" class="input" placeholder="🔍 Buscar por nombre, cédula o grado..." onkeyup="dirRenderTablaAccesos()" style="margin-bottom:10px">
        <div id="dirTablaAccesosWrap" class="table-wrap">
          <div style="padding:18px;text-align:center;color:var(--muted)">⏳ Consultando registros de ingreso...</div>
        </div>
      </div>
    `;
    dirCargarAccesosFamilias();
  }

  if (sec === "uniforme") {
    const gradosSet = [...new Set(activos.map(a => a.Grado_Curso))].filter(Boolean);
    const hoy = new Date().toISOString().split("T")[0];

    c.innerHTML = `
      <div class="card" style="border-top:4px solid var(--blue)">
        <div class="card-title">👕 Control Diario de Uniforme (REGISTRO_UNIFORME)</div>
        <div class="card-sub">Registro compartido entre <b>Dirección y Docentes</b>. Si vuelve a guardar el mismo alumno en la misma fecha, el sistema <b>actualiza el registro existente</b> (no duplica filas en Google Sheets).</div>

        <div class="grid2" style="margin-bottom:8px">
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Grado / Curso</label>
            <select id="uniGrado" class="select" onchange="dirRenderTablaUniforme()">
              <option value="TODOS">Todos los Grados/Cursos</option>
              ${gradosSet.map(g => `<option value="${g}">${g}</option>`).join("")}
            </select>
          </div>
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Turno</label>
            <select id="uniTurno" class="select" onchange="dirRenderTablaUniforme()">
              <option value="TODOS">Todos los Turnos</option>
              ${(APP.escuela.turnos || ["Mañana", "Tarde"]).map(t => `<option value="${t}">${t}</option>`).join("")}
            </select>
          </div>
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Fecha del control</label>
            <input id="uniFecha" type="date" class="input" value="${hoy}">
          </div>
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Buscar estudiante</label>
            <input id="uniBuscar" class="input" placeholder="Nombre o cédula..." onkeyup="dirRenderTablaUniforme()">
          </div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
          <button class="btn btn-primary" onclick="dirMarcarTodosUniforme('Completo')">✅ Marcar todos Completo</button>
          <button class="btn btn-success" onclick="dirGuardarUniformeCurso()">💾 Guardar en REGISTRO_UNIFORME</button>
          <button class="btn btn-ghost" onclick="dirExportarUniformeCSV()">📥 Exportar planilla (CSV/Excel)</button>
        </div>

        <div id="dirTablaUniformeWrap" class="table-wrap"></div>
      </div>
    `;
    dirRenderTablaUniforme();
  }

  if (sec === "aporte") {
    const gradosSet = [...new Set(activos.map(a => a.Grado_Curso))].filter(Boolean);
    const hoy = new Date().toISOString().split("T")[0];

    c.innerHTML = `
      <div class="card" style="border-top:4px solid var(--green)">
        <div class="card-title">🤝 Gestión de Aporte Voluntario (ACE / Cooperadora)</div>
        <div class="card-sub">Registre o actualice los aportes por curso y etapa. Los padres/encargados verán su estado en modo <b>solo lectura</b> con mensajes motivadores.</div>

        <div class="grid2" style="margin-bottom:8px">
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Grado / Curso</label>
            <select id="apGrado" class="select" onchange="dirRenderTablaAporte()">
              <option value="TODOS">Todos los Grados/Cursos</option>
              ${gradosSet.map(g => `<option value="${g}">${g}</option>`).join("")}
            </select>
          </div>
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Turno</label>
            <select id="apTurno" class="select" onchange="dirRenderTablaAporte()">
              <option value="TODOS">Todos los Turnos</option>
              ${(APP.escuela.turnos || ["Mañana", "Tarde"]).map(t => `<option value="${t}">${t}</option>`).join("")}
            </select>
          </div>
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Concepto / Etapa</label>
            <input id="apEtapa" class="input" value="Cuota Anual ACE ${new Date().getFullYear()}" placeholder="Ej: 1.ª Etapa / Cuota Anual ACE">
          </div>
          <div>
            <label style="font-size:11.5px;font-weight:700;color:var(--muted)">Fecha de registro</label>
            <input id="apFecha" type="date" class="input" value="${hoy}">
          </div>
        </div>

        <input id="apBuscar" class="input" placeholder="🔍 Filtrar estudiante por nombre o cédula..." onkeyup="dirRenderTablaAporte()" style="margin-bottom:10px">

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
          <button class="btn btn-success" onclick="dirGuardarAportesCurso()">💾 Guardar aportes en REGISTRO_APORTE</button>
          <button class="btn btn-ghost" onclick="dirExportarAporteCSV()">📥 Exportar planilla (CSV/Excel)</button>
        </div>

        <div id="dirTablaAporteWrap" class="table-wrap"></div>
      </div>
    `;
    dirRenderTablaAporte();
  }

  if (sec === "movimientos") {
    c.innerHTML = `
      <div class="card">
        <div class="card-title">🎓 Movimientos (Altas, Traslados y Bajas)</div>
        <div class="grid2" style="margin-bottom:8px">
          <select id="movTipo" class="select">
            <option value="ALTA_INGRESO">Alta / Nuevo Ingreso</option>
            <option value="TRASLADO">Traslado a otra institución</option>
            <option value="BAJA_RETIRO">Baja / Retiro</option>
          </select>
          <input id="movCi" type="number" class="input" placeholder="CI del Estudiante (sin puntos)">
        </div>
        <input id="movNombre" class="input" placeholder="Apellidos y Nombres (Ej: Pérez Gómez, Ana)" style="margin-bottom:8px">
        <div class="grid2" style="margin-bottom:8px">
          <input id="movGrado" class="input" placeholder="Grado / Curso (Ej: 9.º Grado)">
          <input id="movSeccion" class="input" value="A" placeholder="Sección">
          <input id="movTurno" class="input" value="Mañana" placeholder="Turno">
          <input id="movPinAl" class="input" value="1234" placeholder="PIN Alumno (4 dígitos)">
          <input id="movNomEnc" class="input" placeholder="Nombre del Encargado">
          <input id="movCiEnc" type="number" class="input" placeholder="CI del Encargado">
          <input id="movWsp" class="input" placeholder="WhatsApp Encargado (595981...)">
          <input id="movObs" class="input" placeholder="Observación / Motivo">
        </div>
        <button class="btn btn-primary" onclick="dirGuardarMovimiento()">💾 Registrar movimiento en padrón</button>
      </div>
      <div class="card">
        <div class="card-title">📋 Historial de movimientos</div>
        ${(admin.movimientos || []).slice().reverse().map(m => `
          <div class="list-item"><div style="flex:1"><b>${m.Apellidos_Nombres}</b> (CI: ${m.CI_Alumno})<br/><small style="color:var(--muted)">${m.Fecha} · ${m.Grado_Curso} · ${m.Observacion}</small></div><span class="pill pill-blue">${m.Tipo_Movimiento}</span></div>
        `).join("") || "<small>Sin movimientos registrados.</small>"}
      </div>
    `;
  }

  if (sec === "comDoc") {
    const circulares = (admin.todosComunicados || []).filter(x => x.Destinatario_Rol === "DOCENTES" || x.Destinatario_Rol === "TODOS");
    c.innerHTML = `
      <div class="card">
        <div class="card-title">📢 Comunicados internos a docentes</div>
        <div class="card-sub">Incluye acuse de lectura automático con fecha y hora</div>
        <input id="dirTitDoc" class="input" placeholder="Título de la circular" style="margin-bottom:8px">
        <textarea id="dirMsgDoc" class="textarea" placeholder="Escriba el contenido de la circular interna..." style="margin-bottom:10px"></textarea>
        <button class="btn btn-primary" onclick="dirEnviarAviso('DOCENTES')">📤 Publicar circular interna</button>
      </div>
      <div class="card">
        <div class="card-title">👁️ Historial y acuses de lectura</div>
        ${circulares.slice().reverse().map(x => {
          let leidos = [];
          try { leidos = JSON.parse(x.Leido_Por_JSON || "[]"); } catch (e) {}
          return `<div class="list-item">
            <div style="flex:1">
              <b>${x.Titulo}</b> <span class="pill ${x.Estado === 'ACTIVO' ? 'pill-green' : 'pill-amber'}">${x.Estado}</span><br/>
              <small style="color:var(--muted)">${x.Fecha} · Leído por ${leidos.length} docente(s): ${leidos.map(l => l.nombre).join(", ") || "Ninguno aún"}</small>
            </div>
          </div>`;
        }).join("") || "<small>Sin circulares publicadas.</small>"}
      </div>
    `;
  }

  if (sec === "comFam") {
    const gradosSet = [...new Set((admin.todasMaterias || []).map(m => m.Grado_Curso))];
    c.innerHTML = `
      <div class="card">
        <div class="card-title">👨‍👩‍👧 Avisos generales a familias</div>
        <div class="card-sub">Visible en el portal de Estudiantes y Padres/Encargados</div>
        <div class="grid2" style="margin-bottom:8px">
          <select id="dirGradoFam" class="select"><option value="TODOS">Todos los Grados/Cursos</option>${gradosSet.map(g => `<option value="${g}">${g}</option>`).join("")}</select>
          <select id="dirTurnoFam" class="select"><option value="TODOS">Todos los Turnos</option>${(APP.escuela.turnos || ["Mañana", "Tarde"]).map(t => `<option value="${t}">${t}</option>`).join("")}</select>
        </div>
        <input id="dirTitFam" class="input" placeholder="Título del comunicado" style="margin-bottom:8px">
        <textarea id="dirMsgFam" class="textarea" placeholder="Mensaje para padres y estudiantes..." style="margin-bottom:10px"></textarea>
        <button class="btn btn-primary" onclick="dirEnviarAviso('FAMILIAS')">📤 Publicar aviso a familias</button>
      </div>
    `;
  }

  if (sec === "contenido") {
    const itemsCont = [
      ...(admin.todosComunicados || []).map(x => ({ hoja: "COMUNICADOS", id: x.ID_Aviso, titulo: "Aviso: " + x.Titulo, estado: x.Estado })),
      ...(admin.todasTareas || []).map(t => ({ hoja: "TAREAS", id: t.ID_Tarea, titulo: "Tarea: " + t.Titulo + " (" + t.Grado_Curso + ")", estado: t.Estado }))
    ];
    c.innerHTML = `
      <div class="card">
        <div class="card-title">🗂️ Control de contenido publicado</div>
        <div class="card-sub">Archivar o recuperar tareas y comunicados sin perder historial</div>
        ${itemsCont.map(it => {
          const prox = it.estado === "ACTIVO" ? "ARCHIVADO" : "ACTIVO";
          return `<div class="list-item"><div style="flex:1"><b>${it.titulo}</b> <span class="pill ${it.estado === 'ACTIVO' ? 'pill-green' : 'pill-amber'}">${it.estado}</span></div><button class="btn btn-ghost" onclick="dirCambiarEstado('${it.hoja}','${it.id}','${prox}')">${it.estado === 'ACTIVO' ? 'Archivar' : 'Recuperar'}</button></div>`;
        }).join("") || "<small>Sin publicaciones aún.</small>"}
      </div>
    `;
  }

  if (sec === "reportes") {
    c.innerHTML = `
      <div class="card">
        <div class="card-title">📈 Reportes oficiales (Formato Excel MEC)</div>
        <div class="card-sub">Descarga directa en formato compatible con planillas administrativas y RUE</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-primary" onclick="dirExportarAlumnos()">📥 Nómina General de Alumnos (CSV/Excel)</button>
          <button class="btn btn-ghost" onclick="dirExportarDocentes()">📥 Plantel Docente y Cátedras (CSV/Excel)</button>
        </div>
      </div>
    `;
  }

  if (sec === "diagnostico") {
    c.innerHTML = `
      <div class="card">
        <div class="card-title">🩺 Autodiagnóstico del sistema</div>
        <div class="card-sub">Verifica conectividad con el servidor maestro y las bases en Drive</div>
        <button class="btn btn-primary" onclick="dirEjecutarDiag()">▶️ Ejecutar prueba de conexión</button>
        <div id="dirDiagBox" style="margin-top:12px"></div>
      </div>
    `;
  }
}

/* ============================================================================
 * SELECTORES DE ASIGNACIÓN DOCENTE (MULTI-GRADO Y MULTI-TURNO)
 * ========================================================================== */
function dirToggleModoAsignacion() {
  const modo = document.getElementById("asigModo")?.value || "grado";
  const wrap = document.getElementById("wrapAsigMateria");
  if (wrap) {
    wrap.style.display = modo === "materia" ? "block" : "none";
  }
}

async function dirCargarMateriasOficialSelect(forzar) {
  const sel = document.getElementById("asigMateria");
  const st = document.getElementById("asigEstadoMat");
  const selCurso = document.getElementById("asigCursoKey");
  if (!sel) return;

  let grado = "", seccion = "", turno = "";
  if (selCurso && selCurso.value) {
    [grado, seccion, turno] = selCurso.value.split("||");
  }

  if (!forzar && Array.isArray(window._dirMateriasOficialCache) && window._dirMateriasOficialCache.length > 0) {
    sel.innerHTML = window._dirMateriasOficialCache.map(m => `<option value="${m}">${m}</option>`).join("");
    if (st) st.textContent = `${window._dirMateriasOficialCache.length} materias oficiales listas.`;
    return;
  }

  sel.innerHTML = `<option value="">⏳ Leyendo materias desde la planilla oficial...</option>`;
  if (st) st.textContent = "Consultando planilla oficial...";

  try {
    const q = `action=getMateriasOficial&grado=${encodeURIComponent(grado)}&seccion=${encodeURIComponent(seccion)}&turno=${encodeURIComponent(turno)}&token=${encodeURIComponent(APP.escuela.token || "")}&_t=${Date.now()}`;
    const res = await fetch(`${APP.escuela.urlScript}?${q}`);
    const data = await res.json();
    if (data && data.status === "ok" && Array.isArray(data.materias) && data.materias.length > 0) {
      window._dirMateriasOficialCache = data.materias;
      sel.innerHTML = data.materias.map(m => `<option value="${m}">${m}</option>`).join("");
      if (st) st.textContent = `✅ ${data.materias.length} materias detectadas desde la planilla oficial.`;
    } else {
      sel.innerHTML = `<option value="">⚠️ No se detectaron materias en esta planilla</option>`;
      if (st) st.textContent = data?.mensaje || "Sin materias detectadas.";
    }
  } catch (e) {
    sel.innerHTML = `<option value="">❌ Error al consultar materias</option>`;
    if (st) st.textContent = "No se pudo conectar con getMateriasOficial.";
  }
}

/* ============================================================================
 * AUDITORÍA DE MODIFICACIONES DE NOTAS (LOG_CAMBIOS_NOTAS)
 * ========================================================================== */
window._dirAuditoriaNotasData = [];

async function dirCargarAuditoriaNotas() {
  const wrap = document.getElementById("dirTablaAuditoriaWrap");
  if (!wrap) return;
  wrap.innerHTML = `<div style="padding:18px;text-align:center;color:var(--muted)">⏳ Consultando historial de modificaciones...</div>`;

  try {
    const q = `action=obtenerLogCambiosNotas&token=${encodeURIComponent(APP.escuela.token || "")}&_t=${Date.now()}`;
    const res = await fetch(`${APP.escuela.urlScript}?${q}`);
    const data = await res.json();
    if (data.status !== "ok") {
      wrap.innerHTML = `<div style="padding:14px;color:#991B1B">❌ ${data.mensaje || "No se pudo cargar el historial."}</div>`;
      return;
    }
    window._dirAuditoriaNotasData = data.registros || [];
    dirRenderTablaAuditoriaNotas();
  } catch (e) {
    wrap.innerHTML = `<div style="padding:14px;color:#991B1B">⚠️ Error de conexión al consultar auditoría de notas.</div>`;
  }
}

function dirRenderTablaAuditoriaNotas() {
  const wrap = document.getElementById("dirTablaAuditoriaWrap");
  if (!wrap) return;
  const q = (document.getElementById("audBuscar")?.value || "").toLowerCase().trim();
  const lista = (window._dirAuditoriaNotasData || []).filter(r =>
    !q ||
    String(r.docente || "").toLowerCase().includes(q) ||
    String(r.alumno || "").toLowerCase().includes(q) ||
    String(r.materia || "").toLowerCase().includes(q) ||
    String(r.columna || "").toLowerCase().includes(q) ||
    String(r.motivo || "").toLowerCase().includes(q)
  );

  wrap.innerHTML = `
    <table>
      <tr>
        <th>Fecha / Hora</th>
        <th>Docente</th>
        <th>Materia / Curso</th>
        <th>Columna</th>
        <th>Estudiante</th>
        <th style="text-align:center">Cambio</th>
        <th>Motivo</th>
      </tr>
      ${lista.map(r => `
        <tr>
          <td style="white-space:nowrap">${r.fecha || "-"}</td>
          <td><b>${r.docente || "-"}</b><br><small style="color:var(--muted)">CI: ${r.ciDocente || "-"}</small></td>
          <td><b>${r.materia || "-"}</b><br><small style="color:var(--muted)">${r.gradoTurno || "-"}</small></td>
          <td><span class="pill pill-blue">${r.columna || "-"}</span></td>
          <td><b>${r.alumno || "-"}</b><br><small style="color:var(--muted)">CI: ${r.ciAlumno || "-"}</small></td>
          <td style="text-align:center;white-space:nowrap">
            <span style="color:var(--muted)">${r.anterior ?? "—"}</span> → <span class="pill pill-green">${r.nuevo}</span>
          </td>
          <td><small>${r.motivo || "-"}</small></td>
        </tr>
      `).join("") || `<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:16px">Aún no se registran modificaciones de notas.</td></tr>`}
    </table>
  `;
}

function dirExportarAuditoriaNotasCSV() {
  const filas = [["Fecha_Hora", "CI_Docente", "Docente", "Grado_Turno", "Materia", "Columna", "CI_Alumno", "Estudiante", "Puntaje_Anterior", "Puntaje_Nuevo", "Motivo"]];
  (window._dirAuditoriaNotasData || []).forEach(r => {
    filas.push([r.fecha, r.ciDocente, r.docente, r.gradoTurno, r.materia, r.columna, r.ciAlumno, r.alumno, r.anterior, r.nuevo, r.motivo]);
  });
  descargarExcelCSV(`Auditoria_Notas_${APP.escuela.id}.csv`, filas);
}

/* ============================================================================
 * ACOMPAÑAMIENTO DE INGRESOS DE FAMILIAS (CONSULTA MASTER_CLIENTES_APP)
 * ========================================================================== */
window._dirAccesosData = [];

async function dirCargarAccesosFamilias() {
  const wrap = document.getElementById("dirTablaAccesosWrap");
  if (!wrap) return;
  wrap.innerHTML = `<div style="padding:18px;text-align:center;color:var(--muted)">⏳ Consultando registros de ingreso...</div>`;

  try {
    const res = await obtenerResumenAccesosEscuela();
    if (!res || res.status !== "ok") {
      wrap.innerHTML = `<div style="padding:14px;color:#991B1B">❌ No se pudo cargar el resumen de accesos.</div>`;
      return;
    }

    window._dirAccesosData = res.resumen || [];
    const activos = (APP.sesion.adminData?.alumnos || []).filter(a => String(a.Estado).toUpperCase() === "ACTIVO").length;
    const totalFamilias = window._dirAccesosData.length;
    const sinIngreso = Math.max(0, activos - totalFamilias);

    const elEv = document.getElementById("accTotalEventos");
    const elFam = document.getElementById("accTotalFamilias");
    const elSin = document.getElementById("accSinIngreso");
    if (elEv) elEv.innerText = res.totalEventos || 0;
    if (elFam) elFam.innerText = totalFamilias;
    if (elSin) elSin.innerText = sinIngreso;

    dirRenderTablaAccesos();
  } catch (e) {
    wrap.innerHTML = `<div style="padding:14px;color:#991B1B">⚠️ Error de conexión al consultar accesos.</div>`;
  }
}

function dirRenderTablaAccesos() {
  const wrap = document.getElementById("dirTablaAccesosWrap");
  if (!wrap) return;
  const q = (document.getElementById("accBuscar")?.value || "").toLowerCase().trim();
  const lista = (window._dirAccesosData || []).filter(it =>
    !q ||
    String(it.nombre || "").toLowerCase().includes(q) ||
    String(it.ci || "").toLowerCase().includes(q) ||
    String(it.grado || "").toLowerCase().includes(q)
  );

  wrap.innerHTML = `
    <table>
      <tr>
        <th>Estudiante (C.I.)</th>
        <th>Grado / Turno</th>
        <th>Rol</th>
        <th style="text-align:center">Ingresos</th>
        <th>Último acceso</th>
      </tr>
      ${lista.map(it => `
        <tr>
          <td><b>${it.nombre || "Sin nombre"}</b><br><small style="color:var(--muted)">CI: ${it.ci || "-"}</small></td>
          <td>${it.grado || "-"}</td>
          <td><span class="pill pill-blue">${it.rol || "ENCARGADO"}</span></td>
          <td style="text-align:center"><span class="pill ${it.totalIngresos >= 3 ? 'pill-green' : 'pill-amber'}">${it.totalIngresos || 0}</span></td>
          <td>${it.ultimoIngreso || "-"}</td>
        </tr>
      `).join("") || `<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:16px">Todavía no se registran ingresos de familias para esta institución.</td></tr>`}
    </table>
  `;
}

function dirExportarAccesosCSV() {
  const filas = [["CI_Estudiante", "Nombre_Estudiante", "Grado_Turno", "Rol", "Total_Ingresos", "Ultimo_Ingreso"]];
  (window._dirAccesosData || []).forEach(it => {
    filas.push([it.ci || "", it.nombre || "", it.grado || "", it.rol || "", it.totalIngresos || 0, it.ultimoIngreso || ""]);
  });
  descargarExcelCSV(`Accesos_Familias_${APP.escuela.id}.csv`, filas);
}

/* ============================================================================
 * CONTROL DIARIO DE UNIFORME
 * ========================================================================== */
function dirObtenerAlumnosFiltradosUniforme_() {
  const g = document.getElementById("uniGrado")?.value || "TODOS";
  const t = document.getElementById("uniTurno")?.value || "TODOS";
  const q = (document.getElementById("uniBuscar")?.value || "").toLowerCase().trim();
  const activos = (APP.sesion.adminData.alumnos || []).filter(a => String(a.Estado).toUpperCase() === "ACTIVO");

  return activos.filter(a => {
    const okG = (g === "TODOS" || a.Grado_Curso === g);
    const okT = (t === "TODOS" || a.Turno === t);
    const okQ = (!q || String(a.Apellidos_Nombres).toLowerCase().includes(q) || String(a.CI_Alumno).includes(q));
    return okG && okT && okQ;
  });
}

function dirRenderTablaUniforme() {
  const wrap = document.getElementById("dirTablaUniformeWrap");
  if (!wrap) return;
  const lista = dirObtenerAlumnosFiltradosUniforme_();

  wrap.innerHTML = `
    <table>
      <tr>
        <th>Estudiante (C.I.)</th>
        <th>Curso / Turno</th>
        <th style="width:170px">Estado del Uniforme</th>
        <th>Observación</th>
      </tr>
      ${lista.map(a => `
        <tr data-ci="${a.CI_Alumno}" data-grado="${a.Grado_Curso}" data-seccion="${a.Seccion}" data-turno="${a.Turno}">
          <td><b>${a.Apellidos_Nombres}</b><br><small style="color:var(--muted)">CI: ${a.CI_Alumno}</small></td>
          <td>${a.Grado_Curso} "${a.Seccion}"<br><small style="color:var(--muted)">${a.Turno}</small></td>
          <td>
            <select id="uniEst_${a.CI_Alumno}" class="select" style="padding:7px 8px;font-size:12.5px">
              <option value="Completo">Completo</option>
              <option value="Incompleto">Incompleto</option>
              <option value="Sin uniforme">Sin uniforme</option>
            </select>
          </td>
          <td>
            <input id="uniObs_${a.CI_Alumno}" class="input" placeholder="Ej: Falta corbata / calzado" style="padding:7px 8px;font-size:12.5px">
          </td>
        </tr>
      `).join("") || `<tr><td colspan="4">No hay estudiantes que coincidan con el filtro seleccionado.</td></tr>`}
    </table>
    <div style="padding:8px 10px;font-size:11.5px;color:var(--muted);background:#F8FAFC">
      Guardado único por día (<code>fecha_ci_alumno</code>): si un docente o Dirección vuelve a registrar el mismo día, se actualiza la misma fila en Google Sheets.
    </div>
  `;
}

function dirMarcarTodosUniforme(estado) {
  document.querySelectorAll("#dirTablaUniformeWrap select[id^='uniEst_']").forEach(sel => {
    sel.value = estado;
  });
  toast(`✅ Todos marcados como "${estado}"`);
}

async function dirGuardarUniformeCurso() {
  const fecha = document.getElementById("uniFecha")?.value || new Date().toISOString().split("T")[0];
  const filasDom = document.querySelectorAll("#dirTablaUniformeWrap tr[data-ci]");
  const registros = [];

  filasDom.forEach(tr => {
    const ci = tr.dataset.ci;
    const estado = document.getElementById(`uniEst_${ci}`)?.value || "Completo";
    const observacion = (document.getElementById(`uniObs_${ci}`)?.value || "").trim();

    registros.push({
      ci_alumno: ci,
      fecha,
      grado: tr.dataset.grado,
      seccion: tr.dataset.seccion,
      turno: tr.dataset.turno,
      estado,
      observacion,
      registrado_por: "Dirección — " + (APP.sesion.usuario?.nombre || "Admin")
    });
  });

  if (registros.length === 0) {
    return toast("⚠️ No hay estudiantes en la lista para guardar.");
  }

  toast(`⏳ Guardando ${registros.length} registro(s) de uniforme...`);
  const res = await apiPostEscuela({ action: "guardarUniforme", registros });
  if (res.status === "ok") {
    toast(`✅ Uniforme guardado en REGISTRO_UNIFORME (${registros.length} alumnos · ${fecha})`);
  } else {
    toast("❌ " + (res.mensaje || "No se pudo guardar el control de uniforme."));
  }
}

function dirExportarUniformeCSV() {
  const fecha = document.getElementById("uniFecha")?.value || new Date().toISOString().split("T")[0];
  const lista = dirObtenerAlumnosFiltradosUniforme_();
  const filas = [["Fecha", "CI_Alumno", "Apellidos_Nombres", "Grado_Curso", "Seccion", "Turno", "Estado_Uniforme", "Observacion"]];

  lista.forEach(a => {
    const estado = document.getElementById(`uniEst_${a.CI_Alumno}`)?.value || "Completo";
    const obs = document.getElementById(`uniObs_${a.CI_Alumno}`)?.value || "";
    filas.push([fecha, a.CI_Alumno, a.Apellidos_Nombres, a.Grado_Curso, a.Seccion, a.Turno, estado, obs]);
  });

  descargarExcelCSV(`Uniforme_${APP.escuela.id}_${fecha}.csv`, filas);
}

/* ============================================================================
 * APORTE VOLUNTARIO ACE
 * ========================================================================== */
function dirObtenerAlumnosFiltradosAporte_() {
  const g = document.getElementById("apGrado")?.value || "TODOS";
  const t = document.getElementById("apTurno")?.value || "TODOS";
  const q = (document.getElementById("apBuscar")?.value || "").toLowerCase().trim();
  const activos = (APP.sesion.adminData.alumnos || []).filter(a => String(a.Estado).toUpperCase() === "ACTIVO");

  return activos.filter(a => {
    const okG = (g === "TODOS" || a.Grado_Curso === g);
    const okT = (t === "TODOS" || a.Turno === t);
    const okQ = (!q || String(a.Apellidos_Nombres).toLowerCase().includes(q) || String(a.CI_Alumno).includes(q));
    return okG && okT && okQ;
  });
}

function dirRenderTablaAporte() {
  const wrap = document.getElementById("dirTablaAporteWrap");
  if (!wrap) return;
  const lista = dirObtenerAlumnosFiltradosAporte_();

  wrap.innerHTML = `
    <table>
      <tr>
        <th>Estudiante (C.I.)</th>
        <th>Curso / Turno</th>
        <th style="width:155px">Estado ACE</th>
        <th style="width:130px">Monto (Gs.)</th>
        <th>Observación / N.º Recibo</th>
      </tr>
      ${lista.map(a => `
        <tr data-ci="${a.CI_Alumno}" data-grado="${a.Grado_Curso}" data-seccion="${a.Seccion}" data-turno="${a.Turno}">
          <td><b>${a.Apellidos_Nombres}</b><br><small style="color:var(--muted)">CI: ${a.CI_Alumno}</small></td>
          <td>${a.Grado_Curso} "${a.Seccion}"<br><small style="color:var(--muted)">${a.Turno}</small></td>
          <td>
            <select id="apEst_${a.CI_Alumno}" class="select" style="padding:7px 8px;font-size:12.5px">
              <option value="">-- Sin cambio --</option>
              <option value="Pago Total">Pago Total</option>
              <option value="Pago Parcial">Pago Parcial</option>
              <option value="Pendiente">Pendiente</option>
            </select>
          </td>
          <td>
            <input id="apMonto_${a.CI_Alumno}" type="number" min="0" step="1000" class="input" placeholder="0" style="padding:7px 8px;font-size:12.5px">
          </td>
          <td>
            <input id="apObs_${a.CI_Alumno}" class="input" placeholder="Ej: Recibo N.º 125" style="padding:7px 8px;font-size:12.5px">
          </td>
        </tr>
      `).join("") || `<tr><td colspan="5">No hay estudiantes que coincidan con el filtro seleccionado.</td></tr>`}
    </table>
    <div style="padding:8px 10px;font-size:11.5px;color:var(--muted);background:#F8FAFC">
      Solo se guardarán en la hoja <b>REGISTRO_APORTE</b> las filas donde seleccione un estado (<b>Pago Total</b>, <b>Pago Parcial</b> o <b>Pendiente</b>).
    </div>
  `;
}

async function dirGuardarAportesCurso() {
  const etapa = (document.getElementById("apEtapa")?.value || "").trim() || ("ACE_" + new Date().getFullYear());
  const fecha = document.getElementById("apFecha")?.value || new Date().toISOString().split("T")[0];
  const filasDom = document.querySelectorAll("#dirTablaAporteWrap tr[data-ci]");
  const registros = [];

  filasDom.forEach(tr => {
    const ci = tr.dataset.ci;
    const estado = document.getElementById(`apEst_${ci}`)?.value || "";
    if (!estado) return;
    const monto = Number(document.getElementById(`apMonto_${ci}`)?.value || 0);
    const observacion = (document.getElementById(`apObs_${ci}`)?.value || "").trim();

    registros.push({
      ci_alumno: ci,
      etapa,
      fecha,
      grado: tr.dataset.grado,
      seccion: tr.dataset.seccion,
      turno: tr.dataset.turno,
      estado,
      monto,
      observacion
    });
  });

  if (registros.length === 0) {
    return toast("⚠️ Seleccione al menos un estado (Pago Total, Pago Parcial o Pendiente) antes de guardar.");
  }

  toast(`⏳ Guardando ${registros.length} registro(s) de Aporte ACE...`);
  const res = await apiPostEscuela({ action: "guardarAporte", registros });
  if (res.status === "ok") {
    toast(`✅ ${registros.length} aporte(s) ACE guardados en REGISTRO_APORTE`);
    dirRenderTablaAporte();
  } else {
    toast("❌ " + (res.mensaje || "No se pudo guardar los aportes."));
  }
}

function dirExportarAporteCSV() {
  const etapa = (document.getElementById("apEtapa")?.value || "ACE").trim();
  const fecha = document.getElementById("apFecha")?.value || new Date().toISOString().split("T")[0];
  const lista = dirObtenerAlumnosFiltradosAporte_();
  const filas = [["Fecha", "Etapa_Concepto", "CI_Alumno", "Apellidos_Nombres", "Grado_Curso", "Seccion", "Turno", "Estado_Aporte", "Monto_Gs", "Observacion"]];

  lista.forEach(a => {
    const estado = document.getElementById(`apEst_${a.CI_Alumno}`)?.value || "";
    const monto = document.getElementById(`apMonto_${a.CI_Alumno}`)?.value || 0;
    const obs = document.getElementById(`apObs_${a.CI_Alumno}`)?.value || "";
    filas.push([fecha, etapa, a.CI_Alumno, a.Apellidos_Nombres, a.Grado_Curso, a.Seccion, a.Turno, estado, monto, obs]);
  });

  descargarExcelCSV(`Aporte_ACE_${APP.escuela.id}_${fecha}.csv`, filas);
}

/* ============================================================================
 * RESTO DE FUNCIONES DE DIRECCIÓN
 * ========================================================================== */
async function dirVincularPlanillaGrado() {
  const nivel = document.getElementById("pgNivel").value;
  const grado = document.getElementById("pgGrado").value.trim();
  const seccion = document.getElementById("pgSeccion").value.trim();
  const turno = document.getElementById("pgTurno").value;
  const hoja_nomina = document.getElementById("pgHoja").value.trim();
  const ci_docente_default = document.getElementById("pgDocDefault").value;
  const id_planilla = document.getElementById("pgUrl").value.trim();

  if (!grado || !id_planilla) {
    return toast("Complete Grado y el enlace de Google Sheets.");
  }
  if (id_planilla.includes("script.google.com")) {
    return toast("⚠️ Pegaste el enlace de un Apps Script. Debes pegar el enlace de la hoja de Google Sheets (docs.google.com/spreadsheets/d/...).");
  }

  toast("⏳ Conectando y estirando nómina de estudiantes...");
  const res = await apiPostEscuela({
    action: "vincularPlanillaGrado", nivel, grado, seccion, turno, id_planilla, hoja_nomina, ci_docente_default
  });
  if (res.status === "ok") {
    toast(`✅ ${res.importados} alumnos y ${(res.materiasDetectadas || []).length} materias detectadas desde "${res.hoja}"`);
    recargarDatosApp();
  } else {
    toast("❌ " + (res.mensaje || "No se pudo leer la planilla. Verifique que esté compartida con la cuenta de la escuela."));
  }
}

async function dirResincronizarGrado(grado, seccion, turno, id_planilla, hoja_nomina) {
  toast("⏳ Actualizando nómina desde Google Sheets...");
  const res = await apiPostEscuela({
    action: "vincularPlanillaGrado", grado, seccion, turno, id_planilla, hoja_nomina
  });
  if (res.status === "ok") {
    toast(`✅ Padrón actualizado (${res.importados} alumnos)`);
    recargarDatosApp();
  } else {
    toast("❌ " + (res.mensaje || "Error al sincronizar."));
  }
}

async function dirCrearDocente() {
  const ci = document.getElementById("newDocCi").value.trim();
  const nombre = document.getElementById("newDocNom").value.trim();
  if (!ci || !nombre) return toast("Complete CI y Nombre del docente.");
  await apiPostEscuela({
    action: "adminGuardarDocente", ci, nombre,
    correo: document.getElementById("newDocCorreo").value.trim(),
    pin: document.getElementById("newDocPin").value.trim() || "1234",
    telefono: document.getElementById("newDocTel").value.trim(),
    rol: document.getElementById("newDocRol").value, estado: "ACTIVO"
  });
  toast("✅ Docente guardado");
  recargarDatosApp();
}

function dirFiltrarTablaAl() {
  const q = (document.getElementById("dirBuscarAl")?.value || "").toLowerCase();
  const lista = (APP.sesion.adminData.alumnos || []).filter(a =>
    String(a.Apellidos_Nombres).toLowerCase().includes(q) || String(a.CI_Alumno).includes(q)
  );
  document.getElementById("dirTablaAlWrap").innerHTML = `
    <table>
      <tr><th>CI</th><th>Estudiante</th><th>Curso</th><th>Turno</th><th>Encargado</th><th>Estado</th></tr>
      ${lista.map(a => `<tr><td>${a.CI_Alumno}</td><td><b>${a.Apellidos_Nombres}</b></td><td>${a.Grado_Curso} "${a.Seccion}"</td><td>${a.Turno}</td><td>${a.Nombre_Encargado || ""}</td><td><span class="pill ${a.Estado === 'ACTIVO' ? 'pill-green' : 'pill-red'}">${a.Estado}</span></td></tr>`).join("")}
    </table>
  `;
}

async function dirEnviarAviso(rolDestino) {
  const titulo = document.getElementById(rolDestino === "DOCENTES" ? "dirTitDoc" : "dirTitFam").value.trim();
  const mensaje = document.getElementById(rolDestino === "DOCENTES" ? "dirMsgDoc" : "dirMsgFam").value.trim();
  if (!titulo || !mensaje) return toast("Complete título y mensaje.");
  const grado = rolDestino === "FAMILIAS" ? document.getElementById("dirGradoFam").value : "TODOS";
  const turno = rolDestino === "FAMILIAS" ? document.getElementById("dirTurnoFam").value : "TODOS";

  await apiPostEscuela({
    action: "publicarComunicado", destinatario_rol: rolDestino, grado, turno, titulo, mensaje,
    autor: "Dirección — " + APP.sesion.usuario.nombre
  });
  toast("✅ Publicado correctamente");
  recargarDatosApp();
}

async function dirGuardarMovimiento() {
  const tipo = document.getElementById("movTipo").value;
  const ci = document.getElementById("movCi").value.trim();
  const nombre = document.getElementById("movNombre").value.trim();
  if (!ci || !nombre) return toast("Complete CI y Apellidos/Nombres.");
  const estado = (tipo === "ALTA_INGRESO") ? "ACTIVO" : (tipo === "TRASLADO" ? "TRASLADADO" : "RETIRADO");

  await apiPostEscuela({
    action: "adminGuardarAlumno", ci_alumno: ci, apellidos_nombres: nombre,
    grado: document.getElementById("movGrado").value.trim(),
    seccion: document.getElementById("movSeccion").value.trim(),
    turno: document.getElementById("movTurno").value.trim(),
    pin_alumno: document.getElementById("movPinAl").value.trim() || "1234",
    nombre_encargado: document.getElementById("movNomEnc").value.trim(),
    ci_encargado: document.getElementById("movCiEnc").value.trim(),
    whatsapp: document.getElementById("movWsp").value.trim(),
    estado, registrar_movimiento: true, tipo_movimiento: tipo,
    observacion: document.getElementById("movObs").value.trim()
  });
  toast("✅ Movimiento guardado en padrón");
  recargarDatosApp();
}

async function dirGuardarAsignacion() {
  const selCurso = document.getElementById("asigCursoKey");
  const ciDocente = document.getElementById("asigDocente")?.value || "";
  const modo = document.getElementById("asigModo")?.value || "grado";
  if (!selCurso || !selCurso.value || !ciDocente) {
    return toast("Seleccione un docente y un curso vinculado.");
  }

  const [grado, seccion, turno] = selCurso.value.split("||");
  const nivel = selCurso.options[selCurso.selectedIndex]?.dataset?.nivel || "EEB";
  const btn = document.getElementById("btnGuardarAsig");

  let materiasAAsignar = [];
  if (modo === "grado") {
    if (!Array.isArray(window._dirMateriasOficialCache) || window._dirMateriasOficialCache.length === 0) {
      await dirCargarMateriasOficialSelect(true);
    }
    materiasAAsignar = window._dirMateriasOficialCache || [];
    if (materiasAAsignar.length === 0) {
      return toast("⚠️ No se pudieron leer las materias oficiales.");
    }
  } else {
    const mat = document.getElementById("asigMateria")?.value || "";
    if (!mat) return toast("Seleccione una materia oficial de la lista.");
    materiasAAsignar = [mat];
  }

  if (btn) btn.disabled = true;
  toast(`⏳ Asignando ${materiasAAsignar.length} materia(s) a ${grado} "${seccion}"...`);

  let okCount = 0;
  for (const materia of materiasAAsignar) {
    try {
      await apiPostEscuela({
        action: "adminGuardarAsignacion",
        nivel,
        grado,
        seccion,
        turno,
        materia,
        ci_docente: ciDocente
      });
      okCount++;
    } catch (e) {
      console.warn("Error asignando", materia, e);
    }
  }

  if (btn) btn.disabled = false;
  toast(`✅ ${okCount} de ${materiasAAsignar.length} materia(s) asignadas correctamente.`);
  recargarDatosApp();
}

async function dirCambiarEstado(hoja, id, nuevoEstado) {
  await apiPostEscuela({ action: "adminCambiarEstadoContenido", hoja, id, nuevo_estado: nuevoEstado });
  toast("✅ Estado actualizado a " + nuevoEstado);
  recargarDatosApp();
}

function dirExportarAlumnos() {
  const filas = [["CI_Alumno", "Apellidos_Nombres", "Grado_Curso", "Seccion", "Turno", "Encargado", "CI_Encargado", "WhatsApp", "Estado"]];
  (APP.sesion.adminData.alumnos || []).forEach(a => filas.push([a.CI_Alumno, a.Apellidos_Nombres, a.Grado_Curso, a.Seccion, a.Turno, a.Nombre_Encargado, a.CI_Encargado, a.WhatsApp_Encargado, a.Estado]));
  descargarExcelCSV(`Nomina_MEC_${APP.escuela.id}.csv`, filas);
}

function dirExportarDocentes() {
  const filas = [["Grado_Curso", "Seccion", "Turno", "Materia", "CI_Docente"]];
  (APP.sesion.adminData.todasMaterias || []).forEach(m => filas.push([m.Grado_Curso, m.Seccion, m.Turno, m.Materia, m.CI_Docente]));
  descargarExcelCSV(`Catedras_${APP.escuela.id}.csv`, filas);
}

async function dirEjecutarDiag() {
  const box = document.getElementById("dirDiagBox");
  box.innerHTML = "Probando enlaces...";
  const t0 = performance.now();
  try {
    const res = await fetch(`${APP.escuela.urlScript}?action=ping&token=${encodeURIComponent(APP.escuela.token || "")}`);
    const data = await res.json();
    const ms = Math.round(performance.now() - t0);
    const detalle = data.mensaje || `Escuela: ${data.escuela || APP.escuela.id} · Modo: ${data.modo || "ok"}`;
    box.innerHTML = `<span class="pill pill-green">✅ Conectado (${ms} ms)</span><p style="font-size:13px;margin-top:8px">${detalle}</p>`;
  } catch (e) {
    box.innerHTML = `<span class="pill pill-red">❌ Error de conexión</span>`;
  }
}