/**
 * Replicated Google Classroom Module
 * Features:
 * - Proper differentiation of classes across CS, IT, AIML, AIDS with Section badges
 * - Working "Post Material" modal for Faculty (Announcements, Assignments, Notes)
 * - Stream, Tasks with submission, Notes download & 5-Unit Syllabus breakdowns
 */

class CampusClassroom {
  constructor(db) {
    this.db = db;
    this.activeCourseId = "CSPC-205"; // Default: CS Java & OOP
    this.activeBranchFilter = "all"; // all, CS, IT, AIML, AIDS
    this.activeTab = "stream"; // stream, tasks, notes, syllabus
  }

  getVisibleCourses(user) {
    const rawCourses = this.db.getCourses() || [];
    if (user && user.role === "faculty") {
      return rawCourses.filter(c =>
        (c.createdBy && c.createdBy === user.id) ||
        (c.createdByEmail && user.email && c.createdByEmail.toLowerCase() === user.email.toLowerCase()) ||
        (!c.createdBy && c.instructor && user.name && c.instructor.toLowerCase() === user.name.toLowerCase())
      );
    }
    return rawCourses;
  }

  render(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const user = this.db.getActiveUser();
    const isFaculty = user && user.role === "faculty";
    const allCourses = this.getVisibleCourses(user);
    const filteredCourses = this.activeBranchFilter === "all" 
      ? allCourses 
      : allCourses.filter(c => c.branch === this.activeBranchFilter);

    const activeCourse = filteredCourses.find(c => c.id === this.activeCourseId) || filteredCourses[0] || allCourses[0] || null;
    if (activeCourse) this.activeCourseId = activeCourse.id;
    const pendingInvites = (this.db.getNotificationsForUser ? this.db.getNotificationsForUser(user) : [])
      .filter(n => n.type === "classroom_invite" && n.inviteStatus === "pending");

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Classroom Header & Branch / Class Differentiation Bar -->
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <div class="flex items-center gap-3">
            <span class="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold text-lg shadow-md">
              <i class="fas fa-graduation-cap"></i>
            </span>
            <div>
              <h2 class="text-lg font-bold text-slate-900 dark:text-white">NIT Kurukshetra Classroom</h2>
              <p class="text-xs text-slate-500">Computer Engineering Dept Classes: CS, IT, AIML, AIDS (Sem III)</p>
            </div>
          </div>

          <!-- Controls: Branch Filter & Course Switcher -->
          <div class="flex flex-wrap items-center gap-2">
            <!-- Branch Filter -->
            <select 
              onchange="window.classroomApp.filterByBranch(this.value)"
              class="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none">
              <option value="all" ${this.activeBranchFilter === 'all' ? 'selected' : ''}>All Branches (CS Dept)</option>
              <option value="CS" ${this.activeBranchFilter === 'CS' ? 'selected' : ''}>CS (CSE)</option>
              <option value="IT" ${this.activeBranchFilter === 'IT' ? 'selected' : ''}>IT (Info Tech)</option>
              <option value="AIML" ${this.activeBranchFilter === 'AIML' ? 'selected' : ''}>AIML</option>
              <option value="AIDS" ${this.activeBranchFilter === 'AIDS' ? 'selected' : ''}>AIDS</option>
            </select>

            <!-- Course Switcher -->
            <select 
              onchange="window.classroomApp.selectCourse(this.value)"
              class="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none max-w-[280px] truncate">
              ${filteredCourses.length ? filteredCourses.map(c => `
                <option value="${c.id}" ${activeCourse && c.id === activeCourse.id ? 'selected' : ''}>
                  [${c.branch}] ${c.code}: ${c.title}
                </option>
              `).join('') : '<option value="">No Classrooms Yet</option>'}
            </select>

            <!-- Working Post Material & Create Classroom Buttons for Faculty -->
            ${isFaculty ? `
              <button onclick="window.campusApp.navigate('create_classroom')" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-emerald-500/20">
                <i class="fas fa-plus-circle"></i> Create Classroom
              </button>
              ${activeCourse ? `
              <button onclick="window.classroomApp.openAddContentModal()" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-blue-500/20">
                <i class="fas fa-plus"></i> Post Material
              </button>
              ` : ''}
            ` : ''}
          </div>
        </div>

        <!-- Pending Classroom Join Requests for Students -->
        ${!isFaculty && pendingInvites.length > 0 ? `
          <div class="bg-gradient-to-r from-indigo-50 to-blue-50 dark:from-indigo-950/50 dark:to-blue-950/50 border border-indigo-200 dark:border-indigo-800 rounded-3xl p-5 space-y-3">
            <div class="flex items-center justify-between">
              <h3 class="text-xs font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-2">
                <i class="fas fa-envelope-open-text"></i> Pending Classroom Join Requests (${pendingInvites.length})
              </h3>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              ${pendingInvites.map(inv => `
                <div class="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-indigo-200 dark:border-indigo-700/60 flex items-center justify-between gap-3 shadow-sm">
                  <div class="min-w-0">
                    <h4 class="text-xs font-bold text-slate-900 dark:text-white truncate">${inv.title.replace('Classroom Join Request: ', '')}</h4>
                    <p class="text-[11px] text-slate-500 mt-0.5 line-clamp-2">${inv.desc}</p>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <button onclick="window.campusApp.respondClassroomInvite('${inv.id}', true)" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold">
                      Accept & Join
                    </button>
                    <button onclick="window.campusApp.respondClassroomInvite('${inv.id}', false)" class="px-2.5 py-1.5 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold">
                      Decline
                    </button>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${!activeCourse ? `
          <div class="bg-white dark:bg-slate-800 rounded-3xl p-10 text-center border border-dashed border-slate-300 dark:border-slate-700 space-y-3">
            <i class="fas fa-chalkboard text-4xl text-slate-300"></i>
            <h3 class="text-base font-bold text-slate-800 dark:text-white">${isFaculty ? 'No Classrooms Created Yet' : 'No Classrooms Joined Yet'}</h3>
            <p class="text-xs text-slate-500 max-w-md mx-auto">
              ${isFaculty
                ? 'You only see classrooms you have created. Click "Create Classroom" above to create your first class.'
                : 'When a faculty member creates a classroom, you will receive a join request in Notifications and above.'}
            </p>
            ${isFaculty ? `
              <button onclick="window.campusApp.navigate('create_classroom')" class="mt-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold">
                <i class="fas fa-plus-circle mr-1.5"></i> Create Your First Classroom
              </button>
            ` : ''}
          </div>
        ` : `
        <!-- Class Differentiation Badge Ribbon -->
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          ${allCourses.map(c => {
            const isSelected = c.id === activeCourse.id;
            return `
              <button 
                onclick="window.classroomApp.selectCourse('${c.id}')"
                class="p-3 rounded-2xl border text-left transition-all ${
                  isSelected 
                    ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 dark:border-blue-700 ring-2 ring-blue-500/30' 
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                }">
                <div class="flex items-center justify-between">
                  <span class="text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                    c.branch === 'CS' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300' :
                    c.branch === 'IT' ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-300' :
                    c.branch === 'AIML' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300' :
                    'bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-300'
                  }">
                    ${c.branch} • ${c.section || 'Sec-A'}
                  </span>
                  <span class="text-[10px] font-bold text-slate-400">${c.semester}</span>
                </div>
                <h4 class="text-xs font-bold text-slate-900 dark:text-white mt-1.5 truncate">${c.code}</h4>
                <p class="text-[10px] text-slate-500 truncate">${c.title}</p>
              </button>
            `;
          }).join('')}
        </div>

        <!-- Course Header Card -->
        <div class="bg-gradient-to-r ${activeCourse.color || 'from-blue-600 to-indigo-700'} rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
          <div class="absolute -right-10 -bottom-10 w-60 h-60 bg-white/10 rounded-full blur-2xl"></div>
          <div class="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-3 py-1 rounded-full bg-white/20 text-white text-xs font-bold tracking-wider uppercase backdrop-blur-sm">
                  ${activeCourse.code} • Branch: ${activeCourse.branch} • ${activeCourse.section || 'Sec-A'}
                </span>
                <span class="px-2.5 py-0.5 rounded-full bg-black/30 text-white text-xs font-semibold">
                  Credits: ${activeCourse.credits} • ${activeCourse.semester}
                </span>
              </div>
              <h1 class="text-2xl sm:text-3xl font-extrabold mt-3 tracking-tight">
                ${activeCourse.title}
              </h1>
              <div class="mt-2 text-xs sm:text-sm text-slate-100 flex flex-wrap items-center gap-4">
                <span><i class="fas fa-chalkboard-teacher mr-1"></i> Instructor: <strong>${activeCourse.instructor}</strong></span>
                <span><i class="fas fa-map-marker-alt mr-1"></i> Class: <strong>${activeCourse.venue || 'LHC'}</strong></span>
              </div>
            </div>

            <!-- AI Study Assistant Action -->
            <button 
              onclick="window.campusApp.openAIAssistant('I have my ${activeCourse.title.split(' ')[0]} exam tomorrow')" 
              class="px-5 py-2.5 bg-white text-blue-900 hover:bg-blue-50 rounded-2xl font-bold text-xs shadow-lg flex items-center gap-2 transition-all">
              <i class="fas fa-robot text-blue-600"></i> AI Exam Prep Roadmap
            </button>
          </div>
        </div>

        <!-- 4 Google Classroom Tabs -->
        <div class="flex items-center gap-2 border-b border-slate-200 dark:border-slate-700 pb-2 overflow-x-auto scrollbar-none">
          ${[
            { id: "stream", label: "Stream & Announcements", icon: "fa-bullhorn", count: (activeCourse.announcements || []).length },
            { id: "tasks", label: "Tasks & Deadlines", icon: "fa-tasks", count: (activeCourse.tasks || []).length },
            { id: "notes", label: "Notes & Material", icon: "fa-book-open", count: (activeCourse.notes || []).length },
            { id: "syllabus", label: "Syllabus Breakdown", icon: "fa-list-ol", count: (activeCourse.syllabus || []).length }
          ].map(tab => {
            const active = this.activeTab === tab.id;
            return `
              <button 
                onclick="window.classroomApp.setTab('${tab.id}')"
                class="px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 ${
                  active 
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20' 
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }">
                <i class="fas ${tab.icon}"></i>
                ${tab.label}
                <span class="px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'} font-semibold">${tab.count}</span>
              </button>
            `;
          }).join('')}
        </div>

        <!-- Tab Content -->
        <div>
          ${this.renderActiveTab(activeCourse, isFaculty)}
        </div>
        `}
      </div>
    `;
  }

  renderActiveTab(course, isFaculty) {
    switch (this.activeTab) {
      case "stream":
        return this.renderStream(course, isFaculty);
      case "tasks":
        return this.renderTasks(course, isFaculty);
      case "notes":
        return this.renderNotes(course, isFaculty);
      case "syllabus":
        return this.renderSyllabus(course);
      default:
        return this.renderStream(course, isFaculty);
    }
  }

  renderStream(course, isFaculty) {
    const announcements = course.announcements || [];

    return `
      <div class="space-y-4">
        <!-- Faculty / Student Quick Post Box -->
        <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm">
          <div class="flex items-start gap-3">
            <div class="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-300 flex items-center justify-center font-bold text-xs shrink-0">
              <i class="fas fa-edit"></i>
            </div>
            <div class="flex-1">
              <textarea 
                id="classroom-announcement-input" 
                rows="2" 
                placeholder="Share with ${course.code} (${course.branch} ${course.section || 'Sec-A'})..." 
                class="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"></textarea>
              <div class="mt-2 flex items-center justify-between">
                <span class="text-[11px] text-slate-400">Post announcements or test reminders</span>
                <button 
                  onclick="window.classroomApp.handlePostAnnouncement('${course.id}')"
                  class="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm">
                  Post to Stream
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Announcements Feed -->
        <div class="space-y-3">
          ${announcements.map(ann => `
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-3">
                  <div class="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-xs">
                    ${ann.author.charAt(0)}
                  </div>
                  <div>
                    <h4 class="font-bold text-xs text-slate-900 dark:text-white">${ann.author}</h4>
                    <p class="text-[11px] text-slate-400">${ann.date}</p>
                  </div>
                </div>
                <span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                  Course Announcement
                </span>
              </div>

              <p class="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                ${ann.content}
              </p>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  renderTasks(course, isFaculty) {
    const tasks = course.tasks || [];

    return `
      <div class="space-y-4">
        ${tasks.map(tsk => `
          <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition-shadow flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div class="space-y-2 flex-1">
              <div class="flex items-center gap-2">
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                  tsk.status === 'submitted' 
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' 
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                }">
                  ${tsk.status === 'submitted' ? 'Turned In' : 'Assigned / Pending'}
                </span>
                <span class="text-xs text-slate-400 font-semibold">• Max Marks: ${tsk.maxMarks}</span>
              </div>
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">${tsk.title}</h3>
              <p class="text-xs text-slate-600 dark:text-slate-300">${tsk.description}</p>
              <div class="text-xs text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1.5">
                <i class="fas fa-hourglass-half"></i> Deadline: <strong>${tsk.deadline}</strong>
              </div>
            </div>

            <div>
              ${tsk.status === 'submitted' ? `
                <button class="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-default">
                  <i class="fas fa-check-circle"></i> Work Submitted
                </button>
              ` : `
                <button 
                  onclick="window.classroomApp.openSubmitModal('${course.id}', '${tsk.id}', '${tsk.title}')"
                  class="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20 flex items-center gap-1.5">
                  <i class="fas fa-upload"></i> Submit Work
                </button>
              `}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  renderNotes(course, isFaculty) {
    const notes = course.notes || [];

    return `
      <div class="space-y-4">
        ${isFaculty ? `
          <div class="flex justify-end">
            <button onclick="window.classroomApp.openAddContentModal('note')" class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5">
              <i class="fas fa-file-upload"></i> Upload Notes File
            </button>
          </div>
        ` : ''}

        ${notes.length === 0 ? `
          <div class="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700">
            <i class="fas fa-folder-open text-2xl text-slate-400 mb-2"></i>
            <p class="text-xs text-slate-500">${isFaculty ? 'No notes uploaded yet. Click "Upload Notes File" above to add lecture handouts or PDFs.' : 'No lecture notes uploaded by the faculty yet.'}</p>
          </div>
        ` : `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${notes.map((note, idx) => `
              <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm flex items-start justify-between gap-4">
                <div class="flex items-start gap-3 min-w-0">
                  <span class="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 flex items-center justify-center text-lg font-bold shrink-0">
                    <i class="fas fa-file-pdf"></i>
                  </span>
                  <div class="min-w-0">
                    <h4 class="text-xs font-bold text-slate-900 dark:text-white leading-tight truncate">${note.title}</h4>
                    ${note.fileName ? `<p class="text-[10px] text-blue-500 truncate mt-0.5">${note.fileName}</p>` : ''}
                    ${note.description ? `<p class="text-[11px] text-slate-500 mt-1 line-clamp-2">${note.description}</p>` : ''}
                    <div class="mt-1 flex items-center gap-3 text-[11px] text-slate-400">
                      <span>${note.type || 'FILE'} • ${note.size || 'N/A'}</span>
                      <span><i class="fas fa-download text-slate-400"></i> ${note.downloads || 0} downloads</span>
                    </div>
                  </div>
                </div>
                <button 
                  onclick="window.classroomApp.downloadNote('${course.id}', ${idx})" 
                  title="Download / Open Note"
                  class="p-2.5 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-700 rounded-xl transition-all shrink-0">
                  <i class="fas fa-download"></i>
                </button>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;
  }

  async downloadNote(courseId, noteIdx) {
    const course = this.db.getCourse(courseId);
    if (!course || !course.notes || !course.notes[noteIdx]) return;
    const note = this.db.incrementCourseNoteDownloads
      ? this.db.incrementCourseNoteDownloads(courseId, noteIdx)
      : course.notes[noteIdx];
    if (!this.db.incrementCourseNoteDownloads) {
      note.downloads = (note.downloads || 0) + 1;
      this.db.persist();
    }

    const dataUrl = this.db.getCourseNoteDataUrl
      ? await this.db.getCourseNoteDataUrl(note)
      : note.fileDataUrl;

    if (dataUrl) {
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = note.fileName || `${note.title}.${(note.type || 'pdf').toLowerCase()}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else if (note.content || note.description) {
      const blob = new Blob([note.content || `${note.title}\n\n${note.description}`], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = note.fileName || `${note.title}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } else {
      alert(`Note: ${note.title}`);
    }
    this.render("main-content-area");
  }

  renderSyllabus(course) {
    const syllabus = course.syllabus || [];

    return `
      <div class="space-y-4">
        <div class="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-2xl border border-blue-100 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-200 flex items-center justify-between">
          <span><i class="fas fa-info-circle mr-1"></i> Official NIT Kurukshetra Scheme for <strong>${course.code}</strong> (${course.branch} Dept).</span>
          <span class="font-bold">${syllabus.length} Units Breakdown</span>
        </div>

        <div class="space-y-3">
          ${syllabus.map((s, idx) => `
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm">
              <div class="flex items-center justify-between">
                <h4 class="text-xs font-extrabold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                  ${s.unit}
                </h4>
                <span class="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold">
                  Unit ${idx + 1}
                </span>
              </div>
              <p class="text-xs text-slate-700 dark:text-slate-200 mt-2 leading-relaxed">
                ${s.topics}
              </p>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // ==========================================
  // WORKING FACULTY POST MATERIAL MODAL
  // ==========================================
  openAddContentModal(defaultType = "task") {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;

    const course = this.db.getCourse(this.activeCourseId);

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white">Post Course Material</h3>
              <p class="text-xs text-blue-600 font-bold">${course.code}: ${course.title} (${course.branch})</p>
            </div>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
              <i class="fas fa-times text-lg"></i>
            </button>
          </div>

          <form onsubmit="window.classroomApp.handlePublishMaterial(event)" class="space-y-4 mt-4">
            <!-- Material Type Selector -->
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Select Material Type</label>
              <div class="grid grid-cols-3 gap-2">
                <label class="cursor-pointer">
                  <input type="radio" name="material_type" value="task" ${defaultType === 'task' ? 'checked' : ''} class="peer sr-only" onchange="window.classroomApp.toggleMaterialFields('task')">
                  <div class="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 peer-checked:bg-blue-600 peer-checked:text-white peer-checked:border-blue-600 text-xs font-bold text-center transition-all">
                    Assignment / Task
                  </div>
                </label>
                <label class="cursor-pointer">
                  <input type="radio" name="material_type" value="note" ${defaultType === 'note' ? 'checked' : ''} class="peer sr-only" onchange="window.classroomApp.toggleMaterialFields('note')">
                  <div class="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 peer-checked:bg-indigo-600 peer-checked:text-white peer-checked:border-indigo-600 text-xs font-bold text-center transition-all">
                    Lecture Handout / File
                  </div>
                </label>
                <label class="cursor-pointer">
                  <input type="radio" name="material_type" value="announcement" ${defaultType === 'announcement' ? 'checked' : ''} class="peer sr-only" onchange="window.classroomApp.toggleMaterialFields('announcement')">
                  <div class="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 peer-checked:bg-emerald-600 peer-checked:text-white peer-checked:border-emerald-600 text-xs font-bold text-center transition-all">
                    Announcement
                  </div>
                </label>
              </div>
            </div>

            <!-- Common Title -->
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Title / Topic Heading</label>
              <input type="text" id="mat-title" required placeholder="e.g. Lab Assignment 6: Graph Search or Unit 4 Notes" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>

            <!-- Task Specific Fields -->
            <div id="task-fields" class="${defaultType === 'task' ? '' : 'hidden'} grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Deadline Date & Time</label>
                <input type="text" id="mat-deadline" placeholder="e.g. Dec 06, 11:59 PM" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none">
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Max Marks</label>
                <input type="number" id="mat-marks" value="25" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none">
              </div>
            </div>

            <!-- Notes File Upload Field -->
            <div id="note-file-fields" class="${defaultType === 'note' ? '' : 'hidden'} space-y-1.5">
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300">Attach Notes File (PDF, TXT, MD, DOCX, PPTX, Image)</label>
              <input type="file" id="mat-note-file" accept=".pdf,.txt,.md,.csv,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.java,.py,.cpp" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-indigo-600 file:text-white hover:file:bg-indigo-700" />
              <p class="text-[10px] text-slate-400">Uploaded notes are synced to Firebase and accessible to students & KuruBot AI.</p>
            </div>

            <!-- Description / Instructions -->
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Description / Instructions</label>
              <textarea id="mat-desc" rows="3" required placeholder="Details about this material or assignment rubric..." class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none"></textarea>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20">Publish to Classroom</button>
            </div>
          </form>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  toggleMaterialFields(type) {
    const taskFields = document.getElementById("task-fields");
    const noteFileFields = document.getElementById("note-file-fields");
    if (taskFields) {
      taskFields.classList.toggle("hidden", type !== "task");
    }
    if (noteFileFields) {
      noteFileFields.classList.toggle("hidden", type !== "note");
    }
  }

  async handlePublishMaterial(e) {
    e.preventDefault();
    const type = document.querySelector('input[name="material_type"]:checked').value;
    const title = document.getElementById("mat-title").value;
    const desc = document.getElementById("mat-desc").value;
    const courseId = this.activeCourseId;
    const course = this.db.getCourse(courseId);

    if (type === "task") {
      const deadline = document.getElementById("mat-deadline").value || "Dec 05, 11:59 PM";
      const maxMarks = parseInt(document.getElementById("mat-marks").value) || 25;
      this.db.addCourseTask(courseId, {
        title,
        deadline,
        maxMarks,
        description: desc
      });
      this.activeTab = "tasks";
    } else if (type === "note") {
      if (!course.notes) course.notes = [];
      const fileInput = document.getElementById("mat-note-file");
      const file = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
      let fileName = "";
      let fileSize = "Text Note";
      let fileType = "NOTE";
      let fileDataUrl = null;
      let textContent = "";

      if (file) {
        fileName = file.name;
        const ext = file.name.includes(".") ? file.name.split(".").pop().toUpperCase() : "FILE";
        fileType = ext;
        fileSize = file.size >= 1024 * 1024
          ? (file.size / (1024 * 1024)).toFixed(2) + " MB"
          : Math.max(1, Math.round(file.size / 1024)) + " KB";

        if (/\.(txt|md|csv|java|py|cpp|c|js|json)$/i.test(file.name) && file.size < 200000) {
          try { textContent = await file.text(); } catch (_) {}
        } else if (/\.pdf$/i.test(file.name) && typeof pdfjsLib !== "undefined") {
          try {
            const buf = await file.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
            const pageTexts = [];
            for (let p = 1; p <= pdf.numPages; p++) {
              const page = await pdf.getPage(p);
              const tc = await page.getTextContent();
              pageTexts.push(`[Page ${p}] ` + tc.items.map(it => it.str).join(" "));
            }
            textContent = pageTexts.join("\n").slice(0, 50000);
          } catch (pdfErr) {
            console.warn("PDF text extraction failed:", pdfErr);
          }
        }
        if (file.size <= 3000000) {
          fileDataUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          });
        }
      }

      const notePayload = {
        title,
        description: desc,
        fileName,
        size: fileSize,
        type: fileType,
        fileDataUrl,
        content: textContent || desc,
        pdfExtracted: !!textContent,
        uploadedAt: new Date().toISOString(),
        downloads: 0
      };
      if (this.db.addCourseNote) {
        this.db.addCourseNote(courseId, notePayload);
      } else {
        course.notes.unshift(notePayload);
        this.db.persist();
      }
      this.activeTab = "notes";
    } else {
      this.db.addCourseAnnouncement(courseId, { content: `${title}: ${desc}` });
      this.activeTab = "stream";
    }

    window.marketplaceApp.closeModal();
    this.render("main-content-area");
    alert(`Published ${type.toUpperCase()} successfully to ${course.code}!`);
  }

  filterByBranch(branch) {
    this.activeBranchFilter = branch;
    const visible = this.getVisibleCourses(this.db.getActiveUser());
    const filtered = branch === "all" ? visible : visible.filter(c => c.branch === branch);
    if (filtered.length > 0) {
      this.activeCourseId = filtered[0].id;
    } else {
      this.activeCourseId = null;
    }
    this.render("main-content-area");
  }

  selectCourse(courseId) {
    this.activeCourseId = courseId;
    this.render("main-content-area");
  }

  setTab(tab) {
    this.activeTab = tab;
    this.render("main-content-area");
  }

  handlePostAnnouncement(courseId) {
    const input = document.getElementById("classroom-announcement-input");
    const content = input.value.trim();
    if (!content) return;

    this.db.addCourseAnnouncement(courseId, { content });
    input.value = "";
    this.render("main-content-area");
  }

  openSubmitModal(courseId, taskId, taskTitle) {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700">
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Submit Work: ${taskTitle}</h3>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
              <i class="fas fa-times"></i>
            </button>
          </div>

          <form onsubmit="window.classroomApp.handleSubmitWork(event, '${courseId}', '${taskId}')" class="space-y-4 mt-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Upload Solution Code or Report</label>
              <div class="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-6 text-center cursor-pointer hover:border-blue-500 transition-colors">
                <i class="fas fa-file-code text-3xl text-blue-500 mb-2"></i>
                <p class="text-xs font-bold text-slate-700 dark:text-slate-200">Click or drag code solution</p>
                <p class="text-[11px] text-slate-400 mt-1">.java, .py, .cpp, .pdf accepted</p>
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20">Turn In Work</button>
            </div>
          </form>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  handleSubmitWork(e, courseId, taskId) {
    e.preventDefault();
    this.db.submitTask(courseId, taskId, {
      fileName: "Solution_Report.zip",
      comment: "Submitted"
    });
    window.marketplaceApp.closeModal();
    this.render("main-content-area");
    alert("Assignment submitted successfully to Classroom!");
  }
}

// Global instance
window.classroomApp = new CampusClassroom(window.campusDB);
