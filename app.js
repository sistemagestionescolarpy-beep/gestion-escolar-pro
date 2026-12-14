const API_MAESTRA_URL = "https://script.google.com/macros/s/AKfycbxzju2dTOPj1_DIbpX2etGuPpTOqiIgCWjf35yr-_zXAaJk7D9E1fxskMro3Prhuwpg/exec";
const LOGO_DEFAULT = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='32' fill='%230F4C81'/><path d='M32 14L12 24l20 10 20-10-20-10zm-12 16v10c0 5 5.4 9 12 9s12-4 12-9V30l-12 6-12-6z' fill='%23fff'/></svg>";

window.APP = {
  escuela: null,
  rol: null,
  sesion: null
};

window.addEventListener("DOMContentLoaded", () => {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  const params = new URLSearchParams(window.location.search);
  const idUrl = params.get("escuela");
  const idGuardado = localStorage.getItem("saas_id_escuela");

  if (idUrl) {
    localStorage.setItem("saas_id_escuela", idUrl.toUpperCase());
    cargarConfigEscuela(idUrl.toUpperCase());
  } else if (idGuardado) {
    cargarConfigEscuela(idGuardado);
  } else {
    cargarSelectorEscuelas();
  }
});

function mostrarVista(id) {
  ["viewLoading", "viewSelector", "viewBloqueado", "viewLogin",
   "portalDireccion", "portalDocente", "portalEstudiante", "portalEncargado"]
    .forEach(v => document.getElementById(v).classList.add("hidden"));
  document.getElementById(id).classList.remove("hidden");
  const enPortal = id.startsWith("portal");
  document.getElementById("btnCerrarSesion").classList.toggle("hidden", !enPortal);
}

async function cargarSelectorEscuelas() {
  mostrarVista("viewLoading");
  try {
    const res = await fetch(API_MAESTRA_URL);
    const data = await res.json();
    const cont = document.getElementById("listaEscuelas");
    cont.innerHTML = "";
    (data.escuelas || []).forEach(esc => {
      const div = document.createElement("div");
      div.className = "school-item";
      div.innerHTML = `<img src="${esc.logo || LOGO_DEFAULT}"/><div><strong>${esc.nombre}</strong><br/><small>Código: ${esc.id}</small></div>`;
      div.onclick = () => { localStorage.setItem("saas_id_escuela", esc.id); cargarConfigEscuela(esc.id); };
      cont.appendChild(div);
    });
    mostrarVista("viewSelector");
  } catch (e) {
    document.getElementById("viewLoading").innerText = "Error de conexión con el servidor maestro.";
  }
}

async function cargarConfigEscuela(idEscuela) {
  mostrarVista("viewLoading");
  try {
    const res = await fetch(`${API_MAESTRA_URL}?escuela=${encodeURIComponent(idEscuela)}`);
    const data = await res.json();
    if (data.status === "bloqueado") {
      aplicarBranding(data.escuela);
      document.getElementById("blockLogo").src = data.escuela.logo || LOGO_DEFAULT;
      document.getElementById("blockMensaje").innerText = data.mensaje;
      mostrarVista("viewBloqueado");
      return;
    }
    if (data.status === "activo") {
      APP.escuela = data.escuela;
      aplicarBranding(APP.escuela);
      mostrarVista("viewLogin");
      return;
    }
    localStorage.removeItem("saas_id_escuela");
    cargarSelectorEscuelas();
  } catch (e) {
    document.getElementById("viewLoading").innerText = "No se pudo verificar la institución.";
  }
}

function aplicarBranding(esc) {
  const color = esc.color || "#0F4C81";
  document.documentElement.style.setProperty("--primary", color);
  document.getElementById("metaThemeColor").setAttribute("content", color);
  document.getElementById("headerLogo").src = esc.logo || LOGO_DEFAULT;
  document.getElementById("headerNombre").innerText = esc.nombre;
  document.title = esc.nombre;
  document.getElementById("appHeader").classList.remove("hidden");
}

function cambiarEscuela() {
  localStorage.removeItem("saas_id_escuela");
  window.history.replaceState({}, document.title, window.location.pathname);
  document.getElementById("appHeader").classList.add("hidden");
  cargarSelectorEscuelas();
}

function cerrarSesion() {
  APP.sesion = null;
  APP.rol = null;
  mostrarVista("viewLogin");
}

function ajustarCamposLogin() {
  const rol = document.getElementById("selectRolLogin").value;
  const requierePin = (rol === "DOCENTE" || rol === "ADMIN");
  document.getElementById("grupoPinLogin").classList.toggle("hidden", !requierePin);
  document.getElementById("lblCiLogin").innerText =
    rol === "ENCARGADO" ? "Cédula del Encargado o del Estudiante (sin puntos)" : "Cédula de Identidad (sin puntos)";
}

async function iniciarSesion() {
  const rol = document.getElementById("selectRolLogin").value;
  const ci = document.getElementById("inputCiLogin").value.trim();
  const pin = document.getElementById("inputPinLogin").value.trim();
  if (!ci) return alert("Ingrese su número de cédula.");

  mostrarVista("viewLoading");
  try {
    if (rol === "DOCENTE" || rol === "ADMIN") {
      if (!pin) { alert("Ingrese su PIN."); mostrarVista("viewLogin"); return; }
      const url = `${APP.escuela.urlScript}?action=loginDocente&ci=${encodeURIComponent(ci)}&pin=${encodeURIComponent(pin)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.status !== "ok") { alert(data.mensaje); mostrarVista("viewLogin"); return; }

      if (rol === "ADMIN" && String(data.usuario.rol).toUpperCase() !== "ADMIN") {
        alert("Su usuario no tiene permisos de Dirección.");
        mostrarVista("viewLogin");
        return;
      }
      APP.rol = rol;
      APP.sesion = data;
      if (rol === "ADMIN") {
        iniciarPortalDireccion(data);
        mostrarVista("portalDireccion");
      } else {
        iniciarPortalDocente(data);
        mostrarVista("portalDocente");
      }
    } else {
      const url = `${APP.escuela.urlScript}?action=loginFamilia&rol=${rol}&ci=${encodeURIComponent(ci)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.status !== "ok") { alert(data.mensaje); mostrarVista("viewLogin"); return; }

      APP.rol = rol;
      APP.sesion = data;
      if (rol === "ESTUDIANTE") {
        iniciarPortalEstudiante(data);
        mostrarVista("portalEstudiante");
      } else {
        iniciarPortalEncargado(data);
        mostrarVista("portalEncargado");
      }
    }
  } catch (e) {
    alert("Error de conexión con la base de datos de la institución.");
    mostrarVista("viewLogin");
  }
}

// Helper global para enviar datos POST al Apps Script de la escuela
async function apiPostEscuela(payload) {
  const res = await fetch(APP.escuela.urlScript, {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return await res.json();
}

// Helper global para descargar CSV/Excel compatible con Excel/MEC
function descargarExcelCSV(nombreArchivo, filasArray) {
  const csv = "\uFEFF" + filasArray.map(fila =>
    fila.map(celda => `"${String(celda ?? "").replace(/"/g, '""')}"`).join(";")
  ).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = nombreArchivo;
  link.click();
}
