/**
 * Academic Schedules & Timetables Module
 * Functional CS Department Branches: CS (Sec A & B), IT (Sec A), AIML (Sec A), AIDS (Sec A)
 * Uses exact Course-wise timetable for ODD SEM 2026-27 (Sem III)
 */

class CampusAcademic {
  constructor(db) {
    this.db = db;
    const active = db.getActiveUser();
    const validBranches = ["CS", "IT", "AIML", "AIDS"];
    this.activeBranch = (active && validBranches.includes(active.branch)) ? active.branch : "CS";
    this.activeSection = (active && active.section) || "Section-A";
    this.activeDay = "Monday";
    this.activeTab = "timetable"; // timetable, datesheet, calendar
    this.viewMode = "day"; // day, week, swipe
    this.shortlistMine = true;
    this.swipeIndex = 0;
    this.lastAttendanceFeedback = "";

    this.db.subscribe("auth_changed", (u) => {
      this.shortlistMine = true;
      this.swipeIndex = 0;
      this.lastAttendanceFeedback = "";
      if (u && validBranches.includes(u.branch)) {
        this.activeBranch = u.branch;
        this.activeSection = u.section || "Section-A";
      }
    });
  }

  render(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const user = this.db.getActiveUser();
    const isFaculty = user.role === "faculty";

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Academic Header & Nav Tabs -->
        <div class="bg-white dark:bg-[#1a1c21] p-5 rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <span class="w-10 h-10 rounded-lg bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 flex items-center justify-center font-bold text-lg">
              <i class="fas fa-calendar-alt"></i>
            </span>
            <div>
              <h2 class="text-lg font-bold text-[#212121] dark:text-[#f1f3f5]">
                ${isFaculty ? "Faculty Teaching Schedule" : "Computer Engineering Dept Timetable"}
              </h2>
              <p class="text-xs text-[#555555] dark:text-[#9ca3af]">
                ${isFaculty ? `Teaching periods & lab sessions for ${user.name}` : "Odd Semester 2026-27 • Semester III (CS, IT, AIML, AIDS)"}
              </p>
            </div>
          </div>

          <!-- Section Switcher -->
          ${!isFaculty ? `
            <div class="flex items-center gap-1.5 bg-[#f4f4f4] dark:bg-[#22252b] p-1 rounded-lg border border-[#e6e6e6] dark:border-[#2c3038]">
              ${[
                { id: "timetable", label: "Department Timetable", icon: "fa-clock" },
                { id: "datesheet", label: "Exam Datesheet", icon: "fa-file-signature" },
                { id: "calendar", label: "Institute Calendar", icon: "fa-calendar-day" }
              ].map(tab => `
                <button 
                  onclick="window.academicApp.setTab('${tab.id}')"
                  class="px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors flex items-center gap-2 ${
                    this.activeTab === tab.id 
                      ? 'bg-[#c21717] text-white' 
                      : 'text-[#555555] dark:text-[#9ca3af] hover:text-[#c21717]'
                  }">
                  <i class="fas ${tab.icon}"></i>
                  ${tab.label}
                </button>
              `).join('')}
            </div>
          ` : `
            <span class="px-3 py-1.5 rounded-xl bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-xs font-bold">
              <i class="fas fa-chalkboard-teacher mr-1"></i> Faculty Teaching Roster
            </span>
          `}
        </div>

