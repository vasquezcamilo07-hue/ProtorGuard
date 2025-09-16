// ID de la regla de bloqueo
const RULE_ID = 1001;

// Normaliza dominios (sin https:// ni rutas)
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

// Aplica/limpia reglas de bloqueo dinamico según estado + dominio permitido
async function applyRules() {
  const { protectionActive, allowedDomain } = await chrome.storage.local.get([
    "protectionActive",
    "allowedDomain"
  ]);

  // Limpia regla previa
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [RULE_ID] });

  if (!protectionActive) {
    console.log("[bg] Protección INACTIVA. Sin reglas.");
    return;
  }

  const host = toHostname(allowedDomain);
  if (!host) {
    console.warn("[bg] allowedDomain vacío o inválido. No se aplican reglas.");
    return;
  }

  // Regla: redirige TODO (main_frame) a blocked.html, excepto el dominio permitido
  const rule = {
    id: RULE_ID,
    priority: 1,
    action: {
      type: "redirect",
      redirect: { extensionPath: "/blocked.html" }
    },
    condition: {
      // Coincide con cualquier http/https
      urlFilter: "http",
      resourceTypes: ["main_frame"],
      // Excluir el dominio permitido (no aplica la redirección allí)
      excludedRequestDomains: [host]
    }
  };

  try {
    await chrome.declarativeNetRequest.updateDynamicRules({ addRules: [rule] });
    console.log("[bg] Regla aplicada. Dominio permitido:", host);
  } catch (e) {
    console.error("[bg] Error al agregar regla DNR:", e);
  }
}

// Se ejecuta al instalar, iniciar el navegador o cambiar la onfiguracion
chrome.runtime.onInstalled.addListener(() => applyRules());
chrome.runtime.onStartup.addListener(() => applyRules());
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.protectionActive || changes.allowedDomain)) {
    applyRules();
  }
});

// Registro de intentos de fraude
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "logEvent") {
    chrome.storage.local.get({ eventLog: [] }, ({ eventLog }) => {
      eventLog.push(msg.payload);
      chrome.storage.local.set({ eventLog });
      console.log("[bg] Evento registrado:", msg.payload);
    });
  }
  if (msg.action === "getLog") {
    chrome.storage.local.get({ eventLog: [] }, ({ eventLog }) => {
      sendResponse(eventLog);
    });
    return true; // respuesta async
  }
  if (msg.action === "clearLog") {
    chrome.storage.local.set({ eventLog: [] });
  }
});
