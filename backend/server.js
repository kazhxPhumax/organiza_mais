/**
 * Organiza+ | Backend Opcional para Gmail OAuth 2.0 (Authorization Code + Refresh Token) e Gemini IA
 * - Mantém tokens criptografados (AES-256-GCM) isolados por organizaUserId
 * - Renova access_token automaticamente via refresh_token
 * - Nunca armazena senhas do Gmail e revoga tokens oficialmente ao desconectar
 */

require("dotenv").config();
const crypto = require("crypto");
const express = require("express");
const cors = require("cors");

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:8080";
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "";
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || "";
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || `http://localhost:${PORT}/api/auth/google/callback`;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";

const ENC_KEY = crypto
  .createHash("sha256")
  .update(process.env.TOKEN_ENCRYPTION_SECRET || "organiza-dev-fallback-secret-change-me")
  .digest();

app.use(cors({ origin: FRONTEND_ORIGIN }));
app.use(express.json({ limit: "1mb" }));

// Armazenamento em memória criptografado por usuário (para produção, substituir por banco de dados)
const pendingStates = new Map();
const encryptedUserVaults = new Map();
const sessionToUser = new Map();

function encryptJSON(obj) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", ENC_KEY, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(obj), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${data.toString("hex")}`;
}

function decryptJSON(payload) {
  const [ivHex, tagHex, dataHex] = String(payload || "").split(":");
  const decipher = crypto.createDecipheriv("aes-256-gcm", ENC_KEY, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const plain = Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]);
  return JSON.parse(plain.toString("utf8"));
}

function requireSession(req, res, next) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const userId = sessionToUser.get(token);
  if (!userId || !encryptedUserVaults.has(userId)) {
    return res.status(401).json({ code: "PERMISSION_REVOKED", message: "Sessão do backend expirada ou desconectada." });
  }
  req.organizaUserId = userId;
  req.sessionToken = token;
  next();
}

async function getValidGoogleAccessToken(userId) {
  const encrypted = encryptedUserVaults.get(userId);
  if (!encrypted) throw Object.assign(new Error("Gmail não conectado."), { code: "NOT_CONNECTED" });
  const vault = decryptJSON(encrypted);

  if (vault.expiresAt && Date.now() < vault.expiresAt - 60000) {
    return vault.accessToken;
  }

  if (!vault.refreshToken) {
    throw Object.assign(new Error("Token expirado e sem refresh_token. Reconecte o Gmail."), { code: "TOKEN_EXPIRED" });
  }

  const resp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      refresh_token: vault.refreshToken,
      grant_type: "refresh_token"
    })
  });

  if (!resp.ok) {
    encryptedUserVaults.delete(userId);
    throw Object.assign(new Error("Permissão revogada ou refresh token inválido."), { code: "PERMISSION_REVOKED" });
  }

  const refreshed = await resp.json();
  vault.accessToken = refreshed.access_token;
  vault.expiresAt = Date.now() + (Number(refreshed.expires_in) || 3600) * 1000;
  encryptedUserVaults.set(userId, encryptJSON(vault));
  return vault.accessToken;
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    oauthConfigured: Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET),
    geminiConfigured: Boolean(GEMINI_API_KEY)
  });
});

app.get("/api/auth/google/start", (req, res) => {
  const organizaUserId = String(req.query.organizaUserId || "").trim();
  const origin = String(req.query.origin || FRONTEND_ORIGIN);
  if (!organizaUserId || !GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    return res.status(400).send("Configuração OAuth incompleta no servidor (.env).");
  }

  const stateToken = crypto.randomBytes(24).toString("hex");
  pendingStates.set(stateToken, { organizaUserId, origin, createdAt: Date.now() });

  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: GOOGLE_REDIRECT_URI,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/userinfo.email",
    access_type: "offline",
    prompt: "consent",
    state: stateToken
  });

  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

