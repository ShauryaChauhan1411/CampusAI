/**
 * NIT Kurukshetra Campus AI Application Orchestrator
 * Specialized for Computer Engineering Department (CS, IT, AIML, AIDS)
 * 
 * Features:
 * - Session-isolated Chatbot (separate chat history per user persona!)
 * - Reliable Custom Login for all 4 roles
 * - Official NIT KKR Faculty Directory & Department Timetable in Admin Department Access
 * - Vertical Left Navigation with strict role-specific panel restrictions
 */

// ============================================================
// KuruBot Markdown Renderer — global helper used by chat UI
// ============================================================
function _renderMathFallback(tex) {
  return String(tex || "")
    .replace(/\\(?:text|mathrm|mathbf|mathit)\{([^}]+)\}/g, "$1")
    .replace(/\\lambda/g, "λ").replace(/\\alpha/g, "α").replace(/\\beta/g, "β").replace(/\\gamma/g, "γ")
    .replace(/\\theta/g, "θ").replace(/\\pi/g, "π").replace(/\\sigma/g, "σ").replace(/\\mu/g, "μ")
    .replace(/\\Delta/g, "Δ").replace(/\\Sigma/g, "Σ").replace(/\\Omega/g, "Ω").replace(/\\infty/g, "∞")
    .replace(/\\dots|\\cdots|\\ldots/g, "…").replace(/\\times/g, "×").replace(/\\cdot/g, "·")
    .replace(/\\pm/g, "±").replace(/\\leq/g, "≤").replace(/\\geq/g, "≥").replace(/\\neq/g, "≠")
    .replace(/\\approx/g, "≈").replace(/\\rightarrow|\\to/g, "→").replace(/\\Rightarrow/g, "⇒")
    .replace(/\^0/g, "⁰").replace(/\^1/g, "¹").replace(/\^2/g, "²").replace(/\^3/g, "³")
    .replace(/_0/g, "₀").replace(/_1/g, "₁").replace(/_2/g, "₂").replace(/_3/g, "₃")
    .replace(/_\{([^}]+)\}/g, "$1").replace(/_/g, "")
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "($1)/($2)")
    .replace(/[{}]/g, "");
}

