// --- API Configuration ---
const API_URL = window.VITE_API_URL || (window.location.hostname === 'localhost' ? 'http://localhost:5000/api' : '/api');

// Global App State
let currentUser = JSON.parse(localStorage.getItem("swapiy_current_user")) || null;
let currentToken = localStorage.getItem("swapiy_token") || null;
let currentFilters = {
  search: "",
  category: "",
  tradeType: ""
};

// Response parser helper
async function handleResponse(res, defaultErrorMsg) {
  let text = '';
  try {
    text = await res.text();
  } catch (err) {
    throw new Error('Failed to read response from server');
  }

  let data = null;
  let isJson = false;
  try {
    data = JSON.parse(text);
    isJson = true;
  } catch (err) {
    // Not valid JSON
  }

  if (!res.ok) {
    if (isJson && data) {
      throw new Error(data.message || data.error || defaultErrorMsg);
    } else {
      const cleanText = text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      const snippet = cleanText.substring(0, 120);
      throw new Error(snippet || `Server returned error status ${res.status}`);
    }
  }

  if (isJson) {
    return data;
  }
  return text;
}

// API Helpers
const api = {
  async register(username, email, password, phone, location) {
    const res = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password, phone, location })
    });
    return handleResponse(res, 'Registration failed');
  },
  
  async login(email, password) {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    return handleResponse(res, 'Login failed');
  },
  
  async getListings(filters = {}) {
    const query = new URLSearchParams();
    if (filters.search) query.append('search', filters.search);
    if (filters.category) query.append('category', filters.category);
    if (filters.tradeType) query.append('tradeType', filters.tradeType);
    if (filters.owner) query.append('owner', filters.owner);
    if (filters.status) query.append('status', filters.status);
    
    const res = await fetch(`${API_URL}/listings?${query.toString()}`);
    return handleResponse(res, 'Failed to fetch listings');
  },
  
  async getListingById(id) {
    const res = await fetch(`${API_URL}/listings/${id}`);
    return handleResponse(res, 'Failed to fetch listing details');
  },
  
  async createListing(listingData) {
    const res = await fetch(`${API_URL}/listings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentToken}`
      },
      body: JSON.stringify(listingData)
    });
    return handleResponse(res, 'Failed to create listing');
  },
  
  async deleteListing(id) {
    const res = await fetch(`${API_URL}/listings/${id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${currentToken}`
      }
    });
    return handleResponse(res, 'Failed to delete listing');
  },
  
  async updateListing(id, updateData) {
    const res = await fetch(`${API_URL}/listings/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentToken}`
      },
      body: JSON.stringify(updateData)
    });
    return handleResponse(res, 'Failed to update listing');
  },
  
  async proposeOffer(offerData) {
    const res = await fetch(`${API_URL}/offers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentToken}`
      },
      body: JSON.stringify(offerData)
    });
    return handleResponse(res, 'Failed to propose offer');
  },
  
  async getIncomingOffers() {
    const res = await fetch(`${API_URL}/offers/incoming`, {
      headers: { 'Authorization': `Bearer ${currentToken}` }
    });
    return handleResponse(res, 'Failed to fetch incoming offers');
  },
  
  async getOutgoingOffers() {
    const res = await fetch(`${API_URL}/offers/outgoing`, {
      headers: { 'Authorization': `Bearer ${currentToken}` }
    });
    return handleResponse(res, 'Failed to fetch outgoing offers');
  },
  
  async respondToOffer(offerId, status) {
    const res = await fetch(`${API_URL}/offers/${offerId}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentToken}`
      },
      body: JSON.stringify({ status })
    });
    return handleResponse(res, 'Failed to respond to offer');
  }
};

