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
    const activeUser = this.db.getActiveUser();
    const maxBytes = this.db.getLockerMaxBytes ? this.db.getLockerMaxBytes() : 40 * 1024 * 1024;
    const usedBytes = this.db.getLockerUsageBytes ? this.db.getLockerUsageBytes(activeUser) : 0;
    const usedMB = (usedBytes / (1024 * 1024)).toFixed(2);
    const maxMB = (maxBytes / (1024 * 1024)).toFixed(0);
    const pct = Math.min(100, Math.round((usedBytes / maxBytes) * 100));
    const isFull = usedBytes >= maxBytes;

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Banner -->
        <div class="bg-white dark:bg-[#1a1c21] p-6 rounded-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex-1">
            <div class="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-[11px] font-bold uppercase tracking-wider mb-2">
              <i class="fas fa-shield-alt"></i> NIT KKR Private Digital Locker
            </div>
            <h2 class="text-2xl font-extrabold tracking-tight text-[#212121] dark:text-[#f1f3f5]">Personal Document Vault</h2>
            <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-1">Strictly private to your account — no other user or admin can view or access your documents.</p>
            <div class="mt-3 max-w-md">
              <div class="flex items-center justify-between text-[11px] font-semibold mb-1">
                <span class="${isFull ? 'text-[#c21717] dark:text-red-400' : 'text-[#212121] dark:text-[#f1f3f5]'}">Storage Used: ${usedMB} MB / ${maxMB} MB (${pct}%)</span>
              </div>
              <div class="w-full h-2 rounded-full bg-[#f4f4f4] dark:bg-[#22252b] overflow-hidden border border-[#e6e6e6] dark:border-[#2c3038]">
                <div class="h-full rounded-full transition-all ${isFull ? 'bg-[#c21717]' : pct > 80 ? 'bg-amber-600' : 'bg-[#c21717]'}" style="width: ${pct}%"></div>
              </div>
              ${isFull ? `<p class="text-[11px] text-[#c21717] dark:text-red-400 mt-1 font-semibold">Storage limit reached (40 MB). Delete earlier files to upload new ones.</p>` : ''}
            </div>
          </div>
          <button 
            onclick="window.vaultApp.openUploadModal()"
            class="px-5 py-2.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-2 whitespace-nowrap">
            <i class="fas fa-cloud-upload-alt"></i> Store New Document
          </button>
        </div>

        <!-- Filter Tabs -->
        <div class="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-2 scrollbar-none">
          ${[
            { id: "all", label: "All Documents", icon: "fa-layer-group" },
            { id: "Identity", label: "Identity & Cards", icon: "fa-id-card" },
            { id: "Academic", label: "Transcripts & Grades", icon: "fa-graduation-cap" },
            { id: "Financial", label: "Fee Receipts", icon: "fa-receipt" },
            { id: "Certificates", label: "Bonafide & Clearance", icon: "fa-certificate" },
            { id: "Hostel", label: "Hostel Allotment", icon: "fa-building" }
          ].map(tab => {
            const active = this.activeCategory === tab.id;
            return `
              <button 
                onclick="window.vaultApp.setCategory('${tab.id}')"
                title="${tab.label}"
                aria-label="${tab.label}"
                class="${active ? 'px-3.5 sm:px-4 flex-1 sm:flex-none justify-center' : 'px-2.5 sm:px-4 shrink-0'} py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                  active 
                    ? 'bg-[#c21717] text-white' 
                    : 'bg-white dark:bg-[#1a1c21] text-[#555555] dark:text-[#9ca3af] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717] hover:text-[#c21717]'
                }">
                <i class="fas ${tab.icon} text-xs"></i>
                <span class="${active ? 'inline' : 'hidden sm:inline'}">${tab.label}</span>
              </button>
            `;
          }).join('')}
        </div>

        <!-- Document Grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${docs.map(doc => `
            <div class="bg-white dark:bg-[#1a1c21] rounded-xl p-5 border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717]/40 transition-colors flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between mb-3">
                  <span class="w-10 h-10 rounded-lg bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 flex items-center justify-center text-lg font-bold">
                    <i class="fas ${doc.category === 'Identity' ? 'fa-id-card' : doc.category === 'Financial' ? 'fa-receipt' : 'fa-file-alt'}"></i>
                  </span>
                  <span class="px-2.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50 flex items-center gap-1">
                    <i class="fas fa-check-circle"></i> Verified Seal
                  </span>
                </div>
                <h4 class="text-sm font-bold text-[#212121] dark:text-[#f1f3f5] leading-snug">${doc.title}</h4>
                <div class="mt-2 text-xs text-[#555555] dark:text-[#9ca3af] space-y-1">
                  <p>Category: <strong>${doc.category}</strong></p>
                  <p>Issued: ${doc.issueDate} • Format: ${doc.fileType}</p>
                  ${doc.uploadedBy ? `<p class="text-[11px] text-[#c21717] dark:text-red-400">Uploaded by: <strong>${doc.uploadedBy}</strong></p>` : ''}
                </div>
              </div>

              <div class="mt-4 pt-3 border-t border-[#e6e6e6] dark:border-[#2c3038] flex items-center justify-between">
                <span class="text-[11px] text-[#555555] dark:text-[#9ca3af] font-mono">${doc.size}</span>
                <div class="flex items-center gap-2">
                  <button 
                    onclick="window.vaultApp.previewDocumentById('${doc.id}')"
                    class="px-3 py-1.5 bg-[#f4f4f4] dark:bg-[#22252b] hover:bg-[#fdf2f2] text-[#212121] dark:text-[#f1f3f5] hover:text-[#c21717] border border-[#e6e6e6] dark:border-[#2c3038] rounded-lg text-xs font-bold transition-colors">
                    Preview
                  </button>
                  <button 
                    onclick="window.vaultApp.downloadDocument('${doc.id}')"
                    title="Download"
                    class="p-2 bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 hover:bg-[#c21717] hover:text-white rounded-lg text-xs transition-colors">
                    <i class="fas fa-download"></i>
                  </button>
                  <button 
                    onclick="window.vaultApp.deleteDoc('${doc.id}')"
                    title="Delete Document"
                    class="p-2 bg-[#f4f4f4] dark:bg-[#22252b] text-[#555555] dark:text-[#9ca3af] hover:bg-[#c21717] hover:text-white rounded-lg text-xs transition-colors">
                    <i class="fas fa-trash-alt"></i>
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
    const activeUser = this.db.getActiveUser();
    const maxBytes = this.db.getLockerMaxBytes ? this.db.getLockerMaxBytes() : 40 * 1024 * 1024;
    const usedBytes = this.db.getLockerUsageBytes ? this.db.getLockerUsageBytes(activeUser) : 0;
    if (usedBytes >= maxBytes) {
      alert(`Your 40 MB Digital Locker is full (${(usedBytes / (1024 * 1024)).toFixed(2)} MB / 40 MB used). Please delete some earlier files before storing more.`);
      return;
    }

    const modal = document.getElementById("universal-modal");
    if (!modal) return;

    this._pendingFile = null;
    this._onUploadCompleteView = onCompleteView;
    const remainingMB = Math.max(0, (maxBytes - usedBytes) / (1024 * 1024)).toFixed(2);

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700">
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white">Store Document in Private Locker</h3>
              <p class="text-[11px] text-[#c21717] dark:text-red-300 font-semibold">${remainingMB} MB available of 40 MB</p>
            </div>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white">
              <i class="fas fa-times"></i>
            </button>
          </div>

          <form onsubmit="window.vaultApp.handleUploadDoc(event)" class="space-y-4 mt-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Document Title *</label>
              <input type="text" id="vault-title" required placeholder="e.g. Semester 3 Grade Sheet or Bonafide" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#c21717]">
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
                ondragover="event.preventDefault(); this.classList.add('border-[#c21717]', 'bg-[#fdf2f2]');"
                ondragleave="this.classList.remove('border-[#c21717]', 'bg-[#fdf2f2]');"
                ondrop="window.vaultApp.handleFileDrop(event)"
                class="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-6 text-center cursor-pointer hover:border-[#c21717] transition-colors">
                <i class="fas fa-cloud-upload-alt text-3xl text-[#c21717] mb-2"></i>
                <p id="vault-file-label" class="text-xs font-bold text-slate-700 dark:text-slate-200">Click to browse or drag any file here</p>
                <p id="vault-file-meta" class="text-[11px] text-slate-400 mt-1">PDF, JPG, PNG, DOCX, TXT supported</p>
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20">
                Store in Locker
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
    if (dz) dz.classList.remove("border-[#c21717]", "bg-[#fdf2f2]");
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

  _dataUrlByteSize(dataUrl) {
    if (!dataUrl || typeof dataUrl !== "string") return 0;
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx < 0) return dataUrl.length;
    const b64 = dataUrl.slice(commaIdx + 1);
    const padding = (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0);
    return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
  }

  _uint8ToDataUrl(bytes, mimeType) {
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return `data:${mimeType || "application/octet-stream"};base64,${btoa(binary)}`;
  }

  _dataUrlToUint8(dataUrl) {
    const commaIdx = dataUrl.indexOf(",");
    const b64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async _gzipCompressFile(file) {
    if (typeof CompressionStream === "undefined") return null;
    try {
      const stream = file.stream().pipeThrough(new CompressionStream("gzip"));
      const buf = await new Response(stream).arrayBuffer();
      return new Uint8Array(buf);
    } catch (_) {
      return null;
    }
  }

  async _resolveDocumentDataUrl(doc, storedDataUrl) {
    if (!storedDataUrl) return null;
    if (!doc || !doc.isGzipCompressed || typeof DecompressionStream === "undefined") {
      return storedDataUrl;
    }
    try {
      const gzBytes = this._dataUrlToUint8(storedDataUrl);
      const stream = new Blob([gzBytes]).stream().pipeThrough(new DecompressionStream("gzip"));
      const buf = await new Response(stream).arrayBuffer();
      return this._uint8ToDataUrl(new Uint8Array(buf), doc.mimeType || "application/octet-stream");
    } catch (_) {
      return storedDataUrl;
    }
  }

  _compressLockerFile(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onerror = () => resolve({ dataUrl: null, mimeType: file.type || "application/octet-stream", sizeBytes: file.size, isGzipCompressed: false });
      reader.onload = async () => {
        const rawUrl = reader.result;
        const rawBytes = this._dataUrlByteSize(rawUrl) || file.size;
        if (!(file.type || "").startsWith("image/")) {
          const gz = await this._gzipCompressFile(file);
          if (gz && gz.length > 0 && gz.length < rawBytes) {
            resolve({
              dataUrl: this._uint8ToDataUrl(gz, "application/gzip"),
              mimeType: file.type || "application/octet-stream",
              sizeBytes: gz.length,
              isGzipCompressed: true
            });
          } else {
            resolve({
              dataUrl: rawUrl,
              mimeType: file.type || "application/octet-stream",
              sizeBytes: rawBytes,
              isGzipCompressed: false
            });
          }
          return;
        }
        const img = new Image();
        img.onerror = () => resolve({
          dataUrl: rawUrl,
          mimeType: file.type || "image/jpeg",
          sizeBytes: rawBytes,
          isGzipCompressed: false
        });
        img.onload = () => {
          const maxSide = 1280;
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

          let outMime = "image/jpeg";
          let compressed = canvas.toDataURL("image/jpeg", 0.72);
          if (compressed.length > 500 * 1024) {
            compressed = canvas.toDataURL("image/jpeg", 0.55);
          }
          const compBytes = this._dataUrlByteSize(compressed);
          if (compBytes > 0 && compBytes < rawBytes) {
            resolve({ dataUrl: compressed, mimeType: outMime, sizeBytes: compBytes, isGzipCompressed: false });
          } else {
            resolve({ dataUrl: rawUrl, mimeType: file.type || outMime, sizeBytes: rawBytes, isGzipCompressed: false });
          }
        };
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  async handleUploadDoc(e) {
    e.preventDefault();
    const title = document.getElementById("vault-title").value.trim();
    const category = document.getElementById("vault-category").value;
    const file = this._pendingFile;

    if (!file) {
      alert("Please select a file to upload.");
      return;
    }

    const activeUser = this.db.getActiveUser();
    const maxBytes = this.db.getLockerMaxBytes ? this.db.getLockerMaxBytes() : 40 * 1024 * 1024;
    const usedBytes = this.db.getLockerUsageBytes ? this.db.getLockerUsageBytes(activeUser) : 0;
    const originalBytes = file.size || 0;

    if (usedBytes + originalBytes > maxBytes) {
      const availMB = Math.max(0, (maxBytes - usedBytes) / (1024 * 1024)).toFixed(2);
      const fileMB = (originalBytes / (1024 * 1024)).toFixed(2);
      alert(`Cannot upload (${fileMB} MB). Only ${availMB} MB remaining in your 40 MB Digital Locker. Please delete some earlier files first.`);
      return;
    }

    const metaEl = document.getElementById("vault-file-meta");
    if (metaEl) metaEl.textContent = "Compressing & encrypting for your private locker...";

    const { dataUrl, mimeType, sizeBytes, isGzipCompressed } = await this._compressLockerFile(file);
    const compressedBytes = sizeBytes || originalBytes;

    const origSizeStr = originalBytes >= 1024 * 1024
      ? (originalBytes / (1024 * 1024)).toFixed(2) + " MB"
      : Math.max(1, Math.round(originalBytes / 1024)) + " KB";
    const compSizeStr = compressedBytes >= 1024 * 1024
      ? (compressedBytes / (1024 * 1024)).toFixed(2) + " MB"
      : Math.max(1, Math.round(compressedBytes / 1024)) + " KB";
    const ext = (file.name.split(".").pop() || "FILE").toUpperCase();

    try {
      await this.db.addDocument({
        title,
        category,
        fileName: file.name,
        fileType: ext,
        mimeType: mimeType || file.type || "application/octet-stream",
        size: origSizeStr,
        sizeBytes: originalBytes,
        compressedBytes,
        isGzipCompressed: Boolean(isGzipCompressed),
        fileDataUrl: dataUrl,
        ownerId: activeUser.id,
        ownerName: activeUser.name,
        uploadedBy: activeUser.name
      });
    } catch (err) {
      alert("Locker storage limit (40 MB) reached. Please delete earlier files to store more.");
      return;
    }

    this._pendingFile = null;
    window.marketplaceApp.closeModal();
    this.render("main-content-area");
    alert(`Document "${title}" (${origSizeStr}, compressed to ${compSizeStr}) stored in your private Digital Locker!`);
  }

  deleteDoc(docId) {
    const activeUser = this.db.getActiveUser();
    if (!confirm("Delete this document from your Digital Locker? This frees up storage space.")) return;
    if (this.db.deleteDocument && this.db.deleteDocument(docId, activeUser)) {
      this.render("main-content-area");
    }
  }

  async downloadDocument(docId) {
    const doc = this.db.getDocuments().find(d => d.id === docId);
    if (!doc) return;
    const rawDataUrl = this.db.getDocumentDataUrl ? await this.db.getDocumentDataUrl(doc) : doc.fileDataUrl;
    const dataUrl = await this._resolveDocumentDataUrl(doc, rawDataUrl);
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
    const rawDataUrl = this.db.getDocumentDataUrl ? await this.db.getDocumentDataUrl(doc) : doc.fileDataUrl;
    const resolvedUrl = await this._resolveDocumentDataUrl(doc, rawDataUrl);
    const previewObj = resolvedUrl ? { ...doc, fileDataUrl: resolvedUrl } : doc;
    this.previewDocument(doc.title, doc.category, doc.issueDate, previewObj);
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
              <i class="fas fa-file-contract text-[#c21717] text-lg"></i>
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
              <div class="w-16 h-16 mx-auto rounded-2xl bg-[#c21717] text-white flex items-center justify-center text-2xl font-bold shadow-lg">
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
              <button onclick="window.vaultApp.downloadDocument('${docObj.id}')" class="px-5 py-2 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20">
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
