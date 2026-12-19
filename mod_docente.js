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

  // Recargar datos del curso desde el backend
  const idxCurso = document.getElementById("selCursoDocActivo")?.value || 0;
  await cargarCursoDocente(idxCurso);

  // Asegurar que la lista recién creada exista en memoria (por si CoreMotor360 demora o usa otro filtro)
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