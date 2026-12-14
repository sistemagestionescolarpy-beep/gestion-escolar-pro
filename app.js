window.addEventListener("DOMContentLoaded", () => {
  // Limpia cualquier Service Worker viejo en caché para evitar archivos desactualizados
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister()));
  }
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
