/**
 * Cloudflare Worker: Gemini Proxy + Authenticated Cloudinary Proxy for CampusAI
 * Deploy this to: https://kurubot-proxy.campusai123.workers.dev
 *
 * Required Worker Environment Variables / Secrets (Cloudflare Dashboard -> Settings -> Variables and Secrets):
 * - GEMINI_API_KEY
 * - CLOUDINARY_CLOUD_NAME
 * - CLOUDINARY_API_KEY
 * - CLOUDINARY_API_SECRET
 * (Optional: FIREBASE_WEB_API_KEY - defaults to project's public Web API key)
 */

const DEFAULT_FIREBASE_WEB_API_KEY = "AIzaSyAIqdOY5fBUEf9G2NokegHoMsPCF_Z6k4A";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};

function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS }
  });
}

async function sha1Hex(str) {
  const buf = new TextEncoder().encode(str);
  const digest = await crypto.subtle.digest("SHA-1", buf);
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

async function signCloudinaryParams(params, apiSecret) {
  const keys = Object.keys(params)
    .filter(k => params[k] !== undefined && params[k] !== null && params[k] !== "")
    .sort();
  const toSign = keys.map(k => `${k}=${params[k]}`).join("&") + apiSecret;
  return sha1Hex(toSign);
}

async function verifyFirebaseIdToken(idToken, env) {
  if (!idToken || typeof idToken !== "string") return null;
  const apiKey = (env && env.FIREBASE_WEB_API_KEY) || DEFAULT_FIREBASE_WEB_API_KEY;
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken })
  });
  if (!res.ok) return null;
  const data = await res.json();
  const user = data && Array.isArray(data.users) ? data.users[0] : null;
  return user && user.localId ? { uid: user.localId, email: user.email || "" } : null;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    // -----------------------------------------
    // 1. CLOUDINARY UPLOAD (Marketplace + Private Locker)
    // -----------------------------------------
    if (path === "/cloudinary-upload" && request.method === "POST") {
      try {
        if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
          return jsonResponse({ ok: false, error: "Cloudinary secrets not configured on Worker." }, 500);
        }
        const body = await request.json();
        const fbUser = await verifyFirebaseIdToken(body.firebaseIdToken, env);
        if (!fbUser) {
          return jsonResponse({ ok: false, error: "Unauthorized: Invalid Firebase session." }, 401);
        }
        if (!body.dataUrl || typeof body.dataUrl !== "string") {
          return jsonResponse({ ok: false, error: "Missing file dataUrl." }, 400);
        }

        const isPrivate = Boolean(body.isPrivate);
        const resourceType = body.dataUrl.startsWith("data:image/") ? "image" : "raw";
        const folder = isPrivate ? `campusai/locker/${fbUser.uid}` : "campusai/marketplace";
        const uploadType = isPrivate ? "authenticated" : "upload";
        const timestamp = Math.floor(Date.now() / 1000);

        const paramsToSign = { folder, timestamp, type: uploadType };
        const signature = await signCloudinaryParams(paramsToSign, env.CLOUDINARY_API_SECRET);

        const form = new FormData();
        form.append("file", body.dataUrl);
        form.append("folder", folder);
        form.append("type", uploadType);
        form.append("timestamp", String(timestamp));
        form.append("api_key", env.CLOUDINARY_API_KEY);
        form.append("signature", signature);

        const upRes = await fetch(
          `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`,
          { method: "POST", body: form }
        );
        const upData = await upRes.json();
        if (!upRes.ok || !upData.public_id) {
          return jsonResponse({
            ok: false,
            error: (upData && upData.error && upData.error.message) || "Cloudinary upload failed."
          }, 502);
        }

        return jsonResponse({
          ok: true,
          publicId: upData.public_id,
          resourceType: upData.resource_type || resourceType,
          version: upData.version || "",
          secureUrl: isPrivate ? "" : (upData.secure_url || ""),
          isPrivate
        });
      } catch (err) {
        return jsonResponse({ ok: false, error: err && err.message ? err.message : "Upload error." }, 500);
      }
    }

    // -----------------------------------------
    // 2. CLOUDINARY PRIVATE LOCKER FETCH (Owner-Only)
    // -----------------------------------------
    if (path === "/cloudinary-fetch" && request.method === "POST") {
      try {
        if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
          return jsonResponse({ ok: false, error: "Cloudinary secrets not configured on Worker." }, 500);
        }
        const body = await request.json();
        const fbUser = await verifyFirebaseIdToken(body.firebaseIdToken, env);
        if (!fbUser) {
          return jsonResponse({ ok: false, error: "Unauthorized." }, 401);
        }

        const publicId = String(body.publicId || "");
        const resourceType = body.resourceType === "image" ? "image" : "raw";
        if (!publicId.startsWith(`campusai/locker/${fbUser.uid}/`)) {
          return jsonResponse({ ok: false, error: "Forbidden: You can only access your own locker files." }, 403);
        }

        const timestamp = Math.floor(Date.now() / 1000);
        const paramsToSign = {
          public_id: publicId,
          timestamp,
          type: "authenticated"
        };
        const signature = await signCloudinaryParams(paramsToSign, env.CLOUDINARY_API_SECRET);
        const dlUrl =
          `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/${resourceType}/download` +
          `?api_key=${encodeURIComponent(env.CLOUDINARY_API_KEY)}` +
          `&public_id=${encodeURIComponent(publicId)}` +
          `&timestamp=${timestamp}` +
          `&type=authenticated` +
          `&signature=${signature}`;

        const fileRes = await fetch(dlUrl);
        if (!fileRes.ok) {
          return jsonResponse({ ok: false, error: "Could not retrieve file from Cloudinary." }, 502);
        }

        const headers = new Headers(CORS_HEADERS);
        headers.set("Content-Type", fileRes.headers.get("Content-Type") || "application/octet-stream");
        return new Response(fileRes.body, { status: 200, headers });
      } catch (err) {
        return jsonResponse({ ok: false, error: err && err.message ? err.message : "Fetch error." }, 500);
      }
    }

    // -----------------------------------------
    // 3. CLOUDINARY DELETE
    // -----------------------------------------
    if (path === "/cloudinary-delete" && request.method === "POST") {
      try {
        if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
          return jsonResponse({ ok: false, error: "Cloudinary secrets not configured on Worker." }, 500);
        }
        const body = await request.json();
        const fbUser = await verifyFirebaseIdToken(body.firebaseIdToken, env);
        if (!fbUser) {
          return jsonResponse({ ok: false, error: "Unauthorized." }, 401);
        }

        const publicId = String(body.publicId || "");
        const isPrivate = Boolean(body.isPrivate);
        const resourceType = body.resourceType === "image" ? "image" : "raw";
        if (isPrivate && !publicId.startsWith(`campusai/locker/${fbUser.uid}/`)) {
          return jsonResponse({ ok: false, error: "Forbidden." }, 403);
        }

        const uploadType = isPrivate ? "authenticated" : "upload";
        const timestamp = Math.floor(Date.now() / 1000);
        const paramsToSign = { public_id: publicId, timestamp, type: uploadType };
        const signature = await signCloudinaryParams(paramsToSign, env.CLOUDINARY_API_SECRET);

        const form = new FormData();
        form.append("public_id", publicId);
        form.append("type", uploadType);
        form.append("timestamp", String(timestamp));
        form.append("api_key", env.CLOUDINARY_API_KEY);
        form.append("signature", signature);

        const delRes = await fetch(
          `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/${resourceType}/destroy`,
          { method: "POST", body: form }
        );
        const delData = await delRes.json();
        return jsonResponse({ ok: delRes.ok, result: delData });
      } catch (err) {
        return jsonResponse({ ok: false, error: err && err.message ? err.message : "Delete error." }, 500);
      }
    }

    // -----------------------------------------
    // 4. EXISTING GEMINI PROXY ROUTE (/v1beta/models/...)
    // -----------------------------------------
    if (path.startsWith("/v1beta/")) {
      if (!env.GEMINI_API_KEY) {
        return jsonResponse({ error: { message: "GEMINI_API_KEY not configured on Worker." } }, 500);
      }
      const targetUrl = new URL(`https://generativelanguage.googleapis.com${path}${url.search}`);
      targetUrl.searchParams.set("key", env.GEMINI_API_KEY);

      const upstream = await fetch(targetUrl.toString(), {
        method: request.method,
        headers: { "Content-Type": request.headers.get("Content-Type") || "application/json" },
        body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body
      });

      const respHeaders = new Headers(upstream.headers);
      Object.entries(CORS_HEADERS).forEach(([k, v]) => respHeaders.set(k, v));
      return new Response(upstream.body, { status: upstream.status, headers: respHeaders });
    }

    return jsonResponse({ ok: true, service: "kurubot-proxy" });
  }
};
