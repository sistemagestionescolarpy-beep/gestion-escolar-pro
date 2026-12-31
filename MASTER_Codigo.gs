/**
 * API MAESTRA CENTRAL (sistemagestionescolar.py@gmail.com) — v3.5
 * - Modo privado: NO devuelve el listado público de instituciones cliente.
 * - Normaliza ID_Escuela en validación y en resumen_accesos (ESC_001 == ESC_0001).
 * - Parseo seguro de Fecha_Vencimiento (Date o dd/MM/yyyy o yyyy-MM-dd).
 * - Guardas contra columnas faltantes en hoja Clientes.
 * - Usa zona horaria America/Asuncion en los reportes de acceso.
 */
const HOJA_CLIENTES = "Clientes";
const HOJA_LOG_ACCESOS = "LOG_ACCESOS_PADRES";
const DIAS_GRACIA = 5;
const DOMINIO_OFICIAL = "sistemagestionescolarpy-beep.github.io";
const ZONA_HORARIA = "America/Asuncion";

function normIdEscuela_(s) {
  return String(s || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function parseFechaSegura_(val) {
  if (!val) return null;
  if (val instanceof Date && !isNaN(val.getTime())) {
    const d = new Date(val.getTime());
    d.setHours(0, 0, 0, 0);
    return d;
  }
  const s = String(val).trim();
  const mLat = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (mLat) return new Date(Number(mLat[3]), Number(mLat[2]) - 1, Number(mLat[1]));
  const mIso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (mIso) return new Date(Number(mIso[1]), Number(mIso[2]) - 1, Number(mIso[3]));
  const d = new Date(s);
  if (isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
}

function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const origen = params.origin ? String(params.origin) : "";
    if (
      origen &&
      origen.indexOf(DOMINIO_OFICIAL) === -1 &&
      origen.indexOf("localhost") === -1 &&
      origen.indexOf("127.0.0.1") === -1
    ) {
      return responderJSON({ status: "error", mensaje: "Acceso denegado: dominio no autorizado." });
    }

    const accion = params.accion ? String(params.accion).trim().toLowerCase() : "validar";

    if (accion === "log_acceso") {
      registrarAccesoApp({
        idEscuela: params.escuela || "",
        rol: params.rol || "ENCARGADO",
        ciEstudiante: params.ci || "",
        nombreEstudiante: params.nombre || "",
        gradoTurno: params.grado || "",
        dispositivo: params.dispositivo || "App"
      });
      return responderJSON({ status: "ok", mensaje: "Acceso registrado." });
    }

    if (accion === "resumen_accesos") {
      const idEscuela = params.escuela ? String(params.escuela).trim().toUpperCase() : "";
      if (!idEscuela) {
        return responderJSON({ status: "error", mensaje: "Falta parámetro escuela." });
      }
      return responderJSON(obtenerResumenAccesos(idEscuela));
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(HOJA_CLIENTES);
    if (!sheet) return responderJSON({ status: "error", mensaje: "Falta pestaña Clientes." });

    const data = sheet.getDataRange().getValues();
    if (!data || data.length < 2) {
      return responderJSON({ status: "no_encontrado", mensaje: "No hay instituciones registradas." });
    }
    const headers = data[0].map(h => String(h).trim());
    const col = (nombre) => headers.indexOf(nombre);
    const valCol = (row, nombre, def) => {
      const idx = col(nombre);
      return idx >= 0 && row[idx] !== undefined && row[idx] !== null ? row[idx] : def;
    };

    const idBuscadoRaw = params.escuela ? String(params.escuela).trim().toUpperCase() : "";
    if (!idBuscadoRaw) {
      return responderJSON({
        status: "requiere_codigo",
        mensaje: "Ingrese el código institucional asignado a su escuela o colegio."
      });
    }

    const idBuscadoNorm = normIdEscuela_(idBuscadoRaw);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    for (let i = 1; i < data.length; i++) {
      const r = data[i];
      const idFila = String(valCol(r, "ID_Escuela", "")).trim().toUpperCase();
      if (idFila && (idFila === idBuscadoRaw || normIdEscuela_(idFila) === idBuscadoNorm)) {
        const nombre = String(valCol(r, "Nombre_Institucion", "")).trim();
        const subtitulo = String(valCol(r, "Subtitulo", "")).trim();
        const lema = String(valCol(r, "Lema", "")).trim();
        const ciudad = String(valCol(r, "Ciudad_Pais", "")).trim();
        const logoRaw = String(valCol(r, "Logo_URL", "")).trim();
        const logo = (logoRaw.startsWith("http") || logoRaw.startsWith("data:image")) ? logoRaw : "";
        const color = String(valCol(r, "Color_Primario", "#0F2A54")).trim() || "#0F2A54";
        const urlScript = String(valCol(r, "URL_Script_Escuela", "")).trim();
        const rangoGrados = String(valCol(r, "Rango_Grados", "")).trim();
        const turnosRaw = String(valCol(r, "Turnos", "")).trim();
        let estado = String(valCol(r, "Estado_Servicio", "")).trim().toUpperCase();
        const fechaVencRaw = valCol(r, "Fecha_Vencimiento", "");
        const tokenLicencia = String(valCol(r, "Token_Licencia", "")).trim();

        const venc = parseFechaSegura_(fechaVencRaw);
        if (venc && (estado === "ACTIVO" || estado === "PRUEBA")) {
          const corte = new Date(venc.getTime());
          corte.setDate(corte.getDate() + DIAS_GRACIA);
          if (hoy > corte) {
            estado = "SUSPENDIDO";
            const idxEstado = col("Estado_Servicio");
            if (idxEstado >= 0) sheet.getRange(i + 1, idxEstado + 1).setValue("SUSPENDIDO");
          }
        }

        if (estado === "SUSPENDIDO") {
          return responderJSON({
            status: "bloqueado",
            escuela: { id: idFila, nombre, logo, color, estado: "SUSPENDIDO" },
            mensaje: "El servicio de plataforma digital de " + nombre + " se encuentra temporalmente suspendido por gestión administrativa. Comuníquese con la dirección de la institución."
          });
        }

        const turnos = turnosRaw ? turnosRaw.split(",").map(t => t.trim()).filter(Boolean) : ["Mañana"];
        return responderJSON({
          status: "activo",
          escuela: {
            id: idFila, nombre, subtitulo, lema, ciudad, logo, color,
            urlScript, rangoGrados, turnos, estado, token: tokenLicencia
          }
        });
      }
    }

    return responderJSON({ status: "no_encontrado", mensaje: "Código institucional no registrado. Verifique con la dirección de su escuela." });
  } catch (err) {
    return responderJSON({ status: "error", mensaje: err.message });
  }
}

function registrarAccesoApp(datos) {
  if (!datos) {
    Logger.log("Aviso: registrarAccesoApp necesita recibir datos. Para probar desde el editor, ejecuta 'probarRegistroAcceso'.");
    return;
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let hoja = ss.getSheetByName(HOJA_LOG_ACCESOS);

  if (!hoja) {
    hoja = ss.insertSheet(HOJA_LOG_ACCESOS);
    hoja.appendRow(["Fecha_Hora", "ID_Escuela", "Rol", "CI_Estudiante", "Nombre_Estudiante", "Grado_Turno", "Dispositivo"]);
    hoja.getRange("A1:G1").setFontWeight("bold").setBackground("#0F2A54").setFontColor("#FFFFFF");
    hoja.setFrozenRows(1);
  }

  hoja.appendRow([
    new Date(),
    String(datos.idEscuela || "").trim().toUpperCase(),
    String(datos.rol || "ENCARGADO").trim().toUpperCase(),
    String(datos.ciEstudiante || "").trim(),
    String(datos.nombreEstudiante || "").trim(),
    String(datos.gradoTurno || "").trim(),
    String(datos.dispositivo || "App").trim()
  ]);
}

function obtenerResumenAccesos(idEscuela) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const hoja = ss.getSheetByName(HOJA_LOG_ACCESOS);
  if (!hoja) return { status: "ok", totalEventos: 0, resumen: [] };

  const data = hoja.getDataRange().getValues();
  if (data.length <= 1) return { status: "ok", totalEventos: 0, resumen: [] };

  const idNormBus = normIdEscuela_(idEscuela);
  const mapa = {};
  let totalEventos = 0;

  for (let i = 1; i < data.length; i++) {
    const fecha = data[i][0];
    const escNorm = normIdEscuela_(data[i][1]);
    const rol = String(data[i][2] || "").trim().toUpperCase();
    const ci = String(data[i][3] || "").trim();
    const nombre = String(data[i][4] || "").trim();
    const grado = String(data[i][5] || "").trim();
    const dispositivo = String(data[i][6] || "").trim();

    if (escNorm !== idNormBus) continue;
    totalEventos++;

    const clave = ci || nombre || ("SIN_ID_" + i);
    if (!mapa[clave]) {
      mapa[clave] = {
        ci, nombre, grado, rol, dispositivo,
        totalIngresos: 0, ultimoIngreso: null, ultimoIngresoTs: 0
      };
    }

    mapa[clave].totalIngresos++;
    const ts = fecha instanceof Date ? fecha.getTime() : 0;
    if (!mapa[clave].ultimoIngreso || ts > mapa[clave].ultimoIngresoTs) {
      mapa[clave].ultimoIngresoTs = ts;
      mapa[clave].dispositivo = dispositivo || mapa[clave].dispositivo;
      mapa[clave].ultimoIngreso = fecha instanceof Date
        ? Utilities.formatDate(fecha, ZONA_HORARIA, "dd/MM/yyyy HH:mm")
        : String(fecha);
    }
  }

  const resumen = Object.keys(mapa)
    .map(k => {
      const item = mapa[k];
      delete item.ultimoIngresoTs;
      return item;
    })
    .sort((a, b) => b.totalIngresos - a.totalIngresos);

  return { status: "ok", escuela: idEscuela, totalEventos, resumen };
}

function probarRegistroAcceso() {
  registrarAccesoApp({
    idEscuela: "ESC_0001",
    rol: "ENCARGADO",
    ciEstudiante: "1234567",
    nombreEstudiante: "PRUEBA, ALUMNO",
    gradoTurno: "4° Mañana",
    dispositivo: "PC"
  });
}

function responderJSON(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
