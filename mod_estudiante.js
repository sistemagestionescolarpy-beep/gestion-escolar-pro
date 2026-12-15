/**
 * PORTAL ESTUDIANTES Y FAMILIAS - ARCHIVO COMPLETO ACTUALIZADO
 * Incluye Hoja de Evaluación Académica formal con controles interactivos reales
 * (radio buttons, checkboxes, botones V/F, correspondencia y jerarquización).
 */

function iniciarModuloFamilia(data) {
  const esPadre = data.rolIngreso === "ENCARGADO";
  const items = [
    { id: "inicio", ic: "🏠", label: "Inicio", sub: esPadre ? "Vista de encargado" : "Mi progreso" },
    { id: "tareas", ic: "✨", label: esPadre ? "Tareas del hijo/a" : "Mis tareas", sub: "Evaluaciones y entregas" },
    { id: "notas", ic: "📊", label: esPadre ? "Calificaciones" : "Mis notas", sub: "Boletín de proceso" },
    { id: "asistencia", ic: "✅", label: esPadre ? "Asistencia" : "Mi asistencia", sub: "Registro mensual" },
    { id: "uniforme", ic: "👕", label: "Uniforme", sub: "Control diario" },
    ...(esPadre ? [{ id: "aporte", ic: "🤝", label: "Aporte voluntario", sub: "Estado por etapa" }] : []),
    { id: "avisos", ic: "📢", label: "Avisos", sub: "De docentes y dirección" },
    ...(esPadre ? [{ id: "mensajes", ic: "✉️", label: "Mensajes", sub: "Hablar con docentes" }] : []),
    { id: "recursos", ic: "📚", label: "Cuadernillos MEC", sub: "Material de estudio" }
  ];
  construirNavegacion(items, renderVistaFamilia);
  renderVistaFamilia("inicio");
}

function formatearFechaCorta_(f) {
  if (!f) return "Sin fecha límite";
  const s = String(f).trim();
  if (s.includes("T")) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      const dd = String(d.getUTCDate()).padStart(2, "0");
      const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
      const yyyy = d.getUTCFullYear();
      return `${dd}/${mm}/${yyyy}`;
    }
  }
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return s;
}

