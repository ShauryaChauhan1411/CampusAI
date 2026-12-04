/**
 * Dual Complaint System & Mess Rebate Management Module
 * Specifically customized by user role:
 * - Student: File Complaint (Hostel & College), Track Status, Apply Mess Rebate
 * - Hostel Supervisor: Active Complaints Queue (NO file complaint button), History of Complaints (Resolved archive), Mess Rebates Approval
 * - Administration: Central Campus & Department Infrastructure Grievances
 */

class CampusComplaintsMess {
  constructor(db) {
    this.db = db;
    this.supervisorTab = "active"; // 'active', 'history', 'mess'
    this.complaintTypeFilter = "all";
  }

  render(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const user = this.db.getActiveUser();
    const isHostelSupervisor = user.role === "hostel_supervisor";
    const isCollegeAdmin = user.role === "college_admin";
    const isStudent = user.role === "student";

    if (isHostelSupervisor) {
      this.renderSupervisorView(container, user);
    } else if (isCollegeAdmin) {
      this.renderAdminComplaintsView(container, user);
    } else {
      this.renderStudentComplaintsView(container, user);
    }
  }

  // ==========================================
  // 1. HOSTEL SUPERVISOR VIEW (Active vs History of Complaints vs Mess)
  // ==========================================
  renderSupervisorView(container, user) {
    const allHostelComplaints = this.db.getComplaints('hostel');
    const activeComplaints = allHostelComplaints.filter(c => c.status !== 'Resolved');
    const resolvedHistory = allHostelComplaints.filter(c => c.status === 'Resolved');
    const rebates = this.db.getMessRebates();

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Header -->
        <div class="bg-gradient-to-r from-amber-900 via-orange-950 to-slate-900 p-6 rounded-3xl text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span class="px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold uppercase tracking-wider">
              <i class="fas fa-shield-alt"></i> Hostel Administration
            </span>
            <h2 class="text-2xl font-black mt-2">Hostel Grievances & Redressal Desk</h2>
            <p class="text-xs text-slate-300 mt-1">Supervising: <strong>${user.hostelName || 'Hostels 7 & 8'}</strong> • Daily Active Diets: 412</p>
          </div>

          <!-- Supervisor Tab Selector (NO File Complaint Button!) -->
          <div class="flex items-center gap-1.5 bg-black/30 p-1.5 rounded-2xl backdrop-blur-md">
            ${[
              { id: "active", label: "Active Complaints", icon: "fa-exclamation-circle", count: activeComplaints.length },
              { id: "history", label: "History of Complaints", icon: "fa-history", count: resolvedHistory.length },
              { id: "mess", label: "Mess Rebate Approvals", icon: "fa-utensils", count: rebates.filter(r => r.status === 'Pending').length }
            ].map(tab => {
              const active = this.supervisorTab === tab.id;
              return `
                <button 
                  onclick="window.complaintsMessApp.setSupervisorTab('${tab.id}')"
                  class="px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                    active 
                      ? 'bg-amber-500 text-white shadow-md' 
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }">
                  <i class="fas ${tab.icon}"></i>
                  ${tab.label}
                  <span class="px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-white/10 text-slate-300'}">${tab.count}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <!-- Supervisor Dynamic Content -->
        <div>
          ${this.supervisorTab === 'active' ? this.renderActiveComplaintsQueue(activeComplaints) :
            this.supervisorTab === 'history' ? this.renderComplaintHistory(resolvedHistory) :
            this.renderSupervisorMessQueue(rebates)}
        </div>
      </div>
    `;
  }

  renderActiveComplaintsQueue(complaints) {
    return `
      <div class="space-y-4">
        <div class="flex items-center justify-between text-xs font-bold text-slate-500 uppercase px-1">
          <span>Active Maintenance Requests Awaiting Resolution (${complaints.length})</span>
          <span class="text-amber-600 dark:text-amber-400"><i class="fas fa-clock mr-1"></i> Fast Turnaround Target: < 24 Hours</span>
        </div>

        ${complaints.length === 0 ? `
          <div class="py-16 text-center bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700">
            <i class="fas fa-check-circle text-emerald-500 text-4xl mb-2"></i>
            <h4 class="text-sm font-bold text-slate-800 dark:text-slate-200">No active complaints pending!</h4>
            <p class="text-xs text-slate-500 mt-1">All registered hostel issues have been resolved.</p>
          </div>
        ` : complaints.map(c => `
          <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex items-center gap-2.5">
                <span class="px-3 py-1 rounded-xl text-xs font-mono font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                  ${c.id}
                </span>
                <span class="px-3 py-1 rounded-full text-xs font-extrabold ${
                  c.status === 'In Progress' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'
                }">
                  ● ${c.status}
                </span>
                <span class="text-xs text-slate-400 font-semibold">• Priority: ${c.urgency}</span>
              </div>
              <span class="text-xs text-slate-400"><i class="fas fa-calendar mr-1"></i> Registered: ${c.date}</span>
            </div>

            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white">${c.title}</h3>
              <div class="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-1.5">
                <span>Category: <strong>${c.category}</strong></span>
                <span>Location: <strong>${c.hostel}, Room ${c.roomNo}</strong></span>
                <span>Student: <strong>${c.studentName} (${c.studentRoll})</strong></span>
              </div>
            </div>

            ${c.supervisorNote ? `
              <div class="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-900/40 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <i class="fas fa-user-shield text-amber-600 mt-0.5"></i>
                <div>
                  <strong>Assigned Action:</strong> ${c.supervisorNote}
                </div>
              </div>
            ` : ''}

            <div class="pt-3 border-t border-slate-100 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span class="text-xs text-slate-400">
                Latest: ${c.timeline && c.timeline.length ? c.timeline[c.timeline.length - 1].msg : 'Logged'}
              </span>
              <button 
                onclick="window.complaintsMessApp.openUpdateStatusModal('${c.id}', '${c.status}')"
                class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20">
                Update Status / Mark Resolved
              </button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  renderComplaintHistory(resolvedComplaints) {
    return `
      <div class="space-y-4">
        <div class="flex items-center justify-between text-xs font-bold text-slate-500 uppercase px-1">
          <span>History of Resolved Complaints (${resolvedComplaints.length})</span>
          <span class="text-emerald-600"><i class="fas fa-archive mr-1"></i> Permanent Maintenance Log</span>
        </div>

        <div class="space-y-3">
          ${resolvedComplaints.map(c => `
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div class="space-y-1">
                <div class="flex items-center gap-2">
                  <span class="font-mono text-xs font-bold text-slate-500">${c.id}</span>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                    <i class="fas fa-check-circle mr-1"></i> Resolved
                  </span>
                  <span class="text-xs text-slate-400">• ${c.category}</span>
                </div>
                <h4 class="text-sm font-bold text-slate-900 dark:text-white">${c.title}</h4>
                <p class="text-xs text-slate-500">${c.hostel}, Room ${c.roomNo} • Logged by ${c.studentName} (${c.studentRoll})</p>
                ${c.supervisorNote ? `
                  <p class="text-xs text-slate-600 dark:text-slate-300 mt-1 italic">
                    <strong>Completion Note:</strong> ${c.supervisorNote}
                  </p>
                ` : ''}
              </div>

              <div class="text-right">
                <span class="text-xs text-slate-400 block">${c.date}</span>
                <span class="text-[11px] font-bold text-emerald-600">Verification Complete</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  renderSupervisorMessQueue(rebates) {
    return `
      <div class="space-y-4">
        <div class="text-xs font-bold text-slate-500 uppercase px-1">
          Mess Rebate Review Applications (Min 3 Days Rule • ₹140/Day)
        </div>

        <div class="space-y-3">
          ${rebates.map(r => `
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div class="space-y-1">
                <div class="flex items-center gap-2">
                  <span class="px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">${r.id}</span>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    r.status === 'Approved' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' :
                    r.status === 'Rejected' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300' :
                    'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                  }">
                    ${r.status}
                  </span>
                  <span class="text-xs font-bold text-emerald-600">Refund Credit: ${r.totalRefund}</span>
                </div>
                <h4 class="text-base font-bold text-slate-900 dark:text-white">
                  ${r.studentName} (${r.studentRoll}) • ${r.hostel}, Room ${r.roomNo}
                </h4>
                <div class="text-xs text-slate-500 flex flex-wrap items-center gap-3 pt-1">
                  <span>Leave Window: <strong>${r.startDate} to ${r.endDate}</strong> (${r.totalDays} Days)</span>
                  <span>Reason: ${r.reason}</span>
                </div>
              </div>

              <div>
                ${r.status === 'Pending' ? `
                  <div class="flex items-center gap-2">
                    <button 
                      onclick="window.complaintsMessApp.handleRebateAction('${r.id}', 'Approved')"
                      class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-500/20">
                      Approve Rebate
                    </button>
                    <button 
                      onclick="window.complaintsMessApp.handleRebateAction('${r.id}', 'Rejected')"
                      class="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-rose-500/20">
                      Reject
                    </button>
                  </div>
                ` : `
                  <span class="text-xs font-bold text-slate-400">Processed</span>
                `}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // ==========================================
  // 2. STUDENT VIEW (Can File Complaints + Apply Rebate)
  // ==========================================
  renderStudentComplaintsView(container, user) {
    const complaints = this.db.getComplaints('all');
    const rebates = this.db.getMessRebates();

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Header -->
        <div class="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">Grievance Redressal & Mess Portal</h2>
            <p class="text-xs text-slate-500 mt-1">Hostel complaints route to your Warden; College complaints route to Central Admin.</p>
          </div>
          <div class="flex items-center gap-3">
            <button onclick="window.complaintsMessApp.openApplyRebateModal()" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-md">
              <i class="fas fa-utensils mr-1"></i> Apply Mess Rebate
            </button>
            <button onclick="window.complaintsMessApp.openFileComplaintModal()" class="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-md">
              <i class="fas fa-plus-circle mr-1"></i> File New Complaint
            </button>
          </div>
        </div>

        <!-- Student Complaints List -->
        <div class="space-y-3">
          <div class="text-xs font-bold text-slate-500 uppercase px-1">My Registered Complaints (${complaints.length})</div>
          ${complaints.map(c => `
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold ${c.type === 'hostel' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300'}">${c.id}</span>
                  <span class="text-xs font-bold px-2 py-0.5 rounded-full ${c.status === 'Resolved' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}">● ${c.status}</span>
                  <span class="text-xs text-slate-400">• Priority: ${c.urgency}</span>
                </div>
                <span class="text-xs text-slate-400">${c.date}</span>
              </div>
              <h4 class="text-sm font-bold text-slate-900 dark:text-white">${c.title}</h4>
              <p class="text-xs text-slate-500">Destination: <strong>${c.type === 'hostel' ? 'Hostel Supervisor Desk' : 'College Central Admin'}</strong> (${c.hostel || c.department})</p>
              ${c.supervisorNote || c.adminNote ? `
                <div class="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl text-xs text-slate-700 dark:text-slate-300">
                  <i class="fas fa-tools text-blue-500 mr-1"></i> <strong>Official Update:</strong> ${c.supervisorNote || c.adminNote}
                </div>
              ` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // ==========================================
  // 3. ADMINISTRATION VIEW (Campus Infrastructure Grievances)
  // ==========================================
  renderAdminComplaintsView(container, user) {
    const complaints = this.db.getComplaints('college');

    container.innerHTML = `
      <div class="space-y-6">
        <div class="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
          <div>
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">Central Campus Infrastructure Grievances</h2>
            <p class="text-xs text-slate-500 mt-1">Grievances filed for LHC, CCN Wi-Fi, Laboratories, and Estate works.</p>
          </div>
          <span class="px-3 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-xs font-bold rounded-xl">
            Estate & Academic Scope
          </span>
        </div>

        <div class="space-y-3">
          ${complaints.map(c => `
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span class="font-mono text-xs font-bold text-indigo-600">${c.id}</span>
                <h4 class="text-sm font-bold text-slate-900 dark:text-white mt-1">${c.title}</h4>
                <p class="text-xs text-slate-500">${c.department} (${c.roomNo}) • Registered by ${c.studentName}</p>
                ${c.adminNote ? `<p class="text-xs text-emerald-600 mt-1"><strong>Action:</strong> ${c.adminNote}</p>` : ''}
              </div>
              <button 
                onclick="window.complaintsMessApp.openUpdateStatusModal('${c.id}', '${c.status}')"
                class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm">
                Update Status
              </button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  setSupervisorTab(tab) {
    this.supervisorTab = tab;
    this.render("main-content-area");
  }

  // Modals
  openFileComplaintModal() {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;

    const user = this.db.getActiveUser();

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700">
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Register Campus / Hostel Grievance</h3>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
              <i class="fas fa-times"></i>
            </button>
          </div>

          <form onsubmit="window.complaintsMessApp.handleRegisterComplaint(event)" class="space-y-4 mt-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Grievance Destination / Channel</label>
              <div class="grid grid-cols-2 gap-3">
                <label class="cursor-pointer">
                  <input type="radio" name="cmp_type" value="hostel" checked class="peer sr-only">
                  <div class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 peer-checked:bg-blue-600 peer-checked:text-white peer-checked:border-blue-600 text-xs font-bold text-center transition-all">
                    <i class="fas fa-hotel block mb-1"></i> Hostel Supervisor Desk
                  </div>
                </label>
                <label class="cursor-pointer">
                  <input type="radio" name="cmp_type" value="college" class="peer sr-only">
                  <div class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 peer-checked:bg-indigo-600 peer-checked:text-white peer-checked:border-indigo-600 text-xs font-bold text-center transition-all">
                    <i class="fas fa-university block mb-1"></i> College Admin Panel
                  </div>
                </label>
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Complaint Title</label>
              <input type="text" id="cmp-title" required placeholder="e.g. Water cooler leaking or Projector port broken" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none">
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Category</label>
                <select id="cmp-category" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
                  <option value="Plumbing & Water">Plumbing & Water</option>
                  <option value="Electricity / Geyser">Electricity / Geyser</option>
                  <option value="Academic Infrastructure">Academic Infrastructure</option>
                  <option value="Wi-Fi / Internet">Wi-Fi / Internet</option>
                  <option value="Cleanliness">Cleanliness</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Urgency</label>
                <select id="cmp-urgency" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
                  <option value="High">High Priority</option>
                  <option value="Medium">Medium</option>
                  <option value="Normal">Normal</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Location Details (Room / Block)</label>
              <input type="text" id="cmp-location" required value="${user.hostel || 'Hostel 7'}, ${user.roomNo || 'Room 214'}" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none">
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-rose-600 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-500/20">Submit Grievance</button>
            </div>
          </form>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  handleRegisterComplaint(e) {
    e.preventDefault();
    const type = document.querySelector('input[name="cmp_type"]:checked').value;
    const title = document.getElementById("cmp-title").value;
    const category = document.getElementById("cmp-category").value;
    const urgency = document.getElementById("cmp-urgency").value;
    const location = document.getElementById("cmp-location").value;
    const user = this.db.getActiveUser();

    this.db.addComplaint({
      type,
      title,
      category,
      urgency,
      hostel: type === 'hostel' ? location : undefined,
      department: type === 'college' ? location : undefined,
      roomNo: location,
      studentName: user.name,
      studentRoll: user.rollNo || "NITKKR"
    });

    window.marketplaceApp.closeModal();
    this.render("main-content-area");
    alert(`Complaint submitted and routed to ${type === 'hostel' ? 'Hostel Supervisor Desk' : 'College Admin Panel'}!`);
  }

  openApplyRebateModal() {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700">
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Apply for Mess Rebate</h3>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
              <i class="fas fa-times"></i>
            </button>
          </div>

          <form onsubmit="window.complaintsMessApp.handleApplyRebate(event)" class="space-y-4 mt-4">
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Departure Date</label>
                <input type="date" id="rebate-start" required onchange="window.complaintsMessApp.calculateRebateDays()" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Return Date</label>
                <input type="date" id="rebate-end" required onchange="window.complaintsMessApp.calculateRebateDays()" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
              </div>
            </div>

            <div id="rebate-calc-box" class="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300">
              <div class="flex items-center justify-between">
                <span>Total Days Absent: <strong id="rebate-days-count">0 Days</strong></span>
                <span>Estimated Rebate: <strong id="rebate-amount">₹0</strong></span>
              </div>
              <p class="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1">* Policy: Minimum 3 continuous days leave required.</p>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Reason for Leave</label>
              <textarea id="rebate-reason" required rows="2" placeholder="e.g. Going home for semester break or attending hackathon" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"></textarea>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-500/20">Submit Application</button>
            </div>
          </form>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  calculateRebateDays() {
    const s = document.getElementById("rebate-start").value;
    const e = document.getElementById("rebate-end").value;
    if (!s || !e) return;

    const d1 = new Date(s);
    const d2 = new Date(e);
    const diffTime = d2 - d1;
    const diffDays = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1);

    document.getElementById("rebate-days-count").textContent = `${diffDays} Days`;
    document.getElementById("rebate-amount").textContent = `₹${diffDays * 140}`;
  }

  handleApplyRebate(e) {
    e.preventDefault();
    const startDate = document.getElementById("rebate-start").value;
    const endDate = document.getElementById("rebate-end").value;
    const reason = document.getElementById("rebate-reason").value;

    const d1 = new Date(startDate);
    const d2 = new Date(endDate);
    const diffDays = Math.max(0, Math.ceil((d2 - d1) / (1000 * 60 * 60 * 24)) + 1);

    if (diffDays < 3) {
      alert("As per NIT Kurukshetra Mess Rules, rebate requires a minimum of 3 consecutive calendar days.");
      return;
    }

    const user = this.db.getActiveUser();
    this.db.addMessRebate({
      studentName: user.name,
      studentRoll: user.rollNo || "12112045",
      hostel: user.hostel || "Hostel No. 7",
      roomNo: user.roomNo || "214",
      startDate,
      endDate,
      totalDays: diffDays,
      reason
    });

    window.marketplaceApp.closeModal();
    this.render("main-content-area");
    alert("Rebate application submitted to Hostel Supervisor for approval!");
  }

  openUpdateStatusModal(complaintId, currentStatus) {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700">
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Update Grievance: ${complaintId}</h3>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
              <i class="fas fa-times"></i>
            </button>
          </div>

          <form onsubmit="window.complaintsMessApp.handleUpdateComplaintStatus(event, '${complaintId}')" class="space-y-4 mt-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">New Resolution Status</label>
              <select id="update-cmp-status" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
                <option value="In Progress" ${currentStatus === 'In Progress' ? 'selected' : ''}>In Progress (Technician Assigned)</option>
                <option value="Resolved" ${currentStatus === 'Resolved' ? 'selected' : ''}>Resolved (Issue Fixed & Verified)</option>
                <option value="Pending" ${currentStatus === 'Pending' ? 'selected' : ''}>Pending Verification</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Supervisor / Admin Remarks</label>
              <textarea id="update-cmp-note" rows="3" required placeholder="Describe action taken, technician name, or resolution details..." class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"></textarea>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20">Save Status</button>
            </div>
          </form>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  handleUpdateComplaintStatus(e, complaintId) {
    e.preventDefault();
    const status = document.getElementById("update-cmp-status").value;
    const note = document.getElementById("update-cmp-note").value;
    this.db.updateComplaintStatus(complaintId, status, note);
    window.marketplaceApp.closeModal();
    this.render("main-content-area");
  }

  handleRebateAction(rebateId, action) {
    const comment = prompt(`Enter ${action} comment for student:`, action === 'Approved' ? "Approved as per leave eligibility." : "Rejected due to insufficient leave days.");
    this.db.updateMessRebateStatus(rebateId, action, comment || "");
    this.render("main-content-area");
  }
}

// Global instance
window.complaintsMessApp = new CampusComplaintsMess(window.campusDB);