app.get("/api/auth/google/callback", async (req, res) => {
  const { code, state: stateToken, error } = req.query;
  const pending = pendingStates.get(stateToken);
  pendingStates.delete(stateToken);
  const targetOrigin = pending?.origin || FRONTEND_ORIGIN;

  const sendPopupResult = (payload) => {
    const safeJson = JSON.stringify({ type: "organiza_gmail_oauth_result", ...payload });
    res.send(`<!DOCTYPE html><html><body><script>
      if (window.opener) { window.opener.postMessage(${safeJson}, ${JSON.stringify(targetOrigin)}); }
      window.close();
    </script><p>Você pode fechar esta janela.</p></body></html>`);
  };

  if (error || !code || !pending) {
    return sendPopupResult({ ok: false, code: "SCOPE_DENIED", message: "Autorização cancelada ou inválida." });
  }

  try {
    const tokenResp = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: String(code),
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: GOOGLE_REDIRECT_URI,
        grant_type: "authorization_code"
      })
    });

    const tokenJson = await tokenResp.json();
    if (!tokenResp.ok || !tokenJson.access_token) {
      return sendPopupResult({ ok: false, code: "OAUTH_ERROR", message: tokenJson.error_description || "Erro ao trocar código OAuth." });
    }

    if (!String(tokenJson.scope || "").includes("gmail.readonly")) {
      return sendPopupResult({ ok: false, code: "SCOPE_DENIED", message: "Permissão gmail.readonly não concedida." });
    }

    const profResp = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` }
    });
    const prof = await profResp.json();

    encryptedUserVaults.set(
      pending.organizaUserId,
      encryptJSON({
        accessToken: tokenJson.access_token,
        refreshToken: tokenJson.refresh_token || null,
        expiresAt: Date.now() + (Number(tokenJson.expires_in) || 3600) * 1000,
        scope: tokenJson.scope,
        email: prof.emailAddress || ""
      })
    );

    const sessionToken = crypto.randomBytes(24).toString("hex");
    sessionToUser.set(sessionToken, pending.organizaUserId);

    return sendPopupResult({
      ok: true,
      email: prof.emailAddress || "",
      scope: tokenJson.scope,
      historyId: prof.historyId || null,
      sessionToken
    });
  } catch (e) {
    return sendPopupResult({ ok: false, code: "OAUTH_ERROR", message: e.message });
  }
});

app.post("/api/auth/google/revoke", requireSession, async (req, res) => {
  try {
    const encrypted = encryptedUserVaults.get(req.organizaUserId);
    if (encrypted) {
      const vault = decryptJSON(encrypted);
      const tokenToRevoke = vault.refreshToken || vault.accessToken;
      if (tokenToRevoke) {
        await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(tokenToRevoke)}`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" }
        });
      }
    }
  } finally {
    encryptedUserVaults.delete(req.organizaUserId);
    sessionToUser.delete(req.sessionToken);
    res.json({ ok: true });
  }
});

app.post("/api/gmail/messages", requireSession, async (req, res) => {
  try {
    const accessToken = await getValidGoogleAccessToken(req.organizaUserId);
    const { lastHistoryId = null, processedIds = [], maxResults = 15 } = req.body || {};
    const processedSet = new Set(processedIds);

    const profResp = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    const profile = await profResp.json();

    let candidateIds = [];
    let usedIncremental = false;

    if (lastHistoryId) {
      const histResp = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/history?startHistoryId=${encodeURIComponent(lastHistoryId)}&historyTypes=messageAdded&maxResults=50`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (histResp.ok) {
        const histData = await histResp.json();
        const ids = [];
        (histData.history || []).forEach((h) => {
          (h.messagesAdded || []).forEach((a) => {
            if (a.message?.id && !processedSet.has(a.message.id)) ids.push(a.message.id);
          });
        });
        candidateIds = Array.from(new Set(ids)).slice(0, maxResults);
        usedIncremental = true;
      }
    }

    if (!usedIncremental) {
      const q = "in:inbox -category:promotions -category:social newer_than:14d";
      const listResp = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(q)}&maxResults=${maxResults}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const listData = await listResp.json();
      candidateIds = (listData.messages || []).map((m) => m.id).filter((id) => !processedSet.has(id));
    }

    const messages = [];
    for (const id of candidateIds) {
      const msgResp = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=full`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (msgResp.ok) {
        const raw = await msgResp.json();
        const headers = raw?.payload?.headers || [];
        const getH = (n) => headers.find((h) => h.name.toLowerCase() === n.toLowerCase())?.value || "";
        const bodyData = raw?.payload?.body?.data || raw?.payload?.parts?.find((p) => p.mimeType === "text/plain")?.body?.data || "";
        const bodyText = bodyData ? Buffer.from(bodyData.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8") : (raw.snippet || "");
        messages.push({
          messageId: raw.id,
          threadId: raw.threadId,
          historyId: raw.historyId,
          subject: getH("Subject") || "(Sem assunto)",
          from: getH("From"),
          fromName: getH("From").replace(/<.*>/, "").replace(/["']/g, "").trim(),
          fromEmail: (getH("From").match(/<([^>]+)>/) || [])[1] || getH("From"),
          sentAt: getH("Date") ? new Date(getH("Date")).toISOString() : null,
          listUnsubscribe: getH("List-Unsubscribe"),
          labelIds: raw.labelIds || [],
          snippet: raw.snippet || "",
          bodyText
        });
      }
    }

    res.json({
      emailAddress: profile.emailAddress || "",
      latestHistoryId: profile.historyId || lastHistoryId,
      usedIncremental,
      messages
    });
  } catch (err) {
    res.status(err.code === "PERMISSION_REVOKED" ? 401 : 500).json({ code: err.code || "BACKEND_SYNC_ERROR", message: err.message });
  }
});

app.post("/api/ai/analyze-email", async (req, res) => {
  if (!GEMINI_API_KEY) {
    return res.status(400).json({ message: "GEMINI_API_KEY não configurada no backend." });
  }
  try {
    const { prompt } = req.body || {};
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: String(prompt || "") }] }],
          generationConfig: { temperature: 0.1, responseMimeType: "application/json" }
        })
      }
    );
    if (!resp.ok) return res.status(resp.status).json({ message: "Erro na Gemini API." });
    const data = await resp.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    res.json(JSON.parse(rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim()));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Organiza+ Gmail Backend rodando em http://localhost:${PORT}`);
});
