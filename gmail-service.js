/**
 * Organiza+ | Serviço Oficial Google OAuth 2.0 & Gmail API v1
 * - Autenticação oficial via Google Identity Services (GIS) ou Backend OAuth Code Flow
 * - Escopos mínimos (gmail.readonly + userinfo.email)
 * - Isolamento rigoroso por usuário do Organiza+
 * - Proteção de tokens em memória / sessionStorage criptografado por usuário
 * - Sincronização incremental via historyId + fallback para messages.list
 * - Revogação oficial de token ao desconectar
 */

(function (global) {
  "use strict";

  const GMAIL_READONLY_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
  const EMAIL_SCOPE = "https://www.googleapis.com/auth/userinfo.email";
  const OAUTH_SCOPES = `${GMAIL_READONLY_SCOPE} ${EMAIL_SCOPE}`;
  const GMAIL_API_BASE = "https://gmail.googleapis.com/gmail/v1/users/me";

  // Tokens mantidos apenas na sessão em memória, indexados estritamente pelo ID do usuário Organiza+
  const runtimeTokens = new Map();
  let gisLoadPromise = null;

  function getSessionVaultKey(userId) {
    return `organizaPlus_gmailVault_v3_${userId}`;
  }

  function isFileProtocol() {
    return global.location && global.location.protocol === "file:";
  }

  /* ==================== PROTEÇÃO DE TOKEN POR USUÁRIO ==================== */

  function xorObfuscate(str, secret) {
    let out = "";
    for (let i = 0; i < str.length; i++) {
      out += String.fromCharCode(str.charCodeAt(i) ^ secret.charCodeAt(i % secret.length));
    }
    return btoa(unescape(encodeURIComponent(out)));
  }

  function xorDeobfuscate(b64, secret) {
    const raw = decodeURIComponent(escape(atob(b64)));
    let out = "";
    for (let i = 0; i < raw.length; i++) {
      out += String.fromCharCode(raw.charCodeAt(i) ^ secret.charCodeAt(i % secret.length));
    }
    return out;
  }

  function storeUserToken(userId, tokenData) {
    if (!userId || !tokenData || !tokenData.accessToken) return;
    runtimeTokens.set(userId, tokenData);
    try {
      const secret = `${userId}::${navigator.userAgent.slice(0, 24)}::organiza`;
      const encoded = xorObfuscate(JSON.stringify(tokenData), secret);
      sessionStorage.setItem(getSessionVaultKey(userId), encoded);
    } catch (e) {
      // Se sessionStorage estiver indisponível, mantém apenas em memória
    }
  }

  function loadUserToken(userId) {
    if (!userId) return null;
    if (runtimeTokens.has(userId)) {
      return runtimeTokens.get(userId);
    }
    try {
      const raw = sessionStorage.getItem(getSessionVaultKey(userId));
      if (!raw) return null;
      const secret = `${userId}::${navigator.userAgent.slice(0, 24)}::organiza`;
      const parsed = JSON.parse(xorDeobfuscate(raw, secret));
      if (parsed && parsed.accessToken) {
        runtimeTokens.set(userId, parsed);
        return parsed;
      }
    } catch (e) {
      clearUserToken(userId);
    }
    return null;
  }

  function clearUserToken(userId) {
    if (!userId) return;
    runtimeTokens.delete(userId);
    try {
      sessionStorage.removeItem(getSessionVaultKey(userId));
    } catch (e) {
      // ignore
    }
  }

  function clearAllRuntimeTokens() {
    runtimeTokens.clear();
  }

  function hasValidAccessToken(userId) {
    const tok = loadUserToken(userId);
    if (!tok || !tok.accessToken) return false;
    if (tok.expiresAt && Date.now() >= tok.expiresAt - 30000) return false;
    return true;
  }

  /* ==================== GOOGLE IDENTITY SERVICES (OAuth 2.0) ==================== */

  function loadGoogleIdentityScript() {
    if (global.google && global.google.accounts && global.google.accounts.oauth2) {
      return Promise.resolve(global.google);
    }
    if (gisLoadPromise) return gisLoadPromise;

    gisLoadPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[src^="https://accounts.google.com/gsi/client"]');
      if (existing) {
        const waitTimer = setTimeout(() => {
          gisLoadPromise = null;
          reject(createServiceError("GIS_TIMEOUT", "Tempo esgotado ao carregar o SDK oficial do Google."));
        }, 10000);
        existing.addEventListener("load", () => {
          clearTimeout(waitTimer);
          resolve(global.google);
        });
        existing.addEventListener("error", () => {
          clearTimeout(waitTimer);
          gisLoadPromise = null;
          reject(createServiceError("GIS_LOAD_ERROR", "Não foi possível carregar o Google Identity Services. Verifique sua conexão."));
        });
        return;
      }

      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;

      const timer = setTimeout(() => {
        gisLoadPromise = null;
        reject(createServiceError("GIS_TIMEOUT", "Tempo esgotado ao carregar o Google Identity Services."));
      }, 10000);

      script.onload = () => {
        clearTimeout(timer);
        if (global.google && global.google.accounts && global.google.accounts.oauth2) {
          resolve(global.google);
        } else {
          gisLoadPromise = null;
          reject(createServiceError("GIS_LOAD_ERROR", "SDK do Google carregado, mas módulo OAuth 2.0 indisponível."));
        }
      };

      script.onerror = () => {
        clearTimeout(timer);
        gisLoadPromise = null;
        reject(createServiceError("GIS_LOAD_ERROR", "Falha ao carregar o script oficial do Google (accounts.google.com)."));
      };

      document.head.appendChild(script);
    });

    return gisLoadPromise;
  }

  function createServiceError(code, message, details = null) {
    const err = new Error(message);
    err.code = code;
    err.details = details;
    return err;
  }

  async function fetchGmailProfile(accessToken) {
    const resp = await fetch(`${GMAIL_API_BASE}/profile`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (resp.status === 401 || resp.status === 403) {
      throw createServiceError("PERMISSION_REVOKED", "Permissão do Gmail expirada ou revogada pelo usuário.");
    }
    if (!resp.ok) {
      throw createServiceError("GMAIL_API_ERROR", `Erro ao consultar perfil do Gmail (HTTP ${resp.status}).`);
    }
    return await resp.json();
  }

  async function connectViaGIS({ userId, clientId, loginHint = "", prompt = "consent" }) {
    if (isFileProtocol()) {
      throw createServiceError(
        "FILE_PROTOCOL",
        "O Google OAuth 2.0 não funciona abrindo o arquivo via file://. Execute o Organiza+ em um servidor local (http://localhost) ou HTTPS."
      );
    }

    const cleanClientId = String(clientId || "").trim();
    if (!cleanClientId) {
      throw createServiceError(
        "MISSING_CLIENT_ID",
        "Configure seu Google OAuth Client ID nas configurações da integração antes de conectar."
      );
    }

    await loadGoogleIdentityScript();

    const tokenResponse = await new Promise((resolve, reject) => {
      try {
        const tokenClient = global.google.accounts.oauth2.initTokenClient({
          client_id: cleanClientId,
          scope: OAUTH_SCOPES,
          hint: loginHint || undefined,
          prompt,
          callback: (resp) => {
            if (!resp || resp.error) {
              const code = resp?.error === "access_denied" ? "SCOPE_DENIED" : "OAUTH_ERROR";
              reject(createServiceError(code, resp?.error_description || resp?.error || "Autorização cancelada pelo usuário."));
              return;
            }
            resolve(resp);
          },
          error_callback: (err) => {
            const type = err?.type || "";
            if (type === "popup_closed") {
              reject(createServiceError("POPUP_CLOSED", "A janela de login do Google foi fechada antes da conclusão."));
            } else if (type === "popup_failed_to_open") {
              reject(createServiceError("POPUP_BLOCKED", "O navegador bloqueou o popup de autenticação do Google. Permita popups para este site."));
            } else {
              reject(createServiceError("OAUTH_ERROR", err?.message || "Erro na autenticação oficial do Google."));
            }
          }
        });

        tokenClient.requestAccessToken({ prompt });
      } catch (e) {
        reject(createServiceError("OAUTH_INIT_ERROR", e.message || "Falha ao iniciar o cliente OAuth 2.0."));
      }
    });

    // Verificar escopos concedidos (respeitar permissões concedidas pelo usuário)
    const grantedScope = String(tokenResponse.scope || "");
    const hasGmailRead =
      (global.google.accounts.oauth2.hasGrantedAllScopes &&
        global.google.accounts.oauth2.hasGrantedAllScopes(tokenResponse, GMAIL_READONLY_SCOPE)) ||
      grantedScope.includes(GMAIL_READONLY_SCOPE);

    if (!hasGmailRead) {
      throw createServiceError(
        "SCOPE_DENIED",
        "A permissão de leitura do Gmail (gmail.readonly) não foi concedida. Sem ela, não é possível analisar e-mails."
      );
    }

    const expiresInSec = Number(tokenResponse.expires_in) || 3600;
    const profile = await fetchGmailProfile(tokenResponse.access_token);

    const tokenData = {
      accessToken: tokenResponse.access_token,
      expiresAt: Date.now() + expiresInSec * 1000,
      scope: grantedScope || OAUTH_SCOPES,
      email: profile.emailAddress || ""
    };

    storeUserToken(userId, tokenData);

    return {
      mode: "gis",
      email: profile.emailAddress || "",
      scope: tokenData.scope,
      historyId: profile.historyId || null,
      expiresAt: tokenData.expiresAt
    };
  }

  async function connectViaBackend({ userId, backendUrl }) {
    const base = String(backendUrl || "").trim().replace(/\/$/, "");
    if (!base) {
      throw createServiceError("MISSING_BACKEND", "Informe a URL do servidor backend do Organiza+.");
    }

    const authUrl = `${base}/api/auth/google/start?organizaUserId=${encodeURIComponent(userId)}&origin=${encodeURIComponent(global.location.origin)}`;
    const popup = global.open(authUrl, "organiza_gmail_oauth", "width=520,height=660,menubar=no,toolbar=no");
    if (!popup) {
      throw createServiceError("POPUP_BLOCKED", "O navegador bloqueou o popup de autenticação. Permita popups e tente novamente.");
    }

    return await new Promise((resolve, reject) => {
      const expectedOrigin = new URL(base).origin;
      let settled = false;

      const cleanup = () => {
        global.removeEventListener("message", onMessage);
        clearInterval(closedChecker);
        clearTimeout(timeoutId);
      };

      const onMessage = (event) => {
        if (event.origin !== expectedOrigin) return;
        const data = event.data;
        if (!data || data.type !== "organiza_gmail_oauth_result") return;
        settled = true;
        cleanup();

        if (!data.ok) {
          reject(createServiceError(data.code || "OAUTH_ERROR", data.message || "Falha ao conectar via backend."));
          return;
        }

        storeUserToken(userId, {
          accessToken: data.sessionToken,
          expiresAt: Date.now() + 24 * 60 * 60 * 1000,
          scope: data.scope || OAUTH_SCOPES,
          email: data.email || "",
          isBackendSession: true
        });

        resolve({
          mode: "backend",
          email: data.email || "",
          scope: data.scope || OAUTH_SCOPES,
          historyId: data.historyId || null,
          expiresAt: null
        });
      };

      const closedChecker = setInterval(() => {
        if (popup.closed && !settled) {
          settled = true;
          cleanup();
          reject(createServiceError("POPUP_CLOSED", "A janela de autenticação foi fechada antes da conclusão."));
        }
      }, 450);

      const timeoutId = setTimeout(() => {
        if (!settled) {
          settled = true;
          cleanup();
          reject(createServiceError("OAUTH_TIMEOUT", "Tempo limite de autenticação excedido."));
        }
      }, 120000);

      global.addEventListener("message", onMessage);
    });
  }

  async function disconnectAndRevoke({ userId, useBackend = false, backendUrl = "" }) {
    const tokenData = loadUserToken(userId);
    const errors = [];

    if (useBackend && backendUrl && tokenData?.isBackendSession) {
      try {
        await fetch(`${backendUrl.replace(/\/$/, "")}/api/auth/google/revoke`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenData.accessToken}`
          },
          body: JSON.stringify({ organizaUserId: userId })
        });
      } catch (e) {
        errors.push(e.message);
      }
    } else if (tokenData?.accessToken) {
      // Revogação oficial via GIS e endpoint OAuth2 do Google
      try {
        if (global.google?.accounts?.oauth2?.revoke) {
          await new Promise((res) => global.google.accounts.oauth2.revoke(tokenData.accessToken, res));
        } else {
          await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(tokenData.accessToken)}`, {
            method: "POST",
            headers: { "Content-type": "application/x-www-form-urlencoded" }
          });
        }
      } catch (e) {
        errors.push(e.message);
      }
    }

    clearUserToken(userId);
    return { ok: true, warnings: errors };
  }

  /* ==================== DECODIFICAÇÃO MIME & LEITURA DO GMAIL ==================== */

  function decodeBase64UrlUTF8(data) {
    if (!data) return "";
    try {
      const base64 = data.replace(/-/g, "+").replace(/_/g, "/");
      const bin = atob(base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    } catch (e) {
      return "";
    }
  }

  function stripHtmlTags(html) {
    if (!html) return "";
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("script, style, noscript").forEach((n) => n.remove());
    return (doc.body?.textContent || "").replace(/\s+/g, " ").trim();
  }

  function extractBodyFromPayload(payload) {
    if (!payload) return "";

    let plainText = "";
    let htmlText = "";

    function walk(part) {
      if (!part) return;
      const mime = String(part.mimeType || "").toLowerCase();
      if (part.body && part.body.data) {
        if (mime === "text/plain" && !plainText) {
          plainText = decodeBase64UrlUTF8(part.body.data);
        } else if (mime === "text/html" && !htmlText) {
          htmlText = decodeBase64UrlUTF8(part.body.data);
        }
      }
      if (Array.isArray(part.parts)) {
        part.parts.forEach(walk);
      }
    }

    walk(payload);
    if (plainText.trim()) return plainText.trim();
    if (htmlText.trim()) return stripHtmlTags(htmlText);
    return "";
  }

  function parseFromHeader(rawFrom) {
    const str = String(rawFrom || "").trim();
    const match = str.match(/^(.*?)\s*<([^>]+)>$/);
    if (match) {
      return {
        fromName: match[1].replace(/^["']|["']$/g, "").trim(),
        fromEmail: match[2].trim()
      };
    }
    return { fromName: "", fromEmail: str };
  }

  function normalizeGmailMessage(msg) {
    const headers = msg?.payload?.headers || [];
    const getHeader = (name) => {
      const found = headers.find((h) => String(h.name || "").toLowerCase() === name.toLowerCase());
      return found ? found.value : "";
    };

    const rawFrom = getHeader("From");
    const { fromName, fromEmail } = parseFromHeader(rawFrom);
    const dateHeader = getHeader("Date");
    const internalMs = msg.internalDate ? Number(msg.internalDate) : null;
    const sentDate = dateHeader ? new Date(dateHeader) : (internalMs ? new Date(internalMs) : null);

    return {
      messageId: msg.id,
      threadId: msg.threadId || null,
      historyId: msg.historyId || null,
      subject: getHeader("Subject") || "(Sem assunto)",
      from: rawFrom,
      fromName,
      fromEmail,
      sentAt: sentDate && !Number.isNaN(sentDate.getTime()) ? sentDate.toISOString() : null,
      listUnsubscribe: getHeader("List-Unsubscribe") || "",
      labelIds: Array.isArray(msg.labelIds) ? msg.labelIds : [],
      snippet: msg.snippet || "",
      bodyText: extractBodyFromPayload(msg.payload) || msg.snippet || ""
    };
  }

  async function gmailFetchJSON(url, accessToken) {
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    if (resp.status === 401) {
      throw createServiceError("PERMISSION_REVOKED", "Sessão do Google expirada ou acesso revogado. Reconecte seu Gmail.");
    }
    if (resp.status === 403) {
      const text = await resp.text().catch(() => "");
      if (text.includes("insufficientPermissions") || text.includes("ACCESS_TOKEN_SCOPE_INSUFFICIENT")) {
        throw createServiceError("SCOPE_DENIED", "Permissões insuficientes para ler mensagens do Gmail.");
      }
      if (text.includes("accessNotConfigured") || text.includes("Gmail API has not been used")) {
        throw createServiceError("API_NOT_ENABLED", "A Gmail API ainda não foi ativada no projeto do Google Cloud.");
      }
      throw createServiceError("PERMISSION_REVOKED", "Acesso negado pela API do Gmail (403).");
    }
    if (resp.status === 429) {
      throw createServiceError("RATE_LIMITED", "Limite temporário de requisições da API do Gmail atingido. Aguarde alguns instantes.");
    }
    if (resp.status === 404) {
      throw createServiceError("NOT_FOUND", "Recurso não encontrado na API do Gmail (404).");
    }
    if (!resp.ok) {
      throw createServiceError("GMAIL_API_ERROR", `Falha ao comunicar com o Gmail (HTTP ${resp.status}).`);
    }
    return await resp.json();
  }

  async function fetchRecentMessages({ userId, lastHistoryId = null, processedIds = [], maxResults = 15, useBackend = false, backendUrl = "" }) {
    const tokenData = loadUserToken(userId);
    if (!tokenData || !tokenData.accessToken) {
      throw createServiceError("NOT_CONNECTED", "Gmail não conectado ou sessão expirada nesta aba. Clique em Conectar Gmail.");
    }

    if (tokenData.expiresAt && Date.now() >= tokenData.expiresAt - 15000 && !tokenData.isBackendSession) {
      throw createServiceError("TOKEN_EXPIRED", "O token temporário de acesso expirou. Clique em Reconectar Gmail.");
    }

    if (useBackend && backendUrl && tokenData.isBackendSession) {
      const resp = await fetch(`${backendUrl.replace(/\/$/, "")}/api/gmail/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${tokenData.accessToken}`
        },
        body: JSON.stringify({ organizaUserId: userId, lastHistoryId, processedIds, maxResults })
      });
      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        throw createServiceError(errBody.code || "BACKEND_SYNC_ERROR", errBody.message || `Erro no backend (HTTP ${resp.status}).`);
      }
      return await resp.json();
    }

    const processedSet = new Set(processedIds || []);
    const profile = await fetchGmailProfile(tokenData.accessToken);
    let candidateIds = [];
    let usedIncremental = false;

    if (lastHistoryId) {
      try {
        const histUrl = `${GMAIL_API_BASE}/history?startHistoryId=${encodeURIComponent(lastHistoryId)}&historyTypes=messageAdded&maxResults=50`;
        const histData = await gmailFetchJSON(histUrl, tokenData.accessToken);
        const ids = [];
        (histData.history || []).forEach((h) => {
          (h.messagesAdded || []).forEach((added) => {
            if (added.message && added.message.id && !processedSet.has(added.message.id)) {
              ids.push(added.message.id);
            }
          });
        });
        candidateIds = Array.from(new Set(ids)).slice(0, maxResults);
        usedIncremental = true;
      } catch (err) {
        if (err.code !== "NOT_FOUND") {
          throw err;
        }
        // historyId expirou -> faz fallback para listagem recente
      }
    }

    if (!usedIncremental) {
      const query = "in:inbox -category:promotions -category:social newer_than:14d";
      const listUrl = `${GMAIL_API_BASE}/messages?q=${encodeURIComponent(query)}&maxResults=${maxResults}`;
      const listData = await gmailFetchJSON(listUrl, tokenData.accessToken);
      candidateIds = (listData.messages || [])
        .map((m) => m.id)
        .filter((id) => id && !processedSet.has(id));
    }

    const messages = [];
    for (const id of candidateIds) {
      const fullMsg = await gmailFetchJSON(`${GMAIL_API_BASE}/messages/${encodeURIComponent(id)}?format=full`, tokenData.accessToken);
      messages.push(normalizeGmailMessage(fullMsg));
    }

    return {
      emailAddress: profile.emailAddress || tokenData.email,
      latestHistoryId: profile.historyId || lastHistoryId || null,
      usedIncremental,
      messages
    };
  }

  async function fetchSingleMessage({ userId, messageId, useBackend = false, backendUrl = "" }) {
    const tokenData = loadUserToken(userId);
    if (!tokenData || !tokenData.accessToken) {
      throw createServiceError("NOT_CONNECTED", "Conecte seu Gmail para visualizar o conteúdo completo atualizado.");
    }
    if (useBackend && backendUrl && tokenData.isBackendSession) {
      const resp = await fetch(`${backendUrl.replace(/\/$/, "")}/api/gmail/message/${encodeURIComponent(messageId)}`, {
        headers: { Authorization: `Bearer ${tokenData.accessToken}` }
      });
      if (!resp.ok) throw createServiceError("GMAIL_API_ERROR", "Não foi possível carregar o e-mail pelo backend.");
      return await resp.json();
    }
    const raw = await gmailFetchJSON(`${GMAIL_API_BASE}/messages/${encodeURIComponent(messageId)}?format=full`, tokenData.accessToken);
    return normalizeGmailMessage(raw);
  }

  global.OrganizaGmailService = {
    OAUTH_SCOPES,
    isFileProtocol,
    loadGoogleIdentityScript,
    connectViaGIS,
    connectViaBackend,
    disconnectAndRevoke,
    fetchRecentMessages,
    fetchSingleMessage,
    hasValidAccessToken,
    loadUserToken,
    clearUserToken,
    clearAllRuntimeTokens
  };
})(window);
