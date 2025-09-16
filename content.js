// Funciones utilitarias para obtener el dominio actual
function toHostname(input) {
  let s = (input || "").trim();
  if (!s) return "";
  try { s = new URL(s).hostname; }
  catch {
    try { s = new URL("https://" + s).hostname; }
    catch { return ""; }
  }
  return s.toLowerCase().replace(/\.$/, "");
}
function currentHostname() {
  try { return location.hostname.toLowerCase(); }
  catch { return ""; }
}

// Registro de eventos: envia datos al background.js
function logEvent(tipo, detalle = "") {
  chrome.runtime.sendMessage({
    action: "logEvent",
    payload: {
      tipo,
      detalle,
      url: location.href,
      timestamp: new Date().toISOString()
    }
  });
}

// Muestra una barra de alerta en la parte superior
function mostrarToastSuperior(mensaje) {
  const old = document.getElementById("examBlockToast");
  if (old) old.remove();
  const bar = document.createElement("div");
  bar.id = "examBlockToast";
  bar.textContent = mensaje;
  Object.assign(bar.style, {
    position: "fixed",
    top: "0", left: "0", width: "100%",
    backgroundColor: "#c0392b", color: "white",
    padding: "14px", textAlign: "center",
    fontFamily: "Arial, sans-serif",
    fontSize: "16px", fontWeight: "bold",
    zIndex: 2147483647,
    boxShadow: "0 2px 10px rgba(0,0,0,0.3)",
    opacity: "1", transition: "opacity 0.5s ease"
  });
  document.documentElement.appendChild(bar);
  setTimeout(() => {
    bar.style.opacity = "0";
    setTimeout(() => bar.remove(), 500);
  }, 1800);
}

// Handlers que bloquean acciones prohibidas
function onCopy(e)        { e.preventDefault(); mostrarToastSuperior("⚠️ Acción bloqueada: Copiar"); logEvent("Copiar"); }
function onPaste(e)       { e.preventDefault(); mostrarToastSuperior("⚠️ Acción bloqueada: Pegar"); logEvent("Pegar"); }
function onCut(e)         { e.preventDefault(); mostrarToastSuperior("⚠️ Acción bloqueada: Cortar"); logEvent("Cortar"); }
function onContextMenu(e) { e.preventDefault(); mostrarToastSuperior("⚠️ Acción bloqueada: Menú contextual"); logEvent("Menú contextual"); }

// Detecta cambio de pestaña / pérdida de foco (solo cuando corresponde)
function onBlurWindow() {
  logEvent("Cambio de pestaña o pérdida de foco");
}
function onVisibilityChange() {
  if (document.hidden) logEvent("Cambio de pestaña (visibilitychange)");
}

// Activa/desactiva los bloqueos dependiendo de estado + dominio actual
function syncBlockersWithState() {
  chrome.storage.local.get(["protectionActive", "allowedDomain"], ({ protectionActive, allowedDomain }) => {
    const allowed = toHostname(allowedDomain);
    const here = currentHostname();
    const isAllowedHere = allowed && (here === allowed || here.endsWith("." + allowed));

    if (protectionActive && isAllowedHere) {
      // Activar bloqueos y listeners
      document.addEventListener("copy", onCopy, true);
      document.addEventListener("paste", onPaste, true);
      document.addEventListener("cut", onCut, true);
      document.addEventListener("contextmenu", onContextMenu, true);

      window.addEventListener("blur", onBlurWindow);
      document.addEventListener("visibilitychange", onVisibilityChange);

      // Mensaje de estado
      mostrarToastSuperior("🔒 Protección activa en esta página");
      console.log("[content] Bloqueos ACTIVOS en", location.href);
    } else {
      // Quitar bloqueos y listeners
      document.removeEventListener("copy", onCopy, true);
      document.removeEventListener("paste", onPaste, true);
      document.removeEventListener("cut", onCut, true);
      document.removeEventListener("contextmenu", onContextMenu, true);

      window.removeEventListener("blur", onBlurWindow);
      document.removeEventListener("visibilitychange", onVisibilityChange);

      console.log("[content] Bloqueos INACTIVOS en", location.href);
    }
  });
}

// Al cargar
syncBlockersWithState();

// Reaccionar a cambios desde popup (estado o dominio)
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.protectionActive || changes.allowedDomain)) {
    syncBlockersWithState();
  }
});
