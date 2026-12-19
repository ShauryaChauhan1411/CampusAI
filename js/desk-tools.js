/**
 * NITKKR DESK Replicated Modules:
 * - Hostel Mess Menu (13 Hostels, Hero & 7-Day Matrix, Edit Menu, Room Chef, Canteen Memo)
 * - Student ID Shortlisting for Hostel Mess & Academic/PYQs
 * - PYQ Explorer & In-App Paper Viewer (MST 1, MST 2, END SEM)
 * - Attendance Tracker & What-If Bunk Simulator
 * - CGPA / SGPA Calculator & Target Forecaster (NIT KKR Ordinance: % = CGPA * 9.00)
 * - Campus & Kurukshetra Map & Contacts
 */

class CampusDeskTools {
  constructor(db) {
    this.db = db;
    this.messViewMode = "hero"; // 'hero' | 'matrix'
    this.activeMessDay = this.getTodayShort();
    this.selectedHostel = null;
    this.messOnlyMine = true;

    // PYQ filters
    this.pyqBranch = "ALL";
    this.pyqSemester = "ALL";
    this.pyqYear = "ALL";
    this.pyqExam = "ALL";
    this.pyqSession = "ALL";
    this.pyqSort = "newest";
    this.pyqSearch = "";
    this.pyqShortlistMine = false;

    // Attendance
    this.targetCutoff = 65;
    this.bunkSimCount = 1;
    this.simSubjectCode = "ALL";

    // CGPA Calculator
    this.cgpaTab = "sgpa"; // 'sgpa' | 'cumulative'
    this.sgpaRows = [
      { code: "SUB-1", name: "Subject 1", credits: 4, grade: 9 },
      { code: "SUB-2", name: "Subject 2", credits: 4, grade: 8 },
      { code: "SUB-3", name: "Subject 3", credits: 4, grade: 10 },
      { code: "SUB-4", name: "Subject 4", credits: 3, grade: 9 },
      { code: "SUB-5", name: "Subject 5", credits: 4, grade: 8 },
      { code: "SUB-6", name: "Subject 6", credits: 3, grade: 9 }
    ];
    this.cumSemesters = [
      { sem: "Sem 1", credits: 22, sgpa: 8.65, active: true },
      { sem: "Sem 2", credits: 22, sgpa: 9.05, active: true },
      { sem: "Sem 3", credits: 22, sgpa: "", active: false },
      { sem: "Sem 4", credits: 22, sgpa: "", active: false }
    ];
    this.targetCGPA = 8.5;

    // Map
    this.mapTab = "CAMPUS";
    this.mapSearch = "";
  }

  getTodayShort() {
    const map = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    return map[new Date().getDay()] || "MON";
  }

  // ==========================================
  // STUDENT ID SHORTLISTING HELPERS
  // ==========================================
  resolveStudentHostel(user) {
    const hostels = this.db.data.messHostels || ["H1","H2","H3","H4","H5","H6","H7","H8","H9","H10","H11","Alaknanda","Bhagirathi","Cauvery"];
    if (!user || !user.hostel) return "H7";
    const raw = String(user.hostel).trim().toLowerCase();
    const numMatch = raw.match(/hostel\s*(?:no\.?)?\s*(\d+)/i) || raw.match(/\bh[\s-]*(\d+)\b/i) || raw.match(/^(\d+)$/);
    if (numMatch) {
      const candidate = "H" + numMatch[1];
      if (hostels.includes(candidate)) return candidate;
      return candidate;
    }
    const sorted = [...hostels].sort((a, b) => b.length - a.length);
    for (const h of sorted) {
      if (raw.includes(h.toLowerCase())) return h;
    }
    if (raw.includes("kalpana")) return "Kalpana Chawla Bhawan";
    return String(user.hostel).trim();
  }

  resolveStudentAcademicProfile(user) {
    const validBranches = ["CS", "IT", "AIML", "AIDS"];
    let branch = (user && validBranches.includes(user.branch)) ? user.branch : "CS";
    let year = "2";
    if (user && user.year) {
      const m = user.year.match(/(\d)/);
      if (m) year = m[1];
    } else if (user && user.rollNo) {
      // NIT KKR Roll No heuristic e.g. 123xxxx -> 2023 batch
      const roll = String(user.rollNo);
      if (roll.startsWith("125")) year = "1";
      else if (roll.startsWith("124")) year = "2";
      else if (roll.startsWith("123")) year = "3";
      else if (roll.startsWith("122") || roll.startsWith("121")) year = "4";
    }
    const section = (user && user.section) || "Section-A";
    return { branch, year, section, rollNo: (user && (user.rollNo || user.id)) || "N/A" };
  }

  getNextMealInfo() {
    const hour = new Date().getHours() + new Date().getMinutes() / 60;
    if (hour < 9) return { slot: "breakfast", label: "BREAKFAST", time: "07:00 – 09:00 AM" };
    if (hour < 14) return { slot: "lunch", label: "LUNCH", time: "12:30 – 02:00 PM" };
    if (hour < 21) return { slot: "dinner", label: "DINNER", time: "07:30 – 09:00 PM" };
    return { slot: "breakfast", label: "TOMORROW BREAKFAST", time: "07:00 – 09:00 AM" };
  }

