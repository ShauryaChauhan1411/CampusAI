/**
 * Hostel Community Complaints & Campus Grievances Module
 * - Student: Hostel-specific Community Complaints (only accessible to students of that hostel).
 *   Students can raise an issue, delete their own issue, upvote/dislike issues,
 *   sort by Most Upvoted First or Recent First, and post comments/replies with upvote/downvote.
 * - College Admin: Central Campus & Department Infrastructure Grievances.
 */

class CampusComplaintsMess {
  constructor(db) {
    this.db = db;
    this.categoryFilter = "ALL";
    this.adminHostelFilter = "ALL";
    this.sortBy = "top"; // 'top' (most upvotes first) | 'recent' (recent first)
    this.expandedComments = {}; // { [issueId]: true }
    this.replyTarget = null; // { issueId, commentId, authorName }
  }

  _escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  _resolveHostel(user) {
    if (!user || !user.hostel || !String(user.hostel).trim()) return null;
    if (window.deskTools && typeof window.deskTools.resolveStudentHostel === "function") {
      return window.deskTools.resolveStudentHostel(user);
    }
    return String(user.hostel).trim();
  }

  _timeAgo(ms) {
    if (!ms) return "Just now";
    const diff = Math.max(0, Date.now() - ms);
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  _getCommentsArray(issue) {
    if (!issue || !issue.comments) return [];
    const raw = Array.isArray(issue.comments) ? issue.comments : Object.values(issue.comments);
    return raw.filter(Boolean);
  }

  render(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const user = this.db.getActiveUser();
    if (!user) return;

    if (user.role === "college_admin") {
      const activeView = window.campusApp ? window.campusApp.activeView : "campus_complaints";
      if (activeView === "community_complaints" || activeView === "complaint") {
        this.renderAdminCommunityComplaintsView(container, user);
      } else {
        this.renderAdminComplaintsView(container, user);
      }
    } else if (user.role === "student") {
      this.renderCommunityComplaintsView(container, user);
    } else {
      container.innerHTML = `
        <div class="bg-white dark:bg-slate-800 rounded-3xl p-10 text-center border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
          <div class="w-14 h-14 mx-auto rounded-2xl bg-rose-100 dark:bg-rose-950/50 text-rose-600 flex items-center justify-center text-2xl">
            <i class="fas fa-lock"></i>
          </div>
          <h3 class="text-lg font-bold text-slate-900 dark:text-white">Hostel Community Restricted</h3>
          <p class="text-xs text-slate-500 max-w-md mx-auto">Community Complaints are restricted to students residing in their respective hostel.</p>
        </div>
      `;
    }
  }

  // ==========================================
  // 1. STUDENT HOSTEL COMMUNITY COMPLAINTS
  // ==========================================
  renderCommunityComplaintsView(container, user) {
    const myHostel = this._resolveHostel(user);

    if (!myHostel) {
      container.innerHTML = `
        <div class="bg-white dark:bg-slate-800 rounded-3xl p-10 text-center border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
          <div class="w-14 h-14 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center text-2xl">
            <i class="fas fa-hotel"></i>
          </div>
          <h3 class="text-lg font-bold text-slate-900 dark:text-white">Set Your Hostel to Join Community Complaints</h3>
          <p class="text-xs text-slate-500 max-w-md mx-auto">
            Community Complaints are private to each hostel. Update your Hostel in your profile to view and raise issues for your hostel.
          </p>
          <button onclick="window.campusApp.openEditProfileModal()" class="px-5 py-2.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold shadow-md">
            <i class="fas fa-pen mr-1.5"></i> Set My Hostel
          </button>
        </div>
      `;
      return;
    }

    const allHostelIssues = this.db.getCommunityComplaints
      ? this.db.getCommunityComplaints(myHostel, this.sortBy)
      : [];
    const categories = ["ALL", "Water & Plumbing", "Electricity", "Wi-Fi & Network", "Cleanliness", "Room & Furniture", "Security", "Other"];
    const issues = this.categoryFilter === "ALL"
      ? allHostelIssues
      : allHostelIssues.filter(i => i.category === this.categoryFilter);

    container.innerHTML = `
      <div class="space-y-6 animate-fade-in">
        <!-- Header -->
        <div class="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">${this._escapeHtml(myHostel)} Community</h2>
            <p class="text-xs text-slate-500 mt-0.5">Hostel-only issues, voting &amp; discussion</p>
          </div>
          <button onclick="window.complaintsMessApp.openRaiseIssueModal()" class="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-2 shrink-0">
            <i class="fas fa-plus"></i> Raise Issue
          </button>
        </div>

        <!-- Category Filter Chips + 2-Option Sort Toggle -->
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-1.5">
            ${categories.map(cat => `
              <button onclick="window.complaintsMessApp.setCategoryFilter('${cat}')" class="px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                this.categoryFilter === cat
                  ? "bg-[#c21717] text-white shadow-sm"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-[#c21717]"
              }">${cat === "ALL" ? `All (${allHostelIssues.length})` : cat}</button>
            `).join("")}
          </div>

          <div class="flex items-center gap-1.5 bg-white dark:bg-slate-800 p-1 rounded-2xl border border-slate-200 dark:border-slate-700 shrink-0 self-start md:self-auto">
            <button onclick="window.complaintsMessApp.setSortBy('top')" class="px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              this.sortBy === "top"
                ? "bg-[#c21717] text-white shadow-sm"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
            }">
              <i class="fas fa-fire"></i> Most Upvotes First
            </button>
            <button onclick="window.complaintsMessApp.setSortBy('recent')" class="px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              this.sortBy === "recent"
                ? "bg-[#c21717] text-white shadow-sm"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
            }">
              <i class="fas fa-clock"></i> Recent First
            </button>
          </div>
        </div>

        <!-- Issues List -->
        ${issues.length === 0 ? `
          <div class="py-16 text-center bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 space-y-3">
            <i class="fas fa-bullhorn text-slate-400 text-4xl"></i>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">No issues raised in ${this._escapeHtml(myHostel)} yet</h3>
            <p class="text-xs text-slate-500">Be the first student from ${this._escapeHtml(myHostel)} to report an issue so peers can upvote and discuss it.</p>
          </div>
        ` : `
          <div class="space-y-4">
            ${issues.map((issue, idx) => {
              const upvotes = Array.isArray(issue.upvotes) ? issue.upvotes : [];
              const dislikes = Array.isArray(issue.dislikes) ? issue.dislikes : [];
              const netScore = upvotes.length - dislikes.length;
              const userUpvoted = upvotes.includes(user.id);
              const userDisliked = dislikes.includes(user.id);
              const isOwner = issue.studentId === user.id;
              const allComments = this._getCommentsArray(issue);
              const isExpanded = Boolean(this.expandedComments[issue.id]);

              return `
                <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border ${idx === 0 && this.sortBy === 'top' && upvotes.length > 0 ? "border-amber-400 dark:border-amber-600 ring-1 ring-amber-400/30" : "border-slate-200 dark:border-slate-700"} shadow-sm space-y-3">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${idx === 0 ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300" : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"}">
                        #${idx + 1} ${this.sortBy === "top" ? "Top Upvoted" : "Recent"}
                      </span>
                      <span class="px-2.5 py-0.5 rounded-lg text-[10px] font-bold bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300">
                        ${this._escapeHtml(issue.category || "General")}
                      </span>
                      <span class="text-[11px] text-slate-400 font-semibold">
                        <i class="fas fa-clock mr-1"></i>${this._timeAgo(issue.createdAtMs)}
                      </span>
                    </div>
                    <div class="flex items-center gap-2">
                      <span class="px-2.5 py-0.5 rounded-full text-[11px] font-black ${netScore > 0 ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" : netScore < 0 ? "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300" : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"}">
                        Score: ${netScore >= 0 ? "+" + netScore : netScore}
                      </span>
                      ${isOwner ? `
                        <button onclick="window.complaintsMessApp.deleteIssue('${issue.id}')" title="Delete your complaint" class="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 transition-colors">
                          <i class="fas fa-trash-alt mr-1"></i>Delete
                        </button>
                      ` : `
                        <button onclick="window.campusApp.openReportModal({ source: 'Community Complaints', targetType: 'complaint', targetId: '${issue.id}', targetTitle: '${String(issue.title || '').replace(/'/g, "\\'")}', reportedUserId: '${issue.studentId || ''}', reportedUserName: '${String(issue.studentName || '').replace(/'/g, "\\'")}', reportedUserEmail: '${String(issue.studentEmail || '').replace(/'/g, "\\'")}' })" title="Report post / user" class="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-100 hover:bg-rose-600 dark:bg-slate-700 dark:hover:bg-rose-600 text-slate-600 dark:text-slate-300 hover:text-white transition-colors">
                          <i class="fas fa-flag mr-1"></i>Report
                        </button>
                      `}
                    </div>
                  </div>

                  <div>
                    <h4 class="text-base font-bold text-slate-900 dark:text-white">${this._escapeHtml(issue.title)}</h4>
                    ${issue.description ? `<p class="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">${this._escapeHtml(issue.description)}</p>` : ""}
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-700/60">
                    <div class="text-[11px] text-slate-500 flex flex-wrap items-center gap-3">
                      <span><i class="fas fa-user mr-1"></i> ${this._escapeHtml(issue.studentName || "Student")}${isOwner ? " (You)" : ""}</span>
                      ${issue.location ? `<span><i class="fas fa-map-marker-alt mr-1"></i> ${this._escapeHtml(issue.location)}</span>` : ""}
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                      <button onclick="window.complaintsMessApp.voteIssue('${issue.id}', 'up')" class="px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                        userUpvoted
                          ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                          : "bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700"
                      }">
                        <i class="fas fa-thumbs-up"></i>
                        <span>Upvote</span>
                        <span class="px-1.5 py-0.5 rounded-md text-[10px] ${userUpvoted ? "bg-white/20" : "bg-slate-200 dark:bg-slate-800"}">${upvotes.length}</span>
                      </button>
                      <button onclick="window.complaintsMessApp.voteIssue('${issue.id}', 'down')" class="px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                        userDisliked
                          ? "bg-rose-600 text-white shadow-md shadow-rose-500/20"
                          : "bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700"
                      }">
                        <i class="fas fa-thumbs-down"></i>
                        <span>Dislike</span>
                        <span class="px-1.5 py-0.5 rounded-md text-[10px] ${userDisliked ? "bg-white/20" : "bg-slate-200 dark:bg-slate-800"}">${dislikes.length}</span>
                      </button>
                      <button onclick="window.complaintsMessApp.toggleComments('${issue.id}')" class="px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                        isExpanded
                          ? "bg-[#c21717] text-white shadow-sm"
                          : "bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-[#fdf2f2] dark:hover:bg-[#c21717] hover:text-[#a41515]"
                      }">
                        <i class="fas fa-comment-dots"></i>
                        <span>Comments (${allComments.length})</span>
                      </button>
                    </div>
                  </div>

                  ${isExpanded ? this.renderCommentsSectionHTML(issue, allComments, user) : ""}
                </div>
              `;
            }).join("")}
          </div>
        `}
      </div>
    `;
  }

  renderCommentsSectionHTML(issue, allComments, user) {
    const topLevel = allComments
      .filter(c => !c.parentId)
      .sort((a, b) => {
        const scoreA = (Array.isArray(a.upvotes) ? a.upvotes.length : 0) - (Array.isArray(a.dislikes) ? a.dislikes.length : 0);
        const scoreB = (Array.isArray(b.upvotes) ? b.upvotes.length : 0) - (Array.isArray(b.dislikes) ? b.dislikes.length : 0);
        if (scoreB !== scoreA) return scoreB - scoreA;
        return (a.createdAtMs || 0) - (b.createdAtMs || 0);
      });

    const repliesByParent = {};
    allComments.filter(c => c.parentId).forEach(r => {
      if (!repliesByParent[r.parentId]) repliesByParent[r.parentId] = [];
      repliesByParent[r.parentId].push(r);
    });
    Object.values(repliesByParent).forEach(arr => arr.sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0)));

