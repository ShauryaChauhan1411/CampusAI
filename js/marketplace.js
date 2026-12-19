/**
 * Campus Marketplace Module (6 Integrated Modes: Buy, Sell, Borrow, Lend, Lost, Found)
 * Exclusively accessible to students.
 * Chat is 100% human-to-human:
 * - NO AI auto-replies!
 * - Displays "Waiting for seller/buyer to respond" after sending.
 * - Messages persist in database so switching persona allows the other person to respond.
 */

class CampusMarketplace {
  constructor(db, ai) {
    this.db = db;
    this.ai = ai;
    this.activeFilter = "all";
    this.activeSearch = "";
    this.activeChatConvKey = null;
    this.activeChatPartner = null;
    this.activeChatItemTitle = null;

    this.db.subscribe("data_updated", () => {
      if (this.activeChatConvKey) {
        const container = document.getElementById("chat-messages-container");
        const currentUser = this.db.getActiveUser();
        if (container && currentUser) {
          const msgs = (this.db.data.marketplaceChats || {})[this.activeChatConvKey] || [];
          container.innerHTML = this.renderConversationMessages(msgs, currentUser.name);
          container.scrollTop = container.scrollHeight;
        }
      }
    });
  }

  render(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const items = this.getFilteredItems();

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Top Banner -->
        <div class="bg-white dark:bg-[#1a1c21] rounded-xl p-6 border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717]">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div class="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-[11px] font-bold uppercase tracking-wider mb-2">
                <i class="fas fa-store"></i> Student Peer Exchange
              </div>
              <h2 class="text-2xl font-extrabold tracking-tight text-[#212121] dark:text-[#f1f3f5]">Campus Marketplace & Lost/Found</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2.5">
              ${(this.db.getActiveUser() && this.db.getActiveUser().role === "college_admin") ? `
                <button onclick="window.marketplaceApp.openAdminHistoryModal()" class="px-4 py-2 bg-[#c21717] hover:bg-[#a41515] text-white rounded-lg font-bold transition-colors flex items-center gap-2 text-xs sm:text-sm">
                  <i class="fas fa-history"></i> 7-Day Listing History
                </button>
              ` : `
                <button onclick="window.marketplaceApp.openInboxModal()" class="px-4 py-2 bg-[#f4f4f4] dark:bg-[#22252b] hover:border-[#c21717] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038] rounded-lg font-bold transition-colors flex items-center gap-2 text-xs sm:text-sm">
                  <i class="fas fa-inbox text-[#c21717] dark:text-red-400"></i> My Chats (${this.getUserThreads().length})
                </button>
                <button onclick="window.marketplaceApp.openCreateModal()" class="px-4 py-2 bg-[#c21717] hover:bg-[#a41515] text-white rounded-lg font-bold transition-colors flex items-center gap-2 text-xs sm:text-sm">
                  <i class="fas fa-plus-circle"></i> Post New Listing
                </button>
              `}
            </div>
          </div>
        </div>

        <!-- 6-Mode Filter Tabs & Search Bar -->
        <div class="bg-white dark:bg-[#1a1c21] rounded-xl p-4 border border-[#e6e6e6] dark:border-[#2c3038] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <!-- 6 Modes Pill Selector -->
          <div class="flex items-center gap-1.5 overflow-x-auto pb-2 lg:pb-0 scrollbar-none">
            ${[
              { id: "all", label: "All Items", icon: "fa-border-all", count: this.db.getMarketplace("all").length },
              { id: "Buy", label: "Buy Requests", icon: "fa-shopping-cart", color: "text-[#c21717]", count: this.db.getMarketplace("Buy").length },
              { id: "Sell", label: "For Sale", icon: "fa-tag", color: "text-emerald-600", count: this.db.getMarketplace("Sell").length },
              { id: "Borrow", label: "Borrow", icon: "fa-hand-holding", color: "text-[#c21717]", count: this.db.getMarketplace("Borrow").length },
              { id: "Lend", label: "Lend Free", icon: "fa-hands-helping", color: "text-[#c21717]", count: this.db.getMarketplace("Lend").length },
              { id: "Lost", label: "Lost Items", icon: "fa-question-circle", color: "text-amber-600", count: this.db.getMarketplace("Lost").length },
              { id: "Found", label: "Found Items", icon: "fa-check-circle", color: "text-teal-600", count: this.db.getMarketplace("Found").length }
            ].map(tab => {
              const active = this.activeFilter.toLowerCase() === tab.id.toLowerCase();
              return `
                <button onclick="window.marketplaceApp.setFilter('${tab.id}')" title="${tab.label}" aria-label="${tab.label}" class="${active ? 'px-3.5 flex-1 sm:flex-none justify-center' : 'px-2.5 sm:px-3.5 shrink-0'} py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 sm:gap-2 ${
                  active 
                    ? 'bg-[#c21717] text-white shadow-md shadow-blue-500/20' 
                    : 'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }">
                  <i class="fas ${tab.icon} ${active ? 'text-white' : tab.color || ''}"></i>
                  <span class="${active ? 'inline' : 'hidden sm:inline'}">${tab.label}</span>
                  <span class="${active ? 'inline-block' : 'hidden sm:inline-block'} px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-600 text-slate-600 dark:text-slate-300'} font-semibold">${tab.count}</span>
                </button>
              `;
            }).join('')}
          </div>

          <!-- AI Search Bar -->
          <div class="relative w-full lg:w-72">
            <i class="fas fa-search absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
            <input 
              type="text" 
              placeholder="Search: 'cycle', 'drafter', 'watch'..." 
              value="${this.activeSearch}"
              oninput="window.marketplaceApp.setSearch(this.value)"
              class="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#c21717]"
            />
          </div>
        </div>

        <!-- Marketplace Cards Grid -->
        <div id="marketplace-cards-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          ${this.renderCardsGridHTML(items)}
        </div>

        ${this.db._hasMoreMarketplace !== false && items.length >= 20 ? `
          <div class="flex justify-center pt-2">
            <button onclick="window.marketplaceApp.loadMore()" class="px-5 py-2.5 bg-white dark:bg-[#1a1c21] border border-[#e6e6e6] dark:border-[#2c3038] hover:border-[#c21717] text-[#212121] dark:text-[#f1f3f5] rounded-lg text-xs font-bold transition-colors">
              <i class="fas fa-chevron-down mr-1.5 text-[#c21717]"></i> Load More Listings (20)
            </button>
          </div>
        ` : ''}
      </div>
    `;
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  }

  async loadMore() {
    if (this.db.loadMoreMarketplaceItems) {
      await this.db.loadMoreMarketplaceItems();
      this.render("main-content-area");
    }
  }

  renderItemCard(item) {
    const badgeColors = {
      "Buy": "bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 border-[#c21717]/30",
      "Sell": "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border-emerald-200",
      "Borrow": "bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 border-[#c21717]/30",
      "Lend": "bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 border-[#c21717]/30",
      "Lost": "bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 border-amber-200",
      "Found": "bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 border-teal-200"
    };

    const currentUser = this.db.getActiveUser();
    const isAdmin = Boolean(currentUser && currentUser.role === "college_admin");
    return `
      <div ${isAdmin ? `onclick="window.marketplaceApp.openAdminItemInfoModal('${item.id}')"` : ''} class="bg-white dark:bg-slate-800 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col group ${isAdmin ? 'cursor-pointer hover:border-[#c21717]' : ''}">
        <!-- Image & Mode Tag -->
        <div onclick="event.stopPropagation(); window.marketplaceApp.openImageViewerModal('${item.id}')" title="Click to view full image" class="relative h-44 overflow-hidden bg-slate-100 dark:bg-slate-900 cursor-pointer">
          <img 
            src="${(item.image && item.image !== '__asset__') ? item.image : 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=500&auto=format&fit=crop&q=80'}" 
            alt="${item.title}" 
            class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            onerror="this.src='https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=500&auto=format&fit=crop&q=80'"
          />
          ${Array.isArray(item.images) && item.images.length > 1 ? `
            <span class="absolute bottom-3 left-3 px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-bold">
              <i class="fas fa-images mr-1"></i>${item.images.length} Photos
            </span>
          ` : ''}
          <div class="absolute top-3 left-3 flex gap-2">
            <span class="px-2.5 py-1 rounded-lg text-xs font-extrabold uppercase tracking-wide border shadow-sm ${badgeColors[item.mode] || 'bg-slate-100 text-slate-700'}">
              ${item.mode}
            </span>
            <span class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-black/60 backdrop-blur-md text-white">
              ${item.category}
            </span>
          </div>
          <div class="absolute bottom-3 right-3">
            <span class="px-3 py-1.5 rounded-xl font-black text-sm bg-[#c21717] text-white shadow-lg">
              ${item.price}
            </span>
          </div>
        </div>

        <!-- Content -->
        <div class="p-5 flex-1 flex flex-col justify-between space-y-4">
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white line-clamp-1 group-hover:text-[#a41515] transition-colors">
              ${item.title}
            </h3>
            <p class="text-[11px] text-slate-400 dark:text-slate-400 mt-1 flex items-center gap-1.5">
              <i class="fas fa-calendar-alt text-[#c21717]/80"></i>
              <span>${this._formatLiveDateTime(item.createdAtMs, item.date || "Just now")}</span>
            </p>
            
            <p class="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mt-2 leading-relaxed">
              ${item.description}
            </p>

            ${item.timings ? `
              <div class="mt-3 text-xs bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-300 flex items-center gap-2">
                <i class="fas fa-clock text-[#c21717]"></i>
                <span class="truncate"><strong>Timings:</strong> ${item.timings}</span>
              </div>
            ` : ''}
          </div>

          <!-- Seller Details & Action Buttons -->
          <div class="pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between gap-3">
            <div class="text-xs truncate">
              <p class="font-bold text-slate-800 dark:text-slate-200 truncate">${item.sellerName}</p>
              <p class="text-[11px] text-slate-400 truncate">${item.sellerHostel || 'Campus'}</p>
            </div>

            <!-- Built-in Peer Chat, Call & Owner Delete Trigger -->
            <div class="flex items-center gap-1.5 shrink-0">
              ${(() => {
                const currentUser = this.db.getActiveUser();
                const isAdmin = Boolean(currentUser && currentUser.role === "college_admin");
                if (isAdmin) {
                  return `
                    <button 
                      onclick="event.stopPropagation(); window.marketplaceApp.deleteListing('${item.id}')" 
                      title="Delete listing as Admin"
                      class="p-2.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1">
                      <i class="fas fa-trash-alt"></i> Delete
                    </button>
                  `;
                }
                const isOwnListing = this.db.isMarketplaceItemOwner
                  ? this.db.isMarketplaceItemOwner(item, currentUser)
                  : Boolean(currentUser && item.sellerName && item.sellerName.toLowerCase() === currentUser.name.toLowerCase());
                if (isOwnListing) {
                  const itemThreads = this.getUserThreads(item.id);
                  return `
                    <button 
                      onclick="window.marketplaceApp.openInboxModal('${item.id}')" 
                      title="View messages from interested students"
                      class="p-2.5 bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 hover:bg-[#a41515] hover:text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1">
                      <i class="fas fa-inbox"></i> Chats (${itemThreads.length})
                    </button>
                    <button 
                      onclick="window.marketplaceApp.deleteListing('${item.id}')" 
                      title="Delete your listing"
                      class="p-2.5 bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1">
                      <i class="fas fa-trash-alt"></i> Delete
                    </button>
                  `;
                }
                return `
                  <button 
                    onclick="window.marketplaceApp.openChatForItem('${item.id}')" 
                    title="Chat with ${item.sellerName}"
                    class="p-2.5 bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 hover:bg-[#a41515] hover:text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1">
                    <i class="fas fa-comment-dots"></i> Chat
                  </button>
                  <button 
                    onclick="window.marketplaceApp.requestCallFromCard('${item.id}')" 
                    title="Request Call with ${item.sellerName}"
                    class="p-2.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1">
                    <i class="fas fa-phone-alt"></i> Request Call
                  </button>
                  <button
                    onclick="event.stopPropagation(); window.campusApp.openReportModal({ source: 'Marketplace', targetType: 'listing', targetId: '${item.id}', targetTitle: '${String(item.title || '').replace(/'/g, "\\'")}', reportedUserId: '${item.sellerId || ''}', reportedUserName: '${String(item.sellerName || '').replace(/'/g, "\\'")}', reportedUserEmail: '${String(item.sellerEmail || '').replace(/'/g, "\\'")}' })"
                    title="Report listing / user"
                    class="p-2.5 bg-slate-100 dark:bg-slate-700/70 text-slate-600 dark:text-slate-300 hover:bg-rose-600 hover:text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1">
                    <i class="fas fa-flag"></i>
                  </button>
                `;
              })()}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  getFilteredItems() {
    let items = this.db.getMarketplace(this.activeFilter);
    if (this.activeSearch) {
      items = this.ai.matchMarketplaceQuery(this.activeSearch);
      if (this.activeFilter !== "all") {
        items = items.filter(i => i.mode.toLowerCase() === this.activeFilter.toLowerCase());
      }
    }
    return items;
  }

  renderCardsGridHTML(items) {
    if (!items || items.length === 0) {
      return `
        <div class="col-span-full py-16 text-center bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700">
          <i class="fas fa-search text-slate-300 text-4xl mb-3"></i>
          <h4 class="text-base font-bold text-slate-700 dark:text-slate-200">No items found matching criteria</h4>
          <p class="text-xs text-slate-500 mt-1">Try another keyword or switch category filters.</p>
        </div>
      `;
    }
    return items.map(item => this.renderItemCard(item)).join('');
  }

  setFilter(mode) {
    this.activeFilter = mode;
    this.render("main-content-area");
  }

  setSearch(query) {
    this.activeSearch = query;
    const grid = document.getElementById("marketplace-cards-grid");
    if (grid) {
      grid.innerHTML = this.renderCardsGridHTML(this.getFilteredItems());
    } else {
      this.render("main-content-area");
    }
  }

  // Create Listing Modal
  openCreateModal() {
    const activeUser = this.db.getActiveUser();
    if (this.db.isUserPostingTimedOut) {
      const tStatus = this.db.isUserPostingTimedOut(activeUser);
      if (tStatus.timedOut) {
        alert(`Attention! Permission to post a new listing in the marketplace and community complaints blocked! (${tStatus.remainingText} remaining)`);
        return;
      }
    }
    const modal = document.getElementById("universal-modal");
    if (!modal) return;
    this._pendingListingImages = [];

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
            <div class="flex items-center gap-2">
              <span class="w-8 h-8 rounded-xl bg-[#fdf2f2] text-[#c21717] flex items-center justify-center font-bold">
                <i class="fas fa-plus"></i>
              </span>
              <h3 class="text-lg font-bold text-slate-900 dark:text-white">Create Campus Listing</h3>
            </div>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white text-lg">
              <i class="fas fa-times"></i>
            </button>
          </div>

          <form id="create-listing-form" onsubmit="window.marketplaceApp.handleCreateListing(event)" class="space-y-4 mt-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Requirement Mode (6 Options)</label>
              <div class="grid grid-cols-3 sm:grid-cols-6 gap-2">
                ${["Buy", "Sell", "Borrow", "Lend", "Lost", "Found"].map(m => `
                  <label class="cursor-pointer">
                    <input type="radio" name="listing_mode" value="${m}" ${m === 'Sell' ? 'checked' : ''} onchange="window.marketplaceApp.updateImageRequirement()" class="peer sr-only">
                    <div class="text-center py-2 px-1 rounded-xl border border-slate-200 dark:border-slate-700 peer-checked:bg-[#c21717] peer-checked:text-white peer-checked:border-[#c21717] text-xs font-bold transition-all">
                      ${m}
                    </div>
                  </label>
                `).join('')}
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Item Title / Requirement</label>
              <input type="text" id="listing-title" required placeholder="e.g. Hero Sprint 21 Gear Cycle or Mini-Drafter" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-[#c21717] focus:outline-none">
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Category</label>
                <select id="listing-category" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
                  <option value="Bicycle & Mobility">Bicycle & Mobility</option>
                  <option value="Academic Stationery">Academic Stationery</option>
                  <option value="Engineering Tools">Engineering Tools</option>
                  <option value="Hostel Appliances">Hostel Appliances</option>
                  <option value="Electronics">Electronics</option>
                  <option value="Books & Notes">Books & Notes</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Condition</label>
                <select id="listing-condition" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
                  <option value="Like New (Flawless)">Like New (Flawless)</option>
                  <option value="Good (Smooth Working)">Good (Smooth Working)</option>
                  <option value="Fair / Functional">Fair / Functional</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Expected Price / Deposit (or Free)</label>
              <input type="text" id="listing-price" required placeholder="e.g. ₹2,400 or 'Free Borrow'" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Available Timings (For Borrow / Lend / Pickup)</label>
              <input type="text" id="listing-timings" placeholder="e.g. Return by 6:00 PM today, or Available 5 PM - 8 PM" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Description</label>
              <textarea id="listing-desc" rows="3" required placeholder="Give product details, inclusions, and hostel location..." class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"></textarea>
            </div>

            <div>
              <label id="listing-image-label" class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Upload Item Image <span class="text-rose-600">* (Required for Sell / Lend / Found)</span>
              </label>
              <div class="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700">
                <img id="listing-image-preview" src="" alt="Preview" class="hidden w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0" />
                <div class="flex-1 space-y-1">
                  <label class="inline-flex items-center gap-2 px-4 py-2 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold cursor-pointer">
                    <i class="fas fa-upload"></i> Choose Image(s) (Max 2)
                    <input type="file" id="listing-image-file" accept="image/*" multiple class="hidden" onchange="window.marketplaceApp.handleListingImageUpload(this)">
                  </label>
                  <p id="listing-image-filename" class="text-[11px] text-slate-500">No file chosen yet (Up to 2 images • Max 8 MB each)</p>
                </div>
              </div>
              <input type="hidden" id="listing-image-data" value="">
              <p id="listing-image-error" class="hidden text-xs font-bold text-rose-600 mt-1.5"></p>
            </div>

            <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button type="button" onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl">Cancel</button>
              <button type="submit" class="px-6 py-2.5 bg-[#c21717] hover:bg-[#a41515] text-white text-xs font-bold rounded-xl shadow-lg shadow-blue-500/20">Publish Listing</button>
            </div>
          </form>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  updateImageRequirement() {
    const checked = document.querySelector('input[name="listing_mode"]:checked');
    const mode = checked ? checked.value : "Sell";
    const lbl = document.getElementById("listing-image-label");
    const err = document.getElementById("listing-image-error");
    if (err) err.classList.add("hidden");
    if (!lbl) return;
    if (mode === "Sell" || mode === "Lend" || mode === "Found") {
      lbl.innerHTML = `Upload Item Image <span class="text-rose-600">* (Mandatory for ${mode})</span>`;
    } else {
      lbl.innerHTML = `Upload Item Image <span class="text-slate-400 font-semibold">(Optional for ${mode})</span>`;
    }
  }

  handleListingImageUpload(input) {
    const files = input && input.files ? Array.from(input.files) : [];
    if (!files.length) return;
    const fnameEl = document.getElementById("listing-image-filename");
    const err = document.getElementById("listing-image-error");
    if (files.length > 2) {
      if (err) {
        err.textContent = "You can upload a maximum of 2 images per listing.";
        err.classList.remove("hidden");
      }
      input.value = "";
      return;
    }
    for (const f of files) {
      if (f.size > 8 * 1024 * 1024) {
        if (err) {
          err.textContent = `Image "${f.name}" is ${(f.size / (1024 * 1024)).toFixed(1)} MB. Maximum allowed size is 8 MB.`;
          err.classList.remove("hidden");
        }
        if (fnameEl) fnameEl.textContent = "Max 8 MB per listing image";
        input.value = "";
        return;
      }
    }
    if (fnameEl) fnameEl.textContent = `Processing ${files.length} image(s)...`;
    if (err) err.classList.add("hidden");
    this._pendingListingImages = [];

    files.slice(0, 2).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const maxSide = 480;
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

          let compressed = canvas.toDataURL("image/webp", 0.58);
          if (!compressed.startsWith("data:image/webp")) {
            compressed = canvas.toDataURL("image/jpeg", 0.55);
          }
          const mime = compressed.startsWith("data:image/webp") ? "image/webp" : "image/jpeg";
          for (const q of [0.45, 0.35, 0.28]) {
            if (compressed.length <= 60000) break;
            compressed = canvas.toDataURL(mime, q);
          }

          this._pendingListingImages.push(compressed);
          const hidden = document.getElementById("listing-image-data");
          const preview = document.getElementById("listing-image-preview");
          if (hidden) hidden.value = this._pendingListingImages[0] || "";
          if (preview && this._pendingListingImages[0]) {
            preview.src = this._pendingListingImages[0];
            preview.classList.remove("hidden");
          }
          if (fnameEl) fnameEl.textContent = `${this._pendingListingImages.length} image(s) ready (compressed)`;
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async handleCreateListing(e) {
    e.preventDefault();
    const activeUser = this.db.getActiveUser();
    if (this.db.isUserPostingTimedOut) {
      const tStatus = this.db.isUserPostingTimedOut(activeUser);
      if (tStatus.timedOut) {
        alert(`Attention! Permission to post a new listing in the marketplace and community complaints blocked! (${tStatus.remainingText} remaining)`);
        this.closeModal();
        return;
      }
    }
    const mode = document.querySelector('input[name="listing_mode"]:checked').value;
    const title = document.getElementById("listing-title").value;
    const category = document.getElementById("listing-category").value;
    const condition = document.getElementById("listing-condition").value;
    const price = document.getElementById("listing-price").value;
    const timings = document.getElementById("listing-timings").value;
    const description = document.getElementById("listing-desc").value;
    const uploadedImage = (document.getElementById("listing-image-data") || {}).value || "";

    const requiresImage = mode === "Sell" || mode === "Lend" || mode === "Found";
    if (requiresImage && !uploadedImage) {
      const err = document.getElementById("listing-image-error");
      if (err) {
        err.textContent = `Please select and upload an image file (mandatory for ${mode} listings).`;
        err.classList.remove("hidden");
      }
      return;
    }

    const submitBtn = e.target && e.target.querySelector ? e.target.querySelector('button[type="submit"]') : null;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Publishing...";
    }

    const image = uploadedImage || "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=500&auto=format&fit=crop&q=80";
    const images = (Array.isArray(this._pendingListingImages) && this._pendingListingImages.length > 0)
      ? [...this._pendingListingImages]
      : [image];

    const created = await this.db.addMarketplaceItem({
      mode,
      title,
      category,
      condition,
      price,
      timings,
      description,
      image: images[0],
      images,
      sellerId: activeUser.id,
      sellerEmail: activeUser.email || "",
      sellerName: activeUser.name,
      sellerRoll: activeUser.rollNo || "NITKKR",
      sellerHostel: activeUser.hostel || "Campus",
      sellerPhone: activeUser.phone || "+91 98765 43210"
    });

    this.closeModal();
    this.render("main-content-area");
    if (created && created._cloudSaved === false) {
      alert("Note: Could not sync this listing to Firebase Cloud (your Firebase Auth session may have expired). Please Logout and Sign In again to enable cloud saving.");
    }
  }

  async deleteListing(itemId) {
    const item = this.db.getMarketplace("all").find(i => i.id === itemId);
    if (!item) return;
    const currentUser = this.db.getActiveUser();
    const isOwner = this.db.isMarketplaceItemOwner
      ? this.db.isMarketplaceItemOwner(item, currentUser)
      : Boolean(currentUser && item.sellerName && item.sellerName.toLowerCase() === currentUser.name.toLowerCase());
    const isAdmin = Boolean(currentUser && currentUser.role === "college_admin");
    if (!isOwner && !isAdmin) {
      alert("Only the person who added this listing or College Admin can delete it.");
      return;
    }
    if (!confirm(`Delete "${item.title}" from the Marketplace? This will remove it permanently.`)) {
      return;
    }
    const res = await this.db.deleteMarketplaceItem(itemId);
    if (!res.ok) {
      alert(res.error || "Could not delete listing.");
      return;
    }
    this.render("main-content-area");
  }

  closeModal() {
    if (this._chatUnsubscribe) {
      this._chatUnsubscribe();
      this._chatUnsubscribe = null;
    }
    this.activeChatConvKey = null;
    const modal = document.getElementById("universal-modal");
    if (modal) {
      modal.innerHTML = "";
      modal.classList.add("hidden");
    }
  }

  getUserThreads(itemIdFilter = null) {
    const currentUser = this.db.getActiveUser();
    const chats = this.db.data.marketplaceChats || {};
    const items = this.db.getMarketplace("all");
    const threads = [];

    for (const key of Object.keys(chats)) {
      const sepIdx = key.indexOf("__");
      if (sepIdx === -1) continue;
      const itemId = key.slice(0, sepIdx);
      if (itemIdFilter && itemId !== itemIdFilter) continue;

      const partStr = key.slice(sepIdx + 2);
      const parts = partStr.split("<->").map(p => p.trim());
      if (parts.length !== 2) continue;

      const isParticipant = parts.some(p => p.toLowerCase() === (currentUser.name || "").trim().toLowerCase());
      if (!isParticipant) continue;

      const partnerName = parts.find(p => p.toLowerCase() !== (currentUser.name || "").trim().toLowerCase()) || parts[0];
      const item = items.find(i => i.id === itemId);
      const messages = chats[key] || [];
      const lastMsg = messages[messages.length - 1];

      threads.push({
        convKey: key,
        itemId,
        itemTitle: item ? item.title : `Listing ${itemId}`,
        partnerName,
        messages,
        lastMsg
      });
    }
    return threads;
  }

  openInboxModal(itemIdFilter = null) {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;
    this._pendingListingImages = [];
    const threads = this.getUserThreads(itemIdFilter);

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div class="p-4 bg-slate-900 text-white flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <span class="w-9 h-9 rounded-xl bg-[#c21717] flex items-center justify-center"><i class="fas fa-inbox"></i></span>
              <div>
                <h4 class="font-bold text-sm">Marketplace Chats Inbox</h4>
                <p class="text-[11px] text-slate-300">Incoming & outgoing peer conversations</p>
              </div>
            </div>
            <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-white"><i class="fas fa-times text-lg"></i></button>
          </div>
          <div class="p-4 max-h-[65vh] overflow-y-auto space-y-2.5">
            ${threads.length === 0 ? `
              <div class="py-10 text-center text-slate-400 text-xs">
                <i class="fas fa-comments text-3xl mb-2 block opacity-40"></i>
                No active chat threads yet. Message a student on any listing or wait for buyers to message your listing!
              </div>
            ` : threads.map(t => `
              <button onclick="window.marketplaceApp.openChatThread('${t.convKey}')"
                class="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 hover:bg-[#fdf2f2] dark:hover:bg-[#c21717] border border-slate-200 dark:border-slate-700 text-left flex items-center justify-between gap-3 transition-colors">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-bold text-slate-900 dark:text-white truncate">${t.partnerName}</span>
                    <span class="text-[10px] px-2 py-0.5 rounded-full bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 font-semibold truncate">${t.itemTitle}</span>
                  </div>
                  <p class="text-xs text-slate-500 dark:text-slate-400 truncate mt-1">
                    ${t.lastMsg ? `<strong>${t.lastMsg.sender}:</strong> ${t.lastMsg.text}` : 'No messages yet'}
                  </p>
                </div>
                <div class="text-right shrink-0">
                  <span class="text-[10px] text-slate-400 block">${t.lastMsg ? this._formatLiveDateTime(t.lastMsg.timestamp, t.lastMsg.time) : ''}</span>
                  <span class="text-[10px] font-bold text-[#c21717]">${t.messages.length} msgs</span>
                </div>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  openChatThread(convKey) {
    const sepIdx = convKey.indexOf("__");
    const itemId = convKey.slice(0, sepIdx);
    const parts = convKey.slice(sepIdx + 2).split("<->").map(p => p.trim());
    const currentUser = this.db.getActiveUser();
    const partnerName = parts.find(p => p.toLowerCase() !== (currentUser.name || "").trim().toLowerCase()) || parts[0];
    const item = this.db.getMarketplace("all").find(i => i.id === itemId);
    this.openChatModal(itemId, partnerName, item ? item.title : `Listing ${itemId}`);
  }

  openChatForItem(itemId) {
    const item = this.db.getMarketplace("all").find(i => i.id === itemId);
    if (!item) return;
    const currentUser = this.db.getActiveUser();
    if (currentUser && item.sellerName && item.sellerName.trim().toLowerCase() === (currentUser.name || "").trim().toLowerCase()) {
      this.openInboxModal(item.id);
      return;
    }
    if (currentUser && currentUser.role === "college_admin") {
      this.openAdminItemInfoModal(item.id);
      return;
    }
    this.openChatModal(item.id, item.sellerName, item.title);
  }

  openImageViewerModal(itemId, idx = 0) {
    const item = this.db.getMarketplace("all").find(i => i && i.id === itemId);
    const modal = document.getElementById("universal-modal");
    if (!item || !modal) return;
    const imgs = (Array.isArray(item.images) && item.images.length)
      ? item.images
      : [item.image || "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=500&auto=format&fit=crop&q=80"];
    const safeIdx = Math.max(0, Math.min(idx, imgs.length - 1));
    const activeSrc = imgs[safeIdx];

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 animate-fade-in">
        <div class="bg-white dark:bg-[#1a1c21] rounded-xl max-w-2xl w-full p-4 shadow-xl border border-[#e6e6e6] dark:border-[#2c3038] space-y-3">
          <div class="flex items-center justify-between gap-2 pb-2 border-b border-[#e6e6e6] dark:border-[#2c3038]">
            <div class="min-w-0">
              <h3 class="text-sm font-bold text-[#212121] dark:text-[#f1f3f5] truncate">${item.title}</h3>
              <p class="text-[11px] text-[#555555] dark:text-[#9ca3af]">Photo ${safeIdx + 1} of ${imgs.length} • ${item.price || ''}</p>
            </div>
            <button onclick="window.marketplaceApp.closeModal()" aria-label="Close" class="w-8 h-8 flex items-center justify-center rounded-lg bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038] hover:text-[#c21717]">
              <i class="fas fa-times"></i>
            </button>
          </div>
          <div class="bg-black rounded-lg flex items-center justify-center overflow-hidden max-h-[65vh]">
            <img src="${activeSrc}" alt="${item.title}" class="max-h-[65vh] w-auto object-contain" />
          </div>
          ${imgs.length > 1 ? `
            <div class="flex items-center justify-center gap-2">
              ${imgs.map((src, i) => `
                <button onclick="window.marketplaceApp.openImageViewerModal('${item.id}', ${i})" class="px-3 py-1.5 rounded-lg text-xs font-bold ${i === safeIdx ? 'bg-[#c21717] text-white' : 'bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] border border-[#e6e6e6] dark:border-[#2c3038]'}">
                  Photo ${i + 1}
                </button>
              `).join('')}
            </div>
          ` : ''}
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  openAdminItemInfoModal(itemId) {
    const item = this.db.getMarketplace("all").find(i => i && i.id === itemId);
    const modal = document.getElementById("universal-modal");
    if (!item || !modal) return;
    const users = this.db.data.users || [];
    const seller = users.find(u =>
      u && ((item.sellerId && u.id === item.sellerId) ||
            (item.sellerEmail && u.email && u.email.toLowerCase() === item.sellerEmail.toLowerCase()) ||
            (item.sellerName && u.name && u.name.toLowerCase() === item.sellerName.toLowerCase()))
    ) || {};

    const listedAt = item.createdAtMs ? new Date(item.createdAtMs).toLocaleString() : (item.date || "—");
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-fade-in">
        <div class="bg-white dark:bg-[#1a1c21] rounded-xl max-w-lg w-full p-6 shadow-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] space-y-4 max-h-[88vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-[#e6e6e6] dark:border-[#2c3038]">
            <div>
              <span class="px-2 py-0.5 rounded bg-[#fdf2f2] dark:bg-red-950/40 text-[#c21717] dark:text-red-300 text-[10px] font-bold uppercase">${item.mode} • ${item.category}</span>
              <h3 class="text-base font-bold text-[#212121] dark:text-[#f1f3f5] mt-1">${item.title}</h3>
            </div>
            <button onclick="window.marketplaceApp.closeModal()" class="text-[#555555] hover:text-[#c21717]"><i class="fas fa-times text-lg"></i></button>
          </div>
          <div class="text-xs text-[#555555] dark:text-[#9ca3af] space-y-2">
            <p><strong class="text-[#212121] dark:text-[#f1f3f5]">Price / Value:</strong> ${item.price || '—'}</p>
            <p><strong class="text-[#212121] dark:text-[#f1f3f5]">Listed At:</strong> ${listedAt}</p>
            ${item.timings ? `<p><strong class="text-[#212121] dark:text-[#f1f3f5]">Timings:</strong> ${item.timings}</p>` : ''}
            <p><strong class="text-[#212121] dark:text-[#f1f3f5]">Description:</strong> ${item.description || '—'}</p>
          </div>
          <div class="p-4 bg-[#f4f4f4] dark:bg-[#22252b] rounded-lg border border-[#e6e6e6] dark:border-[#2c3038] space-y-1.5 text-xs">
            <h4 class="font-bold text-[#c21717] dark:text-red-300 uppercase text-[11px] mb-2">Listed By (Student Details)</h4>
            <p><strong>Name:</strong> ${item.sellerName || seller.name || '—'}</p>
            <p><strong>Roll No:</strong> ${item.sellerRoll || seller.rollNo || '—'}</p>
            <p><strong>Email:</strong> ${item.sellerEmail || seller.email || '—'}</p>
            <p><strong>Phone:</strong> ${item.sellerPhone || seller.phone || '—'}</p>
            <p><strong>Branch / Year:</strong> ${item.sellerBranch || seller.branch || '—'} ${seller.year ? `(${seller.year})` : ''}</p>
            <p><strong>Hostel:</strong> ${item.sellerHostel || seller.hostel || '—'}</p>
          </div>
          <div class="flex justify-end gap-2 pt-2 border-t border-[#e6e6e6] dark:border-[#2c3038]">
            <button onclick="window.marketplaceApp.closeModal()" class="px-4 py-2 rounded-lg bg-[#f4f4f4] dark:bg-[#22252b] text-[#212121] dark:text-[#f1f3f5] text-xs font-bold">Close</button>
            <button onclick="window.marketplaceApp.deleteListing('${item.id}'); window.marketplaceApp.closeModal();" class="px-4 py-2 rounded-lg bg-[#c21717] hover:bg-[#a41515] text-white text-xs font-bold">
              <i class="fas fa-trash-alt mr-1"></i> Delete Listing
            </button>
          </div>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  openAdminHistoryModal() {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;
    this._pendingListingImages = [];
    const history = this.db.getMarketplaceHistoryForAdmin ? this.db.getMarketplaceHistoryForAdmin() : [];
    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-fade-in">
        <div class="bg-white dark:bg-[#1a1c21] rounded-xl max-w-3xl w-full p-6 shadow-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] max-h-[88vh] flex flex-col">
          <div class="flex items-center justify-between pb-3 border-b border-[#e6e6e6] dark:border-[#2c3038] shrink-0">
            <div>
              <h3 class="text-base font-bold text-[#212121] dark:text-[#f1f3f5]">Marketplace 7-Day Item History (${history.length})</h3>
              <p class="text-[11px] text-[#555555] dark:text-[#9ca3af]">Includes all active and deleted listings from the past 7 days with full student details.</p>
            </div>
            <button onclick="window.marketplaceApp.closeModal()" class="text-[#555555] hover:text-[#c21717]"><i class="fas fa-times text-lg"></i></button>
          </div>
          <div class="flex-1 overflow-y-auto mt-4 space-y-3">
            ${history.length === 0 ? `
              <p class="text-xs text-[#555555] dark:text-[#9ca3af] text-center py-10">No marketplace listings recorded in the last 7 days.</p>
            ` : history.map(h => `
              <div class="p-4 bg-[#f4f4f4] dark:bg-[#22252b] rounded-lg border border-[#e6e6e6] dark:border-[#2c3038] space-y-2 text-xs">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase ${h.status === 'Deleted' ? 'bg-[#c21717] text-white' : 'bg-emerald-600 text-white'}">${h.status || 'Active'}</span>
                    <span class="px-2 py-0.5 rounded bg-white dark:bg-[#1a1c21] border border-[#e6e6e6] dark:border-[#2c3038] text-[10px] font-bold">${h.mode} • ${h.category}</span>
                    <strong class="text-sm text-[#212121] dark:text-[#f1f3f5]">${h.title}</strong>
                  </div>
                  <span class="font-bold text-[#c21717] dark:text-red-300">${h.price || '—'}</span>
                </div>
                <p class="text-[#555555] dark:text-[#9ca3af]">${h.description || 'No description'}</p>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-2 border-t border-[#e6e6e6] dark:border-[#2c3038] text-[11px]">
                  <span><strong>Listed By:</strong> ${h.sellerName || '—'}</span>
                  <span><strong>Roll No:</strong> ${h.sellerRoll || '—'}</span>
                  <span><strong>Email:</strong> ${h.sellerEmail || '—'}</span>
                  <span><strong>Phone:</strong> ${h.sellerPhone || '—'}</span>
                  <span><strong>Hostel / Branch:</strong> ${h.sellerHostel || '—'} • ${h.sellerBranch || '—'}</span>
                  <span><strong>Listed On:</strong> ${h.listedAtMs ? new Date(h.listedAtMs).toLocaleString() : '—'}</span>
                  ${h.deletedAtMs ? `<span class="text-[#c21717] dark:text-red-400 sm:col-span-2"><strong>Deleted On:</strong> ${new Date(h.deletedAtMs).toLocaleString()} (by ${h.deletedBy || 'Admin'})</span>` : ''}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  // ==========================================
  // REAL HUMAN-TO-HUMAN CHAT (NO AI AUTO-REPLY!)
  // Persists in campusDB.data.marketplaceChats + Firestore
  // Accessible on BOTH sender and receiver sides!
  // ==========================================
  async openChatModal(itemId, partnerName, itemTitle) {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;
    this._pendingListingImages = [];

    const currentUser = this.db.getActiveUser();
    this.activeChatPartner = String(partnerName || "").trim();
    this.activeChatItemTitle = itemTitle;

    // Deterministic conversation key (case-insensitive & trimmed so both sender and receiver always match)
    const cleanMe = String(currentUser.name || "").trim().toLowerCase();
    const cleanPartner = String(partnerName || "").trim().toLowerCase();
    const participants = [cleanMe, cleanPartner].sort((a, b) => a.localeCompare(b)).join("<->");
    let resolvedItemId = itemId || "";
    let resolvedConvKey = resolvedItemId ? `${resolvedItemId}__${participants}` : "";

    if (!this.db.data.marketplaceChats) {
      this.db.data.marketplaceChats = {};
    }

    // Match existing legacy mixed-case key for THIS item, or fall back to partner match ONLY when itemId was missing
    const targetPrefixAndSuffix = `${resolvedItemId}__${participants}`.toLowerCase();
    const allKeys = Object.keys(this.db.data.marketplaceChats || {});
    if (resolvedItemId) {
      const exactLegacyKey = allKeys.find(k => k.toLowerCase() === targetPrefixAndSuffix);
      if (exactLegacyKey && !this.db.data.marketplaceChats[resolvedConvKey]) {
        resolvedConvKey = exactLegacyKey;
      }
    } else {
      const targetSuffix = `__${participants}`.toLowerCase();
      const matchingKeys = allKeys.filter(k => k.toLowerCase().endsWith(targetSuffix));
      if (matchingKeys.length > 0) {
        const items = this.db.getMarketplaceItems ? this.db.getMarketplaceItems() : [];
        const byTitle = itemTitle
          ? matchingKeys.find(k => {
              const kid = k.split("__")[0];
              const it = items.find(x => x && x.id === kid);
              return it && it.title && it.title.trim().toLowerCase() === String(itemTitle).trim().toLowerCase();
            })
          : null;
        const bestKey = byTitle || matchingKeys.sort((a, b) => {
          const ma = this.db.data.marketplaceChats[a] || [];
          const mb = this.db.data.marketplaceChats[b] || [];
          const ta = ma.length ? (ma[ma.length - 1].timestamp || 0) : 0;
          const tb = mb.length ? (mb[mb.length - 1].timestamp || 0) : 0;
          return tb - ta;
        })[0];
        if (bestKey) {
          resolvedConvKey = bestKey;
          resolvedItemId = bestKey.split("__")[0];
          const matchedItem = items.find(x => x && x.id === resolvedItemId);
          if (matchedItem && matchedItem.title) {
            itemTitle = matchedItem.title;
            this.activeChatItemTitle = matchedItem.title;
          }
        }
      }
    }

    this.activeChatItemId = resolvedItemId;
    this.activeChatConvKey = resolvedConvKey || `${resolvedItemId}__${participants}`;

    // Load latest from Realtime Database if connected
    const remoteMsgs = await this.db.loadMarketplaceChatFromFirestore(this.activeChatConvKey);
    if (remoteMsgs && remoteMsgs.length > 0) {
      this.db.data.marketplaceChats[this.activeChatConvKey] = remoteMsgs;
    }

    // Subscribe to real-time updates for this thread
    if (this._chatUnsubscribe) this._chatUnsubscribe();
    this._chatUnsubscribe = this.db.subscribeMarketplaceChat(this.activeChatConvKey, (messages) => {
      this.db.data.marketplaceChats[this.activeChatConvKey] = messages;
      const container = document.getElementById("chat-messages-container");
      if (container) {
        container.innerHTML = this.renderConversationMessages(messages, currentUser.name);
        container.scrollTop = container.scrollHeight;
      }
    });

    const messages = this.db.data.marketplaceChats[this.activeChatConvKey] || [];

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
        <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col h-[540px] overflow-hidden">
          <!-- Chat Header -->
          <div class="p-4 bg-slate-900 text-white flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-full bg-[#c21717] flex items-center justify-center font-bold text-sm">
                ${partnerName.charAt(0)}
              </div>
              <div>
                <h4 class="font-bold text-sm leading-tight flex items-center gap-2">
                  ${partnerName}
                  <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
                </h4>
                <p class="text-[11px] text-[#c21717] truncate max-w-[240px]">Re: ${itemTitle}</p>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <button onclick="window.marketplaceApp.sendCallRequestInChat()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-sm">
                <i class="fas fa-phone-alt"></i> Request Call
              </button>
              <button onclick="window.marketplaceApp.closeModal()" class="text-slate-400 hover:text-white">
                <i class="fas fa-times text-lg"></i>
              </button>
            </div>
          </div>

          <!-- Chat Info Bar (Human to Human confirmation) -->
          <div class="px-4 py-2 bg-[#fdf2f2] dark:bg-red-950/40 border-b border-[#c21717]/20 dark:border-red-900/50 text-[11px] text-[#c21717] dark:text-red-300 flex items-center justify-between">
            <span><i class="fas fa-user-friends mr-1"></i> Direct Student-to-Student Chat</span>
            <span class="text-slate-400">Waiting for peer response</span>
          </div>

          <!-- Chat Messages Area -->
          <div id="chat-messages-container" class="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50 dark:bg-slate-900">
            ${this.renderConversationMessages(messages, currentUser.name)}
          </div>

          <!-- Chat Input -->
          <form onsubmit="window.marketplaceApp.sendChatMessage(event)" class="p-3 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex items-center gap-2">
            <input type="text" id="chat-input" placeholder="Type message to ${partnerName}..." required class="flex-1 px-4 py-2 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#c21717]">
            <button type="submit" class="p-2.5 bg-[#c21717] hover:bg-[#a41515] text-white rounded-xl text-xs font-bold transition-all">
              <i class="fas fa-paper-plane"></i>
            </button>
          </form>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
    
    // Auto scroll to bottom
    const c = document.getElementById("chat-messages-container");
    if (c) c.scrollTop = c.scrollHeight;
  }

  renderConversationMessages(messages, currentUserName) {
    if (!messages || messages.length === 0) {
      return `<p class="text-center text-xs text-slate-400 py-8">Start the conversation below.</p>`;
    }

    return messages.map(msg => {
      const isMe = msg.sender === currentUserName;
      if (msg.type === "call_request") {
        return `
          <div class="flex items-start gap-2 ${isMe ? 'justify-end' : 'justify-start'} animate-fade-in">
            <div class="p-3.5 rounded-2xl shadow-sm text-xs max-w-[85%] space-y-2 border ${
              msg.status === 'Approved'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-slate-800 dark:text-slate-100'
                : msg.status === 'Declined'
                  ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-slate-800 dark:text-slate-100'
            }">
              <div class="flex items-center justify-between gap-3 text-[10px] font-black uppercase opacity-80">
                <span><i class="fas fa-phone-alt mr-1"></i> Call Request • ${msg.sender}</span>
                <span>${this._formatLiveDateTime(msg.timestamp, msg.time)}</span>
              </div>
              <p class="leading-relaxed font-medium">${msg.text}</p>
              ${msg.status === 'Pending' && !isMe ? `
                <div class="flex flex-wrap gap-2 pt-1">
                  <button onclick="window.marketplaceApp.approveCallRequest('${msg.id}')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-sm">
                    <i class="fas fa-check mr-1"></i> Approve & Share My Number
                  </button>
                  <button onclick="window.marketplaceApp.declineCallRequest('${msg.id}')" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold">
                    Decline
                  </button>
                </div>
              ` : msg.status === 'Pending' && isMe ? `
                <p class="text-[10px] font-semibold text-amber-700 dark:text-amber-300"><i class="fas fa-clock mr-1"></i>Waiting for approval to share phone number...</p>
              ` : msg.status === 'Approved' ? `
                <div class="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-2">
                  <span class="text-[11px] font-bold text-emerald-700 dark:text-emerald-300"><i class="fas fa-check-circle mr-1"></i>Approved Number:</span>
                  <a href="tel:${msg.sharedPhone}" class="font-mono text-xs font-black text-[#c21717] dark:text-red-300 hover:underline">${msg.sharedPhone}</a>
                </div>
              ` : `
                <p class="text-[10px] font-semibold text-rose-600">Call request was declined.</p>
              `}
            </div>
          </div>
        `;
      }
      return `
        <div class="flex items-start gap-2 ${isMe ? 'justify-end' : 'justify-start'} animate-fade-in">
          <div class="${isMe ? 'bg-[#c21717] text-white rounded-tr-none' : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-tl-none'} p-3 rounded-2xl shadow-sm text-xs max-w-[80%] space-y-1">
            <div class="text-[10px] opacity-75 font-semibold flex items-center justify-between gap-3">
              <span>${msg.sender}</span>
              <span>${this._formatLiveDateTime(msg.timestamp, msg.time)}</span>
            </div>
            <p class="leading-relaxed">${msg.text}</p>
            ${isMe ? `<div class="text-[9px] text-[#c21717] text-right"><i class="fas fa-check-double mr-1"></i>Delivered • Waiting for response</div>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  _formatLiveDateTime(ts = null, fallback = "") {
    if (!ts && fallback) return fallback;
    const d = ts ? new Date(ts) : new Date();
    if (isNaN(d.getTime())) return fallback || "";
    return `${d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}, ${d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}`;
  }

  sendChatMessage(e) {
    e.preventDefault();
    const input = document.getElementById("chat-input");
    const text = input.value.trim();
    if (!text || !this.activeChatConvKey) return;

    const currentUser = this.db.getActiveUser();
    const nowMs = Date.now();
    const timeStr = this._formatLiveDateTime(nowMs);

    const newMsg = {
      id: "msg-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6),
      sender: currentUser.name,
      text: text,
      time: timeStr,
      timestamp: nowMs,
      status: "Sent"
    };

    if (this.db.addMarketplaceChatMessage) {
      this.db.addMarketplaceChatMessage(this.activeChatConvKey, newMsg);
    } else {
      if (!this.db.data.marketplaceChats) this.db.data.marketplaceChats = {};
      if (!this.db.data.marketplaceChats[this.activeChatConvKey]) {
        this.db.data.marketplaceChats[this.activeChatConvKey] = [];
      }
      this.db.data.marketplaceChats[this.activeChatConvKey].push(newMsg);
      this.db.persist();
    }

    // Notify receiver so it shows in their Notifications & Inbox
    if (this.activeChatPartner && this.activeChatPartner !== currentUser.name) {
      this.db.addNotification({
        targetUserName: this.activeChatPartner,
        role: "student",
        type: "info",
        icon: "fa-comment-dots",
        title: `New Marketplace Message from ${currentUser.name}`,
        desc: `Re: ${this.activeChatItemTitle} — "${text.slice(0, 80)}"`,
        action: "open_marketplace_chat",
        convKey: this.activeChatConvKey || "",
        itemId: this.activeChatItemId || "",
        itemTitle: this.activeChatItemTitle || "Listing",
        partnerName: currentUser.name
      });
    }

    input.value = "";

    // Re-render message list
    const container = document.getElementById("chat-messages-container");
    if (container) {
      container.innerHTML = this.renderConversationMessages(
        this.db.data.marketplaceChats[this.activeChatConvKey],
        currentUser.name
      );
      container.scrollTop = container.scrollHeight;
    }

    // NOTE: NO AI auto-reply! Chat stays cleanly sent waiting for real person response.
  }

  async requestCallFromCard(itemId) {
    const item = this.db.getMarketplace("all").find(i => i.id === itemId);
    if (!item) return;
    await this.openChatModal(item.id, item.sellerName, item.title);
    const msgs = (this.db.data.marketplaceChats || {})[this.activeChatConvKey] || [];
    const currentUser = this.db.getActiveUser();
    const alreadyPending = msgs.some(m => m.type === "call_request" && m.sender === currentUser.name && m.status === "Pending");
    if (!alreadyPending) {
      this.sendCallRequestInChat();
    }
  }

  sendCallRequestInChat() {
    if (!this.activeChatConvKey) return;
    const currentUser = this.db.getActiveUser();
    const nowMs = Date.now();
    const timeStr = this._formatLiveDateTime(nowMs);
    const reqMsg = {
      id: "CR-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5),
      type: "call_request",
      sender: currentUser.name,
      targetName: this.activeChatPartner,
      text: `${currentUser.name} requested to connect via phone call. Approve to automatically share your profile phone number.`,
      status: "Pending",
      sharedPhone: "",
      time: timeStr,
      timestamp: nowMs
    };

    if (this.db.addMarketplaceChatMessage) {
      this.db.addMarketplaceChatMessage(this.activeChatConvKey, reqMsg);
    } else {
      if (!this.db.data.marketplaceChats) this.db.data.marketplaceChats = {};
      if (!this.db.data.marketplaceChats[this.activeChatConvKey]) {
        this.db.data.marketplaceChats[this.activeChatConvKey] = [];
      }
      this.db.data.marketplaceChats[this.activeChatConvKey].push(reqMsg);
      this.db.persist();
    }

    if (this.activeChatPartner && this.activeChatPartner !== currentUser.name) {
      this.db.addNotification({
        targetUserName: this.activeChatPartner,
        role: "student",
        type: "urgent",
        icon: "fa-phone-alt",
        title: `Call Request from ${currentUser.name}`,
        desc: `Re: ${this.activeChatItemTitle} — Open Marketplace chat to approve & share your phone number.`,
        action: "open_marketplace_chat",
        convKey: this.activeChatConvKey || "",
        itemId: this.activeChatItemId || "",
        itemTitle: this.activeChatItemTitle || "Listing",
        partnerName: currentUser.name
      });
    }

    const container = document.getElementById("chat-messages-container");
    if (container) {
      container.innerHTML = this.renderConversationMessages(
        this.db.data.marketplaceChats[this.activeChatConvKey],
        currentUser.name
      );
      container.scrollTop = container.scrollHeight;
    }
  }

  approveCallRequest(msgId) {
    if (!this.activeChatConvKey) return;
    const currentUser = this.db.getActiveUser();
    const msgs = (this.db.data.marketplaceChats || {})[this.activeChatConvKey] || [];
    const target = msgs.find(m => m.id === msgId);
    if (!target) return;

    const sharedPhone = (currentUser && currentUser.phone) ? currentUser.phone : "Phone not saved in profile";
    target.status = "Approved";
    target.sharedPhone = sharedPhone;
    if (this.db.updateMarketplaceChatMessage) {
      this.db.updateMarketplaceChatMessage(this.activeChatConvKey, msgId, {
        status: "Approved",
        sharedPhone
      });
    } else {
      this.db.persist();
    }

    if (target.sender && target.sender !== currentUser.name) {
      this.db.addNotification({
        targetUserName: target.sender,
        role: "student",
        type: "info",
        icon: "fa-phone-alt",
        title: `Call Request Approved by ${currentUser.name}`,
        desc: `Re: ${this.activeChatItemTitle} — Phone number shared: ${target.sharedPhone}`,
        action: "open_marketplace_chat",
        convKey: this.activeChatConvKey || "",
        itemId: this.activeChatItemId || "",
        itemTitle: this.activeChatItemTitle || "Listing",
        partnerName: currentUser.name
      });
    }

    const container = document.getElementById("chat-messages-container");
    if (container) {
      container.innerHTML = this.renderConversationMessages(msgs, currentUser.name);
      container.scrollTop = container.scrollHeight;
    }
  }

  declineCallRequest(msgId) {
    if (!this.activeChatConvKey) return;
    const currentUser = this.db.getActiveUser();
    const msgs = (this.db.data.marketplaceChats || {})[this.activeChatConvKey] || [];
    const target = msgs.find(m => m.id === msgId);
    if (!target) return;

    target.status = "Declined";
    if (this.db.updateMarketplaceChatMessage) {
      this.db.updateMarketplaceChatMessage(this.activeChatConvKey, msgId, { status: "Declined" });
    } else {
      this.db.persist();
    }

    const container = document.getElementById("chat-messages-container");
    if (container) {
      container.innerHTML = this.renderConversationMessages(msgs, currentUser.name);
      container.scrollTop = container.scrollHeight;
    }
  }

  // Built-in Call / Audio Connect Modal
  openCallModal(name, phone, itemTitle) {
    const modal = document.getElementById("universal-modal");
    if (!modal) return;
    this._pendingListingImages = [];

    modal.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-fade-in">
        <div class="bg-white dark:bg-[#1a1c21] text-[#212121] dark:text-[#f1f3f5] rounded-xl max-w-sm w-full p-8 shadow-xl border border-[#e6e6e6] dark:border-[#2c3038] border-t-4 border-t-[#c21717] text-center relative overflow-hidden">
          <div class="w-20 h-20 mx-auto rounded-full bg-[#fdf2f2] dark:bg-red-950/40 border-2 border-[#c21717] flex items-center justify-center text-2xl font-bold">
            <i class="fas fa-phone-alt text-[#c21717] dark:text-red-400"></i>
          </div>
          
          <h3 class="text-xl font-bold mt-4">${name}</h3>
          <p class="text-xs text-[#c21717] dark:text-red-400 font-semibold mt-1">Direct Student Audio Connect</p>
          <p class="text-xs text-[#555555] dark:text-[#9ca3af] mt-0.5">Regarding: ${itemTitle}</p>
          <p class="text-sm font-mono text-[#212121] dark:text-[#f1f3f5] mt-3">${phone}</p>

          <div class="mt-8 flex items-center justify-center gap-6">
            <button onclick="window.marketplaceApp.closeModal()" class="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-700 flex items-center justify-center text-xl shadow-lg shadow-rose-900/40 transition-transform hover:scale-110">
              <i class="fas fa-phone-slash"></i>
            </button>
            <button onclick="alert('Voice Call initiated to ${name} (${phone})!'); window.marketplaceApp.closeModal();" class="w-14 h-14 rounded-full bg-emerald-600 hover:bg-emerald-700 flex items-center justify-center text-xl shadow-lg shadow-emerald-900/40 transition-transform hover:scale-110">
              <i class="fas fa-microphone"></i>
            </button>
          </div>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }
}

// Global instance
window.marketplaceApp = new CampusMarketplace(window.campusDB, window.campusAI);