function kurubotMarkdown(text) {
  if (!text) return '';
  let html = String(text);

  // 1. Code blocks first (``` ... ```) — protect from further replacement
  const codeBlocks = [];
  html = html.replace(/```[\w]*\n?([\s\S]*?)```/g, (_, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(`<pre class="bg-slate-900 text-green-400 p-3 rounded-xl text-[11px] overflow-x-auto my-2 font-mono leading-relaxed"><code>${code.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</code></pre>`);
    return `\x00CODE${idx}\x00`;
  });

  // 1b. Math blocks ($$...$$, \[...\], $...$, \(...\)) — render with KaTeX & protect from markdown rules
  const mathBlocks = [];
  const pushMath = (expr, displayMode) => {
    const idx = mathBlocks.length;
    let rendered;
    if (typeof katex !== "undefined" && typeof katex.renderToString === "function") {
      try {
        rendered = katex.renderToString(expr.trim(), { displayMode, throwOnError: false });
      } catch (_) {
        rendered = _renderMathFallback(expr);
      }
    } else {
      rendered = _renderMathFallback(expr);
    }
    mathBlocks.push(displayMode ? `<div class="my-2 overflow-x-auto text-center">${rendered}</div>` : `<span class="inline-math">${rendered}</span>`);
    return `\x00MATH${idx}\x00`;
  };
  html = html.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) => pushMath(expr, true));
  html = html.replace(/\\\[([\s\S]+?)\\\]/g, (_, expr) => pushMath(expr, true));
  html = html.replace(/\\\(([\s\S]+?)\\\)/g, (_, expr) => pushMath(expr, false));
  html = html.replace(/\$([^$\n]+?)\$/g, (_, expr) => pushMath(expr, false));

  // 2. Inline code
  html = html.replace(/`([^`\n]+)`/g,
    '<code class="bg-slate-200 dark:bg-slate-700 px-1.5 py-0.5 rounded text-[11px] font-mono text-[#c21717] dark:text-red-300">$1</code>');

  // 2b. Markdown links [label](https://...)
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener" class="inline-flex items-center gap-1 font-bold text-[#c21717] dark:text-red-300 underline hover:text-[#a41515]">$1</a>');

  // 3. Bold **text**
  html = html.replace(/\*\*([^*\n]+)\*\*/g,
    '<strong class="font-bold text-slate-900 dark:text-white">$1</strong>');

  // 4. Italic *text* (single star, not double)
  html = html.replace(/\*([^*\n]+)\*/g, '<em class="italic">$1</em>');

  // 5. Headers ### ## #
  html = html.replace(/^### (.+)$/gm,
    '<h4 class="font-extrabold text-sm mt-2 mb-1 text-slate-900 dark:text-white">$1</h4>');
  html = html.replace(/^## (.+)$/gm,
    '<h3 class="font-extrabold text-base mt-2 mb-1 text-slate-900 dark:text-white">$1</h3>');
  html = html.replace(/^# (.+)$/gm,
    '<h2 class="font-black text-lg mt-2 mb-1 text-slate-900 dark:text-white">$1</h2>');

  // 6. Bullet lists: lines starting with - or • or *
  html = html.replace(/^[\-•\*] (.+)$/gm,
    '<li class="ml-4 list-disc text-slate-700 dark:text-slate-200 leading-snug">$1</li>');

  // 7. Numbered lists: lines starting with digit.
  html = html.replace(/^\d+\. (.+)$/gm,
    '<li class="ml-4 list-decimal text-slate-700 dark:text-slate-200 leading-snug">$1</li>');

  // 8. Blockquotes > text
  html = html.replace(/^> (.+)$/gm,
    '<div class="border-l-2 border-[#c21717]/30 pl-3 text-slate-500 dark:text-slate-400 italic text-[11px] my-1">$1</div>');

  // 9. Horizontal rules ---
  html = html.replace(/^---$/gm, '<hr class="border-slate-200 dark:border-slate-700 my-2"/>');

  // 10. Wrap consecutive <li> in <ul>
  html = html.replace(/(<li[^>]*>[\s\S]*?<\/li>\n?)+/g,
    (match) => `<ul class="space-y-0.5 my-1 pl-1">${match}</ul>`);

  // 11. Double newlines → paragraph break
  html = html.replace(/\n\n/g, '</p><p class="mt-2 leading-relaxed">');

  // 12. Single newlines → <br>
  html = html.replace(/\n/g, '<br>');

  // 13. Wrap in paragraph
  html = `<p class="leading-relaxed">${html}</p>`;

  // 14. Restore code & math blocks
  mathBlocks.forEach((block, idx) => {
    html = html.replace(`\x00MATH${idx}\x00`, block);
  });
  codeBlocks.forEach((block, idx) => {
    html = html.replace(`\x00CODE${idx}\x00`, block);
  });

  return html;
}

class CampusApplication {
  constructor() {
    this.db = window.campusDB;
    this.ai = window.campusAI;
    this.activeView = "profile";
    
    // Per-user isolated chat histories: { [userId]: [ { sender, text } ] }
    this.chatHistories = {};

    this.initTheme();
    this.initButtonRipple();
    this.init();
  }

  initButtonRipple() {
    if (typeof document === "undefined" || this._rippleBound) return;
    this._rippleBound = true;
    document.addEventListener("click", (e) => {
      const btn = e.target && e.target.closest ? e.target.closest("button, [role='button']") : null;
      if (!btn || btn.disabled) return;
      const rect = btn.getBoundingClientRect();
      const wave = document.createElement("span");
      wave.className = "btn-ripple-wave";
      wave.style.left = `${e.clientX - rect.left}px`;
      wave.style.top = `${e.clientY - rect.top}px`;
      btn.appendChild(wave);
      setTimeout(() => wave.remove(), 550);
    });
  }

  initTheme() {
    const savedTheme = localStorage.getItem("nitkkr_theme") || "light";
    if (savedTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }

  toggleTheme() {
    const isDark = document.documentElement.classList.contains("dark");
    if (isDark) {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("nitkkr_theme", "light");
    } else {
      document.documentElement.classList.add("dark");
      localStorage.setItem("nitkkr_theme", "dark");
    }
    this.renderHeader();
  }

  async installApp() {
    if (window._deferredInstallPrompt) {
      try {
        window._deferredInstallPrompt.prompt();
        const choice = await window._deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === "accepted") {
          window._deferredInstallPrompt = null;
          const btn = document.getElementById("installAppBtn");
          if (btn) btn.classList.add("hidden");
        }
        return;
      } catch (_) {}
    }

    const modal = document.getElementById("universal-modal");
    if (!modal) return;
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-fade-in">
        <div class="bg-white dark:bg-[#1a1c21] rounded-xl max-w-md w-full p-6 shadow-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-[#e6e6e6] dark:border-[#2c3038]">
            <div class="flex items-center gap-3">
              <img src="assets/icon-192.png" alt="NIT KKR" class="w-10 h-10 rounded-lg border border-[#e6e6e6]" />
              <div>
                <h3 class="text-base font-bold text-[#212121] dark:text-[#f1f3f5]">Install Campus Sathi App</h3>
                <p class="text-[11px] text-[#555555] dark:text-[#9ca3af]">Auto-updates automatically — no Play Store needed</p>
              </div>
            </div>
            <button onclick="window.marketplaceApp.closeModal()" class="text-[#555555] hover:text-[#c21717]"><i class="fas fa-times text-lg"></i></button>
          </div>
          <div class="text-xs text-[#212121] dark:text-[#f1f3f5] space-y-3">
            ${isIOS ? `
              <div class="p-3.5 bg-[#f4f4f4] dark:bg-[#22252b] rounded-lg border border-[#e6e6e6] dark:border-[#2c3038] space-y-1.5">
                <p class="font-bold text-[#c21717] dark:text-red-300">On iPhone / iPad (Safari):</p>
                <p>1. Tap the <strong>Share</strong> button (<i class="fas fa-share-square"></i>) at the bottom of Safari.</p>
                <p>2. Scroll down and tap <strong>Add to Home Screen</strong> → <strong>Add</strong>.</p>
              </div>
            ` : `
              <div class="p-3.5 bg-[#f4f4f4] dark:bg-[#22252b] rounded-lg border border-[#e6e6e6] dark:border-[#2c3038] space-y-1.5">
                <p class="font-bold text-[#c21717] dark:text-red-300">On Android / Desktop (Chrome or Edge):</p>
                <p>1. Open the browser menu (<strong>⋮</strong> in the top-right corner).</p>
                <p>2. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
              </div>
            `}
          </div>
          <div class="flex justify-end pt-2 border-t border-[#e6e6e6] dark:border-[#2c3038]">
            <button onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 rounded-lg bg-[#c21717] hover:bg-[#a41515] text-white text-xs font-bold">Got It</button>
          </div>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  init() {
    this.db.subscribe("auth_changed", () => {
      this.activeView = "profile";
      this.render();
    });

    this.db.subscribe("data_updated", () => {
      const user = this.db.getActiveUser();
      if (!user || user.role === "guest") return;
      const mainEl = document.getElementById("main-content-area");
      const active = document.activeElement;
      if (
        mainEl &&
        active &&
        mainEl.contains(active) &&
        /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)
      ) {
        this.renderHeader();
        this.renderSidebar();
        return;
      }
      this.render();
    });

    this.render();
  }

  render() {
    const user = this.db.getActiveUser();
    const header = document.getElementById("top-header-area");
    const sidebar = document.getElementById("left-sidebar-area");
    const aiFab = document.querySelector(".fixed.bottom-4.right-4, .fixed.bottom-6.right-6");

    if (!user || user.role === "guest") {
      if (header) { header.classList.add("hidden"); header.style.display = "none"; header.innerHTML = ""; }
      if (sidebar) { sidebar.classList.add("hidden", "md:hidden"); sidebar.classList.remove("md:block", "fixed", "inset-y-0", "left-0", "z-50"); sidebar.style.display = "none"; sidebar.innerHTML = ""; }
      const bd = document.getElementById("mobile-sidebar-backdrop");
      if (bd) bd.remove();
      if (aiFab) { aiFab.classList.add("hidden"); aiFab.style.display = "none"; }
      this.renderAuthGate("main-content-area");
      return;
    }

    if (header) { header.classList.remove("hidden"); header.style.display = ""; }
    if (sidebar) {
      sidebar.classList.remove("md:hidden", "fixed", "inset-y-0", "left-0", "z-50");
      sidebar.classList.add("hidden", "md:block");
      sidebar.style.display = "";
      const bd = document.getElementById("mobile-sidebar-backdrop");
      if (bd) bd.remove();
    }
    if (aiFab) { aiFab.classList.remove("hidden"); aiFab.style.display = ""; }

    this.renderHeader();
    this.renderSidebar();
    this.renderMainContent();
  }

  // ==========================================
  // TOP HEADER
  // ==========================================
  renderHeader() {
    const header = document.getElementById("top-header-area");
    if (!header) return;

    const user = this.db.getActiveUser();
    const isDark = document.documentElement.classList.contains("dark");

    const portalTitles = {
      student: "Student Academic Portal",
      faculty: "Faculty & Department Portal",
      hospital: "Health Centre & Hospital Portal",
      college_admin: "Central Administration Portal"
    };

    const portalBadges = {
      student: "bg-[#c21717]",
      faculty: "bg-[#c21717]",
      hospital: "bg-[#c21717]",
      college_admin: "bg-[#c21717]"
    };

    header.innerHTML = `
      <div class="px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4">
        <!-- Brand -->
        <div class="flex items-center gap-2 sm:gap-3 min-w-0">
          <button onclick="window.campusApp.toggleMobileSidebar()" aria-label="Open Navigation Menu" class="md:hidden w-9 h-9 rounded-lg bg-[#f4f4f4] dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] text-[#212121] dark:text-[#f1f3f5] flex items-center justify-center shrink-0">
            <i class="fas fa-bars text-base"></i>
          </button>
          
          <div class="flex items-center gap-2 sm:gap-2.5 cursor-pointer min-w-0" onclick="window.campusApp.navigate('profile')">
            <img src="assets/nitkkr-logo.jpg" alt="Campus Sathi Logo" class="w-8 h-8 sm:w-10 sm:h-10 rounded-lg object-cover border border-[#e6e6e6] dark:border-[#2c3038] shrink-0" />
            <div class="hidden sm:block min-w-0">
              <div class="flex items-center gap-2">
                <span class="text-xs sm:text-sm font-extrabold text-[#212121] dark:text-[#f1f3f5] tracking-tight truncate">Campus Sathi</span>
                <span class="hidden sm:inline-block px-2 py-0.5 rounded text-[9px] font-bold uppercase text-white ${portalBadges[user.role] || 'bg-[#c21717]'}">
                  ${portalTitles[user.role] || 'Campus Portal'}
                </span>
              </div>
              <p class="hidden sm:block text-[10px] text-[#555555] dark:text-[#9ca3af] font-medium">Computer Engg Dept • CS, IT, AIML, AIDS</p>
            </div>
          </div>
        </div>

        <!-- Actions -->
        <div class="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <!-- Install App Button (hidden when already installed as standalone app) -->
          ${!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) && !window.navigator.standalone ? `
            <button
              id="installAppBtn"
              onclick="window.campusApp.installApp()"
              title="Install NIT KKR Portal as an App"
              class="px-2.5 py-2 rounded-lg bg-[#fdf2f2] dark:bg-red-950/40 border border-[#c21717]/30 dark:border-red-900/50 text-[#c21717] dark:text-red-300 hover:bg-[#c21717] hover:text-white transition-colors text-xs font-bold flex items-center gap-1.5">
              <i class="fas fa-download text-xs"></i>
              <span class="hidden sm:inline">Install App</span>
            </button>
          ` : ''}

          <!-- Theme Toggle -->
          <button 
            onclick="window.campusApp.toggleTheme()" 
            title="Toggle Dark / Light Theme"
            class="p-2 rounded-lg bg-[#f4f4f4] dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] text-[#555555] dark:text-[#f1f3f5] hover:border-[#c21717] hover:text-[#c21717] transition-colors text-xs font-bold">
            <i class="fas ${isDark ? 'fa-sun' : 'fa-moon'} text-sm"></i>
          </button>

          <!-- AI Chatbot -->
          <button 
            onclick="window.campusApp.openKuruBot()"
            class="px-3.5 py-2 rounded-lg bg-[#c21717] hover:bg-[#a41515] text-white text-xs font-bold flex items-center gap-1.5">
            <i class="fas fa-robot"></i>
            <span class="hidden sm:inline">Ask KuruBot</span>
          </button>

          <!-- Logout Button -->
          <button 
            id="customLogoutBtn"
            onclick="window.campusApp.handleLogout()"
            class="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] text-[#212121] dark:text-[#f1f3f5] hover:border-[#c21717] hover:text-[#c21717] transition-colors">
            <i class="fas fa-sign-out-alt text-xs"></i>
            <span class="text-xs font-bold">Logout</span>
          </button>
        </div>
      </div>
    `;
  }

  // ==========================================
  // VERTICAL LEFT SIDEBAR
  // ==========================================
  renderSidebar() {
    const sidebar = document.getElementById("left-sidebar-area");
    if (!sidebar) return;

    const user = this.db.getActiveUser();
    const menuItems = this.getRoleMenuItems(user.role);

    const sideAvatar = window.getUserAvatar ? window.getUserAvatar(user) : (user.avatar || "");
    sidebar.innerHTML = `
      <div class="w-64 sidebar-campus-bg border-r border-[#e6e6e6] dark:border-[#2c3038] flex flex-col h-[calc(100vh-65px)] sticky top-[65px] p-4 select-none overflow-hidden">
        <div class="flex flex-col flex-1 min-h-0 space-y-4">
          <div class="p-3 bg-[#f4f4f4] dark:bg-[#22252b] rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] text-xs shrink-0 flex items-center gap-3">
            <div class="relative shrink-0">
              <img src="${sideAvatar}" alt="${user.name}" class="w-10 h-10 rounded-lg object-cover border border-[#e6e6e6] dark:border-[#2c3038] bg-white dark:bg-[#1a1c21]" />
              <span class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-600 border-2 border-[#f4f4f4] dark:border-[#22252b]"></span>
            </div>
            <div class="min-w-0">
              <span class="text-[9px] uppercase font-bold text-[#555555] dark:text-[#9ca3af] tracking-wider block">Active Session</span>
              <p class="font-bold text-[#212121] dark:text-[#f1f3f5] truncate">${user.name}</p>
              <p class="text-[10px] text-[#c21717] dark:text-red-400 font-bold truncate">${user.role.toUpperCase().replace('_', ' ')} • ${user.branch || 'NIT KKR'}</p>
            </div>
          </div>

          <nav class="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1.5 space-y-1 custom-sidebar-scroll">
            <div class="text-[10px] font-bold uppercase text-[#555555] dark:text-[#9ca3af] tracking-wider px-3 pb-1">
              ${user.role.replace('_', ' ').toUpperCase()} NAVIGATION
            </div>

            ${menuItems.map(item => {
              const active = this.activeView === item.id;
              const isMedical = item.id === "medical" || item.id === "hospital_slots";
              return `
                <button 
                  onclick="window.campusApp.navigate('${item.id}')"
                  class="group w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    active 
                      ? 'bg-[#c21717] border-[#c21717] text-white' 
                      : 'bg-transparent border-transparent text-[#212121] dark:text-[#f1f3f5] hover:bg-[#fdf2f2] dark:hover:bg-red-950/30 hover:text-[#c21717] dark:hover:text-red-300'
                  }">
                  <div class="flex items-center gap-2.5 min-w-0">
                    ${isMedical
                      ? `<span class="med-cross-badge shrink-0" title="Health Centre">+</span>`
                      : `<span class="w-5 h-5 flex items-center justify-center text-xs shrink-0 ${active ? 'text-white' : 'text-[#555555] dark:text-[#9ca3af] group-hover:text-[#c21717] dark:group-hover:text-red-300'}"><i class="fas ${item.icon}"></i></span>`
                    }
                    <span class="truncate">${item.label}</span>
                  </div>

                  ${item.badge ? `
                    <span class="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-[#f4f4f4] dark:bg-[#22252b] text-[#555555] dark:text-[#9ca3af] border border-[#e6e6e6] dark:border-[#2c3038]'
                    }">
                      ${item.badge}
                    </span>
                  ` : ''}
                </button>
              `;
            }).join('')}
          </nav>
        </div>

        <div class="pt-3 border-t border-[#e6e6e6] dark:border-[#2c3038] space-y-2 shrink-0">
          <button 
            onclick="window.campusApp.handleLogout()"
            class="w-full py-2 px-3 bg-[#fdf2f2] dark:bg-red-950/40 hover:bg-[#c21717] border border-[#c21717]/25 dark:border-red-900/60 rounded-lg text-xs font-bold text-[#c21717] dark:text-red-300 hover:text-white flex items-center justify-between transition-colors">
            <div class="flex items-center gap-2">
              <i class="fas fa-sign-out-alt"></i>
              <span>Sign Out</span>
            </div>
            <i class="fas fa-arrow-right text-[10px]"></i>
          </button>
        </div>
      </div>
    `;
  }

  getRoleMenuItems(role) {
    const user = this.db.getActiveUser();
    const unreadNotifCount = this.db.getNotificationsForUser
      ? this.db.getNotificationsForUser(user).filter(n => !n.read).length
      : 0;
    const notifBadge = unreadNotifCount > 0 ? String(unreadNotifCount) : null;

    if (role === "student") {
      return [
        { id: "profile", label: "Profile", icon: "fa-user-graduate" },
        { id: "notifications", label: "Notifications", icon: "fa-bell", badge: notifBadge },
        { id: "pyqs", label: "PYQ Archive", icon: "fa-file-pdf", badge: "PDF" },
        { id: "locker", label: "Locker", icon: "fa-shield-alt" },
        // { id: "appointments", label: "Appointments", icon: "fa-calendar-plus" },
        // { id: "medical", label: "Medical / Health Centre", icon: "fa-hospital-user", badge: "9AM-6PM" },
        { id: "marketplace", label: "Marketplace", icon: "fa-store", badge: "6-Mode" },
        // { id: "academic", label: "Academic", icon: "fa-calendar-alt" },
        // { id: "campus_map", label: "Campus Map", icon: "fa-map-marked-alt" },
        { id: "community_complaints", label: "Community Complaints", icon: "fa-comments" },
        // { id: "attendance", label: "Attendance", icon: "fa-check-double" },
        { id: "cgpa", label: "CGPA Calc", icon: "fa-calculator" }
      ];
    } else if (role === "faculty") {
      const pendingApts = (this.db.getAppointments ? this.db.getAppointments() : []).filter(a =>
        a.status === "Pending" &&
        ((a.facultyEmail && user.email && a.facultyEmail.toLowerCase() === user.email.toLowerCase()) ||
         (a.facultyName && user.name && a.facultyName.toLowerCase() === user.name.toLowerCase()))
      ).length;
      return [
        { id: "profile", label: "Profile", icon: "fa-chalkboard-teacher" },
        // { id: "academic", label: "Academic (Teacher Timetable)", icon: "fa-calendar-check" },
        // { id: "appointments", label: "Appointments", icon: "fa-calendar-check", badge: pendingApts > 0 ? String(pendingApts) : null },
        { id: "pyqs", label: "PYQ Archive", icon: "fa-file-pdf" },
        { id: "notifications", label: "Notifications", icon: "fa-bell", badge: notifBadge }
      ];
    } else if (role === "hospital") {
      const todayStr = this.db.getNext3MedicalDays ? this.db.getNext3MedicalDays()[0].dateStr : "";
      const todayBooked = (this.db.getMedicalAppointments ? this.db.getMedicalAppointments() : []).filter(a => a.date === todayStr && a.status === "Booked").length;
      return [
        { id: "profile", label: "Profile", icon: "fa-hospital" },
        // { id: "hospital_slots", label: "Health Centre Slots", icon: "fa-calendar-check", badge: todayBooked > 0 ? String(todayBooked) : null },
        // { id: "hospital_history", label: "Patient History", icon: "fa-notes-medical" },
        { id: "notifications", label: "Notifications", icon: "fa-bell", badge: notifBadge }
      ];
    } else if (role === "college_admin") {
      const pendingRegs = (this.db.getPendingRegistrations ? this.db.getPendingRegistrations() : []).filter(r => r.status === "Pending").length;
      const openReports = (this.db.getUserReports ? this.db.getUserReports() : []).filter(r => r && r.status === "Open").length;
      return [
        { id: "profile", label: "Profile", icon: "fa-university" },
        { id: "pending_approvals", label: "Pending Approvals", icon: "fa-user-check", badge: pendingRegs > 0 ? String(pendingRegs) : null },
        { id: "reports", label: "User Reports", icon: "fa-flag", badge: openReports > 0 ? String(openReports) : null },
        { id: "student_documents", label: "Student Users & Access", icon: "fa-id-badge" },
        { id: "marketplace", label: "Marketplace", icon: "fa-store" },
        { id: "community_complaints", label: "Hostel Community", icon: "fa-comments" },
        { id: "announcements", label: "Announcements (AI Engine)", icon: "fa-bullhorn", badge: "AI" },
        { id: "departments", label: "Dept Access (Faculty & Timetable)", icon: "fa-sitemap" },
        { id: "campus_complaints", label: "Campus Grievances", icon: "fa-tools" },
        { id: "notifications", label: "Notifications", icon: "fa-bell", badge: notifBadge }
      ];
    }
    return [{ id: "profile", label: "Profile", icon: "fa-user" }];
  }

  // ==========================================
  // MAIN VIEW ROUTER
  // ==========================================
  renderMainContent() {
    const container = "main-content-area";
    const user = this.db.getActiveUser();

    switch (this.activeView) {
      case "profile":
        this.renderProfileView(container, user);
        break;
      case "marketplace":
        if (user.role === "student" || user.role === "college_admin") {
          window.marketplaceApp.render(container);
        } else {
          this.renderRestrictedAccess(container, "Marketplace is only accessible in the Student & Admin Portals.");
        }
        break;
      case "academic":
        window.academicApp.render(container);
        break;
      case "appointments":
        /* Temporarily hidden
        if (user.role === "student" || user.role === "faculty") {
          this.renderAppointmentsView(container, user);
        } else {
          this.renderRestrictedAccess(container, "Appointments are available for Students and Faculty.");
        }
        */
        this.renderProfileView(container, user);
        break;
      case "medical":
        if (user.role === "student" || user.role === "faculty") {
          this.renderMedicalBookingView(container, user);
        } else {
          this.renderRestrictedAccess(container, "Medical appointment booking is available in the Student & Faculty portals.");
        }
        break;
      case "hospital_slots":
        if (user.role === "hospital") {
          this.renderHospitalSlotsView(container, user);
        } else {
          this.renderRestrictedAccess(container, "Health Centre slot management is restricted to the Hospital Portal.");
        }
        break;
      case "hospital_history":
        if (user.role === "hospital") {
          this.renderHospitalHistoryView(container, user);
        } else {
          this.renderRestrictedAccess(container, "Patient history is restricted to the Hospital Portal.");
        }
        break;
      case "pyqs":
        if (window.deskTools) window.deskTools.renderPYQHub(container);
        break;
      case "attendance":
        /* Temporarily hidden
        if (window.deskTools) window.deskTools.renderAttendanceTracker(container);
        */
        this.renderProfileView(container, user);
        break;
      case "cgpa":
        if (window.deskTools) window.deskTools.renderCGPACalculator(container);
        break;
      case "campus_map":
        /* Temporarily hidden
        if (window.deskTools) window.deskTools.renderCampusMap(container);
        */
        this.renderProfileView(container, user);
        break;
      case "community_complaints":
      case "complaint":
        window.complaintsMessApp.render(container);
        break;
      case "locker":
        window.vaultApp.render(container);
        break;
      case "student_documents":
        if (user.role === "college_admin") {
          this.renderAdminStudentDirectory(container);
        } else {
          this.renderRestrictedAccess(container, "Student Directory & Locker Upload is restricted to Administration.");
        }
        break;
      case "reports":
        if (user.role === "college_admin") {
          this.renderAdminReportsView(container);
        } else {
          this.renderRestrictedAccess(container, "User Reports & Moderation is restricted to Administration.");
        }
        break;
      case "announcements":
        this.renderAdminAnnouncements(container);
        break;
      case "pending_approvals":
        if (user.role === "college_admin") {
          this.renderAdminApprovalsView(container);
        } else {
          this.renderRestrictedAccess(container, "Pending account approvals are restricted to College Administration.");
        }
        break;
      case "departments":
        this.renderAdminDepartments(container);
        break;
      case "campus_complaints":
        window.complaintsMessApp.render(container);
        break;
      case "notifications":
        this.renderNotificationsView(container, user);
        break;
      default:
        this.renderProfileView(container, user);
    }
    // this.injectAdminSosBanner(user);
  }

  navigate(view) {
    if (view === "appointments" || view === "campus_map") {
      this.activeView = "profile";
    } else {
      this.activeView = view;
    }
    this.render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  renderCreateClassroomView(containerId, user) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const existing = this.db.getCourses().filter(c => c.createdBy === user.id || c.instructor === user.name);

    container.innerHTML = `
      <div class="space-y-6">
        <div class="bg-white dark:bg-[#1a1c21] p-6 rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 class="text-xl font-bold text-[#212121] dark:text-[#f1f3f5]">Create New Classroom</h2>
            <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-1">Specify branch & year — all registered students in the system will receive a request to join this classroom.</p>
          </div>
          <button onclick="window.campusApp.navigate('classroom')" class="px-4 py-2 bg-[#f4f4f4] dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717] text-[#212121] dark:text-[#f1f3f5] rounded-lg text-xs font-bold">
            <i class="fas fa-arrow-left mr-1"></i> Back to Classroom
          </button>
        </div>

        <div class="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <form onsubmit="window.campusApp.handleCreateClassroom(event)" class="space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div class="sm:col-span-2">
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Classroom / Course Name *</label>
                <input type="text" id="new-class-name" required placeholder="e.g. Data Structures & Algorithms"
                  class="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#c21717]">
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Course Code *</label>
                <input type="text" id="new-class-code" required placeholder="e.g. CSPC-301"
                  class="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#c21717]">
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Branch *</label>
                <select id="new-class-branch" required class="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white">
                  <option value="CS">Computer Science (CS)</option>
                  <option value="IT">Information Technology (IT)</option>
                  <option value="AIML">AI & ML (AIML)</option>
                  <option value="AIDS">AI & Data Science (AIDS)</option>
                  <option value="ALL">All CS Dept Branches</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Year *</label>
                <select id="new-class-year" required class="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white">
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year" selected>2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Section</label>
                <select id="new-class-section" class="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white">
                  <option value="Section-A">Section A</option>
                  <option value="Section-B">Section B</option>
                  <option value="All Sections">All Sections</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Description / Syllabus Overview</label>
              <textarea id="new-class-desc" rows="2" placeholder="Brief course description or instructions..."
                class="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#c21717]"></textarea>
            </div>
            <div class="flex justify-end">
              <button type="submit" class="px-6 py-2.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-sm font-bold shadow-md flex items-center gap-2">
                <i class="fas fa-plus"></i> Create & Send Join Requests
              </button>
            </div>
          </form>
        </div>

        ${existing.length > 0 ? `
          <div class="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">Your Classrooms (${existing.length})</h3>
            ${existing.map(c => `
              <div class="p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                <div>
                  <p class="text-sm font-bold text-slate-900 dark:text-white">${c.code}: ${c.title}</p>
                  <p class="text-xs text-slate-500">${c.targetBranch || c.branch} • ${c.year || c.semester} • ${c.section || 'Section-A'}</p>
                </div>
                <span class="px-2.5 py-1 bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300 rounded-lg text-xs font-bold">
                  ${(c.enrolledStudentIds || []).length} joined
                </span>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  handleCreateClassroom(e) {
    e.preventDefault();
    const user = this.db.getActiveUser();
    const name = document.getElementById("new-class-name").value.trim();
    const code = document.getElementById("new-class-code").value.trim().toUpperCase();
    const branch = document.getElementById("new-class-branch").value;
    const year = document.getElementById("new-class-year").value;
    const section = document.getElementById("new-class-section").value;
    const desc = document.getElementById("new-class-desc").value.trim();

    const created = this.db.createClassroom({
      name,
      code,
      branch,
      year,
      section,
      description: desc,
      createdBy: user.id,
      createdByName: user.name
    });

    this.db.addNotification({
      targetUserId: user.id,
      role: "faculty",
      type: "info",
      icon: "fa-graduation-cap",
      title: `Classroom Created: ${code} — ${name}`,
      desc: `Join requests sent to all registered students (${branch} • ${year}).`
    });

    if (window.classroomApp) {
      window.classroomApp.activeCourseId = created.id;
    }

    alert(`Classroom "${code}: ${name}" created! Join requests have been sent to all registered students (${branch} • ${year}).`);
    this.navigate("classroom");
  }

  respondClassroomInvite(notifId, accept = true) {
    const course = this.db.respondToClassroomInvite(notifId, accept);
    if (accept && course) {
      if (window.classroomApp) {
        window.classroomApp.activeCourseId = course.id;
      }
      alert(`Joined classroom "${course.code}: ${course.title}"!`);
      this.navigate("classroom");
    } else {
      this.render();
    }
  }

  renderRestrictedAccess(containerId, message) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = `
      <div class="py-20 text-center bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-8">
        <i class="fas fa-lock text-rose-500 text-4xl mb-3"></i>
        <h3 class="text-base font-bold text-slate-800 dark:text-slate-100">Restricted Section</h3>
        <p class="text-xs text-slate-500 mt-1 max-w-md mx-auto">${message}</p>
        <button onclick="window.campusApp.navigate('profile')" class="mt-4 px-4 py-2 bg-[#c21717] text-white rounded-xl text-xs font-bold">
          Return to Profile
        </button>
      </div>
    `;
  }

  // ==========================================
  // PROFILE VIEWS
  // ==========================================
  renderProfileView(containerId, user) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (user.role === "student") {
      this.renderStudentProfile(container, user);
    } else if (user.role === "faculty") {
      this.renderFacultyProfile(container, user);
    } else if (user.role === "hospital") {
      this.renderHospitalProfile(container, user);
    } else if (user.role === "college_admin") {
      this.renderAdminProfile(container, user);
    }
  }

  renderStudentProfile(container, user) {
    const courses = this.db.getCourses();
    const urgentNotice = this.db.getNotices()[0];
    const attList = this.db.data.studentAttendance || [];
    const totAtt = attList.reduce((a, s) => a + (Number(s.attended) || 0), 0);
    const totCls = attList.reduce((a, s) => a + (Number(s.total) || 0), 0);
    const overallPct = totCls ? ((totAtt / totCls) * 100).toFixed(1) : "0.0";
    const avatarSrc = window.getUserAvatar ? window.getUserAvatar(user) : user.avatar;

    container.innerHTML = `
      <div class="space-y-6 animate-fade-in">
        <div class="campus-card bg-white dark:bg-[#1a1c21] rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] relative overflow-hidden">
          <div class="h-12 bg-[#f4f4f4] dark:bg-[#22252b] border-b border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] px-6 sm:px-8 flex items-center justify-between">
            <span class="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c21717] dark:text-red-400">National Institute of Technology • Kurukshetra</span>
            <span class="px-2.5 py-0.5 rounded bg-white dark:bg-[#1a1c21] text-[#212121] dark:text-[#f1f3f5] text-[10px] font-bold border border-[#e6e6e6] dark:border-[#2c3038]">Session 2026–27</span>
          </div>
          <div class="p-6 sm:p-8">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div class="flex flex-col sm:flex-row sm:items-center gap-5">
              <div class="relative w-24 h-24 shrink-0">
                <img src="${avatarSrc}" alt="${user.name}" class="w-24 h-24 rounded-3xl object-cover ring-4 ring-[#c21717]/30 shadow-lg bg-slate-200 dark:bg-slate-700" />
                <button onclick="window.campusApp.openEditProfileModal()" title="Change Profile Photo" class="absolute -bottom-1 -right-1 w-8 h-8 rounded-xl bg-[#c21717] hover:bg-[#a41515] text-white flex items-center justify-center shadow-md border-2 border-white dark:border-slate-800 text-xs">
                  <i class="fas fa-camera"></i>
                </button>
              </div>
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <h1 class="text-2xl font-black text-slate-900 dark:text-white">${user.name}</h1>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300">
                    Roll: ${user.rollNo || '—'}
                  </span>
                  <button onclick="window.campusApp.openEditProfileModal()" class="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1">
                    <i class="fas fa-pen text-[10px]"></i> Edit Profile
                  </button>
                </div>

          

                <p class="text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400 mt-1">
                  ${user.branchName || user.branch || 'Computer Engg'} (${user.section || 'Sec-A'})${user.year ? ' • ' + user.year : ''}
                </p>
                <div class="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300 font-mono">
                  <span><i class="fas fa-envelope text-[#c21717] mr-1"></i> ${user.email}</span>
                  <span><i class="fas fa-phone text-emerald-500 mr-1"></i> ${user.phone || 'Not provided'}</span>
                </div>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-3">
              <div class="p-3 px-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 text-center">
                <p class="text-[10px] uppercase font-bold text-slate-400">Current CGPA</p>
                <p class="text-lg font-black text-[#c21717] dark:text-red-300">${user.cgpa || '—'}</p>
              </div>

            </div>
          </div>

          <div class="mt-6 pt-6 border-t border-slate-100 dark:border-slate-700/60 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <span class="text-slate-400 text-[11px] block font-medium">Hostel & Room:</span>
              <strong class="text-slate-800 dark:text-slate-200">${user.hostel ? (user.hostel + (user.roomNo ? ', ' + user.roomNo : '')) : 'Not provided'}</strong>
            </div>

            <div>
              <span class="text-slate-400 text-[11px] block font-medium">Branch / Department:</span>
              <strong class="text-[#c21717] font-bold">${user.branch || 'CS'} (Computer Engineering)</strong>
            </div>

            <div>
              <span class="text-slate-400 text-[11px] block font-medium">Gender Privacy:</span>
              <div class="flex items-center gap-1.5">
                <strong class="text-slate-800 dark:text-slate-200">${user.gender || 'Private'}</strong>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                  <i class="fas fa-lock text-[9px]"></i> Hidden
                </span>
              </div>
            </div>
          </div>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
            <div class="flex items-center justify-between">
              <h4 class="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">Hostel Community</h4>
              <button onclick="window.campusApp.navigate('community_complaints')" class="text-xs font-bold text-[#c21717] hover:underline">Open Board</button>
            </div>
            ${(() => {
              const h = window.deskTools && user.hostel ? window.deskTools.resolveStudentHostel(user) : (user.hostel || null);
              const hIssues = h && this.db.getCommunityComplaints ? this.db.getCommunityComplaints(h) : [];
              return h ? `
                <p class="text-xs text-slate-500">Top issues in <strong>${h}</strong> (${hIssues.length} active):</p>
                ${hIssues.slice(0, 2).map(i => `
                  <div class="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl text-xs space-y-1">
                    <span class="text-[10px] font-bold text-emerald-600 dark:text-emerald-400"><i class="fas fa-thumbs-up mr-1"></i> ${(i.upvotes || []).length} Upvotes</span>
                    <p class="font-bold text-slate-800 dark:text-slate-200 line-clamp-1">${i.title}</p>
                  </div>
                `).join('') || `<p class="text-[11px] text-slate-400">No issues raised yet in ${h}.</p>`}
              ` : `<p class="text-xs text-slate-500">Set your Hostel in Profile to join your hostel's community complaints.</p>`;
            })()}
          </div>

          <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
            <div class="flex items-center justify-between">
              <h4 class="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">Student Marketplace</h4>
              <button onclick="window.campusApp.navigate('marketplace')" class="text-xs font-bold text-[#c21717] hover:underline">Open Market</button>
            </div>

            <p class="text-xs text-slate-500">6 Options: Buy, Sell, Borrow, Lend, Lost & Found.</p>
            <div class="pt-2">
              <span class="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 rounded-xl text-xs font-bold">
                ${this.db.getMarketplace('all').length} Active Campus Listings
              </span>
            </div>
          </div>
        </div>

        <!-- NITKKR Desk Quick Hub Cards -->
        ${(() => {
          const nextMeal = window.deskTools ? window.deskTools.getNextMealInfo() : { label: "LUNCH", time: "12:30 – 02:00 PM" };
          const myHostel = window.deskTools ? window.deskTools.resolveStudentHostel(user) : (user.hostel || "H7");
          const attList = this.db.data.studentAttendance || [];
          const totAtt = attList.reduce((a, s) => a + s.attended, 0);
          const totCls = attList.reduce((a, s) => a + s.total, 0);
          const attPct = totCls ? ((totAtt / totCls) * 100).toFixed(1) : "—";
          const pyqCount = ((window.NIT_DRIVE_PYQS && window.NIT_DRIVE_PYQS.length) ? window.NIT_DRIVE_PYQS : (this.db.data.pyqPapers || [])).length;
          return `
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <!-- Campus Map card temporarily hidden
              <button onclick="window.campusApp.navigate('campus_map')" class="text-left bg-white dark:bg-slate-800 hover:border-cyan-400 p-4 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm transition-all space-y-1.5">
                <div class="flex items-center justify-between">
                  <span class="text-[10px] font-black uppercase text-cyan-600 dark:text-cyan-400">Campus Directory</span>
                  <i class="fas fa-map-marked-alt text-cyan-500"></i>
                </div>
                <p class="text-sm font-black text-slate-900 dark:text-white">Campus Map</p>
                <p class="text-[11px] text-slate-500">300 Acres • Hostels &amp; LHC</p>
              </button>
              -->

              <button onclick="window.campusApp.navigate('pyqs')" class="text-left bg-white dark:bg-slate-800 hover:border-rose-400 p-4 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm transition-all space-y-1.5">
                <div class="flex items-center justify-between">
                  <span class="text-[10px] font-black uppercase text-rose-600 dark:text-rose-400">PYQ Explorer</span>
                  <i class="fas fa-file-pdf text-rose-500"></i>
                </div>
                <p class="text-sm font-black text-slate-900 dark:text-white">${pyqCount} Question Papers</p>
                <p class="text-[11px] text-slate-500">MST 1 • MST 2 • END SEM</p>
              </button>

              <button onclick="window.campusApp.navigate('cgpa')" class="text-left bg-white dark:bg-slate-800 hover:border-[#c21717] p-4 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm transition-all space-y-1.5">
                <div class="flex items-center justify-between">
                  <span class="text-[10px] font-black uppercase text-[#c21717] dark:text-red-300">CGPA & SGPA Calc</span>
                  <i class="fas fa-calculator text-[#c21717]"></i>
                </div>
                <p class="text-sm font-black text-slate-900 dark:text-white">% = CGPA × 9.00</p>
                <p class="text-[11px] text-slate-500">Target Forecaster & Ordinance</p>
              </button>
            </div>
          `;
        })()}

          

      </div>
    `;
  }

  renderFacultyProfile(container, user) {
    const avatarSrc = window.getUserAvatar ? window.getUserAvatar(user) : user.avatar;
    container.innerHTML = `
      <div class="space-y-6 animate-fade-in">
        <div class="bg-white dark:bg-[#1a1c21] rounded-xl p-6 sm:p-8 border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div class="flex items-center gap-5">
            <div class="relative w-24 h-24 shrink-0">
              <img src="${avatarSrc}" alt="${user.name}" class="w-24 h-24 rounded-xl object-cover border border-[#e6e6e6] dark:border-[#2c3038] bg-[#f4f4f4] dark:bg-[#22252b]" />
              <button onclick="window.campusApp.openEditProfileModal()" title="Change Profile Photo" class="absolute -bottom-1 -right-1 w-8 h-8 rounded-lg bg-[#c21717] hover:bg-[#a41515] text-white flex items-center justify-center border-2 border-white dark:border-[#1a1c21] text-xs">
                <i class="fas fa-camera"></i>
              </button>
            </div>
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300">
                  Faculty Profile
                </span>
                <button onclick="window.campusApp.openEditProfileModal()" class="px-2.5 py-0.5 rounded text-[10px] font-bold bg-[#f4f4f4] dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717] text-[#212121] dark:text-[#f1f3f5] transition-colors">
                  <i class="fas fa-pen mr-1"></i> Edit Profile
                </button>
              </div>
              <h1 class="text-2xl font-black mt-1 text-[#212121] dark:text-[#f1f3f5]">${user.name}</h1>
              <p class="text-xs text-[#555555] dark:text-[#9ca3af] font-semibold">${user.designation} • ${user.department}</p>
              <div class="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#555555] dark:text-[#9ca3af]">
                <span><i class="fas fa-door-open mr-1 text-[#c21717]"></i> Cabin: ${user.cabin}</span>
                <span><i class="fas fa-clock mr-1 text-[#c21717]"></i> Office Hours: ${user.officeHours}</span>
                <span><i class="fas fa-envelope mr-1 text-[#c21717]"></i> ${user.email}</span>
              </div>
            </div>
          </div>

        </div>

          


        <!-- Teaching Schedule & Appointments temporarily hidden
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div class="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Teaching Schedule &amp; Appointments</h3>
            <p class="text-xs text-slate-500">Manage appointments for CS, IT, AIML, AIDS in Computer Engineering Dept.</p>
            <button onclick="window.campusApp.navigate('appointments')" class="px-4 py-2 bg-[#c21717] text-white rounded-xl text-xs font-bold">
              Open Appointments
            </button>
          </div>
        </div>
        -->
      </div>
    `;
  }

  renderAdminProfile(container, user) {
    const avatarSrc = window.getUserAvatar ? window.getUserAvatar(user) : user.avatar;
    container.innerHTML = `
      <div class="space-y-6 animate-fade-in">
        <div class="bg-white dark:bg-[#1a1c21] rounded-xl p-6 sm:p-8 border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div class="flex items-center gap-5">
            <div class="relative w-24 h-24 shrink-0">
              <img src="${avatarSrc}" alt="${user.name}" class="w-24 h-24 rounded-xl object-cover border border-[#e6e6e6] dark:border-[#2c3038] bg-[#f4f4f4] dark:bg-[#22252b]" />
              <button onclick="window.campusApp.openEditProfileModal()" title="Change Profile Photo" class="absolute -bottom-1 -right-1 w-8 h-8 rounded-lg bg-[#c21717] hover:bg-[#a41515] text-white flex items-center justify-center border-2 border-white dark:border-[#1a1c21] text-xs">
                <i class="fas fa-camera"></i>
              </button>
            </div>
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300">
                  Central Administration
                </span>
                <button onclick="window.campusApp.openEditProfileModal()" class="px-2.5 py-0.5 rounded text-[10px] font-bold bg-[#f4f4f4] dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717] text-[#212121] dark:text-[#f1f3f5] transition-colors">
                  <i class="fas fa-pen mr-1"></i> Edit Profile
                </button>
              </div>
              <h1 class="text-2xl font-black mt-1 text-[#212121] dark:text-[#f1f3f5]">${user.name}</h1>
              <p class="text-xs text-[#555555] dark:text-[#9ca3af] font-semibold">${user.designation} • ${user.department}</p>
              <div class="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#555555] dark:text-[#9ca3af]">
                <span><i class="fas fa-landmark mr-1 text-[#c21717]"></i> ${user.office}</span>
                <span><i class="fas fa-calendar mr-1 text-[#c21717]"></i> Session: ${user.campusSession}</span>
              </div>
            </div>
          </div>

          <button onclick="window.campusApp.openAINoticeGeneratorModal()" class="px-5 py-2.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-lg text-xs font-bold flex items-center gap-2">
            <i class="fas fa-magic"></i> AI Notice Automation
          </button>
        </div>

          


        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div class="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Student Directory & Document Locker</h3>
            <p class="text-xs text-slate-500">View all registered students and upload official documents directly to any student's locker.</p>
            <button onclick="window.campusApp.navigate('student_documents')" class="px-4 py-2 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold">
              Open Student Directory & Upload Docs
            </button>
          </div>

          <div class="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Department Portals Interconnect</h3>
            <p class="text-xs text-slate-500">Access official timetables and faculty directories for CS, IT, AIML, AIDS.</p>
            <button onclick="window.campusApp.navigate('departments')" class="px-4 py-2 bg-[#c21717] text-white rounded-xl text-xs font-bold">
              View Department Access & Faculty List
            </button>
          </div>
        </div>
      </div>
    `;
  }

  renderHospitalProfile(container, user) {
    const avatarSrc = window.getUserAvatar ? window.getUserAvatar(user) : user.avatar;
    const days = this.db.getNext3MedicalDays();
    const todayStr = days[0].dateStr;
    const allApts = this.db.getMedicalAppointments();
    const todayBooked = allApts.filter(a => a.date === todayStr && a.status === "Booked");
    const emergencies = allApts.filter(a => a.status === "Emergency Alert");

    container.innerHTML = `
      <div class="space-y-6 animate-fade-in">
        <div class="bg-white dark:bg-[#1a1c21] rounded-xl p-6 sm:p-8 border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div class="flex items-center gap-5">
            <div class="relative w-24 h-24 shrink-0">
              <img src="${avatarSrc}" alt="${user.name}" class="w-24 h-24 rounded-xl object-cover border border-[#e6e6e6] dark:border-[#2c3038] bg-[#f4f4f4] dark:bg-[#22252b]" />
              <button onclick="window.campusApp.openEditProfileModal()" title="Change Profile Photo" class="absolute -bottom-1 -right-1 w-8 h-8 rounded-lg bg-[#c21717] hover:bg-[#a41515] text-white flex items-center justify-center border-2 border-white dark:border-[#1a1c21] text-xs">
                <i class="fas fa-camera"></i>
              </button>
            </div>
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300">
                  NIT KKR Health Centre
                </span>
                <button onclick="window.campusApp.openEditProfileModal()" class="px-2.5 py-0.5 rounded text-[10px] font-bold bg-[#f4f4f4] dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717] text-[#212121] dark:text-[#f1f3f5] transition-colors">
                  <i class="fas fa-pen mr-1"></i> Edit Profile
                </button>
              </div>
              <h1 class="text-2xl font-black mt-1 text-[#212121] dark:text-[#f1f3f5]">${user.name}</h1>
              <p class="text-xs text-[#555555] dark:text-[#9ca3af] font-semibold">${user.designation || 'Medical Officer / Staff'} • ${user.department || 'NIT KKR Health Centre'}</p>
              <div class="mt-2 flex flex-wrap items-center gap-3 text-xs text-rose-200">
                <span><i class="fas fa-hospital mr-1"></i> ${user.office || 'Health Centre, NIT Kurukshetra'}</span>
                <span><i class="fas fa-clock mr-1"></i> Doctor OPD: 9:00 AM – 6:00 PM</span>
                <span><i class="fas fa-ambulance mr-1"></i> Emergency: 24/7</span>
              </div>
            </div>
          </div>

          <button onclick="window.campusApp.navigate('hospital_slots')" class="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-md flex items-center gap-2 shrink-0">
            <i class="fas fa-calendar-check"></i> View All 36 Daily Slots
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <p class="text-xs text-slate-400 font-bold uppercase">Today's Booked Slots</p>
            <h4 class="text-2xl font-black text-rose-600 mt-1">${todayBooked.length} / 36</h4>
          </div>
          <div class="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <p class="text-xs text-slate-400 font-bold uppercase">Total Recorded History</p>
            <h4 class="text-2xl font-black text-slate-900 dark:text-white mt-1">${allApts.length} Records</h4>
          </div>
          <div class="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <p class="text-xs text-slate-400 font-bold uppercase">24/7 Emergency Alerts</p>
            <h4 class="text-2xl font-black text-amber-600 mt-1">${emergencies.length}</h4>
          </div>
          <div class="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <p class="text-xs text-slate-400 font-bold uppercase">OPD Slot Window</p>
            <h4 class="text-lg font-black text-emerald-600 mt-1">15 Min • Next 3 Days</h4>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div class="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Manage Health Centre Slots</h3>
            <p class="text-xs text-slate-500">View real-time 15-minute slot bookings (9:00 AM – 6:00 PM) for the next 3 days, mark consultations completed, or block unavailable slots.</p>
            <button onclick="window.campusApp.navigate('hospital_slots')" class="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold">
              Open Slot Schedule
            </button>
          </div>

          <div class="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Complete Patient & Appointment History</h3>
            <p class="text-xs text-slate-500">Access the full chronological log of all student/staff medical consultations, doctor notes, and 24/7 emergency dispatches.</p>
            <button onclick="window.campusApp.navigate('hospital_history')" class="px-4 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-bold">
              Open Patient History
            </button>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================
  // STUDENT / FACULTY: MEDICAL & HEALTH CENTRE BOOKING
  // ==========================================
  renderMedicalBookingView(containerId, user) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const days = this.db.getNext3MedicalDays();
    if (!this._selectedMedicalDate || !days.some(d => d.dateStr === this._selectedMedicalDate)) {
      this._selectedMedicalDate = days[0].dateStr;
    }

    const slots = this.db.getMedicalSlots();
    const windows = [
      { id: "09-12", label: "09:00 AM – 12:00 PM (Morning • Slots 1–12)", min: 1, max: 12 },
      { id: "12-15", label: "12:00 PM – 03:00 PM (Afternoon • Slots 13–24)", min: 13, max: 24 },
      { id: "15-18", label: "03:00 PM – 06:00 PM (Evening • Slots 25–36)", min: 25, max: 36 }
    ];
    if (!this._selectedMedicalWindow || !windows.some(w => w.id === this._selectedMedicalWindow)) {
      this._selectedMedicalWindow = "09-12";
    }
    const activeWin = windows.find(w => w.id === this._selectedMedicalWindow);
    const windowSlots = slots.filter(s => s.slotNumber >= activeWin.min && s.slotNumber <= activeWin.max);

    const allApts = this.db.getMedicalAppointments();
    const blocked = this.db.getMedicalBlockedSlots();

    const dayApts = allApts.filter(a => a.date === this._selectedMedicalDate && a.status !== "Cancelled");
    const dayBlocked = new Set(blocked.filter(b => b.date === this._selectedMedicalDate).map(b => b.slotId));

    const myApts = allApts.filter(a =>
      (a.patientId && user.id && a.patientId === user.id) ||
      (a.patientEmail && user.email && a.patientEmail.toLowerCase() === user.email.toLowerCase())
    );

    const availableCount = windowSlots.filter(s => !dayApts.some(a => a.slotId === s.id) && !dayBlocked.has(s.id)).length;

    container.innerHTML = `
      <div class="space-y-6 animate-fade-in">
        <!-- Header + 24/7 Emergency Banner -->
        <div class="bg-white dark:bg-[#1a1c21] rounded-xl p-6 border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div class="space-y-1.5">
            <div class="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-[11px] font-bold uppercase tracking-wider">
              <i class="fas fa-heartbeat"></i> NIT Kurukshetra Health Centre
            </div>
            <h2 class="text-2xl font-black text-[#212121] dark:text-[#f1f3f5]">Medical Assistance & Doctor Appointment</h2>
            <p class="text-xs text-[#555555] dark:text-[#9ca3af]">
              <strong>Doctor OPD:</strong> 9:00 AM – 6:00 PM (15-min slots) • <strong>Booking Window:</strong> Next 3 Days • <strong>Emergency (First Aid & Ambulance):</strong> Available 24/7
            </p>
          </div>
          <button onclick="window.campusApp.openEmergencyModal()" class="px-5 py-2.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-lg text-xs font-bold flex items-center gap-2 shrink-0">
            <i class="fas fa-ambulance text-base"></i> 24/7 Emergency / Ambulance
          </button>
        </div>

        <!-- 3-Day Selector & 3-Hour Slot Window Dropdown -->
        <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 class="text-sm font-black text-slate-900 dark:text-white">Select Date & 3-Hour Time Window</h3>
              <p class="text-[11px] text-slate-500">Choose a 3-hour window from the dropdown to view & book its 15-minute slots.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              ${days.map(d => `
                <button onclick="window.campusApp.selectMedicalDate('${d.dateStr}')" class="px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${this._selectedMedicalDate === d.dateStr ? 'bg-rose-600 border-rose-600 text-white shadow-md' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}">
                  ${d.label}
                </button>
              `).join("")}
            </div>
          </div>

          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700">
            <label class="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <i class="fas fa-clock text-rose-500"></i> 3-Hour Slot Window:
            </label>
            <select onchange="window.campusApp.selectMedicalWindow(this.value)" class="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-900 dark:text-white shadow-sm">
              ${windows.map(w => `<option value="${w.id}" ${this._selectedMedicalWindow === w.id ? 'selected' : ''}>${w.label}</option>`).join("")}
            </select>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 pt-1 text-[11px] font-bold">
            <div class="flex flex-wrap items-center gap-3">
              <span class="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400"><span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Available in Window (${availableCount}/12)</span>
              <span class="inline-flex items-center gap-1.5 text-[#c21717] dark:text-red-300"><span class="w-2.5 h-2.5 rounded-full bg-[#c21717]"></span> Booked by You</span>
              <span class="inline-flex items-center gap-1.5 text-slate-500"><span class="w-2.5 h-2.5 rounded-full bg-slate-400"></span> Booked (Locked)</span>
              <span class="inline-flex items-center gap-1.5 text-rose-500"><span class="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Unavailable</span>
            </div>
            <span class="text-slate-500">Date: <strong class="text-slate-800 dark:text-white">${this._selectedMedicalDate}</strong></span>
          </div>

          <!-- 12 Slots Grid for Selected 3-Hour Window -->
          <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            ${windowSlots.map(s => {
              const apt = dayApts.find(a => a.slotId === s.id);
              const isBlocked = dayBlocked.has(s.id);
              const isMine = apt && ((apt.patientId && user.id && apt.patientId === user.id) || (apt.patientEmail && user.email && apt.patientEmail.toLowerCase() === user.email.toLowerCase()));

              if (apt) {
                return `
                  <div class="p-3 rounded-2xl border ${isMine ? 'bg-[#fdf2f2] dark:bg-red-950/40 border-[#c21717]/30 dark:border-red-900/50' : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-700 opacity-70'} text-left space-y-1">
                    <div class="flex items-center justify-between text-[10px] font-black uppercase ${isMine ? 'text-[#c21717] dark:text-red-300' : 'text-slate-500'}">
                      <span>Slot ${s.slotNumber}</span>
                      <span>${isMine ? 'Yours' : 'Booked'}</span>
                    </div>
                    <p class="text-[11px] font-bold text-slate-800 dark:text-slate-200">${s.label}</p>
                    <p class="text-[10px] ${isMine ? 'text-[#c21717] dark:text-red-300' : 'text-slate-400'} truncate">
                      <i class="fas fa-lock mr-1"></i>${isMine ? apt.status : 'Slot Reserved'}
                    </p>
                  </div>
                `;
              }
              if (isBlocked) {
                return `
                  <div class="p-3 rounded-2xl border bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 opacity-75 text-left space-y-1">
                    <div class="flex items-center justify-between text-[10px] font-black uppercase text-rose-500">
                      <span>Slot ${s.slotNumber}</span>
                      <span>Blocked</span>
                    </div>
                    <p class="text-[11px] font-bold text-slate-700 dark:text-slate-300">${s.label}</p>
                    <p class="text-[10px] text-rose-500">Doctor Unavailable</p>
                  </div>
                `;
              }
              return `
                <button onclick="window.campusApp.openMedicalSlotModal('${this._selectedMedicalDate}', '${s.id}')" class="p-3 rounded-2xl border bg-emerald-50/70 hover:bg-emerald-100 dark:bg-emerald-950/25 dark:hover:bg-emerald-900/40 border-emerald-200 dark:border-emerald-800 text-left space-y-1 transition-all group">
                  <div class="flex items-center justify-between text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-400">
                    <span>Slot ${s.slotNumber}</span>
                    <span class="group-hover:underline">Book</span>
                  </div>
                  <p class="text-[11px] font-bold text-slate-900 dark:text-white">${s.label}</p>
                  <p class="text-[10px] text-emerald-600 dark:text-emerald-400"><i class="fas fa-check-circle mr-1"></i>Available</p>
                </button>
              `;
            }).join("")}
          </div>
        </div>

        <!-- My Medical Appointments, History & Prescriptions -->
        <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-black text-slate-900 dark:text-white">My Hospital History & Prescriptions (${myApts.length})</h3>
            <span class="text-[11px] text-slate-500">Synced with Health Centre</span>
          </div>
          ${myApts.length === 0 ? `
            <p class="text-xs text-slate-500 py-4 text-center">You have not booked any Health Centre appointments yet.</p>
          ` : `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              ${myApts.map(a => `
                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-2">
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex-1 min-w-0">
                      <span class="text-[10px] font-black uppercase text-rose-600 dark:text-rose-400">${a.slotNumber > 0 ? `Slot ${a.slotNumber} • ${a.date}` : `Emergency • ${a.date}`}</span>
                      <h4 class="text-xs font-bold text-slate-900 dark:text-white mt-0.5">${a.slotLabel}</h4>
                      <p class="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5"><strong>Reason:</strong> ${a.reason}</p>
                      ${a.prescription ? `
                        <div class="mt-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                          <p class="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300"><i class="fas fa-prescription-bottle-alt mr-1"></i>Doctor Prescription</p>
                          <p class="text-[11px] text-slate-800 dark:text-slate-200 mt-0.5 whitespace-pre-line">${a.prescription}</p>
                        </div>
                      ` : ""}
                      ${a.doctorNotes ? `<p class="text-[11px] text-[#c21717] dark:text-red-300 mt-1 font-semibold"><i class="fas fa-stethoscope mr-1"></i>Doctor Note: ${a.doctorNotes}</p>` : ""}
                    </div>
                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${
                      a.status === 'Booked' ? 'bg-[#fdf2f2] text-[#c21717]' :
                      a.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' :
                      a.status === 'Emergency Alert' ? 'bg-rose-600 text-white' :
                      'bg-slate-200 text-slate-700'
                    }">${a.status}</span>
                  </div>
                  ${a.status === 'Booked' ? `
                    <div class="flex justify-end pt-1">
                      <button onclick="window.campusApp.cancelMyMedicalAppointment('${a.id}')" class="px-3 py-1 rounded-lg text-[11px] font-bold bg-rose-100 hover:bg-rose-200 text-rose-700">
                        Cancel Slot
                      </button>
                    </div>
                  ` : ""}
                </div>
              `).join("")}
            </div>
          `}
        </div>
      </div>
    `;
  }

  selectMedicalWindow(winId) {
    this._selectedMedicalWindow = winId;
    this.renderMainContent();
  }

  selectMedicalDate(dateStr) {
    this._selectedMedicalDate = dateStr;
    this.renderMainContent();
  }

  openMedicalSlotModal(dateStr, slotId) {
    const slot = this.db.getMedicalSlots().find(s => s.id === slotId);
    if (!slot) return;
    const existing = document.getElementById("medical-book-modal");
    if (existing) existing.remove();

    const modalHTML = `
      <div id="medical-book-modal" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-fade-in">
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
          <div class="px-6 py-4 bg-gradient-to-r from-rose-600 to-red-700 text-white flex items-center justify-between">
            <h3 class="text-sm font-black"><i class="fas fa-hospital-user mr-1.5"></i> Book Slot ${slot.slotNumber}</h3>
            <button onclick="document.getElementById('medical-book-modal').remove()" class="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center"><i class="fas fa-times"></i></button>
          </div>
          <form onsubmit="window.campusApp.confirmMedicalBooking(event, '${dateStr}', '${slotId}')" class="p-6 space-y-4">
            <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 text-xs space-y-1">
              <p class="font-bold text-slate-900 dark:text-white">${slot.label}</p>
              <p class="text-slate-500">Date: <strong>${dateStr}</strong></p>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Symptoms / Reason for Visit</label>
              <textarea id="med-reason" rows="3" required placeholder="e.g., Fever, headache, general checkup..." class="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"></textarea>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Priority</label>
              <select id="med-urgency" class="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white">
                <option value="Normal">Normal OPD Consultation</option>
                <option value="Urgent">Urgent (High Fever / Injury)</option>
              </select>
            </div>
            <div id="med-book-error" class="hidden p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold"></div>
            <div class="flex justify-end gap-2">
              <button type="button" onclick="document.getElementById('medical-book-modal').remove()" class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="px-5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-md">Confirm & Lock Slot</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML("beforeend", modalHTML);
  }

  confirmMedicalBooking(e, dateStr, slotId) {
    e.preventDefault();
    const user = this.db.getActiveUser();
    const reason = document.getElementById("med-reason").value.trim();
    const urgency = document.getElementById("med-urgency").value;
    const res = this.db.bookMedicalAppointment({
      date: dateStr,
      slotId,
      patient: user,
      reason,
      urgency
    });
    if (!res.ok) {
      const err = document.getElementById("med-book-error");
      if (err) { err.textContent = res.error; err.classList.remove("hidden"); }
      return;
    }
    const modal = document.getElementById("medical-book-modal");
    if (modal) modal.remove();
    this.renderMainContent();
  }

  cancelMyMedicalAppointment(aptId) {
    this.db.updateMedicalAppointmentStatus(aptId, "Cancelled");
    this.renderMainContent();
  }

  openEmergencyModal() {
    const existing = document.getElementById("medical-emergency-modal");
    if (existing) existing.remove();
    const modalHTML = `
      <div id="medical-emergency-modal" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 animate-fade-in">
        <div class="bg-white dark:bg-slate-900 border border-rose-500/40 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
          <div class="px-6 py-4 bg-rose-600 text-white flex items-center justify-between">
            <h3 class="text-sm font-black"><i class="fas fa-ambulance mr-2"></i>24/7 Emergency First Aid / Ambulance</h3>
            <button onclick="document.getElementById('medical-emergency-modal').remove()" class="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center"><i class="fas fa-times"></i></button>
          </div>
          <form onsubmit="window.campusApp.submitMedicalEmergency(event)" class="p-6 space-y-4">
            <p class="text-xs text-slate-600 dark:text-slate-300">Send an immediate 24/7 emergency alert to the NIT Kurukshetra Health Centre & Ambulance team.</p>
            <div>
              <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Your Exact Location</label>
              <input type="text" id="emg-location" required placeholder="e.g., Hostel 10 Room 204 / LHC Ground" class="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Emergency Details</label>
              <textarea id="emg-details" rows="2" required placeholder="Describe injury / emergency..." class="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"></textarea>
            </div>
            <div class="flex justify-end gap-2">
              <button type="button" onclick="document.getElementById('medical-emergency-modal').remove()" class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600">Cancel</button>
              <button type="submit" class="px-5 py-2 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-700 text-white shadow-md">Send Emergency Alert Now</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML("beforeend", modalHTML);
  }

  submitMedicalEmergency(e) {
    e.preventDefault();
    const user = this.db.getActiveUser();
    const location = document.getElementById("emg-location").value.trim();
    const details = document.getElementById("emg-details").value.trim();
    this.db.triggerMedicalEmergency({ user, location, details });
    const modal = document.getElementById("medical-emergency-modal");
    if (modal) modal.remove();
    this.renderMainContent();
  }

  // ==========================================
  // HOSPITAL PORTAL: SLOTS & PATIENT HISTORY
  // ==========================================
  renderHospitalSlotsView(containerId, user) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const days = this.db.getNext3MedicalDays();
    if (!this._selectedHospitalDate || !days.some(d => d.dateStr === this._selectedHospitalDate)) {
      this._selectedHospitalDate = days[0].dateStr;
    }

    const slots = this.db.getMedicalSlots();
    const windows = [
      { id: "09-12", label: "09:00 AM – 12:00 PM (Morning • Slots 1–12)", min: 1, max: 12 },
      { id: "12-15", label: "12:00 PM – 03:00 PM (Afternoon • Slots 13–24)", min: 13, max: 24 },
      { id: "15-18", label: "03:00 PM – 06:00 PM (Evening • Slots 25–36)", min: 25, max: 36 }
    ];
    if (!this._selectedHospitalWindow || !windows.some(w => w.id === this._selectedHospitalWindow)) {
      this._selectedHospitalWindow = "09-12";
    }
    const activeWin = windows.find(w => w.id === this._selectedHospitalWindow);
    const windowSlots = slots.filter(s => s.slotNumber >= activeWin.min && s.slotNumber <= activeWin.max);

    const allApts = this.db.getMedicalAppointments();
    const dayApts = allApts.filter(a => a.date === this._selectedHospitalDate && a.status !== "Cancelled");
    const dayBlocked = new Set(
      this.db.getMedicalBlockedSlots().filter(b => b.date === this._selectedHospitalDate).map(b => b.slotId)
    );

    container.innerHTML = `
      <div class="space-y-6 animate-fade-in">
        <div class="bg-white dark:bg-[#1a1c21] p-6 rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span class="px-2.5 py-0.5 rounded bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-[11px] font-bold uppercase">Health Centre Slot Console</span>
            <h2 class="text-2xl font-black mt-1.5 text-[#212121] dark:text-[#f1f3f5]">OPD Slots & Prescriptions (9:00 AM – 6:00 PM)</h2>
            <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-0.5">Day Total — Booked: <strong>${dayApts.length}</strong> • Blocked: <strong>${dayBlocked.size}</strong> • Available: <strong>${36 - dayApts.length - dayBlocked.size}</strong></p>
          </div>
          <div class="flex flex-wrap gap-2">
            ${days.map(d => `
              <button onclick="window.campusApp.selectHospitalDate('${d.dateStr}')" class="px-3.5 py-2 rounded-lg text-xs font-bold ${this._selectedHospitalDate === d.dateStr ? 'bg-[#c21717] text-white' : 'bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717]'}">
                ${d.shortLabel}
              </button>
            `).join("")}
          </div>
        </div>

        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label class="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <i class="fas fa-clock text-rose-500"></i> Select 3-Hour Slot Window:
          </label>
          <select onchange="window.campusApp.selectHospitalWindow(this.value)" class="px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-900 dark:text-white">
            ${windows.map(w => `<option value="${w.id}" ${this._selectedHospitalWindow === w.id ? 'selected' : ''}>${w.label}</option>`).join("")}
          </select>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          ${windowSlots.map(s => {
            const apt = dayApts.find(a => a.slotId === s.id);
            const isBlocked = dayBlocked.has(s.id);
            if (apt) {
              const safeRx = String(apt.prescription || "").replace(/</g, "&lt;").replace(/>/g, "&gt;");
              const safeNote = String(apt.doctorNotes || "").replace(/"/g, "&quot;");
              return `
                <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-rose-200 dark:border-rose-800 shadow-sm space-y-3">
                  <div class="flex items-center justify-between">
                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-100 text-rose-700">Slot ${s.slotNumber} • ${s.label}</span>
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${apt.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-[#fdf2f2] text-[#c21717]'}">${apt.status}</span>
                  </div>
                  <div class="space-y-1">
                    <h4 class="text-sm font-black text-slate-900 dark:text-white">${apt.patientName} ${apt.patientRollNo ? `(${apt.patientRollNo})` : ''}</h4>
                    <p class="text-[11px] text-slate-500">${apt.patientEmail} • ${apt.patientPhone || 'No phone'}</p>
                    <p class="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 p-2.5 rounded-xl mt-1">
                      <strong>Reason:</strong> ${apt.reason} <span class="ml-1 text-[10px] font-bold text-rose-600">[${apt.urgency}]</span>
                    </p>
                  </div>
                  <div class="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-700">
                    <label class="block text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400">
                      <i class="fas fa-prescription-bottle-alt mr-1"></i>Prescription & Medicines
                    </label>
                    <textarea id="hosp-rx-${apt.id}" rows="2" placeholder="Write prescription, medicines, dosage..." class="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-900 dark:text-white">${safeRx}</textarea>
                    <input type="text" id="hosp-note-${apt.id}" value="${safeNote}" placeholder="Doctor advice / remarks (optional)..." class="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-900 dark:text-white" />
                    <div class="flex flex-wrap gap-1.5">
                      <button onclick="window.campusApp.saveHospitalPrescription('${apt.id}')" class="px-3 py-1.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-[11px] font-bold">Save Prescription</button>
                      ${apt.status === 'Booked' ? `
                        <button onclick="window.campusApp.handleHospitalSlotStatus('${apt.id}', 'Completed')" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-bold">Mark Completed</button>
                        <button onclick="window.campusApp.handleHospitalSlotStatus('${apt.id}', 'No-Show')" class="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-[11px] font-bold">No-Show</button>
                        <button onclick="window.campusApp.handleHospitalSlotStatus('${apt.id}', 'Cancelled')" class="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-[11px] font-bold">Cancel</button>
                      ` : ''}
                    </div>
                  </div>
                </div>
              `;
            }
            return `
              <div class="bg-white dark:bg-slate-800 rounded-3xl p-4 border ${isBlocked ? 'border-amber-300 dark:border-amber-700 bg-amber-50/30 dark:bg-amber-950/20' : 'border-slate-200 dark:border-slate-700'} shadow-sm flex items-center justify-between gap-3">
                <div>
                  <span class="text-[10px] font-black uppercase ${isBlocked ? 'text-amber-600' : 'text-emerald-600'}">Slot ${s.slotNumber} • ${isBlocked ? 'Blocked' : 'Available'}</span>
                  <p class="text-xs font-bold text-slate-900 dark:text-white">${s.label}</p>
                </div>
                <button onclick="window.campusApp.toggleHospitalBlockSlot('${this._selectedHospitalDate}', '${s.id}')" class="px-3 py-1.5 rounded-xl text-[11px] font-bold ${isBlocked ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200'}">
                  ${isBlocked ? 'Unblock' : 'Block'}
                </button>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  selectHospitalDate(dateStr) {
    this._selectedHospitalDate = dateStr;
    this.renderMainContent();
  }

  selectHospitalWindow(winId) {
    this._selectedHospitalWindow = winId;
    this.renderMainContent();
  }

  saveHospitalPrescription(aptId) {
    const rxEl = document.getElementById(`hosp-rx-${aptId}`);
    const noteEl = document.getElementById(`hosp-note-${aptId}`);
    const rx = rxEl ? rxEl.value.trim() : "";
    const note = noteEl ? noteEl.value.trim() : "";
    this.db.saveMedicalPrescription(aptId, rx, note);
    this.render();
  }

  handleHospitalSlotStatus(aptId, status) {
    const rxEl = document.getElementById(`hosp-rx-${aptId}`);
    const noteEl = document.getElementById(`hosp-note-${aptId}`);
    const rx = rxEl ? rxEl.value.trim() : "";
    const note = noteEl ? noteEl.value.trim() : "";
    this.db.updateMedicalAppointmentStatus(aptId, status, note, rx);
    this.render();
  }

  toggleHospitalBlockSlot(dateStr, slotId) {
    this.db.toggleMedicalBlockedSlot(dateStr, slotId);
    this.renderMainContent();
  }

  renderHospitalHistoryView(containerId, user) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const search = (this._hospitalHistorySearch || "").toLowerCase();
    const filter = this._hospitalHistoryFilter || "All";
    const allApts = this.db.getMedicalAppointments();
    const filtered = allApts.filter(a => {
      const matchFilter = filter === "All" || a.status === filter;
      const matchSearch = !search ||
        (a.patientName || "").toLowerCase().includes(search) ||
        (a.patientRollNo || "").toLowerCase().includes(search) ||
        (a.reason || "").toLowerCase().includes(search);
      return matchFilter && matchSearch;
    });

    container.innerHTML = `
      <div class="space-y-6 animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 class="text-xl font-black text-slate-900 dark:text-white">Health Centre Patient & Slot History</h2>
            <p class="text-xs text-slate-500">Complete recorded log of all appointments, consultations, and 24/7 emergency alerts (${allApts.length} total).</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <input type="text" value="${this._hospitalHistorySearch || ''}" oninput="window.campusApp.setHospitalHistorySearch(this.value)" placeholder="Search name, roll, symptoms..." class="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs" />
            <select onchange="window.campusApp.setHospitalHistoryFilter(this.value)" class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold">
              ${["All", "Booked", "Completed", "Emergency Alert", "Cancelled", "No-Show"].map(st => `<option value="${st}" ${filter === st ? 'selected' : ''}>${st}</option>`).join("")}
            </select>
          </div>
        </div>

        <div class="space-y-3">
          ${filtered.length === 0 ? `
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-10 text-center border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500">
              No medical history records found matching your filter.
            </div>
          ` : filtered.map(a => `
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div class="space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${a.status === 'Emergency Alert' ? 'bg-rose-600 text-white' : a.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : a.status === 'Booked' ? 'bg-[#fdf2f2] text-[#c21717]' : 'bg-slate-200 text-slate-700'}">${a.status}</span>
                  <span class="text-xs font-bold text-slate-900 dark:text-white">${a.patientName} ${a.patientRollNo ? `(${a.patientRollNo})` : ''}</span>
                  <span class="text-[11px] text-slate-400">${a.date} • ${a.slotLabel}</span>
                </div>
                <p class="text-xs text-slate-600 dark:text-slate-300"><strong>Reason:</strong> ${a.reason}</p>
                ${a.prescription ? `<p class="text-xs text-emerald-700 dark:text-emerald-400 font-semibold"><i class="fas fa-prescription-bottle-alt mr-1"></i>Prescription: ${a.prescription}</p>` : ''}
                ${a.doctorNotes ? `<p class="text-[11px] text-[#c21717] dark:text-red-300 font-semibold">Doctor Notes: ${a.doctorNotes}</p>` : ''}
              </div>
              <div class="text-[11px] text-slate-400 font-mono shrink-0">
                ${a.id}
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  setHospitalHistorySearch(val) {
    this._hospitalHistorySearch = val;
    this.renderMainContent();
  }

  setHospitalHistoryFilter(val) {
    this._hospitalHistoryFilter = val;
    this.renderMainContent();
  }

  // ==========================================
  // EMERGENCY SOS ALARM (1-CLICK AUTO-LOCATION -> COLLEGE ADMIN PORTAL)
  // ==========================================
  openSosModal() {
    const user = this.db.getActiveUser();
    if (!user) return;

    const showToast = (msg) => {
      const toast = document.createElement("div");
      toast.className = "fixed bottom-6 right-6 z-50 px-5 py-3 rounded-2xl bg-rose-600 text-white text-xs font-black shadow-2xl flex items-center gap-2";
      toast.innerHTML = `<i class="fas fa-bell"></i> <span>${msg}</span>`;
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 5000);
    };

    const dispatchSos = (locText, lat = null, lng = null, accuracy = null) => {
      this.db.triggerAdminSOS({
        user,
        location: locText,
        lat,
        lng,
        accuracy,
        mapUrl: lat !== null && lng !== null ? `https://www.google.com/maps?q=${lat},${lng}` : "",
        details: "One-click SOS Emergency Alarm triggered."
      });
      showToast(
        lat !== null
          ? `SOS Alarm sent to College Administration with live GPS (${lat.toFixed(5)}, ${lng.toFixed(5)})!`
          : `SOS Alarm sent to College Administration!`
      );
    };

    const fallbackLoc = user.hostel
      ? `${user.hostel}${user.roomNo ? ', Room ' + user.roomNo : ''} (GPS unavailable)`
      : (user.cabin ? `Cabin ${user.cabin} (GPS unavailable)` : "NIT Kurukshetra Campus (GPS unavailable)");

    if (typeof navigator !== "undefined" && navigator.geolocation) {
      showToast("Accessing your live location & sending SOS...");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const acc = Math.round(pos.coords.accuracy || 0);
          dispatchSos(`Live GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)} (±${acc}m)`, lat, lng, acc);
        },
        () => {
          dispatchSos(fallbackLoc);
        },
        { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
      );
    } else {
      dispatchSos(fallbackLoc);
    }
  }

  injectAdminSosBanner(user) {
    if (!user || user.role !== "college_admin") {
      this.stopSosAlarm();
      return;
    }
    const container = document.getElementById("main-content-area");
    if (!container) return;

    const existing = document.getElementById("admin-sos-alarm-banner");
    if (existing) existing.remove();

    const activeAlerts = (this.db.getSosAlerts ? this.db.getSosAlerts() : []).filter(a => a.status === "Active");
    if (activeAlerts.length === 0) {
      this.stopSosAlarm();
      return;
    }

    if (!this._sosMuted) {
      this.playSosAlarm();
    }

    const bannerHTML = `
      <div id="admin-sos-alarm-banner" class="mb-6 bg-[#fdf2f2] dark:bg-red-950/50 border-2 border-[#c21717] rounded-xl p-5 text-[#212121] dark:text-[#f1f3f5] space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <span class="w-10 h-10 rounded-lg bg-[#c21717] text-white flex items-center justify-center text-lg shrink-0">
              <i class="fas fa-exclamation-triangle"></i>
            </span>
            <div>
              <h3 class="text-base font-black uppercase tracking-wide text-[#c21717] dark:text-red-300">ACTIVE SOS EMERGENCY ALARM (${activeAlerts.length})</h3>
              <p class="text-xs text-[#555555] dark:text-[#9ca3af]">Immediate attention required from College Administration.</p>
            </div>
          </div>
          <button onclick="window.campusApp.stopSosAlarm(true)" class="px-4 py-2 rounded-lg bg-[#c21717] hover:bg-[#a41515] text-white text-xs font-bold shrink-0">
            <i class="fas fa-volume-mute mr-1"></i> ${this._sosMuted ? 'Alarm Muted' : 'Silence Alarm'}
          </button>
        </div>

        <div class="space-y-2">
          ${activeAlerts.map(a => `
            <div class="p-3.5 rounded-2xl bg-slate-950/35 border border-white/20 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div class="space-y-1 text-xs">
                <p class="font-black">${a.senderName} ${a.senderRollNo ? `(${a.senderRollNo})` : ''} • <span class="uppercase text-rose-200">${a.senderRole}</span></p>
                <p class="text-rose-100"><strong>Location:</strong> ${a.location} • <strong>Phone:</strong> ${a.senderPhone || 'N/A'}</p>
                ${a.mapUrl ? `<a href="${a.mapUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white text-rose-700 hover:bg-rose-50 text-[11px] font-black shadow-sm"><i class="fas fa-map-marker-alt"></i> View Live Location on Map</a>` : ''}
              </div>
              <button onclick="window.campusApp.resolveSosAlert('${a.id}')" class="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shadow-md shrink-0">
                <i class="fas fa-check mr-1"></i> Acknowledge & Resolve
              </button>
            </div>
          `).join("")}
        </div>
      </div>
    `;
    container.insertAdjacentHTML("afterbegin", bannerHTML);
  }

  playSosAlarm() {
    if (this._sosAlarmInterval || typeof window === "undefined") return;
    const beep = () => {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = this._sosAudioCtx || (this._sosAudioCtx = new AudioCtx());
        if (ctx.state === "suspended") ctx.resume().catch(() => {});
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.setValueAtTime(660, ctx.currentTime + 0.18);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.36);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.36);
      } catch (e) {}
    };
    beep();
    this._sosAlarmInterval = setInterval(beep, 1800);
  }

  stopSosAlarm(muteFlag = false) {
    if (muteFlag) this._sosMuted = true;
    if (this._sosAlarmInterval) {
      clearInterval(this._sosAlarmInterval);
      this._sosAlarmInterval = null;
    }
    if (muteFlag) this.renderMainContent();
  }

  resolveSosAlert(sosId) {
    this._sosMuted = false;
    this.stopSosAlarm(false);
    this.db.resolveSosAlert(sosId);
    this.render();
  }

  openEditProfileModal() {
    const user = this.db.getActiveUser();
    if (!user) return;
    const existing = document.getElementById("edit-profile-modal");
    if (existing) existing.remove();

    const currentAvatar = window.getUserAvatar ? window.getUserAvatar(user) : (user.avatar || "");
    const safeVal = (v) => String(v || "").replace(/"/g, "&quot;");

    let roleFieldsHTML = "";
    if (user.role === "student") {
      roleFieldsHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Username</label>
            <input type="text" id="ep-name" value="${safeVal(user.name)}" required class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Phone Number</label>
            <input type="text" id="ep-phone" value="${safeVal(user.phone)}" placeholder="+91 98XXXXXXXX" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Branch</label>
            <select id="ep-branch" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white">
              ${["CS", "IT", "AIML", "AIDS", "ECE", "EE", "ME", "CE"].map(b => `<option value="${b}" ${user.branch === b ? "selected" : ""}>${b}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Section</label>
            <input type="text" id="ep-section" value="${safeVal(user.section || 'Section-A')}" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Year</label>
            <select id="ep-year" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white">
              ${["1st Year", "2nd Year", "3rd Year", "4th Year"].map(y => `<option value="${y}" ${user.year === y ? "selected" : ""}>${y}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">CGPA</label>
            <input type="text" id="ep-cgpa" value="${safeVal(user.cgpa)}" placeholder="e.g. 8.95" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Room No</label>
            <input type="text" id="ep-roomNo" value="${safeVal(user.roomNo)}" placeholder="e.g. B-214" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Gender</label>
            <select id="ep-gender" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white">
              <option value="" ${!user.gender ? "selected" : ""}>Prefer not to say</option>
              <option value="Male" ${user.gender === "Male" ? "selected" : ""}>Male</option>
              <option value="Female" ${user.gender === "Female" ? "selected" : ""}>Female</option>
              <option value="Other" ${user.gender === "Other" ? "selected" : ""}>Other</option>
            </select>
          </div>
        </div>
      `;
    } else if (user.role === "faculty") {
      roleFieldsHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Full Name</label>
            <input type="text" id="ep-name" value="${safeVal(user.name)}" required class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Designation</label>
            <input type="text" id="ep-designation" value="${safeVal(user.designation)}" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Department</label>
            <input type="text" id="ep-department" value="${safeVal(user.department)}" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Cabin</label>
            <input type="text" id="ep-cabin" value="${safeVal(user.cabin)}" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Office Hours</label>
            <input type="text" id="ep-officeHours" value="${safeVal(user.officeHours)}" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Phone</label>
            <input type="text" id="ep-phone" value="${safeVal(user.phone)}" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
        </div>
      `;
    } else {
      roleFieldsHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Full Name</label>
            <input type="text" id="ep-name" value="${safeVal(user.name)}" required class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Designation</label>
            <input type="text" id="ep-designation" value="${safeVal(user.designation)}" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Department</label>
            <input type="text" id="ep-department" value="${safeVal(user.department)}" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Office</label>
            <input type="text" id="ep-office" value="${safeVal(user.office)}" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Campus Session</label>
            <input type="text" id="ep-campusSession" value="${safeVal(user.campusSession)}" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Phone</label>
            <input type="text" id="ep-phone" value="${safeVal(user.phone)}" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white" />
          </div>
        </div>
      `;
    }

    const modalHTML = `
      <div id="edit-profile-modal" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-fade-in">
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
          <div class="px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex items-center justify-between shrink-0">
            <div class="flex items-center gap-2.5">
              <i class="fas fa-user-edit"></i>
              <h3 class="text-sm font-black">Edit Profile</h3>
            </div>
            <button onclick="document.getElementById('edit-profile-modal').remove()" class="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white">
              <i class="fas fa-times"></i>
            </button>
          </div>

          <form onsubmit="window.campusApp.handleSaveProfile(event)" class="p-6 space-y-5 overflow-y-auto">
            <div class="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <img id="ep-avatar-preview" src="${currentAvatar}" alt="Profile Preview" class="w-20 h-20 rounded-2xl object-cover ring-2 ring-[#c21717]/30 bg-slate-200 dark:bg-slate-700 shrink-0" />
              <input type="hidden" id="ep-avatar-data" value="${safeVal(currentAvatar)}" />
              <div class="flex-1 text-center sm:text-left space-y-2">
                <p class="text-xs font-bold text-slate-800 dark:text-slate-200">Profile Picture</p>
                <p class="text-[11px] text-slate-500">Upload your own photo or keep the default unknown-user avatar.</p>
                <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <label class="px-3 py-1.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-[11px] font-bold cursor-pointer inline-flex items-center gap-1.5">
                    <i class="fas fa-upload"></i> Upload Photo
                    <input type="file" accept="image/*" class="hidden" onchange="window.campusApp.handleProfileAvatarChange(this)" />
                  </label>
                  <button type="button" onclick="window.campusApp.removeProfileAvatar()" class="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-[11px] font-bold">
                    <i class="fas fa-user-circle mr-1"></i> Reset to Default
                  </button>
                </div>
              </div>
            </div>

            ${roleFieldsHTML}

            <div class="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onclick="document.getElementById('edit-profile-modal').remove()" class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="px-5 py-2 rounded-xl text-xs font-bold bg-[#c21717] hover:bg-[#a41515] text-white shadow-md">
                <i class="fas fa-save mr-1"></i> Save Changes
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML("beforeend", modalHTML);
  }

  handleProfileAvatarChange(input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 256;
        let w = img.width;
        let h = img.height;
        if (w > maxSide || h > maxSide) {
          if (w >= h) {
            h = Math.round((h * maxSide) / w);
            w = maxSide;
          } else {
            w = Math.round((w * maxSide) / h);
            h = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL("image/jpeg", 0.82);
        const preview = document.getElementById("ep-avatar-preview");
        const hidden = document.getElementById("ep-avatar-data");
        if (preview) preview.src = compressed;
        if (hidden) hidden.value = compressed;
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  removeProfileAvatar() {
    const def = window.DEFAULT_USER_AVATAR || "";
    const preview = document.getElementById("ep-avatar-preview");
    const hidden = document.getElementById("ep-avatar-data");
    if (preview) preview.src = def;
    if (hidden) hidden.value = def;
  }

  handleSaveProfile(e) {
    e.preventDefault();
    const user = this.db.getActiveUser();
    if (!user) return;

    const val = (id) => {
      const el = document.getElementById(id);
      return el ? el.value.trim() : undefined;
    };

    const updates = {
      name: val("ep-name") || user.name,
      phone: val("ep-phone") ?? user.phone,
      avatar: val("ep-avatar-data") || window.DEFAULT_USER_AVATAR
    };

    if (user.role === "student") {
      const branch = val("ep-branch") || user.branch;
      const branchNames = {
        CS: "Computer Science & Engineering",
        IT: "Information Technology",
        AIML: "AI & Machine Learning",
        AIDS: "AI & Data Science"
      };
      updates.branch = branch;
      if (branchNames[branch]) updates.branchName = branchNames[branch];
      updates.section = val("ep-section") || user.section;
      updates.year = val("ep-year") || user.year;
      updates.cgpa = val("ep-cgpa") ?? user.cgpa;
      updates.roomNo = val("ep-roomNo") ?? user.roomNo;
      updates.gender = val("ep-gender") ?? user.gender;
    } else if (user.role === "faculty") {
      updates.designation = val("ep-designation") ?? user.designation;
      updates.department = val("ep-department") ?? user.department;
      updates.cabin = val("ep-cabin") ?? user.cabin;
      updates.officeHours = val("ep-officeHours") ?? user.officeHours;
    } else {
      updates.designation = val("ep-designation") ?? user.designation;
      updates.department = val("ep-department") ?? user.department;
      updates.office = val("ep-office") ?? user.office;
      updates.campusSession = val("ep-campusSession") ?? user.campusSession;
    }

    this.db.updateUserProfile(updates);
    const modal = document.getElementById("edit-profile-modal");
    if (modal) modal.remove();
    this.render();
  }

  // ==========================================
  // ADMIN: ALL STUDENTS DIRECTORY & LOCKER UPLOAD
  // ==========================================
  setAdminStudentSearch(q) {
    this.adminStudentSearch = q;
    this.renderAdminStudentDirectory("main-content-area");
  }

  renderAdminStudentDirectory(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const query = (this.adminStudentSearch || "").trim().toLowerCase();
    const allStudents = (this.db.data.users || []).filter(u => u.role !== "college_admin");
    const students = query
      ? allStudents.filter(s =>
          (s.name || "").toLowerCase().includes(query) ||
          (s.rollNo || "").toLowerCase().includes(query) ||
          (s.email || "").toLowerCase().includes(query) ||
          (s.branch || "").toLowerCase().includes(query) ||
          (s.role || "").toLowerCase().includes(query)
        )
      : allStudents;

    container.innerHTML = `
      <div class="space-y-6">
        <div class="bg-white dark:bg-[#1a1c21] p-6 sm:p-8 rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span class="px-2.5 py-0.5 rounded bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-xs font-bold uppercase tracking-wider">
              <i class="fas fa-id-badge"></i> Central User Registry &amp; Access Control
            </span>
            <h2 class="text-2xl font-black mt-2 text-[#212121] dark:text-[#f1f3f5]">Registered Users (${allStudents.length})</h2>
            <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-1">View all registered users and block or unblock access. Blocked emails cannot log in or register new accounts.</p>
          </div>
          <div class="relative w-full md:w-72">
            <i class="fas fa-search absolute left-3.5 top-1/2 -translate-y-1/2 text-[#555555] dark:text-[#9ca3af] text-xs"></i>
            <input type="text" placeholder="Search name, roll no, branch..." value="${this.adminStudentSearch || ''}"
              oninput="window.campusApp.setAdminStudentSearch(this.value)"
              class="w-full pl-9 pr-4 py-2.5 bg-[#f4f4f4] dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] rounded-lg text-xs text-[#212121] dark:text-[#f1f3f5] placeholder-[#555555] dark:placeholder-[#9ca3af] focus:outline-none focus:ring-2 focus:ring-[#c21717]" />
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${students.length === 0 ? `
            <div class="col-span-full py-16 text-center bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700">
              <p class="text-xs font-bold text-slate-500">No students matched "${this.adminStudentSearch}".</p>
            </div>
          ` : students.map(s => {
            const isBlocked = Boolean(s.blocked);
            const tStatus = this.db.isUserPostingTimedOut ? this.db.isUserPostingTimedOut(s) : { timedOut: false };
            return `
              <div class="bg-white dark:bg-[#1a1c21] rounded-xl p-5 border ${isBlocked ? 'border-[#c21717] bg-[#fdf2f2]/30 dark:bg-red-950/20' : tStatus.timedOut ? 'border-amber-400 dark:border-amber-600' : 'border-[#e6e6e6] dark:border-[#2c3038]'} flex flex-col justify-between gap-4">
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-center gap-3 min-w-0">
                    <img src="${window.getUserAvatar ? window.getUserAvatar(s) : s.avatar}" alt="${s.name}" class="w-12 h-12 rounded-lg object-cover border border-[#e6e6e6] dark:border-[#2c3038] shrink-0 bg-[#f4f4f4] dark:bg-[#22252b]" />
                    <div class="min-w-0">
                      <h4 class="text-sm font-bold text-[#212121] dark:text-[#f1f3f5] truncate">${s.name}</h4>
                      <p class="text-xs text-[#c21717] dark:text-red-300 font-mono">${s.role.toUpperCase()} • ${s.rollNo || s.branch || 'NIT KKR'}</p>
                      <p class="text-[11px] text-[#555555] dark:text-[#9ca3af] truncate">${s.email || '—'}</p>
                    </div>
                  </div>
                  <div class="flex flex-col items-end gap-1 shrink-0">
                    <span class="px-2.5 py-0.5 rounded text-[11px] font-bold ${isBlocked ? 'bg-[#c21717] text-white' : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50'}">
                      ${isBlocked ? 'Blocked' : 'Active'}
                    </span>
                    ${tStatus.timedOut ? `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">Timeout (${tStatus.remainingText})</span>` : ''}
                  </div>
                </div>

                <div class="grid grid-cols-3 gap-2 text-[11px] bg-[#f4f4f4] dark:bg-[#22252b] p-3 rounded-lg border border-[#e6e6e6] dark:border-[#2c3038]">
                  <div><span class="text-[#555555] dark:text-[#9ca3af] block">Hostel / Dept</span><strong class="text-[#212121] dark:text-[#f1f3f5]">${s.hostel || s.department || '—'}</strong></div>
                  <div><span class="text-[#555555] dark:text-[#9ca3af] block">Year / CGPA</span><strong class="text-[#212121] dark:text-[#f1f3f5]">${s.year || '—'} ${s.cgpa ? `(${s.cgpa})` : ''}</strong></div>
                  <div><span class="text-[#555555] dark:text-[#9ca3af] block">Mobile</span><strong class="text-[#212121] dark:text-[#f1f3f5]">${s.phone || '—'}</strong></div>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                  <button onclick="window.campusApp.toggleBlockUser('${s.id}', ${!isBlocked})"
                    class="flex-1 py-2 px-3 ${isBlocked ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-[#c21717] hover:bg-[#a41515] text-white'} rounded-lg text-xs font-bold flex items-center justify-center gap-1.5">
                    <i class="fas ${isBlocked ? 'fa-unlock' : 'fa-ban'}"></i> ${isBlocked ? 'Unblock User' : 'Block User'}
                  </button>
                  ${tStatus.timedOut ? `
                    <button onclick="window.campusApp.terminateAdminTimeout('${s.id}')"
                      class="py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5">
                      <i class="fas fa-hourglass-end"></i> Terminate Timeout
                    </button>
                  ` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  async toggleBlockUser(userId, block = true, reportId = null) {
    const target = (this.db.data.users || []).find(u => u && u.id === userId);
    if (!target) return;
    const actionLabel = block ? "BLOCK" : "UNBLOCK";
    const msg = block
      ? `Permanently block ${target.name} (${target.email})? They will be forced to log out on all devices and see "Access blocked!" on login.`
      : `Unblock ${target.name} (${target.email}) so they can access their account again?`;
    if (!confirm(msg)) return;
    const res = await this.db.setUserBlocked(userId, block);
    if (!res || !res.ok) {
      alert((res && res.error) || `Could not ${actionLabel.toLowerCase()} user.`);
      return;
    }
    if (reportId && this.db.updateReportStatus) {
      await this.db.updateReportStatus(reportId, "Resolved", block ? "Account Permanently Blocked" : "Account Unblocked");
    }
    this.renderMainContent();
  }

  openReportModal(ctx) {
    const activeUser = this.db.getActiveUser();
    if (activeUser && this.db.hasUserReportedTarget && this.db.hasUserReportedTarget(activeUser.id, ctx.targetId, ctx.source)) {
      alert("You have already submitted a report for this listing.");
      return;
    }

    const modal = document.getElementById("universal-modal");
    if (!modal) return;
    this._pendingReportCtx = ctx || {};
    const reasons = [
      "Spam or misleading",
      "Scam or fraud",
      "Harassment or hate speech",
      "Inappropriate or offensive content",
      "Impersonation / fake details",
      "Other"
    ];

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-fade-in">
        <div class="bg-white dark:bg-[#1a1c21] rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-[#e6e6e6] dark:border-[#2c3038]">
            <div class="flex items-center gap-2.5">
              <span class="w-8 h-8 rounded-lg bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] flex items-center justify-center">
                <i class="fas fa-flag"></i>
              </span>
              <div>
                <h3 class="text-sm font-black text-[#212121] dark:text-[#f1f3f5]">Report ${this.escapeHTML(ctx.source || 'Content')}</h3>
                <p class="text-[11px] text-[#555555] dark:text-[#9ca3af] truncate max-w-[240px]">${this.escapeHTML(ctx.reportedUserName || 'User')} • ${this.escapeHTML(ctx.targetTitle || '')}</p>
              </div>
            </div>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-[#c21717]"><i class="fas fa-times"></i></button>
          </div>

          <form onsubmit="window.campusApp.handleSubmitReport(event)" class="space-y-3">
            <div id="report-error" class="hidden p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold"></div>
            <div>
              <label class="block text-xs font-bold text-[#212121] dark:text-[#f1f3f5] mb-2">Why are you reporting this?</label>
              <div class="space-y-1.5">
                ${reasons.map((r, idx) => `
                  <label class="flex items-center gap-2.5 p-2.5 rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717] cursor-pointer text-xs text-[#212121] dark:text-[#f1f3f5]">
                    <input type="radio" name="report_reason" value="${r}" ${idx === 0 ? "checked" : ""} class="accent-[#c21717]" />
                    <span class="font-medium">${r}</span>
                  </label>
                `).join("")}
              </div>
            </div>

            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="block text-xs font-bold text-[#212121] dark:text-[#f1f3f5]">Message (Required, max 100 words)</label>
                <span id="report-word-count" class="text-[11px] font-bold text-[#555555] dark:text-[#9ca3af]">0 / 100 words</span>
              </div>
              <textarea id="report-details" rows="3" required oninput="window.campusApp.updateReportWordCount()" placeholder="Describe what happened (max 100 words)..." class="w-full p-2.5 rounded-xl bg-[#f4f4f4] dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] text-xs text-[#212121] dark:text-[#f1f3f5]"></textarea>
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">Cancel</button>
              <button type="submit" class="px-4 py-2 rounded-xl bg-[#c21717] hover:bg-[#a41515] text-white text-xs font-bold">Submit Report</button>
            </div>
          </form>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  updateReportWordCount() {
    const detailsEl = document.getElementById("report-details");
    const countEl = document.getElementById("report-word-count");
    if (!detailsEl || !countEl) return;
    const words = detailsEl.value.trim().split(/\s+/).filter(Boolean).length;
    countEl.textContent = `${words} / 100 words`;
    if (words > 100) {
      countEl.classList.remove("text-[#555555]", "dark:text-[#9ca3af]");
      countEl.classList.add("text-rose-600", "dark:text-rose-400");
    } else {
      countEl.classList.remove("text-rose-600", "dark:text-rose-400");
      countEl.classList.add("text-[#555555]", "dark:text-[#9ca3af]");
    }
  }

  async handleSubmitReport(e) {
    e.preventDefault();
    const ctx = this._pendingReportCtx || {};
    const reasonEl = document.querySelector('input[name="report_reason"]:checked');
    const reason = reasonEl ? reasonEl.value : "Inappropriate content";
    const detailsEl = document.getElementById("report-details");
    const details = detailsEl ? detailsEl.value.trim() : "";
    const errEl = document.getElementById("report-error");
    if (errEl) { errEl.classList.add("hidden"); errEl.textContent = ""; }

    if (!details) {
      if (errEl) {
        errEl.textContent = "Please enter a message describing why you are reporting this.";
        errEl.classList.remove("hidden");
      }
      return;
    }

    const words = details.split(/\s+/).filter(Boolean).length;
    if (words > 100) {
      if (errEl) {
        errEl.textContent = `Message must be 100 words or fewer (currently ${words} words).`;
        errEl.classList.remove("hidden");
      }
      return;
    }

    const res = await this.db.submitUserReport({ ...ctx, reason, details });
    if (!res || !res.ok) {
      if (errEl) {
        errEl.textContent = (res && res.error) || "Could not submit report.";
        errEl.classList.remove("hidden");
      } else {
        alert((res && res.error) || "Could not submit report.");
      }
      return;
    }
    if (window.marketplaceApp) window.marketplaceApp.closeModal();
    alert("Report submitted to College Administration. Thank you for helping keep Campus Sathi safe.");
  }

  renderAdminReportsView(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const reports = this.db.getUserReports ? this.db.getUserReports() : [];
    const users = this.db.data.users || [];

    container.innerHTML = `
      <div class="space-y-6">
        <div class="bg-white dark:bg-[#1a1c21] p-6 sm:p-8 rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717]">
          <span class="px-2.5 py-0.5 rounded bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-xs font-bold uppercase tracking-wider">
            <i class="fas fa-flag"></i> Moderation &amp; Safety Queue
          </span>
          <h2 class="text-2xl font-black mt-2 text-[#212121] dark:text-[#f1f3f5]">User Reports (${reports.length})</h2>
          <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-1">Review reports from Marketplace and Community Complaints. Permanently block access, issue a posting timeout (default 2 days, editable), or send an official warning.</p>
        </div>

        ${reports.length === 0 ? `
          <div class="py-16 text-center bg-white dark:bg-[#1a1c21] rounded-xl border border-dashed border-[#e6e6e6] dark:border-[#2c3038]">
            <i class="fas fa-shield-alt text-3xl text-slate-300 mb-3"></i>
            <p class="text-sm font-bold text-[#212121] dark:text-[#f1f3f5]">No user reports yet</p>
            <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-1">Reports submitted from Marketplace or Community Complaints will appear here.</p>
          </div>
        ` : `
          <div class="space-y-4">
            ${reports.map(r => {
              const targetUser = users.find(u => u && ((r.reportedUserId && u.id === r.reportedUserId) || (r.reportedUserEmail && u.email && u.email.toLowerCase() === r.reportedUserEmail.toLowerCase())));
              const targetId = targetUser ? targetUser.id : r.reportedUserId;
              const isBlocked = Boolean(targetUser && targetUser.blocked);
              const tStatus = (targetUser && this.db.isUserPostingTimedOut) ? this.db.isUserPostingTimedOut(targetUser) : { timedOut: false };
              const when = r.createdAtMs ? new Date(r.createdAtMs).toLocaleString() : "";

              return `
                <div class="bg-white dark:bg-[#1a1c21] rounded-xl p-5 border ${r.status === 'Open' ? 'border-[#c21717]/60' : 'border-[#e6e6e6] dark:border-[#2c3038]'} space-y-4">
                  <div class="flex flex-wrap items-start justify-between gap-3">
                    <div class="space-y-1">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300">${this.escapeHTML(r.source)}</span>
                        <span class="px-2 py-0.5 rounded text-[10px] font-bold ${r.status === 'Open' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'}">${this.escapeHTML(r.status || 'Open')}</span>
                        ${isBlocked ? `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-[#c21717] text-white">Permanently Blocked</span>` : ''}
                        ${tStatus.timedOut ? `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-600 text-white">Timed Out (${tStatus.remainingText} left)</span>` : ''}
                        <span class="text-[11px] text-[#555555] dark:text-[#9ca3af]">${when}</span>
                      </div>
                      <h4 class="text-sm font-bold text-[#212121] dark:text-[#f1f3f5]">
                        Reported User: <span class="text-[#c21717]">${this.escapeHTML(r.reportedUserName)}</span>
                        ${r.reportedUserEmail ? `<span class="text-xs font-mono text-[#555555] dark:text-[#9ca3af]">(${this.escapeHTML(r.reportedUserEmail)})</span>` : ''}
                      </h4>
                      <p class="text-xs text-[#212121] dark:text-[#f1f3f5]"><strong>Reason:</strong> ${this.escapeHTML(r.reason)} &bull; <strong>Item/Post:</strong> ${this.escapeHTML(r.targetTitle)}</p>
                      ${r.details ? `<p class="text-xs text-[#555555] dark:text-[#9ca3af] bg-[#f4f4f4] dark:bg-[#22252b] p-2.5 rounded-lg">${this.escapeHTML(r.details)}</p>` : ''}
                      <p class="text-[11px] text-[#555555] dark:text-[#9ca3af]">Reported by: <strong>${this.escapeHTML(r.reporterName)}</strong>${r.actionTaken ? ` • Action: <strong>${this.escapeHTML(r.actionTaken)}</strong>` : ''}</p>
                    </div>
                  </div>

                  ${targetId ? `
                    <div class="pt-3 border-t border-[#e6e6e6] dark:border-[#2c3038] flex flex-wrap items-center gap-2">
                      <button onclick="window.campusApp.toggleBlockUser('${targetId}', ${!isBlocked}, '${r.id}')"
                        class="px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${isBlocked ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-[#c21717] hover:bg-[#a41515] text-white'}">
                        <i class="fas ${isBlocked ? 'fa-unlock' : 'fa-ban'}"></i> ${isBlocked ? 'Unblock Account' : 'Permanently Block'}
                      </button>

                      <div class="flex items-center gap-1.5 bg-[#f4f4f4] dark:bg-[#22252b] px-2 py-1 rounded-lg border border-[#e6e6e6] dark:border-[#2c3038]">
                        <input type="number" id="timeout-days-${r.id}" min="1" max="365" value="2" class="w-12 px-1.5 py-1 rounded bg-white dark:bg-[#1a1c21] border border-[#e6e6e6] dark:border-[#2c3038] text-xs font-bold text-center" title="Timeout duration in days" />
                        <span class="text-[11px] font-bold text-[#555555] dark:text-[#9ca3af]">days</span>
                        <button onclick="window.campusApp.giveAdminTimeout('${targetId}', '${r.id}')"
                          class="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold">
                          <i class="fas fa-clock mr-1"></i>Timeout Posting
                        </button>
                      </div>
                      ${tStatus.timedOut ? `
                        <button onclick="window.campusApp.terminateAdminTimeout('${targetId}', '${r.id}')"
                          class="px-3 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold">
                          <i class="fas fa-hourglass-end mr-1"></i>Terminate Timeout
                        </button>
                      ` : ''}

                      <button onclick="window.campusApp.sendAdminWarning('${targetId}', '${r.id}')"
                        class="px-3 py-2 bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-lg text-xs font-bold">
                        <i class="fas fa-exclamation-triangle mr-1 text-amber-400"></i>Send Warning
                      </button>

                      ${r.status === 'Open' ? `
                        <button onclick="window.campusApp.dismissAdminReport('${r.id}')"
                          class="ml-auto px-3 py-2 bg-[#f4f4f4] dark:bg-[#22252b] text-[#555555] dark:text-[#9ca3af] hover:text-[#212121] rounded-lg text-xs font-bold">
                          Dismiss
                        </button>
                      ` : ''}
                    </div>
                  ` : `<p class="text-xs text-amber-600 font-semibold">Reported user account could not be matched to a registered user ID.</p>`}
                </div>
              `;
            }).join("")}
          </div>
        `}
      </div>
    `;
  }

  async giveAdminTimeout(userId, reportId = null) {
    const inp = reportId ? document.getElementById(`timeout-days-${reportId}`) : null;
    const days = inp ? Math.max(1, parseInt(inp.value, 10) || 2) : 2;
    const res = await this.db.setUserPostingTimeout(userId, days);
    if (!res || !res.ok) {
      alert((res && res.error) || "Could not apply timeout.");
      return;
    }
    if (reportId && this.db.updateReportStatus) {
      await this.db.updateReportStatus(reportId, "Resolved", `Posting Timeout (${days} days)`);
    }
    alert(`Posting timeout applied for ${days} day(s). User notified.`);
    this.renderMainContent();
  }

  async terminateAdminTimeout(userId, reportId = null) {
    const res = await this.db.setUserPostingTimeout(userId, 0);
    if (!res || !res.ok) {
      alert((res && res.error) || "Could not terminate timeout.");
      return;
    }
    if (reportId && this.db.updateReportStatus) {
      await this.db.updateReportStatus(reportId, "Resolved", "Timeout Terminated");
    }
    alert("User posting timeout terminated.");
    this.renderMainContent();
  }

  async sendAdminWarning(userId, reportId = null) {
    const res = await this.db.sendUserWarning(userId);
    if (!res || !res.ok) {
      alert((res && res.error) || "Could not send warning.");
      return;
    }
    if (reportId && this.db.updateReportStatus) {
      await this.db.updateReportStatus(reportId, "Resolved", "Warning Sent");
    }
    alert("Official warning sent to user's notification panel.");
    this.renderMainContent();
  }

  async dismissAdminReport(reportId) {
    if (this.db.updateReportStatus) {
      await this.db.updateReportStatus(reportId, "Dismissed", "Dismissed by Admin");
    }
    this.renderMainContent();
  }

  openAdminStudentDocsModal(studentId) {
    const modal = document.getElementById("universal-modal");
    const student = (this.db.data.users || []).find(u => u.id === studentId);
    if (!modal || !student) return;

    const docs = this.db.getDocumentsForUser(student);
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[85vh] overflow-y-auto space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white">${student.name}'s Digital Locker</h3>
              <p class="text-xs text-slate-500">Roll: ${student.rollNo || 'N/A'} • ${student.branch || 'CS'}</p>
            </div>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-white"><i class="fas fa-times text-lg"></i></button>
          </div>
          <div class="space-y-2.5">
            ${docs.map(d => `
              <div class="p-3.5 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <h4 class="text-xs font-bold text-slate-900 dark:text-white truncate">${d.title}</h4>
                  <p class="text-[11px] text-slate-500">${d.category} • ${d.issueDate} • ${d.size}${d.uploadedBy ? ' • By ' + d.uploadedBy : ''}</p>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button onclick="window.vaultApp.previewDocumentById('${d.id}')" class="px-2.5 py-1 bg-slate-200 dark:bg-slate-700 rounded-lg text-[11px] font-bold">Preview</button>
                  <button onclick="window.vaultApp.downloadDocument('${d.id}')" class="px-2.5 py-1 bg-[#c21717] text-white rounded-lg text-[11px] font-bold"><i class="fas fa-download"></i></button>
                </div>
              </div>
            `).join('')}
          </div>
          <div class="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-700">
            <button onclick="window.vaultApp.openUploadModal('${student.id}', 'student_documents')" class="px-4 py-2 bg-[#c21717] text-white rounded-xl text-xs font-bold">
              + Upload Another Document
            </button>
          </div>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  // ==========================================
  // ADMIN DEPARTMENT ACCESS (ATTACHED TIMETABLE & FACULTY DIRECTORY)
  // ==========================================
  renderAdminDepartments(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const facultyList = this.db.data.officialFacultyList || [];
    const timetables = this.db.data.departmentTimetables || {};

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Banner -->
        <div class="bg-white dark:bg-[#1a1c21] p-6 sm:p-8 rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span class="px-2.5 py-0.5 rounded bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-xs font-bold uppercase tracking-wider">
              <i class="fas fa-university"></i> Computer Engineering Department
            </span>
            <h2 class="text-2xl font-black mt-2 text-[#212121] dark:text-[#f1f3f5]">Department Access, Faculty & Timetables</h2>
            <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-1">Official faculty directory from <strong>nitkkr.ac.in</strong> and complete Odd Sem 2026-27 schedules for CS, IT, AIML, AIDS.</p>
          </div>

          <button onclick="window.print()" class="px-4 py-2 bg-[#f4f4f4] dark:bg-[#22252b] hover:border-[#c21717] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038] rounded-lg text-xs font-bold flex items-center gap-2">
            <i class="fas fa-print text-[#c21717]"></i> Print Records
          </button>
        </div>

          


        <!-- Section 1: Official Faculty Directory -->
        <div class="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <i class="fas fa-chalkboard-teacher text-[#c21717]"></i> Official Faculty Directory (Computer Engineering Dept)
              </h3>
              <p class="text-xs text-slate-500">Source: National Institute of Technology Kurukshetra (nitkkr.ac.in)</p>
            </div>

          

            <span class="px-3 py-1 bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300 rounded-xl text-xs font-bold">
              ${facultyList.length} Professors
            </span>
          </div>

          


          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            ${facultyList.map(f => `
              <div class="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-2">
                <div class="flex items-start justify-between">
                  <div>
                    <h4 class="text-sm font-bold text-slate-900 dark:text-white">${f.name}</h4>
                    <p class="text-xs text-[#c21717] dark:text-red-300 font-semibold">${f.designation}</p>
                  </div>

          

                  <span class="text-[10px] font-mono text-slate-400 font-bold">${f.cabin}</span>
                </div>

          

                <p class="text-[11px] text-slate-500 leading-tight"><strong>Specialization:</strong> ${f.specialization}</p>
                <div class="pt-2 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                  <span>${f.qualification}</span>
                  <a href="mailto:${f.email}" class="text-[#c21717] hover:underline">${f.email}</a>
                </div>

          

              </div>

          

            `).join('')}
          </div>

          

        </div>

          


        <!-- Section 2: Attached Department Timetables (CS, IT, AIML, AIDS) -->
        <div class="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <i class="fas fa-calendar-alt text-[#c21717]"></i> Course-Wise Timetables (Odd Sem 2026-27 • Sem III)
              </h3>
              <p class="text-xs text-slate-500">Official schedule attached for all functional CS branches.</p>
            </div>

          

            <button onclick="window.campusApp.navigate('academic')" class="text-xs font-bold text-[#c21717] hover:underline">
              Open Interactive View
            </button>
          </div>

          


          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            ${Object.keys(timetables).map(code => {
              const b = timetables[code];
              return `
                <div class="p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
                  <div class="flex items-center justify-between">
                    <span class="px-2.5 py-0.5 rounded-lg text-xs font-black uppercase bg-[#c21717] text-white">${code}</span>
                    <span class="text-[11px] text-slate-400 font-bold">${b.semester}</span>
                  </div>

          

                  <h4 class="text-xs font-bold text-slate-900 dark:text-white leading-snug">${b.courseName}</h4>
                  <p class="text-[11px] text-slate-500">Sections: <strong>${Object.keys(b.sections).join(", ")}</strong></p>
                  <button 
                    onclick="window.academicApp.setBranch('${code}'); window.campusApp.navigate('academic');"
                    class="w-full py-1.5 bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 rounded-xl text-xs font-bold hover:bg-[#a41515] hover:text-white transition-all">
                    Inspect Timetable
                  </button>
                </div>

          

              `;
            }).join('')}
          </div>

          

        </div>

          

      </div>
    `;
  }

  // Notifications
  renderNotificationsView(containerId, user) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const dbNotifs = this.db.getNotificationsForUser(user);

    // Also include AI notices as notification cards
    const notices = this.db.getNotices().map(n => ({
      id: "notice-" + n.id,
      noticeId: n.id,
      type: "notice",
      icon: "fa-bullhorn",
      title: n.title,
      desc: n.aiSummary ? n.aiSummary.deadlines : n.content,
      time: n.date,
      read: true
    }));

    const allNotifs = [...dbNotifs, ...notices];
    const unreadCount = allNotifs.filter(n => !n.read).length;

    if (allNotifs.length === 0) {
      container.innerHTML = `
        <div class="py-20 text-center bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-8">
          <i class="fas fa-bell text-slate-300 text-4xl mb-3"></i>
          <h3 class="text-base font-bold text-slate-700 dark:text-slate-200">No Notifications Yet</h3>
          <p class="text-xs text-slate-400 mt-1">You will receive alerts for notices, classroom invites, and announcements here.</p>
        </div>`;
      return;
    }

    container.innerHTML = `
      <div class="space-y-4">
        <div class="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">Notifications & Alerts</h2>
            <p class="text-xs text-slate-500 mt-1">Personalized for: <strong>${user.name}</strong> (${user.role.replace('_', ' ')})</p>
          </div>
          <div class="flex items-center gap-2">
            <span class="px-3 py-1 rounded-full text-xs font-bold bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300">
              ${unreadCount} Unread
            </span>
            ${unreadCount > 0 ? `
              <button onclick="window.campusApp.markAllRead()" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-xs font-bold text-slate-700 dark:text-slate-200">
                Mark All Read
              </button>
            ` : ''}
          </div>
        </div>

        <div class="space-y-3">
          ${allNotifs.map(n => {
            const typeColors = {
              urgent: "bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-400",
              notice: "bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-400",
              classroom_invite: "bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300",
              academic: "bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300",
              hostel: "bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-400",
              info: "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400"
            };
            const colorClass = typeColors[n.type] || typeColors.info;
            const redir = this._resolveNotificationRedirect(n);
            const hasRedirect = Boolean(redir && (redir.action || redir.noticeId));
            return `
              <div ${hasRedirect ? `onclick="window.campusApp.openNotificationTarget('${n.id}')"` : ''} class="bg-white dark:bg-slate-800 rounded-3xl p-5 border ${n.read ? 'border-slate-200 dark:border-slate-700/60' : 'border-[#c21717]/30 dark:border-red-900/50 ring-1 ring-[#c21717]/30'} shadow-sm flex items-start gap-4 ${hasRedirect ? 'cursor-pointer hover:border-[#c21717] transition-colors' : ''}">
                <span class="w-10 h-10 rounded-2xl ${colorClass} flex items-center justify-center font-bold text-sm shrink-0">
                  <i class="fas ${n.icon || 'fa-bell'}"></i>
                </span>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center justify-between gap-2">
                    <h4 class="text-sm font-bold text-slate-900 dark:text-white">${n.title}</h4>
                    <span class="text-[11px] text-slate-400 shrink-0">${this.formatLiveDateTime(n.createdAtMs || n.timestamp, n.time)}</span>
                  </div>
                  <p class="text-xs text-slate-600 dark:text-slate-300 mt-1">${n.desc || ''}</p>
                  <div class="mt-2.5 flex flex-wrap items-center gap-2">
                    ${n.type === 'classroom_invite' && n.inviteStatus === 'pending' ? `
                      <button onclick="window.campusApp.respondClassroomInvite('${n.id}', true)" class="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl">
                        <i class="fas fa-check mr-1"></i> Accept & Join Classroom
                      </button>
                      <button onclick="window.campusApp.respondClassroomInvite('${n.id}', false)" class="px-3 py-1.5 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl">
                        Decline
                      </button>
                    ` : n.type === 'classroom_invite' ? `
                      <span class="px-2.5 py-1 rounded-lg text-[11px] font-bold ${n.inviteStatus === 'accepted' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-slate-100 text-slate-500'}">
                        ${n.inviteStatus === 'accepted' ? 'Joined Classroom ✓' : 'Declined'}
                      </span>
                    ` : ''}
                    ${redir && redir.noticeId ? `
                      <button onclick="event.stopPropagation(); window.campusApp.openNotificationTarget('${n.id}')" class="px-3 py-1.5 bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-xs font-bold rounded-xl hover:bg-[#a41515] hover:text-white transition-colors">
                        View AI Breakdown
                      </button>
                    ` : ''}
                    ${redir && redir.action === 'open_marketplace_chat' ? `
                      <button onclick="event.stopPropagation(); window.campusApp.openNotificationTarget('${n.id}')" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors">
                        <i class="fas fa-comments mr-1"></i> Open Chat
                      </button>
                    ` : ''}
                    ${redir && redir.action === 'open_community_complaint' ? `
                      <button onclick="event.stopPropagation(); window.campusApp.openNotificationTarget('${n.id}')" class="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition-colors">
                        <i class="fas fa-bullhorn mr-1"></i> Open Complaint
                      </button>
                    ` : ''}
                    ${'' /* open_appointments temporarily hidden */}
                    ${redir && redir.action === 'open_approvals' ? `
                      <button onclick="event.stopPropagation(); window.campusApp.openNotificationTarget('${n.id}')" class="px-3 py-1.5 bg-[#c21717] hover:bg-[#a41515] text-white text-xs font-bold rounded-xl transition-colors">
                        <i class="fas fa-user-check mr-1"></i> Review Registration
                      </button>
                    ` : ''}
                    ${redir && redir.action === 'open_reports' ? `
                      <button onclick="event.stopPropagation(); window.campusApp.openNotificationTarget('${n.id}')" class="px-3 py-1.5 bg-[#c21717] hover:bg-[#a41515] text-white text-xs font-bold rounded-xl transition-colors">
                        <i class="fas fa-flag mr-1"></i> Review Report
                      </button>
                    ` : ''}
                  </div>
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  markAllRead() {
    const user = this.db.getActiveUser();
    if (!user) return;
    if (this.db.markAllNotificationsRead) {
      this.db.markAllNotificationsRead(user);
    }
    this.render();
  }

  _resolveNotificationRedirect(n) {
    if (!n) return null;
    if (n.action) {
      return {
        action: n.action,
        itemId: n.itemId || "",
        partnerName: n.partnerName || "",
        itemTitle: n.itemTitle || "Listing",
        issueId: n.issueId || "",
        noticeId: n.noticeId || ""
      };
    }
    if (n.noticeId) {
      return { noticeId: n.noticeId };
    }
    const title = String(n.title || "");
    const mktMatch = title.match(/^(?:New Marketplace Message from|Call Request from|Call Request Approved by)\s+(.+)$/i);
    if (mktMatch) {
      const partnerName = mktMatch[1].trim();
      const descMatch = String(n.desc || "").match(/^Re:\s*(.+?)(?:\s+[—\-]|$)/);
      const itemTitle = descMatch ? descMatch[1].trim() : "Listing";
      const items = this.db.getMarketplaceItems ? this.db.getMarketplaceItems() : [];
      const found = items.find(i => i && i.title && i.title.trim().toLowerCase() === itemTitle.toLowerCase());
      let resolvedItemId = found ? found.id : "";
      if (!resolvedItemId && this.db.data && this.db.data.marketplaceChats) {
        const active = this.db.getActiveUser ? this.db.getActiveUser() : null;
        if (active && active.name) {
          const suffix = `__${[active.name, partnerName].sort((a, b) => a.localeCompare(b)).join("<->")}`.toLowerCase();
          const chatKey = Object.keys(this.db.data.marketplaceChats).find(k => k.toLowerCase().endsWith(suffix));
          if (chatKey) resolvedItemId = chatKey.split("__")[0];
        }
      }
      return {
        action: "open_marketplace_chat",
        convKey: n.convKey || "",
        itemId: resolvedItemId,
        partnerName,
        itemTitle
      };
    }
    if (/complaint/i.test(title) || n.type === "hostel") {
      return {
        action: "open_community_complaint",
        issueId: n.issueId || ""
      };
    }
    return null;
  }

  openNotificationTarget(notifId) {
    const user = this.db.getActiveUser();
    const list = this.db.getNotificationsForUser ? this.db.getNotificationsForUser(user) : [];
    let n = list.find(x => x && x.id === notifId);
    if (!n && String(notifId).startsWith("notice-")) {
      const noticeId = String(notifId).replace(/^notice-/, "");
      if (this.openNoticeModal) this.openNoticeModal(noticeId);
      return;
    }
    if (!n) return;
    if (this.db.markNotificationRead) {
      this.db.markNotificationRead(notifId);
    }

    const redir = this._resolveNotificationRedirect(n);
    if (!redir) return;

    if (redir.action === "open_marketplace_chat") {
      this.navigate("marketplace");
      setTimeout(() => {
        if (window.marketplaceApp && redir.partnerName) {
          window.marketplaceApp.openChatModal(redir.itemId || "", redir.partnerName, redir.itemTitle || "Listing");
        }
      }, 80);
      return;
    }

    if (redir.action === "open_community_complaint") {
      if (window.complaintsMessApp && redir.issueId) {
        window.complaintsMessApp.expandedComments[redir.issueId] = true;
      }
      this.navigate("community_complaints");
      return;
    }

    if (redir.action === "open_appointments") {
      this.navigate("appointments");
      return;
    }

    if (redir.action === "open_approvals") {
      this.navigate("pending_approvals");
      return;
    }

    if (redir.action === "open_reports") {
      this.navigate("reports");
      return;
    }

    if (redir.noticeId) {
      this.openNoticeModal(redir.noticeId);
    }
  }

  // ==========================================
  // FACULTY APPOINTMENTS MODULE (STUDENT & FACULTY)
  // ==========================================
  renderAppointmentsView(containerId, user) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (user.role === "faculty") {
      this._renderFacultyAppointmentsView(container, user);
    } else {
      this._renderStudentAppointmentsView(container, user);
    }
  }

  _renderStudentAppointmentsView(container, user) {
    const faculties = this.db.getAllFaculties();
    const myAppointments = this.db.getAppointments().filter(a => a.studentId === user.id);
    const todayIso = new Date().toISOString().split("T")[0];

    container.innerHTML = `
      <div class="space-y-6 animate-fade-in">
        <!-- Banner -->
        <div class="bg-white dark:bg-[#1a1c21] p-6 rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div class="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-xs font-bold uppercase tracking-wider mb-2">
              <i class="fas fa-calendar-plus"></i> Faculty Meeting Scheduler
            </div>
            <h2 class="text-2xl font-extrabold tracking-tight text-[#212121] dark:text-[#f1f3f5]">Book Faculty Appointment</h2>
            <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-1">Select any faculty listed on the platform, pick your preferred date, and track approval with confirmed meeting time.</p>
          </div>
          <div class="flex items-center gap-3 text-xs">
            <div class="px-4 py-2.5 bg-[#f4f4f4] dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] rounded-lg text-center">
              <div class="text-lg font-black text-[#212121] dark:text-[#f1f3f5]">${faculties.length}</div>
              <div class="text-[10px] text-[#555555] dark:text-[#9ca3af] uppercase font-bold">Listed Faculty</div>
            </div>
            <div class="px-4 py-2.5 bg-[#fdf2f2] dark:bg-red-950/40 border border-[#c21717]/20 dark:border-red-900/50 rounded-lg text-center">
              <div class="text-lg font-black text-[#c21717] dark:text-red-300">${myAppointments.filter(a => a.status === "Approved").length}</div>
              <div class="text-[10px] text-[#c21717] dark:text-red-400 uppercase font-bold">Approved</div>
            </div>
          </div>
        </div>

        <!-- My Appointment Requests -->
        <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <i class="fas fa-clock text-[#c21717]"></i> My Appointment Requests
            </h3>
            <span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">${myAppointments.length} Total</span>
          </div>

          ${myAppointments.length === 0 ? `
            <div class="p-6 text-center rounded-2xl bg-slate-50 dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700">
              <p class="text-xs text-slate-500">You haven't requested any faculty appointments yet. Choose a faculty member below to book one.</p>
            </div>
          ` : `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              ${myAppointments.map(apt => {
                const badgeCls = apt.status === "Approved"
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                  : apt.status === "Rejected"
                    ? "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300"
                    : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300";
                return `
                  <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <h4 class="text-sm font-bold text-slate-900 dark:text-white">${apt.facultyName}</h4>
                        <p class="text-[11px] text-slate-500">${apt.facultyDesignation || 'Faculty'} • Cabin: ${apt.facultyCabin || 'CE Dept'}</p>
                      </div>
                      <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${badgeCls}">${apt.status}</span>
                    </div>
                    <div class="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                      <p><strong>Requested Date:</strong> ${apt.requestedDate}</p>
                      <p><strong>Purpose:</strong> ${apt.purpose}</p>
                      ${apt.status === "Approved" ? `
                        <p class="text-emerald-600 dark:text-emerald-400 font-bold">
                          <i class="fas fa-check-circle mr-1"></i> Confirmed Meeting Time: ${apt.meetingTime}
                        </p>
                      ` : ""}
                      ${apt.facultyNote ? `<p class="text-[11px] italic text-slate-500">Faculty Note: "${apt.facultyNote}"</p>` : ""}
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          `}
        </div>

        <!-- All Listed Faculty -->
        <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <i class="fas fa-chalkboard-teacher text-[#c21717]"></i> Registered Faculty Accounts
              </h3>
              <p class="text-xs text-slate-500">Faculty members with an active account on the portal. Click "Request Appointment" to choose a date.</p>
            </div>
            <div class="relative w-full sm:w-64">
              <i class="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
              <input type="text" id="apt-faculty-search" oninput="window.campusApp.filterAppointmentsFaculty(this.value)" placeholder="Search faculty or topic..." class="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:ring-2 focus:ring-[#c21717]" />
            </div>
          </div>

          <div id="apt-faculty-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            ${faculties.map((f, idx) => `
              <div class="apt-faculty-card p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-4" data-search="${(f.name + ' ' + f.designation + ' ' + (f.specialization || '') + ' ' + (f.cabin || '')).toLowerCase()}">
                <div class="space-y-2">
                  <div class="flex items-start justify-between gap-2">
                    <div class="w-10 h-10 rounded-xl bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 flex items-center justify-center font-black text-sm shrink-0">
                      ${(f.name || 'F').replace(/^Dr\.\s*/i, '').charAt(0)}
                    </div>
                    <span class="px-2 py-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                      <i class="fas fa-door-open mr-1"></i>${f.cabin || 'CE Dept'}
                    </span>
                  </div>
                  <div>
                    <h4 class="text-sm font-bold text-slate-900 dark:text-white">${f.name}</h4>
                    <p class="text-[11px] font-semibold text-[#c21717] dark:text-red-300">${f.designation}</p>
                  </div>
                  <p class="text-[11px] text-slate-500 line-clamp-2">${f.specialization || 'Computer Engineering'}</p>
                  <p class="text-[10px] text-slate-400"><i class="fas fa-envelope mr-1"></i>${f.email}</p>
                </div>
                <button
                  onclick="window.campusApp.openBookAppointmentModal(${idx}, '${todayIso}')"
                  class="w-full py-2.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold transition-all shadow-sm">
                  <i class="fas fa-calendar-plus mr-1.5"></i> Request Appointment
                </button>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    `;
  }

  filterAppointmentsFaculty(query) {
    const q = (query || "").trim().toLowerCase();
    document.querySelectorAll(".apt-faculty-card").forEach(card => {
      const hay = card.getAttribute("data-search") || "";
      card.classList.toggle("hidden", q !== "" && !hay.includes(q));
    });
  }

  openBookAppointmentModal(facultyIndex, minDate) {
    const faculties = this.db.getAllFaculties();
    const f = faculties[facultyIndex];
    if (!f) return;
    const modal = document.getElementById("universal-modal");
    if (!modal) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
            <div>
              <h3 class="text-base font-black text-slate-900 dark:text-white">Request Faculty Appointment</h3>
              <p class="text-xs text-[#c21717] dark:text-red-300 font-semibold">${f.name} • ${f.cabin || 'CE Dept'}</p>
            </div>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600"><i class="fas fa-times"></i></button>
          </div>
          <form onsubmit="window.campusApp.handleBookAppointment(event, ${facultyIndex})" class="mt-4 space-y-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Preferred Meeting Date</label>
              <input type="date" id="apt-date" min="${minDate}" value="${minDate}" required class="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-[#c21717]" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Purpose / Discussion Topic</label>
              <textarea id="apt-purpose" rows="3" required placeholder="e.g., B.Tech project guidance, doubt in CSPC 201, LOR request..." class="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-[#c21717]"></textarea>
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-500">Cancel</button>
              <button type="submit" class="px-5 py-2.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold shadow-md">
                Send Request
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  handleBookAppointment(e, facultyIndex) {
    e.preventDefault();
    const faculties = this.db.getAllFaculties();
    const f = faculties[facultyIndex];
    const user = this.db.getActiveUser();
    if (!f || !user) return;

    const requestedDate = document.getElementById("apt-date").value;
    const purpose = document.getElementById("apt-purpose").value.trim();

    this.db.requestAppointment({
      facultyName: f.name,
      facultyEmail: f.email || "",
      facultyCabin: f.cabin || "CE Dept",
      facultyDesignation: f.designation || "Faculty",
      studentId: user.id,
      studentName: user.name || user.email || "Student",
      studentRollNo: user.rollNo || "",
      studentBranch: user.branch || "",
      studentEmail: user.email || "",
      requestedDate,
      purpose
    });

    window.marketplaceApp.closeModal();
    this.render();
    alert(`Appointment request sent to ${f.name} for ${requestedDate}!`);
  }

  _renderFacultyAppointmentsView(container, user) {
    const allApts = this.db.getAppointments();
    const myApts = allApts.filter(a =>
      (a.facultyEmail && user.email && a.facultyEmail.toLowerCase() === user.email.toLowerCase()) ||
      (a.facultyName && user.name && a.facultyName.toLowerCase() === user.name.toLowerCase())
    );
    const pending = myApts.filter(a => a.status === "Pending");
    const processed = myApts.filter(a => a.status !== "Pending");

    container.innerHTML = `
      <div class="space-y-6 animate-fade-in">
        <!-- Banner -->
        <div class="bg-white dark:bg-[#1a1c21] p-6 rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div class="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-xs font-bold uppercase tracking-wider mb-2">
              <i class="fas fa-calendar-check"></i> Faculty Appointment Desk
            </div>
            <h2 class="text-2xl font-extrabold tracking-tight text-[#212121] dark:text-[#f1f3f5]">Student Appointment Requests</h2>
            <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-1">Approve or reject incoming meeting requests and assign a specific meeting time for students.</p>
          </div>
          <div class="flex items-center gap-3 text-xs">
            <div class="px-4 py-2.5 bg-[#f4f4f4] dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] rounded-lg text-center">
              <div class="text-lg font-black text-[#c21717] dark:text-red-400">${pending.length}</div>
              <div class="text-[10px] text-[#555555] dark:text-[#9ca3af] uppercase font-bold">Pending</div>
            </div>
            <div class="px-4 py-2.5 bg-[#f4f4f4] dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] rounded-lg text-center">
              <div class="text-lg font-black text-emerald-600 dark:text-emerald-400">${myApts.filter(a => a.status === "Approved").length}</div>
              <div class="text-[10px] text-[#555555] dark:text-[#9ca3af] uppercase font-bold">Approved</div>
            </div>
          </div>
        </div>

        <!-- Pending Requests -->
        <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
          <h3 class="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <i class="fas fa-inbox text-amber-500"></i> Pending Requests (${pending.length})
          </h3>
          ${pending.length === 0 ? `
            <div class="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700">
              <i class="fas fa-check-circle text-2xl text-emerald-500 mb-2"></i>
              <p class="text-xs text-slate-500">No pending appointment requests right now.</p>
            </div>
          ` : `
            <div class="space-y-4">
              ${pending.map(apt => `
                <div class="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-4">
                  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 class="text-sm font-bold text-slate-900 dark:text-white">${apt.studentName} ${apt.studentRollNo ? `(${apt.studentRollNo})` : ''}</h4>
                      <p class="text-[11px] text-slate-500">${apt.studentBranch ? apt.studentBranch + ' • ' : ''}${apt.studentEmail || ''}</p>
                    </div>
                    <span class="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                      <i class="fas fa-calendar-day mr-1"></i> Requested: ${apt.requestedDate}
                    </span>
                  </div>
                  <p class="text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                    <strong>Purpose:</strong> ${apt.purpose}
                  </p>
                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                    <div>
                      <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Meeting Time (for Approval)</label>
                      <input type="time" id="apt-time-${apt.id}" value="11:30" class="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Optional Note / Cabin</label>
                      <input type="text" id="apt-note-${apt.id}" placeholder="e.g., Meet at Cabin ${user.cabin || 'CE Dept'}" class="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
                    </div>
                    <div class="flex items-center gap-2">
                      <button onclick="window.campusApp.handleFacultyAppointmentAction('${apt.id}', 'Approved')" class="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold">
                        <i class="fas fa-check mr-1"></i> Approve
                      </button>
                      <button onclick="window.campusApp.handleFacultyAppointmentAction('${apt.id}', 'Rejected')" class="flex-1 py-2.5 px-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold">
                        <i class="fas fa-times mr-1"></i> Reject
                      </button>
                    </div>
                  </div>
                </div>
              `).join("")}
            </div>
          `}
        </div>

        <!-- Scheduled / Past -->
        <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
          <h3 class="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <i class="fas fa-history text-[#c21717]"></i> Scheduled & Past Appointments (${processed.length})
          </h3>
          ${processed.length === 0 ? `
            <p class="text-xs text-slate-500">No approved or rejected appointments yet.</p>
          ` : `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              ${processed.map(apt => `
                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1.5">
                  <div class="flex items-center justify-between">
                    <h4 class="text-sm font-bold text-slate-900 dark:text-white">${apt.studentName} ${apt.studentRollNo ? `(${apt.studentRollNo})` : ''}</h4>
                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${apt.status === 'Approved' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">${apt.status}</span>
                  </div>
                  <p class="text-xs text-slate-600 dark:text-slate-300">Date: <strong>${apt.requestedDate}</strong> ${apt.meetingTime ? `• Time: <strong class="text-emerald-600">${apt.meetingTime}</strong>` : ''}</p>
                  <p class="text-[11px] text-slate-500">${apt.purpose}</p>
                  ${apt.facultyNote ? `<p class="text-[11px] italic text-slate-400">Note: ${apt.facultyNote}</p>` : ''}
                </div>
              `).join("")}
            </div>
          `}
        </div>
      </div>
    `;
  }

  handleFacultyAppointmentAction(appointmentId, status) {
    const timeEl = document.getElementById(`apt-time-${appointmentId}`);
    const noteEl = document.getElementById(`apt-note-${appointmentId}`);
    const rawTime = timeEl ? timeEl.value : "";
    const note = noteEl ? noteEl.value.trim() : "";

    let formattedTime = rawTime;
    if (status === "Approved" && rawTime && rawTime.includes(":")) {
      const [hh, mm] = rawTime.split(":").map(Number);
      const period = hh >= 12 ? "PM" : "AM";
      const h12 = hh % 12 || 12;
      formattedTime = `${h12}:${String(mm).padStart(2, "0")} ${period}`;
    }

    if (status === "Approved" && !formattedTime) {
      alert("Please select a meeting time before approving.");
      return;
    }

    this.db.respondToAppointment(appointmentId, status, formattedTime, note);
    this.render();
  }

  // ==========================================
  // AUTHENTICATION GATE (LOGIN / 3-ROLE SIGNUP + EMAIL VERIFICATION)
  // ==========================================
  handleLogout() {
    this.db.logout();
    this.activeView = "profile";
    this.render();
  }

  renderAuthGate(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    this._authTab = this._authTab || "login";
    this._signupRole = this._signupRole || "student";
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("mode") === "resetPassword" && urlParams.get("oobCode")) {
      this._resetOobCode = urlParams.get("oobCode");
      this._authTab = "reset_confirm";
    }
    const pendingRaw = sessionStorage.getItem("nitkkr_pending_signup") || localStorage.getItem("nitkkr_pending_signup");
    const pendingSignup = pendingRaw ? JSON.parse(pendingRaw) : null;

    const isSignupGrid = false;
    const isFocusedSignup = !this._authPendingAdminMsg && !pendingSignup && this._authTab === "signup";
    const isForgot = !this._authPendingAdminMsg && !pendingSignup && this._authTab === "forgot";
    const cardMaxW = "max-w-md";

    container.innerHTML = `
      <div class="min-h-[88vh] flex items-center justify-center py-6 px-4 animate-fade-in">
        <div class="w-full ${cardMaxW} bg-white dark:bg-[#1a1c21] rounded-xl shadow-lg border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] overflow-hidden">
          <!-- Header -->
          <div class="bg-white dark:bg-[#1a1c21] p-6 text-[#212121] dark:text-[#f1f3f5] flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e6e6e6] dark:border-[#2c3038]">
            <div class="flex items-center gap-4">
              <img src="assets/nitkkr-logo.jpg" alt="Campus Sathi" class="w-14 h-14 rounded-lg object-cover border border-[#e6e6e6] shrink-0" />
              <div>
                <h1 class="text-xl font-black tracking-tight text-[#212121] dark:text-[#f1f3f5]">Campus Sathi</h1>
                <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-0.5">Campus Access • Student, Faculty, Health Centre &amp; Admin</p>
              </div>
            </div>
            ${isSignupGrid || isFocusedSignup || isForgot ? `
              <div class="flex items-center gap-2 shrink-0">
                <button type="button" onclick="window.campusApp.switchAuthTab('login')" class="px-3.5 py-2 rounded-lg bg-[#c21717] hover:bg-[#a41515] text-white text-xs font-bold">
                  <i class="fas fa-arrow-left mr-1.5"></i> Login
                </button>
              </div>
            ` : ''}
          </div>

          ${this._authPendingAdminMsg ? `
            <div class="p-6 sm:p-8 space-y-5 text-center">
              <div class="w-16 h-16 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-300 flex items-center justify-center text-2xl">
                <i class="fas fa-user-clock"></i>
              </div>
              <h2 class="text-lg font-black text-slate-900 dark:text-white">Awaiting College Administration Approval</h2>
              <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${this._authPendingAdminMsg}</p>
              <button onclick="window.campusApp._authPendingAdminMsg = null; window.campusApp.switchAuthTab('login');" class="w-full py-3 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold">
                Back to Login
              </button>
            </div>
          ` : pendingSignup ? `
            <!-- Email Verification Waiting Step -->
            <div class="p-6 sm:p-8 space-y-5">
              <div class="text-center space-y-2">
                <div class="w-14 h-14 mx-auto rounded-2xl bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 flex items-center justify-center text-2xl">
                  <i class="fas fa-envelope-open-text"></i>
                </div>
                <h2 class="text-lg font-black text-slate-900 dark:text-white">Verify Your Institute Email</h2>
                <p class="text-xs text-slate-500">
                  We sent a Firebase verification link to <strong class="text-slate-800 dark:text-slate-200">${pendingSignup.email}</strong>.
                  Click the link in your inbox, then click the button below.
                </p>
                ${pendingSignup.role !== "student" ? `
                  <p class="text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 p-2.5 rounded-xl border border-amber-200 dark:border-amber-800">
                    Step 2 of 2: After email verification, your ${pendingSignup.role === 'faculty' ? 'Faculty' : 'Health Centre'} request will be sent to College Administration for approval.
                  </p>
                ` : ""}
              </div>

              <div id="auth-verify-error" class="hidden p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold"></div>

              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">6-Digit Verification OTP</label>
                <input type="text" id="auth-verify-otp" maxlength="6" inputmode="numeric" pattern="[0-9]*" placeholder="Enter 6-digit code from email" class="w-full p-3 text-center tracking-[0.35em] font-mono font-bold rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>

              <div class="space-y-2.5">
                <button id="btn-check-verified" onclick="window.campusApp.handleCheckEmailVerified()" class="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md">
                  <i class="fas fa-check-circle mr-1.5"></i> Verify OTP & Complete Signup
                </button>
                <button onclick="window.campusApp.handleResendVerification()" class="w-full py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold">
                  <i class="fas fa-paper-plane mr-1.5"></i> Resend OTP
                </button>
                <button onclick="sessionStorage.removeItem('nitkkr_pending_signup'); localStorage.removeItem('nitkkr_pending_signup'); window.campusApp.render();" class="w-full py-2 text-xs font-bold text-slate-400 hover:text-slate-600">
                  Cancel & Start Over
                </button>
              </div>
            </div>
          ` : this._authTab === "reset_confirm" ? `
            <div class="space-y-4">
              <div class="flex items-center justify-between">
                <div>
                  <h2 class="text-base font-extrabold text-slate-900 dark:text-white">Set New Password</h2>
                  <p class="text-[11px] text-slate-500">Enter a new password for your Campus Sathi account</p>
                </div>
                <button type="button" onclick="window.history.replaceState({}, '', window.location.pathname); window.campusApp._resetOobCode=null; window.campusApp.switchAuthTab('login')" class="text-xs font-bold text-slate-500 hover:text-amber-600">
                  Back to Login
                </button>
              </div>
              <form onsubmit="window.campusApp.handleConfirmPasswordReset(event)" class="space-y-4">
                <div id="auth-reset-confirm-error" class="hidden p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold"></div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">New Password (6+ characters)</label>
                  <input type="password" id="auth-reset-new-pwd" minlength="6" required placeholder="Enter new password" class="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <button type="submit" id="btn-auth-reset-confirm" class="w-full py-3 bg-[#14284b] hover:bg-[#1d3b6f] dark:bg-[#c2590a] dark:hover:bg-amber-600 text-white rounded-xl text-sm font-bold shadow-lg">
                  Update Password
                </button>
              </form>
            </div>
          ` : this._authTab === "login" ? `
            <!-- UNIFIED LOGIN FORM -->
            <div class="p-6 sm:p-8 space-y-5">
              <form onsubmit="window.campusApp.handleAuthLogin(event)" class="space-y-4">
                <div id="auth-login-error" class="hidden p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold"></div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Email ID</label>
                  <input type="email" id="auth-login-id" required placeholder="e.g., name@nitkkr.ac.in" value="${this._prefillLoginId || ''}" class="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <div>
                  <div class="flex items-center justify-between mb-1">
                    <label class="block text-xs font-bold text-slate-700 dark:text-slate-300">Password</label>
                    <button type="button" onclick="window.campusApp.openForgotPassword()" class="text-[11px] font-bold text-[#1d3b6f] dark:text-amber-400 hover:underline">
                      Forgot password?
                    </button>
                  </div>
                  <input type="password" id="auth-login-password" required placeholder="Enter your password" class="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <button type="submit" id="btn-auth-login" class="w-full py-3 bg-[#14284b] hover:bg-[#1d3b6f] dark:bg-[#c2590a] dark:hover:bg-amber-600 text-white rounded-xl text-sm font-bold shadow-lg">
                  Sign In
                </button>
                <div class="pt-1 text-center">
                  <span class="text-xs text-slate-500 dark:text-slate-400 font-medium">New user?</span>
                  <button type="button" onclick="window.campusApp.switchAuthTab('signup')" class="ml-1.5 text-xs font-black text-[#1d3b6f] dark:text-amber-400 hover:underline">
                    Sign up
                  </button>
                </div>
                <p class="text-[11px] text-center text-slate-400">
                  Students, Faculty, Health Centre, and College Administration are routed automatically.
                </p>
              </form>
            </div>
          ` : this._authTab === "forgot" ? `
            <!-- FORGOT PASSWORD FORM -->
            <div class="p-6 sm:p-8 space-y-5">
              <div class="flex items-center gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <span class="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-[#c2590a] dark:text-amber-300 flex items-center justify-center text-base shrink-0">
                  <i class="fas fa-key"></i>
                </span>
                <div>
                  <h2 class="text-base font-black text-slate-900 dark:text-white">Reset Your Password</h2>
                  <p class="text-[11px] text-slate-500 dark:text-slate-400">Receive a secure Firebase password reset link in your email.</p>
                </div>
              </div>

              ${this._forgotSuccessEmail ? `
                <form onsubmit="window.campusApp.handleConfirmForgotOtp(event)" class="space-y-4">
                  <div class="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                    6-digit OTP sent to <strong>${this._forgotSuccessEmail}</strong>. Enter it below with your new password.
                  </div>
                  <div id="auth-forgot-otp-error" class="hidden p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold"></div>
                  <div>
                    <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">6-Digit OTP</label>
                    <input type="text" id="auth-forgot-otp" maxlength="6" inputmode="numeric" required placeholder="Enter 6-digit OTP" class="w-full p-3 text-center tracking-[0.35em] font-mono font-bold rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base outline-none focus:ring-2 focus:ring-emerald-500" />
                  </div>
                  <div>
                    <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">New Password (6+ characters)</label>
                    <input type="password" id="auth-forgot-new-pwd" minlength="6" required placeholder="Enter new password" class="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-amber-500" />
                  </div>
                  <button type="submit" id="btn-auth-forgot-confirm" class="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold shadow-lg">
                    Verify OTP & Reset Password
                  </button>
                  <button type="button" onclick="window.campusApp._forgotSuccessEmail=null; window.campusApp.switchAuthTab('login')" class="w-full py-2 text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400">
                    Back to Sign In
                  </button>
                </form>
              ` : `
                <form onsubmit="window.campusApp.handleForgotPassword(event)" class="space-y-4">
                  <div id="auth-forgot-error" class="hidden p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold"></div>
                  <div>
                    <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Registered Email or User ID / Roll No</label>
                    <input type="text" id="auth-forgot-id" required placeholder="e.g., name@nitkkr.ac.in or 12112045" value="${this._prefillForgotId || ''}" class="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-amber-500" />
                  </div>
                  <button type="submit" id="btn-auth-forgot" class="w-full py-3 bg-[#14284b] hover:bg-[#1d3b6f] dark:bg-[#c2590a] dark:hover:bg-amber-600 text-white rounded-xl text-sm font-bold shadow-lg">
                    <i class="fas fa-paper-plane mr-1.5"></i> Send Reset OTP
                  </button>
                  <div class="text-center">
                    <button type="button" onclick="window.campusApp.switchAuthTab('login')" class="text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white">
                      <i class="fas fa-arrow-left mr-1"></i> Back to Sign In
                    </button>
                  </div>
                </form>
              `}
            </div>
          ` : `
            <!-- STUDENT SIGNUP FORM ONLY -->
            <div class="p-6 sm:p-8 space-y-4">
              <div class="flex items-center gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <span class="w-9 h-9 rounded-xl bg-[#14284b] text-white flex items-center justify-center text-sm"><i class="fas fa-user-graduate"></i></span>
                <div>
                  <h3 class="text-sm font-black text-slate-900 dark:text-white">Student Sign Up</h3>
                  <p class="text-[11px] text-slate-500">@nitkkr.ac.in • Email Verification</p>
                </div>
              </div>
              <form onsubmit="window.campusApp.handleAuthSignup(event, 'student')" class="space-y-3">
                <div id="auth-signup-error-student" class="hidden p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold"></div>
                <input type="text" id="su-student-name" required placeholder="Username" class="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
                <input type="email" id="su-student-email" required placeholder="ID (e.g. 124102001@nitkkr.ac.in)" class="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
                <input type="password" id="su-student-password" minlength="6" required placeholder="Create Password (6+ chars)" class="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
                <div class="grid grid-cols-2 gap-2.5">
                  <select id="su-student-gender" required onchange="window.campusApp.onSignupGenderChange()" class="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    <option value="">Select Gender *</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                  <select id="su-student-hostel" required class="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    <option value="">Select Hostel *</option>
                    <optgroup label="Boys Hostels (1–11)" id="su-hostel-group-boys">
                      <option value="H1">1</option>
                      <option value="H2">2</option>
                      <option value="H3">3</option>
                      <option value="H4">4</option>
                      <option value="H5">5</option>
                      <option value="H6">6</option>
                      <option value="H7">7</option>
                      <option value="H8">8</option>
                      <option value="H9">9</option>
                      <option value="H10">10</option>
                      <option value="H11">11</option>
                    </optgroup>
                    <optgroup label="Girls Hostels" id="su-hostel-group-girls">
                      <option value="Bhagirathi Bhawan">Bhagirathi Bhawan</option>
                      <option value="Cauvery Bhawan">Cauvery Bhawan</option>
                      <option value="Alaknanda Hostel">Alaknanda Hostel</option>
                      <option value="Kalpana Chawla Hostel">Kalpana Chawla Hostel</option>
                    </optgroup>
                  </select>
                </div>
                <div class="grid grid-cols-2 gap-2.5">
                  <input type="text" id="su-student-room" placeholder="Room No. (Optional)" class="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
                  <input type="tel" id="su-student-phone" placeholder="Mobile No. (Optional)" class="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
                </div>
                <div class="grid grid-cols-2 gap-2.5">
                  <select id="su-student-branch" class="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    <option value="">Branch (Optional)</option>
                    <option value="CS">Computer Engineering (CS)</option>
                    <option value="IT">Information Technology (IT)</option>
                    <option value="AIML">AI & Machine Learning (AIML)</option>
                    <option value="AIDS">AI & Data Science (AIDS)</option>
                    <option value="MNC">Mathematics & Computing (MNC)</option>
                    <option value="ECE">Electronics & Comm. (ECE)</option>
                    <option value="IIOT">Industrial IoT (IIOT)</option>
                    <option value="VLSI">Microelectronics & VLSI (VLSI)</option>
                    <option value="EE">Electrical Engineering (EE)</option>
                    <option value="ME">Mechanical Engineering (ME)</option>
                    <option value="CE">Civil Engineering (CE)</option>
                    <option value="PIE">Production & Industrial (PIE)</option>
                    <option value="RA">Robotics & Automation (RA)</option>
                    <option value="SET">Sustainable Energy Tech. (SET)</option>
                    <option value="ARCH">Architecture (B.Arch)</option>
                  </select>
                  <select id="su-student-year" class="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    <option value="">Year (Optional)</option>
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                    <option value="4th Year">4th Year</option>
                    <option value="5th Year">5th Year</option>
                  </select>
                  <p class="col-span-2 text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 px-1">
                    <i class="fas fa-lightbulb text-amber-500"></i>
                    <span>Tip: For a better experience, enter your branch and year as well.</span>
                  </p>
                </div>
                <input type="number" step="0.01" min="0" max="10" id="su-student-cgpa" placeholder="CGPA (Optional)" class="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
                <button type="submit" id="btn-auth-signup-student" class="w-full py-3 bg-[#14284b] hover:bg-[#1d3b6f] text-white rounded-xl text-xs font-bold shadow-md">
                  Verify Email & Sign Up
                </button>
              </form>
            </div>
          `}
        </div>
      </div>
    `;
  }

  switchAuthTab(tab) {
    this._authTab = tab;
    this._focusedSignupRole = tab === "signup" ? "student" : null;
    this._signupRole = "student";
    this._forgotSuccessEmail = null;
    this.renderAuthGate("main-content-area");
  }

  async handleConfirmPasswordReset(e) {
    e.preventDefault();
    const pwd = document.getElementById("auth-reset-new-pwd").value;
    const errEl = document.getElementById("auth-reset-confirm-error");
    const btn = document.getElementById("btn-auth-reset-confirm");
    if (errEl) { errEl.classList.add("hidden"); errEl.textContent = ""; }
    if (btn) { btn.disabled = true; btn.textContent = "Updating..."; }
    try {
      await this.db.auth.confirmPasswordReset(this._resetOobCode, pwd);
      window.history.replaceState({}, "", window.location.pathname);
      this._resetOobCode = null;
      this._authTab = "login";
      alert("Password updated successfully! You can now sign in with your new password.");
      this.renderAuthGate("main-content-area");
    } catch (err) {
      if (errEl) {
        errEl.textContent = (err && err.message) || "Reset link expired or invalid. Please request a new Forgot Password link.";
        errEl.classList.remove("hidden");
      }
      if (btn) { btn.disabled = false; btn.textContent = "Update Password"; }
    }
  }

  async handleConfirmForgotOtp(e) {
    e.preventDefault();
    const otp = document.getElementById("auth-forgot-otp").value.trim();
    const pwd = document.getElementById("auth-forgot-new-pwd").value;
    const errEl = document.getElementById("auth-forgot-otp-error");
    const btn = document.getElementById("btn-auth-forgot-confirm");
    if (errEl) { errEl.classList.add("hidden"); errEl.textContent = ""; }
    if (btn) { btn.disabled = true; btn.textContent = "Resetting..."; }
    const res = await this.db.confirmPasswordResetWithOtp(otp, pwd);
    if (!res.ok) {
      if (errEl) { errEl.textContent = res.error; errEl.classList.remove("hidden"); }
      if (btn) { btn.disabled = false; btn.textContent = "Verify OTP & Reset Password"; }
      return;
    }
    this._forgotSuccessEmail = null;
    this._prefillLoginId = res.email || "";
    this._authTab = "login";
    alert("Password updated successfully! You can now sign in with your new password.");
    this.renderAuthGate("main-content-area");
  }

  openForgotPassword() {
    const curEl = document.getElementById("auth-login-id");
    this._prefillForgotId = curEl ? curEl.value.trim() : "";
    this._forgotSuccessEmail = null;
    this._authTab = "forgot";
    this._focusedSignupRole = null;
    this.renderAuthGate("main-content-area");
  }

  async handleForgotPassword(e) {
    e.preventDefault();
    const inputEl = document.getElementById("auth-forgot-id");
    const identifier = inputEl ? inputEl.value.trim() : "";
    const errEl = document.getElementById("auth-forgot-error");
    const btn = document.getElementById("btn-auth-forgot");
    if (errEl) { errEl.classList.add("hidden"); errEl.textContent = ""; }
    if (btn) { btn.disabled = true; btn.textContent = "Sending reset link..."; }

    const res = await this.db.sendPasswordReset(identifier);
    if (!res.ok) {
      if (errEl) {
        errEl.textContent = res.error;
        errEl.classList.remove("hidden");
      }
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-paper-plane mr-1.5"></i> Send Password Reset Link';
      }
      return;
    }

    this._prefillLoginId = res.email;
    this._forgotSuccessEmail = res.email;
    this.renderAuthGate("main-content-area");
  }

  selectSignupBox(role) {
    this._focusedSignupRole = "student";
    this._signupRole = "student";
    this.renderAuthGate("main-content-area");
  }

  clearSignupBox() {
    this._focusedSignupRole = "student";
    this.renderAuthGate("main-content-area");
  }

  switchSignupRole(role) {
    this._signupRole = "student";
    this.renderAuthGate("main-content-area");
  }

  async handleAuthLogin(e) {
    e.preventDefault();
    const id = document.getElementById("auth-login-id").value.trim();
    const pwd = document.getElementById("auth-login-password").value;
    const errEl = document.getElementById("auth-login-error");
    const btn = document.getElementById("btn-auth-login");
    if (btn) { btn.disabled = true; btn.textContent = "Signing in..."; }

    const res = await this.db.loginWithCredentials(id, pwd);
    if (!res.ok) {
      if (errEl) {
        errEl.textContent = res.error;
        errEl.classList.remove("hidden");
      }
      if (btn) { btn.disabled = false; btn.textContent = "Sign In"; }
      return;
    }
    this.activeView = "profile";
    this.render();
  }

  onSignupGenderChange() {
    const genderEl = document.getElementById("su-student-gender");
    const hostelEl = document.getElementById("su-student-hostel");
    const boysGroup = document.getElementById("su-hostel-group-boys");
    const girlsGroup = document.getElementById("su-hostel-group-girls");
    if (!genderEl || !hostelEl) return;

    const gender = genderEl.value;
    const boysHostels = ["H1", "H2", "H3", "H4", "H5", "H6", "H7", "H8", "H9", "H10", "H11"];
    const girlsHostels = ["Bhagirathi Bhawan", "Cauvery Bhawan", "Alaknanda Hostel", "Kalpana Chawla Hostel"];

    if (boysGroup) {
      boysGroup.hidden = gender === "Female";
      boysGroup.disabled = gender === "Female";
    }
    if (girlsGroup) {
      girlsGroup.hidden = gender === "Male";
      girlsGroup.disabled = gender === "Male";
    }

    if (gender === "Male" && !boysHostels.includes(hostelEl.value)) {
      hostelEl.value = "";
    } else if (gender === "Female" && !girlsHostels.includes(hostelEl.value)) {
      hostelEl.value = "";
    }
  }

  async handleAuthSignup(e, roleParam) {
    e.preventDefault();
    const role = "student";
    const name = document.getElementById(`su-${role}-name`).value.trim();
    const email = document.getElementById(`su-${role}-email`).value.trim();
    const password = document.getElementById(`su-${role}-password`).value;
    const phoneEl = document.getElementById(`su-${role}-phone`);
    const phone = phoneEl ? phoneEl.value.trim() : "";
    const errEl = document.getElementById(`auth-signup-error-${role}`);
    const btn = document.getElementById(`btn-auth-signup-${role}`);
    if (errEl) { errEl.classList.add("hidden"); errEl.textContent = ""; }

    const profileData = { name, phone };
    if (role === "student") {
      const localPart = email.split("@")[0] || "";
      const extractedDigits = localPart.replace(/\D/g, "");
      profileData.rollNo = extractedDigits || localPart;
      profileData.cgpa = document.getElementById("su-student-cgpa").value.trim();
      profileData.branch = document.getElementById("su-student-branch").value;
      profileData.year = document.getElementById("su-student-year").value;
      profileData.hostel = document.getElementById("su-student-hostel").value;
      profileData.roomNo = document.getElementById("su-student-room").value.trim();
      profileData.gender = document.getElementById("su-student-gender").value;

      const boysHostels = ["H1", "H2", "H3", "H4", "H5", "H6", "H7", "H8", "H9", "H10", "H11"];
      const girlsHostels = ["Bhagirathi Bhawan", "Cauvery Bhawan", "Alaknanda Hostel", "Kalpana Chawla Hostel"];

      if (profileData.gender !== "Male" && profileData.gender !== "Female") {
        if (errEl) {
          errEl.textContent = "Please select your gender (Male or Female).";
          errEl.classList.remove("hidden");
        }
        return;
      }
      if (profileData.gender === "Male" && !boysHostels.includes(profileData.hostel)) {
        if (errEl) {
          errEl.textContent = "Male students must select a hostel from 1 to 11.";
          errEl.classList.remove("hidden");
        }
        return;
      }
      if (profileData.gender === "Female" && !girlsHostels.includes(profileData.hostel)) {
        if (errEl) {
          errEl.textContent = "Female students must select a girls hostel (Bhagirathi Bhawan, Cauvery Bhawan, Alaknanda Hostel, or Kalpana Chawla Hostel).";
          errEl.classList.remove("hidden");
        }
        return;
      }
    } else if (role === "faculty") {
      profileData.designation = document.getElementById("su-faculty-designation").value.trim();
      profileData.department = document.getElementById("su-faculty-department").value.trim();
      profileData.cabin = document.getElementById("su-faculty-cabin").value.trim();
      profileData.officeHours = document.getElementById("su-faculty-hours").value.trim();
    } else if (role === "hospital") {
      profileData.designation = document.getElementById("su-hospital-designation").value.trim();
      profileData.department = document.getElementById("su-hospital-dept").value.trim();
      profileData.office = document.getElementById("su-hospital-office").value.trim();
    }

    if (btn) { btn.disabled = true; btn.textContent = role === "student" ? "Sending OTP..." : "Submitting for Admin Approval..."; }
    let res;
    try {
      res = await this.db.signupWithEmailVerification({ role, email, password, profileData });
    } catch (signupErr) {
      res = { ok: false, error: (signupErr && signupErr.message) || "Signup failed. Please try again." };
    }
    if (!res || !res.ok) {
      if (errEl) {
        errEl.textContent = (res && res.error) || "Signup failed. Please try again.";
        errEl.classList.remove("hidden");
      }
      if (btn) { btn.disabled = false; btn.textContent = role === "student" ? "Verify Email & Sign Up" : "Submit for Admin Approval"; }
      return;
    }

    if (res.pendingAdminApproval) {
      const rLabel = role === "faculty" ? "Faculty" : "Hospital / Health Centre";
      this._authPendingAdminMsg = `Your ${rLabel} registration (${res.record.email}) has been submitted to College Administration for approval. Once approved, you can sign in using your email and password.`;
      this.renderAuthGate("main-content-area");
    } else if (res.alreadyVerified) {
      await this.handleCheckEmailVerified();
    } else {
      this.renderAuthGate("main-content-area");
    }
  }

  async handleCheckEmailVerified() {
    const errEl = document.getElementById("auth-verify-error");
    const otpEl = document.getElementById("auth-verify-otp");
    const btn = document.getElementById("btn-check-verified");
    if (errEl) { errEl.classList.add("hidden"); errEl.textContent = ""; }
    if (btn) { btn.disabled = true; btn.textContent = "Verifying OTP..."; }

    const enteredOtp = otpEl ? otpEl.value.trim() : "";
    const res = await this.db.completeVerifiedSignup(enteredOtp);
    if (!res.ok) {
      if (errEl) {
        errEl.textContent = res.error;
        errEl.classList.remove("hidden");
      }
      if (btn) { btn.disabled = false; btn.textContent = "Verify OTP & Complete Signup"; }
      return;
    }

    if (res.pendingAdminApproval) {
      this._authPendingAdminMsg = `Your email (${res.record.email}) is verified! Your ${res.record.role === 'faculty' ? 'Faculty' : 'Health Centre'} registration has been sent to College Administration for approval. Once approved, you can sign in using your email and password.`;
      this.renderAuthGate("main-content-area");
      return;
    }

    this.activeView = "profile";
    this.render();
  }

  async handleResendVerification() {
    const res = await this.db.resendVerificationEmail();
    if (res.ok) {
      alert("Verification link resent! Please check your inbox (and spam folder).");
    } else {
      alert(res.error);
    }
  }

  // ==========================================
  // COLLEGE ADMIN: PENDING FACULTY / SUPERVISOR APPROVALS
  // ==========================================
  renderAdminApprovalsView(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const regs = this.db.getPendingRegistrations();
    const pending = regs.filter(r => r.status === "Pending");
    const reviewed = regs.filter(r => r.status !== "Pending");

    container.innerHTML = `
      <div class="space-y-6 animate-fade-in">
        <div class="bg-white dark:bg-[#1a1c21] p-6 rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div class="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-xs font-bold uppercase tracking-wider mb-2">
              <i class="fas fa-user-shield"></i> College Administration Verification
            </div>
            <h2 class="text-2xl font-extrabold tracking-tight text-[#212121] dark:text-[#f1f3f5]">Pending Faculty &amp; Hospital Approvals</h2>
            <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-1">Review and approve Faculty and Hospital / Health Centre registrations.</p>
          </div>
          <div class="px-4 py-2.5 bg-[#f4f4f4] dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] rounded-lg text-center">
            <div class="text-lg font-black text-[#c21717] dark:text-red-400">${pending.length}</div>
            <div class="text-[10px] text-[#555555] dark:text-[#9ca3af] uppercase font-bold">Pending</div>
          </div>
        </div>

        <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
          <h3 class="text-base font-bold text-slate-900 dark:text-white">Awaiting Approval (${pending.length})</h3>
          ${pending.length === 0 ? `
            <div class="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700">
              <i class="fas fa-check-circle text-2xl text-emerald-500 mb-2"></i>
              <p class="text-xs text-slate-500">No pending Faculty or Hospital registrations.</p>
            </div>
          ` : `
            <div class="space-y-3">
              ${pending.map(r => `
                <div class="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div class="space-y-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <h4 class="text-sm font-bold text-slate-900 dark:text-white">${r.name}</h4>
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#fdf2f2] text-[#c21717]">${r.role === 'faculty' ? 'Faculty' : 'Hospital Staff'}</span>
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700"><i class="fas fa-clock mr-1"></i>Awaiting Admin</span>
                    </div>
                    <p class="text-xs text-slate-600 dark:text-slate-300">${r.email} • ${r.phone || ''}</p>
                    <p class="text-[11px] text-slate-500">
                      ${r.role === 'faculty'
                        ? `${r.designation || 'Faculty'} • ${r.department || ''} • Cabin: ${r.cabin || 'N/A'}`
                        : `${r.designation || 'Medical Staff'} • ${r.department || 'NIT KKR Health Centre'} • ${r.office || 'Health Centre'}`
                      }
                    </p>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <button onclick="window.campusApp.handleAdminApprovalAction('${r.id}', true)" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold">
                      <i class="fas fa-check mr-1"></i> Approve & Register
                    </button>
                    <button onclick="window.campusApp.handleAdminApprovalAction('${r.id}', false)" class="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold">
                      <i class="fas fa-times mr-1"></i> Reject
                    </button>
                  </div>
                </div>
              `).join("")}
            </div>
          `}
        </div>

        ${reviewed.length ? `
          <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">Recently Reviewed (${reviewed.length})</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              ${reviewed.map(r => `
                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <div>
                    <p class="text-xs font-bold text-slate-900 dark:text-white">${r.name} (${r.role === 'faculty' ? 'Faculty' : 'Hospital Staff'})</p>
                    <p class="text-[11px] text-slate-500">${r.email}</p>
                  </div>
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${r.status === 'Approved' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">${r.status}</span>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}
      </div>
    `;
  }

  handleAdminApprovalAction(regId, approve) {
    this.db.respondToPendingRegistration(regId, approve);
    this.render();
  }

  // ==========================================
  // CHATBOT SESSION ISOLATION PER PERSONA
  // ==========================================
  formatLiveDateTime(ts = null, fallback = "") {
    if (!ts && fallback) return fallback;
    const d = ts ? new Date(ts) : new Date();
    if (isNaN(d.getTime())) return fallback || "";
    const datePart = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    const timePart = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
    return `${datePart}, ${timePart}`;
  }

  getChatHistory(userId) {
    if (!this.chatHistories[userId]) {
      const user = this.db.getActiveUser();
      this.chatHistories[userId] = [
        {
          sender: "bot",
          text: `Hello **${user.name}**! 👋 I'm **KuruBot** — your AI assistant for NIT Kurukshetra's Computer Engineering portal.\n\nI can help you with:\n- 📅 Your timetable, classes & attendance\n- 📚 Courses, syllabus & exam roadmaps\n- 🏠 Hostel rules, mess rebates & complaints\n- 🛒 Campus marketplace & lost & found\n- 📖 Library timings, Wi-Fi, placements & more\n\nWhat would you like to know today?`,
          time: this.formatLiveDateTime()
        }
      ];
    }
    return this.chatHistories[userId];
  }

  getGeminiHistory(userId) {
    if (!this.geminiHistories) this.geminiHistories = {};
    return this.geminiHistories[userId] || [];
  }

  escapeHTML(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  copyBotMessage(idx) {
    const user = this.db.getActiveUser();
    const history = this.getChatHistory(user.id);
    const msg = history[idx];
    if (msg && navigator.clipboard) {
      navigator.clipboard.writeText(msg.text).then(() => {
        const btn = document.querySelector(`#kbmsg-${idx} .kb-copy-btn`);
        if (btn) {
          btn.innerHTML = '<i class="fas fa-check text-[10px] text-emerald-500"></i>';
          setTimeout(() => { btn.innerHTML = '<i class="fas fa-copy text-[10px]"></i>'; }, 1800);
        }
      });
    }
  }

  toggleBotModel() {
    const next = this.ai.getModel() === "gemini-3.8-flash"
      ? "gemini-3.5-flash-lite"
      : "gemini-3.8-flash";
    this.ai.setModel(next);
    if (this._activePYQSplit && this._activePYQSplit.paper) {
      this.openKuruBot(this._activePYQSplit.paper, this._activePYQSplit.mode);
    } else {
      this.openKuruBot();
    }
  }

  switchPYQSplitMode(paperId, mode = "paper") {
    const allPapers = (window.NIT_DRIVE_PYQS && window.NIT_DRIVE_PYQS.length)
      ? window.NIT_DRIVE_PYQS
      : (this.db.data.pyqPapers || []);
    const p = allPapers.find(x => x.id === paperId) || (this.db.data.pyqPapers || []).find(x => x.id === paperId);
    if (!p) return;
    this.openKuruBot(p, mode);
  }

  closeKuruBotOnlyFromPYQ() {
    const split = this._activePYQSplit;
    this._activePYQSplit = null;
    if (split && split.paper && window.deskTools && typeof window.deskTools.openPYQModal === "function") {
      window.deskTools.openPYQModal(split.paper.id, split.mode || "paper");
    } else if (window.marketplaceApp) {
      window.marketplaceApp.closeModal();
    }
  }

  openKuruBot(pyqPaper = null, pyqMode = "paper") {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;

    const prevInput = document.getElementById("kurubot-input");
    const savedDraft = prevInput ? prevInput.value : "";
    const savedSelStart = prevInput && typeof prevInput.selectionStart === "number" ? prevInput.selectionStart : null;
    const savedSelEnd = prevInput && typeof prevInput.selectionEnd === "number" ? prevInput.selectionEnd : null;
    const prevMsgs = document.getElementById("kurubot-messages");
    const savedScrollTop = prevMsgs ? prevMsgs.scrollTop : null;

    this._activePYQSplit = pyqPaper ? { paper: pyqPaper, mode: pyqMode } : null;

    const user = this.db.getActiveUser();
    const history = this.getChatHistory(user.id);
    const hasKey = this.ai.hasApiKey();
    const isLite = this.ai.getModel() === "gemini-3.5-flash-lite";
    const statusBadge = hasKey
      ? `<span class="text-[9px] bg-emerald-600 text-white px-2 py-0.5 rounded font-bold">● Gemini AI Active</span>`
      : `<span class="text-[9px] bg-amber-600 text-white px-2 py-0.5 rounded font-bold">⚠ Local Mode</span>`;

    const footerNote = hasKey
      ? `<span class="text-[9px] text-[#555555] dark:text-[#9ca3af]"><i class="fas fa-bolt mr-0.5 text-[#c21717]"></i>Powered by ${this.ai.getModelLabel()}</span>`
      : `<span class="text-[9px] text-amber-600"><i class="fas fa-key mr-0.5"></i>Set API Key for full AI — click Key above</span>`;

    let leftPaneHTML = "";
    if (pyqPaper) {
      const fallbackPaper = ((window.NIT_INITIAL_DATA && window.NIT_INITIAL_DATA.pyqPapers) || []).find(x => x.id === pyqPaper.id);
      const paperPdfUrl = pyqPaper.pdfUrl || (fallbackPaper && fallbackPaper.pdfUrl) || "";
      const paperDownloadUrl = pyqPaper.downloadUrl || paperPdfUrl;
      const solPdfUrl = pyqPaper.solutionPdfUrl || "";
      const solDownloadUrl = pyqPaper.solutionDownloadUrl || solPdfUrl;
      const isSolution = pyqMode === "solution" && Boolean(solPdfUrl);
      const activePdfUrl = isSolution ? solPdfUrl : paperPdfUrl;
      const activeViewUrl = isSolution ? (pyqPaper.solutionViewUrl || solPdfUrl) : (pyqPaper.viewUrl || paperPdfUrl);

      leftPaneHTML = `
        <div class="flex flex-col h-[40vh] lg:h-full min-h-[220px] shrink-0 border-b lg:border-b-0 lg:border-r border-[#e6e6e6] dark:border-[#2c3038] bg-[#f7f7f7] dark:bg-[#121316]">
          <div class="px-3 sm:px-4 py-2.5 sm:py-3 bg-white dark:bg-[#1a1c21] border-b border-[#e6e6e6] dark:border-[#2c3038] flex items-center justify-between gap-2 shrink-0">
            <div class="min-w-0 flex-1">
              <span class="text-[10px] font-bold uppercase text-[#c21717] dark:text-red-400 block truncate">${pyqPaper.code} • ${pyqPaper.examType} • ${pyqPaper.session}</span>
              <h4 class="text-xs sm:text-sm font-bold text-[#212121] dark:text-[#f1f3f5] truncate">${pyqPaper.subject}</h4>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${solPdfUrl ? `
                <div class="flex bg-[#f4f4f4] dark:bg-[#22252b] p-0.5 rounded-lg border border-[#e6e6e6] dark:border-[#2c3038]">
                  <button onclick="window.campusApp.switchPYQSplitMode('${pyqPaper.id}', 'paper')" class="px-2 py-1 rounded text-[11px] font-bold ${!isSolution ? 'bg-[#c21717] text-white' : 'text-[#555555] dark:text-[#9ca3af]'}">
                    Paper
                  </button>
                  <button onclick="window.campusApp.switchPYQSplitMode('${pyqPaper.id}', 'solution')" class="px-2 py-1 rounded text-[11px] font-bold ${isSolution ? 'bg-emerald-600 text-white' : 'text-[#555555] dark:text-[#9ca3af]'}">
                    Solution
                  </button>
                </div>
              ` : ''}
              <button onclick="window.marketplaceApp.closeModal()" aria-label="Close" class="lg:hidden w-8 h-8 flex items-center justify-center rounded-lg bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038] hover:text-[#c21717]">
                <i class="fas fa-times"></i>
              </button>
            </div>
          </div>

          <div class="flex-1 min-h-0 p-2 sm:p-3 flex flex-col">
            ${activePdfUrl ? `
              <iframe src="${activePdfUrl}" title="${pyqPaper.subject} (${pyqPaper.code})" class="w-full flex-1 min-h-[140px] rounded-lg border border-[#e6e6e6] dark:border-[#2c3038] bg-white"></iframe>
            ` : `
              <div class="p-4 bg-white dark:bg-[#1a1c21] rounded-lg border border-[#e6e6e6] dark:border-[#2c3038] space-y-2">
                <h4 class="text-xs font-bold text-[#212121] dark:text-[#f1f3f5] uppercase">Key Topics</h4>
                <ul class="text-xs text-[#555555] dark:text-[#9ca3af] list-disc pl-4 space-y-1">
                  ${(pyqPaper.topics || []).map(t => `<li>${t}</li>`).join('')}
                </ul>
              </div>
            `}
          </div>

          <div class="px-4 py-2.5 bg-white dark:bg-[#1a1c21] border-t border-[#e6e6e6] dark:border-[#2c3038] flex flex-wrap items-center gap-2 shrink-0">
            ${paperDownloadUrl ? `
              <a href="${paperDownloadUrl}" target="_blank" rel="noopener" class="px-3 py-1.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-lg text-[11px] font-bold">
                <i class="fas fa-download mr-1"></i> Paper
              </a>
            ` : ''}
            ${solDownloadUrl ? `
              <a href="${solDownloadUrl}" target="_blank" rel="noopener" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold">
                <i class="fas fa-check-circle mr-1"></i> Solution
              </a>
            ` : ''}
            ${activeViewUrl ? `
              <a href="${activeViewUrl}" target="_blank" rel="noopener" class="px-3 py-1.5 bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717] rounded-lg text-[11px] font-bold">
                <i class="fas fa-external-link-alt mr-1"></i> Drive
              </a>
            ` : ''}
          </div>
        </div>
      `;
    }

    const modalWidthClass = pyqPaper ? "max-w-7xl h-[92vh]" : "max-w-2xl h-[85vh] max-h-[760px]";
    const layoutClass = pyqPaper ? "flex flex-col lg:grid lg:grid-cols-2" : "flex flex-col";

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/60 animate-fade-in">
        <div class="bg-white dark:bg-[#1a1c21] rounded-xl ${modalWidthClass} w-full shadow-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] ${layoutClass} overflow-hidden">
          ${leftPaneHTML}
          <div class="flex flex-col flex-1 min-h-0 lg:h-full overflow-hidden">

          <!-- Header -->
          <div class="px-3 sm:px-4 py-2.5 sm:py-3 bg-white dark:bg-[#1a1c21] text-[#212121] dark:text-[#f1f3f5] border-b border-[#e6e6e6] dark:border-[#2c3038] flex items-center justify-between gap-2 shrink-0">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#c21717] flex items-center justify-center shrink-0">
                <i class="fas fa-robot text-white text-sm sm:text-base"></i>
              </div>
              <div class="min-w-0">
                <h4 class="font-extrabold text-xs sm:text-sm flex items-center gap-1.5 truncate">
                  KuruBot &bull; Campus AI
                  ${statusBadge}
                </h4>
                <p class="text-[10px] text-[#555555] dark:text-[#9ca3af] mt-0.5 truncate">${user.name} &bull; ${user.role.toUpperCase()} &bull; NIT Kurukshetra</p>
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <div class="flex flex-wrap items-center justify-end gap-1">
                <button onclick="window.campusApp.clearKuruBotChat()" title="Start a new chat" class="text-[10px] px-2 py-1 rounded-lg bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717] hover:text-[#c21717] font-bold transition-colors">
                  <i class="fas fa-plus mr-1"></i>New Chat
                </button>
                <button id="kurubot-key-badge-btn" onclick="window.campusApp.openGeminiKeyModal()" title="Configure / Edit your Gemini API Key" class="text-[10px] px-2 py-1 rounded-lg ${this.ai.hasCustomApiKey() ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : (this.ai.getFreePromptsRemaining() <= 3 ? 'bg-[#fdf2f2] text-[#c21717] border-[#c21717]/30' : 'bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border-[#e6e6e6] dark:border-[#2c3038]')} hover:border-[#c21717] font-bold transition-colors border">
                  <i class="fas fa-key mr-1"></i>${this.ai.hasCustomApiKey() ? 'Custom Key' : `Free: ${this.ai.getFreePromptsRemaining()}/20`}
                </button>
                <button onclick="window.campusApp.toggleBotModel()" title="Switch speed mode (3.8 Flash vs 3.5 Flash-Lite)" class="hidden sm:inline-flex text-[10px] px-2 py-1 rounded-lg bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717] font-bold transition-colors">
                  ${isLite ? '⚡ 3.5 Lite' : '🧠 3.8 Flash'}
                </button>
              </div>
              <button onclick="${pyqPaper ? 'window.campusApp.closeKuruBotOnlyFromPYQ()' : 'window.marketplaceApp.closeModal()'}" aria-label="${pyqPaper ? 'Close KuruBot' : 'Close'}" title="${pyqPaper ? 'Close KuruBot and expand paper' : 'Close KuruBot'}" class="w-8 h-8 flex items-center justify-center rounded-lg bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038] hover:text-[#c21717] hover:bg-[#fdf2f2] dark:hover:bg-red-950/30 transition-colors shrink-0">
                <i class="fas fa-times"></i>
              </button>
            </div>
          </div>

          <!-- Messages -->
          <div id="kurubot-messages" class="flex-1 px-4 py-3 overflow-y-auto space-y-4 bg-slate-50 dark:bg-slate-900/70">
            ${this.renderChatMessagesHTML(history)}
          </div>

          <!-- Suggestion Chips -->
          <div id="kurubot-chips" class="px-3 py-2 bg-white dark:bg-slate-800 border-t border-slate-100 dark:border-slate-700/60 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
            ${this._defaultChips()}
          </div>

          <!-- Input Bar -->
          <div class="px-3 py-2.5 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 shrink-0 rounded-b-3xl">
            <div id="kurubot-attached-pill" class="${this._pendingBotFile ? 'flex' : 'hidden'} items-center justify-between gap-2 mb-2 px-3 py-1.5 rounded-xl bg-[#fdf2f2] dark:bg-red-950/40 border border-[#c21717]/30 dark:border-red-900/50 text-[11px] font-bold text-[#c21717] dark:text-red-300">
              <span class="truncate"><i class="fas fa-file-pdf mr-1.5 text-rose-500"></i><span id="kurubot-attached-name">${this._pendingBotFile ? this.escapeHTML(this._pendingBotFile.name) : ''}</span></span>
              <button type="button" onclick="window.campusApp.clearBotAttachment()" class="text-slate-400 hover:text-rose-500 shrink-0"><i class="fas fa-times"></i></button>
            </div>
            <form onsubmit="window.campusApp.handleBotSubmit(event)" class="flex items-center gap-2">
              <input type="file" id="kurubot-file-input" accept=".pdf,image/*" class="hidden" onchange="window.campusApp.handleBotFileSelect(event)" />
              <button
                type="button"
                onclick="document.getElementById('kurubot-file-input').click()"
                title="Attach Question Paper PDF or Image"
                class="w-9 h-9 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-2xl flex items-center justify-center transition-all shrink-0"
              >
                <i class="fas fa-paperclip text-xs"></i>
              </button>
              <input
                type="text"
                id="kurubot-input"
                placeholder="Ask for PYQs, solutions, timetable..."
                required
                autocomplete="off"
                class="flex-1 px-4 py-2.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#c21717] transition-all"
              />
              <button
                type="submit"
                id="kurubot-send-btn"
                class="w-9 h-9 bg-[#c21717] hover:bg-[#a41515] disabled:bg-slate-400 text-white rounded-2xl flex items-center justify-center transition-all shadow-sm"
              >
                <i class="fas fa-paper-plane text-xs"></i>
              </button>
            </form>
            <div class="flex items-center justify-center mt-1.5">${footerNote}</div>
          </div>
          </div>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
    const newMsgs = document.getElementById("kurubot-messages");
    if (newMsgs && savedScrollTop !== null) {
      newMsgs.scrollTop = savedScrollTop;
    }
    const newInp = document.getElementById("kurubot-input");
    if (newInp && savedDraft) {
      newInp.value = savedDraft;
    }
    setTimeout(() => {
      const inp = document.getElementById("kurubot-input");
      if (inp) {
        inp.focus();
        if (savedSelStart !== null && savedSelEnd !== null) {
          try { inp.setSelectionRange(savedSelStart, savedSelEnd); } catch (_) {}
        }
      }
    }, 150);
  }

  _defaultChips() {
    const chips = [
      "2025 end sem CHIC-101 paper",
      "Solutions of CHIC-101 2025 end sem",
      "My timetable today",
      "Library timings",
      "Java exam roadmap",
      "Campus Wi-Fi help"
    ];
    return chips.map(c =>
      `<button onclick="window.campusApp.sendPresetBotQuery('${c}')" class="px-2.5 py-1 bg-slate-100 dark:bg-slate-700 rounded-xl text-slate-700 dark:text-slate-200 font-semibold whitespace-nowrap hover:bg-[#fdf2f2] dark:hover:bg-red-900/50 hover:text-[#a41515] dark:hover:text-red-300 text-[10px] transition-colors border border-slate-200 dark:border-slate-600 shrink-0">${c}</button>`
    ).join('');
  }

  renderChatMessagesHTML(history) {
    return history.map((msg, idx) => {
      const isBot = msg.sender === 'bot';
      const isStreaming = msg.streaming === true;
      const time = msg.time || '';
      const latency = msg.latencySec ? ` &bull; ⚡ ${msg.latencySec}s` : '';

      if (isBot) {
        return `
          <div class="flex items-start gap-2.5 group" id="kbmsg-${idx}">
            <div class="w-7 h-7 rounded-lg bg-[#c21717] text-white flex items-center justify-center text-xs shrink-0 mt-0.5">
              <i class="fas fa-robot text-[10px]"></i>
            </div>
            <div class="flex-1 min-w-0">
              <div class="relative bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-3.5 py-3 rounded-2xl rounded-tl-none shadow-sm text-xs leading-relaxed max-w-[92%]">
                ${isStreaming
                  ? `<span class="kurubot-streaming">${msg.text ? kurubotMarkdown(msg.text) : '<span class="text-slate-400 italic">Thinking...</span>'}</span><span class="kurubot-cursor">▌</span>`
                  : kurubotMarkdown(msg.text)
                }
                ${!isStreaming && msg.text && msg.text.length > 10 ? `
                  <button onclick="window.campusApp.copyBotMessage(${idx})" title="Copy" class="kb-copy-btn absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-[#a41515] p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
                    <i class="fas fa-copy text-[10px]"></i>
                  </button>
                ` : ''}
              </div>
              ${time ? `<span class="text-[9px] text-slate-400 mt-0.5 ml-1 block">${time}${latency}</span>` : ''}
            </div>
          </div>`;
      } else {
        return `
          <div class="flex items-end justify-end gap-2" id="kbmsg-${idx}">
            <div>
              <div class="bg-[#c21717] text-white px-3.5 py-2.5 rounded-2xl rounded-tr-none text-xs leading-relaxed max-w-[82%] ml-auto shadow-sm">
                ${this.escapeHTML(msg.text)}
              </div>
              ${time ? `<span class="text-[9px] text-slate-400 mt-0.5 mr-1 block text-right">${time}</span>` : ''}
            </div>
          </div>`;
      }
    }).join('');
  }

  updateKurubotSuggestions(lastQuery) {
    const chipsEl = document.getElementById("kurubot-chips");
    if (!chipsEl) return;
    const q = (lastQuery || "").toLowerCase();
    let chips = [];
    if (q.includes("timetable") || q.includes("class") || q.includes("schedule")) {
      chips = ["What's my exam schedule?", "How to view attendance?", "Who teaches Java?", "Library timings", "Campus Map"];
    } else if (q.includes("exam") || q.includes("java") || q.includes("daa") || q.includes("roadmap")) {
      chips = ["Generate study roadmap", "PYQ papers for Java", "Java syllabus units", "Who is Dr. Banhi Sanyal?", "Mess menu today"];
    } else if (q.includes("mess") || q.includes("hostel") || q.includes("rebate") || q.includes("curfew")) {
      chips = ["Hostel curfew timings", "How to apply mess rebate?", "File a hostel complaint", "Library timings", "My timetable"];
    } else if (q.includes("marketplace") || q.includes("buy") || q.includes("sell") || q.includes("borrow")) {
      chips = ["How to post a listing?", "How to borrow items?", "Lost & found section", "Campus map", "My timetable"];
    } else if (q.includes("library") || q.includes("book") || q.includes("wifi") || q.includes("wi-fi")) {
      chips = ["Renew library book?", "eLibrary access?", "Campus Wi-Fi password", "Placement cell contact", "My attendance"];
    } else {
      chips = ["2025 end sem CHIC-101 paper", "My timetable today", "Library timings", "Java exam roadmap", "Campus Wi-Fi help", "Community complaints"];
    }
    chipsEl.innerHTML = chips.map(c =>
      `<button onclick="window.campusApp.sendPresetBotQuery('${c}')" class="px-2.5 py-1 bg-slate-100 dark:bg-slate-700 rounded-xl text-slate-700 dark:text-slate-200 font-semibold whitespace-nowrap hover:bg-[#fdf2f2] dark:hover:bg-red-900/50 hover:text-[#a41515] dark:hover:text-red-300 text-[10px] transition-colors border border-slate-200 dark:border-slate-600 shrink-0">${c}</button>`
    ).join('');
  }

  clearKuruBotChat() {
    const user = this.db.getActiveUser();
    if (!user) return;
    this.chatHistories[user.id] = [
      {
        sender: "bot",
        text: `Hello **${user.name}**! 👋 Started a fresh chat. Ask me about PYQs, solutions, timetable, or campus info.`
      }
    ];
    if (this.geminiHistories) this.geminiHistories[user.id] = [];
    if (this.ai && typeof this.ai.clearActivePYQContext === "function") {
      this.ai.clearActivePYQContext();
    }
    this.clearBotAttachment();
    this.updateBotChatUI(user.id);
    this.updateKurubotSuggestions("");
  }

  sendPresetBotQuery(text) {
    const inp = document.getElementById("kurubot-input");
    if (inp) inp.value = text;
    this.handleBotSubmit(new Event("submit"));
  }

  handleBotFileSelect(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      alert("File must be under 12 MB.");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const b64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : "";
      if (!b64) return;
      this._pendingBotFile = {
        name: file.name,
        mimeType: file.type || "application/pdf",
        data: b64
      };
      const pill = document.getElementById("kurubot-attached-pill");
      const nameEl = document.getElementById("kurubot-attached-name");
      if (nameEl) nameEl.textContent = file.name;
      if (pill) { pill.classList.remove("hidden"); pill.classList.add("flex"); }
    };
    reader.readAsDataURL(file);
  }

  clearBotAttachment() {
    this._pendingBotFile = null;
    const pill = document.getElementById("kurubot-attached-pill");
    const inp = document.getElementById("kurubot-file-input");
    if (pill) { pill.classList.add("hidden"); pill.classList.remove("flex"); }
    if (inp) inp.value = "";
  }

  async handleBotSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    const input = document.getElementById("kurubot-input");
    const sendBtn = document.getElementById("kurubot-send-btn");
    const query = input ? input.value.trim() : "";
    if (!query) return;

    const user = this.db.getActiveUser();
    const history = this.getChatHistory(user.id);
    const geminiHistory = this.getGeminiHistory(user.id);
    const now = this.formatLiveDateTime();

    const attached = this._pendingBotFile ? [{ mimeType: this._pendingBotFile.mimeType, data: this._pendingBotFile.data }] : [];
    const displayQuery = this._pendingBotFile ? `${query}\n\n📎 Attached: ${this._pendingBotFile.name}` : query;
    this.clearBotAttachment();

    // Add user message
    history.push({ sender: "user", text: displayQuery, time: now });
    if (input) input.value = "";
    if (sendBtn) { sendBtn.disabled = true; sendBtn.innerHTML = '<i class="fas fa-circle-notch fa-spin text-xs"></i>'; }
    this.updateBotChatUI(user.id);

    // Add streaming bot placeholder
    const streamIdx = history.length;
    history.push({ sender: "bot", text: "", streaming: true, time: "" });
    this.updateBotChatUI(user.id);

    let rafPending = false;
    let latestStreamText = "";

    try {
      const fullResponse = await this.ai.queryCampusBot(query, geminiHistory, (chunk, fullText) => {
        latestStreamText = fullText;
        history[streamIdx].text = fullText;
        if (!rafPending) {
          rafPending = true;
          requestAnimationFrame(() => {
            rafPending = false;
            const msgArea = document.getElementById("kurubot-messages");
            if (msgArea) {
              const streamEl = msgArea.querySelector(`#kbmsg-${streamIdx} .kurubot-streaming`);
              if (streamEl) streamEl.innerHTML = kurubotMarkdown(latestStreamText);
              msgArea.scrollTop = msgArea.scrollHeight;
            }
          });
        }
      }, attached);

      // Finalize
      history[streamIdx].text = fullResponse;
      history[streamIdx].streaming = false;
      history[streamIdx].time = this.formatLiveDateTime();
      if (this.ai.lastResponseMs !== null) {
        history[streamIdx].latencySec = (this.ai.lastResponseMs / 1000).toFixed(1);
      }

      // Update Gemini multi-turn history (keep last 12 messages = 6 turns for speed & low token overhead)
      if (!this.geminiHistories) this.geminiHistories = {};
      if (!this.geminiHistories[user.id]) this.geminiHistories[user.id] = [];
      this.geminiHistories[user.id].push({ role: "user", parts: [{ text: query }] });
      this.geminiHistories[user.id].push({ role: "model", parts: [{ text: fullResponse }] });
      if (this.geminiHistories[user.id].length > 12) {
        this.geminiHistories[user.id] = this.geminiHistories[user.id].slice(-12);
      }

    } catch (err) {
      history[streamIdx].text = `❌ **Error**: ${err.message}\n\nPlease check your Gemini API key or try again.`;
      history[streamIdx].streaming = false;
      history[streamIdx].time = this.formatLiveDateTime();
    }

    if (sendBtn) { sendBtn.disabled = false; sendBtn.innerHTML = '<i class="fas fa-paper-plane text-xs"></i>'; }
    const keyBadge = document.getElementById("kurubot-key-badge-btn");
    if (keyBadge && this.ai) {
      const hasCustom = this.ai.hasCustomApiKey();
      const rem = this.ai.getFreePromptsRemaining();
      keyBadge.innerHTML = `<i class="fas fa-key mr-1"></i>${hasCustom ? 'Custom Key' : `Free: ${rem}/20`}`;
    }
    this.updateBotChatUI(user.id);
    this.updateKurubotSuggestions(query);
    if (this.ai && !this.ai.hasCustomApiKey() && this.ai.getFreePromptsRemaining() <= 0) {
      this.openGeminiKeyModal();
    }
  }

  updateBotChatUI(userId) {
    const area = document.getElementById("kurubot-messages");
    if (!area) return;
    const history = this.getChatHistory(userId);
    area.innerHTML = this.renderChatMessagesHTML(history);
    area.scrollTop = area.scrollHeight;
  }



  // Gemini API Key config
  openGeminiKeyModal() {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;
    const customKey = this.ai.getCustomApiKey ? this.ai.getCustomApiKey() : (localStorage.getItem("nitkkr_gemini_api_key") || "");
    const rem = this.ai.getFreePromptsRemaining ? this.ai.getFreePromptsRemaining() : 20;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Google Gemini API Key</h3>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
              <i class="fas fa-times"></i>
            </button>
          </div>

          <div class="text-xs text-slate-600 dark:text-slate-300 space-y-2">
            ${customKey
              ? `<p>Your personal Gemini API key is saved. You can edit or remove it below.</p>`
              : `
                <p>Free quota remaining: <strong>${rem}/20</strong> prompts. Get your own free API key in 4 quick steps:</p>
                <ol class="list-decimal pl-4 space-y-1 text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/70 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                  <li>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" class="text-[#c21717] underline font-bold">aistudio.google.com/apikey</a> and sign in with Google.</li>
                  <li>Click <strong>Create API key</strong> (choose/create a project if asked).</li>
                  <li>Copy the generated key (starts with <code class="font-mono">AIza...</code>).</li>
                  <li>Paste it below and click <strong>Save Key</strong>.</li>
                </ol>
              `
            }
          </div>

          <form onsubmit="window.campusApp.saveGeminiKey(event)" class="space-y-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Your Gemini API Key</label>
              <input type="text" id="gemini-key-input" value="${this.escapeHTML(customKey)}" placeholder="AIzaSy..." class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none">
            </div>

            <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
              ${customKey ? `
                <button type="button" onclick="window.campusApp.clearGeminiKey()" class="px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl">Remove Key</button>
              ` : `<span></span>`}
              <div class="flex items-center gap-2">
                <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300">Close</button>
                <button type="submit" class="px-5 py-2 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold">Save Key</button>
              </div>
            </div>
          </form>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  saveGeminiKey(e) {
    e.preventDefault();
    const key = document.getElementById("gemini-key-input").value.trim();
    if (!key) {
      alert("Please enter a valid Gemini API key.");
      return;
    }
    this.ai.setApiKey(key);
    window.marketplaceApp.closeModal();
    this.renderHeader();
    this.openKuruBot();
  }

  clearGeminiKey() {
    this.ai.setApiKey("");
    window.marketplaceApp.closeModal();
    this.renderHeader();
    this.openKuruBot();
  }

  // Firebase Configuration & Diagnostics Modal
  openFirebaseModal() {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;
    const cfg = this.db.getFirebaseConfig() || this.db.firebaseConfig || {};
    const d = this.db.data || {};

    const stats = [
      { name: "Users & Profiles", count: (d.users || []).length, icon: "fa-users", color: "text-[#c21717]" },
      { name: "Marketplace Items", count: (d.marketplace || []).length, icon: "fa-store", color: "text-emerald-500" },
      { name: "Campus Notices", count: (d.notices || []).length, icon: "fa-bullhorn", color: "text-amber-500" },
      { name: "Complaints Queue", count: (d.complaints || []).length, icon: "fa-exclamation-circle", color: "text-rose-500" },
      { name: "Mess Rebates", count: (d.messRebates || []).length, icon: "fa-utensils", color: "text-[#c21717]" },
      { name: "Classroom Courses", count: (d.courses || []).length, icon: "fa-graduation-cap", color: "text-[#c21717]" },
      { name: "Vault Documents", count: (d.documents || []).length, icon: "fa-folder-open", color: "text-teal-500" }
    ];

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
            <div class="flex items-center gap-3">
              <span class="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center text-lg">
                <i class="fas fa-database"></i>
              </span>
              <div>
                <h3 class="text-base font-bold text-slate-900 dark:text-white">Firebase Storage Architecture & Status</h3>
                <p class="text-xs text-slate-500">Granular Firebase Realtime Database + IndexedDB Asset Cache</p>
              </div>

          

            </div>

          

            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white text-lg">
              <i class="fas fa-times"></i>
            </button>
          </div>

          


          <!-- Current Architecture Status -->
          <div class="my-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-slate-700 dark:text-slate-300">Operational Mode:</span>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${this.db.isFirebaseConnected ? 'bg-emerald-600 text-white' : 'bg-[#c21717] text-white'}">
                ${this.db.isFirebaseConnected ? 'Live Firebase Cloud' : 'Local Reactive Firestore Store'}
              </span>
            </div>

          

            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-slate-700 dark:text-slate-300">Project ID:</span>
              <span class="text-xs font-mono font-bold text-slate-900 dark:text-white">${cfg.projectId || 'nitkkr-campus-ai'}</span>
            </div>

          

            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-slate-700 dark:text-slate-300">Client Persistence:</span>
              <span class="text-xs font-bold text-emerald-600 dark:text-emerald-400"><i class="fas fa-check-circle mr-1"></i> Realtime DB Cloud + IndexedDB / LocalStorage</span>
            </div>

          

          </div>

          


          <!-- Collections Diagnostic -->
          <div class="space-y-2 mb-4">
            <h4 class="text-xs font-bold text-slate-700 dark:text-slate-300">Active Firestore Collections in Storage:</h4>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              ${stats.map(s => `
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700/60">
                  <div class="flex items-center justify-between mb-1">
                    <i class="fas ${s.icon} ${s.color} text-xs"></i>
                    <span class="text-xs font-black text-slate-900 dark:text-white">${s.count}</span>
                  </div>

          

                  <p class="text-[10px] font-semibold text-slate-500 truncate">${s.name}</p>
                </div>

          

              `).join('')}
            </div>

          

          </div>

          


          <!-- Firebase Cloud Credentials Form -->
          <form onsubmit="window.campusApp.saveFirebaseConfig(event)" class="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-700">
            <div class="flex items-center justify-between">
              <h4 class="text-xs font-bold text-slate-700 dark:text-slate-300">Live Firebase Cloud Project Settings:</h4>
              <span class="text-[10px] text-slate-500">Optional (Plug in your Google Firebase credentials)</span>
            </div>

          

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label class="block text-[10px] font-bold text-slate-500 mb-1">Firebase Project ID</label>
                <input type="text" id="firebase-project-id" value="${cfg.projectId || 'nitkkr-campus-ai'}" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none">
              </div>

          

              <div>
                <label class="block text-[10px] font-bold text-slate-500 mb-1">Firebase API Key</label>
                <input type="text" id="firebase-api-key" value="${cfg.apiKey || ''}" placeholder="AIzaSy..." class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none">
              </div>

          

            </div>

          

            <div>
              <label class="block text-[10px] font-bold text-slate-500 mb-1">Auth Domain</label>
              <input type="text" id="firebase-auth-domain" value="${cfg.authDomain || 'nitkkr-campus-ai.firebaseapp.com'}" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none">
            </div>

          


            <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
              <div class="flex gap-2">
                <button type="button" onclick="window.campusApp.exportDatabaseJSON()" class="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700">
                  <i class="fas fa-download mr-1"></i> Export DB JSON
                </button>
                <button type="button" onclick="window.campusApp.resetDatabaseDefaults()" class="px-3 py-1.5 rounded-xl border border-rose-300 dark:border-rose-800 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30">
                  <i class="fas fa-rotate-left mr-1"></i> Reset DB
                </button>
              </div>

          

              <button type="submit" class="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-md shadow-amber-500/20">
                Save Firebase Config
              </button>
            </div>

          

          </form>
        </div>

          

      </div>
    `;
    modal.classList.remove("hidden");
  }

  saveFirebaseConfig(e) {
    e.preventDefault();
    const projectId = document.getElementById("firebase-project-id").value.trim();
    const apiKey = document.getElementById("firebase-api-key").value.trim();
    const authDomain = document.getElementById("firebase-auth-domain").value.trim();

    if (!projectId || !apiKey) {
      alert("Please enter both your Firebase Project ID and Web API Key.");
      return;
    }

    const config = {
      projectId,
      apiKey,
      databaseURL: `https://${projectId}-default-rtdb.firebaseio.com`,
      authDomain: authDomain || `${projectId}.firebaseapp.com`,
      storageBucket: `${projectId}.firebasestorage.app`
    };

    const ok = this.db.setFirebaseConfig(config);
    window.marketplaceApp.closeModal();
    this.renderHeader();
    alert(ok ? `Connected to Firebase Project: ${config.projectId}!` : `Saved Firebase config for: ${config.projectId}.`);
  }

  exportDatabaseJSON() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(this.db.data, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", `nitkkr_campus_db_${new Date().toISOString().slice(0,10)}.json`);
    dlAnchorElem.click();
  }

  resetDatabaseDefaults() {
    if (confirm("Clear the local browser cache and re-sync live data from Firebase Realtime Database?")) {
      this.db.resetToDefault();
      window.marketplaceApp.closeModal();
      this.render();
      alert("Local cache cleared and synced with Firebase Cloud.");
    }
  }

  openKuruBotWithPYQ(paperId, mode = "paper") {
    const allPapers = (window.NIT_DRIVE_PYQS && window.NIT_DRIVE_PYQS.length)
      ? window.NIT_DRIVE_PYQS
      : (this.db.data.pyqPapers || []);
    const p = allPapers.find(x => x.id === paperId) || (this.db.data.pyqPapers || []).find(x => x.id === paperId);
    if (!p) {
      this.openKuruBot();
      return;
    }

    if (this.ai && typeof this.ai.setActivePYQContext === "function") {
      this.ai.setActivePYQContext(p);
    }

    const user = this.db.getActiveUser();
    const history = this.getChatHistory(user.id);
    const now = this.formatLiveDateTime();
    history.push({
      sender: "bot",
      text: `📄 Loaded **${p.subject}** (\`${p.code}\` • **${p.examType} • ${p.session}**)${p.solutionFileId ? " along with its **Solution PDF**" : ""}.\n\nAsk me anything about this paper—like explaining a specific question, deriving an answer, or summarizing key topics!`,
      time: now
    });

    this.openKuruBot(p, mode);
    const chipsEl = document.getElementById("kurubot-chips");
    if (chipsEl) {
      const chips = [
        "Explain Question 1",
        "Explain Question 2 step-by-step",
        "Summarize all questions in this paper",
        "Important formulas & concepts for this exam"
      ];
      chipsEl.innerHTML = chips.map(c =>
        `<button onclick="window.campusApp.sendPresetBotQuery('${c}')" class="px-2.5 py-1 bg-slate-100 dark:bg-slate-700 rounded-xl text-slate-700 dark:text-slate-200 font-semibold whitespace-nowrap hover:bg-[#fdf2f2] dark:hover:bg-red-900/50 hover:text-[#a41515] dark:hover:text-red-300 text-[10px] transition-colors border border-slate-200 dark:border-slate-600 shrink-0">${c}</button>`
      ).join('');
    }
  }

  openKuruBotForSubject(code, subject) {
    const matches = (this.ai && typeof this.ai.findMatchingPYQs === "function")
      ? this.ai.findMatchingPYQs(`${code || ""} ${subject || ""}`, 1)
      : [];
    if (matches.length > 0) {
      this.openKuruBotWithPYQ(matches[0].id);
      return;
    }
    this.openKuruBot();
    const inp = document.getElementById("kurubot-input");
    if (inp) {
      inp.value = `Help me prepare for ${subject || code} (${code || ""})`;
      inp.focus();
    }
  }

  // StudyGenius Assistant Modal
  openAIAssistant(initialQuery = "I have my Java exam tomorrow") {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;

    const roadmap = this.ai.generateExamRoadmap("Java", 16);

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[92vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
            <div class="flex items-center gap-3">
              <span class="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-purple-600 text-white flex items-center justify-center text-lg font-bold shadow-lg shadow-purple-500/20">
                <i class="fas fa-brain"></i>
              </span>
              <div>
                <h3 class="text-lg font-black text-slate-900 dark:text-white">NIT KKR StudyGenius Assistant</h3>
                <p class="text-xs text-[#c21717] dark:text-red-300 font-semibold">CSPC 205 (Java OOP) • Dr. Banhi Sanyal</p>
              </div>

          

            </div>

          

            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white text-lg">
              <i class="fas fa-times"></i>
            </button>
          </div>

          


          <div class="my-4 p-4 bg-[#fdf2f2] dark:bg-red-950/40 rounded-lg border border-[#c21717]/25 dark:border-red-900/50 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <i class="fas fa-comment-alt text-[#c21717] dark:text-red-400"></i>
              <span class="text-xs font-bold text-[#212121] dark:text-[#f1f3f5]">"${initialQuery}"</span>
            </div>

            <span class="px-2.5 py-0.5 rounded text-[10px] font-bold bg-[#c21717] text-white">PYQ Synced</span>
          </div>

          <div class="p-4 bg-[#f4f4f4] dark:bg-[#22252b] rounded-lg border border-[#e6e6e6] dark:border-[#2c3038] border-l-4 border-l-[#c21717] text-[#212121] dark:text-[#f1f3f5] space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="text-xs font-mono text-[#c21717] dark:text-red-400 uppercase font-bold">${roadmap.courseCode}</span>
                <h4 class="text-base font-extrabold">${roadmap.courseTitle}</h4>
              </div>

              <div class="text-right">
                <span class="text-xs text-[#c21717] dark:text-red-400 font-bold"><i class="fas fa-clock mr-1"></i> ${roadmap.examDate}</span>
                <p class="text-[11px] text-[#555555] dark:text-[#9ca3af]">Venue: ${roadmap.examVenue}</p>
              </div>
            </div>

            <p class="text-xs text-[#555555] dark:text-[#9ca3af] leading-relaxed border-t border-[#e6e6e6] dark:border-[#2c3038] pt-2">
              ${roadmap.aiAdvice}
            </p>
          </div>

          


          <div class="mt-6 space-y-4">
            <h4 class="text-xs font-black uppercase tracking-wider text-slate-400">
              Personalized 4-Phase Revision Roadmap (~16 Hours Available)
            </h4>

            ${roadmap.roadmapPhases.map((phase, idx) => `
              <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 space-y-2.5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <h5 class="text-xs font-extrabold text-[#c21717] dark:text-red-300">${phase.phase}</h5>
                  <div class="flex items-center gap-2 text-[11px]">
                    <span class="font-bold text-slate-700 dark:text-slate-300">${phase.timeBlock}</span>
                    <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold">${phase.weightage}</span>
                  </div>

          

                </div>

          


                <ul class="text-xs text-slate-700 dark:text-slate-200 space-y-1 pl-4 list-disc">
                  ${phase.keyTopics.map(t => `<li>${t}</li>`).join('')}
                </ul>

                <div class="pt-2 border-t border-slate-200/60 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between text-[11px] gap-2">
                  <span class="text-[#c21717] dark:text-red-300 font-semibold">
                    <i class="fas fa-book-reader mr-1"></i> ${phase.recommendedResource}
                  </span>
                  <span class="text-amber-600 dark:text-amber-400 font-semibold">
                    <i class="fas fa-lightbulb mr-1"></i> ${phase.actionTip}
                  </span>
                </div>

          

              </div>

          

            `).join('')}
          </div>

          


          <div class="mt-6 flex justify-end">
            <button onclick="window.marketplaceApp.closeModal()" class="px-6 py-2.5 bg-[#c21717] text-white rounded-xl text-xs font-bold shadow-lg shadow-blue-500/20">
              Got It, Start Preparation!
            </button>
          </div>

          

        </div>

          

      </div>
    `;
    modal.classList.remove("hidden");
  }

  // AI Notice generator modal
  openAINoticeGeneratorModal() {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700">
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">AI Notice Automation & Broadcaster</h3>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
              <i class="fas fa-times"></i>
            </button>
          </div>

          


          <form onsubmit="window.campusApp.handlePublishAINotice(event)" class="space-y-4 mt-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Heading / Circular Title</label>
              <input type="text" id="admin-notice-title" required placeholder="e.g. Schedule for End Semester Examinations Autumn 2026" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none">
            </div>

          


            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Raw Notice Content</label>
              <textarea id="admin-notice-content" rows="4" required placeholder="Paste full notice text. AI will parse deadlines, urgency, and targeted students by branch (CS, IT, AIML, AIDS)..." class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none"></textarea>
            </div>

          


            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-[#c21717] text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20">AI Process & Broadcast</button>
            </div>

          

          </form>
        </div>

          

      </div>
    `;
    modal.classList.remove("hidden");
  }

  handlePublishAINotice(e) {
    e.preventDefault();
    const title = document.getElementById("admin-notice-title").value;
    const content = document.getElementById("admin-notice-content").value;
    const user = this.db.getActiveUser();

    const aiResult = this.ai.processAdminNoticeWithAI(content, title);
    aiResult.publisher = user.name;

    this.db.addNotice(aiResult);
    window.marketplaceApp.closeModal();
    this.renderMainContent();
    alert(`Notice broadcasted to ${aiResult.targetedBranch.join(", ")} students!`);
  }

  openNoticeModal(noticeId) {
    const notice = this.db.getNotices().find(n => n.id === noticeId);
    if (!notice) return;

    const modal = document.getElementById("universal-modal");
    if (!modal) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
            <span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-600 text-white">
              ${notice.urgencyBadge}
            </span>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
              <i class="fas fa-times"></i>
            </button>
          </div>

          


          <div class="my-4 space-y-3">
            <h3 class="text-base font-extrabold text-slate-900 dark:text-white">${notice.title}</h3>
            <div class="text-xs text-slate-400 flex items-center justify-between">
              <span>Published by: <strong>${notice.publisher}</strong></span>
              <span>${notice.date}</span>
            </div>

          


            <div class="p-4 bg-[#fdf2f2] dark:bg-red-950/40 rounded-2xl border border-[#c21717]/30 dark:border-red-900/50 text-xs space-y-2">
              <h5 class="font-bold text-[#c21717] dark:text-red-300 flex items-center gap-1.5">
                <i class="fas fa-robot"></i> AI Automated Extraction:
              </h5>
              <p><strong>Action / Deadline:</strong> ${notice.aiSummary.deadlines}</p>
              <p><strong>Compliance:</strong> ${notice.aiSummary.keyAction}</p>
              <p><strong>Targeted Audience:</strong> ${notice.aiSummary.targetedAudience}</p>
            </div>

          


            <p class="text-xs text-slate-700 dark:text-slate-200 leading-relaxed border-t border-slate-100 dark:border-slate-700 pt-3">
              ${notice.content}
            </p>
          </div>

          


          <div class="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-700">
            <button onclick="window.marketplaceApp.closeModal()" class="px-5 py-2 bg-[#c21717] text-white rounded-xl text-xs font-bold">
              Dismiss
            </button>
          </div>

          

        </div>

          

      </div>
    `;
    modal.classList.remove("hidden");
  }

  toggleMobileSidebar() {
    const sb = document.getElementById("left-sidebar-area");
    if (!sb) return;
    const isHidden = sb.classList.contains("hidden");
    const existingBd = document.getElementById("mobile-sidebar-backdrop");
    if (existingBd) existingBd.remove();

    if (isHidden) {
      sb.classList.remove("hidden");
      sb.classList.add("fixed", "inset-y-0", "left-0", "z-50");
      const inner = sb.firstElementChild;
      if (inner) {
        inner.classList.remove("h-[calc(100vh-65px)]", "sticky", "top-[65px]");
        inner.classList.add("h-screen", "shadow-2xl");
      }
      const bd = document.createElement("div");
      bd.id = "mobile-sidebar-backdrop";
      bd.className = "fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm md:hidden";
      bd.onclick = () => this.toggleMobileSidebar();
      document.body.appendChild(bd);
    } else {
      sb.classList.add("hidden");
      sb.classList.remove("fixed", "inset-y-0", "left-0", "z-50");
      const inner = sb.firstElementChild;
      if (inner) {
        inner.classList.add("h-[calc(100vh-65px)]", "sticky", "top-[65px]");
        inner.classList.remove("h-screen", "shadow-2xl");
      }
    }
  }
}

window.campusApp = new CampusApplication();