  // ==========================================
  // 1. HOSTEL MESS MENU (REPLICATED + STUDENT ID SHORTLISTED)
  // ==========================================
  renderMessMenu(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const user = this.db.getActiveUser();
    const shortlistedHostel = this.resolveStudentHostel(user);
    const allHostels = this.db.data.messHostels || ["H1","H2","H3","H4","H5","H6","H7","H8","H9","H10","Alaknanda","Bhagirathi","Cauvery"];
    if (!this.selectedHostel) this.selectedHostel = shortlistedHostel;
    if (this.messOnlyMine) this.selectedHostel = shortlistedHostel;

    const menus = this.db.data.messMenus || {};
    const hostelMenu = menus[this.selectedHostel] || null;
    const days = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
    const dayMenu = hostelMenu ? hostelMenu[this.activeMessDay] : null;
    const nextMeal = this.getNextMealInfo();

    const roomChef = this.db.data.roomChef || [];
    const canteenMemo = this.db.data.canteenMemo || "";

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Header & Student ID Shortlist Banner -->
        <div class="bg-white dark:bg-[#1a1c21] rounded-xl p-6 border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div class="flex flex-wrap items-center gap-2 mb-2">
              <span class="px-2.5 py-0.5 rounded bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-xs font-bold uppercase tracking-wider">
                <i class="fas fa-utensils mr-1"></i> Hostel Mess Schedule
              </span>
              <span class="px-2.5 py-0.5 rounded bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038] text-xs font-bold">
                <i class="fas fa-id-badge mr-1 text-[#c21717]"></i> Shortlisted for ID: ${user.rollNo || user.id} (${shortlistedHostel})
              </span>
            </div>
            <h2 class="text-2xl font-black text-[#212121] dark:text-[#f1f3f5]">${this.selectedHostel} Mess Menu</h2>
            <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-1">Next Meal: <strong>${nextMeal.label}</strong> (${nextMeal.time}) • All 13 NIT KKR Hostels supported</p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button onclick="window.deskTools.toggleMessShortlist()" class="px-3.5 py-2 rounded-lg text-xs font-bold border ${this.messOnlyMine ? 'bg-[#c21717] border-[#c21717] text-white' : 'bg-[#f4f4f4] dark:bg-[#22252b] border-[#e6e6e6] dark:border-[#2c3038] text-[#212121] dark:text-[#f1f3f5] hover:border-[#c21717]'}">
              <i class="fas fa-filter mr-1"></i> ${this.messOnlyMine ? `My Hostel (${shortlistedHostel})` : 'All 13 Hostels'}
            </button>
            <button onclick="window.deskTools.setMessViewMode('${this.messViewMode === 'hero' ? 'matrix' : 'hero'}')" class="px-3.5 py-2 rounded-lg bg-[#f4f4f4] dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717] text-[#212121] dark:text-[#f1f3f5] text-xs font-bold">
              <i class="fas ${this.messViewMode === 'hero' ? 'fa-table' : 'fa-th-large'} mr-1"></i> ${this.messViewMode === 'hero' ? '7-Day Matrix' : 'Hero Cards'}
            </button>
            <button onclick="window.deskTools.openEditMessModal('${this.selectedHostel}')" class="px-3.5 py-2 rounded-lg bg-[#c21717] hover:bg-[#a41515] text-white text-xs font-bold">
              <i class="fas fa-edit mr-1"></i> Edit Menu
            </button>
          </div>
        </div>

        <!-- Hostel Selector (when browsing all 13 hostels) -->
        ${!this.messOnlyMine ? `
          <div class="bg-white dark:bg-slate-800 p-4 rounded-3xl border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-1.5">
            ${allHostels.map(h => {
              const ready = Boolean(menus[h]);
              const active = this.selectedHostel === h;
              return `
                <button onclick="window.deskTools.selectMessHostel('${h}')"
                  class="px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                    active ? 'bg-amber-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }">
                  <span>${h}</span>
                  <span class="w-1.5 h-1.5 rounded-full ${ready ? 'bg-emerald-400' : 'bg-slate-400'}"></span>
                </button>
              `;
            }).join('')}
          </div>
        ` : ''}

        ${this.messViewMode === "hero" ? `
          <!-- Day Tabs -->
          <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
            ${days.map(d => `
              <button onclick="window.deskTools.setMessDay('${d}')"
                class="px-4 py-2 rounded-xl text-xs font-black transition-all ${
                  this.activeMessDay === d ? 'bg-[#c21717] text-white shadow-md' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }">${d}</button>
            `).join('')}
          </div>

          <!-- 3 Meal Cards -->
          ${!dayMenu ? `
            <div class="py-14 text-center bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-6">
              <i class="fas fa-utensils text-3xl text-slate-300 mb-2"></i>
              <h4 class="text-sm font-bold text-slate-800 dark:text-slate-200">NO PUBLISHED MENU FOR ${this.selectedHostel}</h4>
              <p class="text-xs text-slate-500 mt-1">Click below to add custom dishes for ${this.selectedHostel}.</p>
              <button onclick="window.deskTools.openEditMessModal('${this.selectedHostel}')" class="mt-4 px-4 py-2 bg-amber-600 text-white rounded-xl text-xs font-bold">
                + Add Dishes for ${this.selectedHostel}
              </button>
            </div>
          ` : `
            <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
              ${[
                { key: "breakfast", title: "BREAKFAST", time: "07:00 – 09:00 AM", icon: "fa-mug-hot", color: "amber" },
                { key: "lunch", title: "LUNCH", time: "12:30 – 02:00 PM", icon: "fa-sun", color: "emerald" },
                { key: "dinner", title: "DINNER", time: "07:30 – 09:00 PM", icon: "fa-moon", color: "indigo" }
              ].map(slot => {
                const m = dayMenu[slot.key] || { items: [], extra: "" };
                const isNext = nextMeal.slot === slot.key;
                return `
                  <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border ${isNext ? 'border-amber-500 ring-2 ring-amber-500/20' : 'border-slate-200 dark:border-slate-700'} shadow-sm flex flex-col justify-between space-y-4">
                    <div>
                      <div class="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
                        <div class="flex items-center gap-2">
                          <span class="w-8 h-8 rounded-xl bg-${slot.color}-100 dark:bg-${slot.color}-900/40 text-${slot.color}-600 dark:text-${slot.color}-400 flex items-center justify-center text-xs">
                            <i class="fas ${slot.icon}"></i>
                          </span>
                          <div>
                            <h4 class="text-xs font-black text-slate-900 dark:text-white">${slot.title}</h4>
                            <p class="text-[10px] text-slate-400">${slot.time}</p>
                          </div>
                        </div>
                        ${isNext ? `<span class="px-2 py-0.5 rounded-full text-[9px] font-black bg-amber-500 text-white uppercase">Next</span>` : ''}
                      </div>
                      <ol class="mt-3 space-y-1.5 text-xs text-slate-700 dark:text-slate-200 list-decimal pl-4">
                        ${(m.items || []).map(item => `<li>${item}</li>`).join('')}
                      </ol>
                    </div>
                    ${m.extra ? `
                      <div class="pt-3 border-t border-slate-100 dark:border-slate-700 text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                        <i class="fas fa-plus-circle mr-1"></i> EXTRA: ${m.extra}
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          `}
        ` : `
          <!-- 7-Day Matrix View -->
          <div class="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-50 dark:bg-slate-900 text-[11px] uppercase font-black text-slate-500">
                <tr>
                  <th class="p-4">Day</th>
                  <th class="p-4">Breakfast (7–9 AM)</th>
                  <th class="p-4">Lunch (12:30–2 PM)</th>
                  <th class="p-4">Dinner (7:30–9 PM)</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-700">
                ${days.map(d => {
                  const dm = hostelMenu && hostelMenu[d];
                  return `
                    <tr class="${d === this.activeMessDay ? 'bg-[#fdf2f2] dark:bg-red-950/40' : ''}">
                      <td class="p-4 font-black text-[#c21717] dark:text-red-300">${d}</td>
                      <td class="p-4 text-slate-700 dark:text-slate-300">${dm ? dm.breakfast.items.join(", ") : "—"}</td>
                      <td class="p-4 text-slate-700 dark:text-slate-300">${dm ? dm.lunch.items.join(", ") : "—"}</td>
                      <td class="p-4 text-slate-700 dark:text-slate-300">${dm ? dm.dinner.items.join(", ") : "—"}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}

        <!-- Room Chef & Canteen Memo -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
            <div class="flex items-center justify-between">
              <h3 class="text-sm font-bold text-slate-900 dark:text-white"><i class="fas fa-shopping-basket text-emerald-500 mr-1.5"></i> Room Chef (${roomChef.length} in stock)</h3>
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${["Eggs", "Coffee", "Milk", "Dahi", "Apples", "Poha", "Maggi", "Peanut Butter"].map(p => `
                <button onclick="window.deskTools.addRoomChefItem('${p}')" class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 hover:bg-emerald-600 hover:text-white text-[11px] font-bold text-slate-700 dark:text-slate-300 transition-colors">
                  + ${p}
                </button>
              `).join('')}
            </div>
            <form onsubmit="window.deskTools.handleAddRoomChef(event)" class="flex gap-2">
              <input type="text" id="room-chef-input" placeholder="Add custom snack / grocery..." class="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none">
              <button type="submit" class="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold">Add</button>
            </form>
            <div class="flex flex-wrap gap-2">
              ${roomChef.map((item, idx) => `
                <span class="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  ${item}
                  <button onclick="window.deskTools.removeRoomChefItem(${idx})" class="text-rose-500 hover:text-rose-700">&times;</button>
                </span>
              `).join('')}
            </div>
          </div>

          <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white"><i class="fas fa-sticky-note text-amber-500 mr-1.5"></i> Cooking & Canteen Memo</h3>
            <textarea rows="4" oninput="window.deskTools.saveCanteenMemo(this.value)" placeholder="Write hostel canteen favorites, late night Maggi notes, or mess rebate reminders..."
              class="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500">${canteenMemo}</textarea>
          </div>
        </div>
      </div>
    `;
  }

  toggleMessShortlist() {
    this.messOnlyMine = !this.messOnlyMine;
    this.renderMessMenu("main-content-area");
  }

  selectMessHostel(h) {
    this.selectedHostel = h;
    this.messOnlyMine = false;
    this.renderMessMenu("main-content-area");
  }

  setMessDay(d) {
    this.activeMessDay = d;
    this.renderMessMenu("main-content-area");
  }

  setMessViewMode(mode) {
    this.messViewMode = mode;
    this.renderMessMenu("main-content-area");
  }

  addRoomChefItem(item) {
    if (!this.db.data.roomChef) this.db.data.roomChef = [];
    if (!this.db.data.roomChef.includes(item)) {
      this.db.data.roomChef.push(item);
      if (this.db.saveUserState) {
        this.db.saveUserState({ roomChef: this.db.data.roomChef });
      } else {
        this.db.persist();
      }
      this.renderMessMenu("main-content-area");
    }
  }

  handleAddRoomChef(e) {
    e.preventDefault();
    const inp = document.getElementById("room-chef-input");
    const val = inp && inp.value.trim();
    if (val) this.addRoomChefItem(val);
  }

  removeRoomChefItem(idx) {
    if (this.db.data.roomChef) {
      this.db.data.roomChef.splice(idx, 1);
      if (this.db.saveUserState) {
        this.db.saveUserState({ roomChef: this.db.data.roomChef });
      } else {
        this.db.persist();
      }
      this.renderMessMenu("main-content-area");
    }
  }

  saveCanteenMemo(val) {
    this.db.data.canteenMemo = val;
    if (this.db.saveUserState) {
      this.db.saveUserState({ canteenMemo: val });
    } else {
      this.db.persist();
    }
  }

  openEditMessModal(hostel) {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;
    const menus = this.db.data.messMenus || {};
    const dayObj = (menus[hostel] && menus[hostel][this.activeMessDay]) || {
      breakfast: { items: [], extra: "" },
      lunch: { items: [], extra: "" },
      dinner: { items: [], extra: "" }
    };

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Edit ${hostel} Menu (${this.activeMessDay})</h3>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-white"><i class="fas fa-times"></i></button>
          </div>
          <form onsubmit="window.deskTools.saveMessMenuEdit(event, '${hostel}')" class="space-y-3">
            <div>
              <label class="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Breakfast Items (comma separated)</label>
              <input type="text" id="edit-mess-bf" value="${(dayObj.breakfast.items || []).join(', ')}" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Lunch Items (comma separated)</label>
              <input type="text" id="edit-mess-ln" value="${(dayObj.lunch.items || []).join(', ')}" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Dinner Items (comma separated)</label>
              <input type="text" id="edit-mess-dn" value="${(dayObj.dinner.items || []).join(', ')}" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-500">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-amber-600 text-white rounded-xl text-xs font-bold">Save Menu</button>
            </div>
          </form>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  saveMessMenuEdit(e, hostel) {
    e.preventDefault();
    if (!this.db.data.messMenus) this.db.data.messMenus = {};
    if (!this.db.data.messMenus[hostel]) this.db.data.messMenus[hostel] = {};
    const split = (id) => (document.getElementById(id).value || "").split(",").map(s => s.trim()).filter(Boolean);
    const dayObj = {
      breakfast: { items: split("edit-mess-bf"), extra: "Milk" },
      lunch: { items: split("edit-mess-ln"), extra: "Salad" },
      dinner: { items: split("edit-mess-dn"), extra: "Milk" }
    };
    if (this.db.saveMessMenu) {
      this.db.saveMessMenu(hostel, this.activeMessDay, dayObj);
    } else {
      this.db.data.messMenus[hostel][this.activeMessDay] = dayObj;
      this.db.persist();
    }
    window.marketplaceApp.closeModal();
    this.renderMessMenu("main-content-area");
  }

  // ==========================================
  // 2. PYQ EXPLORER & PAPER VIEWER
  // ==========================================
  _getFilteredPYQs() {
    const user = this.db.getActiveUser();
    const profile = this.resolveStudentAcademicProfile(user);
    const allPapers = (window.NIT_DRIVE_PYQS && window.NIT_DRIVE_PYQS.length)
      ? window.NIT_DRIVE_PYQS
      : (this.db.data.pyqPapers || []);

    const effYear = this.pyqShortlistMine ? profile.year : this.pyqYear;

    const filtered = allPapers.filter(p => {
      if (this.pyqSemester !== "ALL" && String(p.semester) !== String(this.pyqSemester)) return false;
      if (effYear !== "ALL" && String(p.year) !== String(effYear)) return false;
      if (this.pyqExam !== "ALL" && p.examType !== this.pyqExam) return false;
      if (this.pyqSession !== "ALL" && String(p.session) !== String(this.pyqSession)) return false;
      if (this.pyqSearch) {
        const q = this.pyqSearch.toLowerCase();
        if (!(p.subject || "").toLowerCase().includes(q) && !(p.code || "").toLowerCase().includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      if (this.pyqSort === "oldest") {
        return (Number(a.session) || 0) - (Number(b.session) || 0) || (Number(a.semester) || 0) - (Number(b.semester) || 0);
      }
      if (this.pyqSort === "semester_asc") {
        return (Number(a.semester) || 0) - (Number(b.semester) || 0) || (Number(b.session) || 0) - (Number(a.session) || 0);
      }
      if (this.pyqSort === "subject_az") {
        return String(a.subject || "").localeCompare(String(b.subject || ""));
      }
      return (Number(b.session) || 0) - (Number(a.session) || 0) || (Number(a.semester) || 0) - (Number(b.semester) || 0) || String(a.subject || "").localeCompare(String(b.subject || ""));
    });

    return { allPapers, filtered, profile };
  }

  _renderPYQCardsHTML(filtered) {
    if (filtered.length === 0) {
      return `
        <div class="col-span-full py-14 text-center bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700">
          <p class="text-xs font-bold text-slate-500">No PYQ papers matched your filters.</p>
        </div>
      `;
    }
    return filtered.map(p => `
      <div onclick="window.deskTools.openPYQModal('${p.id}', 'paper')"
        class="cursor-pointer bg-white dark:bg-slate-800 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 hover:border-[#c21717] shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-3">
        <div>
          <div class="flex items-center justify-between gap-2">
            <span class="px-2 py-0.5 rounded-lg text-[10px] font-black bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300">${p.code}</span>
            <div class="flex items-center gap-1.5">
              ${p.solutionPdfUrl ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">Solution</span>` : ''}
              <span class="px-2 py-0.5 rounded-full text-[10px] font-black ${p.examType === 'END SEM' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'}">${p.examType}</span>
            </div>
          </div>
          <h4 class="text-sm font-bold text-slate-900 dark:text-white mt-2">${p.subject}</h4>
          <p class="text-[11px] text-slate-500 mt-1">${p.session} • Sem ${p.semester}</p>
        </div>
        <div class="pt-2.5 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between text-xs font-semibold text-[#c21717] dark:text-red-300">
          <span>${p.solutionPdfUrl ? 'Paper &amp; Solution' : 'Open Paper'}</span>
          <i class="fas fa-file-pdf text-rose-500"></i>
        </div>
      </div>
    `).join('');
  }

  renderPYQHub(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    this._syncCloudPYQs();

    const { allPapers, filtered, profile } = this._getFilteredPYQs();
    const pendingList = this._pendingCloudPYQs || [];
    const activeUser = this.db.getActiveUser();
    const isAdmin = Boolean(activeUser && activeUser.role === "college_admin");

    const mst1Count = allPapers.filter(p => p.examType === "MST 1").length;
    const mst2Count = allPapers.filter(p => p.examType === "MST 2").length;
    const mst3Count = allPapers.filter(p => p.examType === "MST 3").length;
    const endCount = allPapers.filter(p => p.examType === "END SEM").length;

    const semesters = ["1", "2", "3", "4", "5", "6", "7", "8"];
    const sessions = [...new Set(allPapers.map(p => String(p.session || "")).filter(Boolean))].sort((a, b) => Number(b) - Number(a));

    container.innerHTML = `
      <div class="space-y-6">
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">PYQ Archive</h2>
            <p class="text-xs text-slate-500 mt-0.5">${allPapers.length} papers • Mid-Sem 1, Mid-Sem 2 &amp; End-Sem</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button onclick="window.deskTools.openContributePYQModal()" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#c21717] hover:bg-[#a41515] text-white shadow-sm">
              <i class="fas fa-upload mr-1.5"></i> Contribute PYQ
            </button>
            <button onclick="window.deskTools.togglePYQMine()" class="px-3.5 py-2 rounded-xl text-xs font-bold border ${this.pyqShortlistMine ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'}">
              <i class="fas fa-filter mr-1.5"></i> ${this.pyqShortlistMine ? `Year ${profile.year} Only` : `My Year (${profile.year})`}
            </button>
          </div>
        </div>

        ${isAdmin && pendingList.length ? `
          <div class="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 space-y-2.5">
            <h3 class="text-xs font-black uppercase text-amber-800 dark:text-amber-300"><i class="fas fa-inbox mr-1.5"></i>Pending PYQ Contributions (${pendingList.length})</h3>
            <div class="space-y-2">
              ${pendingList.map(p => `
                <div class="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 p-3 rounded-xl border border-amber-200 dark:border-amber-800/60">
                  <div class="min-w-0">
                    <p class="text-xs font-bold text-slate-900 dark:text-white truncate">${p.subject} (${p.code})</p>
                    <p class="text-[11px] text-slate-500">${p.examType} • ${p.session} • Sem ${p.semester} • By ${p.submittedBy || 'Student'}</p>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <a href="${p.fileUrl}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold">View</a>
                    <button onclick="window.deskTools.approvePendingPYQ('${p.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">Approve</button>
                    <button onclick="window.deskTools.rejectPendingPYQ('${p.id}')" class="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold">Reject</button>
                  </div>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}

        <!-- Filters & Sort -->
        <div class="bg-white dark:bg-slate-800 p-4 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              ${[
                { id: "ALL", label: `ALL EXAMS (${allPapers.length})` },
                { id: "MST 1", label: `Mid-Sem 1 (${mst1Count})` },
                { id: "MST 2", label: `Mid-Sem 2 (${mst2Count})` },
                ...(mst3Count > 0 ? [{ id: "MST 3", label: `Mid-Sem 3 (${mst3Count})` }] : []),
                { id: "END SEM", label: `End-Sem (${endCount})` }
              ].map(ex => `
                <button onclick="window.deskTools.setPYQFilter('exam', '${ex.id}')"
                  class="px-3.5 py-1.5 rounded-xl text-xs font-bold ${this.pyqExam === ex.id ? 'bg-[#c21717] text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'}">
                  ${ex.label}
                </button>
              `).join('')}
            </div>
            <span id="pyq-count-label" class="text-[11px] font-bold text-slate-400">Showing ${filtered.length} of ${allPapers.length}</span>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <select onchange="window.deskTools.setPYQFilter('semester', this.value)" class="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-white">
              <option value="ALL" ${this.pyqSemester === 'ALL' ? 'selected' : ''}>All Semesters (1–8)</option>
              ${semesters.map(sem => `<option value="${sem}" ${String(this.pyqSemester) === sem ? 'selected' : ''}>Semester ${sem}</option>`).join('')}
            </select>
            <select onchange="window.deskTools.setPYQFilter('session', this.value)" class="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-white">
              <option value="ALL" ${this.pyqSession === 'ALL' ? 'selected' : ''}>All Paper Years</option>
              ${sessions.map(yr => `<option value="${yr}" ${String(this.pyqSession) === yr ? 'selected' : ''}>${yr}</option>`).join('')}
            </select>
            <select onchange="window.deskTools.setPYQFilter('sort', this.value)" class="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-white">
              <option value="newest" ${this.pyqSort === 'newest' ? 'selected' : ''}>Sort: Newest Year</option>
              <option value="oldest" ${this.pyqSort === 'oldest' ? 'selected' : ''}>Sort: Oldest Year</option>
              <option value="semester_asc" ${this.pyqSort === 'semester_asc' ? 'selected' : ''}>Sort: Semester (1→8)</option>
              <option value="subject_az" ${this.pyqSort === 'subject_az' ? 'selected' : ''}>Sort: Subject (A→Z)</option>
            </select>
            <input id="pyq-search-input" type="text" placeholder="Search subject / code..." value="${this.pyqSearch}"
              oninput="window.deskTools.setPYQFilter('search', this.value)"
              class="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-white focus:outline-none">
          </div>
        </div>

        <!-- PYQ Cards -->
        <div id="pyq-cards-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${this._renderPYQCardsHTML(filtered)}
        </div>
      </div>
    `;
  }

  togglePYQMine() {
    this.pyqShortlistMine = !this.pyqShortlistMine;
    this.renderPYQHub("main-content-area");
  }

  setPYQFilter(kind, val) {
    if (kind === "exam") this.pyqExam = val;
    if (kind === "branch") { this.pyqBranch = val; this.pyqShortlistMine = false; }
    if (kind === "semester") { this.pyqSemester = val; this.pyqShortlistMine = false; }
    if (kind === "year") { this.pyqYear = val; this.pyqShortlistMine = false; }
    if (kind === "session") this.pyqSession = val;
    if (kind === "sort") this.pyqSort = val;
    if (kind === "search") {
      this.pyqSearch = val;
      const grid = document.getElementById("pyq-cards-grid");
      const countEl = document.getElementById("pyq-count-label");
      if (grid) {
        const { allPapers, filtered } = this._getFilteredPYQs();
        grid.innerHTML = this._renderPYQCardsHTML(filtered);
        if (countEl) countEl.textContent = `Showing ${filtered.length} of ${allPapers.length}`;
        return;
      }
    }
    this.renderPYQHub("main-content-area");
  }

  rotatePYQPreview() {
    const iframe = document.getElementById("pyq-preview-iframe");
    if (!iframe) return;
    this._pyqRotation = ((this._pyqRotation || 0) + 90) % 360;
    iframe.style.transform = `rotate(${this._pyqRotation}deg)`;
  }

  openContributePYQModal() {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-sm">
        <div class="bg-white dark:bg-slate-800 rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
            <h3 class="text-base font-bold text-slate-900 dark:text-white"><i class="fas fa-file-upload text-[#c21717] mr-2"></i>Contribute Question Paper</h3>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white"><i class="fas fa-times"></i></button>
          </div>
          <form onsubmit="window.deskTools.submitContributedPYQ(event)" class="space-y-3">
            <input type="text" id="pyq-contrib-subject" required placeholder="Subject Name (e.g., Data Structures)" class="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs" />
            <div class="grid grid-cols-2 gap-2.5">
              <input type="text" id="pyq-contrib-code" required placeholder="Paper Code (e.g., CSPC-201)" class="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs uppercase" />
              <input type="number" id="pyq-contrib-year" required min="2015" max="2030" value="2026" placeholder="Year (e.g., 2026)" class="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs" />
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <select id="pyq-contrib-sem" required class="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                <option value="">Semester *</option>
                ${[1,2,3,4,5,6,7,8].map(s => `<option value="${s}">Semester ${s}</option>`).join("")}
              </select>
              <select id="pyq-contrib-exam" required class="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                <option value="">Exam Type *</option>
                <option value="END SEM">End-Sem</option>
                <option value="MST 1">Mid-Sem 1</option>
                <option value="MST 2">Mid-Sem 2</option>
                <option value="MST 3">Mid-Sem 3</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Upload PDF or Photo *</label>
              <input type="file" id="pyq-contrib-file" accept=".pdf,image/*" required class="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#c21717] file:text-white file:text-xs file:font-bold" />
            </div>
            <p class="text-[11px] text-slate-500">Submitted papers are reviewed by College Admin before appearing in the PYQ Archive.</p>
            <button type="submit" id="btn-submit-pyq-contrib" class="w-full py-2.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold">
              Submit for Admin Approval
            </button>
          </form>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  async submitContributedPYQ(e) {
    e.preventDefault();
    const btn = document.getElementById("btn-submit-pyq-contrib");
    const fileInput = document.getElementById("pyq-contrib-file");
    const file = fileInput && fileInput.files && fileInput.files[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      alert("File must be under 10 MB.");
      return;
    }
    if (btn) { btn.disabled = true; btn.textContent = "Uploading..."; }
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => reject(new Error("Could not read file."));
        r.readAsDataURL(file);
      });
      const up = await this.db.uploadToCloudinaryViaWorker(dataUrl, false);
      if (!up || !up.secureUrl) throw new Error("Upload failed.");
      const user = this.db.getActiveUser() || {};
      const entry = {
        id: "PYQ-USER-" + Date.now().toString(36),
        subject: document.getElementById("pyq-contrib-subject").value.trim(),
        code: document.getElementById("pyq-contrib-code").value.trim().toUpperCase(),
        session: String(document.getElementById("pyq-contrib-year").value).trim(),
        semester: String(document.getElementById("pyq-contrib-sem").value).trim(),
        examType: document.getElementById("pyq-contrib-exam").value,
        fileUrl: up.secureUrl,
        submittedBy: user.name || user.email || "Student",
        submittedAt: new Date().toISOString(),
        status: "Pending"
      };
      if (this.db.rtdb) {
        await this.db.rtdb.ref(`collections/pendingPYQs/${entry.id}`).set(entry);
      }
      window.marketplaceApp.closeModal();
      alert("Thank you! Your question paper has been sent to Admin for approval.");
    } catch (err) {
      alert((err && err.message) || "Could not submit question paper.");
      if (btn) { btn.disabled = false; btn.textContent = "Submit for Admin Approval"; }
    }
  }

  async _syncCloudPYQs() {
    if (!this.db || !this.db.rtdb || this._cloudPYQsLoaded) return;
    this._cloudPYQsLoaded = true;
    try {
      const appSnap = await this.db.rtdb.ref("collections/approvedPYQs").once("value");
      this._approvedCloudPYQs = Object.values(appSnap.val() || {});
      const u = this.db.getActiveUser();
      if (u && u.role === "college_admin") {
        const pendSnap = await this.db.rtdb.ref("collections/pendingPYQs").once("value");
        this._pendingCloudPYQs = Object.values(pendSnap.val() || {});
      }
      if (window.campusApp && window.campusApp.activeView === "pyqs") {
        this.renderPYQHub("main-content-area");
      }
    } catch (_) {}
  }

  async approvePendingPYQ(id) {
    const item = (this._pendingCloudPYQs || []).find(x => x && x.id === id);
    if (!item || !this.db || !this.db.rtdb) return;
    const approved = { ...item, status: "Approved", approvedAt: new Date().toISOString() };
    await this.db.rtdb.ref(`collections/approvedPYQs/${id}`).set(approved);
    await this.db.rtdb.ref(`collections/pendingPYQs/${id}`).remove();
    this._pendingCloudPYQs = (this._pendingCloudPYQs || []).filter(x => x.id !== id);
    this._approvedCloudPYQs = [approved, ...(this._approvedCloudPYQs || [])];
    this.renderPYQHub("main-content-area");
  }

  async rejectPendingPYQ(id) {
    if (!this.db || !this.db.rtdb) return;
    await this.db.rtdb.ref(`collections/pendingPYQs/${id}`).remove();
    this._pendingCloudPYQs = (this._pendingCloudPYQs || []).filter(x => x.id !== id);
    this.renderPYQHub("main-content-area");
  }

  openPYQModal(paperId, mode = "paper") {
    const basePapers = (window.NIT_DRIVE_PYQS && window.NIT_DRIVE_PYQS.length)
      ? window.NIT_DRIVE_PYQS
      : (this.db.data.pyqPapers || []);
    const allPapers = [...(this._approvedCloudPYQs || []), ...basePapers];
    const p = allPapers.find(x => x.id === paperId) || (this.db.data.pyqPapers || []).find(x => x.id === paperId);
    const modal = document.getElementById("universal-modal");
    if (!p || !modal) return;

    const fallbackPaper = ((window.NIT_INITIAL_DATA && window.NIT_INITIAL_DATA.pyqPapers) || []).find(x => x.id === paperId);
    const paperPdfUrl = p.pdfUrl || (fallbackPaper && fallbackPaper.pdfUrl) || "";
    const paperDownloadUrl = p.downloadUrl || paperPdfUrl;
    const solPdfUrl = p.solutionPdfUrl || "";
    const solDownloadUrl = p.solutionDownloadUrl || solPdfUrl;
    const isSolution = mode === "solution" && Boolean(solPdfUrl);
    const activePdfUrl = isSolution ? solPdfUrl : paperPdfUrl;
    const activeViewUrl = isSolution ? (p.solutionViewUrl || solPdfUrl) : (p.viewUrl || paperPdfUrl);

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md">
        <div class="bg-white dark:bg-slate-800 rounded-2xl ${activePdfUrl ? 'max-w-4xl' : 'max-w-xl'} w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 max-h-[92vh] flex flex-col">
          <div class="flex items-start justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-700 shrink-0">
            <div class="min-w-0 flex-1">
              <span class="text-[10px] font-black uppercase text-[#c21717] block truncate">${p.code} • ${p.examType} • ${p.session} • Sem ${p.semester}</span>
              <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">${p.subject}</h3>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${solPdfUrl ? `
                <div class="flex bg-slate-100 dark:bg-slate-900 p-0.5 rounded-lg">
                  <button onclick="window.deskTools.openPYQModal('${p.id}', 'paper')" class="px-2 sm:px-3 py-1 rounded-md text-[11px] sm:text-xs font-bold ${!isSolution ? 'bg-[#c21717] text-white' : 'text-slate-600 dark:text-slate-300'}">
                    Paper
                  </button>
                  <button onclick="window.deskTools.openPYQModal('${p.id}', 'solution')" class="px-2 sm:px-3 py-1 rounded-md text-[11px] sm:text-xs font-bold ${isSolution ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'}">
                    Solution
                  </button>
                </div>
              ` : ''}
              ${activePdfUrl ? `
                <button onclick="window.deskTools.rotatePYQPreview()" title="Rotate paper 90°" class="px-2.5 py-1.5 rounded-lg bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717] hover:text-[#c21717] text-[11px] font-bold flex items-center gap-1 shrink-0">
                  <i class="fas fa-redo"></i><span class="hidden sm:inline">Rotate</span>
                </button>
              ` : ''}
              <button onclick="window.marketplaceApp.closeModal()" aria-label="Close" class="w-8 h-8 flex items-center justify-center rounded-lg bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038] hover:text-[#c21717] shrink-0"><i class="fas fa-times text-sm"></i></button>
            </div>
          </div>
          ${activePdfUrl ? `
            <div class="flex-1 min-h-0 overflow-hidden flex items-center justify-center bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
              <iframe id="pyq-preview-iframe" src="${activePdfUrl}" title="${p.subject} (${p.code})" class="w-full h-[50vh] sm:h-[58vh] bg-white transition-transform duration-200"></iframe>
            </div>
          ` : `
            <div class="p-4 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
              <h4 class="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">Key Topics</h4>
              <ul class="text-xs text-slate-600 dark:text-slate-300 list-disc pl-4 space-y-1">
                ${(p.topics || []).map(t => `<li>${t}</li>`).join('')}
              </ul>
            </div>
          `}
          <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-700 shrink-0">
            <button onclick="window.campusApp.openKuruBotWithPYQ('${p.id}', '${isSolution ? 'solution' : 'paper'}')"
              class="px-3.5 py-2 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold flex items-center gap-1.5">
              <i class="fas fa-robot"></i> Ask KuruBot
            </button>
            <div class="flex flex-wrap items-center gap-2">
              ${paperDownloadUrl ? `
                <a href="${paperDownloadUrl}" target="_blank" rel="noopener" class="px-3.5 py-2 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold">
                  <i class="fas fa-download mr-1"></i> Download Paper
                </a>
              ` : ''}
              ${solDownloadUrl ? `
                <a href="${solDownloadUrl}" target="_blank" rel="noopener" class="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold">
                  <i class="fas fa-check-circle mr-1"></i> Download Solution
                </a>
              ` : ''}
              ${activeViewUrl ? `
                <a href="${activeViewUrl}" target="_blank" rel="noopener" class="px-3.5 py-2 bg-slate-700 hover:bg-slate-800 text-white rounded-xl text-xs font-bold">
                  <i class="fas fa-external-link-alt mr-1"></i> Open in Drive
                </a>
              ` : ''}
              <button onclick="window.marketplaceApp.closeModal()" class="px-3.5 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  // ==========================================
  // 3. ATTENDANCE TRACKER & WHAT-IF SIMULATOR
  // ==========================================
  renderAttendanceTracker(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const list = this.db.data.studentAttendance || [];
    const totalAtt = list.reduce((a, s) => a + s.attended, 0);
    const totalCls = list.reduce((a, s) => a + s.total, 0);
    const overallPct = totalCls ? ((totalAtt / totalCls) * 100).toFixed(1) : "0.0";
    const safeCount = list.filter(s => s.total > 0 && ((s.attended / s.total) * 100) >= this.targetCutoff).length;

    const simTarget = this.simSubjectCode === "ALL"
      ? { attended: totalAtt, total: totalCls, subject: "Overall Semester" }
      : (list.find(s => s.code === this.simSubjectCode) || { attended: totalAtt, total: totalCls, subject: "Overall Semester" });
    const simAfterBunk = simTarget.total + this.bunkSimCount > 0
      ? ((simTarget.attended / (simTarget.total + this.bunkSimCount)) * 100).toFixed(1)
      : "0.0";

    container.innerHTML = `
      <div class="space-y-6">
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">Attendance <span class="text-[#c21717] dark:text-red-300 ml-1">${overallPct}%</span></h2>
            <p class="text-xs text-slate-500 mt-0.5">${safeCount}/${list.length} subjects above ${this.targetCutoff}%</p>
          </div>
          <div class="flex items-center gap-1.5">
            ${[65, 75, 85].map(c => `
              <button onclick="window.deskTools.setCutoff(${c})" class="px-3 py-1.5 rounded-xl text-xs font-bold ${this.targetCutoff === c ? 'bg-[#c21717] text-white' : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'}">
                ${c}%
              </button>
            `).join('')}
          </div>
        </div>

        <!-- What-If Bunk Simulator -->
        <div class="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white"><i class="fas fa-flask text-[#c21717] mr-1.5"></i> What-If Bunk Simulator</h3>
            <p class="text-xs text-slate-500 mt-0.5">If you bunk <strong>+${this.bunkSimCount}</strong> class(es) in <strong>${simTarget.subject}</strong>, attendance becomes <strong class="${parseFloat(simAfterBunk) >= this.targetCutoff ? 'text-emerald-600' : 'text-rose-600'}">${simAfterBunk}%</strong>.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <select onchange="window.deskTools.setSimSubject(this.value)" class="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-white">
              <option value="ALL" ${this.simSubjectCode === 'ALL' ? 'selected' : ''}>Overall Semester</option>
              ${list.map(s => `<option value="${s.code}" ${this.simSubjectCode === s.code ? 'selected' : ''}>${s.code}</option>`).join('')}
            </select>
            ${[1, 3, 5, 10].map(n => `
              <button onclick="window.deskTools.setBunkCount(${n})" class="px-3 py-1.5 rounded-xl text-xs font-bold ${this.bunkSimCount === n ? 'bg-[#c21717] text-white' : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300'}">+${n}</button>
            `).join('')}
          </div>
        </div>

        <!-- Subject Cards -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${list.map(s => {
            const pct = s.total ? ((s.attended / s.total) * 100).toFixed(1) : "0.0";
            const safe = s.total > 0 && parseFloat(pct) >= this.targetCutoff;
            const canUndo = s.lastAction === "P" || s.lastAction === "A";
            return `
              <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border ${safe || s.total === 0 ? 'border-slate-200 dark:border-slate-700' : 'border-rose-400 dark:border-rose-700'} shadow-sm space-y-3">
                <div class="flex items-center justify-between">
                  <span class="px-2.5 py-0.5 rounded-lg text-[10px] font-black bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300">${s.code}</span>
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black ${s.total === 0 ? 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300' : safe ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'}">
                    ${s.total === 0 ? 'NO CLASSES' : (safe ? 'SAFE' : 'RISK')} • ${pct}%
                  </span>
                </div>
                <h4 class="text-sm font-bold text-slate-900 dark:text-white">${s.subject}</h4>
                <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>Attended: <strong>${s.attended} / ${s.total}</strong></span>
                  <div class="flex flex-wrap items-center gap-1.5">
                    <button onclick="window.deskTools.markAttendance('${s.code}', true)" class="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold">+ Present</button>
                    <button onclick="window.deskTools.markAttendance('${s.code}', false)" class="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[11px] font-bold">+ Absent</button>
                    <button onclick="window.deskTools.undoAttendance('${s.code}')" ${canUndo ? '' : 'disabled'} title="${canUndo ? 'Undo last marked attendance' : 'Only the last marked attendance can be undone'}" class="px-2.5 py-1 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 dark:text-slate-200 rounded-lg text-[11px] font-bold">
                      <i class="fas fa-undo mr-1"></i>Undo
                    </button>
                    <button onclick="window.deskTools.openEditAttendanceModal('${s.code}')" title="Edit present & total attendance" class="px-2.5 py-1 bg-[#fdf2f2] dark:bg-red-950/40 hover:bg-[#fdf2f2] dark:hover:bg-red-900/50 text-[#c21717] dark:text-red-300 rounded-lg text-[11px] font-bold">
                      <i class="fas fa-pen mr-1"></i>Edit
                    </button>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  setCutoff(c) { this.targetCutoff = c; this.renderAttendanceTracker("main-content-area"); }
  setBunkCount(n) { this.bunkSimCount = n; this.renderAttendanceTracker("main-content-area"); }
  setSimSubject(code) { this.simSubjectCode = code; this.renderAttendanceTracker("main-content-area"); }

  markAttendance(code, present, skipRender = false) {
    const list = this.db.data.studentAttendance || [];
    const norm = String(code || "").toUpperCase().replace(/\s+/g, "-");
    const sub = list.find(s =>
      s.code.toUpperCase() === norm ||
      norm.includes(s.code.toUpperCase()) ||
      norm.includes(s.code.toUpperCase().replace("-", ""))
    );
    if (sub) {
      sub.total = (Number(sub.total) || 0) + 1;
      if (present) sub.attended = (Number(sub.attended) || 0) + 1;
      sub.lastAction = present ? "P" : "A";
      if (this.db.saveUserState) {
        this.db.saveUserState({ studentAttendance: this.db.data.studentAttendance });
      } else {
        this.db.persist();
      }
      if (!skipRender) this.renderAttendanceTracker("main-content-area");
      return sub;
    }
    return null;
  }

  undoAttendance(code, skipRender = false) {
    const list = this.db.data.studentAttendance || [];
    const norm = String(code || "").toUpperCase().replace(/\s+/g, "-");
    const sub = list.find(s =>
      s.code.toUpperCase() === norm ||
      norm.includes(s.code.toUpperCase()) ||
      norm.includes(s.code.toUpperCase().replace("-", ""))
    );
    if (!sub || (sub.lastAction !== "P" && sub.lastAction !== "A")) return null;

    sub.total = Math.max(0, (Number(sub.total) || 0) - 1);
    if (sub.lastAction === "P") {
      sub.attended = Math.max(0, (Number(sub.attended) || 0) - 1);
    }
    sub.lastAction = null;

    if (this.db.saveUserState) {
      this.db.saveUserState({ studentAttendance: this.db.data.studentAttendance });
    } else {
      this.db.persist();
    }
    if (!skipRender) this.renderAttendanceTracker("main-content-area");
    return sub;
  }

  openEditAttendanceModal(code) {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;
    const list = this.db.data.studentAttendance || [];
    const sub = list.find(s => s.code === code);
    if (!sub) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700">
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
            <div>
              <span class="px-2 py-0.5 rounded-lg text-[10px] font-black bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300">${sub.code}</span>
              <h3 class="text-base font-bold text-slate-900 dark:text-white mt-1">Edit Attendance</h3>
              <p class="text-[11px] text-slate-500">${sub.subject}</p>
            </div>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
              <i class="fas fa-times"></i>
            </button>
          </div>

          <form onsubmit="window.deskTools.handleEditAttendance(event, '${sub.code}')" class="space-y-4 mt-4">
            <div id="edit-att-error" class="hidden p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold"></div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Present (Attended)</label>
                <input type="number" id="edit-att-present" min="0" step="1" required value="${Number(sub.attended) || 0}" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white focus:outline-none">
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Total Classes</label>
                <input type="number" id="edit-att-total" min="0" step="1" required value="${Number(sub.total) || 0}" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white focus:outline-none">
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold shadow-md">Save Attendance</button>
            </div>
          </form>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  handleEditAttendance(e, code) {
    e.preventDefault();
    const presentVal = parseInt(document.getElementById("edit-att-present").value, 10);
    const totalVal = parseInt(document.getElementById("edit-att-total").value, 10);
    const errEl = document.getElementById("edit-att-error");

    if (isNaN(presentVal) || isNaN(totalVal) || presentVal < 0 || totalVal < 0) {
      if (errEl) {
        errEl.textContent = "Present and Total classes must be 0 or greater.";
        errEl.classList.remove("hidden");
      }
      return;
    }
    if (presentVal > totalVal) {
      if (errEl) {
        errEl.textContent = "Present classes cannot be greater than Total classes.";
        errEl.classList.remove("hidden");
      }
      return;
    }

    const list = this.db.data.studentAttendance || [];
    const sub = list.find(s => s.code === code);
    if (sub) {
      sub.attended = presentVal;
      sub.total = totalVal;
      sub.lastAction = null;
      if (this.db.saveUserState) {
        this.db.saveUserState({ studentAttendance: this.db.data.studentAttendance });
      } else {
        this.db.persist();
      }
    }

    window.marketplaceApp.closeModal();
    this.renderAttendanceTracker("main-content-area");
  }

  // ==========================================
  // 4. CGPA / SGPA CALCULATOR (NIT KKR ORDINANCE)
  // ==========================================
  renderCGPACalculator(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const totalCredits = this.sgpaRows.reduce((a, r) => a + (Number(r.credits) || 0), 0);
    const totalPoints = this.sgpaRows.reduce((a, r) => a + (Number(r.credits) || 0) * (Number(r.grade) || 0), 0);
    const sgpa = totalCredits ? (totalPoints / totalCredits).toFixed(2) : "0.00";
    const pct = (parseFloat(sgpa) * 9.0).toFixed(2);

    const activeSems = this.cumSemesters.filter(s => s.active && s.sgpa !== "");
    const cumCredits = activeSems.reduce((a, s) => a + Number(s.credits), 0);
    const cumPoints = activeSems.reduce((a, s) => a + Number(s.credits) * Number(s.sgpa), 0);
    const currentCGPA = cumCredits ? (cumPoints / cumCredits).toFixed(2) : "0.00";
    const remainingSems = this.cumSemesters.filter(s => !s.active || s.sgpa === "");
    const reqCredits = remainingSems.reduce((a, s) => a + Number(s.credits), 0);
    const reqAvgSGPA = reqCredits ? (((this.targetCGPA * (cumCredits + reqCredits)) - cumPoints) / reqCredits).toFixed(2) : "—";

    container.innerHTML = `
      <div class="space-y-6">
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">SGPA &amp; CGPA Calculator</h2>
            <p class="text-xs text-slate-500 mt-0.5">% = CGPA × 9.00</p>
          </div>
          <div class="flex gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
            ${[
              { id: "sgpa", label: "SGPA" },
              { id: "cumulative", label: "Cumulative" }
            ].map(t => `
              <button onclick="window.deskTools.setCGPATab('${t.id}')" class="px-3 py-1.5 rounded-lg text-xs font-bold ${this.cgpaTab === t.id ? 'bg-[#c21717] text-white' : 'text-slate-600 dark:text-slate-300'}">${t.label}</button>
            `).join('')}
          </div>
        </div>

        ${this.cgpaTab === "sgpa" ? `
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div class="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700"><span class="text-xs text-slate-400">Calculated SGPA</span><h3 class="text-3xl font-black text-[#c21717] mt-1">${sgpa}</h3></div>
            <div class="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700"><span class="text-xs text-slate-400">Equivalent % (× 9.00)</span><h3 class="text-3xl font-black text-emerald-600 mt-1">${pct}%</h3></div>
            <div class="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700"><span class="text-xs text-slate-400">Total Credits</span><h3 class="text-3xl font-black text-slate-900 dark:text-white mt-1">${totalCredits}</h3></div>
          </div>

          <div class="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div class="flex items-center justify-between">
              <h4 class="text-sm font-bold text-slate-900 dark:text-white">Subject Credits & Expected Grades</h4>
              <button onclick="window.deskTools.addSGPARow()" class="px-3 py-1.5 bg-[#c21717] text-white rounded-xl text-xs font-bold">+ Add Subject</button>
            </div>
            ${this.sgpaRows.map((r, i) => `
              <div class="grid grid-cols-12 gap-2 items-center">
                <input type="text" value="${r.name}" onchange="window.deskTools.updateSGPARow(${i}, 'name', this.value)" class="col-span-6 px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
                <input type="number" min="1" max="6" value="${r.credits}" onchange="window.deskTools.updateSGPARow(${i}, 'credits', this.value)" class="col-span-2 px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
                <select onchange="window.deskTools.updateSGPARow(${i}, 'grade', this.value)" class="col-span-3 px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white">
                  ${[[10,"A+ (10)"],[9,"A (9)"],[8,"B (8)"],[6,"C (6)"],[4,"D (4)"],[2,"E (2)"],[0,"F (0)"]].map(([v,l]) => `<option value="${v}" ${Number(r.grade)===v?'selected':''}>${l}</option>`).join('')}
                </select>
                <button onclick="window.deskTools.removeSGPARow(${i})" class="col-span-1 text-rose-500 font-bold text-sm">&times;</button>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p class="text-xs text-slate-500">Current Cumulative CGPA: <strong class="text-lg text-[#c21717]">${currentCGPA}</strong></p>
                <p class="text-xs text-slate-500">Required avg SGPA in remaining semesters for <strong>${this.targetCGPA}</strong> CGPA: <strong class="text-lg text-emerald-600">${reqAvgSGPA}</strong></p>
              </div>
              <div class="flex items-center gap-1.5">
                ${[7.5, 8.0, 8.5, 9.0].map(t => `<button onclick="window.deskTools.setTargetCGPA(${t})" class="px-3 py-1.5 rounded-xl text-xs font-bold ${this.targetCGPA === t ? 'bg-[#c21717] text-white' : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300'}">${t.toFixed(1)}</button>`).join('')}
              </div>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-semibold text-slate-500">Edit each semester's credits and SGPA (not all semesters are 22 credits).</span>
              ${this.cumSemesters.length < 8 ? `
                <button onclick="window.deskTools.addCumSem()" class="px-3 py-1.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold">+ Add Semester</button>
              ` : ''}
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${this.cumSemesters.map((s, idx) => `
                <div class="p-3.5 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                  <label class="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <input type="checkbox" ${s.active ? 'checked' : ''} onchange="window.deskTools.updateCumSem(${idx}, 'active', this.checked)">
                    ${s.sem}
                  </label>
                  <div class="flex items-center gap-2">
                    <div class="flex items-center gap-1">
                      <span class="text-[10px] font-bold text-slate-400 uppercase">Cr</span>
                      <input type="number" step="1" min="1" max="40" value="${s.credits}" title="Credits in ${s.sem}" onchange="window.deskTools.updateCumSem(${idx}, 'credits', this.value)"
                        class="w-16 px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white">
                    </div>
                    <div class="flex items-center gap-1">
                      <span class="text-[10px] font-bold text-slate-400 uppercase">SGPA</span>
                      <input type="number" step="0.01" min="0" max="10" placeholder="SGPA" value="${s.sgpa}" onchange="window.deskTools.updateCumSem(${idx}, 'sgpa', this.value)"
                        class="w-20 px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white">
                    </div>
                    ${idx >= 4 ? `
                      <button onclick="window.deskTools.removeCumSem(${idx})" title="Remove ${s.sem}" class="text-rose-500 hover:text-rose-600 font-bold text-sm px-1">&times;</button>
                    ` : ''}
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        `}
      </div>
    `;
  }

  setCGPATab(t) { this.cgpaTab = t === "cumulative" ? "cumulative" : "sgpa"; this.renderCGPACalculator("main-content-area"); }
  addSGPARow() { this.sgpaRows.push({ code: `SUB-${this.sgpaRows.length + 1}`, name: `Subject ${this.sgpaRows.length + 1}`, credits: 3, grade: 9 }); this.renderCGPACalculator("main-content-area"); }
  updateSGPARow(i, field, val) { this.sgpaRows[i][field] = field === "name" ? val : Number(val); this.renderCGPACalculator("main-content-area"); }
  removeSGPARow(i) { this.sgpaRows.splice(i, 1); this.renderCGPACalculator("main-content-area"); }
  setTargetCGPA(t) { this.targetCGPA = t; this.renderCGPACalculator("main-content-area"); }
  updateCumSem(i, field, val) {
    if (field === "active") {
      this.cumSemesters[i].active = val;
    } else if (field === "credits") {
      const n = Number(val);
      this.cumSemesters[i].credits = Number.isFinite(n) && n > 0 ? n : 1;
    } else {
      this.cumSemesters[i][field] = val === "" ? "" : Number(val);
    }
    this.renderCGPACalculator("main-content-area");
  }
  addCumSem() {
    if (this.cumSemesters.length >= 8) return;
    this.cumSemesters.push({ sem: `Sem ${this.cumSemesters.length + 1}`, credits: 22, sgpa: "", active: false });
    this.renderCGPACalculator("main-content-area");
  }
  removeCumSem(i) {
    if (i >= 4) {
      this.cumSemesters.splice(i, 1);
      this.renderCGPACalculator("main-content-area");
    }
  }

  // ==========================================
  // 5. CAMPUS & KURUKSHETRA MAP
  // ==========================================
  renderCampusMap(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const allPlaces = this.db.data.campusPlaces || [];
    const q = (this.mapSearch || "").toLowerCase();
    const places = allPlaces.filter(p => p.tab === this.mapTab && (!q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q)));

    container.innerHTML = `
      <div class="space-y-6">
        <div class="bg-white dark:bg-[#1a1c21] rounded-xl p-6 border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span class="px-2.5 py-0.5 rounded bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-xs font-bold uppercase">Est. 1963 • 300 Acres</span>
            <h2 class="text-2xl font-black mt-2 text-[#212121] dark:text-[#f1f3f5]">Campus & Kurukshetra Map Directory</h2>
            <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-1">Emergency: <strong>112</strong> • Official Portal: <a href="https://nitkkr.ac.in/" target="_blank" class="underline text-[#c21717] dark:text-red-400 font-semibold">nitkkr.ac.in</a></p>
          </div>
          <div class="flex gap-2">
            <button onclick="window.deskTools.setMapTab('CAMPUS')" class="px-4 py-2 rounded-lg text-xs font-bold ${this.mapTab === 'CAMPUS' ? 'bg-[#c21717] text-white' : 'bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038]'}">CAMPUS</button>
            <button onclick="window.deskTools.setMapTab('KURUKSHETRA')" class="px-4 py-2 rounded-lg text-xs font-bold ${this.mapTab === 'KURUKSHETRA' ? 'bg-[#c21717] text-white' : 'bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038]'}">KURUKSHETRA</button>
          </div>
        </div>

        <input type="text" placeholder="Search LHC, hostels, library, railway station..." value="${this.mapSearch}"
          oninput="window.deskTools.setMapSearch(this.value)"
          class="w-full px-4 py-2.5 bg-white dark:bg-[#1a1c21] border border-[#e6e6e6] dark:border-[#2c3038] rounded-lg text-xs text-[#212121] dark:text-[#f1f3f5] focus:outline-none focus:ring-2 focus:ring-[#c21717]">

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${places.map(p => `
            <div class="bg-white dark:bg-[#1a1c21] rounded-xl p-5 border border-[#e6e6e6] dark:border-[#2c3038] flex flex-col justify-between space-y-3">
              <div>
                <span class="px-2.5 py-0.5 rounded text-[10px] font-bold bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300">${p.category}</span>
                <h4 class="text-sm font-bold text-[#212121] dark:text-[#f1f3f5] mt-2">${p.name}</h4>
                <p class="text-xs text-slate-500 mt-1">${p.desc}</p>
              </div>
              <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.query)}" target="_blank" rel="noopener"
                class="w-full py-2 bg-slate-100 dark:bg-slate-900 hover:bg-[#a41515] hover:text-white text-[#c21717] dark:text-red-300 rounded-xl text-xs font-bold text-center transition-colors">
                <i class="fas fa-map-marker-alt mr-1"></i> Open in Google Maps
              </a>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  setMapTab(t) { this.mapTab = t; this.renderCampusMap("main-content-area"); }
  setMapSearch(q) { this.mapSearch = q; this.renderCampusMap("main-content-area"); }
}

window.deskTools = new CampusDeskTools(window.campusDB);
