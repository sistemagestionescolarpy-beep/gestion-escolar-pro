/**
 * PORTAL FAMILIAS (mod_familia.js) - ARCHIVO COMPLETO
 * Incluye:
 * - Boletín Oficial MEC (CONSULTA ALUMNOA / CONSULTA ALUMNO · columnas B a I)
 * - Exportar Boletín a PDF
 * - Tareas interactivas (6 tipos de ítems + texto y enlace unificados + control de intentos)
 * - Modal de examen rediseñado (encabezado, barra de progreso, contador de respondidas)
 * - Tareas de cuaderno con foto a Drive
 * - Asistencia, Uniforme, Aporte ACE (mensajes motivadores por estado)
 * - Avisos con acuse de lectura y Mensajes directos al docente
 */

window.FAM_CTX = {
  respuestas: {},
  fotoTemp: "",
  tareaActiva: null,
  cfgActiva: null,
  idxPregunta: 0
};

function famEsc_(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

function famUrlSegura_(url) {
  const u = String(url || "").trim();
  if (/^https?:\/\//i.test(u)) return u;
  return "";
}

function famIntentosUsados_(idTar, entregas) {
  const idLimpio = String(idTar).trim();
  const key = `intentos360_${(APP.escuela && APP.escuela.id) || "ESC"}_${(APP.sesion && APP.sesion.alumno && APP.sesion.alumno.CI_Alumno) || ""}_${idLimpio}`;
  const localCount = Number(localStorage.getItem(key) || 0);
  const ent = (entregas || []).find(e => String(e.ID_Tarea).trim() === idLimpio);
  let srvCount = ent ? 1 : 0;
  try {
    const r = JSON.parse(ent?.Respuestas_JSON || "{}");
    if (Number(r.__intentos || 0) > srvCount) srvCount = Number(r.__intentos);
  } catch (e) {}
  return Math.max(localCount, srvCount);
}

function iniciarModuloFamilia(data) {
  const esTutor = data.rolIngreso === "ENCARGADO";
  const items = [
    { id: "inicio", ic: "🏠", label: "Inicio", sub: esTutor ? "Solo lectura · Encargado" : "Mi resumen" },
    { id: "tareas", ic: "✨", label: "Tareas del hijo/a", sub: esTutor ? "Solo lectura" : "Interactivas y foto" },
    { id: "notas", ic: "📊", label: "Calificaciones", sub: "Planilla Oficial MEC" },
    { id: "asistencia", ic: "✅", label: "Asistencia", sub: "Solo lectura" },
    { id: "uniforme", ic: "👕", label: "Uniforme", sub: "Solo lectura" },
    { id: "aporte", ic: "🤝", label: "Aporte ACE", sub: "Solo lectura · Cooperadora" },
    { id: "avisos", ic: "📢", label: "Avisos", sub: "De docentes y dirección" },
    { id: "mensajes", ic: "✉️", label: "Mensajes", sub: "Escribir al docente" },
    { id: "recursos", ic: "📚", label: "Cuadernillos MEC", sub: "Material de estudio" }
  ];
  construirNavegacion(items, renderVistaFamilia);
  renderVistaFamilia("inicio");
}

function renderVistaFamilia(sec) {
  const c = document.getElementById("appContent");
  const d = APP.sesion;
  const al = d.alumno;
  const esTutor = d.rolIngreso === "ENCARGADO";
  const faltas = (d.asistencia || []).filter(x => x.Estado === "A").length;
  const tardias = (d.asistencia || []).filter(x => x.Estado === "T").length;
  const pendTareas = (d.tareas || []).filter(t => !(d.entregas || []).some(e => String(e.ID_Tarea).trim() === String(t.ID_Tarea).trim())).length;

  if (sec === "inicio") {
    c.innerHTML = `
      <div class="card" style="background:linear-gradient(135deg,var(--navy),var(--blue));color:white">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
          <div>
            <div style="font-size:11px;opacity:0.85">${esTutor ? "ENCARGADO / TUTOR · SOLO LECTURA" : "ESTUDIANTE"}</div>
            <h2 style="font-size:20px;margin:2px 0">${famEsc_(al.Apellidos_Nombres)}</h2>
            <div style="font-size:12.5px;opacity:0.9">${famEsc_(al.Grado_Curso)} "${famEsc_(al.Seccion)}" (${famEsc_(al.Turno)}) · CI: ${famEsc_(al.CI_Alumno)}</div>
          </div>
          ${(d.hijos && d.hijos.length > 1) ? `<select class="select" style="width:auto;color:#0F172A" onchange="cambiarHijoActivo(this.value)">${d.hijos.map(h => `<option value="${h.CI_Alumno}" ${h.CI_Alumno === al.CI_Alumno ? "selected" : ""}>${famEsc_(h.Apellidos_Nombres)}</option>`).join("")}</select>` : ""}
        </div>
      </div>

      <div class="kpis">
        <div class="kpi amber"><span>Tareas pendientes</span><b>${pendTareas}</b><small>De ${(d.tareas || []).length} publicadas</small></div>
        <div class="kpi red"><span>Ausencias</span><b>${faltas}</b><small>${tardias} tardías</small></div>
        <div class="kpi blue"><span>Avisos</span><b>${(d.comunicados || []).length}</b><small>Circulares</small></div>
        <div class="kpi green"><span>Mensajes</span><b>${(d.mensajes || []).length}</b><small>Con docentes</small></div>
      </div>

      <div class="card">
        <div class="card-title">📌 Accesos rápidos</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
          <button class="btn btn-primary" onclick="seleccionarMenu('tareas')">✨ Ver tareas (${pendTareas})</button>
          <button class="btn btn-ghost" onclick="seleccionarMenu('notas')">📊 Boletín MEC</button>
          <button class="btn btn-ghost" onclick="seleccionarMenu('aporte')">🤝 Aporte ACE</button>
          <button class="btn btn-ghost" onclick="seleccionarMenu('mensajes')">✉️ Escribir al docente</button>
        </div>
      </div>
    `;
  }

  if (sec === "tareas") {
    const tareas = d.tareas || [];
    const entregas = d.entregas || [];
    c.innerHTML = `
      <div class="card">
        <div class="card-title">✨ Tareas y Evaluaciones</div>
        <div class="card-sub">${esTutor ? "Vista de supervisión para padres/encargados (solo lectura)." : "Resuelva las tareas interactivas o suba la fotografía de su cuaderno."}</div>
        ${tareas.map(t => {
          const idTar = String(t.ID_Tarea).trim();
          const ent = entregas.find(e => String(e.ID_Tarea).trim() === idTar);
          let cfg = {};
          try { cfg = JSON.parse(t.Consigna_Preguntas_JSON || "{}"); } catch (e) {}
          const enlaceSeguro = famUrlSegura_(cfg.materialEnlace);
          const maxInt = Number(cfg.maxIntentos || 0);
          const usados = famIntentosUsados_(idTar, entregas);
          const agotado = maxInt > 0 && usados >= maxInt;

          return `
            <div class="list-item" style="align-items:flex-start;border-left:4px solid ${t.Tipo_Tarea === 'INTERACTIVA' ? 'var(--green)' : 'var(--blue)'}">
              <div class="avatar">${t.Tipo_Tarea === "INTERACTIVA" ? "✨" : "📸"}</div>
              <div style="flex:1;min-width:0">
                <b>${famEsc_(t.Titulo)}</b>
                <span class="pill pill-blue">${famEsc_(t.Materia)}</span>
                <div style="font-size:12px;color:var(--muted);margin-top:3px">
                  Vence: ${famEsc_(String(t.Fecha_Vencimiento || "").slice(0, 10))} · Puntaje: <b>${famEsc_(t.Total_Puntos)} pts</b>
                  ${t.Tipo_Tarea === "INTERACTIVA" ? ` · Intentos: <b>${usados}${maxInt > 0 ? " / " + maxInt : " (Ilimitados)"}</b>` : ""}
                </div>
                ${(cfg.materialTexto || enlaceSeguro) ? `
                  <div style="margin-top:8px;padding:10px 12px;border-radius:10px;background:#F8FAFC;border:1px solid #CBD5E1;font-size:12.5px;color:#334155">
                    ${cfg.materialTexto ? `<div>${famEsc_(cfg.materialTexto).replace(/\n/g, "<br>")}</div>` : ""}
                    ${enlaceSeguro ? `
                      <div style="${cfg.materialTexto ? "margin-top:8px;padding-top:8px;border-top:1px dashed #CBD5E1;" : ""}display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
                        <span style="font-size:12px;color:#1E3A8A;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0">
                          <b>🔗 Enlace:</b> ${famEsc_(enlaceSeguro)}
                        </span>
                        <a href="${famEsc_(enlaceSeguro)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary" style="padding:5px 10px;font-size:12px">Abrir enlace ↗</a>
                      </div>
                    ` : ""}
                  </div>
                ` : ""}
              </div>
              <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
                ${ent
                  ? `<span class="pill ${String(ent.Estado_Revision || '').toUpperCase() === 'PENDIENTE_REVISION' ? 'pill-amber' : 'pill-green'}">${String(ent.Estado_Revision || '').toUpperCase() === 'PENDIENTE_REVISION' ? '✍️ En revisión' : '✅ Entregado'} · ${famEsc_(ent.Puntaje_Obtenido)}/${famEsc_(t.Total_Puntos)} pts</span>`
                  : `<span class="pill pill-amber">⏳ Pendiente</span>`
                }
                ${!esTutor ? (
                  t.Tipo_Tarea === "INTERACTIVA"
                    ? (agotado
                        ? `<span class="pill pill-gray">🔒 Intentos agotados</span>`
                        : `<button class="btn btn-primary" style="padding:7px 12px;font-size:12px" onclick="famAbrirInteractiva('${idTar}')">${ent ? "Reintentar →" : "Resolver ahora →"}</button>`)
                    : `<button class="btn btn-success" style="padding:7px 12px;font-size:12px" onclick="famAbrirFotoCuaderno('${idTar}')">${ent ? "Actualizar foto" : "📸 Subir foto"}</button>`
                ) : ""}
              </div>
            </div>
          `;
        }).join("") || "<p style='color:var(--muted);font-size:13px'>No hay tareas asignadas por el momento.</p>"}
      </div>
    `;
  }

  if (sec === "notas") {
    const bol = d.notasOficialesMEC || {};
    const materias = bol.materias || [];
    const headers = bol.headers || ["Materia", "Calif.", "Col D", "Col E", "Col F", "Col G", "Col H", "Col I"];

    c.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <div>
            <div class="card-title" style="margin:0">📊 Boletín Oficial MEC</div>
            <div class="card-sub" style="margin:0">${bol.vinculado ? `Planilla: <b>${famEsc_(bol.nombrePlanilla || "Oficial")}</b>` : "Consulta de calificaciones oficiales"}</div>
          </div>
          ${materias.length ? `<button class="btn btn-primary" onclick="famExportarBoletinPDF()">🖨️ Imprimir / PDF</button>` : ""}
        </div>

        ${materias.length ? `
          <div class="table-wrap" style="margin-top:12px">
            <table>
              <tr>
                <th>${famEsc_(headers[0] || "Materia")}</th>
                <th style="text-align:center">${famEsc_(headers[1] || "Calif.")}</th>
                <th style="text-align:center">${famEsc_(headers[2] || "Col D")}</th>
                <th style="text-align:center">${famEsc_(headers[3] || "Col E")}</th>
                <th style="text-align:center">${famEsc_(headers[4] || "Col F")}</th>
                <th style="text-align:center">${famEsc_(headers[5] || "Col G")}</th>
                <th style="text-align:center">${famEsc_(headers[6] || "Col H")}</th>
                <th style="text-align:center">${famEsc_(headers[7] || "Col I")}</th>
              </tr>
              ${materias.map(m => `
                <tr>
                  <td><b>${famEsc_(m.materia)}</b></td>
                  <td style="text-align:center"><span class="pill pill-blue">${famEsc_(m.colC)}</span></td>
                  <td style="text-align:center">${famEsc_(m.colD)}</td>
                  <td style="text-align:center">${famEsc_(m.colE)}</td>
                  <td style="text-align:center">${famEsc_(m.colF)}</td>
                  <td style="text-align:center">${famEsc_(m.colG)}</td>
                  <td style="text-align:center">${famEsc_(m.colH)}</td>
                  <td style="text-align:center">${famEsc_(m.colI)}</td>
                </tr>
              `).join("")}
            </table>
          </div>
          ${bol.observacion ? `<div class="mini-alert mini-alert-blue" style="margin-top:10px"><b>Observación:</b> ${famEsc_(bol.observacion)}</div>` : ""}
        ` : `<div class="mini-alert" style="margin-top:12px">${famEsc_(bol.error || "Aún no hay calificaciones oficiales publicadas para este estudiante.")}</div>`}
      </div>
    `;
  }

  if (sec === "asistencia") {
    const lista = (d.asistencia || []).slice().reverse();
    c.innerHTML = `
      <div class="card">
        <div class="card-title">✅ Registro de Asistencia</div>
        <div class="card-sub">Solo lectura</div>
        ${lista.map(x => {
          const pill = x.Estado === "P" ? "pill-green" : (x.Estado === "A" ? "pill-red" : "pill-amber");
          return `
            <div class="list-item">
              <div style="flex:1"><b>${famEsc_(x.Fecha)}</b> · <span class="pill ${pill}">${famEsc_(x.Estado)}</span><br><small style="color:var(--muted)">${famEsc_(x.Observacion || "Sin observación")}</small></div>
            </div>
          `;
        }).join("") || "<small style='color:var(--muted)'>Sin registros de asistencia aún.</small>"}
      </div>
    `;
  }

  if (sec === "uniforme") {
    const lista = (d.uniforme || []).slice().reverse();
    c.innerHTML = `
      <div class="card">
        <div class="card-title">👕 Control de Uniforme</div>
        <div class="card-sub">Solo lectura</div>
        ${lista.map(x => `
          <div class="list-item">
            <div style="flex:1"><b>${famEsc_(x.Fecha)}</b> · <span class="pill pill-blue">${famEsc_(x.Estado_Uniforme)}</span><br><small style="color:var(--muted)">${famEsc_(x.Observacion || "")}</small></div>
          </div>
        `).join("") || "<small style='color:var(--muted)'>Sin registros de uniforme aún.</small>"}
      </div>
    `;
  }

  if (sec === "aporte") {
    const lista = (d.aporte || []).slice().reverse();
    c.innerHTML = `
      <div class="card">
        <div class="card-title">🤝 Aporte Voluntario ACE / Cooperadora</div>
        <div class="card-sub">Solo lectura · Gracias por acompañar a la comunidad educativa.</div>
        ${lista.map(x => {
          const est = String(x.Estado_Aporte || "");
          const pill = est.toLowerCase().includes("total") ? "pill-green" : (est.toLowerCase().includes("parcial") ? "pill-amber" : "pill-gray");
          const msg = est.toLowerCase().includes("total")
            ? "¡Muchas gracias por su aporte completo! Ayuda directamente a mejorar la escuela."
            : (est.toLowerCase().includes("parcial")
              ? "Aporte parcial registrado. ¡Gracias por su colaboración!"
              : "Aporte voluntario pendiente.");
          return `
            <div class="list-item">
              <div style="flex:1">
                <b>${famEsc_(x.Fecha)}</b> · <span class="pill ${pill}">${famEsc_(est)}</span> · <b>${Number(x.Monto_Gs || 0).toLocaleString("es-PY")} Gs.</b>
                <div style="font-size:12px;color:var(--muted);margin-top:3px">${msg} ${x.Observacion ? "· " + famEsc_(x.Observacion) : ""}</div>
              </div>
            </div>
          `;
        }).join("") || "<small style='color:var(--muted)'>Sin registros de aporte ACE aún.</small>"}
      </div>
    `;
  }

  if (sec === "avisos") {
    const ci = String(al.CI_Alumno || "");
    c.innerHTML = `
      <div class="card">
        <div class="card-title">📢 Avisos y Comunicados</div>
        ${(d.comunicados || []).map(av => {
          let leidos = [];
          try { leidos = JSON.parse(av.Leido_Por_JSON || "[]"); } catch (e) {}
          const ok = leidos.some(l => String(l.ci) === ci);
          return `
            <div class="list-item" style="align-items:flex-start">
              <div style="flex:1">
                <b>${famEsc_(av.Titulo)}</b> <small style="color:var(--muted)">(${famEsc_(av.Fecha)} · ${famEsc_(av.Autor || "")})</small>
                <p style="margin-top:5px;font-size:13px">${famEsc_(av.Mensaje)}</p>
              </div>
              ${ok ? `<span class="pill pill-green">✓ Leído</span>` : `<button class="btn btn-primary" onclick="famConfirmarAviso('${av.ID_Aviso}', this)">Confirmar lectura</button>`}
            </div>
          `;
        }).join("") || "<small style='color:var(--muted)'>Sin comunicados por el momento.</small>"}
      </div>
    `;
  }

  if (sec === "mensajes") {
    const docentes = d.docentesCurso || [];
    const msgs = (d.mensajes || []).slice().reverse();
    c.innerHTML = `
      <div class="card">
        <div class="card-title">✉️ Comunicación con docentes</div>
        <select id="famMsgDoc" class="select" style="margin-bottom:8px">
          ${docentes.map(m => `<option value="${famEsc_(m.CI_Docente)}">Docente de ${famEsc_(m.Materia)}</option>`).join("") || `<option value="">Docente del curso</option>`}
        </select>
        <input id="famMsgTxt" class="input" placeholder="Escriba su consulta o justificativo..." style="margin-bottom:8px" onkeypress="if(event.key==='Enter')famEnviarMsg()">
        <button class="btn btn-primary" onclick="famEnviarMsg()">📤 Enviar mensaje</button>
        <div style="margin-top:14px">
          ${msgs.map(m => `
            <div class="list-item">
              <div><b>${famEsc_(m.Remitente_Nombre)}</b> <small style="color:var(--muted)">(${famEsc_(m.Fecha_Hora)})</small><br>${famEsc_(m.Texto)}</div>
            </div>
          `).join("") || "<small style='color:var(--muted)'>Sin mensajes aún.</small>"}
        </div>
      </div>
    `;
  }

  if (sec === "recursos") {
    c.innerHTML = `
      <div class="card">
        <div class="card-title">📚 Cuadernillos MEC y Material de Estudio</div>
        ${(d.recursos || []).map(r => `
          <div class="list-item">
            <div style="flex:1"><b>${famEsc_(r.Titulo)}</b><br><small style="color:var(--muted)">${famEsc_(r.Grado_Curso)} · ${famEsc_(r.Materia)}</small></div>
            <a href="${famEsc_(famUrlSegura_(r.URL_Enlace) || r.URL_Enlace)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">Abrir ↗</a>
          </div>
        `).join("") || "<small style='color:var(--muted)'>Sin recursos cargados.</small>"}
      </div>
    `;
  }
}

function cambiarHijoActivo(ciHijo) {
  const hijo = (APP.sesion.hijos || []).find(h => String(h.CI_Alumno) === String(ciHijo));
  if (!hijo) return;
  APP.sesion.alumno = hijo;
  renderVistaFamilia("inicio");
}

async function famEnviarMsg() {
  const txt = document.getElementById("famMsgTxt")?.value.trim();
  if (!txt) return;
  const destCi = document.getElementById("famMsgDoc")?.value || "";
  const al = APP.sesion.alumno;
  const nombreRem = APP.rol === "ENCARGADO" ? ("Encargado de " + al.Apellidos_Nombres) : al.Apellidos_Nombres;

  await apiPostEscuela({
    action: "enviarMensaje",
    ci_alumno: al.CI_Alumno,
    destinatario_ci: destCi,
    remitente_rol: APP.rol,
    remitente_nombre: nombreRem,
    texto: txt
  });
  document.getElementById("famMsgTxt").value = "";
  toast("📤 Mensaje enviado");
  recargarDatosApp();
}

async function famConfirmarAviso(idAviso, btn) {
  const al = APP.sesion.alumno;
  await apiPostEscuela({
    action: "confirmarLecturaAviso",
    id_aviso: idAviso,
    ci: al.CI_Alumno,
    nombre: al.Apellidos_Nombres
  });
  btn.outerHTML = `<span class="pill pill-green">✓ Leído</span>`;
}

function famAbrirFotoCuaderno(idTar) {
  FAM_CTX.fotoTemp = "";
  openModal(`
    <h3 style="color:var(--navy);margin-bottom:6px">📸 Subir foto de tarea de cuaderno</h3>
    <input type="file" accept="image/*" capture="environment" class="input" onchange="famLeerFoto(this)" style="margin-bottom:10px">
    <div id="famFotoPreview" style="margin-bottom:12px"></div>
    <div style="display:flex;gap:8px">
      <button class="btn btn-success" style="flex:1;justify-content:center" onclick="famEnviarFotoCuaderno('${idTar}')">📤 Enviar entrega</button>
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
    </div>
  `);
}

function famLeerFoto(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    FAM_CTX.fotoTemp = e.target.result;
    document.getElementById("famFotoPreview").innerHTML = `<img src="${e.target.result}" style="max-width:100%;max-height:240px;border-radius:10px;border:1px solid var(--border)">`;
  };
  reader.readAsDataURL(file);
}

async function famEnviarFotoCuaderno(idTar) {
  if (!FAM_CTX.fotoTemp) return toast("⚠️ Seleccione o tome una fotografía.");
  closeModal();
  toast("⏳ Subiendo fotografía a Drive...");
  await apiPostEscuela({
    action: "entregarTarea",
    id_tarea: idTar,
    ci_alumno: APP.sesion.alumno.CI_Alumno,
    respuestas: {},
    foto_url: FAM_CTX.fotoTemp,
    puntaje_obtenido: 0,
    estado_revision: "PENDIENTE_REVISION"
  });
  toast("✅ Entrega enviada para revisión docente");
  recargarDatosApp();
}

function famAbrirInteractiva(idTar) {
  const tar = (APP.sesion.tareas || []).find(t => String(t.ID_Tarea).trim() === String(idTar).trim());
  if (!tar) return;
  let cfg = {};
  try { cfg = JSON.parse(tar.Consigna_Preguntas_JSON || "{}"); } catch (e) {}

  const maxInt = Number(cfg.maxIntentos || 0);
  const usados = famIntentosUsados_(idTar, APP.sesion.entregas || []);
  if (maxInt > 0 && usados >= maxInt) {
    return toast(`🔒 Ya alcanzó el límite de ${maxInt} intento(s) permitidos.`);
  }

  FAM_CTX.tareaActiva = tar;
  FAM_CTX.cfgActiva = cfg;
  FAM_CTX.respuestas = {};
  FAM_CTX.idxPregunta = 0;
  famRenderPreguntaInteractiva();
}

function famRenderPreguntaInteractiva() {
  const tar = FAM_CTX.tareaActiva;
  const cfg = FAM_CTX.cfgActiva || {};
  const pregs = cfg.preguntas || [];
  const i = FAM_CTX.idxPregunta;
  const p = pregs[i];
  const enlaceSeguro = famUrlSegura_(cfg.materialEnlace);

  if (!p) {
    return famFinalizarInteractiva();
  }

  const totalPregs = pregs.length || 1;
  const pct = Math.round(((i + 1) / totalPregs) * 100);
  const respondidas = pregs.filter(pr => {
    const v = FAM_CTX.respuestas[pr.id];
    if (Array.isArray(v)) return v.length > 0;
    return v !== undefined && String(v).trim() !== "";
  }).length;

  const maxInt = Number(cfg.maxIntentos || 0);
  const usados = famIntentosUsados_(tar.ID_Tarea, APP.sesion.entregas || []);
  const etiquetaIntento = maxInt > 0 ? `Intento ${usados + 1} de ${maxInt}` : "Práctica libre";

  const respActual = FAM_CTX.respuestas[p.id];
  const tipo = String(p.tipo || "unica").toLowerCase();
  let cuerpo = "";

  if (tipo === "unica") {
    cuerpo = (p.opciones || []).map((op, oi) => {
      const sel = Number(respActual) === oi;
      return `
        <label class="list-item" style="cursor:pointer;border-radius:10px;border:1.5px solid ${sel ? "var(--navy)" : "#E2E8F0"};background:${sel ? "#EFF6FF" : "#FFFFFF"};margin-bottom:6px">
          <input type="radio" name="famOpt_${p.id}" ${sel ? "checked" : ""} onchange="FAM_CTX.respuestas[${p.id}]=${oi};famRenderPreguntaInteractiva()">
          <span style="font-size:13.5px"><b>${String.fromCharCode(65 + oi)}.</b> ${famEsc_(op)}</span>
        </label>
      `;
    }).join("");
  } else if (tipo === "multiple") {
    const sel = Array.isArray(respActual) ? respActual : [];
    cuerpo = (p.opciones || []).map((op, oi) => {
      const marcado = sel.includes(oi);
      return `
        <label class="list-item" style="cursor:pointer;border-radius:10px;border:1.5px solid ${marcado ? "var(--navy)" : "#E2E8F0"};background:${marcado ? "#EFF6FF" : "#FFFFFF"};margin-bottom:6px">
          <input type="checkbox" ${marcado ? "checked" : ""} onchange="const arr=FAM_CTX.respuestas[${p.id}]||[]; const k=arr.indexOf(${oi}); if(k>=0)arr.splice(k,1); else arr.push(${oi}); FAM_CTX.respuestas[${p.id}]=arr;famRenderPreguntaInteractiva()">
          <span style="font-size:13.5px"><b>${String.fromCharCode(65 + oi)}.</b> ${famEsc_(op)}</span>
        </label>
      `;
    }).join("");
  } else if (tipo === "doble" || tipo === "vf") {
    const ops = (Array.isArray(p.opciones) && p.opciones.length === 2) ? p.opciones : ["Verdadero", "Falso"];
    cuerpo = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">` + ops.map((op, oi) => {
      const sel = Number(respActual) === oi;
      return `
        <label class="list-item" style="cursor:pointer;justify-content:center;border-radius:10px;border:1.5px solid ${sel ? "var(--navy)" : "#E2E8F0"};background:${sel ? "#EFF6FF" : "#FFFFFF"}">
          <input type="radio" name="famDob_${p.id}" ${sel ? "checked" : ""} onchange="FAM_CTX.respuestas[${p.id}]=${oi};famRenderPreguntaInteractiva()">
          <b>${famEsc_(op)}</b>
        </label>
      `;
    }).join("") + `</div>`;
  } else {
    cuerpo = `<textarea class="textarea" rows="4" oninput="FAM_CTX.respuestas[${p.id}]=this.value" placeholder="Escriba su respuesta con claridad..." style="background:#FFFFFF">${famEsc_(respActual || "")}</textarea>`;
  }

  openModal(`
    <div style="background:linear-gradient(135deg,var(--navy),var(--blue));color:#FFFFFF;border-radius:12px;padding:12px 14px;margin-bottom:10px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap">
        <div>
          <div style="font-size:10.5px;text-transform:uppercase;letter-spacing:.4px;opacity:0.85">${famEsc_(tar.Materia || "Evaluación")} · ${famEsc_(etiquetaIntento)}</div>
          <h3 style="margin:2px 0 0;font-size:16px;color:#FFFFFF">${famEsc_(tar.Titulo)}</h3>
        </div>
        <span class="pill" style="background:rgba(255,255,255,0.18);color:#FFFFFF">Pregunta ${i + 1} / ${totalPregs}</span>
      </div>
      <div style="margin-top:10px;background:rgba(255,255,255,0.2);height:6px;border-radius:999px;overflow:hidden">
        <div style="width:${pct}%;height:100%;background:#34D399;transition:width .2s ease"></div>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:11px;opacity:0.9;margin-top:5px">
        <span>Respondidas: <b>${respondidas}</b> de ${totalPregs}</span>
        <span>Valor: <b>${Number(p.puntos || p.pts || 1)} pts</b></span>
      </div>
    </div>

    ${(cfg.materialTexto || enlaceSeguro) ? `
      <div style="margin-bottom:10px;padding:10px 12px;border-radius:10px;background:#F8FAFC;border:1px solid #CBD5E1;font-size:12.5px;color:#334155">
        ${cfg.materialTexto ? `<div>${famEsc_(cfg.materialTexto).replace(/\n/g, "<br>")}</div>` : ""}
        ${enlaceSeguro ? `
          <div style="${cfg.materialTexto ? "margin-top:8px;padding-top:8px;border-top:1px dashed #CBD5E1;" : ""}display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <span style="font-size:11.5px;color:#1E3A8A;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0"><b>🔗 Enlace:</b> ${famEsc_(enlaceSeguro)}</span>
            <a href="${famEsc_(enlaceSeguro)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost" style="padding:4px 9px;font-size:11.5px">Abrir ↗</a>
          </div>
        ` : ""}
      </div>
    ` : ""}

    <div style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;padding:12px;margin-bottom:10px">
      <div style="font-size:14px;font-weight:700;color:#0F172A;margin-bottom:10px">
        ${i + 1}. ${famEsc_(p.q)}
      </div>
      ${cuerpo}
    </div>

    <div style="display:flex;justify-content:space-between;gap:8px;margin-top:12px">
      <button class="btn btn-ghost" onclick="FAM_CTX.idxPregunta=Math.max(0,FAM_CTX.idxPregunta-1);famRenderPreguntaInteractiva()" ${i === 0 ? "disabled" : ""}>← Anterior</button>
      ${i < pregs.length - 1
        ? `<button class="btn btn-primary" onclick="FAM_CTX.idxPregunta++;famRenderPreguntaInteractiva()">Siguiente →</button>`
        : `<button class="btn btn-success" onclick="famFinalizarInteractiva()">✅ Enviar evaluación</button>`
      }
    </div>
  `);
}

async function famFinalizarInteractiva() {
  const tar = FAM_CTX.tareaActiva;
  const cfg = FAM_CTX.cfgActiva || {};
  const pregs = cfg.preguntas || [];
  let total = 0;
  let tieneBreve = false;

  for (const p of pregs) {
    const tipo = String(p.tipo || "unica").toLowerCase();
    const pts = Number(p.puntos || p.pts || 1);
    const resp = FAM_CTX.respuestas[p.id];
    if (tipo === "unica") {
      const corr = Array.isArray(p.correctas) ? Number(p.correctas[0]) : -1;
      if (Number(resp) === corr) total += pts;
    } else if (tipo === "doble" || tipo === "vf") {
      if (Number(resp) === Number(p.correcta)) total += pts;
    } else if (tipo === "breve") {
      tieneBreve = true;
    }
  }

  const idLimpio = String(tar.ID_Tarea).trim();
  const key = `intentos360_${(APP.escuela && APP.escuela.id) || "ESC"}_${APP.sesion.alumno.CI_Alumno}_${idLimpio}`;
  const nuevoIntento = famIntentosUsados_(idLimpio, APP.sesion.entregas || []) + 1;
  localStorage.setItem(key, String(nuevoIntento));

  closeModal();
  toast("⏳ Enviando evaluación...");
  await apiPostEscuela({
    action: "entregarTarea",
    id_tarea: tar.ID_Tarea,
    ci_alumno: APP.sesion.alumno.CI_Alumno,
    respuestas: { ...FAM_CTX.respuestas, __intentos: nuevoIntento },
    foto_url: "",
    puntaje_obtenido: total,
    estado_revision: tieneBreve ? "PENDIENTE_REVISION" : "CALIFICADO"
  });
  toast(`✅ Evaluación enviada (${total} pts automáticos)`);
  recargarDatosApp();
}

function famExportarBoletinPDF() {
  const d = APP.sesion;
  const al = d.alumno || {};
  const bol = d.notasOficialesMEC || {};
  const materias = bol.materias || [];
  const headers = bol.headers || ["Materia", "Calif.", "Col D", "Col E", "Col F", "Col G", "Col H", "Col I"];

  const win = window.open("", "_blank");
  if (!win) return toast("⚠️ Permita ventanas emergentes para imprimir.");
  win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Boletín Oficial</title>
    <style>body{font-family:Arial,sans-serif;padding:18px;color:#0F172A}h2{color:#0F2A54;margin:0 0 6px}table{width:100%;border-collapse:collapse;margin-top:12px;font-size:12px}th,td{border:1px solid #94A3B8;padding:6px 8px}th{background:#0F2A54;color:#fff}</style>
    </head><body>
    <h2>${famEsc_(APP.escuela.nombre)} — Boletín Oficial</h2>
    <div><b>Estudiante:</b> ${famEsc_(al.Apellidos_Nombres)} · <b>CI:</b> ${famEsc_(al.CI_Alumno)} · <b>Curso:</b> ${famEsc_(al.Grado_Curso)} "${famEsc_(al.Seccion)}" (${famEsc_(al.Turno)})</div>
    <table>
      <tr>${headers.map(h => `<th>${famEsc_(h)}</th>`).join("")}</tr>
      ${materias.map(m => `<tr><td>${famEsc_(m.materia)}</td><td>${famEsc_(m.colC)}</td><td>${famEsc_(m.colD)}</td><td>${famEsc_(m.colE)}</td><td>${famEsc_(m.colF)}</td><td>${famEsc_(m.colG)}</td><td>${famEsc_(m.colH)}</td><td>${famEsc_(m.colI)}</td></tr>`).join("")}
    </table>
    ${bol.observacion ? `<p style="margin-top:10px"><b>Observación:</b> ${famEsc_(bol.observacion)}</p>` : ""}
  </body></html>`);
  win.document.close();
  setTimeout(() => { win.focus(); win.print(); }, 250);
}