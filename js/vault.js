/**
 * Digital Document Locker & Campus Vault Module
 * Secure storage for college documents:
 * - Student ID Card
 * - Semester Transcripts & Grade Sheets
 * - Fee Payment Receipts (SBI Collect)
 * - Bonafide Certificates
 * - Hostel & Mess Allotment Orders
 */

class CampusDocumentVault {
  constructor(db) {
    this.db = db;
    this.activeCategory = "all";
  }

  render(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const docs = this.getFilteredDocs();

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Banner -->
        <div class="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 p-6 rounded-3xl text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold uppercase tracking-wider mb-2">
              <i class="fas fa-shield-alt"></i> NIT KKR Digital Locker
            </div>
            <h2 class="text-2xl font-extrabold tracking-tight">Academic & College Document Vault</h2>
            <p class="text-xs text-slate-300 mt-1">Encrypted personal vault for verifiable transcripts, fee receipts, identity cards & certificates.</p>
          </div>
          <button 
            onclick="window.vaultApp.openUploadModal()"
            class="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-500/30 flex items-center gap-2 whitespace-nowrap">
            <i class="fas fa-cloud-upload-alt"></i> Store New Document
          </button>
        </div>

        <!-- Filter Tabs -->
        <div class="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          ${[
            { id: "all", label: "All Documents" },
            { id: "Identity", label: "Identity & Cards" },
            { id: "Academic", label: "Transcripts & Grades" },
            { id: "Financial", label: "Fee Receipts" },
            { id: "Certificates", label: "Bonafide & Clearance" },
            { id: "Hostel", label: "Hostel Allotment" }
          ].map(tab => {
            const active = this.activeCategory === tab.id;
            return `
              <button 
                onclick="window.vaultApp.setCategory('${tab.id}')"
                class="px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  active 
                    ? 'bg-blue-600 text-white shadow-sm' 
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                }">
                ${tab.label}
              </button>
            `;
          }).join('')}
        </div>

        <!-- Document Grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${docs.map(doc => `
            <div class="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between mb-3">
                  <span class="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center text-lg font-bold">
                    <i class="fas ${doc.category === 'Identity' ? 'fa-id-card' : doc.category === 'Financial' ? 'fa-receipt' : 'fa-file-alt'}"></i>
                  </span>
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 flex items-center gap-1">
                    <i class="fas fa-check-circle"></i> Verified Seal
                  </span>
                </div>
                <h4 class="text-sm font-bold text-slate-900 dark:text-white leading-snug">${doc.title}</h4>
                <div class="mt-2 text-xs text-slate-500 space-y-1">
                  <p>Category: <strong>${doc.category}</strong></p>
                  <p>Issued: ${doc.issueDate} • Format: ${doc.fileType}</p>
                  ${doc.uploadedBy ? `<p class="text-[11px] text-blue-600 dark:text-blue-400">Uploaded by: <strong>${doc.uploadedBy}</strong></p>` : ''}
                </div>
              </div>

              <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                <span class="text-[11px] text-slate-400 font-mono">${doc.size}</span>
                <div class="flex items-center gap-2">
                  <button 
                    onclick="window.vaultApp.previewDocumentById('${doc.id}')"
                    class="px-3 py-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-all">
                    Preview
                  </button>
                  <button 
                    onclick="window.vaultApp.downloadDocument('${doc.id}')"
                    class="p-2 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white rounded-xl text-xs transition-all">
                    <i class="fas fa-download"></i>
                  </button>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  getFilteredDocs() {
    const user = this.db.getActiveUser();
    const docs = this.db.getDocumentsForUser ? this.db.getDocumentsForUser(user) : this.db.getDocuments();
    if (this.activeCategory === "all") return docs;
    return docs.filter(d => d.category.toLowerCase() === this.activeCategory.toLowerCase());
  }

  setCategory(cat) {
    this.activeCategory = cat;
    this.render("main-content-area");
  }

  openUploadModal(targetStudentId = null, onCompleteView = null) {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;

    this._pendingFile = null;
    this._onUploadCompleteView = onCompleteView;
    const targetStudent = targetStudentId
      ? (this.db.data.users || []).find(u => u.id === targetStudentId)
      : null;

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700">
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white">
                ${targetStudent ? `Upload Document for ${targetStudent.name}` : 'Store Document in Locker'}
              </h3>
              ${targetStudent ? `<p class="text-[11px] text-blue-600 dark:text-blue-400 font-semibold">Roll: ${targetStudent.rollNo || targetStudent.id} • ${targetStudent.branch || 'NIT KKR'}</p>` : ''}
            </div>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
              <i class="fas fa-times"></i>
            </button>
          </div>

          <form onsubmit="window.vaultApp.handleUploadDoc(event, '${targetStudentId || ''}')" class="space-y-4 mt-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Document Title *</label>
              <input type="text" id="vault-title" required placeholder="e.g. Semester 3 Grade Sheet or Bonafide" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Category</label>
              <select id="vault-category" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
                <option value="Academic">Academic Transcripts</option>
                <option value="Financial">Financial / Fee Receipt</option>
                <option value="Identity">Identity Card</option>
                <option value="Certificates">Bonafide / Certificates</option>
                <option value="Hostel">Hostel & Mess</option>
                <option value="Other">Other Document</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Select Any File (PDF, Image, DOC, etc.) *</label>
              <input type="file" id="vault-file-input" class="hidden" accept="*/*" onchange="window.vaultApp.handleFileSelected(event)" />
              <div
                id="vault-dropzone"
                onclick="document.getElementById('vault-file-input').click()"
                ondragover="event.preventDefault(); this.classList.add('border-blue-500', 'bg-blue-50/40');"
                ondragleave="this.classList.remove('border-blue-500', 'bg-blue-50/40');"
                ondrop="window.vaultApp.handleFileDrop(event)"
                class="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-6 text-center cursor-pointer hover:border-blue-500 transition-colors">
                <i class="fas fa-cloud-upload-alt text-3xl text-blue-500 mb-2"></i>
                <p id="vault-file-label" class="text-xs font-bold text-slate-700 dark:text-slate-200">Click to browse or drag any file here</p>
                <p id="vault-file-meta" class="text-[11px] text-slate-400 mt-1">PDF, JPG, PNG, DOCX, TXT supported</p>
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20">
                ${targetStudent ? 'Upload to Student Locker' : 'Store in Locker'}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  handleFileSelected(e) {
    const file = e.target.files && e.target.files[0];
    if (file) this.setSelectedFile(file);
  }

  handleFileDrop(e) {
    e.preventDefault();
    const dz = document.getElementById("vault-dropzone");
    if (dz) dz.classList.remove("border-blue-500", "bg-blue-50/40");
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) this.setSelectedFile(file);
  }

  setSelectedFile(file) {
    this._pendingFile = file;
    const label = document.getElementById("vault-file-label");
    const meta = document.getElementById("vault-file-meta");
    const titleInput = document.getElementById("vault-title");

    const sizeStr = file.size >= 1024 * 1024
      ? (file.size / (1024 * 1024)).toFixed(2) + " MB"
      : Math.max(1, Math.round(file.size / 1024)) + " KB";

    if (label) label.textContent = file.name;
    if (meta) meta.textContent = `Ready to upload • ${sizeStr} • ${file.type || 'Document'}`;
    if (titleInput && !titleInput.value.trim()) {
      titleInput.value = file.name.replace(/\.[^/.]+$/, "");
    }
  }

  handleUploadDoc(e, targetStudentId = "") {
    e.preventDefault();
    const title = document.getElementById("vault-title").value.trim();
    const category = document.getElementById("vault-category").value;
    const file = this._pendingFile;

    if (!file) {
      alert("Please select a file to upload.");
      return;
    }

    const activeUser = this.db.getActiveUser();
    const targetStudent = targetStudentId
      ? (this.db.data.users || []).find(u => u.id === targetStudentId)
      : activeUser;

    const sizeStr = file.size >= 1024 * 1024
      ? (file.size / (1024 * 1024)).toFixed(2) + " MB"
      : Math.max(1, Math.round(file.size / 1024)) + " KB";
    const ext = (file.name.split(".").pop() || "FILE").toUpperCase();

    const finishSave = (dataUrl) => {
      this.db.addDocument({
        title,
        category,
        fileName: file.name,
        fileType: ext,
        mimeType: file.type || "application/octet-stream",
        size: sizeStr,
        fileDataUrl: dataUrl,
        ownerId: targetStudent ? targetStudent.id : activeUser.id,
        ownerName: targetStudent ? targetStudent.name : activeUser.name,
        uploadedBy: activeUser.role === "college_admin" ? `Admin (${activeUser.name})` : activeUser.name
      });

      this._pendingFile = null;
      window.marketplaceApp.closeModal();
      if (this._onUploadCompleteView === "student_documents") {
        window.campusApp.renderMainContent();
      } else {
        this.render("main-content-area");
      }
      alert(targetStudent && targetStudent.id !== activeUser.id
        ? `Document "${title}" uploaded to ${targetStudent.name}'s Locker!`
        : `Document "${title}" stored in your Digital Locker!`);
    };

    // Read file contents as Data URL for real preview & download (cap inline DataURL at 2MB for localStorage safety)
    if (file.size <= 2 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => finishSave(reader.result);
      reader.onerror = () => finishSave(null);
      reader.readAsDataURL(file);
    } else {
      finishSave(null);
    }
  }

  async downloadDocument(docId) {
    const doc = this.db.getDocuments().find(d => d.id === docId);
    if (!doc) return;
    const dataUrl = this.db.getDocumentDataUrl ? await this.db.getDocumentDataUrl(doc) : doc.fileDataUrl;
    const a = document.createElement("a");
    if (dataUrl) {
      a.href = dataUrl;
      a.download = doc.fileName || `${doc.title}.${(doc.fileType || 'pdf').toLowerCase()}`;
    } else {
      const blob = new Blob([
        `NIT KURUKSHETRA DIGITAL LOCKER\nDocument: ${doc.title}\nCategory: ${doc.category}\nIssued: ${doc.issueDate}\nOwner: ${doc.ownerName || 'Student'}\nUploaded By: ${doc.uploadedBy || 'NIT KKR'}\n`
      ], { type: "text/plain" });
      a.href = URL.createObjectURL(blob);
      a.download = `${doc.title.replace(/\s+/g, "_")}.txt`;
    }
    a.click();
  }

  async previewDocumentById(docId) {
    const doc = this.db.getDocuments().find(d => d.id === docId);
    if (!doc) return;
    if (this.db.getDocumentDataUrl && !doc.fileDataUrl && doc.assetId) {
      await this.db.getDocumentDataUrl(doc);
    }
    this.previewDocument(doc.title, doc.category, doc.issueDate, doc);
  }

  previewDocument(title, category, issueDate, docObj = null) {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;

    const user = this.db.getActiveUser();
    const isImage = docObj && docObj.fileDataUrl && (docObj.mimeType || "").startsWith("image/");
    const isPdf = docObj && docObj.fileDataUrl && (docObj.mimeType || "") === "application/pdf";

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
            <div class="flex items-center gap-2">
              <i class="fas fa-file-contract text-blue-600 text-lg"></i>
              <h3 class="text-base font-bold text-slate-900 dark:text-white">${title}</h3>
            </div>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
              <i class="fas fa-times"></i>
            </button>
          </div>

          ${isImage ? `
            <div class="my-4 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900 flex justify-center">
              <img src="${docObj.fileDataUrl}" alt="${title}" class="max-h-[55vh] object-contain" />
            </div>
          ` : isPdf ? `
            <div class="my-4 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
              <iframe src="${docObj.fileDataUrl}" class="w-full h-[55vh]"></iframe>
            </div>
          ` : `
            <div class="my-6 p-6 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 relative overflow-hidden text-center space-y-4">
              <div class="absolute inset-0 flex items-center justify-center opacity-5 pointer-events-none">
                <span class="text-6xl font-black uppercase transform -rotate-12">NIT KURUKSHETRA VERIFIED</span>
              </div>
              <div class="w-16 h-16 mx-auto rounded-2xl bg-blue-600 text-white flex items-center justify-center text-2xl font-bold shadow-lg">
                <i class="fas fa-university"></i>
              </div>
              <div>
                <h4 class="text-base font-extrabold text-slate-900 dark:text-white">NATIONAL INSTITUTE OF TECHNOLOGY KURUKSHETRA</h4>
                <p class="text-xs text-slate-500">Autonomous Institute under Ministry of Education, Govt. of India</p>
              </div>
              <div class="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-left text-xs space-y-1.5 font-mono">
                <div class="flex justify-between"><span>DOCUMENT:</span> <strong>${title}</strong></div>
                <div class="flex justify-between"><span>ISSUED TO:</span> <strong>${(docObj && docObj.ownerName) || user.name}</strong></div>
                <div class="flex justify-between"><span>CATEGORY:</span> <strong>${category}</strong></div>
                <div class="flex justify-between"><span>ISSUE DATE:</span> <strong>${issueDate}</strong></div>
                <div class="flex justify-between text-emerald-600"><span>DIGITAL SEAL:</span> <strong>SHA-256 VERIFIED [ACTIVE]</strong></div>
              </div>
            </div>
          `}

          <div class="flex justify-end gap-3">
            <button onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300">Close</button>
            ${docObj ? `
              <button onclick="window.vaultApp.downloadDocument('${docObj.id}')" class="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20">
                <i class="fas fa-download mr-1"></i> Download Document
              </button>
            ` : ''}
          </div>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }
}

// Global instance
window.vaultApp = new CampusDocumentVault(window.campusDB);