// --- DOM References ---
const appDOM = {
  listingsGrid: document.getElementById("listings-grid"),
  navSearchInput: document.getElementById("nav-search-input"),
  categoryExploreCards: document.querySelectorAll(".category-card"),
  exploreListingsBtn: document.getElementById("explore-listings-btn"),
  listFirstItemBtn: document.getElementById("list-first-item-btn"),
  
  // Navigation actions
  authActions: document.getElementById("auth-actions"),
  headerListBtn: document.getElementById("header-list-btn"),
  
  // Modals
  detailOverlay: document.getElementById("detail-overlay"),
  offerOverlay: document.getElementById("offer-overlay"),
  
  // Page Overlays
  createListingPage: document.getElementById("create-listing-page"),
  dashboardPage: document.getElementById("dashboard-page"),
  authPage: document.getElementById("auth-page"),
  howItWorksPage: document.getElementById("how-it-works-page"),
  
  // Forms
  createListingForm: document.getElementById("create-listing-form"),
  proposeOfferForm: document.getElementById("propose-offer-form"),
  authForm: document.getElementById("auth-form")
};

// --- Toast System ---
function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.innerText = message;
  toast.classList.add("show");
  setTimeout(() => {
    toast.classList.remove("show");
  }, 3500);
}

// --- Navigation & Auth Views ---
function updateNavbar() {
  if (currentUser) {
    appDOM.authActions.innerHTML = `
      <div class="avatar-badge" onclick="openPage('dashboard')" title="My Dashboard">${currentUser.avatarInitials || 'SU'}</div>
      <button class="btn-secondary btn-xs" onclick="handleLogout()">Sign out</button>
    `;
  } else {
    appDOM.authActions.innerHTML = `
      <button class="nav-link" onclick="openPage('login')" style="background:none; border:none; font-weight:600;">Sign in</button>
    `;
  }
}

function handleLogout() {
  currentUser = null;
  currentToken = null;
  localStorage.removeItem("swapiy_current_user");
  localStorage.removeItem("swapiy_token");
  updateNavbar();
  showToast("Logged out successfully");
  renderListings();
}

// --- Page & Modal Management ---
function openPage(pageName, tabName = "") {
  // Close all page overlays
  appDOM.createListingPage.classList.remove("active");
  appDOM.dashboardPage.classList.remove("active");
  appDOM.authPage.classList.remove("active");
  if (appDOM.howItWorksPage) appDOM.howItWorksPage.classList.remove("active");

  if (pageName === 'home') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    renderListings();
  } else if (pageName === 'create-listing') {
    if (!currentUser) {
      openPage('login');
      showToast("Please sign in to list items");
      return;
    }
    appDOM.createListingPage.classList.add("active");
  } else if (pageName === 'dashboard') {
    if (!currentUser) {
      openPage('login');
      showToast("Please sign in to view dashboard");
      return;
    }
    appDOM.dashboardPage.classList.add("active");
    renderDashboard(tabName || "my-listings");
  } else if (pageName === 'login' || pageName === 'register') {
    appDOM.authPage.classList.add("active");
    renderAuthForm(pageName);
  } else if (pageName === 'how-it-works') {
    if (appDOM.howItWorksPage) appDOM.howItWorksPage.classList.add("active");
  }
}

function closePage(pageId) {
  document.getElementById(pageId).classList.remove("active");
  renderListings();
}