    const isAdmin = Boolean(user && user.role === "college_admin");
    const renderCommentCard = (c, isReply = false) => {
      const cUp = Array.isArray(c.upvotes) ? c.upvotes : [];
      const cDown = Array.isArray(c.dislikes) ? c.dislikes : [];
      const upActive = cUp.includes(user.id);
      const downActive = cDown.includes(user.id);
      const isReplyingHere = !isAdmin && this.replyTarget && this.replyTarget.issueId === issue.id && this.replyTarget.commentId === c.id;

      return `
        <div class="${isReply ? "ml-6 pl-3 border-l-2 border-slate-200 dark:border-slate-700" : ""} p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
          <div class="flex items-center justify-between gap-2 text-[11px]">
            <span class="font-bold text-slate-800 dark:text-slate-200">
              <i class="fas fa-user-circle text-[#c21717] mr-1"></i>${this._escapeHtml(c.studentName || "Student")}${c.studentId === user.id ? " (You)" : ""}
            </span>
            <div class="flex items-center gap-2">
              <span class="text-slate-400">${this._timeAgo(c.createdAtMs)}</span>
              ${isAdmin ? `
                <button onclick="window.complaintsMessApp.deleteComment('${issue.id}', '${c.id}')" title="Delete this comment" class="px-2 py-0.5 rounded bg-[#c21717] hover:bg-[#a41515] text-white text-[10px] font-bold">
                  <i class="fas fa-trash-alt mr-1"></i>Delete
                </button>
              ` : ""}
            </div>
          </div>
          <p class="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">${this._escapeHtml(c.text)}</p>
          ${isAdmin ? `
            <div class="text-[10px] text-[#555555] dark:text-[#9ca3af] pt-0.5">
              <span>${cUp.length} helpful • ${cDown.length} unhelpful</span>
            </div>
          ` : `
            <div class="flex flex-wrap items-center gap-2 pt-1">
              <button onclick="window.complaintsMessApp.voteComment('${issue.id}', '${c.id}', 'up')" class="px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors ${
                upActive ? "bg-emerald-600 text-white" : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:text-emerald-600"
              }">
                <i class="fas fa-thumbs-up text-[10px]"></i> ${cUp.length}
              </button>
              <button onclick="window.complaintsMessApp.voteComment('${issue.id}', '${c.id}', 'down')" class="px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors ${
                downActive ? "bg-rose-600 text-white" : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:text-rose-600"
              }">
                <i class="fas fa-thumbs-down text-[10px]"></i> ${cDown.length}
              </button>
              ${!isReply ? `
                <button onclick="window.complaintsMessApp.startReply('${issue.id}', '${c.id}', '${this._escapeHtml(c.studentName || "Student")}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#c21717] dark:text-red-300 hover:bg-[#fdf2f2] dark:hover:bg-[#c21717]">
                  <i class="fas fa-reply mr-1"></i>Reply
                </button>
              ` : ""}
            </div>
          `}

          ${isReplyingHere ? `
            <form onsubmit="window.complaintsMessApp.handleAddComment(event, '${issue.id}', '${c.id}')" class="flex items-center gap-2 pt-2">
              <input type="text" id="reply-input-${issue.id}-${c.id}" required placeholder="Reply to ${this._escapeHtml(c.studentName || "Student")}..."
                class="flex-1 px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#c21717]">
              <button type="submit" class="px-3 py-1.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold">Reply</button>
              <button type="button" onclick="window.complaintsMessApp.cancelReply()" class="px-2 py-1.5 text-xs font-bold text-slate-400 hover:text-slate-600">Cancel</button>
            </form>
          ` : ""}
        </div>
      `;
    };

    return `
      <div class="pt-3 mt-2 border-t border-slate-200 dark:border-slate-700 space-y-3">
        ${topLevel.length === 0 ? `
          <p class="text-xs text-slate-400 italic">No comments yet.</p>
        ` : `
          <div class="space-y-2.5">
            ${topLevel.map(c => `
              ${renderCommentCard(c, false)}
              ${(repliesByParent[c.id] || []).map(r => renderCommentCard(r, true)).join("")}
            `).join("")}
          </div>
        `}

        ${isAdmin ? "" : `
          <form onsubmit="window.complaintsMessApp.handleAddComment(event, '${issue.id}', null)" class="flex items-center gap-2 pt-1">
            <input type="text" id="comment-input-${issue.id}" required placeholder="Add a comment on this issue..."
              class="flex-1 px-3.5 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#c21717]">
            <button type="submit" class="px-4 py-2 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold shrink-0">
              <i class="fas fa-paper-plane mr-1"></i> Post
            </button>
          </form>
        `}
      </div>
    `;
  }

  setCategoryFilter(cat) {
    this.categoryFilter = cat;
    this.render("main-content-area");
  }

  setSortBy(mode) {
    this.sortBy = mode === "recent" ? "recent" : "top";
    this.render("main-content-area");
  }

  toggleComments(issueId) {
    this.expandedComments[issueId] = !this.expandedComments[issueId];
    this.render("main-content-area");
  }

  startReply(issueId, commentId, authorName) {
    this.expandedComments[issueId] = true;
    this.replyTarget = { issueId, commentId, authorName };
    this.render("main-content-area");
    setTimeout(() => {
      const inp = document.getElementById(`reply-input-${issueId}-${commentId}`);
      if (inp) inp.focus();
    }, 50);
  }

  cancelReply() {
    this.replyTarget = null;
    this.render("main-content-area");
  }

  handleAddComment(e, issueId, parentId = null) {
    e.preventDefault();
    const user = this.db.getActiveUser();
    if (!user || user.role !== "student") return;

    const inputId = parentId ? `reply-input-${issueId}-${parentId}` : `comment-input-${issueId}`;
    const inp = document.getElementById(inputId);
    const text = inp ? inp.value.trim() : "";
    if (!text) return;

    if (this.db.getDailyCommentCountForIssue && this.db.getDailyCommentCountForIssue(issueId, user.id) >= 10) {
      alert("Daily limit reached: You can post at most 10 comments per day on a single complaint.");
      return;
    }

    if (this.db.addCommunityComment) {
      try {
        this.db.addCommunityComment(issueId, {
          parentId: parentId || null,
          text,
          studentId: user.id,
          studentName: user.name
        });
      } catch (err) {
        if (err && err.message === "DAILY_COMMENT_LIMIT") {
          alert("Daily limit reached: You can post at most 10 comments per day on a single complaint.");
          return;
        }
        throw err;
      }
    }
    this.expandedComments[issueId] = true;
    this.replyTarget = null;
    this.render("main-content-area");
  }

  voteComment(issueId, commentId, voteType) {
    const user = this.db.getActiveUser();
    if (!user || user.role !== "student") return;
    if (this.db.voteCommunityComment) {
      this.db.voteCommunityComment(issueId, commentId, user.id, voteType);
    }
    this.render("main-content-area");
  }

  setAdminHostelFilter(hostel) {
    this.adminHostelFilter = hostel || "ALL";
    this.render("main-content-area");
  }

  deleteComment(issueId, commentId) {
    const user = this.db.getActiveUser();
    if (!user || user.role !== "college_admin") return;
    if (!confirm("Delete this comment?")) return;
    if (this.db.deleteCommunityComment) {
      this.db.deleteCommunityComment(issueId, commentId);
    }
    this.render("main-content-area");
  }

  deleteIssue(issueId) {
    const user = this.db.getActiveUser();
    if (!user || (user.role !== "student" && user.role !== "college_admin")) return;
    const msg = user.role === "college_admin"
      ? "Delete this hostel community complaint as College Admin?"
      : "Are you sure you want to delete your complaint?";
    if (!confirm(msg)) return;
    if (this.db.deleteCommunityComplaint) {
      this.db.deleteCommunityComplaint(issueId, user.id);
    }
    this.render("main-content-area");
  }

  voteIssue(id, voteType) {
    const user = this.db.getActiveUser();
    if (!user || user.role !== "student") return;
    if (this.db.voteCommunityComplaint) {
      this.db.voteCommunityComplaint(id, user.id, voteType);
    }
    this.render("main-content-area");
  }

  openRaiseIssueModal() {
    const user = this.db.getActiveUser();
    if (this.db.isUserPostingTimedOut) {
      const tStatus = this.db.isUserPostingTimedOut(user);
      if (tStatus.timedOut) {
        alert(`Attention! Permission to post a new listing in the marketplace and community complaints blocked! (${tStatus.remainingText} remaining)`);
        return;
      }
    }
    const modal = document.getElementById("universal-modal");
    if (!modal) return;

    const myHostel = this._resolveHostel(user);
    if (!myHostel) {
      alert("Please set your Hostel in your Profile first.");
      return;
    }

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700">
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white">Raise Hostel Issue</h3>
              <p class="text-[11px] text-slate-500">Visible only to students of <strong>${this._escapeHtml(myHostel)}</strong></p>
            </div>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
              <i class="fas fa-times"></i>
            </button>
          </div>

          <form onsubmit="window.complaintsMessApp.handleRaiseIssue(event)" class="space-y-4 mt-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Issue Title *</label>
              <input type="text" id="cc-title" required placeholder="e.g. Water cooler on 2nd floor not working" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none">
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Category</label>
                <select id="cc-category" class="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
                  <option value="Water & Plumbing">Water & Plumbing</option>
                  <option value="Electricity">Electricity</option>
                  <option value="Wi-Fi & Network">Wi-Fi & Network</option>
                  <option value="Cleanliness">Cleanliness</option>
                  <option value="Room & Furniture">Room & Furniture</option>
                  <option value="Security">Security</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Floor / Wing / Room</label>
                <input type="text" id="cc-location" value="${this._escapeHtml(user.roomNo ? 'Room ' + user.roomNo : '')}" placeholder="e.g. 2nd Floor / B-Wing" class="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none">
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Details</label>
              <textarea id="cc-desc" rows="3" required placeholder="Describe the issue clearly so fellow hostelers can understand and upvote..." class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none"></textarea>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-500/20">Post to ${this._escapeHtml(myHostel)}</button>
            </div>
          </form>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  handleRaiseIssue(e) {
    e.preventDefault();
    const user = this.db.getActiveUser();
    const myHostel = this._resolveHostel(user);
    if (!user || user.role !== "student" || !myHostel) return;

    if (this.db.isUserPostingTimedOut) {
      const tStatus = this.db.isUserPostingTimedOut(user);
      if (tStatus.timedOut) {
        alert(`Attention! Permission to post a new listing in the marketplace and community complaints blocked! (${tStatus.remainingText} remaining)`);
        this.closeModal();
        return;
      }
    }

    const title = document.getElementById("cc-title").value.trim();
    const category = document.getElementById("cc-category").value;
    const location = document.getElementById("cc-location").value.trim();
    const description = document.getElementById("cc-desc").value.trim();
    if (!title) return;

    if (this.db.getDailyCommunityComplaintCount && this.db.getDailyCommunityComplaintCount(user.id) >= 3) {
      alert("Daily limit reached: You can register at most 3 community complaints per day.");
      return;
    }

    try {
      this.db.addCommunityComplaint({
        hostel: myHostel,
        title,
        category,
        location,
        description,
        studentId: user.id,
        studentName: user.name
      });
    } catch (err) {
      if (err && err.message === "DAILY_COMPLAINT_LIMIT") {
        alert("Daily limit reached: You can register at most 3 community complaints per day.");
        return;
      }
      throw err;
    }

    window.marketplaceApp.closeModal();
    this.render("main-content-area");
  }

  // ==========================================
  // 2A. ADMINISTRATION VIEW (All Hostels Community Complaints)
  // ==========================================
  renderAdminCommunityComplaintsView(container, user) {
    const allIssues = this.db.getCommunityComplaints
      ? this.db.getCommunityComplaints(null, this.sortBy)
      : [];
    const hostelSet = new Set(allIssues.map(i => i && i.hostel).filter(Boolean));
    const hostels = ["ALL", ...Array.from(hostelSet).sort()];
    const categories = ["ALL", "Water & Plumbing", "Electricity", "Wi-Fi & Network", "Cleanliness", "Room & Furniture", "Security", "Other"];

    const hostelFiltered = this.adminHostelFilter === "ALL"
      ? allIssues
      : allIssues.filter(i => i.hostel === this.adminHostelFilter);
    const issues = this.categoryFilter === "ALL"
      ? hostelFiltered
      : hostelFiltered.filter(i => i.category === this.categoryFilter);

    container.innerHTML = `
      <div class="space-y-6 animate-fade-in">
        <div class="bg-white dark:bg-[#1a1c21] p-6 rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span class="px-2.5 py-0.5 rounded bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-xs font-bold uppercase tracking-wider">
              <i class="fas fa-shield-alt mr-1"></i> Admin Moderation • All Hostels
            </span>
            <h2 class="text-xl font-bold text-[#212121] dark:text-[#f1f3f5] mt-1.5">Hostel Community Complaints (${allIssues.length})</h2>
            <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-0.5">View every complaint, inspect comments, and delete any complaint across all hostels.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <select onchange="window.complaintsMessApp.setAdminHostelFilter(this.value)"
              class="px-3 py-2 bg-[#f4f4f4] dark:bg-[#22252b] border border-[#e6e6e6] dark:border-[#2c3038] rounded-lg text-xs font-bold text-[#212121] dark:text-[#f1f3f5]">
              ${hostels.map(h => `<option value="${this._escapeHtml(h)}" ${this.adminHostelFilter === h ? "selected" : ""}>${h === "ALL" ? `All Hostels (${allIssues.length})` : this._escapeHtml(h)}</option>`).join("")}
            </select>
            <button onclick="window.complaintsMessApp.setSortBy('top')" class="px-3 py-2 rounded-lg text-xs font-bold ${this.sortBy === 'top' ? 'bg-[#c21717] text-white' : 'bg-[#f4f4f4] dark:bg-[#22252b] text-[#555555] dark:text-[#9ca3af] border border-[#e6e6e6] dark:border-[#2c3038]'}">
              <i class="fas fa-fire mr-1"></i>Top
            </button>
            <button onclick="window.complaintsMessApp.setSortBy('recent')" class="px-3 py-2 rounded-lg text-xs font-bold ${this.sortBy === 'recent' ? 'bg-[#c21717] text-white' : 'bg-[#f4f4f4] dark:bg-[#22252b] text-[#555555] dark:text-[#9ca3af] border border-[#e6e6e6] dark:border-[#2c3038]'}">
              <i class="fas fa-clock mr-1"></i>Recent
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          ${categories.map(cat => `
            <button onclick="window.complaintsMessApp.setCategoryFilter('${cat}')" class="px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              this.categoryFilter === cat
                ? "bg-[#c21717] text-white"
                : "bg-white dark:bg-[#1a1c21] text-[#555555] dark:text-[#9ca3af] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717]"
            }">${cat === "ALL" ? `All (${hostelFiltered.length})` : cat}</button>
          `).join("")}
        </div>

        ${issues.length === 0 ? `
          <div class="py-14 text-center bg-white dark:bg-[#1a1c21] rounded-xl border border-dashed border-[#e6e6e6] dark:border-[#2c3038]">
            <p class="text-xs font-bold text-[#555555] dark:text-[#9ca3af]">No community complaints found for the selected filter.</p>
          </div>
        ` : `
          <div class="space-y-4">
            ${issues.map(issue => {
              const upvotes = Array.isArray(issue.upvotes) ? issue.upvotes : [];
              const dislikes = Array.isArray(issue.dislikes) ? issue.dislikes : [];
              const netScore = upvotes.length - dislikes.length;
              const allComments = this._getCommentsArray(issue);
              const isExpanded = Boolean(this.expandedComments[issue.id]);
              return `
                <div class="bg-white dark:bg-[#1a1c21] rounded-xl p-5 border border-[#e6e6e6] dark:border-[#2c3038] space-y-3">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="px-2.5 py-0.5 rounded text-[10px] font-bold bg-[#c21717] text-white">
                        <i class="fas fa-hotel mr-1"></i>${this._escapeHtml(issue.hostel || "Hostel")}
                      </span>
                      <span class="px-2.5 py-0.5 rounded text-[10px] font-bold bg-[#fdf2f2] text-[#c21717] dark:bg-red-950/40 dark:text-red-300">
                        ${this._escapeHtml(issue.category || "General")}
                      </span>
                      <span class="text-[11px] text-[#555555] dark:text-[#9ca3af]">
                        <i class="fas fa-clock mr-1"></i>${this._timeAgo(issue.createdAtMs)}
                      </span>
                    </div>
                    <div class="flex items-center gap-2">
                      <span class="px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038]">
                        Score: ${netScore >= 0 ? "+" + netScore : netScore} (${upvotes.length} up / ${dislikes.length} down)
                      </span>
                      <button onclick="window.complaintsMessApp.deleteIssue('${issue.id}')" class="px-3 py-1 rounded-lg text-xs font-bold bg-[#c21717] hover:bg-[#a41515] text-white">
                        <i class="fas fa-trash-alt mr-1"></i>Delete
                      </button>
                    </div>
                  </div>
                  <div>
                    <h4 class="text-base font-bold text-[#212121] dark:text-[#f1f3f5]">${this._escapeHtml(issue.title)}</h4>
                    ${issue.description ? `<p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-1 leading-relaxed">${this._escapeHtml(issue.description)}</p>` : ""}
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#e6e6e6] dark:border-[#2c3038]">
                    <div class="text-[11px] text-[#555555] dark:text-[#9ca3af] flex flex-wrap items-center gap-3">
                      <span><i class="fas fa-user mr-1"></i>${this._escapeHtml(issue.studentName || "Student")}</span>
                      ${issue.location ? `<span><i class="fas fa-map-marker-alt mr-1"></i>${this._escapeHtml(issue.location)}</span>` : ""}
                    </div>
                    <button onclick="window.complaintsMessApp.toggleComments('${issue.id}')" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717]">
                      <i class="fas fa-comments mr-1"></i>${isExpanded ? "Hide Comments" : `View Comments (${allComments.length})`}
                    </button>
                  </div>
                  ${isExpanded ? this.renderCommentsSectionHTML(issue, allComments, user) : ""}
                </div>
              `;
            }).join("")}
          </div>
        `}
      </div>
    `;
  }

  // ==========================================
  // 2. ADMINISTRATION VIEW (Campus Infrastructure Grievances)
  // ==========================================
  renderAdminComplaintsView(container, user) {
    const complaints = this.db.getComplaints("college");

    container.innerHTML = `
      <div class="space-y-6">
        <div class="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
          <div>
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">Central Campus Infrastructure Grievances</h2>
            <p class="text-xs text-slate-500 mt-1">Grievances filed for LHC, CCN Wi-Fi, Laboratories, and Estate works.</p>
          </div>
          <span class="px-3 py-1 bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-xs font-bold rounded-xl">
            Estate &amp; Academic Scope
          </span>
        </div>

        <div class="space-y-3">
          ${complaints.map(c => `
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span class="font-mono text-xs font-bold text-[#c21717]">${c.id}</span>
                <h4 class="text-sm font-bold text-slate-900 dark:text-white mt-1">${c.title}</h4>
                <p class="text-xs text-slate-500">${c.department} (${c.roomNo}) • Registered by ${c.studentName}</p>
                ${c.adminNote ? `<p class="text-xs text-emerald-600 mt-1"><strong>Action:</strong> ${c.adminNote}</p>` : ""}
              </div>
              <button
                onclick="window.complaintsMessApp.openUpdateStatusModal('${c.id}', '${c.status}')"
                class="px-4 py-2 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold transition-all shadow-sm">
                Update Status
              </button>
            </div>
          `).join("")}
        </div>
      </div>
    `;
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
                <option value="In Progress" ${currentStatus === "In Progress" ? "selected" : ""}>In Progress (Technician Assigned)</option>
                <option value="Resolved" ${currentStatus === "Resolved" ? "selected" : ""}>Resolved (Issue Fixed &amp; Verified)</option>
                <option value="Pending" ${currentStatus === "Pending" ? "selected" : ""}>Pending Verification</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Admin Remarks</label>
              <textarea id="update-cmp-note" rows="3" required placeholder="Describe action taken, technician name, or resolution details..." class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"></textarea>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-[#c21717] text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20">Save Status</button>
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
}

// Global instance
window.complaintsMessApp = new CampusComplaintsMess(window.campusDB);