        <!-- Dynamic Body Area -->
        <div>
          ${isFaculty ? this.renderFacultyTimetable(user) : this.renderActiveSection()}
        </div>
      </div>
    `;
  }

  // 1. TEACHER'S TIMETABLE FOR FACULTY
  renderFacultyTimetable(user) {
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
    const timetables = this.db.data.facultyTimetables || {};
    const facultyData = timetables[user.name] || timetables["Dr. Rajesh Kumar"] || {
      designation: user.designation,
      cabin: user.cabin || "CE Block",
      totalTeachingHours: "16 Hours / Week",
      weeklySchedule: []
    };

    const scheduleForDay = (facultyData.weeklySchedule && facultyData.weeklySchedule.find(s => s.day === this.activeDay)) || { slots: [] };

    return `
      <div class="space-y-4">
        <!-- Faculty Meta Info Card -->
        <div class="bg-white dark:bg-[#1a1c21] p-6 rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] border-l-4 border-l-[#c21717] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div class="flex items-center gap-2 text-xs text-[#c21717] dark:text-red-400 font-bold uppercase tracking-wider mb-1">
              <i class="fas fa-chalkboard-teacher"></i> Faculty Teaching Roster
            </div>
            <h3 class="text-xl font-extrabold text-[#212121] dark:text-[#f1f3f5]">${user.name}</h3>
            <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-0.5">${user.designation} • Cabin: ${user.cabin || 'CE-204'}</p>
          </div>
          <div class="p-3 bg-[#f4f4f4] dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] rounded-lg text-center">
            <span class="text-[10px] uppercase font-bold text-[#555555] dark:text-[#9ca3af] block">Weekly Teaching Load</span>
            <strong class="text-base font-black text-[#c21717] dark:text-red-400">${facultyData.totalTeachingHours}</strong>
          </div>
        </div>

        <!-- Day Tabs -->
        <div class="bg-white dark:bg-slate-800 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
          <span class="text-xs font-bold text-slate-500">Day:</span>
          <div class="flex items-center gap-1.5">
            ${days.map(d => `
              <button 
                onclick="window.academicApp.setDay('${d}')"
                class="px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  this.activeDay === d 
                    ? 'bg-[#c21717] text-white shadow-md shadow-blue-500/20' 
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }">
                ${d}
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Slots -->
        <div class="space-y-3">
          ${scheduleForDay.slots.length === 0 ? `
            <div class="py-12 text-center bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-6">
              <p class="text-xs font-bold text-slate-500">No teaching lectures scheduled for ${this.activeDay}. Available for Research & Office Consultation.</p>
            </div>
          ` : scheduleForDay.slots.map(slot => `
            <div class="bg-white dark:bg-slate-800 rounded-2xl p-5 border ${
              slot.isOfficeHours ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/30' : 'border-slate-200 dark:border-slate-700'
            } shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex items-center gap-4">
                <div class="w-28 text-xs font-mono font-bold ${slot.isOfficeHours ? 'text-emerald-600' : 'text-[#c21717]'}">
                  ${slot.time}
                </div>
                <div>
                  <h4 class="text-sm font-bold text-slate-900 dark:text-white">${slot.course}</h4>
                  ${slot.batch ? `<p class="text-xs text-slate-500 mt-0.5">Target: <strong>${slot.batch}</strong></p>` : ''}
                </div>
              </div>
              <span class="px-3 py-1 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                <i class="fas fa-map-marker-alt mr-1 text-slate-400"></i> ${slot.venue}
              </span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // 2. STUDENT / DEPARTMENT TIMETABLE (CS, IT, AIML, AIDS)
  renderActiveSection() {
    switch (this.activeTab) {
      case "timetable":
        return this.renderDepartmentTimetable();
      case "datesheet":
        return this.renderDatesheet();
      case "calendar":
        return this.renderCalendar();
      default:
        return this.renderDepartmentTimetable();
    }
  }

  renderDepartmentTimetable() {
    const branches = ["CS", "IT", "AIML", "AIDS"];
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
    const user = this.db.getActiveUser();
    const profile = window.deskTools
      ? window.deskTools.resolveStudentAcademicProfile(user)
      : { branch: (user && user.branch) || "CS", year: "2", section: (user && user.section) || "Section-A", rollNo: (user && user.rollNo) || "N/A" };

    if (this.shortlistMine) {
      this.activeBranch = profile.branch;
      this.activeSection = profile.section;
    }

    const allTimetables = this.db.data.departmentTimetables || {};
    const deptData = allTimetables[this.activeBranch] || allTimetables["CS"];
    if (!deptData || !deptData.sections) {
      return `<div class="p-8 bg-white dark:bg-slate-800 rounded-3xl text-center text-xs text-slate-500">Timetable data unavailable.</div>`;
    }

    // Sections for this branch
    const availableSections = Object.keys(deptData.sections);
    if (!availableSections.includes(this.activeSection)) {
      this.activeSection = availableSections[0];
    }

    const sectionSchedule = deptData.sections[this.activeSection] || {};
    const slots = sectionSchedule[this.activeDay] || [];

    return `
      <div class="space-y-4">
        <!-- Student ID Shortlist Banner -->
        <div class="bg-white dark:bg-[#1a1c21] p-4 sm:p-5 rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] border-l-4 border-l-[#c21717] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <span class="w-9 h-9 rounded-lg bg-[#fdf2f2] dark:bg-red-950/40 flex items-center justify-center text-[#c21717] dark:text-red-300">
              <i class="fas fa-id-card"></i>
            </span>
            <div>
              <div class="text-[10px] font-bold uppercase tracking-wider text-[#c21717] dark:text-red-400">Student ID Timetable Shortlisting</div>
              <p class="text-xs sm:text-sm font-bold text-[#212121] dark:text-[#f1f3f5]">
                Shortlisted for Student ID: <span class="text-[#c21717] dark:text-red-400 font-mono">${profile.rollNo}</span> (${profile.branch} • Year ${profile.year} • ${profile.section})
              </p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button
              onclick="window.academicApp.setShortlistMine(true)"
              class="px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${this.shortlistMine ? 'bg-[#c21717] text-white' : 'bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717]'}">
              My ID Schedule
            </button>
            <button
              onclick="window.academicApp.setShortlistMine(false)"
              class="px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${!this.shortlistMine ? 'bg-[#c21717] text-white' : 'bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717]'}">
              Browse All
            </button>
          </div>
        </div>

        <!-- Controls Bar: CS Branches + Sections + View Mode + Days -->
        <div class="bg-white dark:bg-slate-800 p-4 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <!-- 4 CS Department Branches -->
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold text-slate-500">Branch:</span>
            <div class="flex items-center gap-1">
              ${branches.map(b => `
                <button 
                  onclick="window.academicApp.setBranch('${b}')"
                  class="px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    this.activeBranch === b 
                      ? 'bg-[#c21717] text-white shadow-md shadow-blue-500/20' 
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }">
                  ${b}
                </button>
              `).join('')}
            </div>
          </div>

          <!-- Section Selector -->
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold text-slate-500">Section:</span>
            <div class="flex items-center gap-1">
              ${availableSections.map(sec => `
                <button 
                  onclick="window.academicApp.setSection('${sec}')"
                  class="px-3 py-1 rounded-xl text-xs font-bold ${
                    this.activeSection === sec 
                      ? 'bg-[#c21717] text-white shadow-sm' 
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }">
                  ${sec}
                </button>
              `).join('')}
            </div>
          </div>

          <!-- View Mode Switcher (Day / Week Grid / Swipe Rollcall) -->
          <div class="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
            ${[
              { id: "day", label: "Day", icon: "fa-list" },
              { id: "week", label: "Week Grid", icon: "fa-table" },
              { id: "swipe", label: "Swipe Rollcall", icon: "fa-hand-pointer" }
            ].map(m => `
              <button
                onclick="window.academicApp.setViewMode('${m.id}')"
                class="px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 ${
                  this.viewMode === m.id
                    ? 'bg-[#c21717] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }">
                <i class="fas ${m.icon}"></i> ${m.label}
              </button>
            `).join('')}
          </div>

          ${this.viewMode !== "week" ? `
            <!-- Day Tabs -->
            <div class="flex items-center gap-1">
              ${days.map(d => `
                <button 
                  onclick="window.academicApp.setDay('${d}')"
                  class="px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    this.activeDay === d 
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm' 
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }">
                  ${d.slice(0, 3)}
                </button>
              `).join('')}
            </div>
          ` : ''}
        </div>

        ${this.lastAttendanceFeedback ? `
          <div class="px-4 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex flex-wrap items-center justify-between gap-2">
            <span><i class="fas fa-check-circle mr-1.5"></i> ${this.lastAttendanceFeedback}</span>
            <div class="flex items-center gap-3">
              ${this.lastAttendanceCode ? `
                <button onclick="window.academicApp.undoLastSlotAttendance()" class="px-2.5 py-1 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg text-[11px] font-bold hover:bg-slate-300">
                  <i class="fas fa-undo mr-1"></i> Undo
                </button>
              ` : ''}
              <button onclick="window.campusApp.navigate('attendance')" class="underline text-emerald-800 dark:text-emerald-200">Open Attendance Tracker →</button>
            </div>
          </div>
        ` : ''}

        <!-- Schedule Title Banner -->
        <div class="px-2 flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-500 gap-1">
          <span class="font-bold uppercase tracking-wider text-[#c21717] dark:text-red-300">
            ${deptData.courseName} • ${deptData.semester} • ${this.activeSection} ${this.viewMode === 'week' ? '(Mon – Fri Grid)' : `(${this.activeDay})`}
          </span>
          <span><i class="fas fa-university mr-1"></i> Department of Computer Engineering</span>
        </div>

        ${this.viewMode === "week"
          ? this.renderWeekGrid(days, sectionSchedule)
          : this.viewMode === "swipe"
            ? this.renderSwipeRollcall(slots)
            : this.renderDaySlots(slots)}
      </div>
    `;
  }