function showModal(overlayEl) {
  overlayEl.classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeModal(overlayEl) {
  overlayEl.classList.remove("active");
  document.body.style.overflow = "";
}

// --- Render Browse Items ---
async function renderListings() {
  try {
    appDOM.listingsGrid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 40px; color: var(--text-muted);">
        Loading listings...
      </div>
    `;

    const listings = await api.getListings({
      search: currentFilters.search,
      category: currentFilters.category,
      tradeType: currentFilters.tradeType
    });
    
    if (listings.length === 0) {
      appDOM.listingsGrid.innerHTML = `
        <div class="empty-state">
          <p>No listings found. Be the first to <a href="#" onclick="openPage('create-listing'); return false;">share something</a>!</p>
        </div>
      `;
      return;
    }

    appDOM.listingsGrid.innerHTML = listings.map(item => {
      const owner = item.owner || { username: "Someone" };
      const itemId = item.id || item._id;
      
      // Label display
      let labelText = "Sell";
      let badgeClass = "sell";
      let priceText = `₹${item.price}`;

      if (item.tradeType === "barter") {
        labelText = "Swap";
        badgeClass = "barter";
        priceText = "Barter";
      } else if (item.tradeType === "rent") {
        labelText = "Rent";
        badgeClass = "rent";
        priceText = `₹${item.rentPrice || item.price || 0}/day`;
      } else if (item.tradeType === "giveaway") {
        labelText = "Giveaway";
        badgeClass = "giveaway";
        priceText = "Free";
      }

      return `
        <div class="listing-card" onclick="openListingDetail('${itemId}')">
          <div class="card-img-wrapper">
            <img src="${item.images[0] || '/uploads/placeholder.png'}" alt="${item.title}">
            <span class="badge-tag ${badgeClass}">${labelText}</span>
          </div>
          <div class="card-content">
            <span class="card-cat">${item.category}</span>
            <h3 class="card-title">${item.title}</h3>
            <div class="card-price-row">
              <span class="card-price">${priceText}</span>
              <span class="card-loc">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" /><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25s-7.5-4.108-7.5-11.25a7.5 7.5 0 1115 0z" /></svg>
                ${item.location}
              </span>
            </div>
          </div>
        </div>
      `;
    }).join("");
  } catch (err) {
    console.error("Error fetching listings: ", err);
    appDOM.listingsGrid.innerHTML = `
      <div class="error-state" style="grid-column: 1 / -1; text-align: center; padding: 40px; color: var(--danger-color, #ef4444);">
        Failed to connect to backend server. Make sure it is started on port 5000.
      </div>
    `;
  }
}

// --- Detail View ---
async function openListingDetail(listingId) {
  try {
    const listing = await api.getListingById(listingId);
    if (!listing) return;
    
    const owner = listing.owner || { username: "Swapiy User", location: "Local", avatarInitials: "SU" };
    const listingOwnerId = owner.id || owner._id;
    const currentUserId = currentUser ? (currentUser.id || currentUser._id) : null;
    const itemId = listing.id || listing._id;

    let tradeDetailsHtml = "";
    if (listing.tradeType === 'sell') {
      tradeDetailsHtml = `
        <div class="detail-price-box">
          <div class="price-box-label">Price</div>
          <div class="price-box-value">₹${listing.price}</div>
        </div>
      `;
    } else if (listing.tradeType === 'rent') {
      tradeDetailsHtml = `
        <div class="detail-price-box" style="border-left: 4px solid #7c3aed;">
          <div class="price-box-label">Rental Rate</div>
          <div class="price-box-value">₹${listing.rentPrice || listing.price} <span style="font-size:14px; font-weight:normal; color:var(--text-muted);">/ day</span></div>
        </div>
      `;
    } else if (listing.tradeType === 'barter') {
      tradeDetailsHtml = `
        <div class="detail-price-box">
          <div class="price-box-label">Swapping For</div>
          <div class="price-box-value" style="font-size:18px;">${listing.barterFor}</div>
        </div>
      `;
    } else {
      tradeDetailsHtml = `
        <div class="detail-price-box">
          <div class="price-box-label">Trade Type</div>
          <div class="price-box-value">Free / Giveaway</div>
        </div>
      `;
    }

    // Swap Offer CTA logic
    let actionCtaHtml = "";
    if (currentUser) {
      if (currentUserId === listingOwnerId) {
        actionCtaHtml = `
          <button class="btn-primary" onclick="closeModal(appDOM.detailOverlay); openPage('dashboard');" style="width:100%; justify-content:center;">
            Manage in Dashboard
          </button>
        `;
      } else if (listing.tradeType === 'barter') {
        actionCtaHtml = `
          <button class="btn-primary" onclick="initiateOffer('${itemId}')" style="width:100%; justify-content:center;">
            Propose Swap Exchange
          </button>
        `;
      } else if (listing.tradeType === 'rent') {
        actionCtaHtml = `
          <button class="btn-primary" onclick="contactSeller('${owner.username}', '${owner.phone || 'N/A'}')" style="width:100%; justify-content:center; background-color: #7c3aed;">
            Request Rental Booking
          </button>
        `;
      } else {
        actionCtaHtml = `
          <button class="btn-primary" onclick="contactSeller('${owner.username}', '${owner.phone || 'N/A'}')" style="width:100%; justify-content:center;">
            Request Item (Contact Seller)
          </button>
        `;
      }
    } else {
      actionCtaHtml = `
        <button class="btn-primary" onclick="closeModal(appDOM.detailOverlay); openPage('login');" style="width:100%; justify-content:center;">
          Sign in to Offer Swap
        </button>
      `;
    }

    appDOM.detailOverlay.querySelector(".modal-content").innerHTML = `
      <button class="modal-close" onclick="closeModal(appDOM.detailOverlay)">
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
      </button>
      <div class="detail-grid">
        <div class="detail-gallery">
          <img src="${listing.images[0] || '/uploads/placeholder.png'}" alt="${listing.title}">
        </div>
        <div class="detail-info">
          <div class="detail-cat-row">
            <span class="detail-badge" style="background-color: var(--primary-green);">${listing.category}</span>
            <span class="detail-condition">${listing.condition.replace("-", " ")}</span>
          </div>
          <h2 class="detail-title">${listing.title}</h2>
          
          ${tradeDetailsHtml}
          
          <p class="detail-desc">${listing.description}</p>
          
          <div class="detail-seller-card">
            <div class="seller-avatar">${owner.avatarInitials || 'SU'}</div>
            <div>
              <div class="seller-name">${owner.username}</div>
              <div class="seller-loc">${owner.location}</div>
            </div>
          </div>

          ${actionCtaHtml}
        </div>
      </div>
    `;

    showModal(appDOM.detailOverlay);
  } catch (err) {
    showToast("Error getting listing details: " + err.message);
  }
}

function contactSeller(name, phone) {
  closeModal(appDOM.detailOverlay);
  showToast(`Contacting ${name}. Phone: ${phone}. In-app messenger simulated!`);
}

// --- Submit Barter Offer Modal ---
let activeListingForOffer = null;

function initiateOffer(listingId) {
  closeModal(appDOM.detailOverlay);
  api.getListingById(listingId).then(listing => {
    activeListingForOffer = listing;
    document.getElementById("offer-target-title").innerText = activeListingForOffer.title;
    appDOM.proposeOfferForm.reset();
    showModal(appDOM.offerOverlay);
  }).catch(err => {
    showToast("Error loading offer target: " + err.message);
  });
}

appDOM.proposeOfferForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser || !activeListingForOffer) return;

  const itemTitle = document.getElementById("offer-item-title").value;
  const itemDesc = document.getElementById("offer-item-desc").value;
  const itemMsg = document.getElementById("offer-item-msg").value;
  const targetId = activeListingForOffer.id || activeListingForOffer._id;

  try {
    await api.proposeOffer({
      listingId: targetId,
      proposedItemTitle: itemTitle,
      proposedItemDescription: itemDesc,
      message: itemMsg
    });

    closeModal(appDOM.offerOverlay);
    showToast("Swap proposal submitted successfully!");
    openPage('dashboard', 'outgoing-offers');
  } catch (err) {
    showToast("Error proposing swap: " + err.message);
  }
});

// --- Create Listing Submit ---
let selectedBase64Image = "";

// Image Reader Setup
document.getElementById("listing-img").addEventListener("change", function(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = function(event) {
    selectedBase64Image = event.target.result;
  };
  reader.readAsDataURL(file);
});

document.getElementById("listing-trade-type").addEventListener("change", function(e) {
  const val = e.target.value;
  const priceGroup = document.getElementById("group-price");
  const barterGroup = document.getElementById("group-barter");
  const rentGroup = document.getElementById("group-rent");

  if (val === 'sell') {
    if (priceGroup) priceGroup.style.display = "block";
    if (barterGroup) barterGroup.style.display = "none";
    if (rentGroup) rentGroup.style.display = "none";
  } else if (val === 'rent') {
    if (priceGroup) priceGroup.style.display = "none";
    if (barterGroup) barterGroup.style.display = "none";
    if (rentGroup) rentGroup.style.display = "block";
  } else if (val === 'barter') {
    if (priceGroup) priceGroup.style.display = "none";
    if (barterGroup) barterGroup.style.display = "block";
    if (rentGroup) rentGroup.style.display = "none";
  } else {
    if (priceGroup) priceGroup.style.display = "none";
    if (barterGroup) barterGroup.style.display = "none";
    if (rentGroup) rentGroup.style.display = "none";
  }
});

appDOM.createListingForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser) return;

  const title = document.getElementById("listing-title").value;
  const category = document.getElementById("listing-category").value;
  const condition = document.getElementById("listing-condition").value;
  const tradeType = document.getElementById("listing-trade-type").value;
  const price = document.getElementById("listing-price").value;
  const rentPrice = document.getElementById("listing-rent-price") ? document.getElementById("listing-rent-price").value : "";
  const barterFor = document.getElementById("listing-barter-for").value;
  const description = document.getElementById("listing-desc").value;
  const location = document.getElementById("listing-loc").value;

  let finalImg = selectedBase64Image;
  if (!finalImg) {
    const catsMap = {
      Electronics: "https://images.unsplash.com/photo-1588508065123-287b28e013da?auto=format&fit=crop&w=600&q=80",
      Books: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=600&q=80",
      Tools: "https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?auto=format&fit=crop&w=600&q=80",
      Furniture: "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=600&q=80",
      Clothing: "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?auto=format&fit=crop&w=600&q=80",
      "Home-grown & Garden": "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=600&q=80",
      "Toys & Games": "https://images.unsplash.com/photo-1558060370-d644479cb6f7?auto=format&fit=crop&w=600&q=80",
      "Sports & Outdoors": "https://images.unsplash.com/photo-1517649763962-0c623066013b?auto=format&fit=crop&w=600&q=80",
      "Kitchen & Home": "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=600&q=80"
    };
    finalImg = catsMap[category] || "https://images.unsplash.com/photo-1588508065123-287b28e013da?auto=format&fit=crop&w=600&q=80";
  }

  const body = {
    title,
    description,
    condition,
    tradeType,
    category,
    location: location || currentUser.location,
    imageUrls: [finalImg]
  };

  if (tradeType === 'sell') body.price = Number(price);
  if (tradeType === 'rent') body.rentPrice = Number(rentPrice);
  if (tradeType === 'barter') body.barterFor = barterFor;

  try {
    await api.createListing(body);
    selectedBase64Image = "";
    appDOM.createListingForm.reset();
    closePage("create-listing-page");
    showToast("Your listing has been posted successfully!");
    openPage('dashboard', 'my-listings');
  } catch (err) {
    showToast("Failed to create listing: " + err.message);
  }
});

// --- Dashboard Panel Tab Control ---
async function renderDashboard(activeTab = "my-listings") {
  // Set tab active
  document.querySelectorAll(".sidebar-menu .menu-item").forEach(btn => {
    btn.classList.remove("active");
    if (btn.getAttribute("onclick").includes(activeTab)) {
      btn.classList.add("active");
    }
  });

  document.querySelectorAll(".dashboard-panel").forEach(panel => {
    panel.classList.remove("active");
  });

  const targetPanel = document.getElementById(`panel-${activeTab}`);
  if (targetPanel) targetPanel.classList.add("active");

  const currentUserId = currentUser.id || currentUser._id;

  try {
    if (activeTab === "my-listings") {
      const grid = document.getElementById("dash-my-listings");
      grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:20px; color:var(--text-muted);">Loading listings...</div>`;
      
      const myList = await api.getListings({ owner: currentUserId, status: "all" });

      if (myList.length === 0) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">You have not listed any items yet.</div>`;
        return;
      }

      grid.innerHTML = myList.map(item => {
        const itemId = item.id || item._id;
        return `
          <div class="dash-card">
            <img src="${item.images[0] || '/uploads/placeholder.png'}" alt="">
            <h4>${item.title}</h4>
            <div class="dash-card-status">Status: ${item.status}</div>
            <div class="dash-card-actions">
              <button class="btn-secondary btn-xs" onclick="deleteListing('${itemId}')">Delete</button>
              ${item.status === 'active' ? `<button class="btn-primary btn-xs" onclick="markCompleted('${itemId}')">Mark Traded</button>` : ''}
            </div>
          </div>
        `;
      }).join("");
    } 
    
    else if (activeTab === "incoming-offers") {
      const container = document.getElementById("dash-incoming-offers");
      container.innerHTML = `<div style="text-align:center; padding:20px; color:var(--text-muted);">Loading incoming offers...</div>`;
      
      const incoming = await api.getIncomingOffers();

      if (incoming.length === 0) {
        container.innerHTML = `<div class="empty-state">No incoming barter offers yet.</div>`;
        return;
      }

      container.innerHTML = `
        <div class="offer-list">
          ${incoming.map(offer => {
            const offerId = offer.id || offer._id;
            const l = offer.listing || { title: "Deleted Item" };
            const offerer = offer.offerer || { username: "Guest User", phone: "N/A" };
            
            let actionButtons = "";
            if (offer.status === "pending") {
              actionButtons = `
                <div class="offer-actions">
                  <button class="btn-secondary btn-xs" onclick="respondOffer('${offerId}', 'rejected')">Decline</button>
                  <button class="btn-primary btn-xs" onclick="respondOffer('${offerId}', 'accepted')">Accept Swap</button>
                </div>
              `;
            } else {
              actionButtons = `
                <span class="status-badge ${offer.status}">${offer.status}</span>
              `;
            }

            return `
              <div class="offer-item">
                <div class="offer-info">
                  <h4>Proposed swap on: "<strong>${l.title}</strong>"</h4>
                  <div class="offer-desc">
                    <strong>Offered Item:</strong> ${offer.proposedItemTitle}<br>
                    <strong>Description:</strong> ${offer.proposedItemDescription}<br>
                    ${offer.message ? `<strong>Note:</strong> "${offer.message}"` : ""}
                  </div>
                  <div class="offer-meta">
                    <span>From: ${offerer.username}</span>
                    <span>Contact: ${offerer.phone}</span>
                    <span>Sent: ${new Date(offer.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <div>
                  ${actionButtons}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    } 
    
    else if (activeTab === "outgoing-offers") {
      const container = document.getElementById("dash-outgoing-offers");
      container.innerHTML = `<div style="text-align:center; padding:20px; color:var(--text-muted);">Loading outgoing offers...</div>`;
      
      const outgoing = await api.getOutgoingOffers();

      if (outgoing.length === 0) {
        container.innerHTML = `<div class="empty-state">You have not proposed any swaps yet.</div>`;
        return;
      }

      container.innerHTML = `
        <div class="offer-list">
          ${outgoing.map(offer => {
            const l = offer.listing || { title: "Deleted Item" };
            const owner = l.owner || { username: "Someone" };

            return `
              <div class="offer-item">
                <div class="offer-info">
                  <h4>Swap proposed on: "<strong>${l.title}</strong>"</h4>
                  <div class="offer-desc">
                    <strong>Your Offer:</strong> ${offer.proposedItemTitle}<br>
                    <strong>Description:</strong> ${offer.proposedItemDescription}
                  </div>
                  <div class="offer-meta">
                    <span>Listing Owner: ${owner.username}</span>
                    <span>Sent: ${new Date(offer.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <div>
                  <span class="status-badge ${offer.status}">${offer.status}</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }
  } catch (err) {
    showToast("Error rendering dashboard: " + err.message);
  }
}

// --- Dashboard Actions ---
async function deleteListing(listingId) {
  if (!confirm("Are you sure you want to delete this listing?")) return;
  try {
    await api.deleteListing(listingId);
    showToast("Listing removed successfully");
    renderDashboard("my-listings");
  } catch (err) {
    showToast("Failed to delete listing: " + err.message);
  }
}

async function markCompleted(listingId) {
  try {
    await api.updateListing(listingId, { status: "completed" });
    showToast("Listing marked as completed/traded!");
    renderDashboard("my-listings");
  } catch (err) {
    showToast("Failed to complete transaction: " + err.message);
  }
}

async function respondOffer(offerId, status) {
  try {
    await api.respondToOffer(offerId, status);
    if (status === "accepted") {
      showToast("Exchange Offer Accepted!");
    } else {
      showToast("Exchange Offer Declined.");
    }
    renderDashboard("incoming-offers");
  } catch (err) {
    showToast("Error updating offer: " + err.message);
  }
}

// --- User Credentials (Auth) Pages ---
let authModeState = 'login';

function renderAuthForm(mode) {
  authModeState = mode;
  const title = document.getElementById("auth-form-title");
  const sub = document.getElementById("auth-form-sub");
  const fields = document.getElementById("auth-additional-fields");
  const btn = document.getElementById("auth-submit-btn");
  const toggleText = document.getElementById("auth-toggle-text");

  appDOM.authForm.reset();

  if (mode === 'login') {
    title.innerText = "Welcome back";
    sub.innerText = "Sign in to access your dashboard and swaps";
    fields.style.display = "none";
    btn.innerText = "Sign In";
    toggleText.innerHTML = `Don't have an account? <span onclick="renderAuthForm('register')">Sign up</span>`;
  } else {
    title.innerText = "Create an account";
    sub.innerText = "Join your neighborhood swapping marketplace";
    fields.style.display = "block";
    btn.innerText = "Create Account";
    toggleText.innerHTML = `Already have an account? <span onclick="renderAuthForm('login')">Sign in</span>`;
  }
}

appDOM.authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("auth-email").value;
  const password = document.getElementById("auth-password").value;

  try {
    if (authModeState === 'login') {
      if (!password || !email) {
        showToast("Please enter email and password");
        return;
      }
      const data = await api.login(email, password);
      currentUser = data.user;
      currentToken = data.token;
      localStorage.setItem("swapiy_current_user", JSON.stringify(currentUser));
      localStorage.setItem("swapiy_token", currentToken);
      
      closePage("auth-page");
      updateNavbar();
      showToast(`Welcome back, ${currentUser.username}!`);
      renderListings();
    } else {
      const username = document.getElementById("auth-username").value;
      const phone = document.getElementById("auth-phone").value;
      const location = document.getElementById("auth-location").value;

      if (!username || !phone || !location || !email || !password) {
        showToast("Please fill in all registration fields");
        return;
      }

      const data = await api.register(username, email, password, phone, location);
      currentUser = data.user;
      currentToken = data.token;
      localStorage.setItem("swapiy_current_user", JSON.stringify(currentUser));
      localStorage.setItem("swapiy_token", currentToken);

      closePage("auth-page");
      updateNavbar();
      showToast(`Account created! Welcome, ${currentUser.username}!`);
      renderListings();
    }
  } catch (err) {
    showToast(err.message || "Authentication failed. Double check your credentials.");
  }
});

// --- Search and Filters ---
appDOM.navSearchInput.addEventListener("input", (e) => {
  currentFilters.search = e.target.value;
  renderListings();
});

// Category filtering click handlers
appDOM.categoryExploreCards.forEach(card => {
  card.addEventListener("click", () => {
    const cat = card.getAttribute("data-cat");
    
    // Toggle active state
    if (currentFilters.category === cat) {
      currentFilters.category = "";
      card.style.borderColor = "var(--border-color)";
      card.style.backgroundColor = "var(--card-bg)";
    } else {
      // Clear other active colors
      appDOM.categoryExploreCards.forEach(c => {
        c.style.borderColor = "var(--border-color)";
        c.style.backgroundColor = "var(--card-bg)";
      });
      currentFilters.category = cat;
      card.style.borderColor = "var(--primary-green)";
      card.style.backgroundColor = "var(--accent-light)";
    }
    
    // Scroll down to listings
    const targetScroll = document.querySelector(".listings-section");
    if (targetScroll) {
      targetScroll.scrollIntoView({ behavior: 'smooth' });
    }
    
    renderListings();
  });
});

// Action hooks
appDOM.exploreListingsBtn.addEventListener("click", () => {
  const targetScroll = document.querySelector(".listings-section");
  if (targetScroll) {
    targetScroll.scrollIntoView({ behavior: 'smooth' });
  }
});

appDOM.listFirstItemBtn.addEventListener("click", () => {
  openPage('create-listing');
});

appDOM.headerListBtn.addEventListener("click", () => {
  openPage('create-listing');
});

// --- Initial Launch Setup ---
window.addEventListener("DOMContentLoaded", () => {
  updateNavbar();
  renderListings();

  // Initialize filter tabs listener
  const filterTabBtns = document.querySelectorAll(".filter-tab");
  filterTabBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const type = btn.getAttribute("data-trade-type");
      currentFilters.tradeType = type;
      filterTabBtns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      renderListings();
    });
  });
});
