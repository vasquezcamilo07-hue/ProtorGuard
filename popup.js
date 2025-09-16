//Elementos del popup
const toggleBtn = document.getElementById("toggleBtn");
const statusText = document.getElementById("statusText");
const urlInput  = document.getElementById("urlInput");
const downloadBtn = document.getElementById("downloadReportBtn");
const clearBtn = document.getElementById("clearLogBtn");

// Convierte lo que el usuario pega a hostname limpio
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

//Actualiza interfaz segun estado actual
async function updateUI() {
  const { protectionActive, allowedDomain } = await chrome.storage.local.get(["protectionActive", "allowedDomain"]);
  statusText.textContent = protectionActive ? "✅ Protección ACTIVA" : "❌ Protección INACTIVA";
  statusText.className = protectionActive ? "activeStatus" : "inactiveStatus";
  toggleBtn.textContent = protectionActive ? "Desactivar protección" : "Activar protección";
  toggleBtn.classList.toggle("active", protectionActive);

  if (allowedDomain) {
    urlInput.placeholder = allowedDomain;
  }
}

// Evento: Activar / Desactivar proteccion
toggleBtn.addEventListener("click", async () => {
  const { protectionActive } = await chrome.storage.local.get("protectionActive");

  if (!protectionActive) {
    const raw = urlInput.value.trim();
    const host = toHostname(raw);
    if (!host) {
      alert("Ingresa una URL o dominio válido.");
      return;
    }
    await chrome.storage.local.set({ protectionActive: true, allowedDomain: host });
    console.log("[popup] Activado con dominio:", host);
    
  } else {
    const pwd = prompt("Contraseña para desactivar:");
    if (pwd !== "claveSegura123") {
      alert("Contraseña incorrecta.");
      return;
    }
    await chrome.storage.local.set({ protectionActive: false });
    console.log("[popup Proteccion desactivada");
  }

  updateUI();
});

// Descargar reporte en Excel
downloadBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ action: "getLog" }, (eventLog) => {
    if (!eventLog || eventLog.length === 0) {
      alert("No hay eventos registrados.");
      return;
    }

    let table = `<table border="1">
      <tr><th>Fecha/Hora</th><th>Acción</th><th>Detalle</th><th>URL</th></tr>`;
    for (const e of eventLog) {
      table += `<tr>
        <td>${e.timestamp}</td>
        <td>${e.tipo}</td>
        <td>${e.detalle || ""}</td>
        <td>${e.url}</td>
      </tr>`;
    }
    table += "</table>";

    const blob = new Blob([table], { type: "application/vnd.ms-excel" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "reporte_examen.xls";
    a.click();
    URL.revokeObjectURL(url);
  });
});

// Limpiar registros
clearBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ action: "clearLog" });
  alert("Registros borrados.");
});

//Inicializacion
updateUI();
