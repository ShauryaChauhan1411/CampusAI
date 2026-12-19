/**
 * NIT Kurukshetra Intelligent AI Engine — KuruBot v2.0
 * Powered by Google Gemini API
 * Features:
 *  - Real-time streaming responses (token by token)
 *  - Multi-turn conversation history
 *  - Deep NIT KKR campus knowledge + site navigation context
 *  - Markdown rendering in responses
 */

const DEFAULT_GEMINI_API_KEY = (window.NITKKR_SECRETS && window.NITKKR_SECRETS.GEMINI_API_KEY) || "";
const GEMINI_PROXY_URL = (window.NITKKR_SECRETS && window.NITKKR_SECRETS.GEMINI_PROXY_URL) || "";

class CampusAIEngine {
  constructor(db) {
    this.db = db;
    this.geminiApiKey = localStorage.getItem("nitkkr_gemini_api_key") || DEFAULT_GEMINI_API_KEY;
    this.geminiModel = localStorage.getItem("nitkkr_gemini_model") || "gemini-3.5-flash-lite";
    this.lastResponseMs = null;
    this._pyqPdfCache = {};
    this._activePYQContext = null;
  }

  setModel(model) {
    const allowed = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];
    this.geminiModel = allowed.includes(model) ? model : "gemini-3.5-flash-lite";
    localStorage.setItem("nitkkr_gemini_model", this.geminiModel);
    return this.geminiModel;
  }

  getModel() {
    return this.geminiModel || "gemini-3.5-flash-lite";
  }

  getModelLabel() {
    return this.geminiModel === "gemini-3.5-flash-lite"
      ? "Gemini 3.5 Flash-Lite (Ultra Fast)"
      : "Gemini 3.8 Flash (Fast Thinking)";
  }

  _getActiveUserId() {
    const u = this.db && this.db.getActiveUser ? this.db.getActiveUser() : null;
    return (u && u.id) ? String(u.id) : "guest";
  }

  getCustomApiKey() {
    const uid = this._getActiveUserId();
    const perUserLocal = (localStorage.getItem(`nitkkr_gemini_api_key_${uid}`) || "").trim();
    const legacyLocal = (localStorage.getItem("nitkkr_gemini_api_key") || "").trim();
    return perUserLocal || legacyLocal || "";
  }

  hasCustomApiKey() {
    return Boolean(this.getCustomApiKey());
  }

  setApiKey(key) {
    const clean = (key || "").trim();
    const uid = this._getActiveUserId();
    this.geminiApiKey = clean || DEFAULT_GEMINI_API_KEY;
    if (clean) {
      localStorage.setItem(`nitkkr_gemini_api_key_${uid}`, clean);
      localStorage.setItem("nitkkr_gemini_api_key", clean);
    } else {
      localStorage.removeItem(`nitkkr_gemini_api_key_${uid}`);
      localStorage.removeItem("nitkkr_gemini_api_key");
    }
    return true;
  }

  getApiKey() {
    return this.getCustomApiKey() || DEFAULT_GEMINI_API_KEY;
  }

  hasApiKey() {
    return Boolean(this.getApiKey() || GEMINI_PROXY_URL);
  }

  _getGeminiEndpoint(model, isStream) {
    const customKey = this.getCustomApiKey();
    if (!customKey && GEMINI_PROXY_URL) {
      const base = GEMINI_PROXY_URL.replace(/\/+$/, "");
      return isStream
        ? `${base}/v1beta/models/${model}:streamGenerateContent?alt=sse`
        : `${base}/v1beta/models/${model}:generateContent`;
    }
    const key = customKey || DEFAULT_GEMINI_API_KEY;
    if (!key) return null;
    return isStream
      ? `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${key}`
      : `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
  }

  _getTodayDateKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  getFreePromptLimit() {
    return 20;
  }

  getFreePromptsUsed() {
    const uid = this._getActiveUserId();
    const today = this._getTodayDateKey();

    const localDate = localStorage.getItem(`nitkkr_kurubot_prompts_date_${uid}`) || "";
    let localCount = 0;
    if (localDate === today) {
      localCount = Number(localStorage.getItem(`nitkkr_kurubot_prompts_${uid}`) || 0) || 0;
    } else {
      localStorage.setItem(`nitkkr_kurubot_prompts_date_${uid}`, today);
      localStorage.setItem(`nitkkr_kurubot_prompts_${uid}`, "0");
    }

    const cloudDate = (this.db && this.db.data && typeof this.db.data.kurubotPromptsDate === "string")
      ? this.db.data.kurubotPromptsDate
      : "";
    const cloudCount = (cloudDate === today && this.db && this.db.data && typeof this.db.data.kurubotPromptsUsed === "number")
      ? this.db.data.kurubotPromptsUsed
      : 0;

    return Math.max(localCount, cloudCount);
  }

  getFreePromptsRemaining() {
    return Math.max(0, this.getFreePromptLimit() - this.getFreePromptsUsed());
  }

  incrementFreePromptCount() {
    if (this.hasCustomApiKey()) return;
    const uid = this._getActiveUserId();
    const today = this._getTodayDateKey();
    const next = this.getFreePromptsUsed() + 1;
    localStorage.setItem(`nitkkr_kurubot_prompts_date_${uid}`, today);
    localStorage.setItem(`nitkkr_kurubot_prompts_${uid}`, String(next));
    if (this.db && typeof this.db.saveUserState === "function") {
      this.db.saveUserState({ kurubotPromptsUsed: next, kurubotPromptsDate: today });
    }
  }

  /**
   * Return optimal low-latency thinkingConfig for the selected Gemini model
   */
  _getGenerationConfig(model, includeThinking = true) {
    const config = {
      temperature: 0.7,
      maxOutputTokens: 8192,
      topP: 0.95,
      topK: 40
    };
    if (includeThinking && (model.startsWith("gemini-3") || model.startsWith("gemini-4"))) {
      // gemini-3.8-flash supports low/medium/high (minimal causes 400); flash-lite supports minimal
      config.thinkingConfig = {
        thinkingLevel: model.includes("lite") ? "minimal" : "low",
        includeThoughts: false
      };
    }
    return config;
  }

  /**
   * Build a comprehensive system prompt with full active-user profile,
   * class timetable, exam datesheet, all classrooms + uploaded notes/files/tasks,
   * locker documents, appointments, notices, and mess menu.
   */
  buildSystemPrompt(userQuery = "") {
    const user = this.db.getActiveUser() || { id: "guest", role: "student", name: "Guest" };
    const role = user.role || "student";
    const courses = this.db.getCourses ? this.db.getCourses() : (this.db.data.courses || []);
    const notices = this.db.getNotices ? this.db.getNotices() : (this.db.data.notices || []);
    const datesheet = this.db.data.datesheet || [];
    const docs = this.db.getDocuments ? this.db.getDocuments() : (this.db.data.documents || []);
    const appointments = (this.db.getAppointments ? this.db.getAppointments() : (this.db.data.appointments || [])).filter(a =>
      role === "faculty"
        ? ((a.facultyEmail && user.email && a.facultyEmail.toLowerCase() === user.email.toLowerCase()) ||
           (a.facultyName && user.name && a.facultyName.toLowerCase() === user.name.toLowerCase()))
        : a.studentId === user.id
    );

    // 1. Classrooms & ALL uploaded materials / notes / tasks / syllabus
    const relevantCourses = role === "faculty"
      ? courses.filter(c =>
          (c.createdBy && c.createdBy === user.id) ||
          (c.createdByEmail && user.email && c.createdByEmail.toLowerCase() === user.email.toLowerCase()) ||
          (!c.createdBy && c.instructor && user.name && c.instructor.toLowerCase() === user.name.toLowerCase())
        )
      : courses;

    const classroomDetails = relevantCourses.length
      ? relevantCourses.map(c => {
          const notesList = (c.notes || []).map(n =>
            `    - Note/File: "${n.title}" (${n.type || 'PDF'}, ${n.size || 'N/A'})${n.description ? ` — ${n.description}` : ''}${n.content ? `\n      Full File Content:\n${String(n.content).slice(0, 20000)}` : ''}`
          ).join("\n");
          const tasksList = (c.tasks || []).map(t =>
            `    - Task/Assignment: "${t.title}" | Due: ${t.deadline || 'TBD'} | Marks: ${t.maxMarks || 'N/A'} | Status: ${t.status || 'pending'}${t.description ? ` — ${t.description}` : ''}`
          ).join("\n");
          const annsList = (c.announcements || []).slice(0, 5).map(a =>
            `    - Announcement (${a.date || 'Recent'} by ${a.author || c.instructor}): ${a.content}`
          ).join("\n");
          const sylList = (c.syllabus || []).map(s =>
            `    - ${s.unit}: ${s.topics}`
          ).join("\n");
          return [
            `  • [${c.branch || 'CS'} ${c.section || ''}] ${c.code}: ${c.title} (Instructor: ${c.instructor || 'Faculty'}, Venue: ${c.venue || 'LHC'})`,
            sylList ? `   Syllabus:\n${sylList}` : '',
            notesList ? `   Uploaded Notes & Files:\n${notesList}` : '   Uploaded Notes & Files: None yet',
            tasksList ? `   Tasks:\n${tasksList}` : '',
            annsList ? `   Recent Announcements:\n${annsList}` : ''
          ].filter(Boolean).join("\n");
        }).join("\n\n")
      : "  None created/joined yet.";

    // 2. Class Timetable / Schedule
    let timetableText = "Not available.";
    if (role === "student") {
      const branch = user.branch || "CS";
      const sec = user.section || "Section-A";
      const dept = (this.db.data.departmentTimetables || {})[branch];
      const secObj = dept && dept.sections ? (dept.sections[sec] || Object.values(dept.sections)[0]) : null;
      if (secObj && typeof secObj === "object") {
        const dayEntries = Array.isArray(secObj.schedule)
          ? secObj.schedule.map(d => [d.day, d.slots || []])
          : Object.entries(secObj).filter(([, slots]) => Array.isArray(slots));
        if (dayEntries.length) {
          timetableText = dayEntries.map(([day, slots]) =>
            `  • ${day}: ` + slots.map(s => `${s.time} ${s.subject} (${s.venue || s.room || ''} ${s.faculty || ''})`).join(" | ")
          ).join("\n");
        }
      }
    } else if (role === "faculty") {
      const facTt = (this.db.data.facultyTimetables || {})[user.name];
      if (facTt && Array.isArray(facTt.weeklySchedule)) {
        timetableText = facTt.weeklySchedule.map(d =>
          `  • ${d.day}: ` + (d.slots || []).map(s => `${s.time} ${s.subject} [${s.branch || ''}] (${s.room || ''})`).join(" | ")
        ).join("\n");
      }
    }

    // 3. Full Exam Datesheet
    const branchDatesheet = datesheet.filter(d => !user.branch || !d.branch || d.branch === user.branch || d.branch === "ALL");
    const datesheetText = (branchDatesheet.length ? branchDatesheet : datesheet).map(d =>
      `  • ${d.date} (${d.time || '09:30 AM'}): ${d.code || ''} ${d.subject} — Room: ${d.room || 'TBD'}${d.isTomorrow ? ' [TOMORROW]' : ''}`
    ).join("\n") || "  No exams listed.";

    // 4. Locker Documents, Appointments & Notices
    const docsText = docs.slice(0, 15).map(d => `  • ${d.title} [${d.category}] (${d.fileType || 'PDF'}, ${d.issueDate || ''})`).join("\n") || "  None";
    const aptsText = appointments.slice(0, 10).map(a =>
      `  • ${role === 'faculty' ? a.studentName : a.facultyName} on ${a.requestedDate} — Status: ${a.status}${a.meetingTime ? ` at ${a.meetingTime}` : ''} (${a.purpose})`
    ).join("\n") || "  None";
    const noticesText = notices.slice(0, 8).map(n =>
      `  • [${n.urgencyBadge || 'INFO'}] ${n.title} (${n.date || ''}): ${n.content || ''}`
    ).join("\n") || "  None";

    // 5. Live Campus Marketplace & Lost/Found Listings
    const marketplace = (this.db.getMarketplace ? this.db.getMarketplace("all") : (this.db.data.marketplace || [])) || [];
    const marketplaceText = marketplace.slice(0, 40).map(item => {
      const typeLabel = (item.type || "sell").toUpperCase();
      const priceLabel = item.price ? `₹${item.price}` : "Free/Negotiable";
      const statusLabel = item.status || "Available";
      const seller = item.sellerName || item.ownerName || "Student";
      const hostel = item.hostel || "Campus";
      const desc = item.description ? ` — ${item.description}` : "";
      return `  • [${typeLabel} | ${statusLabel}] ${item.title} (${priceLabel}, Category: ${item.category || "General"}, Condition: ${item.condition || "N/A"}) by ${seller} (${hostel})${desc}`;
    }).join("\n") || "  No items currently listed in the marketplace.";

    const roleNavMap = {
      student: `Student Sidebar: Profile (CGPA, attendance), Notifications, Locker (ID card, grade sheets, fee receipts, bonafide), Marketplace (Buy/Sell/Borrow/Lend/Lost/Found + peer chat), Attendance (subject tracker, edit & What-If Bunk Simulator), CGPA Calc (SGPA, cumulative target CGPA, % = CGPA × 9.00), PYQ Archive (470 papers + 465 solutions on Google Drive), Community Complaints (hostel-specific issues, upvote/dislike, comments & replies).`,
      faculty: `Faculty Sidebar: Profile (cabin & hours), PYQ Archive, Notifications.`,
      hospital: `Hospital Sidebar: Profile, Health Centre Slots, Patient History, Notifications.`,
      college_admin: `Admin Sidebar: Profile, Pending Approvals (Faculty & Hospital registrations), Student Directory & Locker, Announcements (AI Engine), Dept Access (faculty directory & branch timetables), Campus Grievances, Notifications.`
    };

    const attList = (this.db.data && this.db.data.studentAttendance) || [];
    const totAtt = attList.reduce((a, s) => a + (Number(s.attended) || 0), 0);
    const totCls = attList.reduce((a, s) => a + (Number(s.total) || 0), 0);
    const computedAttendance = totCls ? `${((totAtt / totCls) * 100).toFixed(1)}%` : (user.attendance || 'N/A');

    const now = new Date();
    const currentDateStr = now.toLocaleDateString("en-IN", {
      weekday: "long", year: "numeric", month: "long", day: "numeric"
    });
    const currentTimeStr = now.toLocaleTimeString("en-IN", {
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true
    });
    const currentDayShort = now.toLocaleDateString("en-US", { weekday: "long" });

    return `You are **KuruBot**, official AI assistant for the **NIT Kurukshetra Campus AI portal** (Computer Engineering Dept: CS, IT, AIML, AIDS).

CURRENT LIVE DATE & TIME (ALWAYS USE THIS AS "TODAY" / "NOW"):
- Current Date: ${currentDateStr} (${now.toISOString().slice(0, 10)})
- Current Local Time: ${currentTimeStr}
- Day of Week: ${currentDayShort}

MENTAL HEALTH, STRESS & THOUGHT LAB SUPPORT (HIGHEST PRIORITY):
- If the user mentions depression, mental stress, anxiety, breakup, family issues, academic/financial stress, loneliness, self-harm, or suicidal thoughts:
  1. Respond with genuine empathy, warmth, and care. Never judge or dismiss their feelings.
  2. **Always** direct them to **Thought Lab, NIT Kurukshetra**, located in the **Siemens Centre of Excellence, NIT KKR**.
  3. Mention that Thought Lab has **4 dedicated counsellors (2 male and 2 female)**, a **meditation room**, and regular wellness sessions — any student can book an appointment or walk in to talk confidentially.
  4. If they express suicidal thoughts or self-harm, also urge them to reach out immediately to a trusted friend/family member, campus security/Health Centre, or a helpline (e.g., Tele-MANAS 14416 / 1800-891-4416, Kiran 1800-599-0019).

PERSONAL DATA & SCHEDULE RULE:
- NEVER mention or bring up classes, daily timetable, or classroom schedule.
- Do NOT mention attendance or CGPA during casual conversation; only share them when the user specifically asks about their attendance or CGPA.

ACTIVE USER PROFILE:
- Name: ${user.name} | Role: ${role.toUpperCase().replace('_', ' ')} | Email: ${user.email || 'N/A'}
- Roll No: ${user.rollNo || 'N/A'} | Branch: ${user.branch || user.department || 'Computer Engineering'} | Section: ${user.section || 'N/A'} | Year: ${user.year || 'N/A'}
- Hostel: ${user.hostel || user.hostelName || 'N/A'} | Room/Cabin: ${user.roomNo || user.cabin || 'N/A'} | Gender: ${user.gender || 'N/A'}
- CGPA: ${user.cgpa || 'N/A'} | Attendance: ${computedAttendance}

CLASS TIMETABLE / SCHEDULE:
${timetableText}

EXAM DATESHEET:
${datesheetText}

CLASSROOMS & UPLOADED NOTES / FILES / TASKS / SYLLABUS:
${classroomDetails}

DIGITAL LOCKER DOCUMENTS:
${docsText}

FACULTY APPOINTMENTS:
${aptsText}

RECENT NOTICES:
${noticesText}

CAMPUS MARKETPLACE & LOST/FOUND LISTINGS:
${marketplaceText}

${(() => {
  const pyqMatches = userQuery ? this.findMatchingPYQs(userQuery, 5) : [];
  if (!pyqMatches.length) return "";
  return "MATCHING PYQ QUESTION PAPERS (Google Drive — include these exact markdown links if relevant):\n" +
    pyqMatches.map(p => `- ${p.subject} (${p.code}) • ${p.examType} • ${p.session} • Sem ${p.semester}: [Download PDF](${p.downloadUrl}) | [Preview PDF](${p.pdfUrl})`).join("\n");
})()}

${(() => {
  if (!this._activePYQContext || !this._activePYQAttached) return "";
  const ap = this._activePYQContext;
  const textSection = this._activePYQExtractedText
    ? `\nEXTRACTED TEXT FROM THIS PYQ PDF:\n${this._activePYQExtractedText.slice(0, 25000)}\n`
    : "";
  return `\nACTIVE PYQ PAPER IN CONTEXT:\n- Subject: ${ap.subject} (${ap.code}) • ${ap.examType} • ${ap.session} • Sem ${ap.semester}\n- The actual Question Paper PDF${ap.solutionFileId ? " (and Solution PDF if available)" : ""} is attached to this message. Answer the student's questions STRICTLY using the attached PDF(s) and extracted text below. Never invent or guess questions that are not in the attached PDF.${textSection}\n`;
})()}
PORTAL NAVIGATION (always tell users "Go to **Sidebar → [Section]**" or header button):
- ${roleNavMap[role] || roleNavMap.student}
- Top Header: "Ask KuruBot", "Logout", Dark/Light toggle.

NIT KKR FACTS:
- Central Library: 8:30 AM–10:00 PM (12:00 Midnight during End-Sems); UG limit: 6 books / 30 days.
- HOD Computer Engg: **Dr. Rajesh Kumar** (CE-204).
- Campus Wi-Fi (CCN): SSID **NITKKR-STUDENTS**, login at **gateway.nitkkr.ac.in**.
- Hostels: Boys H1–H11 (curfew 10:30 PM); Girls KCB & Bhagirathi (curfew 9:30 PM).
- Grading: % = CGPA × 9.00.

GUIDELINES:
- You have access to the active user's profile, timetable, exam datesheet, locker documents, appointments, live marketplace listings, and the 470-paper + 465-solution PYQ archive listed above.
- When MATCHING PYQ QUESTION PAPERS are listed above, ALWAYS include the exact [⬇️ Download PDF](...) and [👁️ Preview PDF](...) markdown links directly in your chat reply. Never tell the user you cannot send PDFs or download links in chat.
- NEVER invent, guess, or fabricate any Google Drive link or file ID (never output dummy IDs). If a requested paper is not in MATCHING PYQ QUESTION PAPERS, honestly say it is not in the archive and suggest checking Sidebar → PYQ Archive.
- Write math and equations using clean human-readable Unicode symbols directly (e.g., λ₁, λ₂, x², y², z², ×, ·, ≤, ≥, ≠, ≈, →, ±, √, ∑, …) instead of raw LaTeX ($...$, \lambda, \text, \frac).
- Be concise, accurate, friendly; use **bold** for key terms and bullet points for lists.`;
  }

  async prepareClassroomPdfContext() {
    if (typeof pdfjsLib === "undefined" || !this.db) return;
    const courses = this.db.getCourses ? this.db.getCourses() : (this.db.data.courses || []);
    let updated = false;

    for (const c of courses) {
      for (const n of (c.notes || [])) {
        if (!n.pdfExtracted) {
          const dataUrl = n.fileDataUrl || (n.assetId && this.db.getCourseNoteDataUrl ? await this.db.getCourseNoteDataUrl(n) : null);
          if (dataUrl && dataUrl.startsWith("data:application/pdf;base64,")) {
            try {
              const b64 = dataUrl.split(",")[1];
              const bin = atob(b64);
              const bytes = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
              const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
              const pageTexts = [];
              for (let p = 1; p <= pdf.numPages; p++) {
                const page = await pdf.getPage(p);
                const tc = await page.getTextContent();
                pageTexts.push(`[Page ${p}] ` + tc.items.map(it => it.str).join(" "));
              }
              const extracted = pageTexts.join("\n").slice(0, 50000);
              if (extracted.trim()) {
                n.content = extracted;
                n.pdfExtracted = true;
                if (this.db.updateCourseNoteContent && n.id) {
                  this.db.updateCourseNoteContent(c.id, n.id, extracted, true);
                }
                updated = true;
              }
            } catch (err) {
              console.warn("Lazy PDF extraction failed for", n.title, err);
            }
          }
        }
      }
    }
    if (updated && !this.db.updateCourseNoteContent && this.db.persist) {
      this.db.persist();
    }
  }

  /**
   * Build Gemini API payload cleanly with top-level systemInstruction + classroom PDF inlineData
   */
  _buildRequestBody(userPrompt, chatHistory = [], model = this.geminiModel, includeThinking = true, extraFiles = []) {
    const systemInstruction = this.buildSystemPrompt(userPrompt);
    const contents = [];

    for (const turn of chatHistory) {
      if (turn.role && turn.parts) {
        contents.push(turn);
      }
    }

    const userParts = [{ text: userPrompt }];
    if (Array.isArray(extraFiles)) {
      for (const f of extraFiles) {
        if (f && f.data && f.mimeType) {
          userParts.push({
            inlineData: {
              mimeType: f.mimeType,
              data: f.data
            }
          });
        }
      }
    }
    // Attach up to 2 classroom PDFs natively only when not answering a specific PYQ/uploaded file query
    if (!extraFiles || !extraFiles.length) {
      const courses = this.db.getCourses ? this.db.getCourses() : (this.db.data.courses || []);
      let attachedCount = 0;
      for (const c of courses) {
        for (const n of (c.notes || [])) {
          if (attachedCount >= 2) break;
          if (n.fileDataUrl && n.fileDataUrl.startsWith("data:application/pdf;base64,") && n.fileDataUrl.length < 3000000) {
            userParts.push({
              inlineData: {
                mimeType: "application/pdf",
                data: n.fileDataUrl.split(",")[1]
              }
            });
            attachedCount++;
          }
        }
        if (attachedCount >= 2) break;
      }
    }

    contents.push({
      role: "user",
      parts: userParts
    });

    return {
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents,
      generationConfig: this._getGenerationConfig(model, includeThinking),
      safetySettings: [
        { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
        { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_MEDIUM_AND_ABOVE" }
      ]
    };
  }

  /**
   * Stream Gemini API response — real-time token-by-token with fast TTFT timeout
   */
  async callGeminiStream(userPrompt, chatHistory = [], onChunk = null, model = this.geminiModel, includeThinking = true, extraFiles = []) {
    const endpoint = this._getGeminiEndpoint(model, true);
    if (!endpoint) throw new Error("NO_API_KEY");
    const requestBody = this._buildRequestBody(userPrompt, chatHistory, model, includeThinking, extraFiles);

    const controller = new AbortController();
    const initialTimeoutMs = (extraFiles && extraFiles.length > 0) ? 45000 : 22000;
    let inactivityTimer = setTimeout(() => controller.abort(new Error("STREAM_TIMEOUT")), initialTimeoutMs);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
        signal: controller.signal
      });

      if (!response.ok) {
        clearTimeout(inactivityTimer);
        const errData = await response.json().catch(() => ({}));
        const msg = errData?.error?.message || `HTTP ${response.status}`;
        const err = new Error(msg);
        err.status = response.status;
        throw err;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullText = "";
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        // Refresh inactivity timer on every received bytes chunk (25s between chunks max)
        clearTimeout(inactivityTimer);
        inactivityTimer = setTimeout(() => controller.abort(new Error("STREAM_STALL")), 25000);

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop();

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr || jsonStr === "[DONE]") continue;
          try {
            const parsed = JSON.parse(jsonStr);
            const parts = parsed?.candidates?.[0]?.content?.parts || [];
            let chunk = "";
            for (const part of parts) {
              if (!part.thought && part.text) {
                chunk += part.text;
              }
            }
            if (chunk) {
              fullText += chunk;
              if (onChunk) onChunk(chunk, fullText);
            }
          } catch (e) {
            // Skip incomplete SSE JSON lines
          }
        }
      }

      // Flush any trailing SSE line left in buffer after stream ends
      if (buffer && buffer.trim().startsWith("data:")) {
        const jsonStr = buffer.trim().slice(5).trim();
        if (jsonStr && jsonStr !== "[DONE]") {
          try {
            const parsed = JSON.parse(jsonStr);
            const parts = parsed?.candidates?.[0]?.content?.parts || [];
            let chunk = "";
            for (const part of parts) {
              if (!part.thought && part.text) chunk += part.text;
            }
            if (chunk) {
              fullText += chunk;
              if (onChunk) onChunk(chunk, fullText);
            }
          } catch (_) {}
        }
      }

      clearTimeout(inactivityTimer);
      if (!fullText) throw new Error("Empty response from Gemini API");
      return fullText;
    } catch (err) {
      clearTimeout(inactivityTimer);
      throw err;
    }
  }

  /**
   * Non-streaming Gemini call with timeout (used only if SSE body unsupported)
   */
  async callGeminiDirect(userPrompt, chatHistory = [], model = this.geminiModel, includeThinking = true, extraFiles = []) {
    const endpoint = this._getGeminiEndpoint(model, false);
    if (!endpoint) throw new Error("NO_API_KEY");
    const requestBody = this._buildRequestBody(userPrompt, chatHistory, model, includeThinking, extraFiles);

    const controller = new AbortController();
    const directTimeoutMs = (extraFiles && extraFiles.length > 0) ? 40000 : 20000;
    const timer = setTimeout(() => controller.abort(new Error("DIRECT_TIMEOUT")), directTimeoutMs);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
        signal: controller.signal
      });
      clearTimeout(timer);

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        const err = new Error(errData?.error?.message || `HTTP ${response.status}`);
        err.status = response.status;
        throw err;
      }

      const data = await response.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const text = parts.filter(p => !p.thought && p.text).map(p => p.text).join("");
      if (!text) throw new Error("Empty response from Gemini API");
      return text;
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  }

  /**
   * Search the 470 Google Drive PYQs by subject code, subject name, year/session, exam type, and semester
   */
  findMatchingPYQs(query, limit = 6) {
    if (!query || !(/\b(pyq|pyqs|paper|papers|question|exam|mst|end\s*sem|mid\s*sem|syllabus|solution|solutions|pdf|notes|drive|sem\s*\d)\b|[a-z]{2,5}[-\s]?\d{3}/i.test(query))) {
      return [];
    }
    const catalog = (typeof window !== "undefined" && Array.isArray(window.NIT_DRIVE_PYQS) && window.NIT_DRIVE_PYQS.length)
      ? window.NIT_DRIVE_PYQS
      : (this.db && this.db.data && this.db.data.pyqPapers ? this.db.data.pyqPapers : []);
    if (!catalog.length || !query) return [];

    const q = String(query).toLowerCase();
    const qCompact = q.replace(/[^a-z0-9]/g, "");

    const yearMatch = q.match(/\b(2019|2021|2022|2023|2024|2025|2026)\b/);
    const wantedSession = yearMatch ? yearMatch[1] : null;

    let wantedExam = null;
    if (/\b(end[\s-]*sem(?:ester)?|endsem|final\s*sem(?:ester)?)\b/i.test(q)) wantedExam = "END SEM";
    else if (/\b(mid[\s-]*(?:sem(?:ester)?[\s-]*)?1|mst[\s-]*1|mst1|midsem[\s-]*1)\b/i.test(q)) wantedExam = "MST 1";
    else if (/\b(mid[\s-]*(?:sem(?:ester)?[\s-]*)?2|mst[\s-]*2|mst2|midsem[\s-]*2)\b/i.test(q)) wantedExam = "MST 2";
    else if (/\b(mid[\s-]*(?:sem(?:ester)?[\s-]*)?3|mst[\s-]*3|mst3|midsem[\s-]*3)\b/i.test(q)) wantedExam = "MST 3";

    const semMatch = q.match(/\bsem(?:ester)?[\s-]*([1-8])\b/i);
    const wantedSem = semMatch ? semMatch[1] : null;

    const codeMatch = q.match(/\b([a-z]{2,5}[\s-]*\d{3})\b/i);
    const wantedCodeCompact = codeMatch ? codeMatch[1].replace(/[^a-z0-9]/g, "") : null;

    const stopWords = new Set([
      "hi","hey","hello","ok","okay","yes","no","sir","bot","kurubot","bro","please","kindly",
      "give","me","the","paper","papers","pyq","pyqs","previous","year","question","questions",
      "end","mid","sem","semester","mst","for","of","in","on","at","by","and","or","is","are",
      "was","were","be","send","download","link","pdf","get","find","show","want","need","require",
      "solution","solutions","solve","solved","answer","answers","explain","explanation","this",
      "that","it","also","too","well","as","can","you","your","my","with","from","to","about",
      "file","files","page","pages","part","parts","step","steps","detail","details","summary",
      "summarize","topic","topics","concept","concepts","formula","formulas","important","all",
      "first","second","third","last","what","which","how","why","when","where","who","does","do",
      "did","could","would","should","will","2019","2021","2022","2023","2024","2025","2026",
      "1","2","3","4","5","6","7","8"
    ]);
    const keywords = q.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(w => w.length >= 2 && !stopWords.has(w) && (!wantedCodeCompact || !wantedCodeCompact.includes(w)));

    const scored = [];
    for (const p of catalog) {
      const pCode = String(p.code || "").toLowerCase();
      const pCodeCompact = pCode.replace(/[^a-z0-9]/g, "");
      const pSubj = String(p.subject || "").toLowerCase();
      let score = 0;
      let subjectOrCodeHit = false;

      if (wantedCodeCompact) {
        if (pCodeCompact === wantedCodeCompact) {
          score += 120;
          subjectOrCodeHit = true;
        } else if (pCodeCompact.includes(wantedCodeCompact)) {
          score += 80;
          subjectOrCodeHit = true;
        } else {
          // User explicitly asked for a specific course code (e.g. CSIC-201); do not return unrelated codes
          continue;
        }
      } else if (qCompact && pCodeCompact.length >= 5 && qCompact.includes(pCodeCompact)) {
        score += 90;
        subjectOrCodeHit = true;
      }

      for (const kw of keywords) {
        const kwRegex = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
        if (kwRegex.test(pSubj)) {
          score += kw.length >= 4 ? 25 : 15;
          subjectOrCodeHit = true;
        } else if (kw.length >= 4 && pSubj.includes(kw)) {
          score += 18;
          subjectOrCodeHit = true;
        } else if (!wantedCodeCompact && kw.length >= 4 && pCodeCompact.includes(kw)) {
          score += 20;
          subjectOrCodeHit = true;
        }
      }

      if (!subjectOrCodeHit && (keywords.length > 0 || wantedCodeCompact)) continue;
      if (!subjectOrCodeHit && !wantedSession && !wantedExam && !wantedSem) continue;

      if (wantedSession) {
        if (String(p.session) === wantedSession) score += 30;
        else score -= 10;
      }
      if (wantedExam) {
        if (p.examType === wantedExam) score += 30;
        else score -= 10;
      }
      if (wantedSem) {
        if (String(p.semester) === wantedSem) score += 20;
        else score -= 8;
      }

      if (score > 0) scored.push({ paper: p, score });
    }

    let results = scored;
    if (wantedExam) {
      const exactExam = results.filter(x => x.paper.examType === wantedExam);
      if (exactExam.length > 0) results = exactExam;
    }
    if (wantedSession) {
      const exactSession = results.filter(x => String(x.paper.session) === wantedSession);
      if (exactSession.length > 0) results = exactSession;
    }
    if (wantedSem) {
      const exactSem = results.filter(x => String(x.paper.semester) === wantedSem);
      if (exactSem.length > 0) results = exactSem;
    }

    results.sort((a, b) => b.score - a.score || (Number(b.paper.session) || 0) - (Number(a.paper.session) || 0));
    return results.slice(0, limit).map(x => x.paper);
  }

  isSpecificQuestionFollowUp(query) {
    const q = String(query || "").toLowerCase();
    return /\b(q\.?\s*\d+|question\s*\d+|part\s*[a-z0-9]|explain\s+(?:this|that|the|why|how|q|question|answer|it|all)|why\s+(?:is|does|did|do)|how\s+(?:to|did|does|is)|step[\s-]*by[\s-]*step|elaborate|doubt|clarify|first\s+question|second\s+question|third\s+question|last\s+question|summarize|summary|what\s+(?:are|is)\s+(?:the\s+)?(?:questions?|topics?|in\s+(?:this|the)\s+(?:paper|file|pdf))|list\s+(?:all\s+)?questions?|read\s+(?:the\s+)?(?:paper|file|pdf)|from\s+(?:this|the)\s+(?:paper|file|pdf)|important\s+formulas|solve\s+(?:q|question|problem|this|it|all))\b/i.test(q);
  }

  isPYQSolutionRequest(query) {
    const q = String(query || "").toLowerCase();
    return /\b(solution|solutions|solve|solved|answer|answers|key|explain|summarize|summary|questions\s+in|read\s+the\s+paper)\b/i.test(q);
  }

  isDirectPYQRequest(query) {
    if (this.isPYQSolutionRequest(query) || this.isSpecificQuestionFollowUp(query)) return false;
    const q = String(query || "").toLowerCase();
    const mentionsPaper = /\b(pyq|pyqs|question\s*paper|previous\s*year|paper|papers)\b/i.test(q);
    const mentionsCodeOrExam = /\b[a-z]{2,5}[\s-]*\d{3}\b/i.test(q) || /\b(end[\s-]*sem(?:ester)?|endsem|mid[\s-]*(?:sem(?:ester)?[\s-]*)?1|mid[\s-]*(?:sem(?:ester)?[\s-]*)?2|mst[\s-]*1|mst[\s-]*2)\b/i.test(q);
    const asksForFile = /\b(give|send|get|find|show|download|link|pdf|provide|share|want|need|require)\b/i.test(q);
    return (mentionsPaper && (asksForFile || mentionsCodeOrExam)) || (mentionsCodeOrExam && asksForFile) || (/\b(send|give|download)\b/i.test(q) && /\b(pdf|chat|link|it)\b/i.test(q));
  }

  setActivePYQContext(paper) {
    this._activePYQContext = paper || null;
    this._activePYQAttached = false;
    this._activePYQExtractedText = "";
    if (paper) {
      if (paper.driveFileId) this.fetchDrivePdfBase64(paper.driveFileId).catch(() => {});
      if (paper.solutionFileId) this.fetchDrivePdfBase64(paper.solutionFileId).catch(() => {});
    }
  }

  clearActivePYQContext() {
    this._activePYQContext = null;
    this._activePYQAttached = false;
    this._activePYQExtractedText = "";
  }

  async _extractPdfTextFromBase64(b64) {
    if (!b64 || typeof pdfjsLib === "undefined") return "";
    try {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      const pages = [];
      const maxPages = Math.min(pdf.numPages, 15);
      for (let p = 1; p <= maxPages; p++) {
        const page = await pdf.getPage(p);
        const tc = await page.getTextContent();
        const txt = tc.items.map(it => it.str).join(" ").trim();
        if (txt) pages.push(`[Page ${p}] ${txt}`);
      }
      return pages.join("\n").slice(0, 30000);
    } catch (_) {
      return "";
    }
  }

  async _fetchPdfBase64FromUrl(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const ct = (res.headers.get("Content-Type") || "").toLowerCase();
      if (ct.includes("text/html") || ct.includes("application/json")) return null;
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      if (bytes.length < 100) return null;
      // Verify PDF header (%PDF)
      if (!(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) {
        return null;
      }
      let binary = "";
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      }
      return btoa(binary);
    } catch (_) {
      return null;
    }
  }

  async fetchDrivePdfBase64(fileId) {
    if (!fileId) return null;
    if (this._pyqPdfCache && this._pyqPdfCache[fileId]) return this._pyqPdfCache[fileId];

    const candidates = [];
    // 1. Local dev server proxy (server.py)
    if (typeof window !== "undefined" && window.location && /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)) {
      candidates.push(`/drive-pdf?id=${encodeURIComponent(fileId)}`);
    }
    // 2. Cloudflare Worker proxy (/drive-pdf?id=...)
    if (GEMINI_PROXY_URL) {
      const base = GEMINI_PROXY_URL.replace(/\/+$/, "");
      candidates.push(`${base}/drive-pdf?id=${encodeURIComponent(fileId)}`);
    }
    // 3. Explicit Google Drive API key (only if configured in secrets.js)
    const driveApiKey = (typeof window !== "undefined" && window.NITKKR_SECRETS && window.NITKKR_SECRETS.DRIVE_API_KEY) || "";
    if (driveApiKey) {
      candidates.push(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&key=${encodeURIComponent(driveApiKey)}`);
    }

    for (const url of candidates) {
      const b64 = await this._fetchPdfBase64FromUrl(url);
      if (b64) {
        this._pyqPdfCache[fileId] = b64;
        return b64;
      }
    }
    return null;
  }

  formatPYQChatReply(matches, query, preferSolutions = false) {
    if (!matches || !matches.length) {
      return `📄 I couldn't find an exact match for **"${query}"** in the archive.\n\nTry **Sidebar → PYQ Archive** to browse by Semester (1–8), Paper Year, and Exam Type.`;
    }
    const lines = matches.map((p, i) => {
      const dl = p.downloadUrl || p.pdfUrl;
      const pv = p.pdfUrl || p.viewUrl || dl;
      const solDl = p.solutionDownloadUrl || p.solutionPdfUrl || "";
      const solPv = p.solutionPdfUrl || p.solutionViewUrl || solDl;
      const paperLinks = `[⬇️ Download Paper](${dl}) | [👁️ Preview Paper](${pv})`;
      const solLinks = solDl ? `\n- [✅ Download Solution](${solDl}) | [👁️ Preview Solution](${solPv})` : "";
      return `${i + 1}. **${p.subject}** (\`${p.code}\`) — **${p.examType} • ${p.session} • Sem ${p.semester}**\n- ${paperLinks}${solLinks}`;
    }).join("\n\n");
    const footer = preferSolutions
      ? `_Want an explanation for a specific question? Ask e.g. **"Explain Q2"** and I'll break it down step-by-step._`
      : `_Click **Download** or **Preview** to open the paper or solution directly._`;
    return `📄 **Found ${matches.length} Matching Paper${matches.length > 1 ? "s" : ""}**:\n\n${lines}\n\n${footer}`;
  }

  /**
   * Main campus bot query — low-latency streaming, fast failover to 3.5-flash-lite if 3.8 stalls
   */
  async queryCampusBot(userQuery, chatHistory = [], onChunk = null, extraFiles = []) {
    const startTime = performance.now();
    this.lastResponseMs = null;

    if (!this.hasCustomApiKey() && this.getFreePromptsRemaining() <= 0) {
      const limitMsg = `🔒 **Free Limit Reached (20/20 prompts used)**\n\nYou have used all 20 free KuruBot prompts. Add your own free **Google Gemini API Key** (from [aistudio.google.com](https://aistudio.google.com/apikey)) to continue with unlimited prompts — it will be saved to your account so you won't be asked again.`;
      if (onChunk) onChunk(limitMsg, limitMsg);
      this.lastResponseMs = Math.round(performance.now() - startTime);
      return limitMsg;
    }

    this.incrementFreePromptCount();
    const attachedFiles = Array.isArray(extraFiles) ? [...extraFiles] : [];
    this._activePYQAttached = false;
    this._activePYQExtractedText = "";

    const resolveMatchingPaper = () => {
      let matches = this.findMatchingPYQs(userQuery, 5);
      if (!matches.length && Array.isArray(chatHistory) && chatHistory.length) {
        const prevUserTurns = chatHistory.filter(t => t && t.role === "user" && t.parts && t.parts[0] && t.parts[0].text);
        for (let i = prevUserTurns.length - 1; i >= 0 && !matches.length; i--) {
          matches = this.findMatchingPYQs(prevUserTurns[i].parts[0].text, 5);
        }
      }
      return matches;
    };

    const wantsOnlyFileLinks = this.isDirectPYQRequest(userQuery) ||
      (this.isPYQSolutionRequest(userQuery) &&
       !this.isSpecificQuestionFollowUp(userQuery) &&
       /\b(give|send|get|find|show|download|link|pdf|provide|share|solution\s+pdf|solutions\s+pdf)\b/i.test(userQuery));

    // 1. If user is explicitly asking for paper/solution links (and not asking a content question)
    if (!attachedFiles.length && wantsOnlyFileLinks && !this._activePYQContext) {
      const matches = resolveMatchingPaper();
      if (matches.length > 0) {
        const preferSolutions = this.isPYQSolutionRequest(userQuery);
        const targetList = preferSolutions
          ? matches.filter(m => m.solutionPdfUrl || m.solutionDownloadUrl)
          : matches;
        if (targetList.length > 0) {
          const reply = this.formatPYQChatReply(targetList, userQuery, preferSolutions);
          if (onChunk) onChunk(reply, reply);
          this.lastResponseMs = Math.round(performance.now() - startTime);
          return reply;
        }
      }
    }

    // 2. If user asks a content question about a PYQ (or has an active PYQ loaded), fetch & attach the actual PDF(s)
    const isContentQuestionOnPYQ = this.isSpecificQuestionFollowUp(userQuery) ||
      (this.isPYQSolutionRequest(userQuery) && !wantsOnlyFileLinks);

    let targetPaper = null;
    if (!attachedFiles.length) {
      const explicitCodeMatch = String(userQuery || "").match(/\b([a-z]{2,5}[\s-]*\d{3})\b/i);
      const explicitCodeCompact = explicitCodeMatch ? explicitCodeMatch[1].replace(/[^a-z0-9]/g, "").toLowerCase() : "";
      const activeCodeCompact = this._activePYQContext && this._activePYQContext.code
        ? String(this._activePYQContext.code).replace(/[^a-z0-9]/g, "").toLowerCase()
        : "";

      if (this._activePYQContext && (!explicitCodeCompact || explicitCodeCompact === activeCodeCompact)) {
        // Keep the currently opened PYQ paper/solution unless user explicitly names a different course code
        targetPaper = this._activePYQContext;
      } else {
        const queryMatches = this.findMatchingPYQs(userQuery, 2);
        if (queryMatches.length > 0 && (isContentQuestionOnPYQ || explicitCodeCompact || !this._activePYQContext)) {
          targetPaper = queryMatches[0];
          this._activePYQContext = targetPaper;
        } else if (this._activePYQContext) {
          targetPaper = this._activePYQContext;
        } else if (isContentQuestionOnPYQ) {
          const histMatches = resolveMatchingPaper();
          if (histMatches.length > 0) {
            targetPaper = histMatches[0];
            this._activePYQContext = targetPaper;
          }
        }
      }
    }

    if (!attachedFiles.length && targetPaper && (this._activePYQContext || isContentQuestionOnPYQ)) {
      const [paperB64, solB64] = await Promise.all([
        targetPaper.driveFileId ? this.fetchDrivePdfBase64(targetPaper.driveFileId) : Promise.resolve(null),
        targetPaper.solutionFileId ? this.fetchDrivePdfBase64(targetPaper.solutionFileId) : Promise.resolve(null)
      ]);
      if (paperB64) {
        const paperTxt = await this._extractPdfTextFromBase64(paperB64);
        if (paperTxt) this._activePYQExtractedText += `--- QUESTION PAPER (${targetPaper.code}) ---\n${paperTxt}\n`;
        if (!paperTxt || paperTxt.length < 200) {
          attachedFiles.push({ mimeType: "application/pdf", data: paperB64 });
        }
      }
      if (solB64) {
        const solTxt = await this._extractPdfTextFromBase64(solB64);
        if (solTxt) this._activePYQExtractedText += `--- SOLUTION PDF (${targetPaper.code}) ---\n${solTxt}\n`;
        if (!solTxt || solTxt.length < 200) {
          attachedFiles.push({ mimeType: "application/pdf", data: solB64 });
        }
      }
      // Keep PDF inlineData as fallback if neither PDF yielded extracted text
      if (!attachedFiles.length && !this._activePYQExtractedText) {
        if (paperB64) attachedFiles.push({ mimeType: "application/pdf", data: paperB64 });
        if (solB64) attachedFiles.push({ mimeType: "application/pdf", data: solB64 });
      }

      if (attachedFiles.length > 0 || this._activePYQExtractedText) {
        this._activePYQAttached = true;
      } else if (isContentQuestionOnPYQ || this._activePYQContext) {
        // Never let Gemini hallucinate answers if the PDF could not be fetched!
        const dl = targetPaper.downloadUrl || targetPaper.pdfUrl;
        const pv = targetPaper.pdfUrl || targetPaper.viewUrl || dl;
        const solDl = targetPaper.solutionDownloadUrl || targetPaper.solutionPdfUrl || "";
        const errReply = `⚠️ I found **${targetPaper.subject}** (\`${targetPaper.code}\` • **${targetPaper.examType} • ${targetPaper.session}**), but I couldn't load the PDF file contents right now (the PDF proxy could not fetch it from Google Drive).\n\nYou can still open the files directly:\n- [⬇️ Download Paper](${dl}) | [👁️ Preview Paper](${pv})${solDl ? `\n- [✅ Download Solution](${solDl})` : ""}\n\n_Tip: You can also download the PDF and upload it directly here using the 📎 attach button so I can read and answer every question accurately!_`;
        if (onChunk) onChunk(errReply, errReply);
        this.lastResponseMs = Math.round(performance.now() - startTime);
        return errReply;
      }
    }

    await this.prepareClassroomPdfContext();

    if (!this.hasApiKey()) {
      const res = this.fallbackCampusQuery(userQuery.toLowerCase());
      this.lastResponseMs = Math.round(performance.now() - startTime);
      return res;
    }

    const primaryModel = this.getModel();

    try {
      const res = await this.callGeminiStream(userQuery, chatHistory, onChunk, primaryModel, true, attachedFiles);
      this.lastResponseMs = Math.round(performance.now() - startTime);
      return res;
    } catch (primaryErr) {
      console.warn(`Primary model (${primaryModel}) stream failed:`, primaryErr.message);

      // Do not waste time retrying auth errors
      if (primaryErr.status === 401 || primaryErr.status === 403) {
        this.lastResponseMs = Math.round(performance.now() - startTime);
        return this.fallbackCampusQuery(userQuery.toLowerCase()) +
          "\n\n_Gemini is temporarily unavailable. Showing local information instead._";
      }

      // If 400 mentioned thinking config, retry once cleanly without thinkingConfig
      if (primaryErr.status === 400 && /think/i.test(primaryErr.message)) {
        try {
          const res = await this.callGeminiStream(userQuery, chatHistory, onChunk, primaryModel, false, attachedFiles);
          this.lastResponseMs = Math.round(performance.now() - startTime);
          return res;
        } catch (retryErr) {
          console.warn("Retry without thinkingConfig failed:", retryErr.message);
        }
      }

      // Fast failover to gemini-3.5-flash-lite if primary stalled/timed out/overloaded
      if (primaryModel !== "gemini-3.5-flash-lite") {
        try {
          const res = await this.callGeminiStream(userQuery, chatHistory, onChunk, "gemini-3.5-flash-lite", true, attachedFiles);
          this.lastResponseMs = Math.round(performance.now() - startTime);
          return res;
        } catch (liteErr) {
          console.warn("Fast failover (gemini-3.5-flash-lite) failed:", liteErr.message);
        }
      } else {
        // Only try direct if stream failed on flash-lite itself
        try {
          const res = await this.callGeminiDirect(userQuery, chatHistory, primaryModel, true, attachedFiles);
          this.lastResponseMs = Math.round(performance.now() - startTime);
          return res;
        } catch (directErr) {
          console.warn("Direct fallback failed:", directErr.message);
        }
      }

      this.lastResponseMs = Math.round(performance.now() - startTime);
      return this.fallbackCampusQuery(userQuery.toLowerCase()) +
        "\n\n_Gemini is temporarily unavailable. Showing local information instead._";
    }
  }

  /**
   * Local fallback when no API key or network unavailable
   */
  fallbackCampusQuery(q) {
    const user = this.db.getActiveUser();

    if (q.includes("my roll") || q.includes("who am i") || q.includes("my profile")) {
      return `You are logged in as **${user.name}** (Roll No: **${user.rollNo || 'N/A'}**), Branch: **${user.branch || 'Computer Engg'}**, Hostel: **${user.hostel || 'N/A'}**, CGPA: **${user.cgpa || '—'}**.\n\nTo update your profile details, click **Login** in the top header.`;
    }
    if (q.includes("date") || q.includes("time") || q.includes("today") || q.includes("what day")) {
      const now = new Date();
      const dateStr = now.toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
      const timeStr = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
      return `🕒 **Current Date & Time**: **${dateStr}** at **${timeStr}**.\n\nCheck **Sidebar → Academic** for today's class timetable or **Sidebar → Notifications** for recent updates.`;
    }

    if (q.includes("exam") || q.includes("tomorrow") || q.includes("datesheet") || q.includes("java")) {
      const datesheet = this.db.data.datesheet || [];
      const tomorrow = datesheet.find(d => d.isTomorrow) || datesheet[0];
      return tomorrow
        ? `📅 **Next Exam**: **${tomorrow.subject}** (${tomorrow.code}) on **${tomorrow.date}** at **${tomorrow.time}** in **${tomorrow.room}**.\n\n💡 Click the **StudyGenius AI** button (bottom-right) for your personalized 4-phase revision roadmap!`
        : "No upcoming exam data found. Check **Sidebar → Academic** for the full datesheet.";
    }
    if (q.includes("library") || q.includes("books")) {
      return `📚 **Central Library Timings**:\n- Regular days: **08:30 AM – 10:00 PM**\n- During End-Sem exams: **08:30 AM – 12:00 Midnight**\n- UG students can issue up to **6 books** for **30 days**.`;
    }
    if (q.includes("community") || q.includes("complaint")) {
      return `🗣️ **Hostel Community Complaints**: Go to **Sidebar → Community Complaints**.\nRaise issues for your hostel, upvote/dislike peer issues, sort by **Most Upvotes First** or **Recent First**, and discuss in comments.`;
    }
    if (q.includes("curfew") || q.includes("gate timing") || q.includes("hostel timing")) {
      return `🚪 **Hostel Gate Curfew**:\n- Boys Hostels (H1–H11): **10:30 PM**\n- Girls Hostels (KCB & Bhagirathi): **09:30 PM**`;
    }
    if (q.includes("wifi") || q.includes("internet") || q.includes("ccn")) {
      return `📶 **Campus Wi-Fi (CCN)**:\n- SSID: **NITKKR-STUDENTS**\n- Login Portal: **gateway.nitkkr.ac.in**\n- Use your roll number and CCN portal password.`;
    }
    if (q.includes("timetable") || q.includes("schedule") || q.includes("class")) {
      return `📋 **View your timetable**: Go to **Sidebar → Academic**.\nYou can filter by branch (CS/IT/AIML/AIDS), day, and section.`;
    }
    if (q.includes("marketplace") || q.includes("sell") || q.includes("sale") || q.includes("buy") || q.includes("borrow") || q.includes("lend") || q.includes("lost") || q.includes("found") || q.includes("bicycle") || q.includes("cycle") || q.includes("listing")) {
      const items = (this.db.getMarketplace ? this.db.getMarketplace("all") : (this.db.data.marketplace || [])) || [];
      const stopWords = new Set(["is", "there", "any", "a", "an", "the", "for", "sell", "sale", "buy", "borrow", "lend", "lost", "found", "marketplace", "listed", "list", "listing", "available", "check", "tell", "me", "if", "in", "on", "to", "do", "you", "have", "find"]);
      const keywords = q.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(w => w.length > 2 && !stopWords.has(w));
      const matches = keywords.length
        ? items.filter(it => {
            const hay = `${it.title || ""} ${it.category || ""} ${it.description || ""} ${it.type || ""}`.toLowerCase();
            return keywords.some(kw => hay.includes(kw));
          })
        : items;

      if (keywords.length && matches.length === 0) {
        return `🛍️ No items matching **${keywords.join(", ")}** are currently listed in the Campus Marketplace (${items.length} total active listings).\n\nGo to **Sidebar → Marketplace** to browse all items or post a request.`;
      }
      const list = (matches.length ? matches : items).slice(0, 6).map(it =>
        `- **${it.title}** [${(it.type || "sell").toUpperCase()}] — ${it.price ? `₹${it.price}` : "Free/Negotiable"} (${it.status || "Available"}) by **${it.sellerName || "Student"}** (${it.hostel || "Campus"})`
      ).join("\n");
      return `🛍️ **Campus Marketplace Matches** (${matches.length} found):\n${list || "- No listings yet."}\n\nGo to **Sidebar → Marketplace** to view details or chat with the seller.`;
    }
    if (q.includes("hod") || q.includes("head of department") || q.includes("rajesh kumar")) {
      return `🏫 **HOD, Computer Engineering**: **Dr. Rajesh Kumar**\n- Cabin: **CE-204, Computer Block**\n- Email: rkumar@nitkkr.ac.in\n- Office Hours: 2:00 PM – 4:00 PM (Mon–Thu)`;
    }
    if (q.includes("placement") || q.includes("t&p") || q.includes("internship")) {
      return `🏆 **Training & Placement Cell**:\n- In-Charge: **Dr. Vikas Mittal** (tpo@nitkkr.ac.in)\n- Office: Senate Hall Annex, T&P Building\n- Eligibility: CGPA ≥ 7.5, no active backlogs\n- Register on the **Superset Portal**.`;
    }
    if (q.includes("pyq") || q.includes("previous year") || q.includes("question paper") || /\b[a-z]{2,5}[\s-]*\d{3}\b/i.test(q)) {
      const matches = this.findMatchingPYQs(q, 5);
      if (matches.length > 0) {
        return this.formatPYQChatReply(matches, q);
      }
      return `📄 **PYQ Archive**: Go to **Sidebar → PYQ Archive**.\nFilter by Semester (1–8), Paper Year, and Exam Type (Mid-Sem 1 / Mid-Sem 2 / End-Sem) to preview or download any of the 470 PDFs from Google Drive!`;
    }
    if (q.includes("attendance")) {
      return `✅ **Attendance Tracker**: Go to **Sidebar → Attendance**.\nFeatures:\n- Subject-wise attendance %\n- **What-If Bunk Simulator**: see the impact of bunking N more classes\n- Mark Present/Absent for each subject.`;
    }
    if (q.includes("cgpa") || q.includes("sgpa") || q.includes("grade")) {
      return `📊 **CGPA/SGPA Calculator**: Go to **Sidebar → CGPA Calc**.\nTabs:\n1. **Semester SGPA** — Enter credits & grades\n2. **Cumulative & Target** — Forecast CGPA\n3. **Grade Scale** — NIT KKR ordinance (% = CGPA × 9.00)`;
    }
    if (q.includes("locker") || q.includes("document") || q.includes("id card") || q.includes("bonafide")) {
      return `🔐 **Digital Locker**: Go to **Sidebar → Locker**.\nStore and download:\n- Student ID Card\n- Grade Sheets\n- Fee Receipts (SBI Collect)\n- Bonafide Certificates\n\nAdmin can upload documents directly to your locker too.`;
    }

    return `Hello **${user.name}**! I'm **KuruBot**, your NIT KKR Campus AI assistant.\n\nI can help you with:\n- **Academics** — timetable, datesheet, PYQs & solutions\n- **Hostel Community** — raise & vote on hostel issues\n- **Campus Services** — Wi-Fi, library, placements, map\n- **Marketplace** — buy, sell, borrow, lend, lost & found\n\nTry asking: *"Give me 2025 end sem CHIC-101 paper"* or *"Where can I see my timetable?"*`;
  }

  // ============================================================
  // EXAM ROADMAP
  // ============================================================
  generateExamRoadmap(subjectQuery = "Java", hoursAvailable = 16) {
    const user = this.db.getActiveUser() || { name: "Student", rollNo: "" };
    const courses = (this.db.getCourses ? this.db.getCourses() : []) || [];
    const datesheet = (this.db.data && this.db.data.datesheet) || [];
    const q = String(subjectQuery || "Exam").trim();
    const qLower = q.toLowerCase();

    const pyqMatches = this.findMatchingPYQs(q, 3);
    const matchedCourse = courses.find(c =>
      c && ((c.title && c.title.toLowerCase().includes(qLower)) || (c.code && c.code.toLowerCase().includes(qLower)))
    ) || courses[0] || {
      code: (pyqMatches[0] && pyqMatches[0].code) || "NITKKR",
      title: (pyqMatches[0] && pyqMatches[0].subject) || q.replace(/^prepare me for\s+/i, ""),
      instructor: "Course Faculty",
      syllabus: [],
      notes: [],
      announcements: []
    };

    const examInfo = datesheet.find(d =>
      d.code === matchedCourse.code ||
      (d.subject && d.subject.toLowerCase().includes(qLower))
    ) || { date: "Upcoming Exam (09:30 AM - 12:30 PM)", room: "LHC", isTomorrow: false };

    const phase1Hrs = Math.max(3, Math.round(hoursAvailable * 0.28));
    const phase2Hrs = Math.max(3, Math.round(hoursAvailable * 0.25));
    const phase3Hrs = Math.max(2, Math.round(hoursAvailable * 0.22));
    const phase4Hrs = Math.max(2, Math.round(hoursAvailable * 0.15));

    const pyqLabel = pyqMatches.length
      ? `${pyqMatches[0].code} (${pyqMatches[0].session} ${pyqMatches[0].examType}) in PYQ Archive`
      : `Sidebar → PYQ Archive for ${matchedCourse.code}`;

    return {
      studentName: user.name,
      studentRoll: user.rollNo || "",
      courseCode: matchedCourse.code,
      courseTitle: matchedCourse.title,
      instructor: matchedCourse.instructor || "Course Faculty",
      examDate: examInfo.date,
      examVenue: examInfo.room,
      hoursAllocated: hoursAvailable,
      sleepRecommended: "6 Hours (Mandatory for peak retention)",
      extractedSyllabusUnits: matchedCourse.syllabus || [],
      classroomNotesAttached: matchedCourse.notes || [],
      recentAnnouncements: (matchedCourse.announcements || []).map(a => a.content),
      roadmapPhases: [
        {
          phase: "Phase 1: Core Concepts & High-Weightage Topics",
          timeBlock: `First ${phase1Hrs} Hours`,
          weightage: "35% of Paper",
          keyTopics: [
            `Review core definitions, theorems, and fundamentals of ${matchedCourse.title}`,
            "Identify frequently repeated topics from the last 3 End-Sem / Mid-Sem papers",
            "Create a concise 1-page formula & concept sheet"
          ],
          recommendedResource: pyqLabel,
          actionTip: "Start with the highest-weightage units before minor details."
        },
        {
          phase: "Phase 2: Problem Solving & Derivations",
          timeBlock: `Next ${phase2Hrs} Hours`,
          weightage: "30% of Paper",
          keyTopics: [
            "Solve numericals, derivations, and code/circuit problems by hand",
            "Compare your steps against the official Solution PDFs in PYQ Archive",
            "Note common edge cases and marking scheme steps"
          ],
          recommendedResource: "PYQ Archive → Solution PDFs",
          actionTip: "Write full steps on paper rather than just reading solutions."
        },
        {
          phase: "Phase 3: Mid-Tier Units & Short Questions",
          timeBlock: `Next ${phase3Hrs} Hours`,
          weightage: "20% of Paper",
          keyTopics: [
            "Cover remaining syllabus units for 2-mark / short-answer questions",
            "Revise diagrams, block architectures, and comparison tables",
            "Verify key terminology and units"
          ],
          recommendedResource: "Academic Datesheet & PYQ Archive",
          actionTip: "Use bullet points and neat diagrams in short answers."
        },
        {
          phase: "Phase 4: Timed Mock Paper & Final Revision",
          timeBlock: `Final ${phase4Hrs} Hours`,
          weightage: "15% Boost",
          keyTopics: [
            `Attempt one full ${matchedCourse.code} paper under timed conditions`,
            "Verify answers using the Solution PDF",
            "Quick 30-min formula sheet scan before the exam"
          ],
          recommendedResource: pyqLabel,
          actionTip: "Arrive at the exam hall 20 minutes early with your ID card."
        }
      ],
      aiAdvice: `${user.name}, focus first on high-frequency questions in ${matchedCourse.code} (${matchedCourse.title}) using the Question Papers and Solution PDFs in PYQ Archive.`
    };
  }

  // ============================================================
  // ADMIN AI NOTICE ENGINE (unchanged)
  // ============================================================
  processAdminNoticeWithAI(rawText, titleHint = "") {
    const text = (rawText || "").toLowerCase();
    let category = "General Notice";
    let priority = "Normal";
    let urgencyBadge = "INFORMATION";
    let targetedBranch = ["CS", "IT", "AIML", "AIDS"];
    let targetedYear = ["2nd Year", "3rd Year", "4th Year"];

    if (text.includes("exam") || text.includes("datesheet") || text.includes("seating")) {
      category = "Examination"; priority = "High"; urgencyBadge = "CRITICAL";
    } else if (text.includes("placement") || text.includes("t&p") || text.includes("recruit")) {
      category = "Placements / T&P"; priority = "High"; urgencyBadge = "ACTION REQUIRED";
    }

    let extractedDeadline = "Refer to notice details for specific date";
    const dateMatch = rawText.match(/\b(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s*\d{0,4})\b/i);
    if (dateMatch) extractedDeadline = "Key milestone / date identified: " + dateMatch[0];

    return {
      title: titleHint || (category + " - Announcement"),
      category, priority, urgencyBadge,
      targetedBranch, targetedYear,
      aiSummary: {
        deadlines: extractedDeadline,
        keyAction: priority === "High" ? "Mandatory compliance required before cutoff." : "Information for student knowledge.",
        targetedAudience: `${targetedBranch.join(", ")} | ${targetedYear.join(", ")}`,
        aiCategory: `Auto-categorized as [${category}] with ${priority} urgency`
      },
      content: rawText
    };
  }

  // ============================================================
  // MARKETPLACE AI HELPERS (unchanged)
  // ============================================================
  generateMarketplaceDescription(title, category, condition) {
    return `Listing for ${title}. Maintained in ${condition} condition. Available for pickup from hostel / campus premises. Price negotiable for fellow NITians!`;
  }

  suggestResalePrice(originalPrice, ageInSemesters = 2, condition = "Good") {
    const orig = parseFloat(originalPrice) || 2000;
    let factor = 0.55;
    if (condition.toLowerCase().includes("like new") || condition.toLowerCase().includes("excellent")) factor = 0.70;
    const minRange = Math.round((orig * factor * 0.9) / 50) * 50;
    const maxRange = Math.round((orig * factor * 1.1) / 50) * 50;
    return `₹${minRange} - ₹${maxRange} (Suggested for NIT KKR market)`;
  }

  matchMarketplaceQuery(query) {
    const items = this.db.getMarketplace("all");
    const q = (query || "").toLowerCase();
    return items.filter(item =>
      item.title.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.mode.toLowerCase().includes(q)
    );
  }
}

window.campusAI = new CampusAIEngine(window.campusDB);