function renderVistaFamilia(sec) {
  const c = document.getElementById("appContent");
  const s = APP.sesion;
  const al = s.alumno;
  const esPadre = s.rolIngreso === "ENCARGADO";

  if (sec === "inicio") {
    const pendientes = s.tareas.filter(t => !s.entregas.some(e => String(e.ID_Tarea).trim() === String(t.ID_Tarea).trim()));
    const presentes = s.asistencia.filter(a => a.Estado === "P").length;
    c.innerHTML = `
      <div class="card" style="background:linear-gradient(135deg,var(--navy),var(--blue));color:#fff">
        <div style="font-size:18px;font-weight:800">${esPadre ? "Portal de Padres / Encargados" : "¡Hola, " + al.Apellidos_Nombres + "!"}</div>
        <div style="font-size:13px;opacity:.9;margin-top:4px">Estudiante: <b>${al.Apellidos_Nombres}</b> · ${al.Grado_Curso} "${al.Seccion}" — Turno ${al.Turno}</div>
      </div>
      <div class="kpis">
        <div class="kpi amber"><span>Evaluaciones / Tareas</span><b>${pendientes.length}</b><small>Pendientes de entrega</small></div>
        <div class="kpi green"><span>Asistencias</span><b>${presentes}</b><small>Días presentes</small></div>
        <div class="kpi blue"><span>Calificaciones</span><b>${s.calificaciones.length}</b><small>Actividades evaluadas</small></div>
      </div>
      <div class="card">
        <div class="card-title">⚡ Accesos rápidos</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary" onclick="seleccionarMenu('tareas')">✨ Ver evaluaciones (${pendientes.length})</button>
          <button class="btn btn-ghost" onclick="seleccionarMenu('notas')">📊 Ver calificaciones</button>
          ${esPadre ? `<button class="btn btn-ghost" onclick="seleccionarMenu('mensajes')">✉️ Escribir al docente</button>` : ""}
        </div>
      </div>
    `;
  }

  if (sec === "tareas") {
    c.innerHTML = s.tareas.map(t => {
      const idTar = String(t.ID_Tarea).trim();
      const ent = s.entregas.find(e => String(e.ID_Tarea).trim() === idTar);
      let cfg = {};
      try { cfg = JSON.parse(t.Consigna_Preguntas_JSON || "{}"); } catch (e) {}
      const fechaVenc = formatearFechaCorta_(t.Fecha_Vencimiento);

      if (ent) {
        return `
          <div class="card" style="border-left:5px solid var(--green)">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
              <div>
                <span style="font-size:11px;font-weight:800;color:var(--blue);text-transform:uppercase;letter-spacing:.5px">${t.Materia}</span>
                <div class="card-title" style="margin-top:2px">${t.Titulo}</div>
                <div class="card-sub" style="margin:0">Entregado el ${formatearFechaCorta_(ent.Fecha_Entrega)} · Modalidad: ${t.Tipo_Tarea === "INTERACTIVA" ? "Evaluación en línea" : "Trabajo de cuaderno"}</div>
              </div>
              <div style="text-align:right">
                <span class="pill pill-green" style="font-size:13px;padding:6px 12px">✅ ${ent.Puntaje_Obtenido} / ${t.Total_Puntos} pts</span>
              </div>
            </div>
            ${ent.Foto_URL ? `<div style="margin-top:10px"><a href="${ent.Foto_URL}" target="_blank" class="btn btn-ghost">🖼️ Ver evidencia adjunta en Drive ↗</a></div>` : ""}
          </div>
        `;
      }

      if (t.Tipo_Tarea === "INTERACTIVA") {
        const pregs = cfg.preguntas || [];
        return `
          <div class="card" style="border:1.5px solid #CBD5E1;box-shadow:0 4px 14px rgba(15,23,42,.05);padding:0;overflow:hidden">
            <!-- Cabecera formal de examen académico -->
            <div style="background:#F8FAFC;border-bottom:2px solid var(--navy);padding:16px 20px">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px">
                <div>
                  <div style="font-size:11px;font-weight:800;color:var(--navy);text-transform:uppercase;letter-spacing:.8px">${APP.escuela.nombre}</div>
                  <div style="font-size:18px;font-weight:800;color:#0F172A;margin-top:2px">${t.Materia} — ${t.Titulo}</div>
                </div>
                <div style="text-align:right">
                  <span class="pill pill-blue" style="font-size:12px">Total: ${t.Total_Puntos} puntos</span>
                  <div style="font-size:11.5px;color:var(--muted);margin-top:4px">Fecha límite: <b>${fechaVenc}</b></div>
                </div>
              </div>
              <div style="margin-top:10px;padding-top:10px;border-top:1px dashed #CBD5E1;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:12.5px;color:#334155">
                <span><b>Estudiante:</b> ${al.Apellidos_Nombres}</span>
                <span><b>Curso:</b> ${al.Grado_Curso} "${al.Seccion}" · Turno ${al.Turno}</span>
              </div>
            </div>

            <!-- Instrucciones -->
            <div style="background:#EFF6FF;padding:8px 20px;font-size:12px;color:#1E3A8A;border-bottom:1px solid #DBEAFE">
              📌 <b>Instrucciones:</b> Lea atentamente cada ítem y seleccione o escriba la respuesta correcta antes de pulsar <i>Finalizar y entregar evaluación</i>.
            </div>

            <!-- Cuerpo de preguntas -->
            <div style="padding:18px 20px">
              ${pregs.map((q, idx) => famRenderReactivo_(idTar, q, idx)).join("")}

              <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
                <span style="font-size:12px;color:var(--muted)">Verifique todas sus respuestas antes de enviar.</span>
                <button class="btn btn-success" style="padding:11px 22px;font-size:14px" onclick="famEnviarInteractiva('${idTar}')">✅ Finalizar y entregar evaluación</button>
              </div>
            </div>
          </div>
        `;
      } else {
        return `
          <div class="card" style="border-left:5px solid var(--blue)">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:8px">
              <div>
                <span style="font-size:11px;font-weight:800;color:var(--blue);text-transform:uppercase">${t.Materia} · Trabajo de Cuaderno</span>
                <div class="card-title" style="margin-top:2px">${t.Titulo}</div>
              </div>
              <span class="pill pill-amber">Vence: ${fechaVenc} · ${t.Total_Puntos} pts</span>
            </div>
            <div style="background:#F8FAFC;border:1px solid var(--border);border-radius:10px;padding:12px;font-size:13.5px;margin-bottom:12px;line-height:1.5">
              <b>Consigna:</b> ${cfg.consigna || "Realice la actividad en su cuaderno y adjunte una fotografía clara."}
            </div>
            <label style="font-size:12px;font-weight:700;display:block;margin-bottom:6px">📸 Seleccionar fotografía de la tarea realizada:</label>
            <input type="file" id="foto_${idTar}" accept="image/*" class="input" style="margin-bottom:10px">
            <button class="btn btn-primary" onclick="famSubirFotoCuaderno('${idTar}', ${t.Total_Puntos})">📤 Subir evidencia a Drive</button>
          </div>
        `;
      }
    }).join("") || `<div class="card"><div class="card-title">✨ Sin evaluaciones ni tareas pendientes</div><p style="color:var(--muted)">No hay actividades asignadas por el momento.</p></div>`;
  }

  if (sec === "notas") {
    c.innerHTML = `
      <div class="card">
        <div class="card-title">📊 Calificaciones y procesos evaluados</div>
        <div class="card-sub">Resultados registrados en el sistema institucional</div>
        <div class="table-wrap">
          <table>
            <tr><th>Materia</th><th>Actividad / Evaluación</th><th>Etapa</th><th>Logrado</th><th>Total</th></tr>
            ${s.calificaciones.map(n => {
              const ev = s.evaluaciones.find(e => String(e.ID_Eval).trim() === String(n.ID_Eval).trim()) || {};
              return `<tr><td><b>${ev.Materia || "—"}</b></td><td>${ev.Titulo_Actividad || n.ID_Eval}</td><td>${ev.Etapa || "1"}</td><td><span class="pill pill-blue">${n.Puntos_Logrados} pts</span></td><td>${ev.Total_Puntos || "—"} pts</td></tr>`;
            }).join("") || "<tr><td colspan='5'>Aún no hay calificaciones registradas.</td></tr>"}
          </table>
        </div>
      </div>
    `;
  }

  if (sec === "asistencia") {
    const mapEst = {
      P: { txt: "Presente", cls: "pill-green" },
      A: { txt: "Ausente", cls: "pill-red" },
      T: { txt: "Tardía", cls: "pill-amber" },
      J: { txt: "Justificado", cls: "pill-blue" }
    };
    c.innerHTML = `
      <div class="card">
        <div class="card-title">✅ Registro de asistencia</div>
        ${s.asistencia.slice().reverse().map(a => {
          const info = mapEst[a.Estado] || { txt: a.Estado, cls: "pill-gray" };
          return `<div class="list-item"><div style="flex:1"><b>${formatearFechaCorta_(a.Fecha)}</b><br><small style="color:var(--muted)">${a.Observacion || "Asistencia regular"}</small></div><span class="pill ${info.cls}">${info.txt}</span></div>`;
        }).join("") || "<p style='color:var(--muted)'>Sin registros de asistencia cargados.</p>"}
      </div>
    `;
  }

  if (sec === "uniforme") {
    c.innerHTML = `
      <div class="card">
        <div class="card-title">👕 Registro diario de uniforme</div>
        ${s.uniforme.slice().reverse().map(u => `<div class="list-item"><div style="flex:1"><b>${formatearFechaCorta_(u.Fecha)}</b></div><span class="pill ${u.Estado_Uniforme === 'Completo' ? 'pill-green' : 'pill-amber'}">${u.Estado_Uniforme}</span></div>`).join("") || "<p style='color:var(--muted)'>Sin registros de uniforme.</p>"}
      </div>
    `;
  }

  if (sec === "aporte") {
    c.innerHTML = `
      <div class="card">
        <div class="card-title">🤝 Estado de aporte voluntario</div>
        ${s.aporte.map(ap => `<div class="list-item"><div style="flex:1"><b>${ap.ID_Apo.split("_")[1] || "Etapa"}</b></div><span class="pill ${ap.Estado_Aporte === 'Total' ? 'pill-green' : 'pill-amber'}">${ap.Estado_Aporte}</span></div>`).join("") || "<p style='color:var(--muted)'>Sin registros de aporte.</p>"}
      </div>
    `;
  }

  if (sec === "avisos") {
    c.innerHTML = `
      <div class="card">
        <div class="card-title">📢 Avisos y circulares institucionales</div>
        ${s.comunicados.slice().reverse().map(av => `<div class="list-item"><div><b>${av.Titulo}</b> <small style="color:var(--muted)">(${formatearFechaCorta_(av.Fecha)})</small><p style="margin-top:4px;font-size:13.5px">${av.Mensaje}</p></div></div>`).join("") || "<p style='color:var(--muted)'>Sin avisos publicados.</p>"}
      </div>
    `;
  }

  if (sec === "mensajes") {
    c.innerHTML = `
      <div class="card">
        <div class="card-title">✉️ Comunicación con docentes</div>
        <select id="famDocDest" class="select" style="margin-bottom:8px">
          ${s.docentesCurso.map(d => `<option value="${d.CI_Docente}">Docente de ${d.Materia}</option>`).join("")}
        </select>
        <input id="famMsgTxt" class="input" placeholder="Escriba su consulta o justificativo..." style="margin-bottom:8px">
        <button class="btn btn-primary" onclick="famEnviarMensaje()">📤 Enviar mensaje</button>
        <div style="margin-top:14px">
          ${s.mensajes.slice().reverse().map(m => `<div class="list-item"><div><b>${m.Remitente_Nombre}</b> <small>(${m.Fecha_Hora})</small><br>${m.Texto}</div></div>`).join("") || "<small>Sin mensajes previos.</small>"}
        </div>
      </div>
    `;
  }

  if (sec === "recursos") {
    c.innerHTML = `
      <div class="card">
        <div class="card-title">📚 Cuadernillos del MEC y materiales de apoyo</div>
        ${s.recursos.map(r => `<div class="list-item"><div style="flex:1"><b>${r.Titulo}</b><br><small>${r.Materia}</small></div><a href="${r.URL_Enlace}" target="_blank" class="btn btn-ghost">Abrir ↗</a></div>`).join("") || "<p style='color:var(--muted)'>No hay cuadernillos cargados aún.</p>"}
      </div>
    `;
  }
}

