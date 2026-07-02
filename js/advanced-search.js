// ==================== ADVANCED SEARCH & FILTERS ====================

let savedFilters = [];
let activeFilters = {};

function loadSavedFilters() {
    const stored = localStorage.getItem("savedFilters");
    if (stored) {
        try {
            savedFilters = JSON.parse(stored);
        } catch(e) {
            savedFilters = [];
        }
    }
}

function saveFilter(name, filterConfig) {
    const newFilter = {
        id: Date.now(),
        name: name,
        config: filterConfig,
        createdBy: currentUser?.username,
        createdAt: new Date().toISOString()
    };
    savedFilters.push(newFilter);
    localStorage.setItem("savedFilters", JSON.stringify(savedFilters));
    renderSavedFilters();
}

function applyFilter(filterConfig) {
    activeFilters = filterConfig;
    // Trigger data refresh with filters
    if (typeof refreshFilteredData === 'function') {
        refreshFilteredData(filterConfig);
    }
}

function renderAdvancedSearchPanel() {
    const panel = document.getElementById("advancedSearchPanel");
    if (!panel) return;
    
    panel.innerHTML = `
        <div class="advanced-search-container">
            <div class="search-fields-grid">
                <div class="filter-group">
                    <label>Bus Number</label>
                    <input type="text" id="searchBusNo" placeholder="Enter bus number">
                </div>
                <div class="filter-group">
                    <label>Registration Number</label>
                    <input type="text" id="searchRegNo" placeholder="Enter registration number">
                </div>
                <div class="filter-group">
                    <label>Make & Type</label>
                    <select id="searchMakeType"><option value="">All</option></select>
                </div>
                <div class="filter-group">
                    <label>Depot</label>
                    <select id="searchDepot"><option value="">All</option></select>
                </div>
                <div class="filter-group">
                    <label>Age Range (Years)</label>
                    <div class="range-inputs">
                        <input type="number" id="ageMin" placeholder="Min" step="0.5">
                        <span>-</span>
                        <input type="number" id="ageMax" placeholder="Max" step="0.5">
                    </div>
                </div>
                <div class="filter-group">
                    <label>Status</label>
                    <select id="searchStatus"><option value="">All</option><option>Active</option><option>Docked</option><option>Released</option></select>
                </div>
                <div class="filter-group full-width">
                    <label>Date Range</label>
                    <div class="date-range">
                        <input type="date" id="dateFrom" placeholder="From">
                        <input type="date" id="dateTo" placeholder="To">
                    </div>
                </div>
            </div>
            <div class="search-actions">
                <button class="btn btn-primary" onclick="executeAdvancedSearch()"><i class="fas fa-search"></i> Search</button>
                <button class="btn btn-outline" onclick="resetAdvancedSearch()"><i class="fas fa-undo"></i> Reset</button>
                <button class="btn btn-outline" onclick="showSaveFilterDialog()"><i class="fas fa-save"></i> Save Filter</button>
            </div>
            <div class="saved-filters-section">
                <h4>Saved Filters</h4>
                <div id="savedFiltersList"></div>
            </div>
        </div>
    `;
    
    renderSavedFilters();
}

function renderSavedFilters() {
    const container = document.getElementById("savedFiltersList");
    if (!container) return;
    
    container.innerHTML = savedFilters.map(filter => `
        <div class="saved-filter-item">
            <span><i class="fas fa-filter"></i> ${escapeHtml(filter.name)}</span>
            <div class="filter-actions">
                <button class="btn-sm" onclick="applySavedFilter(${filter.id})">Apply</button>
                <button class="btn-sm btn-danger" onclick="deleteSavedFilter(${filter.id})">Delete</button>
            </div>
        </div>
    `).join('');
}