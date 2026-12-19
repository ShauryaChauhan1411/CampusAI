/**
 * Firebase Integration, Granular Realtime Cloud Sync & Asset Store
 * - Uses Firebase Realtime Database (/collections/*, /usersById, /pendingRegistrations, /fileAssets)
 * - Eliminates whole-tree /campusData overwrites by writing granular per-record paths
 * - Stores uploaded images/PDFs/locker docs in IndexedDB + RTDB /fileAssets/<assetId> (avoiding localStorage quota issues)
 * - Enforces auth-aware realtime listeners (attached only after Firebase Auth sign-in; detached cleanly on logout)
 * - Supports Firebase Auth password reset (Forgot Password) cleanly across both verified and legacy seeded accounts
 */

window.DEFAULT_USER_AVATAR = "data:image/svg+xml;utf8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
    <rect width="128" height="128" fill="#cbd5e1"/>
    <circle cx="64" cy="46" r="22" fill="#64748b"/>
    <path d="M22 118c0-23.2 18.8-40 42-40s42 16.8 42 40" fill="#64748b"/>
  </svg>`
);

window.getUserAvatar = function(user) {
  const av = user && user.avatar ? String(user.avatar).trim() : "";
  if (
    !av ||
    av.includes("api.dicebear.com") ||
    av.includes("images.unsplash.com/photo-1539571696357") ||
    av.includes("images.unsplash.com/photo-1507003211169") ||
    av.includes("images.unsplash.com/photo-1500648767791")
  ) {
    return window.DEFAULT_USER_AVATAR;
  }
  return av;
};

class CampusAssetStore {
  constructor() {
    this.dbName = "nitkkr_campus_assets_v1";
    this.storeName = "assets";
    this.memCache = new Map();
    this._idbPromise = null;
  }

  _openDB() {
    if (this._idbPromise) return this._idbPromise;
    if (typeof indexedDB === "undefined") {
      this._idbPromise = Promise.resolve(null);
      return this._idbPromise;
    }
    this._idbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(this.dbName, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(this.storeName)) {
            db.createObjectStore(this.storeName, { keyPath: "id" });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
    return this._idbPromise;
  }

  async putLocal(assetId, dataUrl, meta = {}) {
    if (!assetId || !dataUrl) return;
    this.memCache.set(assetId, dataUrl);
    const db = await this._openDB();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(this.storeName, "readwrite");
        tx.objectStore(this.storeName).put({ id: assetId, dataUrl, ...meta, savedAt: Date.now() });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    });
  }

  async getLocal(assetId) {
    if (!assetId) return null;
    if (this.memCache.has(assetId)) return this.memCache.get(assetId);
    const db = await this._openDB();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(this.storeName, "readonly");
        const req = tx.objectStore(this.storeName).get(assetId);
        req.onsuccess = () => {
          const val = req.result && req.result.dataUrl ? req.result.dataUrl : null;
          if (val) this.memCache.set(assetId, val);
          resolve(val);
        };
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }
}

class CampusFirebaseStore {
  constructor() {
    this.storageKey = "nitkkr_campus_ai_db_v1";
    this.currentUserKey = "nitkkr_campus_active_user";
    this.firebaseConfig = null;
    this.isFirebaseConnected = false;
    this.listeners = {};
    this._rtdbListeners = [];
    this._rtdbSyncStarted = false;
    this._activeSyncUid = null;
    this._syncPromise = null;
    this._pendingCloudOps = [];
    this._assetStore = new CampusAssetStore();
    this._assetInflights = new Map();

    this.initDatabase();
  }

  _cloneDefaults() {
    return JSON.parse(JSON.stringify(window.NIT_INITIAL_DATA || {}));
  }

  initDatabase() {
    const defaults = this._cloneDefaults();

    const saved = localStorage.getItem(this.storageKey);
    if (saved) {
      try {
        this.data = JSON.parse(saved);
        for (const key of Object.keys(defaults)) {
          if (
            this.data[key] === undefined ||
            (Array.isArray(defaults[key]) && Array.isArray(this.data[key]) && this.data[key].length === 0 && (key === "notifications" || key === "calendarEvents"))
          ) {
            this.data[key] = defaults[key];
          }
        }
      } catch (e) {
        console.error("Corrupted local data, reloading defaults", e);
        this.data = defaults;
      }
    } else {
      this.data = defaults;
    }

    if (!this.data.marketplaceChats) this.data.marketplaceChats = {};
    if (!this.data.notifications) this.data.notifications = defaults.notifications || [];
    if (!this.data.pendingRegistrations) this.data.pendingRegistrations = [];
    if (!this.data.appointments) this.data.appointments = [];
    if (!this.data.medicalAppointments) this.data.medicalAppointments = [];
    if (!this.data.medicalBlockedSlots) this.data.medicalBlockedSlots = [];
    if (!this.data.sosAlerts) this.data.sosAlerts = [];
    if (!this.data.userReports) this.data.userReports = [];
    if (Array.isArray(this.data.courses)) {
      this.data.courses = this.data.courses.filter(c => c && c.createdBy);
    } else {
      this.data.courses = [];
    }
    if (Array.isArray(this.data.users)) {
      this.data.users.forEach(u => {
        if (u && u.role === "student" && /^std-00[1-5]$/.test(u.id) && !u.password) {
          u.password = "Student@123";
        }
      });
    }

    this._saveLocalCache();

    // Active user session (persisted in localStorage so user stays logged in on this device)
    const activeUser = localStorage.getItem(this.currentUserKey) || sessionStorage.getItem(this.currentUserKey);
    if (activeUser) {
      try {
        this.currentUser = JSON.parse(activeUser);
        const existsInList = (this.data.users || []).some(u => u.id === this.currentUser.id);
        if (!existsInList && this.currentUser && this.currentUser.role !== "guest") {
          this.data.users.unshift(this.currentUser);
          this._saveLocalCache();
        }
      } catch (e) {
        this.currentUser = null;
      }
    } else {
      this.currentUser = null;
    }

    // Cross-tab sync in same browser (storage + BroadcastChannel)
    if (typeof BroadcastChannel !== "undefined") {
      try {
        this._blockChannel = new BroadcastChannel("campus_sathi_block_sync");
        this._blockChannel.onmessage = (ev) => {
          const msg = ev && ev.data;
          if (!msg || msg.type !== "user_blocked" || !this.currentUser || this.currentUser.role === "guest") return;
          const curEmail = (this.currentUser.email || "").trim().toLowerCase();
          const matchesId = msg.userId && this.currentUser.id === msg.userId;
          const matchesEmail = msg.email && curEmail && msg.email.toLowerCase() === curEmail;
          if (matchesId || matchesEmail) {
            this.logout();
            alert("Access blocked! Your account has been permanently blocked by College Administration.");
          }
        };
      } catch (_) {}
    }

    if (this.currentUser && this.currentUser.role !== "guest") {
      this._startBlockStatusWatcher();
    }

    window.addEventListener("storage", (e) => {
      if (e.key === this.storageKey && e.newValue) {
        try {
          this.data = JSON.parse(e.newValue);
          if (this.currentUser && this.currentUser.role !== "guest") {
            const curEmail = (this.currentUser.email || "").trim().toLowerCase();
            const matchedUser = (this.data.users || []).find(u =>
              u && ((u.id && u.id === this.currentUser.id) || (curEmail && u.email && u.email.toLowerCase() === curEmail))
            );
            if ((matchedUser && matchedUser.blocked === true) || (curEmail && this.isEmailBlocked(curEmail))) {
              this.logout();
              alert("Access blocked! Your account has been permanently blocked by College Administration.");
              return;
            }
          }
          this.notifyAll();
        } catch (err) {
          console.warn("Storage sync parse error:", err);
        }
      }
    });

    const defaultCfg = {
      projectId: "nitkkr-campus-ai-26-v2",
      appId: "1:115097543868:web:c478384a89de6e7690dcb9",
      databaseURL: "https://nitkkr-campus-ai-26-v2-default-rtdb.firebaseio.com",
      storageBucket: "nitkkr-campus-ai-26-v2.firebasestorage.app",
      apiKey: "AIzaSyAIqdOY5fBUEf9G2NokegHoMsPCF_Z6k4A",
      authDomain: "nitkkr-campus-ai-26-v2.firebaseapp.com",
      messagingSenderId: "115097543868"
    };
    const savedCfg = this.getFirebaseConfig() || defaultCfg;
    if (savedCfg && savedCfg.apiKey && savedCfg.projectId && typeof firebase !== "undefined") {
      this.connectFirebaseApp(savedCfg);
    }
  }

  _stripHeavyAssetsForLocalStorage(obj) {
    const copy = JSON.parse(JSON.stringify(obj));
    if (Array.isArray(copy.documents)) {
      copy.documents = copy.documents.map(d => {
        if (d && (d.assetId || d.cloudinaryPublicId) && d.fileDataUrl && d.fileDataUrl.length > 30000) {
          const clone = { ...d };
          delete clone.fileDataUrl;
          return clone;
        }
        return d;
      });
    }
    if (Array.isArray(copy.courses)) {
      copy.courses = copy.courses.map(c => {
        if (!c || !Array.isArray(c.notes)) return c;
        return {
          ...c,
          notes: c.notes.map(n => {
            if (n && n.assetId && n.fileDataUrl && n.fileDataUrl.length > 30000) {
              const clone = { ...n };
              delete clone.fileDataUrl;
              return clone;
            }
            return n;
          })
        };
      });
    }
    return copy;
  }

  _saveLocalCache() {
    try {
      const compact = this._stripHeavyAssetsForLocalStorage(this.data);
      localStorage.setItem(this.storageKey, JSON.stringify(compact));
    } catch (err) {
      // If localStorage is still tight, strip marketplace inline images that have imageAssetId too
      try {
        const ultraCompact = this._stripHeavyAssetsForLocalStorage(this.data);
        if (Array.isArray(ultraCompact.marketplace)) {
          ultraCompact.marketplace = ultraCompact.marketplace.map(it => {
            if (it && it.imageAssetId && it.image && it.image.startsWith("data:")) {
              const c = { ...it };
              delete c.image;
              return c;
            }
            return it;
          });
        }
        localStorage.setItem(this.storageKey, JSON.stringify(ultraCompact));
      } catch (err2) {
        console.warn("localStorage cache skipped due to quota:", err2.message);
      }
    }
  }

  /**
   * Persist only updates local browser cache & notifies UI subscribers.
   * Cloud writes are performed strictly through granular per-record methods so
   * stale tabs can NEVER overwrite the entire database.
   */
  persist() {
    this._saveLocalCache();
    this.notifyAll();
  }

  subscribe(event, callback) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(callback);
    return () => {
      this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
    };
  }

  notify(event, payload) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(cb => {
        try { cb(payload); } catch (err) { console.error("Listener error:", err); }
      });
    }
  }

  notifyAll() {
    this.notify("data_updated", this.data);
  }

  // ==========================================
  // KEY ENCODING & SANITIZATION HELPERS
  // ==========================================
  _encodePathSegment(seg) {
    return String(seg || "")
      .replace(/%/g, "%25")
      .replace(/\./g, "%2E")
      .replace(/\//g, "%2F")
      .replace(/#/g, "%23")
      .replace(/\$/g, "%24")
      .replace(/\[/g, "%5B")
      .replace(/\]/g, "%5D");
  }

  _decodePathSegment(seg) {
    return String(seg || "")
      .replace(/__dot__/g, ".")
      .replace(/__slash__/g, "/")
      .replace(/%5D/g, "]")
      .replace(/%5B/g, "[")
      .replace(/%24/g, "$")
      .replace(/%23/g, "#")
      .replace(/%2F/g, "/")
      .replace(/%2E/g, ".")
      .replace(/%25/g, "%");
  }

  _sanitizeForFirebase(obj) {
    const clean = JSON.parse(JSON.stringify(obj, (key, value) => (value === undefined ? null : value)));
    const encodeKeys = (node) => {
      if (Array.isArray(node)) return node.map(encodeKeys);
      if (node && typeof node === "object") {
        const out = {};
        for (const [k, v] of Object.entries(node)) {
          const safeKey = k.replace(/\./g, "__dot__").replace(/\//g, "__slash__").replace(/[#$\[\]]/g, "_");
          if (safeKey) out[safeKey] = encodeKeys(v);
        }
        return out;
      }
      return node;
    };
    return encodeKeys(clean);
  }

  _decodeFromFirebase(node) {
    if (Array.isArray(node)) return node.map(n => this._decodeFromFirebase(n));
    if (node && typeof node === "object") {
      const out = {};
      for (const [k, v] of Object.entries(node)) {
        const origKey = this._decodePathSegment(k);
        out[origKey] = this._decodeFromFirebase(v);
      }
      return out;
    }
    return node;
  }

  _mapToSortedArray(rawVal, sortField = "createdAtMs", descending = true) {
    if (!rawVal) return [];
    const arr = Array.isArray(rawVal)
      ? rawVal.filter(Boolean)
      : Object.values(rawVal).filter(Boolean);
    const decoded = arr.map(x => this._decodeFromFirebase(x));
    return decoded.sort((a, b) => {
      const av = Number(a[sortField] || a.timestamp || Date.parse(a.createdAt || 0) || 0);
      const bv = Number(b[sortField] || b.timestamp || Date.parse(b.createdAt || 0) || 0);
      return descending ? (bv - av) : (av - bv);
    });
  }

  _normalizeCourse(rawCourse) {
    if (!rawCourse) return null;
    const c = this._decodeFromFirebase(rawCourse);

    const toArr = (v, desc = true) => {
      if (!v) return [];
      const list = Array.isArray(v) ? v.filter(Boolean) : Object.values(v).filter(Boolean);
      return list.sort((a, b) => {
        const ta = Number(a.createdAtMs || Date.parse(a.uploadedAt || a.createdAt || 0) || 0);
        const tb = Number(b.createdAtMs || Date.parse(b.uploadedAt || b.createdAt || 0) || 0);
        return desc ? (tb - ta) : (ta - tb);
      });
    };

    c.announcements = toArr(c.announcements, true);
    c.tasks = toArr(c.tasks, true);
    c.notes = toArr(c.notes, true);
    c.syllabus = Array.isArray(c.syllabus) ? c.syllabus.filter(Boolean) : (c.syllabus ? Object.values(c.syllabus).filter(Boolean) : []);
    if (Array.isArray(c.enrolledStudentIds)) {
      c.enrolledStudentIds = c.enrolledStudentIds.filter(Boolean);
    } else if (c.enrolledStudentIds && typeof c.enrolledStudentIds === "object") {
      c.enrolledStudentIds = Object.keys(c.enrolledStudentIds).filter(k => c.enrolledStudentIds[k]);
    } else {
      c.enrolledStudentIds = [];
    }
    return c;
  }

  _serializeCourseForRTDB(course) {
    const out = { ...course };
    const toMap = (arr, prefix) => {
      const m = {};
      (arr || []).forEach((item, idx) => {
        if (!item) return;
        const id = item.id || `${prefix}-${Date.now().toString(36)}-${idx}`;
        item.id = id;
        m[this._encodePathSegment(id)] = item;
      });
      return m;
    };
    out.announcements = toMap(course.announcements, "ann");
    out.tasks = toMap(course.tasks, "tsk");
    out.notes = toMap(
      (course.notes || []).map(n => {
        if (!n) return n;
        const cleanNote = { ...n };
        if (cleanNote.assetId && cleanNote.fileDataUrl) {
          delete cleanNote.fileDataUrl;
        }
        return cleanNote;
      }),
      "note"
    );
    const enrolledMap = {};
    (course.enrolledStudentIds || []).forEach(uid => {
      if (uid) enrolledMap[this._encodePathSegment(uid)] = true;
    });
    out.enrolledStudentIds = enrolledMap;
    return this._sanitizeForFirebase(out);
  }

  async _waitForAuthUser(timeoutMs = 2500) {
    if (!this.auth) return null;
    if (this.auth.currentUser) return this.auth.currentUser;
    return new Promise((resolve) => {
      let done = false;
      const timer = setTimeout(() => {
        if (!done) {
          done = true;
          try { unsub(); } catch (_) {}
          resolve(this.auth ? this.auth.currentUser : null);
        }
      }, timeoutMs);
      const unsub = this.auth.onAuthStateChanged((u) => {
        if (u && !done) {
          done = true;
          clearTimeout(timer);
          try { unsub(); } catch (_) {}
          resolve(u);
        }
      });
    });
  }

  async _writeCloud(path, value, method = "set") {
    const sanitized = value === null ? null : this._sanitizeForFirebase(value);
    const execOp = async () => {
      if (!this.rtdb) return false;
      const ref = this.rtdb.ref(path);
      if (method === "update" && sanitized && typeof sanitized === "object") {
        await ref.update(sanitized);
      } else if (method === "remove" || sanitized === null) {
        await ref.remove();
      } else {
        await ref.set(sanitized);
      }
      return true;
    };

    const fbUser = (this.auth && this.auth.currentUser) || (this.currentUser ? await this._waitForAuthUser(2500) : null);
    if (this.rtdb && fbUser) {
      try {
        return await execOp();
      } catch (err) {
        console.warn(`RTDB write failed (${path}):`, err && err.message ? err.message : err);
        return false;
      }
    }

    // Queue write until authenticated (capped so memory stays bounded)
    this._pendingCloudOps.push({ path, value: sanitized, method });
    if (this._pendingCloudOps.length > 200) {
      this._pendingCloudOps.shift();
    }
    return false;
  }

  async _updateCloudMultiPath(path, rawMultiPathMap) {
    const fbUser = (this.auth && this.auth.currentUser) || (this.currentUser ? await this._waitForAuthUser(2500) : null);
    if (this.rtdb && fbUser) {
      try {
        await this.rtdb.ref(path).update(rawMultiPathMap);
        return true;
      } catch (err) {
        console.warn(`RTDB multi-path update failed (${path}):`, err && err.message ? err.message : err);
        return false;
      }
    }
    this._pendingCloudOps.push({ path, value: rawMultiPathMap, method: "update" });
    if (this._pendingCloudOps.length > 200) {
      this._pendingCloudOps.shift();
    }
    return false;
  }

  async _flushPendingCloudOps() {
    if (!this.rtdb || !this.auth || !this.auth.currentUser || !this._pendingCloudOps.length) return;
    const ops = this._pendingCloudOps.splice(0, this._pendingCloudOps.length);
    for (const op of ops) {
      try {
        const ref = this.rtdb.ref(op.path);
        if (op.method === "update" && op.value && typeof op.value === "object") {
          await ref.update(op.value);
        } else if (op.method === "remove" || op.value === null) {
          await ref.remove();
        } else {
          await ref.set(op.value);
        }
      } catch (err) {
        console.warn(`Flushed RTDB write failed (${op.path}):`, err && err.message ? err.message : err);
      }
    }
  }

  // ==========================================
  // ASSET STORE (IndexedDB + RTDB /fileAssets)
  // ==========================================
  async saveAssetDataUrl(assetId, dataUrl, meta = {}) {
    if (!assetId || !dataUrl) return null;
    await this._assetStore.putLocal(assetId, dataUrl, meta);
    await this._writeCloud(`fileAssets/${this._encodePathSegment(assetId)}`, {
      dataUrl,
      mimeType: meta.mimeType || "",
      fileName: meta.fileName || "",
      size: meta.size || "",
      updatedAt: Date.now()
    }, "set");
    return assetId;
  }

  async getAssetDataUrl(assetId) {
    if (!assetId) return null;
    const local = await this._assetStore.getLocal(assetId);
    if (local) return local;
    if (this._assetInflights.has(assetId)) return this._assetInflights.get(assetId);

    const p = (async () => {
      if (!this.rtdb || !this.auth || !this.auth.currentUser) return null;
      try {
        const snap = await this.rtdb.ref(`fileAssets/${this._encodePathSegment(assetId)}`).once("value");
        const val = snap.val();
        if (val && val.dataUrl) {
          await this._assetStore.putLocal(assetId, val.dataUrl, val);
          return val.dataUrl;
        }
      } catch (err) {
        console.warn("Asset fetch failed:", assetId, err && err.message ? err.message : err);
      }
      return null;
    })();

    this._assetInflights.set(assetId, p);
    try {
      return await p;
    } finally {
      this._assetInflights.delete(assetId);
    }
  }

  async savePrivateLockerAsset(authUid, assetId, dataUrl, meta = {}) {
    if (!authUid || !assetId || !dataUrl) return null;
    const localKey = `locker:${authUid}:${assetId}`;
    await this._assetStore.putLocal(localKey, dataUrl, meta);
    await this._writeCloud(`lockerPrivate/${this._encodePathSegment(authUid)}/assets/${this._encodePathSegment(assetId)}`, {
      dataUrl,
      mimeType: meta.mimeType || "",
      fileName: meta.fileName || "",
      size: meta.size || "",
      sizeBytes: meta.sizeBytes || 0,
      updatedAt: Date.now()
    }, "set");
    return assetId;
  }

  async getPrivateLockerAsset(authUid, assetId) {
    if (!authUid || !assetId) return null;
    const localKey = `locker:${authUid}:${assetId}`;
    const local = await this._assetStore.getLocal(localKey);
    if (local) return local;
    const inflightKey = localKey;
    if (this._assetInflights.has(inflightKey)) return this._assetInflights.get(inflightKey);

    const p = (async () => {
      if (!this.rtdb || !this.auth || !this.auth.currentUser || this.auth.currentUser.uid !== authUid) return null;
      try {
        const snap = await this.rtdb.ref(`lockerPrivate/${this._encodePathSegment(authUid)}/assets/${this._encodePathSegment(assetId)}`).once("value");
        const val = snap.val();
        if (val && val.dataUrl) {
          await this._assetStore.putLocal(localKey, val.dataUrl, val);
          return val.dataUrl;
        }
      } catch (err) {
        console.warn("Private locker asset fetch failed:", assetId, err && err.message ? err.message : err);
      }
      return null;
    })();

    this._assetInflights.set(inflightKey, p);
    try {
      return await p;
    } finally {
      this._assetInflights.delete(inflightKey);
    }
  }

  async deletePrivateLockerAsset(authUid, assetId) {
    if (!authUid || !assetId) return;
    await this._writeCloud(`lockerPrivate/${this._encodePathSegment(authUid)}/assets/${this._encodePathSegment(assetId)}`, null, "remove");
  }

  _getWorkerBaseUrl() {
    const raw = (window.NITKKR_SECRETS && window.NITKKR_SECRETS.GEMINI_PROXY_URL) || "";
    return String(raw).trim().replace(/\/+$/, "");
  }

  async _getFirebaseIdToken() {
    if (!this.auth || !this.auth.currentUser) return null;
    try {
      return await this.auth.currentUser.getIdToken();
    } catch (_) {
      return null;
    }
  }

  async uploadToCloudinaryViaWorker(dataUrl, { isPrivate = false, fileName = "" } = {}) {
    const base = this._getWorkerBaseUrl();
    const firebaseIdToken = await this._getFirebaseIdToken();
    if (!base || !firebaseIdToken || !dataUrl) return { ok: false };
    try {
      const res = await fetch(`${base}/cloudinary-upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firebaseIdToken, dataUrl, isPrivate: Boolean(isPrivate), fileName })
      });
      if (!res.ok) return { ok: false };
      const data = await res.json();
      return data && data.ok && data.publicId ? data : { ok: false };
    } catch (_) {
      return { ok: false };
    }
  }

  async fetchPrivateCloudinaryDataUrl(doc) {
    if (!doc || !doc.cloudinaryPublicId) return null;
    const authUid = this.auth && this.auth.currentUser ? this.auth.currentUser.uid : null;
    if (!authUid) return null;
    const localKey = `locker:${authUid}:${doc.cloudinaryPublicId}`;
    const local = await this._assetStore.getLocal(localKey);
    if (local) return local;

    const base = this._getWorkerBaseUrl();
    const firebaseIdToken = await this._getFirebaseIdToken();
    if (!base || !firebaseIdToken) return null;

    try {
      const res = await fetch(`${base}/cloudinary-fetch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firebaseIdToken,
          publicId: doc.cloudinaryPublicId,
          resourceType: doc.cloudinaryResourceType || "raw",
          version: doc.cloudinaryVersion || ""
        })
      });
      if (!res.ok) return null;
      const blob = await res.blob();
      const dataUrl = await new Promise((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => resolve(null);
        r.readAsDataURL(blob);
      });
      if (dataUrl) {
        await this._assetStore.putLocal(localKey, dataUrl, { fileName: doc.fileName || doc.title });
      }
      return dataUrl;
    } catch (_) {
      return null;
    }
  }

  async deleteFromCloudinaryViaWorker({ publicId, resourceType = "image", isPrivate = false } = {}) {
    const base = this._getWorkerBaseUrl();
    const firebaseIdToken = await this._getFirebaseIdToken();
    if (!base || !firebaseIdToken || !publicId) return false;
    try {
      const res = await fetch(`${base}/cloudinary-delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firebaseIdToken, publicId, resourceType, isPrivate: Boolean(isPrivate) })
      });
      return res.ok;
    } catch (_) {
      return false;
    }
  }

  async hydrateMarketplaceImages() {
    const items = this.data.marketplace || [];
    let changed = false;
    await Promise.all(items.map(async (item) => {
      if (item && item.imageAssetId && (!item.image || item.image === "__asset__")) {
        const url = await this.getAssetDataUrl(item.imageAssetId);
        if (url) {
          item.image = url;
          changed = true;
        }
      }
    }));
    if (changed) {
      this.notifyAll();
    }
  }

  // ==========================================
  // USER & AUTHENTICATION MANAGEMENT
  // ==========================================
  getActiveUser() {
    return this.currentUser;
  }

  setActiveUser(user) {
    this.currentUser = user;
    if (user && user.role !== "guest") {
      const serialized = JSON.stringify(user);
      localStorage.setItem(this.currentUserKey, serialized);
      sessionStorage.setItem(this.currentUserKey, serialized);
      this._startBlockStatusWatcher();
    } else {
      this._stopBlockStatusWatcher();
      localStorage.removeItem(this.currentUserKey);
      sessionStorage.removeItem(this.currentUserKey);
    }
    this.notify("auth_changed", user);
  }

  _stopBlockStatusWatcher() {
    if (this._blockWatcherRefs && this._blockWatcherRefs.length) {
      this._blockWatcherRefs.forEach(({ ref, fn }) => {
        try { ref.off("value", fn); } catch (_) {}
      });
    }
    this._blockWatcherRefs = [];
  }

  _startBlockStatusWatcher() {
    this._stopBlockStatusWatcher();
    if (!this.rtdb || !this.currentUser || this.currentUser.role === "guest") return;
    const refs = [];

    const checkAndForceLogout = (isBlocked) => {
      if (!isBlocked || !this.currentUser || this.currentUser.role === "guest") return;
      this.logout();
      alert("Access blocked! Your account has been permanently blocked by College Administration.");
    };

    const email = (this.currentUser.email || "").trim().toLowerCase();
    if (email) {
      const emailKey = this._encodePathSegment(email);
      const bRef = this.rtdb.ref(`blockedEmails/${emailKey}`);
      const bFn = (snap) => {
        if (snap && snap.exists() && snap.val()) {
          if (!this.data.blockedEmails) this.data.blockedEmails = {};
          this.data.blockedEmails[emailKey] = snap.val();
          checkAndForceLogout(true);
        }
      };
      bRef.on("value", bFn);
      refs.push({ ref: bRef, fn: bFn });
    }

    const uRef = this.rtdb.ref("usersById");
    const uFn = (snap) => {
      const val = snap ? snap.val() : null;
      if (!val || !this.currentUser) return;
      const list = Object.values(val).map(u => this._decodeFromFirebase(u));
      const curEmail = (this.currentUser.email || "").trim().toLowerCase();
      const me = list.find(u =>
        u && ((u.id && u.id === this.currentUser.id) || (curEmail && u.email && u.email.toLowerCase() === curEmail))
      );
      if (me && me.blocked === true) {
        checkAndForceLogout(true);
      }
    };
    uRef.on("value", uFn);
    refs.push({ ref: uRef, fn: uFn });

    this._blockWatcherRefs = refs;
  }

  logout() {
    this._detachRtdbListeners();
    this._rtdbSyncStarted = false;
    this._activeSyncUid = null;
    this._syncPromise = null;
    this._pendingCloudOps = [];
    if (this.auth && typeof this.auth.signOut === "function") {
      this.auth.signOut().catch(() => {});
    }
    sessionStorage.removeItem("nitkkr_pending_signup");
    localStorage.removeItem("nitkkr_pending_signup");
    this.setActiveUser(null);
  }

  validateEmailForRole(email, role) {
    const clean = (email || "").trim().toLowerCase();
    if (!clean || !clean.includes("@")) {
      return { ok: false, error: "Please enter a valid email address." };
    }
    const parts = clean.split("@");
    const localPart = parts[0] || "";
    const domain = parts[1] || "";

    if (role === "student" || role === "faculty") {
      if (domain !== "nitkkr.ac.in") {
        return { ok: false, error: "Only @nitkkr.ac.in email addresses are allowed for signup." };
      }
    }

    if (role === "faculty") {
      if (!/[a-zA-Z]/.test(localPart)) {
        return {
          ok: false,
          error: "Invalid ID: For Faculty signup, the email before @nitkkr.ac.in must contain at least 1 letter (digits-only IDs are not allowed)."
        };
      }
    }
    return { ok: true, email: clean };
  }

  async _withSecondaryAuth(fn) {
    if (typeof firebase === "undefined" || !this.firebaseConfig) return null;
    const appName = "campus-auth-helper";
    let secApp = firebase.apps.find(a => a.name === appName);
    if (!secApp) {
      secApp = firebase.initializeApp(this.firebaseConfig, appName);
    }
    const secAuth = secApp.auth();
    try {
      return await fn(secAuth);
    } finally {
      await secAuth.signOut().catch(() => {});
    }
  }

  async signupWithEmailVerification({ role, email, password, profileData }) {
    if (role === "college_admin") {
      return { ok: false, error: "College Administration signup is disabled." };
    }
    const check = this.validateEmailForRole(email, role);
    if (!check.ok) return check;
    const cleanEmail = check.email;

    if (!password || password.length < 6) {
      return { ok: false, error: "Password must be at least 6 characters long." };
    }

    if (await this.checkEmailBlockedRemote(cleanEmail)) {
      return { ok: false, error: "This email address has been blocked by College Administration and cannot create a new account." };
    }
    const existsPending = (this.data.pendingRegistrations || []).some(p => p.email && p.email.toLowerCase() === cleanEmail && p.status === "Pending");
    if (existsPending) {
      return { ok: false, error: "Your registration is already pending College Administration approval." };
    }

    if (!this.auth) {
      return { ok: false, error: "Firebase Authentication is not initialized. Please check your connection." };
    }

    // Faculty and Hospital signup: provision Firebase Auth + persist pending record to RTDB while authenticated, then sign out until Admin approves
    if (role === "faculty" || role === "hospital") {
      let fbUser = null;
      try {
        try {
          const cred = await this.auth.createUserWithEmailAndPassword(cleanEmail, password);
          fbUser = cred.user;
        } catch (authErr) {
          if (authErr && authErr.code === "auth/email-already-in-use") {
            try {
              const signInCred = await this.auth.signInWithEmailAndPassword(cleanEmail, password);
              fbUser = signInCred.user;
            } catch (_) {
              return { ok: false, error: "An account with this email already exists. Please sign in or use Forgot Password." };
            }
          } else {
            throw authErr;
          }
        }

        if (this.rtdb && fbUser) {
          const [pendSnap, usersSnap] = await Promise.all([
            this.rtdb.ref("pendingRegistrations").once("value"),
            this.rtdb.ref("usersById").once("value")
          ]);
          const pendList = Object.values(pendSnap.val() || {});
          if (pendList.some(p => p && p.email && p.email.toLowerCase() === cleanEmail && p.status === "Pending")) {
            await this.auth.signOut().catch(() => {});
            return { ok: false, error: "Your registration is already pending College Administration approval." };
          }
          const usersList = Object.values(usersSnap.val() || {});
          if (usersList.some(u => u && u.email && u.email.toLowerCase() === cleanEmail)) {
            await this.auth.signOut().catch(() => {});
            return { ok: false, error: "An account with this email is already registered. Please login instead." };
          }
        }

        const prefix = role === "faculty" ? "fac-" : "hosp-";
        const roleLabel = role === "faculty" ? "Faculty" : "Hospital / Health Centre";
        const uniq = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
        const cleanId = prefix + uniq;
        const pendingRecord = {
          id: "REG-" + uniq,
          proposedUserId: cleanId,
          firebaseUid: fbUser ? fbUser.uid : "",
          role,
          email: cleanEmail,
          emailVerified: false,
          ...profileData,
          name: ((profileData && profileData.name) || cleanEmail.split("@")[0]).trim(),
          avatar: (profileData && profileData.avatar) || window.DEFAULT_USER_AVATAR,
          status: "Pending",
          requestedAt: new Date().toISOString()
        };

        if (!Array.isArray(this.data.pendingRegistrations)) this.data.pendingRegistrations = [];
        this.data.pendingRegistrations.unshift(pendingRecord);

        if (this.rtdb) {
          await this.rtdb.ref(`pendingRegistrations/${pendingRecord.id}`).set(this._sanitizeForFirebase(pendingRecord));
        }
        await this.addNotification({
          role: "college_admin",
          title: `Approval Required: New ${roleLabel} Signup`,
          desc: `${pendingRecord.name} (${pendingRecord.email}) submitted a ${roleLabel} registration and awaits College Administration approval.`,
          icon: "fa-user-shield",
          type: "urgent",
          action: "open_approvals",
          regId: pendingRecord.id
        });
        this.persist();

        await this.auth.signOut().catch(() => {});
        return { ok: true, pendingAdminApproval: true, record: pendingRecord };
      } catch (err) {
        await this.auth.signOut().catch(() => {});
        return { ok: false, error: err && err.message ? err.message : "Could not submit registration." };
      }
    }

    // Student signup: Firebase Email Link Verification
    try {
      let fbUser = null;
      try {
        const cred = await this.auth.createUserWithEmailAndPassword(cleanEmail, password);
        fbUser = cred.user;
      } catch (authErr) {
        if (authErr && authErr.code === "auth/email-already-in-use") {
          try {
            const signInCred = await this.auth.signInWithEmailAndPassword(cleanEmail, password);
            fbUser = signInCred.user;
          } catch (_) {
            return { ok: false, error: "An account with this email already exists. Please login or use Forgot Password." };
          }
        } else {
          throw authErr;
        }
      }

      if (fbUser) {
        await fbUser.reload().catch(() => {});
        if (this.rtdb && fbUser.emailVerified) {
          const usersSnap = await this.rtdb.ref("usersById").once("value").catch(() => null);
          const usersList = usersSnap && usersSnap.val() ? Object.values(usersSnap.val()) : [];
          const existing = usersList.find(u => u && u.email && u.email.toLowerCase() === cleanEmail);
          if (existing) {
            await this.auth.signOut().catch(() => {});
            return { ok: false, error: "An account with this email is already registered. Please login instead." };
          }
        }
        if (!fbUser.emailVerified) {
          const otpCode = String(Math.floor(100000 + Math.random() * 900000));
          const otpExpiresAt = Date.now() + 10 * 60 * 1000;
          try {
            const workerBase = (window.CAMPUS_AI_PROXY_URL || "https://kurubot-proxy.campusai123.workers.dev").replace(/\/+$/, "");
            const otpRes = await fetch(`${workerBase}/api/send-otp`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                email: cleanEmail,
                otp: otpCode,
                name: (profileData && profileData.name) || cleanEmail.split("@")[0]
              })
            });
            if (!otpRes.ok) {
              const errData = await otpRes.json().catch(() => ({}));
              return { ok: false, error: errData.error || "Could not send verification OTP email. Please try again." };
            }
          } catch (mailErr) {
            return { ok: false, error: "Network error sending verification OTP. Please try again." };
          }
          const pendingPayload = {
            role,
            email: cleanEmail,
            profileData: profileData || {},
            uid: fbUser ? fbUser.uid : null,
            otpCode,
            otpExpiresAt
          };
          const serializedPending = JSON.stringify(pendingPayload);
          sessionStorage.setItem("nitkkr_pending_signup", serializedPending);
          localStorage.setItem("nitkkr_pending_signup", serializedPending);
          return { ok: true, alreadyVerified: false, email: cleanEmail };
        }
      }

      const pendingPayload = {
        role,
        email: cleanEmail,
        profileData: profileData || {},
        uid: fbUser ? fbUser.uid : null
      };
      const serializedPending = JSON.stringify(pendingPayload);
      sessionStorage.setItem("nitkkr_pending_signup", serializedPending);
      localStorage.setItem("nitkkr_pending_signup", serializedPending);

      return {
        ok: true,
        alreadyVerified: !!(fbUser && fbUser.emailVerified),
        email: cleanEmail
      };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : "Could not send verification email." };
    }
  }

  async resendVerificationEmail() {
    const raw = sessionStorage.getItem("nitkkr_pending_signup") || localStorage.getItem("nitkkr_pending_signup");
    if (!raw) {
      return { ok: false, error: "No active signup session found. Please submit the signup form again." };
    }
    try {
      const payload = JSON.parse(raw);
      const otpCode = String(Math.floor(100000 + Math.random() * 900000));
      payload.otpCode = otpCode;
      payload.otpExpiresAt = Date.now() + 10 * 60 * 1000;
      const serialized = JSON.stringify(payload);
      sessionStorage.setItem("nitkkr_pending_signup", serialized);
      localStorage.setItem("nitkkr_pending_signup", serialized);

      const workerBase = (window.CAMPUS_AI_PROXY_URL || "https://kurubot-proxy.campusai123.workers.dev").replace(/\/+$/, "");
      const otpRes = await fetch(`${workerBase}/api/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: payload.email,
          otp: otpCode,
          name: (payload.profileData && payload.profileData.name) || payload.email.split("@")[0]
        })
      });
      if (!otpRes.ok) {
        const errData = await otpRes.json().catch(() => ({}));
        return { ok: false, error: errData.error || "Failed to resend OTP email." };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : "Failed to resend verification OTP." };
    }
  }

  async completeVerifiedSignup(enteredOtp) {
    const raw = sessionStorage.getItem("nitkkr_pending_signup") || localStorage.getItem("nitkkr_pending_signup");
    if (!raw) {
      return { ok: false, error: "Signup session expired. Please fill the signup form again or log in with your verified email." };
    }
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch (e) {
      return { ok: false, error: "Invalid signup session." };
    }

    if (payload.otpCode) {
      const cleanOtp = String(enteredOtp || "").trim();
      if (!cleanOtp || cleanOtp.length !== 6) {
        return { ok: false, error: "Please enter the 6-digit OTP sent to your @nitkkr.ac.in email." };
      }
      if (payload.otpExpiresAt && Date.now() > payload.otpExpiresAt) {
        return { ok: false, error: "OTP has expired. Click 'Resend OTP' to get a new 6-digit code." };
      }
      if (cleanOtp !== String(payload.otpCode)) {
        return { ok: false, error: "Incorrect OTP. Please check your inbox and try again." };
      }
    }

    if (!this.auth || !this.auth.currentUser) {
      return { ok: false, error: "Firebase Auth session expired. Please go to Login and sign in with your verified email & password." };
    }

    try {
      await this.auth.currentUser.reload().catch(() => {});
      await this.auth.currentUser.getIdToken(true).catch(() => {});
      const fbUser = this.auth.currentUser;

      const { role, email, profileData } = payload;
      const cleanId = (role === "student" ? "std-" : role === "faculty" ? "fac-" : "hst-") + Date.now().toString(36);
      const userObj = {
        id: cleanId,
        firebaseUid: fbUser.uid,
        role,
        email,
        emailVerified: true,
        ...profileData,
        name: (profileData.name || email.split("@")[0]).trim(),
        avatar: profileData.avatar || window.DEFAULT_USER_AVATAR
      };

      sessionStorage.removeItem("nitkkr_pending_signup");
      localStorage.removeItem("nitkkr_pending_signup");

      if (role === "student") {
        if (!Array.isArray(this.data.users)) this.data.users = [];
        // Replace any stale RTDB record left behind if user was previously deleted from Firebase Auth
        const staleIdx = this.data.users.findIndex(u => u && u.email && u.email.toLowerCase() === email.toLowerCase());
        if (staleIdx >= 0) {
          const staleId = this.data.users[staleIdx].id;
          userObj.id = staleId || userObj.id;
          this.data.users[staleIdx] = userObj;
        } else {
          this.data.users.push(userObj);
        }
        if (this.rtdb) {
          await this.rtdb.ref(`usersById/${userObj.id}`).set(this._sanitizeForFirebase(userObj));
        }
        this.setActiveUser(userObj);
        await this.startRealtimeDatabaseSync(userObj);
        this.addNotification({
          role: "student",
          targetUserId: userObj.id,
          title: "Welcome to NIT Kurukshetra Portal",
          desc: "Your @nitkkr.ac.in email is verified and your student account is now active.",
          icon: "fa-user-check",
          type: "info"
        });
        this.persist();
        return { ok: true, pendingAdminApproval: false, user: userObj };
      }

      if (!Array.isArray(this.data.pendingRegistrations)) this.data.pendingRegistrations = [];
      const pendingRecord = {
        ...userObj,
        id: "REG-" + Date.now().toString(36),
        proposedUserId: cleanId,
        status: "Pending",
        requestedAt: new Date().toISOString()
      };
      this.data.pendingRegistrations.unshift(pendingRecord);
      if (this.rtdb) {
        await this.rtdb.ref(`pendingRegistrations/${pendingRecord.id}`).set(this._sanitizeForFirebase(pendingRecord));
      }
      this.addNotification({
        role: "college_admin",
        title: `Approval Required: New Faculty Signup`,
        desc: `${pendingRecord.name} (${pendingRecord.email}) verified their email and awaits College Administration approval.`,
        icon: "fa-user-shield",
        type: "urgent",
        action: "open_approvals",
        regId: pendingRecord.id
      });
      this.persist();
      await this.auth.signOut().catch(() => {});
      return { ok: true, pendingAdminApproval: true, record: pendingRecord };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : "Verification check failed." };
    }
  }

  getPendingRegistrations() {
    return this.data.pendingRegistrations || [];
  }

  respondToPendingRegistration(regId, approve = true, adminNote = "") {
    if (!Array.isArray(this.data.pendingRegistrations)) return null;
    const reg = this.data.pendingRegistrations.find(r => r.id === regId);
    if (!reg) return null;

    reg.status = approve ? "Approved" : "Rejected";
    reg.adminNote = adminNote || "";
    reg.reviewedAt = new Date().toISOString();

    if (approve) {
      const newUser = { ...reg };
      delete newUser.status;
      delete newUser.requestedAt;
      delete newUser.reviewedAt;
      delete newUser.adminNote;
      delete newUser.proposedUserId;
      newUser.id = reg.proposedUserId || ("usr-" + Date.now().toString(36));

      // Provision into Firebase Auth if not yet created, without signing out Admin
      if (reg.email && reg.password && !reg.firebaseUid) {
        this._withSecondaryAuth(async (secAuth) => {
          try {
            const cred = await secAuth.createUserWithEmailAndPassword(reg.email.toLowerCase(), reg.password);
            if (cred && cred.user) {
              newUser.firebaseUid = cred.user.uid;
              this._writeCloud(`usersById/${this._encodePathSegment(newUser.id)}/firebaseUid`, cred.user.uid);
            }
          } catch (_) {}
        });
      }
      delete newUser.password;

      if (!Array.isArray(this.data.users)) this.data.users = [];
      const alreadyIdx = this.data.users.findIndex(u => u.email && u.email.toLowerCase() === newUser.email.toLowerCase());
      if (alreadyIdx === -1) {
        this.data.users.push(newUser);
      } else {
        this.data.users[alreadyIdx] = { ...this.data.users[alreadyIdx], ...newUser };
      }
      this._writeCloud(`usersById/${this._encodePathSegment(newUser.id)}`, newUser, "set");
    }

    this._writeCloud(`pendingRegistrations/${this._encodePathSegment(reg.id)}`, reg, "set");
    this.persist();
    this.notify("pending_registrations_updated", reg);
    return reg;
  }

  async sendPasswordReset(identifier) {
    const clean = (identifier || "").trim().toLowerCase();
    if (!clean) {
      return { ok: false, error: "Please enter your registered email address or User ID / Roll No." };
    }

    const matched = (this.data.users || []).find(u =>
      (u.email && u.email.toLowerCase() === clean) ||
      (u.rollNo && u.rollNo.toLowerCase() === clean) ||
      (u.id && u.id.toLowerCase() === clean)
    );

    const targetEmail = (matched && matched.email)
      ? matched.email.toLowerCase()
      : (clean.includes("@") ? clean : "");

    if (!targetEmail || !targetEmail.includes("@")) {
      return {
        ok: false,
        error: "Could not find an email for that ID. Please enter your registered @nitkkr.ac.in (or admin) email address."
      };
    }

    if (!this.auth) {
      return { ok: false, error: "Firebase Authentication is not connected. Check your internet connection." };
    }

    // If this matches a legacy seeded account not yet provisioned in Firebase Auth, quietly provision it first
    if (matched && matched.password && String(matched.password).length >= 6) {
      await this._withSecondaryAuth(async (secAuth) => {
        try {
          await secAuth.createUserWithEmailAndPassword(targetEmail, matched.password);
        } catch (_) {}
      });
    }

    try {
      const otpCode = String(Math.floor(100000 + Math.random() * 900000));
      const otpExpiresAt = Date.now() + 10 * 60 * 1000;
      const workerBase = (window.CAMPUS_AI_PROXY_URL || "https://kurubot-proxy.campusai123.workers.dev").replace(/\/+$/, "");
      const otpRes = await fetch(`${workerBase}/api/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: targetEmail,
          otp: otpCode,
          name: (matched && matched.name) || targetEmail.split("@")[0]
        })
      });
      if (!otpRes.ok) {
        const errData = await otpRes.json().catch(() => ({}));
        return { ok: false, error: errData.error || "Could not send password reset OTP email." };
      }
      const pendingReset = JSON.stringify({ email: targetEmail, otpCode, otpExpiresAt });
      sessionStorage.setItem("nitkkr_pending_reset", pendingReset);
      localStorage.setItem("nitkkr_pending_reset", pendingReset);
      return { ok: true, email: targetEmail, otpSent: true };
    } catch (err) {
      return { ok: false, error: (err && err.message) || "Could not send password reset OTP." };
    }
  }

  async confirmPasswordResetWithOtp(enteredOtp, newPassword) {
    const raw = sessionStorage.getItem("nitkkr_pending_reset") || localStorage.getItem("nitkkr_pending_reset");
    if (!raw) {
      return { ok: false, error: "Reset session expired. Please request a new OTP." };
    }
    let payload;
    try { payload = JSON.parse(raw); } catch (_) {
      return { ok: false, error: "Invalid reset session." };
    }
    const cleanOtp = String(enteredOtp || "").trim();
    if (!cleanOtp || cleanOtp.length !== 6) {
      return { ok: false, error: "Please enter the 6-digit OTP sent to your email." };
    }
    if (payload.otpExpiresAt && Date.now() > payload.otpExpiresAt) {
      return { ok: false, error: "OTP has expired. Please request a new one." };
    }
    if (cleanOtp !== String(payload.otpCode)) {
      return { ok: false, error: "Incorrect OTP. Please check your inbox and try again." };
    }
    if (!newPassword || newPassword.length < 6) {
      return { ok: false, error: "New password must be at least 6 characters." };
    }
    try {
      const workerBase = (window.CAMPUS_AI_PROXY_URL || "https://kurubot-proxy.campusai123.workers.dev").replace(/\/+$/, "");
      const res = await fetch(`${workerBase}/api/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: payload.email, newPassword })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || "Could not update password." };
      }
      sessionStorage.removeItem("nitkkr_pending_reset");
      localStorage.removeItem("nitkkr_pending_reset");
      return { ok: true, email: payload.email };
    } catch (err) {
      return { ok: false, error: (err && err.message) || "Network error updating password." };
    }
  }

  async loginWithCredentials(identifier, password) {
    const cleanId = (identifier || "").trim().toLowerCase();
    const pwd = (password || "").trim();
    if (!cleanId || !pwd) {
      return { ok: false, error: "Please enter both User ID / Email and Password." };
    }

    const localPending = (this.data.pendingRegistrations || []).find(p =>
      p.email && p.email.toLowerCase() === cleanId && p.status === "Pending"
    );
    if (localPending) {
      return {
        ok: false,
        error: "Your account is currently awaiting College Administration approval."
      };
    }

    const localRejected = (this.data.pendingRegistrations || []).find(p =>
      p.email && p.email.toLowerCase() === cleanId && p.status === "Rejected"
    );
    if (localRejected) {
      return {
        ok: false,
        error: "Your registration request was declined by College Administration."
      };
    }

    let matched = (this.data.users || []).find(u =>
      (u.email && u.email.toLowerCase() === cleanId) ||
      (u.rollNo && u.rollNo.toLowerCase() === cleanId) ||
      (u.id && u.id.toLowerCase() === cleanId)
    );

    // If not found in local cache (e.g. fresh browser / localhost) and RTDB is available, look up in usersById
    if (!matched && this.rtdb) {
      try {
        const snap = await this.rtdb.ref("usersById").once("value");
        const val = snap.val();
        if (val) {
          const cloudUsers = Object.values(val).map(u => this._decodeFromFirebase(u));
          this._mergeUsersIntoStore(cloudUsers);
          matched = cloudUsers.find(u =>
            u && (
              (u.email && u.email.toLowerCase() === cleanId) ||
              (u.rollNo && u.rollNo.toLowerCase() === cleanId) ||
              (u.id && u.id.toLowerCase() === cleanId)
            )
          );
        }
      } catch (_) {}
    }

    const defaultUsers = (this._cloneDefaults().users || []);
    const mockMatch = defaultUsers.find(u =>
      u && (
        (u.email && u.email.toLowerCase() === cleanId) ||
        (u.rollNo && u.rollNo.toLowerCase() === cleanId) ||
        (u.id && u.id.toLowerCase() === cleanId) ||
        (matched && matched.email && u.email && u.email.toLowerCase() === matched.email.toLowerCase())
      )
    );
    if (!matched && mockMatch) matched = { ...mockMatch };
    const isValidMockLogin = Boolean(mockMatch && mockMatch.password && mockMatch.password === pwd);

    const authEmail = (matched && matched.email)
      ? matched.email.toLowerCase()
      : (cleanId.includes("@") ? cleanId : "");

    if (!authEmail) {
      return {
        ok: false,
        error: "Account not found for that ID. Please sign in with your registered email address (e.g. name@nitkkr.ac.in)."
      };
    }

    if ((matched && matched.blocked === true) || (await this.checkEmailBlockedRemote(authEmail))) {
      return {
        ok: false,
        error: "Access blocked! Your account has been permanently blocked by College Administration."
      };
    }

    if (!this.auth) {
      if (isValidMockLogin) {
        const userObj = { ...mockMatch, ...(matched || {}) };
        delete userObj.password;
        this.setActiveUser(userObj);
        this.persist();
        return { ok: true, user: userObj };
      }
      return { ok: false, error: "Firebase Authentication is unavailable. Check your connection." };
    }

    let fbUser = null;
    try {
      const cred = await this.auth.signInWithEmailAndPassword(authEmail, pwd);
      fbUser = cred.user;
    } catch (authErr) {
      const code = authErr && authErr.code ? authErr.code : "";
      if (code === "auth/too-many-requests") {
        if (!isValidMockLogin) {
          return { ok: false, error: "Too many failed attempts. Please wait a few minutes or use Forgot Password." };
        }
      }
      if (code === "auth/operation-not-supported-in-this-environment") {
        if (!isValidMockLogin) {
          return { ok: false, error: "Please open the app via http://localhost:8080 (run python server.py), not as a local file:// URL." };
        }
      }

      // Auto-provision legacy seeded or pre-existing local accounts ONLY if password matches legacy seed
      if (
        (isValidMockLogin || (matched && matched.password && matched.password === pwd)) &&
        (code === "auth/user-not-found" || code === "auth/invalid-credential" || code === "auth/wrong-password")
      ) {
        try {
          const created = await this.auth.createUserWithEmailAndPassword(authEmail, pwd);
          fbUser = created.user;
        } catch (createErr) {
          if (isValidMockLogin) {
            // Allow mock account login locally even if Firebase Auth already has a different password for this demo email
            if (this.auth && !this.auth.currentUser && typeof this.auth.signInAnonymously === "function") {
              await this.auth.signInAnonymously().catch(() => {});
            }
            const userObj = { ...mockMatch, ...(matched || {}) };
            delete userObj.password;
            this.setActiveUser(userObj);
            this.persist();
            return { ok: true, user: userObj };
          }
          if (createErr && createErr.code === "auth/email-already-in-use") {
            return {
              ok: false,
              error: "Incorrect password. If you reset your password recently, please sign in with your new password."
            };
          }
          return {
            ok: false,
            error: createErr && createErr.message ? createErr.message : "Authentication failed."
          };
        }
      } else if (isValidMockLogin) {
        // Fallback for mock accounts when offline or Auth is unreachable
        if (this.auth && !this.auth.currentUser && typeof this.auth.signInAnonymously === "function") {
          await this.auth.signInAnonymously().catch(() => {});
        }
        const userObj = { ...mockMatch, ...(matched || {}) };
        delete userObj.password;
        this.setActiveUser(userObj);
        this.persist();
        return { ok: true, user: userObj };
      } else {
        return {
          ok: false,
          error: code === "auth/network-request-failed"
            ? "Network error connecting to Firebase Auth. Check your internet connection."
            : "Incorrect email/ID or password. Check your credentials or click Forgot Password."
        };
      }
    }

    // Authenticated with Firebase Auth: verify live RTDB status & hydrate profile
    if (this.rtdb && fbUser) {
      try {
        const [pendSnap, usersSnap] = await Promise.all([
          this.rtdb.ref("pendingRegistrations").once("value"),
          this.rtdb.ref("usersById").once("value")
        ]);

        const pendList = Object.values(pendSnap.val() || {}).map(p => this._decodeFromFirebase(p));
        const rtdbPending = pendList.find(p => p && p.email && p.email.toLowerCase() === authEmail && p.status === "Pending");
        if (rtdbPending) {
          await this.auth.signOut().catch(() => {});
          return { ok: false, error: "Your registration is currently awaiting College Administration approval." };
        }
        const rtdbRejected = pendList.find(p => p && p.email && p.email.toLowerCase() === authEmail && p.status === "Rejected");
        if (rtdbRejected) {
          await this.auth.signOut().catch(() => {});
          return { ok: false, error: "Your registration request was declined by College Administration." };
        }

        const usersVal = usersSnap.val() || {};
        const cloudUsers = Object.values(usersVal).map(u => this._decodeFromFirebase(u));
        this._mergeUsersIntoStore(cloudUsers);

        const matchingCloud = cloudUsers.filter(u =>
          (u && u.email && u.email.toLowerCase() === authEmail) ||
          (u && u.firebaseUid && u.firebaseUid === fbUser.uid)
        );
        if (matchingCloud.length) {
          // Prefer the richest profile record if multiple records exist for the same email
          matchingCloud.sort((a, b) => {
            const score = (u) => (u.hostel ? 4 : 0) + (u.roomNo ? 2 : 0) + (u.cgpa ? 2 : 0) + (u.phone ? 1 : 0) + (u.rollNo ? 1 : 0);
            return score(b) - score(a);
          });
          matched = matchingCloud[0];
        }
        if (matchingCloud.some(u => u && u.blocked === true)) {
          await this.auth.signOut().catch(() => {});
          return {
            ok: false,
            error: "Your account has been blocked by College Administration."
          };
        }
      } catch (rtdbErr) {
        console.warn("Could not fetch RTDB profile after Auth sign-in:", rtdbErr.message);
      }
    }

    if (fbUser) {
      await fbUser.reload().catch(() => {});
    }

    if (!matched && fbUser) {
      let pendingProfile = null;
      try {
        const rawPend = sessionStorage.getItem("nitkkr_pending_signup") || localStorage.getItem("nitkkr_pending_signup");
        if (rawPend) {
          const parsed = JSON.parse(rawPend);
          if (parsed && parsed.email && parsed.email.toLowerCase() === authEmail && parsed.profileData) {
            pendingProfile = parsed;
            sessionStorage.removeItem("nitkkr_pending_signup");
      localStorage.removeItem("nitkkr_pending_signup");
          }
        }
      } catch (_) {}

      const localPart = authEmail.split("@")[0];
      const inferredRole = (pendingProfile && pendingProfile.role) || (authEmail === "chauhanshaurya1411@gmail.com"
        ? "college_admin"
        : (/^\d+$/.test(localPart) ? "student" : "faculty"));
      const pd = (pendingProfile && pendingProfile.profileData) || {};
      matched = {
        id: (inferredRole === "student" ? "std-" : inferredRole === "faculty" ? "fac-" : "adm-") + fbUser.uid.slice(0, 8),
        firebaseUid: fbUser.uid,
        role: inferredRole,
        email: authEmail,
        rollNo: pd.rollNo || (inferredRole === "student" ? localPart : undefined),
        branch: pd.branch || (inferredRole === "student" ? "CS" : undefined),
        year: pd.year || (inferredRole === "student" ? "2nd Year" : undefined),
        ...pd,
        name: (pd.name || fbUser.displayName || localPart).trim(),
        emailVerified: !!fbUser.emailVerified,
        avatar: pd.avatar || window.DEFAULT_USER_AVATAR
      };
    }

    if (matched) {
      if (fbUser && !matched.firebaseUid) matched.firebaseUid = fbUser.uid;
      if (fbUser && fbUser.emailVerified) matched.emailVerified = true;
      // Never persist stale plaintext password back to cloud once Auth handles credentials
      const userForCloud = { ...matched };
      delete userForCloud.password;

      if (!Array.isArray(this.data.users)) this.data.users = [];
      const existingIdx = this.data.users.findIndex(u =>
        (u.id && matched.id && u.id === matched.id) ||
        (u.email && u.email.toLowerCase() === authEmail)
      );
      if (existingIdx >= 0) {
        this.data.users[existingIdx] = { ...this.data.users[existingIdx], ...userForCloud };
      } else {
        this.data.users.push(userForCloud);
      }

      if (this.rtdb && matched.id) {
        await this.rtdb.ref(`usersById/${this._encodePathSegment(matched.id)}`).set(this._sanitizeForFirebase(userForCloud)).catch(() => {});
      }

      this.setActiveUser(matched);
      await this.startRealtimeDatabaseSync(matched);
      await this._flushPendingCloudOps();
      this.persist();
      return { ok: true, user: matched };
    }

    return { ok: false, error: "Could not load user profile." };
  }

  _mergeUsersIntoStore(cloudUsers) {
    const defaultsUsers = (this._cloneDefaults().users || []);
    const byKey = new Map();
    const put = (u, preferOverwrite = false) => {
      if (!u) return;
      const key = (u.id || u.email || "").toLowerCase();
      if (!key) return;
      if (!byKey.has(key) || preferOverwrite) {
        const prev = byKey.get(key) || {};
        byKey.set(key, { ...prev, ...u });
      }
    };
    defaultsUsers.forEach(u => put(u, false));
    (this.data.users || []).forEach(u => put(u, true));
    (cloudUsers || []).forEach(u => put(u, true));
    this.data.users = Array.from(byKey.values());
  }

  login(identifier, role = "student", customName = null, extraData = {}) {
    identifier = (identifier || "").trim().toLowerCase();
    let matched = (this.data.users || []).find(u =>
      (u.email && u.email.toLowerCase() === identifier) ||
      (u.rollNo && u.rollNo.toLowerCase() === identifier) ||
      (u.id && u.id.toLowerCase() === identifier)
    );

    if (matched) {
      if (customName && customName.trim()) matched.name = customName.trim();
      if (role) matched.role = role;
      ["branch", "year", "cgpa", "phone", "hostel", "roomNo", "dob"].forEach(k => {
        if (extraData[k] !== undefined && extraData[k] !== "") matched[k] = extraData[k];
      });
    } else {
      const generatedRoll = identifier.includes("@") ? identifier.split("@")[0] : identifier;
      const cleanId = "usr-" + Date.now().toString(36);
      const chosenBranch = (role === "student" || role === "faculty") ? (extraData.branch || "CS") : undefined;
      matched = {
        id: cleanId,
        role: role,
        name: (customName && customName.trim()) || generatedRoll,
        email: identifier.includes("@") ? identifier : `${identifier}@nitkkr.ac.in`,
        rollNo: role === "student" ? generatedRoll : undefined,
        branch: chosenBranch,
        section: extraData.section || "Section-A",
        department: "Dept. of Computer Engineering",
        year: role === "student" ? (extraData.year || "") : undefined,
        hostel: extraData.hostel || "",
        roomNo: extraData.roomNo || "",
        dob: extraData.dob || "",
        phone: extraData.phone || "",
        gender: extraData.gender || "",
        hideGender: true,
        avatar: window.DEFAULT_USER_AVATAR,
        cgpa: extraData.cgpa || "",
        attendance: extraData.attendance || "",
        messDues: "NIL",
        activeCourses: [],
        campusSession: "2026-2027"
      };
      this.data.users.unshift(matched);
    }

    this._writeCloud(`usersById/${this._encodePathSegment(matched.id)}`, matched, "set");
    this.persist();
    this.setActiveUser(matched);
    return matched;
  }

  switchRole(roleName) {
    const userForRole = (this.data.users || []).find(u => u.role === roleName);
    if (userForRole) {
      this.setActiveUser(userForRole);
      return userForRole;
    }
    return this.login(`demo_${roleName}@nitkkr.ac.in`, roleName);
  }

  // ==========================================
  // GRANULAR CLOUD COLLECTIONS & REALTIME SYNC
  // ==========================================
  connectFirebaseApp(config) {
    try {
      if (typeof firebase !== "undefined") {
        if (!firebase.apps.length) {
          firebase.initializeApp(config);
        } else {
          const existing = firebase.app();
          if (existing.options && existing.options.projectId !== config.projectId) {
            firebase.initializeApp(config, "campus-" + config.projectId);
          }
        }
        const targetApp = firebase.apps.find(a => a.options && a.options.projectId === config.projectId) || firebase.app();
        this.firebaseApp = targetApp;
        this.auth = typeof targetApp.auth === "function" ? targetApp.auth() : null;
        if (this.auth && typeof firebase !== "undefined" && firebase.auth && firebase.auth.Auth && firebase.auth.Auth.Persistence) {
          this.auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});
        }
        this.rtdb = typeof targetApp.database === "function" ? targetApp.database() : null;
        this.firestoreDB = null; // Disabled in project; RTDB handles all cloud sync cleanly
        this.firebaseConfig = config;
        this.isFirebaseConnected = true;

        if (this.auth && !this._authListenerBound) {
          this._authListenerBound = true;
          this.auth.onAuthStateChanged(async (fbUser) => {
            if (fbUser && this.rtdb) {
              if (this._activeSyncUid !== fbUser.uid) {
                await this.startRealtimeDatabaseSync();
                await this._flushPendingCloudOps();
              }
            } else {
              this._detachRtdbListeners();
              this._rtdbSyncStarted = false;
              this._activeSyncUid = null;
              this._syncPromise = null;
            }
          });
        }
        return true;
      }
    } catch (e) {
      console.error("Firebase init failed:", e);
    }
    return false;
  }

  _detachRtdbListeners() {
    (this._rtdbListeners || []).forEach(({ ref, event, handler }) => {
      try {
        ref.off(event, handler);
      } catch (_) {}
    });
    this._rtdbListeners = [];
  }

  _attachListener(path, event, handler, skipInitial = true) {
    if (!this.rtdb) return;
    const ref = this.rtdb.ref(path);
    let isFirst = true;
    const wrapped = (snap) => {
      if (skipInitial && isFirst) {
        isFirst = false;
        return;
      }
      handler(snap);
    };
    ref.on(event, wrapped, (err) => {
      console.warn(`RTDB listener warning (${path}):`, err && err.message ? err.message : err);
    });
    this._rtdbListeners.push({ ref, event, handler: wrapped });
  }

  async _seedCollectionIfNeeded(name, seededFlags, legacyCampusData, defaults, itemsToMapFn) {
    if (seededFlags && seededFlags[name]) return;
    const colSnap = await this.rtdb.ref(`collections/${name}`).once("value");
    if (colSnap.exists() && colSnap.val() !== null) {
      await this.rtdb.ref(`meta/seededCollections/${name}`).set(true);
      return;
    }

    const legacyVal = legacyCampusData && legacyCampusData[name];
    const sourceVal = (legacyVal !== undefined && legacyVal !== null) ? legacyVal : defaults[name];
    if (!sourceVal) {
      await this.rtdb.ref(`meta/seededCollections/${name}`).set(true);
      return;
    }

    const mapped = itemsToMapFn(sourceVal);
    if (mapped && Object.keys(mapped).length > 0) {
      await this.rtdb.ref(`collections/${name}`).set(this._sanitizeForFirebase(mapped));
    }
    await this.rtdb.ref(`meta/seededCollections/${name}`).set(true);
  }

  _applyCollectionSnapshot(colName, val) {
    const defaults = this._cloneDefaults();
    switch (colName) {
      case "marketplace": {
        const cloudList = this._mapToSortedArray(val, "createdAtMs", true);
        const cloudIds = new Set(cloudList.map(i => i && i.id).filter(Boolean));
        const pendingLocal = (this.data.marketplace || []).filter(i => i && i._cloudSaved === false && !cloudIds.has(i.id));
        this.data.marketplace = [...pendingLocal, ...cloudList];
        this.pruneExpiredMarketplaceListings();
        this.hydrateMarketplaceImages();
        break;
      }
      case "marketplaceChats": {
        const chats = {};
        if (val && typeof val === "object") {
          for (const [safeKey, entry] of Object.entries(val)) {
            if (!entry) continue;
            const decodedKey = entry.convKey || this._decodePathSegment(safeKey);
            const rawMsgs = Array.isArray(entry) ? entry : entry.messages;
            const list = this._mapToSortedArray(rawMsgs, "timestamp", false);
            chats[decodedKey] = list;
          }
        }
        // Preserve any unsent local messages not yet in cloud snapshot
        for (const [k, localArr] of Object.entries(this.data.marketplaceChats || {})) {
          if (!Array.isArray(localArr)) continue;
          const remoteArr = chats[k] || [];
          const remoteIds = new Set(remoteArr.map(m => m && m.id).filter(Boolean));
          const extra = localArr.filter(m => m && m._localPending && !remoteIds.has(m.id));
          if (extra.length) {
            chats[k] = [...remoteArr, ...extra].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
          }
        }
        this.data.marketplaceChats = chats;
        break;
      }
      case "marketplaceHistory":
        this.data.marketplaceHistory = this._mapToSortedArray(val, "listedAtMs", true);
        break;
      case "courses": {
        const arr = val ? Object.values(val).filter(Boolean).map(c => this._normalizeCourse(c)).filter(Boolean) : [];
        arr.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
        this.data.courses = arr;
        break;
      }
      case "appointments":
        this.data.appointments = this._mapToSortedArray(val, "createdAtMs", true);
        break;
      case "medicalAppointments":
        this.data.medicalAppointments = this._mapToSortedArray(val, "createdAtMs", true);
        break;
      case "medicalBlockedSlots":
        this.data.medicalBlockedSlots = val
          ? Object.values(val).filter(Boolean).map(x => this._decodeFromFirebase(x))
          : [];
        break;
      case "complaints":
        this.data.complaints = this._mapToSortedArray(val, "createdAtMs", true);
        break;
      case "communityComplaints":
        this.data.communityComplaints = this._mapToSortedArray(val, "createdAtMs", true);
        break;
      case "messRebates":
        this.data.messRebates = this._mapToSortedArray(val, "createdAtMs", true);
        break;
      case "documents":
        this.data.documents = this._mapToSortedArray(val, "createdAtMs", true);
        break;
      case "notifications":
        this.data.notifications = this._mapToSortedArray(val, "timestamp", true);
        this._triggerMarketplacePhonePopups();
        break;
      case "notices":
        this.data.notices = this._mapToSortedArray(val, "createdAtMs", true);
        break;
      case "userReports":
        this.data.userReports = this._mapToSortedArray(val, "createdAtMs", true);
        break;
        break;
      case "sosAlerts":
        this.data.sosAlerts = this._mapToSortedArray(val, "createdAtMs", true);
        break;
      case "messMenus": {
        const decodedMenus = val ? this._decodeFromFirebase(val) : {};
        this.data.messMenus = { ...(defaults.messMenus || {}), ...decodedMenus };
        break;
      }
      default:
        break;
    }
  }

  async startRealtimeDatabaseSync(userOverride = null) {
    if (!this.rtdb || !this.auth || !this.auth.currentUser) return false;
    const uid = this.auth.currentUser.uid;
    if (this._rtdbSyncStarted && this._activeSyncUid === uid && this._syncPromise) {
      return this._syncPromise;
    }

    this._detachRtdbListeners();
    this._rtdbSyncStarted = true;
    this._activeSyncUid = uid;

    this._syncPromise = (async () => {
      try {
        const defaults = this._cloneDefaults();
        const [seededSnap, legacySnap] = await Promise.all([
          this.rtdb.ref("meta/seededCollections").once("value"),
          this.rtdb.ref("campusData").once("value")
        ]);
        const seededFlags = seededSnap.val() || {};
        const legacyData = legacySnap.exists() ? this._decodeFromFirebase(legacySnap.val()) : null;

        const arrayToIdMap = (prefix, tsFallbackStart = 1000) => (src) => {
          const list = Array.isArray(src) ? src.filter(Boolean) : Object.values(src || {}).filter(Boolean);
          const map = {};
          const total = list.length;
          list.forEach((item, idx) => {
            const id = item.id || `${prefix}-${idx + 1}`;
            const itemCopy = {
              createdAtMs: item.createdAtMs || item.timestamp || (tsFallbackStart + (total - idx)),
              ...item,
              id
            };
            map[this._encodePathSegment(id)] = itemCopy;
          });
          return map;
        };

        // Idempotent one-time migration from legacy /campusData or defaults -> /collections/*
        await Promise.all([
          this._seedCollectionIfNeeded("marketplace", seededFlags, legacyData, defaults, arrayToIdMap("item")),
          this._seedCollectionIfNeeded("complaints", seededFlags, legacyData, defaults, arrayToIdMap("CMP")),
          this._seedCollectionIfNeeded("messRebates", seededFlags, legacyData, defaults, arrayToIdMap("REB")),
          this._seedCollectionIfNeeded("appointments", seededFlags, legacyData, {}, arrayToIdMap("APT")),
          this._seedCollectionIfNeeded("medicalAppointments", seededFlags, legacyData, {}, arrayToIdMap("MED")),
          this._seedCollectionIfNeeded("sosAlerts", seededFlags, legacyData, {}, arrayToIdMap("SOS")),
          this._seedCollectionIfNeeded("courses", seededFlags, legacyData, {}, (src) => {
            const list = (Array.isArray(src) ? src : Object.values(src || {})).filter(c => c && c.createdBy);
            const map = {};
            list.forEach((c, idx) => {
              const id = c.id || `CLS-${Date.now().toString(36)}-${idx}`;
              map[this._encodePathSegment(id)] = this._serializeCourseForRTDB({ ...c, id });
            });
            return map;
          }),
          this._seedCollectionIfNeeded("marketplaceChats", seededFlags, legacyData, defaults, (src) => {
            const map = {};
            if (src && typeof src === "object") {
              for (const [convKey, msgs] of Object.entries(src)) {
                const msgList = Array.isArray(msgs) ? msgs : (msgs && msgs.messages ? Object.values(msgs.messages) : []);
                const msgMap = {};
                msgList.forEach((m, idx) => {
                  if (!m) return;
                  const mid = m.id || `msg-${1000 + idx}`;
                  msgMap[this._encodePathSegment(mid)] = { ...m, id: mid, timestamp: m.timestamp || (1000 + idx) };
                });
                map[this._encodePathSegment(convKey)] = {
                  convKey,
                  updatedAt: Date.now(),
                  messages: msgMap
                };
              }
            }
            return map;
          }),
          this._seedCollectionIfNeeded("messMenus", seededFlags, legacyData, defaults, (src) => {
            const map = {};
            if (src && typeof src === "object") {
              for (const [hostel, menu] of Object.entries(src)) {
                map[this._encodePathSegment(hostel)] = menu;
              }
            }
            return map;
          })
        ]);

        const collectionNames = [
          "marketplace",
          "marketplaceHistory",
          "marketplaceChats",
          "courses",
          "appointments",
          "medicalAppointments",
          "medicalBlockedSlots",
          "complaints",
          "communityComplaints",
          "messRebates",
          "notifications",
          "notices",
          "sosAlerts",
          "messMenus",
          "userReports"
        ];

        const activeUser = userOverride || this.getActiveUser();
        const activeUserId = activeUser && activeUser.id ? this._encodePathSegment(activeUser.id) : null;
        const authUid = this.auth && this.auth.currentUser ? this.auth.currentUser.uid : null;

        // Fetch initial snapshot of all collections before attaching live listeners
        const getCollectionRef = (name) => {
          const baseRef = this.rtdb.ref(`collections/${name}`);
          if (name === "marketplace") return baseRef.orderByChild("createdAtMs").limitToLast(20);
          if (name === "notifications") return baseRef.orderByChild("timestamp").limitToLast(40);
          return baseRef;
        };
        const initialSnaps = await Promise.all([
          ...collectionNames.map(name => getCollectionRef(name).once("value")),
          this.rtdb.ref("usersById").once("value"),
          this.rtdb.ref("pendingRegistrations").once("value"),
          activeUserId ? this.rtdb.ref(`collections/userState/${activeUserId}`).once("value") : Promise.resolve(null),
          authUid ? this.rtdb.ref(`lockerPrivate/${this._encodePathSegment(authUid)}/documents`).once("value") : Promise.resolve(null)
        ]);

        collectionNames.forEach((name, idx) => {
          this._applyCollectionSnapshot(name, initialSnaps[idx].val());
        });

        const usersSnapVal = initialSnaps[collectionNames.length].val();
        if (usersSnapVal) {
          const cloudUsers = Object.values(usersSnapVal).map(u => this._decodeFromFirebase(u));
          this._mergeUsersIntoStore(cloudUsers);
          if (activeUser) {
            const freshMe = cloudUsers.find(u =>
              (u && u.id && u.id === activeUser.id) ||
              (u && u.email && activeUser.email && u.email.toLowerCase() === activeUser.email.toLowerCase())
            );
            if (freshMe) {
              if (freshMe.blocked === true || (freshMe.email && this.isEmailBlocked(freshMe.email))) {
                this.logout();
                alert("Access blocked! Your account has been permanently blocked by College Administration.");
                return false;
              }
              this.currentUser = { ...activeUser, ...freshMe };
              const serialized = JSON.stringify(this.currentUser);
              localStorage.setItem(this.currentUserKey, serialized);
              sessionStorage.setItem(this.currentUserKey, serialized);
            } else if (activeUser.id) {
              const userForCloud = { ...activeUser };
              delete userForCloud.password;
              this.rtdb.ref(`usersById/${this._encodePathSegment(activeUser.id)}`).set(this._sanitizeForFirebase(userForCloud)).catch(() => {});
            }
          }
        } else if (activeUser && activeUser.id) {
          const userForCloud = { ...activeUser };
          delete userForCloud.password;
          this.rtdb.ref(`usersById/${this._encodePathSegment(activeUser.id)}`).set(this._sanitizeForFirebase(userForCloud)).catch(() => {});
        }

        const pendingSnapVal = initialSnaps[collectionNames.length + 1].val();
        this.data.pendingRegistrations = this._mapToSortedArray(pendingSnapVal, "requestedAt", true);

        const userStateSnap = initialSnaps[collectionNames.length + 2];
        const userStateVal = userStateSnap && userStateSnap.val() ? this._decodeFromFirebase(userStateSnap.val()) : null;
        const lockerSnap = initialSnaps[collectionNames.length + 3];
        if (authUid) {
          const cloudDocs = lockerSnap && lockerSnap.val() ? this._mapToSortedArray(lockerSnap.val(), "createdAtMs", true) : [];
          const localOnly = (this.data.documents || []).filter(d => d && d.id && !cloudDocs.some(cd => cd.id === d.id) && (!d.ownerUid || d.ownerUid === authUid));
          this.data.documents = [...cloudDocs, ...localOnly];
        }
        if (userStateVal) {
          if (Array.isArray(userStateVal.studentAttendance)) this.data.studentAttendance = userStateVal.studentAttendance;
          if (Array.isArray(userStateVal.roomChef)) this.data.roomChef = userStateVal.roomChef;
          if (typeof userStateVal.canteenMemo === "string") this.data.canteenMemo = userStateVal.canteenMemo;
          if (typeof userStateVal.kurubotPromptsUsed === "number") this.data.kurubotPromptsUsed = userStateVal.kurubotPromptsUsed;
          if (typeof userStateVal.kurubotPromptsDate === "string") this.data.kurubotPromptsDate = userStateVal.kurubotPromptsDate;
          if (typeof userStateVal.customGeminiKey === "string") this.data.customGeminiKey = userStateVal.customGeminiKey;
        } else if (activeUserId) {
          this.data.studentAttendance = JSON.parse(JSON.stringify(defaults.studentAttendance || []));
          this.data.roomChef = JSON.parse(JSON.stringify(defaults.roomChef || []));
          this.data.canteenMemo = defaults.canteenMemo || "";
          this.data.kurubotPromptsUsed = 0;
          this.data.kurubotPromptsDate = "";
          this.data.customGeminiKey = "";
        }

        this._saveLocalCache();
        this.notifyAll();

        // Attach realtime listeners per collection
        collectionNames.forEach(name => {
          if (name === "marketplace" || name === "notifications") {
            const ref = getCollectionRef(name);
            const cb = (snap) => {
              this._applyCollectionSnapshot(name, snap.val());
              this._saveLocalCache();
              this.notifyAll();
            };
            ref.on("value", cb);
            this._rtdbListeners.push({ ref, event: "value", cb });
          } else {
            this._attachListener(`collections/${name}`, "value", (snap) => {
              this._applyCollectionSnapshot(name, snap.val());
              this._saveLocalCache();
              this.notifyAll();
            });
          }
        });

        this._attachListener("usersById", "value", (snap) => {
          const val = snap.val();
          if (val) {
            const cloudUsers = Object.values(val).map(u => this._decodeFromFirebase(u));
            this._mergeUsersIntoStore(cloudUsers);
            if (this.currentUser) {
              const curEmail = (this.currentUser.email || "").trim().toLowerCase();
              const updatedMe = cloudUsers.find(u =>
                (u && u.id === this.currentUser.id) ||
                (u && curEmail && u.email && u.email.toLowerCase() === curEmail)
              );
              if (updatedMe) {
                if (updatedMe.blocked === true) {
                  this.logout();
                  alert("Access blocked! Your account has been permanently blocked by College Administration.");
                  return;
                }
                this.currentUser = { ...this.currentUser, ...updatedMe };
                const serialized = JSON.stringify(this.currentUser);
                localStorage.setItem(this.currentUserKey, serialized);
                sessionStorage.setItem(this.currentUserKey, serialized);
              }
            }
            this._saveLocalCache();
            this.notifyAll();
          }
        });

        this._attachListener("blockedEmails", "value", (snap) => {
          this.data.blockedEmails = snap.val() || {};
          if (this.currentUser && this.currentUser.email && this.isEmailBlocked(this.currentUser.email)) {
            this.logout();
            alert("Access blocked! Your account has been permanently blocked by College Administration.");
            return;
          }
          this._saveLocalCache();
        });

        this._attachListener("pendingRegistrations", "value", (snap) => {
          this.data.pendingRegistrations = this._mapToSortedArray(snap.val(), "requestedAt", true);
          this._saveLocalCache();
          this.notifyAll();
        });

        if (authUid) {
          this._attachListener(`lockerPrivate/${this._encodePathSegment(authUid)}/documents`, "value", (snap) => {
            const cloudDocs = snap.val() ? this._mapToSortedArray(snap.val(), "createdAtMs", true) : [];
            const localPending = (this.data.documents || []).filter(d => d && d._pendingCloudWrite && !cloudDocs.some(cd => cd.id === d.id));
            this.data.documents = [...localPending, ...cloudDocs];
            this._saveLocalCache();
            this.notifyAll();
          });
        }

        if (activeUserId) {
          this._attachListener(`collections/userState/${activeUserId}`, "value", (snap) => {
            const st = snap.val() ? this._decodeFromFirebase(snap.val()) : null;
            if (st) {
              if (Array.isArray(st.studentAttendance)) this.data.studentAttendance = st.studentAttendance;
              if (Array.isArray(st.roomChef)) this.data.roomChef = st.roomChef;
              if (typeof st.canteenMemo === "string") this.data.canteenMemo = st.canteenMemo;
              if (typeof st.kurubotPromptsUsed === "number") this.data.kurubotPromptsUsed = st.kurubotPromptsUsed;
              if (typeof st.kurubotPromptsDate === "string") this.data.kurubotPromptsDate = st.kurubotPromptsDate;
              if (typeof st.customGeminiKey === "string") this.data.customGeminiKey = st.customGeminiKey;
              this._saveLocalCache();
              this.notifyAll();
            }
          });
        }

        return true;
      } catch (err) {
        console.warn("startRealtimeDatabaseSync error:", err && err.message ? err.message : err);
        this._rtdbSyncStarted = false;
        this._activeSyncUid = null;
        this._syncPromise = null;
        return false;
      }
    })();

    return this._syncPromise;
  }

  setFirebaseConfig(config) {
    this.firebaseConfig = config;
    localStorage.setItem("nitkkr_firebase_config", JSON.stringify(config));
    this._detachRtdbListeners();
    this._rtdbSyncStarted = false;
    this._activeSyncUid = null;
    this._authListenerBound = false;
    const connected = this.connectFirebaseApp(config);
    this.notify("firebase_status", { connected, config });
    return connected;
  }

  getFirebaseConfig() {
    const saved = localStorage.getItem("nitkkr_firebase_config");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) { return null; }
    }
    return null;
  }

  // ==========================================
  // GRANULAR CHAT HELPERS (MARKETPLACE)
  // ==========================================
  async addMarketplaceChatMessage(convKey, msgObj) {
    if (!convKey || !msgObj) return null;
    if (!this.data.marketplaceChats) this.data.marketplaceChats = {};
    if (!Array.isArray(this.data.marketplaceChats[convKey])) {
      this.data.marketplaceChats[convKey] = [];
    }
    const cleanMsg = {
      id: msgObj.id || ("msg-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6)),
      timestamp: msgObj.timestamp || Date.now(),
      ...msgObj,
      _localPending: true
    };
    this.data.marketplaceChats[convKey].push(cleanMsg);
    this.persist();

    const cloudMsg = { ...cleanMsg };
    delete cloudMsg._localPending;

    const safeConv = this._encodePathSegment(convKey);
    const safeMsg = this._encodePathSegment(cleanMsg.id);
    const ok = await this._updateCloudMultiPath(`collections/marketplaceChats/${safeConv}`, {
      convKey,
      updatedAt: Date.now(),
      [`messages/${safeMsg}`]: this._sanitizeForFirebase(cloudMsg)
    });
    if (ok) {
      delete cleanMsg._localPending;
      this.persist();
    }
    return cleanMsg;
  }

  async updateMarketplaceChatMessage(convKey, msgId, patch) {
    if (!convKey || !msgId) return null;
    const list = (this.data.marketplaceChats || {})[convKey] || [];
    const target = list.find(m => m.id === msgId);
    if (target) {
      Object.assign(target, patch);
    }
    this.persist();

    const safeConv = this._encodePathSegment(convKey);
    const safeMsg = this._encodePathSegment(msgId);
    const updates = { updatedAt: Date.now() };
    for (const [k, v] of Object.entries(patch || {})) {
      updates[`messages/${safeMsg}/${this._encodePathSegment(k)}`] = this._sanitizeForFirebase(v);
    }
    await this._updateCloudMultiPath(`collections/marketplaceChats/${safeConv}`, updates);
    return target;
  }

  async saveMarketplaceChatToFirestore(convKey, messages) {
    if (!convKey) return;
    const safeConv = this._encodePathSegment(convKey);
    const msgMap = {};
    (messages || []).forEach((m, idx) => {
      if (!m) return;
      const mid = m.id || `msg-${Date.now().toString(36)}-${idx}`;
      m.id = mid;
      msgMap[this._encodePathSegment(mid)] = { ...m, id: mid, timestamp: m.timestamp || (Date.now() + idx) };
    });
    await this._writeCloud(`collections/marketplaceChats/${safeConv}`, {
      convKey,
      updatedAt: Date.now(),
      messages: msgMap
    }, "set");
  }

  async loadMarketplaceChatFromFirestore(convKey) {
    if (!convKey) return null;
    if (this.rtdb && this.auth && this.auth.currentUser) {
      try {
        const safeConv = this._encodePathSegment(convKey);
        const snap = await this.rtdb.ref(`collections/marketplaceChats/${safeConv}`).once("value");
        const entry = snap.val();
        if (entry) {
          const rawMsgs = Array.isArray(entry) ? entry : entry.messages;
          const list = this._mapToSortedArray(rawMsgs, "timestamp", false);
          if (!this.data.marketplaceChats) this.data.marketplaceChats = {};
          this.data.marketplaceChats[convKey] = list;
          this._saveLocalCache();
          return list;
        }
      } catch (e) {
        console.warn("RTDB chat load failed:", e);
      }
    }
    return (this.data.marketplaceChats || {})[convKey] || null;
  }

  subscribeMarketplaceChat(convKey, callback) {
    if (!this.rtdb || !convKey || !this.auth || !this.auth.currentUser) return () => {};
    const safeConv = this._encodePathSegment(convKey);
    const ref = this.rtdb.ref(`collections/marketplaceChats/${safeConv}`);
    const handler = (snap) => {
      const entry = snap.val();
      if (!entry) return;
      const rawMsgs = Array.isArray(entry) ? entry : entry.messages;
      const list = this._mapToSortedArray(rawMsgs, "timestamp", false);
      if (!this.data.marketplaceChats) this.data.marketplaceChats = {};
      this.data.marketplaceChats[convKey] = list;
      this._saveLocalCache();
      callback(list);
    };
    ref.on("value", handler);
    return () => ref.off("value", handler);
  }

  // ==========================================
  // USER PROFILE & PERSONAL DESK TOOLS STATE
  // ==========================================
  updateUserProfile(updates) {
    const active = this.getActiveUser();
    if (!active) return null;

    const merged = { ...active, ...updates };
    this.setActiveUser(merged);

    if (Array.isArray(this.data.users)) {
      const idx = this.data.users.findIndex(u =>
        (u.id && merged.id && u.id === merged.id) ||
        (u.email && merged.email && u.email.toLowerCase() === merged.email.toLowerCase())
      );
      if (idx !== -1) {
        this.data.users[idx] = { ...this.data.users[idx], ...updates };
      } else {
        this.data.users.push(merged);
      }
    }

    const cleanProfile = { ...merged };
    delete cleanProfile.password;
    this.persist();
    if (merged.id) {
      this._writeCloud(`usersById/${this._encodePathSegment(merged.id)}`, cleanProfile, "set");
    }
    return merged;
  }

  saveUserState(partial = {}) {
    const active = this.getActiveUser();
    if (partial.studentAttendance !== undefined) this.data.studentAttendance = partial.studentAttendance;
    if (partial.roomChef !== undefined) this.data.roomChef = partial.roomChef;
    if (partial.canteenMemo !== undefined) this.data.canteenMemo = partial.canteenMemo;
    if (partial.kurubotPromptsUsed !== undefined) this.data.kurubotPromptsUsed = partial.kurubotPromptsUsed;
    if (partial.kurubotPromptsDate !== undefined) this.data.kurubotPromptsDate = partial.kurubotPromptsDate;
    this.persist();
    if (active && active.id) {
      this._writeCloud(`collections/userState/${this._encodePathSegment(active.id)}`, {
        studentAttendance: this.data.studentAttendance || [],
        roomChef: this.data.roomChef || [],
        canteenMemo: this.data.canteenMemo || "",
        kurubotPromptsUsed: Number(this.data.kurubotPromptsUsed) || 0,
        kurubotPromptsDate: this.data.kurubotPromptsDate || "",
        updatedAt: Date.now()
      }, "set");
    }
  }

  saveMessMenu(hostel, day, dayObj) {
    if (!this.data.messMenus) this.data.messMenus = {};
    if (!this.data.messMenus[hostel]) this.data.messMenus[hostel] = {};
    this.data.messMenus[hostel][day] = dayObj;
    this.persist();
    this._writeCloud(`collections/messMenus/${this._encodePathSegment(hostel)}/${this._encodePathSegment(day)}`, dayObj, "set");
  }

  // ==========================================
  // NOTICES
  // ==========================================
  getNotices() {
    const sampleNoticeIds = new Set(["NOT-2026-001", "NOT-2026-002"]);
    return (this.data.notices || []).filter(n => n && !sampleNoticeIds.has(n.id));
  }

  addNotice(notice) {
    const uniq = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5);
    const newNotice = {
      id: "NOT-" + new Date().getFullYear() + "-" + uniq,
      date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      createdAtMs: Date.now(),
      ...notice
    };
    if (!Array.isArray(this.data.notices)) this.data.notices = [];
    this.data.notices.unshift(newNotice);
    this._writeCloud(`collections/notices/${this._encodePathSegment(newNotice.id)}`, newNotice, "set");
    this.persist();
    this.notify("notice_added", newNotice);
    return newNotice;
  }

  // ==========================================
  // MARKETPLACE
  // ==========================================
  pruneExpiredMarketplaceListings() {
    if (!Array.isArray(this.data.marketplace) || this.data.marketplace.length === 0) return;
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const cutoff = Date.now() - thirtyDaysMs;
    const expired = [];
    const kept = [];

    for (const item of this.data.marketplace) {
      if (!item) continue;
      let ts = Number(item.createdAtMs || 0);
      if (!ts && item.date) {
        const parsed = Date.parse(item.date);
        if (!isNaN(parsed)) ts = parsed;
      }
      if (ts > 0 && ts < cutoff) {
        expired.push(item);
      } else {
        kept.push(item);
      }
    }

    if (expired.length === 0) return;
    this.data.marketplace = kept;
    expired.forEach(item => {
      if (item.id) {
        this._writeCloud(`collections/marketplace/${this._encodePathSegment(item.id)}`, null, "remove");
      }
      if (item.imageAssetId) {
        this._writeCloud(`fileAssets/${this._encodePathSegment(item.imageAssetId)}`, null, "remove");
      }
    });
    this._saveLocalCache();
  }

  getMarketplace(filterMode = "all") {
    this.pruneExpiredMarketplaceListings();
    if (!filterMode || filterMode === "all") return this.data.marketplace || [];
    return (this.data.marketplace || []).filter(item =>
      item.mode && item.mode.toLowerCase() === filterMode.toLowerCase()
    );
  }

  async addMarketplaceItem(item) {
    const uniq = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5);
    const id = "item-" + uniq;
    const now = Date.now();
    const active = this.getActiveUser();
    const newItem = {
      id,
      date: "Just now",
      createdAtMs: now,
      status: "Available",
      sellerId: (item && item.sellerId) || (active && active.id) || "",
      sellerName: (item && item.sellerName) || (active && active.name) || "Student",
      sellerRoll: (item && item.sellerRoll) || (active && active.rollNo) || "",
      sellerEmail: (item && item.sellerEmail) || (active && active.email) || "",
      sellerPhone: (item && item.sellerPhone) || (active && active.phone) || "",
      sellerBranch: (item && item.sellerBranch) || (active && active.branch) || "",
      sellerHostel: (item && item.sellerHostel) || (active && active.hostel) || "",
      ...item
    };

    const cloudRecord = { ...newItem };
    if (newItem.image && typeof newItem.image === "string" && newItem.image.startsWith("data:")) {
      const cld = await this.uploadToCloudinaryViaWorker(newItem.image, { isPrivate: false, fileName: `${id}.jpg` });
      if (cld && cld.ok && cld.secureUrl) {
        newItem.image = cld.secureUrl;
        cloudRecord.image = cld.secureUrl;
        newItem.cloudinaryPublicId = cld.publicId;
        cloudRecord.cloudinaryPublicId = cld.publicId;
        newItem.cloudinaryResourceType = cld.resourceType || "image";
        cloudRecord.cloudinaryResourceType = cld.resourceType || "image";
      } else if (newItem.image.length > 90000) {
        const assetId = "mkt-" + id;
        newItem.imageAssetId = assetId;
        cloudRecord.imageAssetId = assetId;
        cloudRecord.image = "__asset__";
        await this.saveAssetDataUrl(assetId, newItem.image, { fileName: `${id}.jpg`, mimeType: "image/jpeg" });
      }
    }
    if (Array.isArray(newItem.images) && newItem.images.length > 0) {
      const uploadedImgs = [];
      for (let i = 0; i < Math.min(2, newItem.images.length); i++) {
        const imgStr = newItem.images[i];
        if (i === 0 && newItem.image && !newItem.image.startsWith("data:")) {
          uploadedImgs.push(newItem.image);
          continue;
        }
        if (typeof imgStr === "string" && imgStr.startsWith("data:")) {
          const cld2 = await this.uploadToCloudinaryViaWorker(imgStr, { isPrivate: false, fileName: `${id}-${i}.jpg` });
          uploadedImgs.push(cld2 && cld2.ok && cld2.secureUrl ? cld2.secureUrl : imgStr);
        } else if (imgStr) {
          uploadedImgs.push(imgStr);
        }
      }
      newItem.images = uploadedImgs;
      cloudRecord.images = uploadedImgs;
    }

    if (!Array.isArray(this.data.marketplace)) this.data.marketplace = [];
    this.data.marketplace.unshift(newItem);
    const savedToCloud = await this._writeCloud(`collections/marketplace/${this._encodePathSegment(id)}`, cloudRecord, "set");

    // 7-day Admin Marketplace History log
    const historyRecord = {
      id,
      title: newItem.title || "Untitled",
      mode: newItem.mode || "Sell",
      category: newItem.category || "Other",
      price: newItem.price || "—",
      timings: newItem.timings || "",
      description: newItem.description || "",
      sellerId: newItem.sellerId || "",
      sellerName: newItem.sellerName || "Student",
      sellerRoll: newItem.sellerRoll || "",
      sellerEmail: newItem.sellerEmail || "",
      sellerPhone: newItem.sellerPhone || "",
      sellerBranch: newItem.sellerBranch || "",
      sellerHostel: newItem.sellerHostel || "",
      listedAtMs: now,
      status: "Active",
      expiresAtMs: now + 7 * 24 * 60 * 60 * 1000
    };
    if (!Array.isArray(this.data.marketplaceHistory)) this.data.marketplaceHistory = [];
    this.data.marketplaceHistory.unshift(historyRecord);
    await this._writeCloud(`collections/marketplaceHistory/${this._encodePathSegment(id)}`, historyRecord, "set");

    newItem._cloudSaved = !!savedToCloud;
    this.persist();
    this.notify("marketplace_updated", newItem);
    return newItem;
  }

  getMarketplaceHistoryForAdmin() {
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const map = new Map();
    (this.data.marketplaceHistory || []).forEach(h => {
      if (!h || !h.id) return;
      const exp = h.expiresAtMs || ((h.listedAtMs || now) + sevenDaysMs);
      if (now <= exp) map.set(h.id, h);
    });
    (this.data.marketplace || []).forEach(m => {
      if (!m || !m.id || map.has(m.id)) return;
      const listedAtMs = m.createdAtMs || now;
      if (now <= listedAtMs + sevenDaysMs) {
        map.set(m.id, {
          id: m.id,
          title: m.title || "Untitled",
          mode: m.mode || "Sell",
          category: m.category || "Other",
          price: m.price || "—",
          timings: m.timings || "",
          description: m.description || "",
          sellerId: m.sellerId || "",
          sellerName: m.sellerName || "Student",
          sellerRoll: m.sellerRoll || "",
          sellerEmail: m.sellerEmail || "",
          sellerPhone: m.sellerPhone || "",
          sellerBranch: m.sellerBranch || "",
          sellerHostel: m.sellerHostel || "",
          listedAtMs,
          status: "Active",
          expiresAtMs: listedAtMs + sevenDaysMs
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => (b.listedAtMs || 0) - (a.listedAtMs || 0));
  }

  isEmailBlocked(email) {
    const clean = (email || "").trim().toLowerCase();
    if (!clean) return false;
    const localUserBlocked = (this.data.users || []).some(
      u => u && u.email && u.email.toLowerCase() === clean && u.blocked === true
    );
    if (localUserBlocked) return true;
    const key = this._encodePathSegment(clean);
    return Boolean(this.data.blockedEmails && this.data.blockedEmails[key]);
  }

  async checkEmailBlockedRemote(email) {
    const clean = (email || "").trim().toLowerCase();
    if (!clean) return false;
    if (this.isEmailBlocked(clean)) return true;
    if (!this.rtdb) return false;
    try {
      const key = this._encodePathSegment(clean);
      const [blkSnap, usersSnap] = await Promise.all([
        this.rtdb.ref(`blockedEmails/${key}`).once("value"),
        this.rtdb.ref("usersById").once("value")
      ]);
      if (blkSnap.val()) return true;
      const usersList = Object.values(usersSnap.val() || {});
      return usersList.some(u => u && u.email && u.email.toLowerCase() === clean && u.blocked === true);
    } catch (_) {
      return false;
    }
  }

  async setUserBlocked(userId, blocked = true) {
    const active = this.getActiveUser();
    if (!active || active.role !== "college_admin") {
      return { ok: false, error: "Only College Administration can block or unblock users." };
    }
    const target = (this.data.users || []).find(u => u && u.id === userId);
    if (!target) return { ok: false, error: "User not found." };
    if (target.id === active.id || target.role === "college_admin") {
      return { ok: false, error: "Cannot block College Administration account." };
    }

    target.blocked = Boolean(blocked);
    target.blockedAt = blocked ? Date.now() : null;
    if (!this.data.blockedEmails) this.data.blockedEmails = {};
    const emailKey = target.email ? this._encodePathSegment(target.email.trim().toLowerCase()) : null;
    if (emailKey) {
      if (blocked) {
        this.data.blockedEmails[emailKey] = { email: target.email.trim().toLowerCase(), blockedAt: Date.now(), userId: target.id };
        await this._writeCloud(`blockedEmails/${emailKey}`, this.data.blockedEmails[emailKey], "set");
      } else {
        delete this.data.blockedEmails[emailKey];
        await this._writeCloud(`blockedEmails/${emailKey}`, null, "remove");
      }
    }

    const cleanProfile = { ...target };
    delete cleanProfile.password;
    await this._writeCloud(`usersById/${this._encodePathSegment(target.id)}`, cleanProfile, "set");
    this.persist();
    if (blocked && this._blockChannel) {
      try {
        this._blockChannel.postMessage({ type: "user_blocked", userId: target.id, email: target.email || "" });
      } catch (_) {}
    }
    this.notify("users_updated", target);
    return { ok: true, user: target };
  }

  getUserReports() {
    return this.data.userReports || [];
  }

  isUserPostingTimedOut(user) {
    if (!user) return { timedOut: false, untilMs: null, remainingText: "" };
    const latest = (this.data.users || []).find(u => u && u.id === user.id) || user;
    const untilMs = Number(latest.postingTimeoutUntil || 0);
    if (!untilMs || untilMs <= Date.now()) {
      return { timedOut: false, untilMs: null, remainingText: "" };
    }
    const diffMs = untilMs - Date.now();
    const hours = Math.ceil(diffMs / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    const remainingText = days > 0 ? `${days}d ${remHours}h` : `${hours}h`;
    return { timedOut: true, untilMs, remainingText };
  }

  hasUserReportedTarget(reporterId, targetId, source = "") {
    if (!reporterId || !targetId) return false;
    return (this.data.userReports || []).some(r =>
      r &&
      r.reporterId === reporterId &&
      r.targetId === targetId &&
      (!source || r.source === source)
    );
  }

  async submitUserReport(payload) {
    const active = this.getActiveUser();
    if (!active) return { ok: false, error: "Please log in to submit a report." };

    if (this.hasUserReportedTarget(active.id, payload.targetId, payload.source)) {
      return { ok: false, error: "You have already submitted a report for this listing." };
    }

    const msg = String(payload.details || "").trim();
    if (!msg) {
      return { ok: false, error: "Please enter a message describing the issue." };
    }
    const wordCount = msg.split(/\s+/).filter(Boolean).length;
    if (wordCount > 100) {
      return { ok: false, error: `Report message must be 100 words or fewer (currently ${wordCount} words).` };
    }

    const users = this.data.users || [];
    let reportedUser = null;
    if (payload.reportedUserId) {
      reportedUser = users.find(u => u && u.id === payload.reportedUserId) || null;
    }
    if (!reportedUser && payload.reportedUserEmail) {
      const em = String(payload.reportedUserEmail).trim().toLowerCase();
      reportedUser = users.find(u => u && u.email && u.email.toLowerCase() === em) || null;
    }
    if (!reportedUser && payload.reportedUserName) {
      const nm = String(payload.reportedUserName).trim().toLowerCase();
      reportedUser = users.find(u => u && u.name && u.name.toLowerCase() === nm) || null;
    }

    const report = {
      id: "RPT-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5),
      source: payload.source || "Marketplace",
      targetType: payload.targetType || "listing",
      targetId: payload.targetId || "",
      targetTitle: payload.targetTitle || "Reported Content",
      reportedUserId: (reportedUser && reportedUser.id) || payload.reportedUserId || "",
      reportedUserName: (reportedUser && reportedUser.name) || payload.reportedUserName || "Student",
      reportedUserEmail: (reportedUser && reportedUser.email) || payload.reportedUserEmail || "",
      reporterId: active.id,
      reporterName: active.name,
      reporterEmail: active.email || "",
      reason: payload.reason || "Inappropriate content",
      details: payload.details || "",
      status: "Open",
      actionTaken: "",
      createdAtMs: Date.now()
    };

    if (!Array.isArray(this.data.userReports)) this.data.userReports = [];
    this.data.userReports.unshift(report);
    await this._writeCloud(`collections/userReports/${this._encodePathSegment(report.id)}`, report, "set");

    await this.addNotification({
      role: "college_admin",
      title: `New Report (${report.source}): ${report.reportedUserName}`,
      desc: `${active.name} reported ${report.reportedUserName} for "${report.reason}" on "${report.targetTitle}".`,
      icon: "fa-flag",
      type: "urgent",
      action: "open_reports",
      reportId: report.id
    });

    this.persist();
    this.notifyAll();
    return { ok: true, report };
  }

  async setUserPostingTimeout(userId, durationDays = 2) {
    const active = this.getActiveUser();
    if (!active || active.role !== "college_admin") {
      return { ok: false, error: "Only College Administration can manage posting timeouts." };
    }
    const target = (this.data.users || []).find(u => u && u.id === userId);
    if (!target) return { ok: false, error: "User not found." };
    if (target.role === "college_admin") {
      return { ok: false, error: "Cannot timeout College Administration account." };
    }

    const days = Number(durationDays);
    if (days > 0) {
      target.postingTimeoutUntil = Date.now() + days * 24 * 60 * 60 * 1000;
      target.postingTimeoutDays = days;
      await this.addNotification({
        role: target.role,
        targetUserId: target.id,
        title: `Posting Timeout (${days} Day${days === 1 ? "" : "s"})`,
        desc: "Attention! Permission to post a new listing in the marketplace and community complaints blocked!",
        icon: "fa-ban",
        type: "urgent"
      });
    } else {
      target.postingTimeoutUntil = null;
      target.postingTimeoutDays = null;
      await this.addNotification({
        role: target.role,
        targetUserId: target.id,
        title: "Posting Timeout Terminated",
        desc: "Your posting timeout has been terminated by College Administration. You may now post in Marketplace and Community Complaints again.",
        icon: "fa-check-circle",
        type: "info"
      });
    }

    const cleanProfile = { ...target };
    delete cleanProfile.password;
    await this._writeCloud(`usersById/${this._encodePathSegment(target.id)}`, cleanProfile, "set");
    this.persist();
    this.notify("users_updated", target);
    this.notifyAll();
    return { ok: true, user: target };
  }

  async sendUserWarning(userId) {
    const active = this.getActiveUser();
    if (!active || active.role !== "college_admin") {
      return { ok: false, error: "Only College Administration can send warnings." };
    }
    const target = (this.data.users || []).find(u => u && u.id === userId);
    if (!target) return { ok: false, error: "User not found." };

    await this.addNotification({
      role: target.role,
      targetUserId: target.id,
      title: "Official Warning from College Administration",
      desc: "Warning! Suspicious activity reported in Marketplace/Community. More similar complaints will get your account banned permanently!",
      icon: "fa-exclamation-triangle",
      type: "urgent"
    });

    this.persist();
    this.notifyAll();
    return { ok: true };
  }

  async updateReportStatus(reportId, status = "Resolved", actionTaken = "") {
    if (!Array.isArray(this.data.userReports)) return;
    const r = this.data.userReports.find(x => x && x.id === reportId);
    if (!r) return;
    r.status = status;
    if (actionTaken) r.actionTaken = actionTaken;
    r.resolvedAtMs = Date.now();
    await this._writeCloud(`collections/userReports/${this._encodePathSegment(r.id)}`, r, "set");
    this.persist();
    this.notifyAll();
  }

  isMarketplaceItemOwner(item, user) {
    if (!item || !user) return false;
    if (item.sellerId) {
      if (user.id && item.sellerId === user.id) return true;
      if (item.sellerEmail && user.email && item.sellerEmail.toLowerCase() === user.email.toLowerCase()) return true;
      return false;
    }
    if (item.sellerEmail && user.email) {
      return item.sellerEmail.toLowerCase() === user.email.toLowerCase();
    }
    if (item.sellerRoll && user.rollNo) {
      return String(item.sellerRoll).toLowerCase() === String(user.rollNo).toLowerCase();
    }
    return Boolean(item.sellerName && user.name && item.sellerName.toLowerCase() === user.name.toLowerCase());
  }

  async deleteMarketplaceItem(itemId) {
    const activeUser = this.getActiveUser();
    const list = this.data.marketplace || [];
    const idx = list.findIndex(i => i && i.id === itemId);
    if (idx === -1) {
      return { ok: false, error: "Listing not found." };
    }
    const item = list[idx];
    const isAdmin = Boolean(activeUser && activeUser.role === "college_admin");
    if (!this.isMarketplaceItemOwner(item, activeUser) && !isAdmin) {
      return { ok: false, error: "Only the person who added this listing or College Admin can delete it." };
    }

    list.splice(idx, 1);
    const removedCloud = await this._writeCloud(`collections/marketplace/${this._encodePathSegment(itemId)}`, null, "remove");
    if (item.imageAssetId) {
      await this._writeCloud(`fileAssets/${this._encodePathSegment(item.imageAssetId)}`, null, "remove");
    }
    if (item.cloudinaryPublicId) {
      this.deleteFromCloudinaryViaWorker({
        publicId: item.cloudinaryPublicId,
        resourceType: item.cloudinaryResourceType || "image",
        isPrivate: false
      });
    }

    // Preserve in 7-day admin history even after deletion
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    if (!Array.isArray(this.data.marketplaceHistory)) this.data.marketplaceHistory = [];
    let hist = this.data.marketplaceHistory.find(h => h && h.id === itemId);
    if (!hist) {
      hist = {
        id: item.id,
        title: item.title || "Untitled",
        mode: item.mode || "Sell",
        category: item.category || "Other",
        price: item.price || "—",
        timings: item.timings || "",
        description: item.description || "",
        sellerId: item.sellerId || "",
        sellerName: item.sellerName || "Student",
        sellerRoll: item.sellerRoll || "",
        sellerEmail: item.sellerEmail || "",
        sellerPhone: item.sellerPhone || "",
        sellerBranch: item.sellerBranch || "",
        sellerHostel: item.sellerHostel || "",
        listedAtMs: item.createdAtMs || now
      };
      this.data.marketplaceHistory.unshift(hist);
    }
    hist.status = "Deleted";
    hist.deletedAtMs = now;
    hist.deletedBy = activeUser ? activeUser.name : "Admin";
    hist.expiresAtMs = now + sevenDaysMs;
    await this._writeCloud(`collections/marketplaceHistory/${this._encodePathSegment(itemId)}`, hist, "set");

    this.persist();
    this.notify("marketplace_updated", null);
    return { ok: true, cloudDeleted: !!removedCloud };
  }

  // ==========================================
  // COMPLAINTS & MESS REBATES
  // ==========================================
  getComplaints(type = "all") {
    if (!type || type === "all") return this.data.complaints || [];
    return (this.data.complaints || []).filter(c => c.type === type);
  }

  addComplaint(complaint) {
    const prefix = complaint.type === "hostel" ? "CMP-HST-" : "CMP-COL-";
    const newId = prefix + Date.now().toString(36).toUpperCase() + "-" + Math.floor(100 + Math.random() * 900);
    const newComplaint = {
      id: newId,
      date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      createdAtMs: Date.now(),
      status: "Pending",
      timeline: [
        {
          time: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " at " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          msg: "Complaint registered in system"
        }
      ],
      ...complaint
    };
    if (!Array.isArray(this.data.complaints)) this.data.complaints = [];
    this.data.complaints.unshift(newComplaint);
    this._writeCloud(`collections/complaints/${this._encodePathSegment(newId)}`, newComplaint, "set");
    this.persist();
    this.notify("complaint_added", newComplaint);
    return newComplaint;
  }

  updateComplaintStatus(id, newStatus, supervisorNote = "") {
    const complaint = (this.data.complaints || []).find(c => c.id === id);
    if (complaint) {
      complaint.status = newStatus;
      if (supervisorNote) complaint.supervisorNote = supervisorNote;
      if (!Array.isArray(complaint.timeline)) complaint.timeline = [];
      complaint.timeline.push({
        time: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " at " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        msg: `Status changed to '${newStatus}'. ${supervisorNote ? "Note: " + supervisorNote : ""}`
      });
      this._writeCloud(`collections/complaints/${this._encodePathSegment(id)}`, complaint, "set");
      this.persist();
      this.notify("complaint_updated", complaint);
    }
    return complaint;
  }

  // ==========================================
  // HOSTEL COMMUNITY COMPLAINTS (Hostel-Scoped)
  // ==========================================
  getCommunityComplaints(hostel = null, sortBy = "top") {
    const list = Array.isArray(this.data.communityComplaints) ? this.data.communityComplaints : [];
    const filtered = hostel ? list.filter(c => c && c.hostel === hostel) : list;
    return [...filtered].sort((a, b) => {
      if (sortBy === "recent") {
        return (b.createdAtMs || 0) - (a.createdAtMs || 0);
      }
      const upA = Array.isArray(a.upvotes) ? a.upvotes.length : 0;
      const upB = Array.isArray(b.upvotes) ? b.upvotes.length : 0;
      if (upB !== upA) return upB - upA;
      const downA = Array.isArray(a.dislikes) ? a.dislikes.length : 0;
      const downB = Array.isArray(b.dislikes) ? b.dislikes.length : 0;
      if (downA !== downB) return downA - downB;
      return (b.createdAtMs || 0) - (a.createdAtMs || 0);
    });
  }

  _getLocalDateKey(ts = Date.now()) {
    const d = new Date(ts);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  getDailyCommunityComplaintCount(studentId) {
    if (!studentId) return 0;
    const today = this._getLocalDateKey();
    return (this.data.communityComplaints || []).filter(
      c => c && c.studentId === studentId && this._getLocalDateKey(c.createdAtMs || 0) === today
    ).length;
  }

  getDailyCommentCountForIssue(issueId, studentId) {
    if (!issueId || !studentId) return 0;
    const issue = (this.data.communityComplaints || []).find(c => c && c.id === issueId);
    if (!issue || !issue.comments) return 0;
    const today = this._getLocalDateKey();
    const list = Array.isArray(issue.comments) ? issue.comments : Object.values(issue.comments);
    return list.filter(
      c => c && c.studentId === studentId && this._getLocalDateKey(c.createdAtMs || 0) === today
    ).length;
  }

  addCommunityComplaint(complaint) {
    if (complaint && complaint.studentId && this.getDailyCommunityComplaintCount(complaint.studentId) >= 3) {
      throw new Error("DAILY_COMPLAINT_LIMIT");
    }
    const newId = "CC-" + Date.now().toString(36).toUpperCase() + "-" + Math.floor(100 + Math.random() * 900);
    const newIssue = {
      id: newId,
      date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      createdAtMs: Date.now(),
      upvotes: [],
      dislikes: [],
      comments: {},
      ...complaint
    };
    if (!Array.isArray(this.data.communityComplaints)) this.data.communityComplaints = [];
    this.data.communityComplaints.unshift(newIssue);
    this._writeCloud(`collections/communityComplaints/${this._encodePathSegment(newId)}`, newIssue, "set");

    if (newIssue.hostel) {
      this.addNotification({
        targetHostel: newIssue.hostel,
        excludeUserId: newIssue.studentId || "",
        role: "student",
        type: "hostel",
        icon: "fa-bullhorn",
        title: `New Complaint in ${newIssue.hostel}: ${newIssue.title}`,
        desc: `${newIssue.studentName || "A hosteler"} reported a ${newIssue.category || "Hostel"} issue.`,
        action: "open_community_complaint",
        issueId: newIssue.id
      });
    }

    this.persist();
    this.notify("community_complaint_added", newIssue);
    return newIssue;
  }

  deleteCommunityComplaint(id, userId) {
    if (!id || !userId) return false;
    const list = Array.isArray(this.data.communityComplaints) ? this.data.communityComplaints : [];
    const idx = list.findIndex(c => c && c.id === id);
    if (idx < 0) return false;
    const active = this.getActiveUser();
    const isAdmin = Boolean(active && active.role === "college_admin");
    if (list[idx].studentId !== userId && !isAdmin) return false;
    list.splice(idx, 1);
    this._writeCloud(`collections/communityComplaints/${this._encodePathSegment(id)}`, null, "remove");
    this.persist();
    this.notify("community_complaint_deleted", { id });
    return true;
  }

  deleteCommunityComment(issueId, commentId) {
    if (!issueId || !commentId) return false;
    const list = Array.isArray(this.data.communityComplaints) ? this.data.communityComplaints : [];
    const issue = list.find(c => c && c.id === issueId);
    if (!issue || !issue.comments) return false;
    const active = this.getActiveUser();
    const isAdmin = Boolean(active && active.role === "college_admin");
    if (Array.isArray(issue.comments)) {
      const target = issue.comments.find(c => c && c.id === commentId);
      if (!target || (!isAdmin && target.studentId !== (active && active.id))) return false;
      issue.comments = issue.comments.filter(c => c && c.id !== commentId && c.parentId !== commentId);
    } else if (typeof issue.comments === "object") {
      const target = issue.comments[commentId];
      if (!target || (!isAdmin && target.studentId !== (active && active.id))) return false;
      delete issue.comments[commentId];
      Object.keys(issue.comments).forEach(k => {
        if (issue.comments[k] && issue.comments[k].parentId === commentId) {
          delete issue.comments[k];
        }
      });
    }
    this._writeCloud(`collections/communityComplaints/${this._encodePathSegment(issueId)}/comments`, issue.comments, "set");
    this.persist();
    this.notify("community_comment_deleted", { issueId, commentId });
    return true;
  }

  voteCommunityComplaint(id, userId, voteType) {
    if (!id || !userId) return null;
    const list = Array.isArray(this.data.communityComplaints) ? this.data.communityComplaints : [];
    const issue = list.find(c => c && c.id === id);
    if (!issue) return null;

    if (!Array.isArray(issue.upvotes)) issue.upvotes = [];
    if (!Array.isArray(issue.dislikes)) issue.dislikes = [];

    let addedUpvote = false;
    if (voteType === "up") {
      issue.dislikes = issue.dislikes.filter(u => u !== userId);
      if (issue.upvotes.includes(userId)) {
        issue.upvotes = issue.upvotes.filter(u => u !== userId);
      } else {
        issue.upvotes.push(userId);
        addedUpvote = true;
      }
    } else if (voteType === "down") {
      issue.upvotes = issue.upvotes.filter(u => u !== userId);
      if (issue.dislikes.includes(userId)) {
        issue.dislikes = issue.dislikes.filter(u => u !== userId);
      } else {
        issue.dislikes.push(userId);
      }
    }

    this._writeCloud(`collections/communityComplaints/${this._encodePathSegment(id)}`, issue, "set");

    if (addedUpvote && issue.studentId && issue.studentId !== userId) {
      const voter = (this.data.users || []).find(u => u && u.id === userId);
      const voterName = (voter && voter.name) || "A hosteler";
      this.addNotification({
        targetUserId: issue.studentId,
        role: "student",
        type: "info",
        icon: "fa-arrow-up",
        title: `Upvote on Your Complaint`,
        desc: `${voterName} upvoted "${issue.title}" (${issue.upvotes.length} upvotes).`,
        action: "open_community_complaint",
        issueId: issue.id
      });
    }

    this.persist();
    this.notify("community_complaint_voted", issue);
    return issue;
  }

  addCommunityComment(issueId, { parentId = null, text = "", studentId = "", studentName = "" } = {}) {
    if (!issueId || !text.trim() || !studentId) return null;
    const list = Array.isArray(this.data.communityComplaints) ? this.data.communityComplaints : [];
    const issue = list.find(c => c && c.id === issueId);
    if (!issue) return null;

    if (this.getDailyCommentCountForIssue(issueId, studentId) >= 10) {
      throw new Error("DAILY_COMMENT_LIMIT");
    }

    const commentId = "CMT-" + Date.now().toString(36).toUpperCase() + "-" + Math.floor(100 + Math.random() * 900);
    const newComment = {
      id: commentId,
      parentId: parentId || null,
      text: text.trim(),
      studentId,
      studentName: studentName || "Student",
      createdAtMs: Date.now(),
      upvotes: [],
      dislikes: []
    };

    if (!issue.comments || typeof issue.comments !== "object" || Array.isArray(issue.comments)) {
      const prev = Array.isArray(issue.comments) ? issue.comments : [];
      issue.comments = {};
      prev.forEach(c => { if (c && c.id) issue.comments[c.id] = c; });
    }
    issue.comments[commentId] = newComment;

    this._writeCloud(
      `collections/communityComplaints/${this._encodePathSegment(issueId)}/comments/${this._encodePathSegment(commentId)}`,
      newComment,
      "set"
    );

    if (issue.studentId && issue.studentId !== studentId) {
      this.addNotification({
        targetUserId: issue.studentId,
        role: "student",
        type: "info",
        icon: "fa-comment-alt",
        title: `New Comment on Your Complaint`,
        desc: `${studentName || "A hosteler"} commented on "${issue.title}": "${text.trim().slice(0, 70)}"`,
        action: "open_community_complaint",
        issueId: issue.id
      });
    }

    this.persist();
    this.notify("community_comment_added", { issueId, comment: newComment });
    return newComment;
  }

  voteCommunityComment(issueId, commentId, userId, voteType) {
    if (!issueId || !commentId || !userId) return null;
    const list = Array.isArray(this.data.communityComplaints) ? this.data.communityComplaints : [];
    const issue = list.find(c => c && c.id === issueId);
    if (!issue || !issue.comments) return null;

    const comment = Array.isArray(issue.comments)
      ? issue.comments.find(c => c && c.id === commentId)
      : issue.comments[commentId];
    if (!comment) return null;

    if (!Array.isArray(comment.upvotes)) comment.upvotes = [];
    if (!Array.isArray(comment.dislikes)) comment.dislikes = [];

    if (voteType === "up") {
      comment.dislikes = comment.dislikes.filter(u => u !== userId);
      if (comment.upvotes.includes(userId)) {
        comment.upvotes = comment.upvotes.filter(u => u !== userId);
      } else {
        comment.upvotes.push(userId);
      }
    } else if (voteType === "down") {
      comment.upvotes = comment.upvotes.filter(u => u !== userId);
      if (comment.dislikes.includes(userId)) {
        comment.dislikes = comment.dislikes.filter(u => u !== userId);
      } else {
        comment.dislikes.push(userId);
      }
    }

    this._writeCloud(
      `collections/communityComplaints/${this._encodePathSegment(issueId)}/comments/${this._encodePathSegment(commentId)}`,
      comment,
      "set"
    );
    this.persist();
    this.notify("community_comment_voted", { issueId, comment });
    return comment;
  }

  getMessRebates() {
    return this.data.messRebates || [];
  }

  addMessRebate(rebate) {
    const newId = "REB-" + new Date().getFullYear() + "-" + Date.now().toString(36).toUpperCase() + "-" + Math.floor(100 + Math.random() * 900);
    const newRebate = {
      id: newId,
      appliedOn: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      createdAtMs: Date.now(),
      status: "Pending",
      rebateRatePerDay: 140,
      totalRefund: "₹" + (rebate.totalDays * 140),
      ...rebate
    };
    if (!Array.isArray(this.data.messRebates)) this.data.messRebates = [];
    this.data.messRebates.unshift(newRebate);
    this._writeCloud(`collections/messRebates/${this._encodePathSegment(newId)}`, newRebate, "set");
    this.persist();
    this.notify("rebate_added", newRebate);
    return newRebate;
  }

  updateMessRebateStatus(id, status, comment = "") {
    const reb = (this.data.messRebates || []).find(r => r.id === id);
    if (reb) {
      reb.status = status;
      if (comment) reb.supervisorComment = comment;
      this._writeCloud(`collections/messRebates/${this._encodePathSegment(id)}`, reb, "set");
      this.persist();
      this.notify("rebate_updated", reb);
    }
    return reb;
  }

  // ==========================================
  // DIGITAL LOCKER / DOCUMENTS (STRICTLY PRIVATE PER AUTH UID, 40 MB QUOTA)
  // ==========================================
  getLockerMaxBytes() {
    return 40 * 1024 * 1024;
  }

  getDocuments() {
    return this.getDocumentsForUser(this.getActiveUser());
  }

  getDocumentsForUser(user) {
    const docs = this.data.documents || [];
    if (!user || !user.id) return [];
    const authUid = this.auth && this.auth.currentUser ? this.auth.currentUser.uid : null;
    return docs.filter(d => {
      if (!d || !d.ownerId) return false;
      if (d.ownerId !== user.id) return false;
      if (d.ownerUid && authUid && d.ownerUid !== authUid) return false;
      return true;
    });
  }

  getLockerUsageBytes(user = null) {
    const u = user || this.getActiveUser();
    const docs = this.getDocumentsForUser(u);
    return docs.reduce((sum, d) => {
      if (typeof d.sizeBytes === "number" && Number.isFinite(d.sizeBytes)) return sum + d.sizeBytes;
      // Fallback parse for legacy size strings like "1.4 MB" or "250 KB"
      const m = String(d.size || "").match(/([\d.]+)\s*(MB|KB|B)/i);
      if (!m) return sum;
      const val = parseFloat(m[1]) || 0;
      const unit = m[2].toUpperCase();
      if (unit === "MB") return sum + Math.round(val * 1024 * 1024);
      if (unit === "KB") return sum + Math.round(val * 1024);
      return sum + Math.round(val);
    }, 0);
  }

  async addDocument(doc) {
    if (!this.data.documents) this.data.documents = [];
    const activeUser = this.getActiveUser();
    const authUid = this.auth && this.auth.currentUser ? this.auth.currentUser.uid : null;
    const ownerId = (activeUser && activeUser.id) || doc.ownerId;
    if (!ownerId) return null;

    const sizeBytes = typeof doc.sizeBytes === "number" && Number.isFinite(doc.sizeBytes) ? doc.sizeBytes : 0;
    const maxBytes = this.getLockerMaxBytes();
    const usedBytes = this.getLockerUsageBytes(activeUser);
    if (usedBytes + sizeBytes > maxBytes) {
      throw new Error("LOCKER_QUOTA_EXCEEDED");
    }

    const docId = "doc-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
    const newDoc = {
      id: docId,
      issueDate: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      createdAtMs: Date.now(),
      verified: true,
      size: doc.size || "1 KB",
      sizeBytes,
      uploadedBy: activeUser ? activeUser.name : "Self",
      ownerId,
      ownerUid: authUid || undefined,
      ownerName: activeUser ? activeUser.name : (doc.ownerName || "Student"),
      isPrivateLocker: true,
      ...doc,
      ownerId,
      ownerUid: authUid || undefined
    };

    const cloudDoc = { ...newDoc };
    if (newDoc.fileDataUrl) {
      const assetId = "doc-" + docId;
      newDoc.assetId = assetId;
      cloudDoc.assetId = assetId;
      delete cloudDoc.fileDataUrl;

      // Always persist locally in IndexedDB so file never disappears on refresh/offline
      await this._assetStore.putLocal(`locker:${authUid || ownerId}:${assetId}`, newDoc.fileDataUrl, {
        fileName: newDoc.fileName || newDoc.title,
        mimeType: newDoc.mimeType || "application/octet-stream",
        size: newDoc.size,
        sizeBytes
      });

      const cld = await this.uploadToCloudinaryViaWorker(newDoc.fileDataUrl, {
        isPrivate: true,
        fileName: newDoc.fileName || newDoc.title
      });
      if (cld && cld.ok && cld.publicId) {
        newDoc.cloudinaryPublicId = cld.publicId;
        newDoc.cloudinaryResourceType = cld.resourceType || "raw";
        newDoc.cloudinaryVersion = cld.version || "";
        cloudDoc.cloudinaryPublicId = cld.publicId;
        cloudDoc.cloudinaryResourceType = cld.resourceType || "raw";
        cloudDoc.cloudinaryVersion = cld.version || "";
        if (authUid) {
          await this._assetStore.putLocal(`locker:${authUid}:${cld.publicId}`, newDoc.fileDataUrl, {
            fileName: newDoc.fileName || newDoc.title
          });
        }
      }

      // Always keep a permanent private RTDB backup (when under 4 MB) or when Cloudinary upload wasn't used
      if (authUid && (!cld || !cld.ok || newDoc.fileDataUrl.length < 4 * 1024 * 1024)) {
        await this.savePrivateLockerAsset(authUid, assetId, newDoc.fileDataUrl, {
          fileName: newDoc.fileName || newDoc.title,
          mimeType: newDoc.mimeType || "application/octet-stream",
          size: newDoc.size,
          sizeBytes
        });
      }
    }

    if (authUid) {
      newDoc._pendingCloudWrite = true;
    }
    this.data.documents.unshift(newDoc);
    if (authUid) {
      await this._writeCloud(`lockerPrivate/${this._encodePathSegment(authUid)}/documents/${this._encodePathSegment(docId)}`, cloudDoc, "set");
      delete newDoc._pendingCloudWrite;
    }

    this.persist();
    this.notify("document_added", newDoc);
    return newDoc;
  }

  deleteDocument(docId, user = null) {
    const activeUser = user || this.getActiveUser();
    if (!docId || !activeUser || !activeUser.id) return false;
    const list = Array.isArray(this.data.documents) ? this.data.documents : [];
    const idx = list.findIndex(d => d && d.id === docId);
    if (idx < 0) return false;
    const target = list[idx];
    if (target.ownerId !== activeUser.id) return false;

    const authUid = this.auth && this.auth.currentUser ? this.auth.currentUser.uid : null;
    if (target.ownerUid && authUid && target.ownerUid !== authUid) return false;

    list.splice(idx, 1);
    if (authUid) {
      this._writeCloud(`lockerPrivate/${this._encodePathSegment(authUid)}/documents/${this._encodePathSegment(docId)}`, null, "remove");
      if (target.assetId) {
        this.deletePrivateLockerAsset(authUid, target.assetId);
      }
      if (target.cloudinaryPublicId) {
        this.deleteFromCloudinaryViaWorker({
          publicId: target.cloudinaryPublicId,
          resourceType: target.cloudinaryResourceType || "raw",
          isPrivate: true
        });
      }
    }
    this.persist();
    this.notify("document_deleted", { id: docId });
    return true;
  }

  async getDocumentDataUrl(doc) {
    if (!doc) return null;
    const activeUser = this.getActiveUser();
    if (!activeUser) return null;
    const isOwner =
      (doc.ownerId && doc.ownerId === activeUser.id) ||
      (doc.ownerFirebaseUid && activeUser.firebaseUid && doc.ownerFirebaseUid === activeUser.firebaseUid) ||
      (doc.ownerEmail && activeUser.email && doc.ownerEmail.toLowerCase() === activeUser.email.toLowerCase());
    if (!isOwner) return null;
    const authUid = this.auth && this.auth.currentUser ? this.auth.currentUser.uid : null;
    if (doc.ownerUid && authUid && doc.ownerUid !== authUid) return null;

    if (doc.fileDataUrl) return doc.fileDataUrl;
    if (doc.cloudinaryPublicId) {
      const cldUrl = await this.fetchPrivateCloudinaryDataUrl(doc);
      if (cldUrl) {
        doc.fileDataUrl = cldUrl;
        return cldUrl;
      }
    }
    if (doc.assetId) {
      let url = null;
      if (doc.isPrivateLocker && authUid) {
        url = await this.getPrivateLockerAsset(authUid, doc.assetId);
      }
      if (!url && doc.ownerId) {
        url = await this._assetStore.getLocal(`locker:${doc.ownerId}:${doc.assetId}`);
      }
      if (!url) {
        url = await this.getAssetDataUrl(doc.assetId);
      }
      if (url) {
        doc.fileDataUrl = url;
        return url;
      }
    }
    return null;
  }

  // ==========================================
  // CLASSROOM COURSES, NOTES & SUBMISSIONS
  // ==========================================
  getCourses() {
    return this.data.courses || [];
  }

  getCourse(courseId) {
    return (this.data.courses || []).find(c => c.id === courseId);
  }

  submitTask(courseId, taskId, studentSubmission) {
    const course = this.getCourse(courseId);
    if (!course) return;
    const task = (course.tasks || []).find(t => t.id === taskId);
    if (!task) return;

    task.status = "submitted";
    task.submission = {
      date: new Date().toISOString(),
      ...studentSubmission
    };
    const subKey = this._encodePathSegment((this.currentUser && this.currentUser.id) || "student");
    if (!task.submissionsByUser) task.submissionsByUser = {};
    task.submissionsByUser[subKey] = task.submission;

    this._writeCloud(`collections/courses/${this._encodePathSegment(courseId)}/tasks/${this._encodePathSegment(taskId)}`, task, "set");
    this.persist();
    this.notify("task_submitted", { courseId, taskId });
  }

  addCourseAnnouncement(courseId, announcement) {
    const course = this.getCourse(courseId);
    if (!course) return null;
    if (!Array.isArray(course.announcements)) course.announcements = [];
    const newAnn = {
      id: "ann-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5),
      date: "Just now",
      createdAtMs: Date.now(),
      author: (this.currentUser && this.currentUser.name) || "Faculty",
      attachments: [],
      ...announcement
    };
    course.announcements.unshift(newAnn);
    this._writeCloud(`collections/courses/${this._encodePathSegment(courseId)}/announcements/${this._encodePathSegment(newAnn.id)}`, newAnn, "set");
    this.persist();
    this.notify("announcement_added", { courseId, announcement: newAnn });
    return newAnn;
  }

  addCourseTask(courseId, task) {
    const course = this.getCourse(courseId);
    if (!course) return null;
    if (!Array.isArray(course.tasks)) course.tasks = [];
    const newTask = {
      id: "tsk-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5),
      createdAtMs: Date.now(),
      status: "pending",
      ...task
    };
    course.tasks.unshift(newTask);
    this._writeCloud(`collections/courses/${this._encodePathSegment(courseId)}/tasks/${this._encodePathSegment(newTask.id)}`, newTask, "set");
    this.persist();
    this.notify("task_added", { courseId, task: newTask });
    return newTask;
  }

  addCourseNote(courseId, note) {
    const course = this.getCourse(courseId);
    if (!course) return null;
    if (!Array.isArray(course.notes)) course.notes = [];
    const noteId = note.id || ("note-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5));
    const newNote = {
      id: noteId,
      createdAtMs: Date.now(),
      downloads: 0,
      ...note
    };

    const cloudNote = { ...newNote };
    if (newNote.fileDataUrl) {
      const assetId = "note-" + courseId + "-" + noteId;
      newNote.assetId = assetId;
      cloudNote.assetId = assetId;
      delete cloudNote.fileDataUrl;
      this.saveAssetDataUrl(assetId, newNote.fileDataUrl, {
        fileName: newNote.fileName || newNote.title,
        mimeType: newNote.type === "PDF" ? "application/pdf" : "application/octet-stream",
        size: newNote.size
      });
    }

    course.notes.unshift(newNote);
    this._writeCloud(`collections/courses/${this._encodePathSegment(courseId)}/notes/${this._encodePathSegment(noteId)}`, cloudNote, "set");
    this.persist();
    this.notify("note_added", { courseId, note: newNote });
    return newNote;
  }

  updateCourseNoteContent(courseId, noteId, content, pdfExtracted = true) {
    const course = this.getCourse(courseId);
    if (!course || !Array.isArray(course.notes)) return;
    const note = course.notes.find(n => n.id === noteId);
    if (!note) return;
    note.content = content;
    note.pdfExtracted = pdfExtracted;
    this._writeCloud(
      `collections/courses/${this._encodePathSegment(courseId)}/notes/${this._encodePathSegment(noteId)}`,
      { content, pdfExtracted },
      "update"
    );
    this.persist();
  }

  incrementCourseNoteDownloads(courseId, noteIdx) {
    const course = this.getCourse(courseId);
    if (!course || !course.notes || !course.notes[noteIdx]) return null;
    const note = course.notes[noteIdx];
    note.downloads = (note.downloads || 0) + 1;
    if (note.id) {
      this._writeCloud(
        `collections/courses/${this._encodePathSegment(courseId)}/notes/${this._encodePathSegment(note.id)}`,
        { downloads: note.downloads },
        "update"
      );
    } else {
      this._writeCloud(`collections/courses/${this._encodePathSegment(courseId)}`, this._serializeCourseForRTDB(course), "set");
    }
    this.persist();
    return note;
  }

  async getCourseNoteDataUrl(note) {
    if (!note) return null;
    if (note.fileDataUrl) return note.fileDataUrl;
    if (note.assetId) {
      const url = await this.getAssetDataUrl(note.assetId);
      if (url) {
        note.fileDataUrl = url;
        return url;
      }
    }
    return null;
  }

  createClassroom(classroomData) {
    if (!this.data.courses) this.data.courses = [];

    const baseCode = (classroomData.code || ("CLS-" + Date.now().toString(36).toUpperCase())).replace(/\s+/g, "-");
    const duplicate = this.data.courses.some(c => c.id === baseCode);
    const courseId = duplicate ? `${baseCode}-${Date.now().toString(36).slice(-4).toUpperCase()}` : baseCode;
    const branchLabel = classroomData.branch || "ALL";
    const yearLabel = classroomData.year || "All Years";
    const annId = "ann-" + Date.now().toString(36);

    const newCourse = {
      id: courseId,
      code: classroomData.code || courseId,
      title: classroomData.name,
      branch: branchLabel === "ALL" ? "CS" : branchLabel,
      targetBranch: branchLabel,
      year: yearLabel,
      section: classroomData.section || "Section-A",
      instructor: classroomData.createdByName,
      createdBy: classroomData.createdBy,
      createdByEmail: (this.currentUser && this.currentUser.email) || classroomData.createdByEmail || "",
      createdAtMs: Date.now(),
      credits: 4,
      semester: yearLabel,
      color: "from-indigo-600 to-blue-700",
      venue: classroomData.venue || "LHC / Online Classroom",
      description: classroomData.description || "",
      enrolledStudentIds: [],
      syllabus: [
        { unit: "Unit 1: Course Introduction", topics: classroomData.description || `Core foundations for ${classroomData.name}` }
      ],
      announcements: [
        {
          id: annId,
          author: classroomData.createdByName,
          date: "Just now",
          createdAtMs: Date.now(),
          content: `Welcome to ${classroomData.name} (${branchLabel} • ${yearLabel}). Join requests have been sent to all registered students.`
        }
      ],
      tasks: [],
      notes: []
    };

    this.data.courses.unshift(newCourse);
    this._writeCloud(`collections/courses/${this._encodePathSegment(newCourse.id)}`, this._serializeCourseForRTDB(newCourse), "set");

    const registeredStudents = (this.data.users || []).filter(u => u.role === "student");
    registeredStudents.forEach(s => {
      const notif = {
        id: "notif-cls-" + Date.now().toString(36) + "-" + s.id,
        timestamp: Date.now(),
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        read: false,
        targetUserId: s.id,
        role: "student",
        type: "classroom_invite",
        inviteStatus: "pending",
        icon: "fa-graduation-cap",
        title: `Classroom Join Request: ${classroomData.name}`,
        desc: `${classroomData.createdByName} invited students (${branchLabel} • ${yearLabel}) to join "${classroomData.name}".`,
        classroomId: newCourse.id,
        targetBranch: branchLabel,
        targetYear: yearLabel
      };
      if (!this.data.notifications) this.data.notifications = [];
      this.data.notifications.unshift(notif);
      this._writeCloud(`collections/notifications/${this._encodePathSegment(notif.id)}`, notif, "set");
    });

    this.persist();
    this.notify("classroom_created", newCourse);
    return newCourse;
  }

  respondToClassroomInvite(notifId, accept = true) {
    const notif = (this.data.notifications || []).find(n => n.id === notifId);
    if (!notif) return null;

    notif.read = true;
    notif.inviteStatus = accept ? "accepted" : "declined";
    this._writeCloud(`collections/notifications/${this._encodePathSegment(notif.id)}`, {
      read: true,
      inviteStatus: notif.inviteStatus
    }, "update");

    const course = this.getCourse(notif.classroomId);
    if (course && accept && this.currentUser) {
      if (!course.enrolledStudentIds) course.enrolledStudentIds = [];
      if (!course.enrolledStudentIds.includes(this.currentUser.id)) {
        course.enrolledStudentIds.push(this.currentUser.id);
      }
      this._writeCloud(
        `collections/courses/${this._encodePathSegment(course.id)}/enrolledStudentIds/${this._encodePathSegment(this.currentUser.id)}`,
        true,
        "set"
      );

      if (!this.currentUser.activeCourses) this.currentUser.activeCourses = [];
      if (!this.currentUser.activeCourses.includes(course.id)) {
        this.currentUser.activeCourses.push(course.id);
      }
      this.updateUserProfile({ activeCourses: this.currentUser.activeCourses });
    }

    this.persist();
    return course;
  }

  getClassrooms() {
    return this.data.courses || [];
  }

  // ==========================================
  // NOTIFICATIONS
  // ==========================================
  getNotifications() {
    return this.data.notifications || [];
  }

  _triggerMarketplacePhonePopups() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const user = this.getActiveUser();
    if (!user) return;
    const mine = this.getNotificationsForUser(user);
    if (!this._seenNotifIds) {
      this._seenNotifIds = new Set(mine.map(n => n && n.id).filter(Boolean));
      return;
    }
    const freshMarketplace = mine.filter(n => {
      if (!n || !n.id || this._seenNotifIds.has(n.id)) return false;
      this._seenNotifIds.add(n.id);
      if (n.read) return false;
      const isMkt = n.action === "open_marketplace_chat" ||
        /^(?:New Marketplace Message from|Call Request from|Call Request Approved by)\s+/i.test(String(n.title || ""));
      return isMkt;
    });
    if (!freshMarketplace.length || Notification.permission !== "granted") return;
    freshMarketplace.forEach(n => {
      const opts = {
        body: n.desc || "Tap to open Marketplace chat",
        icon: "assets/icon-192.png",
        badge: "assets/icon-192.png",
        tag: n.id
      };
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready.then(reg => reg.showNotification(n.title || "Campus Sathi", opts)).catch(() => {});
      } else {
        try { new Notification(n.title || "Campus Sathi", opts); } catch (_) {}
      }
    });
  }

  async loadMoreMarketplaceItems() {
    if (!this.rtdb) return false;
    const list = Array.isArray(this.data.marketplace) ? this.data.marketplace : [];
    if (!list.length) return false;
    const oldest = list.reduce((min, i) => Math.min(min, Number(i && i.createdAtMs) || Date.now()), Date.now());
    try {
      const snap = await this.rtdb
        .ref("collections/marketplace")
        .orderByChild("createdAtMs")
        .endBefore(oldest)
        .limitToLast(20)
        .once("value");
      const val = snap.val();
      if (!val) {
        this._hasMoreMarketplace = false;
        return false;
      }
      const older = this._mapToSortedArray(val, "createdAtMs", true);
      const existingIds = new Set(list.map(i => i && i.id));
      const added = older.filter(i => i && !existingIds.has(i.id));
      this.data.marketplace = [...list, ...added];
      this._hasMoreMarketplace = older.length >= 20;
      this.notifyAll();
      return added.length > 0;
    } catch (_) {
      return false;
    }
  }

  getNotificationsForUser(user) {
    if (!user) return [];
    const sampleNotifIds = new Set(["notif-01", "notif-02", "notif-03", "notif-04", "notif-05"]);
    const list = (this.data.notifications || []).filter(n => n && !sampleNotifIds.has(n.id));
    const userHostel = (user.hostel || "").trim().toLowerCase();
    return list.filter(n => {
      if (n.excludeUserId && n.excludeUserId === user.id) return false;
      if (n.targetHostel) {
        return user.role === "student" && userHostel && n.targetHostel.trim().toLowerCase() === userHostel;
      }
      if (n.targetUserId && n.targetUserId === user.id) return true;
      if (n.targetFacultyEmail && user.email && n.targetFacultyEmail.toLowerCase() === user.email.toLowerCase()) return true;
      if (n.targetUserName && user.name && n.targetUserName.trim().toLowerCase() === user.name.trim().toLowerCase()) return true;
      if (!n.targetUserId && !n.targetUserName && !n.targetFacultyEmail && !n.targetHostel && (n.role === "all" || n.role === user.role)) return true;
      return false;
    });
  }

  addNotification(notif) {
    if (!this.data.notifications) this.data.notifications = [];
    const now = new Date();
    const liveDateTime = `${now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}, ${now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}`;
    const newNotif = {
      id: "notif-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6),
      timestamp: Date.now(),
      time: liveDateTime,
      read: false,
      icon: notif.icon || "fa-bell",
      type: notif.type || "info",
      ...notif
    };
    this.data.notifications.unshift(newNotif);
    this._writeCloud(`collections/notifications/${this._encodePathSegment(newNotif.id)}`, newNotif, "set");
    this.persist();
    this.notify("notification_added", newNotif);
    return newNotif;
  }

  markNotificationRead(id) {
    const n = (this.data.notifications || []).find(x => x.id === id);
    if (n) {
      n.read = true;
      this._writeCloud(`collections/notifications/${this._encodePathSegment(id)}`, { read: true }, "update");
      this.persist();
    }
  }

  markAllNotificationsRead(user) {
    const mine = this.getNotificationsForUser(user);
    const updates = {};
    mine.forEach(n => {
      if (!n.read) {
        n.read = true;
        if (n.id) {
          updates[`${this._encodePathSegment(n.id)}/read`] = true;
        }
      }
    });
    if (Object.keys(updates).length > 0) {
      this._updateCloudMultiPath("collections/notifications", updates);
    }
    this.persist();
  }

  // ==========================================
  // FACULTY APPOINTMENTS
  // ==========================================
  getAllFaculties() {
    const userFaculties = (this.data.users || []).filter(u => u && u.role === "faculty");
    const byKey = new Map();

    userFaculties.forEach(u => {
      const key = (u.id || u.email || u.name || "").toLowerCase();
      if (!key) return;
      byKey.set(key, {
        id: u.id,
        name: u.name || (u.email ? u.email.split("@")[0] : "Faculty"),
        designation: u.designation || "Faculty",
        email: u.email || "",
        cabin: u.cabin || "CE Dept",
        department: u.department || "Computer Engineering",
        specialization: u.specialization || (Array.isArray(u.coursesTaught) && u.coursesTaught.length ? u.coursesTaught.join(", ") : "Computer Engineering"),
        officeHours: u.officeHours || "",
        avatar: u.avatar || ""
      });
    });

    return Array.from(byKey.values());
  }

  getAppointments() {
    return this.data.appointments || [];
  }

  requestAppointment(payload) {
    if (!Array.isArray(this.data.appointments)) this.data.appointments = [];
    const newApt = {
      id: "APT-" + new Date().getFullYear() + "-" + Date.now().toString(36).toUpperCase() + "-" + Math.floor(100 + Math.random() * 900),
      status: "Pending",
      meetingTime: "",
      facultyNote: "",
      createdAt: new Date().toISOString(),
      createdAtMs: Date.now(),
      ...payload
    };
    this.data.appointments.unshift(newApt);
    this._writeCloud(`collections/appointments/${this._encodePathSegment(newApt.id)}`, newApt, "set");

    const matchedFaculty = (this.data.users || []).find(u =>
      u.role === "faculty" &&
      ((payload.facultyEmail && u.email && u.email.toLowerCase() === payload.facultyEmail.toLowerCase()) ||
       (payload.facultyName && u.name && u.name.toLowerCase() === payload.facultyName.toLowerCase()))
    );

    this.addNotification({
      role: "faculty",
      targetUserId: matchedFaculty ? matchedFaculty.id : undefined,
      targetUserName: payload.facultyName || "",
      targetFacultyEmail: payload.facultyEmail || "",
      title: `New Appointment Request from ${payload.studentName}`,
      desc: `${payload.studentName} (${payload.studentRollNo || payload.studentBranch || "Student"}) requested an appointment on ${payload.requestedDate} for: ${payload.purpose}`,
      icon: "fa-calendar-plus",
      type: "academic",
      action: "open_appointments"
    });

    this.persist();
    this.notify("appointment_updated", newApt);
    return newApt;
  }

  respondToAppointment(appointmentId, status, meetingTime = "", facultyNote = "") {
    if (!Array.isArray(this.data.appointments)) return null;
    const apt = this.data.appointments.find(a => a.id === appointmentId);
    if (!apt) return null;

    apt.status = status;
    apt.meetingTime = status === "Approved" ? (meetingTime || "Confirmed") : "";
    apt.facultyNote = facultyNote || "";
    apt.respondedAt = new Date().toISOString();

    this._writeCloud(`collections/appointments/${this._encodePathSegment(apt.id)}`, {
      status: apt.status,
      meetingTime: apt.meetingTime,
      facultyNote: apt.facultyNote,
      respondedAt: apt.respondedAt
    }, "update");

    this.addNotification({
      role: "student",
      targetUserId: apt.studentId,
      targetUserName: apt.studentName,
      title: `Appointment ${status}: ${apt.facultyName}`,
      desc: status === "Approved"
        ? `Your appointment on ${apt.requestedDate} is approved for ${apt.meetingTime}${apt.facultyCabin ? ` (${apt.facultyCabin})` : ""}.${facultyNote ? " Note: " + facultyNote : ""}`
        : `Your appointment request for ${apt.requestedDate} was declined.${facultyNote ? " Reason: " + facultyNote : ""}`,
      icon: status === "Approved" ? "fa-calendar-check" : "fa-calendar-times",
      type: status === "Approved" ? "info" : "urgent",
      action: "open_appointments"
    });

    this.persist();
    this.notify("appointment_updated", apt);
    return apt;
  }

  // ==========================================
  // MEDICAL / HEALTH CENTRE APPOINTMENTS
  // ==========================================
  getMedicalSlots() {
    const slots = [];
    const fmt = (totalMins) => {
      const h24 = Math.floor(totalMins / 60);
      const m = totalMins % 60;
      const ampm = h24 >= 12 ? "PM" : "AM";
      const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
      return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;
    };
    let slotNum = 1;
    for (let startMin = 9 * 60; startMin < 18 * 60; startMin += 15) {
      const endMin = startMin + 15;
      slots.push({
        slotNumber: slotNum,
        id: `SLOT-${String(slotNum).padStart(2, "0")}`,
        startTime: fmt(startMin),
        endTime: fmt(endMin),
        label: `${fmt(startMin)} – ${fmt(endMin)}`
      });
      slotNum++;
    }
    return slots;
  }

  getNext3MedicalDays() {
    const days = [];
    const now = new Date();
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    for (let offset = 0; offset < 3; offset++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      const dateStr = `${yyyy}-${mm}-${dd}`;
      const prefix = offset === 0 ? "Today" : offset === 1 ? "Tomorrow" : weekdays[d.getDay()];
      days.push({
        offset,
        dateStr,
        label: `${prefix} (${months[d.getMonth()]} ${d.getDate()})`,
        shortLabel: `${prefix}, ${months[d.getMonth()]} ${d.getDate()}`
      });
    }
    return days;
  }

  getMedicalAppointments() {
    return this.data.medicalAppointments || [];
  }

  getMedicalBlockedSlots() {
    return this.data.medicalBlockedSlots || [];
  }

  bookMedicalAppointment({ date, slotId, patient, reason, urgency }) {
    const validDays = this.getNext3MedicalDays().map(d => d.dateStr);
    if (!validDays.includes(date)) {
      return { ok: false, error: "Appointments can only be booked for the next 3 days." };
    }
    const slot = this.getMedicalSlots().find(s => s.id === slotId);
    if (!slot) {
      return { ok: false, error: "Invalid time slot selected." };
    }
    if (!Array.isArray(this.data.medicalAppointments)) this.data.medicalAppointments = [];
    if (!Array.isArray(this.data.medicalBlockedSlots)) this.data.medicalBlockedSlots = [];

    const alreadyBooked = this.data.medicalAppointments.some(
      a => a.date === date && a.slotId === slotId && a.status !== "Cancelled"
    );
    if (alreadyBooked) {
      return { ok: false, error: "This slot has already been booked. Please choose another slot." };
    }

    const isBlocked = this.data.medicalBlockedSlots.some(
      b => b.date === date && b.slotId === slotId
    );
    if (isBlocked) {
      return { ok: false, error: "This slot is currently blocked by the Health Centre." };
    }

    const newApt = {
      id: "MED-" + Date.now().toString(36).toUpperCase() + "-" + Math.floor(100 + Math.random() * 900),
      date,
      slotId: slot.id,
      slotNumber: slot.slotNumber,
      slotLabel: slot.label,
      patientId: (patient && patient.id) || "",
      patientName: (patient && patient.name) || "Student",
      patientRollNo: (patient && patient.rollNo) || "",
      patientEmail: (patient && patient.email) || "",
      patientPhone: (patient && patient.phone) || "",
      patientRole: (patient && patient.role) || "student",
      reason: (reason || "").trim() || "General Consultation",
      urgency: urgency || "Normal",
      status: "Booked",
      doctorNotes: "",
      prescription: "",
      createdAt: new Date().toISOString(),
      createdAtMs: Date.now()
    };

    this.data.medicalAppointments.unshift(newApt);
    this._writeCloud(`collections/medicalAppointments/${this._encodePathSegment(newApt.id)}`, newApt, "set");
    this.addNotification({
      role: "hospital",
      title: `New Health Centre Slot Booked (Slot ${slot.slotNumber})`,
      desc: `${newApt.patientName} booked ${slot.label} on ${date} (${newApt.reason}).`,
      icon: "fa-hospital-user",
      type: newApt.urgency === "Urgent" ? "urgent" : "info",
      action: "open_hospital_slots"
    });
    this.persist();
    return { ok: true, appointment: newApt };
  }

  updateMedicalAppointmentStatus(aptId, status, doctorNotes = "", prescription = "") {
    if (!Array.isArray(this.data.medicalAppointments)) return null;
    const apt = this.data.medicalAppointments.find(a => a.id === aptId);
    if (!apt) return null;

    apt.status = status;
    if (doctorNotes !== undefined && doctorNotes !== null && String(doctorNotes).trim() !== "") {
      apt.doctorNotes = String(doctorNotes).trim();
    }
    if (prescription !== undefined && prescription !== null && String(prescription).trim() !== "") {
      apt.prescription = String(prescription).trim();
    }
    apt.updatedAt = new Date().toISOString();

    this._writeCloud(`collections/medicalAppointments/${this._encodePathSegment(apt.id)}`, {
      status: apt.status,
      doctorNotes: apt.doctorNotes || "",
      prescription: apt.prescription || "",
      updatedAt: apt.updatedAt
    }, "update");

    if (apt.patientId) {
      this.addNotification({
        targetUserId: apt.patientId,
        role: apt.patientRole || "student",
        title: `Health Centre Appointment ${status}`,
        desc: `Your Slot ${apt.slotNumber} (${apt.slotLabel} on ${apt.date}) is marked as ${status}.${apt.prescription ? " Prescription added." : ""}`,
        icon: "fa-notes-medical",
        type: status === "Cancelled" ? "urgent" : "info"
      });
    }
    this.persist();
    return apt;
  }

  saveMedicalPrescription(aptId, prescription, doctorNotes = "") {
    if (!Array.isArray(this.data.medicalAppointments)) return null;
    const apt = this.data.medicalAppointments.find(a => a.id === aptId);
    if (!apt) return null;

    apt.prescription = String(prescription || "").trim();
    if (doctorNotes !== undefined && doctorNotes !== null && String(doctorNotes).trim() !== "") {
      apt.doctorNotes = String(doctorNotes).trim();
    }
    apt.prescriptionUpdatedAt = new Date().toISOString();

    this._writeCloud(`collections/medicalAppointments/${this._encodePathSegment(apt.id)}`, {
      prescription: apt.prescription,
      doctorNotes: apt.doctorNotes || "",
      prescriptionUpdatedAt: apt.prescriptionUpdatedAt
    }, "update");

    if (apt.patientId) {
      this.addNotification({
        targetUserId: apt.patientId,
        role: apt.patientRole || "student",
        title: `Prescription Added — Health Centre`,
        desc: `Doctor added a prescription for your appointment on ${apt.date} (${apt.slotLabel}). Check Medical / Health Centre history.`,
        icon: "fa-prescription-bottle-alt",
        type: "info"
      });
    }
    this.persist();
    return apt;
  }

  toggleMedicalBlockedSlot(date, slotId) {
    if (!Array.isArray(this.data.medicalBlockedSlots)) this.data.medicalBlockedSlots = [];
    const idx = this.data.medicalBlockedSlots.findIndex(b => b.date === date && b.slotId === slotId);
    const key = this._encodePathSegment(`${date}__${slotId}`);
    if (idx >= 0) {
      this.data.medicalBlockedSlots.splice(idx, 1);
      this._writeCloud(`collections/medicalBlockedSlots/${key}`, null, "remove");
    } else {
      const booked = (this.data.medicalAppointments || []).some(
        a => a.date === date && a.slotId === slotId && a.status !== "Cancelled"
      );
      if (booked) return { ok: false, error: "Cannot block an already booked slot." };
      const rec = { date, slotId };
      this.data.medicalBlockedSlots.push(rec);
      this._writeCloud(`collections/medicalBlockedSlots/${key}`, rec, "set");
    }
    this.persist();
    return { ok: true };
  }

  triggerMedicalEmergency({ user, location, details }) {
    if (!Array.isArray(this.data.medicalAppointments)) this.data.medicalAppointments = [];
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const emergencyRecord = {
      id: "EMG-" + Date.now().toString(36).toUpperCase(),
      date: `${yyyy}-${mm}-${dd}`,
      slotId: "EMERGENCY-24X7",
      slotNumber: 0,
      slotLabel: "24/7 Emergency (First Aid / Ambulance)",
      patientId: (user && user.id) || "",
      patientName: (user && user.name) || "Campus User",
      patientRollNo: (user && user.rollNo) || "",
      patientEmail: (user && user.email) || "",
      patientPhone: (user && user.phone) || "",
      patientRole: (user && user.role) || "student",
      reason: `EMERGENCY (${location || "Campus"}): ${details || "Immediate First Aid / Ambulance requested"}`,
      urgency: "Emergency",
      status: "Emergency Alert",
      doctorNotes: "",
      createdAt: now.toISOString(),
      createdAtMs: Date.now()
    };
    this.data.medicalAppointments.unshift(emergencyRecord);
    this._writeCloud(`collections/medicalAppointments/${this._encodePathSegment(emergencyRecord.id)}`, emergencyRecord, "set");
    this.addNotification({
      role: "hospital",
      title: `🚨 24/7 EMERGENCY ALERT — ${emergencyRecord.patientName}`,
      desc: `Location: ${location || "Campus"} • ${details || "First Aid / Ambulance requested immediately!"}`,
      icon: "fa-ambulance",
      type: "urgent",
      action: "open_hospital_history"
    });
    this.persist();
    return emergencyRecord;
  }

  // ==========================================
  // EMERGENCY SOS ALARM
  // ==========================================
  getSosAlerts() {
    return this.data.sosAlerts || [];
  }

  triggerAdminSOS({ user, location, details, lat = null, lng = null, accuracy = null, mapUrl = "" }) {
    if (!Array.isArray(this.data.sosAlerts)) this.data.sosAlerts = [];
    const alert = {
      id: "SOS-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 5).toUpperCase(),
      senderId: (user && user.id) || "",
      senderName: (user && user.name) || "Campus User",
      senderRole: (user && user.role) || "student",
      senderRollNo: (user && user.rollNo) || "",
      senderPhone: (user && user.phone) || "",
      senderEmail: (user && user.email) || "",
      location: (location || "").trim() || "NIT Kurukshetra Campus",
      lat,
      lng,
      accuracy,
      mapUrl: mapUrl || (lat !== null && lng !== null ? `https://www.google.com/maps?q=${lat},${lng}` : ""),
      details: (details || "").trim() || "One-click SOS Emergency Alarm triggered.",
      status: "Active",
      createdAt: new Date().toISOString(),
      createdAtMs: Date.now()
    };
    this.data.sosAlerts.unshift(alert);
    this._writeCloud(`collections/sosAlerts/${this._encodePathSegment(alert.id)}`, alert, "set");
    this.addNotification({
      role: "college_admin",
      title: `🚨 EMERGENCY SOS ALARM — ${alert.senderName}`,
      desc: `Location: ${alert.location}`,
      icon: "fa-exclamation-triangle",
      type: "urgent"
    });
    this.persist();
    return alert;
  }

  resolveSosAlert(sosId) {
    if (!Array.isArray(this.data.sosAlerts)) return null;
    const alert = this.data.sosAlerts.find(a => a.id === sosId);
    if (!alert) return null;
    alert.status = "Resolved";
    alert.resolvedAt = new Date().toISOString();
    this._writeCloud(`collections/sosAlerts/${this._encodePathSegment(sosId)}`, {
      status: "Resolved",
      resolvedAt: alert.resolvedAt
    }, "update");
    this.persist();
    return alert;
  }

  resetToDefault() {
    localStorage.removeItem(this.storageKey);
    this.data = this._cloneDefaults();
    this.data.courses = [];
    this.data.appointments = [];
    this.data.medicalAppointments = [];
    this.data.medicalBlockedSlots = [];
    this.data.sosAlerts = [];
    this.persist();
    if (this.rtdb && this.auth && this.auth.currentUser) {
      this._rtdbSyncStarted = false;
      this.startRealtimeDatabaseSync();
    }
  }
}

// Global store instance
window.campusDB = new CampusFirebaseStore();