/**
 * Renderiza cada pregunta con formato académico y controles interactivos reales
 */
function famRenderReactivo_(idTar, q, idx) {
  const letras = ["a", "b", "c", "d", "e", "f"];
  const enunciadoLimpio = String(q.enunciado || "").trim();
  const enunciadoCap = enunciadoLimpio ? enunciadoLimpio.charAt(0).toUpperCase() + enunciadoLimpio.slice(1) : "";
  const tipo = String(q.tipo || "UNICA").toUpperCase();
  const opciones = Array.isArray(q.opciones) ? q.opciones : [];

  let controlHTML = "";

  if (tipo === "UNICA" && opciones.length > 0) {
    controlHTML = `
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">
        ${opciones.map((op, i) => `
          <label style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:#fff;border:1.5px solid #E2E8F0;border-radius:10px;cursor:pointer;font-size:14px;transition:all .15s">
            <input type="radio" name="resp_${idTar}_${q.id}" value="${String(op).trim()}" style="width:17px;height:17px;accent-color:var(--navy)">
            <span><b style="color:var(--navy)">${letras[i] || (i + 1)})</b> ${String(op).trim()}</span>
          </label>
        `).join("")}
      </div>
    `;
  } else if (tipo === "MULTIPLE" && opciones.length > 0) {
    controlHTML = `
      <div style="font-size:11.5px;color:var(--muted);margin-top:4px">(Puede marcar más de una opción)</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">
        ${opciones.map((op, i) => `
          <label style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:#fff;border:1.5px solid #E2E8F0;border-radius:10px;cursor:pointer;font-size:14px">
            <input type="checkbox" name="resp_${idTar}_${q.id}" value="${String(op).trim()}" style="width:17px;height:17px;accent-color:var(--navy)">
            <span><b style="color:var(--navy)">${letras[i] || (i + 1)})</b> ${String(op).trim()}</span>
          </label>
        `).join("")}
      </div>
    `;
  } else if (tipo === "VF") {
    const opsVF = opciones.length >= 2 ? opciones : ["Verdadero", "Falso"];
    controlHTML = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;max-width:380px">
        ${opsVF.map(op => {
          const val = String(op).trim();
          const labelCap = val.charAt(0).toUpperCase() + val.slice(1).toLowerCase();
          return `
            <label style="display:flex;align-items:center;justify-content:center;gap:8px;padding:10px 14px;background:#fff;border:1.5px solid #CBD5E1;border-radius:10px;cursor:pointer;font-weight:700;font-size:14px">
              <input type="radio" name="resp_${idTar}_${q.id}" value="${val}" style="width:17px;height:17px;accent-color:var(--navy)">
              <span>${labelCap}</span>
            </label>
          `;
        }).join("")}
      </div>
    `;
  } else if (tipo === "CORRESPONDENCIA") {
    // Formato esperado en q.correcta: "A=B; C=D"
    const pares = String(q.correcta || "").split(";").map(p => p.split("=").map(x => x.trim())).filter(p => p.length === 2);
    const derechas = pares.map(p => p[1]).sort();
    if (pares.length > 0) {
      controlHTML = `
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">
          ${pares.map((par, i) => `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:#fff;padding:8px 12px;border:1px solid #E2E8F0;border-radius:8px;flex-wrap:wrap">
              <span style="font-size:13.5px;font-weight:600">${i + 1}. ${par[0]}</span>
              <select class="select corr-sel-${idTar}-${q.id}" data-izq="${par[0]}" style="max-width:240px">
                <option value="">-- Seleccione pareja --</option>
                ${derechas.map(d => `<option value="${d}">${d}</option>`).join("")}
              </select>
            </div>
          `).join("")}
        </div>
      `;
    } else {
      controlHTML = `<input id="resp_${idTar}_${q.id}" class="input" placeholder="Escriba su respuesta..." style="margin-top:10px">`;
    }
  } else if (tipo === "JERARQUIZACION") {
    const pasos = String(q.correcta || "").split(",").map(x => x.trim()).filter(Boolean);
    const desordenados = pasos.slice().sort();
    if (pasos.length > 1) {
      controlHTML = `
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">
          ${pasos.map((_, i) => `
            <div style="display:flex;align-items:center;gap:10px;background:#fff;padding:8px 12px;border:1px solid #E2E8F0;border-radius:8px">
              <span style="font-weight:800;color:var(--navy);min-width:65px">Paso ${i + 1}:</span>
              <select class="select jer-sel-${idTar}-${q.id}" style="flex:1">
                <option value="">-- Seleccione elemento --</option>
                ${desordenados.map(el => `<option value="${el}">${el}</option>`).join("")}
              </select>
            </div>
          `).join("")}
        </div>
      `;
    } else {
      controlHTML = `<input id="resp_${idTar}_${q.id}" class="input" placeholder="Escriba el orden correcto..." style="margin-top:10px">`;
    }
  } else {
    controlHTML = `
      <textarea id="resp_${idTar}_${q.id}" class="textarea" rows="2" placeholder="Escriba aquí su respuesta..." style="margin-top:10px;background:#fff;min-height:60px"></textarea>
    `;
  }

  return `
    <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:14px 16px;margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
        <div style="font-size:14.5px;font-weight:700;color:#0F172A;line-height:1.4">
          <span style="display:inline-block;background:var(--navy);color:#fff;border-radius:6px;padding:1px 8px;font-size:12.5px;margin-right:6px">${idx + 1}</span>
          ${enunciadoCap}
        </div>
        <span style="font-size:12px;font-weight:700;color:var(--muted);white-space:nowrap">(${q.pts} ${Number(q.pts) === 1 ? "punto" : "puntos"})</span>
      </div>
      ${controlHTML}
    </div>
  `;
}

async function famEnviarInteractiva(idTarea) {
  const tarea = APP.sesion.tareas.find(t => String(t.ID_Tarea).trim() === String(idTarea).trim());
  const cfg = JSON.parse(tarea.Consigna_Preguntas_JSON || "{}");
  let puntaje = 0;
  const respuestas = {};

  for (const q of (cfg.preguntas || [])) {
    const tipo = String(q.tipo || "UNICA").toUpperCase();
    const correctaNorm = String(q.correcta || "").trim().toLowerCase();
    let valAlumno = "";

    if (tipo === "UNICA" || tipo === "VF") {
      const checked = document.querySelector(`input[name="resp_${idTarea}_${q.id}"]:checked`);
      valAlumno = checked ? checked.value.trim() : "";
    } else if (tipo === "MULTIPLE") {
      const checks = Array.from(document.querySelectorAll(`input[name="resp_${idTarea}_${q.id}"]:checked`)).map(c => c.value.trim());
      valAlumno = checks.join(", ");
    } else if (tipo === "CORRESPONDENCIA") {
      const sels = Array.from(document.querySelectorAll(`.corr-sel-${idTarea}-${q.id}`));
      if (sels.length > 0) {
        valAlumno = sels.map(s => `${s.dataset.izq}=${s.value}`).join("; ");
      } else {
        valAlumno = (document.getElementById(`resp_${idTarea}_${q.id}`)?.value || "").trim();
      }
    } else if (tipo === "JERARQUIZACION") {
      const sels = Array.from(document.querySelectorAll(`.jer-sel-${idTarea}-${q.id}`));
      if (sels.length > 0) {
        valAlumno = sels.map(s => s.value).join(", ");
      } else {
        valAlumno = (document.getElementById(`resp_${idTarea}_${q.id}`)?.value || "").trim();
      }
    } else {
      valAlumno = (document.getElementById(`resp_${idTarea}_${q.id}`)?.value || "").trim();
    }

    respuestas[q.id] = valAlumno;

    // Comparación flexible (ignora mayúsculas/minúsculas y espacios extra)
    const valNorm = valAlumno.toLowerCase().replace(/\s+/g, " ");
    const corrNorm = correctaNorm.replace(/\s+/g, " ");

    if (tipo === "MULTIPLE") {
      const arrAl = valNorm.split(",").map(x => x.trim()).filter(Boolean).sort();
      const arrCo = corrNorm.split(",").map(x => x.trim()).filter(Boolean).sort();
      if (arrAl.length > 0 && arrAl.join("|") === arrCo.join("|")) {
        puntaje += Number(q.pts || 0);
      }
    } else if (tipo === "CORRESPONDENCIA") {
      const arrAl = valNorm.split(";").map(x => x.trim()).filter(Boolean).sort();
      const arrCo = corrNorm.split(";").map(x => x.trim()).filter(Boolean).sort();
      if (arrAl.length > 0 && arrAl.join("|") === arrCo.join("|")) {
        puntaje += Number(q.pts || 0);
      }
    } else {
      if (valNorm && valNorm === corrNorm) {
        puntaje += Number(q.pts || 0);
      }
    }
  }

  toast("⏳ Enviando evaluación y registrando puntaje...");
  await apiPostEscuela({
    action: "entregarTarea",
    id_tarea: idTarea,
    ci_alumno: APP.sesion.alumno.CI_Alumno,
    respuestas,
    puntaje_obtenido: puntaje,
    estado_revision: "AUTOCORREGIDO"
  });
  toast(`✅ Evaluación entregada · Puntaje obtenido: ${puntaje} / ${tarea.Total_Puntos} pts`);
  recargarDatosApp();
}

function famSubirFotoCuaderno(idTarea, totalPts) {
  const input = document.getElementById(`foto_${idTarea}`);
  if (!input.files || !input.files[0]) return toast("Seleccione una foto de su cuaderno primero.");
  const reader = new FileReader();
  reader.onload = async function (e) {
    toast("⏳ Subiendo fotografía a Google Drive...");
    await apiPostEscuela({
      action: "entregarTarea",
      id_tarea: idTarea,
      ci_alumno: APP.sesion.alumno.CI_Alumno,
      foto_url: e.target.result,
      puntaje_obtenido: totalPts,
      estado_revision: "ENTREGADO"
    });
    toast("✅ Tarea enviada correctamente");
    recargarDatosApp();
  };
  reader.readAsDataURL(input.files[0]);
}

async function famEnviarMensaje() {
  const texto = document.getElementById("famMsgTxt").value.trim();
  if (!texto) return;
  await apiPostEscuela({
    action: "enviarMensaje",
    ci_alumno: APP.sesion.alumno.CI_Alumno,
    remitente_rol: "ENCARGADO",
    remitente_nombre: APP.sesion.alumno.Nombre_Encargado || "Encargado de " + APP.sesion.alumno.Apellidos_Nombres,
    destinatario_ci: document.getElementById("famDocDest").value,
    texto
  });
  toast("📤 Mensaje enviado al docente");
  recargarDatosApp();
}