  renderDaySlots(slots) {
    if (slots.length === 0) {
      return `
        <div class="py-12 text-center bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-6">
          <p class="text-xs font-bold text-slate-500">No scheduled periods for ${this.activeDay}.</p>
        </div>
      `;
    }

    return `
      <div class="space-y-3">
        ${slots.map(slot => {
          const safeSubject = String(slot.subject || "").replace(/'/g, "\\'");
          return `
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border ${
              slot.isLab 
                ? 'border-[#c21717]/30 dark:border-red-900/50 bg-[#fdf2f2] dark:bg-red-950/40' 
                : 'border-slate-200 dark:border-slate-700'
            } shadow-sm hover:shadow-md transition-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex items-center gap-4">
                <div class="w-24 text-xs font-mono font-bold text-[#c21717] dark:text-red-300">
                  ${slot.time}
                  <span class="block text-[10px] text-slate-400">Period ${slot.period}</span>
                </div>
                <div>
                  <h4 class="text-sm font-bold text-slate-900 dark:text-white">${slot.subject}</h4>
                  <p class="text-xs text-slate-500 mt-0.5">Faculty: <strong>${slot.faculty}</strong></p>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <span class="px-3 py-1 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                  <i class="fas fa-door-open mr-1 text-slate-400"></i> ${slot.venue}
                </span>
                ${slot.isLab ? `
                  <span class="px-2.5 py-1 rounded-xl text-[10px] font-black uppercase bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300">
                    Practical Lab
                  </span>
                ` : ''}
                <button onclick="window.academicApp.logSlotAttendance('${safeSubject}', true)" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold">
                  + Present
                </button>
                <button onclick="window.academicApp.logSlotAttendance('${safeSubject}', false)" class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold">
                  + Absent
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  renderWeekGrid(days, sectionSchedule) {
    return `
      <div class="grid grid-cols-1 md:grid-cols-5 gap-3">
        ${days.map(day => {
          const daySlots = sectionSchedule[day] || [];
          return `
            <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5 shadow-sm">
              <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-2">
                <span class="text-xs font-black uppercase text-[#c21717] dark:text-red-300">${day}</span>
                <span class="text-[10px] font-bold text-slate-400">${daySlots.length} classes</span>
              </div>
              ${daySlots.length === 0 ? `
                <p class="text-[11px] text-slate-400 py-4 text-center">No classes</p>
              ` : daySlots.map(s => `
                <div class="p-2.5 rounded-xl ${s.isLab ? 'bg-[#fdf2f2] dark:bg-red-950/40 border border-[#c21717]/30 dark:border-red-900/50' : 'bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700/70'} space-y-1">
                  <div class="text-[10px] font-mono font-bold text-[#c21717] dark:text-red-300">${s.time}</div>
                  <div class="text-xs font-bold text-slate-900 dark:text-white leading-snug">${s.subject}</div>
                  <div class="text-[10px] text-slate-500">${s.venue} • ${s.faculty}</div>
                </div>
              `).join('')}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  renderSwipeRollcall(slots) {
    if (slots.length === 0) {
      return `
        <div class="py-12 text-center bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-6">
          <p class="text-xs font-bold text-slate-500">No classes to swipe on ${this.activeDay}.</p>
        </div>
      `;
    }

    const idx = Math.max(0, Math.min(this.swipeIndex, slots.length - 1));
    const slot = slots[idx];
    const safeSubject = String(slot.subject || "").replace(/'/g, "\\'");

    return `
      <div class="max-w-xl mx-auto bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-700 shadow-lg space-y-5 text-center">
        <div class="flex items-center justify-between text-xs font-bold text-slate-400">
          <span>${this.activeDay} • Period ${slot.period}</span>
          <span>Card ${idx + 1} of ${slots.length}</span>
        </div>
        <div class="space-y-2">
          <span class="px-3 py-1 rounded-full bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300 text-xs font-mono font-bold">${slot.time}</span>
          <h3 class="text-xl font-black text-slate-900 dark:text-white pt-2">${slot.subject}</h3>
          <p class="text-xs text-slate-500">Faculty: <strong>${slot.faculty}</strong> • Venue: <strong>${slot.venue}</strong></p>
        </div>
        <div class="grid grid-cols-2 gap-3 pt-2">
          <button onclick="window.academicApp.swipeMark('${safeSubject}', false, ${slots.length})"
            class="py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-md">
            <i class="fas fa-times mr-1.5"></i> Swipe Absent
          </button>
          <button onclick="window.academicApp.swipeMark('${safeSubject}', true, ${slots.length})"
            class="py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md">
            <i class="fas fa-check mr-1.5"></i> Swipe Present
          </button>
        </div>
        <div class="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700">
          <button onclick="window.academicApp.moveSwipe(-1, ${slots.length})" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-xs font-bold text-slate-600 dark:text-slate-300">
            ← Previous
          </button>
          <button onclick="window.academicApp.moveSwipe(1, ${slots.length})" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-xs font-bold text-slate-600 dark:text-slate-300">
            Next →
          </button>
        </div>
      </div>
    `;
  }

  renderDatesheet() {
    const datesheet = this.db.data.datesheet || [];

    return `
      <div class="space-y-4">
        <div class="bg-white dark:bg-[#1a1c21] p-6 rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span class="px-2.5 py-0.5 rounded bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-xs font-bold uppercase tracking-wider">
              <i class="fas fa-exclamation-triangle"></i> End-Semester Autumn 2026
            </span>
            <h3 class="text-xl font-extrabold mt-1.5 text-[#212121] dark:text-[#f1f3f5]">Official Theory Exam Datesheet (CS Dept)</h3>
            <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-0.5">Reporting time: 20 minutes prior to exam start. Institute ID card required.</p>
          </div>
        </div>

        <div class="space-y-3">
          ${datesheet.map(exam => `
            <div class="bg-white dark:bg-[#1a1c21] rounded-xl p-5 border ${
              exam.isTomorrow ? 'border-[#c21717] bg-[#fdf2f2]/40 dark:bg-red-950/20' : 'border-[#e6e6e6] dark:border-[#2c3038]'
            } flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div class="space-y-1">
                <div class="flex items-center gap-2">
                  <span class="px-2.5 py-0.5 rounded text-xs font-extrabold uppercase ${exam.isTomorrow ? 'bg-[#c21717] text-white' : 'bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300'}">${exam.code}</span>
                  <span class="text-xs font-bold text-[#555555] dark:text-[#9ca3af]">${exam.examType}</span>
                </div>
                <h4 class="text-base font-bold text-[#212121] dark:text-[#f1f3f5]">${exam.subject}</h4>
                <div class="flex flex-wrap items-center gap-4 text-xs text-[#555555] dark:text-[#9ca3af] pt-1">
                  <span><i class="fas fa-calendar-day mr-1 text-[#c21717]"></i> <strong>${exam.date}</strong></span>
                  <span><i class="fas fa-clock mr-1 text-[#c21717]"></i> ${exam.time}</span>
                  <span><i class="fas fa-map-marker-alt mr-1 text-[#c21717]"></i> Venue: <strong>${exam.room}</strong></span>
                </div>
              </div>

              <div class="flex items-center gap-3">
                <span class="px-3 py-1.5 rounded-xl text-xs font-extrabold ${exam.isTomorrow ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-700'}">${exam.status}</span>
                <button onclick="window.campusApp.openKuruBotForSubject('${String(exam.code || '').replace(/'/g, '')}', '${String(exam.subject || '').replace(/'/g, '')}')" class="px-3.5 py-1.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold flex items-center gap-1.5">
                  <i class="fas fa-robot"></i> Ask KuruBot
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  renderCalendar() {
    const events = this.db.data.calendarEvents || [];

    return `
      <div class="space-y-4">
        <div class="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">Institute Academic Calendar (2026-2027)</h3>
            <p class="text-xs text-slate-500">Approved by Senate & Academic Council, NIT Kurukshetra</p>
          </div>
          <span class="text-xs font-bold px-3 py-1 bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300 rounded-xl">Session: Autumn & Spring 2026-27</span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${events.map(ev => `
            <div class="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between">
              <div>
                <span class="text-xs font-bold text-[#c21717] dark:text-red-300 font-mono">${ev.date}</span>
                <h4 class="text-sm font-bold text-slate-900 dark:text-white mt-1">${ev.title}</h4>
              </div>
              <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60 text-xs text-slate-400">
                Category: <strong>${ev.type}</strong>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  setBranch(b) {
    this.shortlistMine = false;
    this.activeBranch = b;
    this.swipeIndex = 0;
    this.render("main-content-area");
  }

  setSection(sec) {
    this.shortlistMine = false;
    this.activeSection = sec;
    this.swipeIndex = 0;
    this.render("main-content-area");
  }

  setShortlistMine(flag) {
    this.shortlistMine = !!flag;
    this.swipeIndex = 0;
    this.render("main-content-area");
  }

  setViewMode(mode) {
    this.viewMode = mode;
    this.swipeIndex = 0;
    this.render("main-content-area");
  }

  setDay(d) {
    this.activeDay = d;
    this.swipeIndex = 0;
    this.render("main-content-area");
  }

  setTab(tab) {
    this.activeTab = tab;
    this.render("main-content-area");
  }

  logSlotAttendance(subjectText, present) {
    if (!window.deskTools) return;
    const sub = window.deskTools.markAttendance(subjectText, present, true);
    if (sub) {
      const pct = sub.total ? ((sub.attended / sub.total) * 100).toFixed(1) : "0.0";
      this.lastAttendanceCode = sub.code;
      this.lastAttendanceFeedback = `Logged ${present ? "Present" : "Absent"} for ${sub.code} (${sub.subject}): now ${sub.attended}/${sub.total} (${pct}%).`;
    } else {
      this.lastAttendanceCode = null;
      this.lastAttendanceFeedback = `Marked ${present ? "Present" : "Absent"} for ${subjectText}.`;
    }
    this.render("main-content-area");
  }

  undoLastSlotAttendance() {
    if (!window.deskTools || !this.lastAttendanceCode) return;
    const sub = window.deskTools.undoAttendance(this.lastAttendanceCode, true);
    if (sub) {
      const pct = sub.total ? ((sub.attended / sub.total) * 100).toFixed(1) : "0.0";
      this.lastAttendanceFeedback = `Reverted last attendance entry for ${sub.code}: now ${sub.attended}/${sub.total} (${pct}%).`;
    }
    this.lastAttendanceCode = null;
    this.render("main-content-area");
  }

  swipeMark(subjectText, present, totalSlots) {
    this.logSlotAttendance(subjectText, present);
    if (totalSlots > 0) {
      this.swipeIndex = (this.swipeIndex + 1) % totalSlots;
      this.render("main-content-area");
    }
  }

  moveSwipe(delta, totalSlots) {
    if (!totalSlots) return;
    this.swipeIndex = (this.swipeIndex + delta + totalSlots) % totalSlots;
    this.render("main-content-area");
  }
}

// Global instance
window.academicApp = new CampusAcademic(window.campusDB);
