// ==================== BUS LIST MODULE WITH ORDER NO, ROLE-BASED FILTERING AND BUS HISTORY ====================

let filteredBuses = [];
let currentPage = 1;
const rowsPerPage = 100;
let currentSort = { column: 'slno', direction: 'asc' };

// Filter state for multi-select - EACH FILTER HAS ITS OWN ARRAY
let filterState = {
    makeType: [],
    busClass: [],
    depot: [],
    workshop: [],
    district: [],
    classDetail: []  // This is separate from busClass
};

// Track which dropdowns are open
let openDropdown = null;

// Workshop Incharge mapping - map username to actual workshop name as stored in fleet_data
const BUSLIST_WORKSHOP_MAPPING = {
    "CWS": "Central Works",
    "cws": "Central Works",
    "RWM": "Regional Workshop Mavelikkara",
    "rwm": "Regional Workshop Mavelikkara",
    "RWA": "Regional Workshop Aluva",
    "rwa": "Regional Workshop Aluva",
    "RWE": "Regional Workshop Edappal",
    "rwe": "Regional Workshop Edappal",
    "RWK": "Regional Workshop Kozhikkode",
    "rwk": "Regional Workshop Kozhikkode"
};

// Helper function to get workshop name from username (case-insensitive)
function getWorkshopFromMapping(username) {
    if (!username) return null;
    if (BUSLIST_WORKSHOP_MAPPING[username]) {
        return BUSLIST_WORKSHOP_MAPPING[username];
    }
    var upperUsername = username.toUpperCase();
    if (BUSLIST_WORKSHOP_MAPPING[upperUsername]) {
        return BUSLIST_WORKSHOP_MAPPING[upperUsername];
    }
    var lowerUsername = username.toLowerCase();
    if (BUSLIST_WORKSHOP_MAPPING[lowerUsername]) {
        return BUSLIST_WORKSHOP_MAPPING[lowerUsername];
    }
    return null;
}

function safeToString(value) {
    if (value === null || value === undefined) return "";
    return String(value);
}

function getUserFilteredBuses(fleetData) {
    if (!fleetData || fleetData.length === 0) return [];
    var user = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    var role = user.role;
    var username = user.username;
    console.log("Filtering buses for user:", username, "Role:", role);
    
    if (role === 'admin' || role === 'supervisor') {
        console.log("Admin/Supervisor - showing all", fleetData.length, "buses");
        return fleetData;
    }
    
    if (role === 'workshopincharge') {
        var userWorkshop = getWorkshopFromMapping(username);
        if (!userWorkshop) {
            var workshopsInData = [...new Set(fleetData.map(b => safeToString(b.workshop)))];
            var matchingWorkshop = workshopsInData.find(w => 
                w.toLowerCase() === username.toLowerCase() || 
                w.toLowerCase().includes(username.toLowerCase())
            );
            if (matchingWorkshop) {
                userWorkshop = matchingWorkshop;
                console.log("Found workshop match:", username, "->", userWorkshop);
            } else {
                console.warn("Workshop incharge", username, "not found in mapping");
                return [];
            }
        }
        var filtered = fleetData.filter(function(bus) {
            var busWorkshop = safeToString(bus.workshop);
            return busWorkshop === userWorkshop;
        });
        console.log("Workshop Incharge (" + username + ") - mapped to workshop: \"" + userWorkshop + "\", showing " + filtered.length + " buses");
        return filtered;
    }
    
    if (role === 'operator') {
        var filtered = fleetData.filter(function(bus) {
            var busDepot = safeToString(bus.depot);
            return busDepot === username;
        });
        console.log("Operator (" + username + ") - showing " + filtered.length + " buses under depot: " + username);
        return filtered;
    }
    
    return fleetData;
}

function formatOrderDisplayForBusList(orderNo, orderDate) {
    if (!orderNo && !orderDate) return "—";
    try {
        if (orderNo && orderDate) {
            var formattedDate = String(orderDate).split('-').reverse().join('/');
            return escapeHtml(orderNo) + '<br><small style="font-size:0.65rem; color:#e67e22;">dated: ' + formattedDate + '</small>';
        }
        if (orderNo) return escapeHtml(orderNo);
        if (orderDate) {
            var formattedDate = String(orderDate).split('-').reverse().join('/');
            return "dated: " + formattedDate;
        }
        return "—";
    } catch(e) {
        return orderNo || orderDate || "—";
    }
}

function calculateBusAge(registrationDate) {
    if (!registrationDate) return null;
    try {
        var dateStr = String(registrationDate);
        if (!isNaN(dateStr) && dateStr.length > 0 && dateStr.length < 6) {
            var excelDate = parseInt(dateStr);
            if (excelDate > 25569 && excelDate < 50000) {
                var date = new Date((excelDate - 25569) * 86400 * 1000);
                var today = new Date();
                var age = (today - date) / (1000 * 60 * 60 * 24 * 365.25);
                return age > 0 ? age : 0;
            }
        }
        var birthDate = new Date(dateStr);
        if (isNaN(birthDate.getTime())) {
            if (dateStr.includes('/')) {
                var parts = dateStr.split('/');
                if (parts.length === 3) {
                    birthDate = new Date(parts[2], parts[1] - 1, parts[0]);
                }
            }
        }
        if (isNaN(birthDate.getTime())) return null;
        var today = new Date();
        var age = (today - birthDate) / (1000 * 60 * 60 * 24 * 365.25);
        return age > 0 ? age : 0;
    } catch(e) {
        console.warn("Error calculating age for:", registrationDate, e);
        return null;
    }
}

function formatBusDate(registrationDate) {
    if (!registrationDate) return "";
    try {
        var str = String(registrationDate);
        if (str.includes('/') && str.length <= 10) return str;
        if (!isNaN(str) && str.length > 0 && str.length < 6) {
            var excelDate = parseInt(str);
            if (excelDate > 25569 && excelDate < 50000) {
                var date = new Date((excelDate - 25569) * 86400 * 1000);
                var day = date.getDate().toString().padStart(2, '0');
                var month = (date.getMonth() + 1).toString().padStart(2, '0');
                var year = date.getFullYear();
                if (year > 1900 && year < 2100) return day + '/' + month + '/' + year;
            }
        }
        if (str.includes('-')) {
            var parts = str.split('-');
            if (parts.length === 3) {
                if (parts[0].length === 4) return parts[2] + '/' + parts[1] + '/' + parts[0];
                else if (parts[2].length === 4) return parts[0] + '/' + parts[1] + '/' + parts[2];
            }
        }
        var parsedDate = new Date(str);
        if (!isNaN(parsedDate.getTime())) {
            var day = parsedDate.getDate().toString().padStart(2, '0');
            var month = (parsedDate.getMonth() + 1).toString().padStart(2, '0');
            var year = parsedDate.getFullYear();
            if (year > 1900 && year < 2100) return day + '/' + month + '/' + year;
        }
        return str;
    } catch(e) {
        console.warn("Error formatting date:", registrationDate, e);
        return String(registrationDate);
    }
}

function initBusList() {
    console.log("Initializing bus list with role-based filtering...");
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() { initBusListInternal(); });
    } else {
        initBusListInternal();
    }
}

function initBusListInternal() {
    var tbody = document.getElementById("fullBusTableBody");
    if (!tbody) {
        console.warn("fullBusTableBody not found, waiting...");
        setTimeout(initBusListInternal, 100);
        return;
    }
    var fleetData = window.fleetData || (typeof fleetData !== 'undefined' ? fleetData : null);
    if (!fleetData || fleetData.length === 0) {
        console.warn("No fleet data available");
        tbody.innerHTML = '<tr><td colspan="15" style="text-align:center;">No data available. Please upload Excel file in Dashboard.</td></tr>';
        return;
    }
    console.log("Bus list init with", fleetData.length, "total buses in master fleet");
    if (!window.fleetData && fleetData) window.fleetData = fleetData;
    
    // Reset filter state before populating
    filterState = {
        makeType: [],
        busClass: [],
        depot: [],
        workshop: [],
        district: [],
        classDetail: []
    };
    
    updateFilterOptions();
    setupMultiSelects();
    hardRefreshBusList();
    attachEventListeners();
    setupCollapsibleFilter();
}

function hardRefreshBusList() {
    console.log("=== HARD REFRESH BUS LIST ===");
    var fleetData = window.fleetData || (typeof fleetData !== 'undefined' ? fleetData : null);
    if (!fleetData || fleetData.length === 0) {
        console.warn("No fleet data available for refresh");
        var tbody = document.getElementById("fullBusTableBody");
        if (tbody) tbody.innerHTML = '<tr><td colspan="15" style="text-align:center;">No data available. Please upload Excel file.</td></tr>';
        return;
    }
    var sourceData = getUserFilteredBuses(fleetData);
    console.log("Source data after role filtering has", sourceData.length, "buses (out of", fleetData.length, "total)");
    
    var searchTerm = document.getElementById("universalSearch") ? document.getElementById("universalSearch").value : "";
    var ageFrom = document.getElementById("ageFrom") ? document.getElementById("ageFrom").value : null;
    var ageTo = document.getElementById("ageTo") ? document.getElementById("ageTo").value : null;
    if (ageFrom !== undefined && ageFrom !== null && ageFrom !== "") ageFrom = parseFloat(ageFrom);
    else ageFrom = null;
    if (ageTo !== undefined && ageTo !== null && ageTo !== "") ageTo = parseFloat(ageTo);
    else ageTo = null;
    
    var results = [];
    for (var i = 0; i < sourceData.length; i++) {
        var bus = sourceData[i];
        var computedAge = null;
        if (bus.registrationDate) computedAge = calculateBusAge(bus.registrationDate);
        results.push({ ...bus, computedAge: computedAge });
    }
    console.log("Total buses before filters:", results.length);
    
    // ============================================================
    // APPLY SEARCH FILTER
    // ============================================================
    if (searchTerm && searchTerm.trim() !== "") {
        var term = searchTerm.toLowerCase().trim();
        results = results.filter(function(bus) {
            var formattedDate = formatBusDate(bus.registrationDate);
            return (bus.busNo && safeToString(bus.busNo).toLowerCase().includes(term)) ||
                   (bus.regNo && safeToString(bus.regNo).toLowerCase().includes(term)) ||
                   safeToString(formattedDate).toLowerCase().includes(term) ||
                   (bus.computedAge !== null && safeToString(bus.computedAge).includes(term)) ||
                   (bus.makeType && safeToString(bus.makeType).toLowerCase().includes(term)) ||
                   (bus.busClass && safeToString(bus.busClass).toLowerCase().includes(term)) ||
                   (bus.depot && safeToString(bus.depot).toLowerCase().includes(term)) ||
                   (bus.workshop && safeToString(bus.workshop).toLowerCase().includes(term)) ||
                   (bus.classDetail && safeToString(bus.classDetail).toLowerCase().includes(term)) ||
                   (bus.district && safeToString(bus.district).toLowerCase().includes(term)) ||
                   (bus.engineNo && safeToString(bus.engineNo).toLowerCase().includes(term)) ||
                   (bus.chassisNo && safeToString(bus.chassisNo).toLowerCase().includes(term)) ||
                   (bus.orderNo && safeToString(bus.orderNo).toLowerCase().includes(term));
        });
        console.log("After search filter:", results.length);
    }
    
    // ============================================================
    // APPLY MULTI-SELECT FILTERS - EACH FILTER APPLIED SEPARATELY
    // ============================================================
    
    // 1. Depot Filter
    if (filterState.depot && filterState.depot.length > 0) {
        results = results.filter(function(bus) {
            var busDepot = safeToString(bus.depot);
            return filterState.depot.indexOf(busDepot) !== -1;
        });
        console.log("After depot filter:", results.length);
    }
    
    // 2. Make & Type Filter
    if (filterState.makeType && filterState.makeType.length > 0) {
        results = results.filter(function(bus) {
            var busMakeType = safeToString(bus.makeType);
            return filterState.makeType.indexOf(busMakeType) !== -1;
        });
        console.log("After makeType filter:", results.length);
    }
    
    // 3. Bus Class Filter
    if (filterState.busClass && filterState.busClass.length > 0) {
        results = results.filter(function(bus) {
            var busClass = safeToString(bus.busClass);
            return filterState.busClass.indexOf(busClass) !== -1;
        });
        console.log("After busClass filter:", results.length);
    }
    
    // 4. Workshop Filter
    if (filterState.workshop && filterState.workshop.length > 0) {
        results = results.filter(function(bus) {
            var busWorkshop = safeToString(bus.workshop);
            return filterState.workshop.indexOf(busWorkshop) !== -1;
        });
        console.log("After workshop filter:", results.length);
    }
    
    // 5. District Filter
    if (filterState.district && filterState.district.length > 0) {
        results = results.filter(function(bus) {
            var busDistrict = safeToString(bus.district);
            return filterState.district.indexOf(busDistrict) !== -1;
        });
        console.log("After district filter:", results.length);
    }
    
    // 6. Class Detail Filter - THIS IS SEPARATE FROM BUS CLASS
    if (filterState.classDetail && filterState.classDetail.length > 0) {
        results = results.filter(function(bus) {
            var busClassDetail = safeToString(bus.classDetail);
            return filterState.classDetail.indexOf(busClassDetail) !== -1;
        });
        console.log("After classDetail filter:", results.length);
    }
    
    // ============================================================
    // APPLY AGE RANGE FILTER
    // ============================================================
    if (ageFrom !== null && ageFrom !== "" && !isNaN(ageFrom)) {
        results = results.filter(function(bus) { 
            return bus.computedAge !== null && bus.computedAge >= ageFrom; 
        });
        console.log("After ageFrom filter:", results.length);
    }
    if (ageTo !== null && ageTo !== "" && !isNaN(ageTo)) {
        results = results.filter(function(bus) { 
            return bus.computedAge !== null && bus.computedAge <= ageTo; 
        });
        console.log("After ageTo filter:", results.length);
    }
    
    filteredBuses = results;
    var filteredCountSpan = document.getElementById("filteredCount");
    var totalFilteredSpan = document.getElementById("totalFilteredCount");
    if (filteredCountSpan) filteredCountSpan.innerText = filteredBuses.length;
    if (totalFilteredSpan) totalFilteredSpan.innerText = filteredBuses.length;
    
    currentPage = 1;
    sortFilteredBuses();
    renderBusTable();
    updatePaginationInfo();
    console.log("Hard refresh complete. Showing", filteredBuses.length, "buses");
}

// ============================================================
// FIX: updateFilterOptions - Get unique values from FULL master fleet data
// NOT from role-filtered data. This ensures all filter options are available.
// ============================================================
function updateFilterOptions() {
    // Get the FULL master fleet data (not role-filtered)
    var fleetData = window.fleetData || (typeof fleetData !== 'undefined' ? fleetData : null);
    if (!fleetData || fleetData.length === 0) return;
    
    // IMPORTANT: Use the FULL fleet data, NOT getUserFilteredBuses()
    // This ensures all unique values from the entire fleet are available in filters
    console.log("Updating filter options from FULL master fleet data (", fleetData.length, "buses)");
    
    try {
        // Get unique values from FULL fleet data
        var makeTypes = [...new Set(fleetData.map(function(b) { 
            return safeToString(b.makeType); 
        }).filter(function(m) { 
            return m && m !== "Unknown" && m !== "N/A" && m !== ""; 
        }))].sort();
        
        var classes = [...new Set(fleetData.map(function(b) { 
            return safeToString(b.busClass); 
        }).filter(function(c) { 
            return c && c !== "Unknown" && c !== ""; 
        }))].sort();
        
        var depots = [...new Set(fleetData.map(function(b) { 
            return safeToString(b.depot); 
        }).filter(function(d) { 
            return d && d !== "Unknown" && d !== "" && d !== "N/A"; 
        }))].sort();
        
        var workshops = [...new Set(fleetData.map(function(b) { 
            return safeToString(b.workshop); 
        }).filter(function(w) { 
            return w && w !== "Unknown" && w !== ""; 
        }))].sort();
        
        var districts = [...new Set(fleetData.map(function(b) { 
            return safeToString(b.district); 
        }).filter(function(d) { 
            return d && d !== "" && d !== "Unknown"; 
        }))].sort();
        
        var classDetails = [...new Set(fleetData.map(function(b) { 
            return safeToString(b.classDetail); 
        }).filter(function(cd) { 
            return cd && cd !== "" && cd !== "Unknown"; 
        }))].sort();
        
        console.log("Updated filter options from FULL fleet:");
        console.log("  - MakeTypes:", makeTypes.length, "values");
        console.log("  - Classes:", classes.length, "values");
        console.log("  - Depots:", depots.length, "values");
        console.log("  - Workshops:", workshops.length, "values");
        console.log("  - Districts:", districts.length, "values");
        console.log("  - ClassDetails:", classDetails.length, "values");
        
        // Populate each multi-select with ALL unique values
        populateMultiSelect("makeType", makeTypes);
        populateMultiSelect("busClass", classes);
        populateMultiSelect("depot", depots);
        populateMultiSelect("workshop", workshops);
        populateMultiSelect("district", districts);
        populateMultiSelect("classDetail", classDetails);
        
    } catch (error) {
        console.error("Error updating filter options:", error);
    }
}

function populateMultiSelect(filterId, options) {
    var container = document.getElementById("multi-select-" + filterId);
    if (!container) return;
    var dropdown = container.querySelector('.multi-select-dropdown');
    if (!dropdown) return;
    
    dropdown.innerHTML = '';
    
    // Add header with Select All / Clear All buttons
    var header = document.createElement('div');
    header.className = 'dropdown-header';
    header.style.cssText = 'padding: 8px; border-bottom: 1px solid #e2e8f0; display: flex; gap: 8px;';
    header.innerHTML = `
        <button type="button" class="select-all-btn" style="padding: 4px 8px; font-size: 0.7rem; background: #e67e22; color: white; border: none; border-radius: 4px; cursor: pointer;">Select All</button>
        <button type="button" class="clear-all-btn" style="padding: 4px 8px; font-size: 0.7rem; background: #9ca3af; color: white; border: none; border-radius: 4px; cursor: pointer;">Clear All</button>
    `;
    dropdown.appendChild(header);
    
    // Add options
    for (var i = 0; i < options.length; i++) {
        var opt = options[i];
        var isChecked = filterState[filterId] && filterState[filterId].indexOf(opt) !== -1;
        var div = document.createElement('div');
        div.className = 'dropdown-option';
        div.style.cssText = 'padding: 8px 12px; display: flex; align-items: center; gap: 8px; cursor: pointer; border-bottom: 1px solid #f1f5f9;';
        div.innerHTML = '<input type="checkbox" value="' + escapeHtml(opt) + '" ' + (isChecked ? 'checked' : '') + ' style="cursor: pointer;"><label style="cursor: pointer; flex: 1;">' + escapeHtml(opt) + '</label>';
        dropdown.appendChild(div);
    }
    
    // ============================================================
    // Bind Select All / Clear All buttons with proper event handling
    // ============================================================
    var selectAllBtn = header.querySelector('.select-all-btn');
    var clearAllBtn = header.querySelector('.clear-all-btn');
    
    if (selectAllBtn) {
        selectAllBtn.onclick = function(e) {
            e.stopPropagation();
            var dd = this.closest('.multi-select-dropdown');
            var checkboxes = dd.querySelectorAll('input[type="checkbox"]');
            for (var i = 0; i < checkboxes.length; i++) {
                checkboxes[i].checked = true;
            }
            var fId = dd.closest('.multi-select-container').id.replace('multi-select-', '');
            updateFilterStateFromCheckboxes(fId);
            hardRefreshBusList();
            // Keep dropdown open
            dd.style.display = 'block';
        };
    }
    
    if (clearAllBtn) {
        clearAllBtn.onclick = function(e) {
            e.stopPropagation();
            var dd = this.closest('.multi-select-dropdown');
            var checkboxes = dd.querySelectorAll('input[type="checkbox"]');
            for (var i = 0; i < checkboxes.length; i++) {
                checkboxes[i].checked = false;
            }
            var fId = dd.closest('.multi-select-container').id.replace('multi-select-', '');
            updateFilterStateFromCheckboxes(fId);
            hardRefreshBusList();
            // Keep dropdown open
            dd.style.display = 'block';
        };
    }
    
    // ============================================================
    // Bind checkbox change events
    // ============================================================
    var checkboxes = dropdown.querySelectorAll('input[type="checkbox"]');
    for (var j = 0; j < checkboxes.length; j++) {
        var cb = checkboxes[j];
        cb.onchange = function() {
            var dd = this.closest('.multi-select-dropdown');
            var fId = dd.closest('.multi-select-container').id.replace('multi-select-', '');
            updateFilterStateFromCheckboxes(fId);
            hardRefreshBusList();
            // Keep dropdown open
            dd.style.display = 'block';
        };
    }
    
    updateSelectedTags(filterId);
    updateButtonText(filterId);
}

function updateSelectedTags(filterId) {
    var tagsContainer = document.getElementById("tags-" + filterId);
    if (!tagsContainer) return;
    var selected = filterState[filterId] || [];
    tagsContainer.innerHTML = '';
    tagsContainer.style.display = selected.length > 0 ? 'flex' : 'none';
    tagsContainer.style.flexWrap = 'wrap';
    tagsContainer.style.gap = '5px';
    tagsContainer.style.marginTop = '8px';
    for (var i = 0; i < selected.length; i++) {
        var value = selected[i];
        var tag = document.createElement('span');
        tag.className = 'tag';
        tag.style.cssText = 'display: inline-flex; align-items: center; gap: 6px; background: #e2e8f0; padding: 4px 10px; border-radius: 20px; font-size: 0.7rem;';
        tag.innerHTML = escapeHtml(value) + ' <i class="fas fa-times" style="cursor: pointer; color: #dc2626;" data-filter="' + filterId + '" data-value="' + escapeHtml(value) + '"></i>';
        tagsContainer.appendChild(tag);
    }
    var icons = tagsContainer.querySelectorAll('.fa-times');
    for (var i = 0; i < icons.length; i++) {
        var icon = icons[i];
        icon.addEventListener('click', function(e) {
            e.stopPropagation();
            var filter = this.getAttribute('data-filter');
            var value = this.getAttribute('data-value');
            removeFilterValue(filter, value);
        });
    }
}

function removeFilterValue(filterId, value) {
    if (!filterState[filterId]) filterState[filterId] = [];
    filterState[filterId] = filterState[filterId].filter(function(v) { return v !== value; });
    var container = document.getElementById("multi-select-" + filterId);
    if (container) {
        var checkbox = container.querySelector('input[value="' + value.replace(/"/g, '&quot;') + '"]');
        if (checkbox) checkbox.checked = false;
    }
    updateSelectedTags(filterId);
    updateButtonText(filterId);
    hardRefreshBusList();
}

function updateButtonText(filterId) {
    var btn = document.getElementById("btn-" + filterId);
    if (!btn) return;
    var selectedCount = (filterState[filterId] || []).length;
    var btnText = btn.querySelector('.btn-text');
    var countSpan = btn.querySelector('.selected-count');
    if (btnText) btnText.textContent = selectedCount > 0 ? selectedCount + " selected" : 'Select';
    if (countSpan) {
        countSpan.textContent = selectedCount > 0 ? selectedCount : '';
        countSpan.style.display = selectedCount > 0 ? 'inline-block' : 'none';
    }
}

// ============================================================
// Update filter state from checkbox values
// ============================================================
function updateFilterStateFromCheckboxes(filterId) {
    var container = document.getElementById("multi-select-" + filterId);
    if (!container) return;
    var checkboxes = container.querySelectorAll('input[type="checkbox"]:checked');
    var selectedValues = [];
    for (var i = 0; i < checkboxes.length; i++) {
        selectedValues.push(checkboxes[i].value);
    }
    filterState[filterId] = selectedValues;
    updateSelectedTags(filterId);
    updateButtonText(filterId);
}

function setupMultiSelects() {
    var filterIds = ['makeType', 'busClass', 'depot', 'workshop', 'district', 'classDetail'];
    for (var fi = 0; fi < filterIds.length; fi++) {
        var filterId = filterIds[fi];
        var container = document.getElementById("multi-select-" + filterId);
        if (!container) continue;
        var btn = document.getElementById("btn-" + filterId);
        var dropdown = container.querySelector('.multi-select-dropdown');
        if (btn && dropdown) {
            // Style the button
            btn.style.cssText = 'width: 100%; padding: 8px 12px; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; cursor: pointer;';
            btn.innerHTML = '<span class="btn-text">Select</span><span class="selected-count" style="display:none;"></span><i class="fas fa-chevron-down"></i>';
            
            // Style the dropdown
            dropdown.style.cssText = 'position: absolute; top: 100%; left: 0; right: 0; background: white; border: 1px solid #cbd5e1; border-radius: 8px; max-height: 250px; overflow-y: auto; z-index: 1000; display: none; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); margin-top: 2px;';
            
            // ============================================================
            // Toggle dropdown - keep it open until user clicks away
            // ============================================================
            btn.onclick = function(e) {
                e.stopPropagation();
                var dd = this.nextElementSibling;
                var allDrop = document.querySelectorAll('.multi-select-dropdown');
                for (var i = 0; i < allDrop.length; i++) {
                    if (allDrop[i] !== dd) {
                        allDrop[i].style.display = 'none';
                    }
                }
                // Toggle current dropdown
                if (dd.style.display === 'block') {
                    dd.style.display = 'none';
                } else {
                    dd.style.display = 'block';
                    // Update filter state from current checkboxes
                    var fId = dd.closest('.multi-select-container').id.replace('multi-select-', '');
                    updateFilterStateFromCheckboxes(fId);
                }
            };
        }
    }
    
    // ============================================================
    // Close dropdowns when clicking outside
    // ============================================================
    document.addEventListener('click', function(e) {
        var allDrop = document.querySelectorAll('.multi-select-dropdown');
        var isDropdownClick = false;
        for (var i = 0; i < allDrop.length; i++) {
            if (allDrop[i].contains(e.target) || allDrop[i].parentElement.contains(e.target)) {
                isDropdownClick = true;
                break;
            }
        }
        if (!isDropdownClick) {
            for (var i = 0; i < allDrop.length; i++) {
                allDrop[i].style.display = 'none';
            }
        }
    });
}

function setupCollapsibleFilter() {
    var filterToggle = document.getElementById('filterToggle');
    var filterContent = document.getElementById('filterContent');
    if (filterToggle && filterContent) {
        filterToggle.onclick = function() {
            filterToggle.classList.toggle('active');
            if (filterContent.style.display === 'none') filterContent.style.display = 'block';
            else filterContent.style.display = 'none';
        };
    }
}

function sortFilteredBuses() {
    try {
        filteredBuses.sort(function(a, b) {
            var valA, valB;
            switch(currentSort.column) {
                case 'slno': valA = filteredBuses.indexOf(a); valB = filteredBuses.indexOf(b); break;
                case 'busNo': valA = safeToString(a.busNo).toLowerCase(); valB = safeToString(b.busNo).toLowerCase(); break;
                case 'regNo': valA = safeToString(a.regNo).toLowerCase(); valB = safeToString(b.regNo).toLowerCase(); break;
                case 'regDate': valA = a.registrationDate || ""; valB = b.registrationDate || ""; break;
                case 'age': valA = a.computedAge !== null ? a.computedAge : -1; valB = b.computedAge !== null ? b.computedAge : -1; break;
                case 'makeType': valA = safeToString(a.makeType).toLowerCase(); valB = safeToString(b.makeType).toLowerCase(); break;
                case 'busClass': valA = safeToString(a.busClass).toLowerCase(); valB = safeToString(b.busClass).toLowerCase(); break;
                case 'depot': valA = safeToString(a.depot).toLowerCase(); valB = safeToString(b.depot).toLowerCase(); break;
                case 'workshop': valA = safeToString(a.workshop).toLowerCase(); valB = safeToString(b.workshop).toLowerCase(); break;
                case 'classDetail': valA = safeToString(a.classDetail).toLowerCase(); valB = safeToString(b.classDetail).toLowerCase(); break;
                case 'district': valA = safeToString(a.district).toLowerCase(); valB = safeToString(b.district).toLowerCase(); break;
                case 'engineNo': valA = safeToString(a.engineNo).toLowerCase(); valB = safeToString(b.engineNo).toLowerCase(); break;
                case 'chassisNo': valA = safeToString(a.chassisNo).toLowerCase(); valB = safeToString(b.chassisNo).toLowerCase(); break;
                case 'orderNo': valA = safeToString(a.orderNo).toLowerCase(); valB = safeToString(b.orderNo).toLowerCase(); break;
                default: valA = safeToString(a.busNo).toLowerCase(); valB = safeToString(b.busNo).toLowerCase();
            }
            if (valA === valB) return 0;
            var compareResult = valA > valB ? 1 : -1;
            return currentSort.direction === 'asc' ? compareResult : -compareResult;
        });
    } catch (error) { console.error("Error sorting filtered buses:", error); }
}

function renderBusTable() {
    try {
        var tbody = document.getElementById("fullBusTableBody");
        if (!tbody) return;
        var startIndex = (currentPage - 1) * rowsPerPage;
        var endIndex = Math.min(startIndex + rowsPerPage, filteredBuses.length);
        var pageBuses = filteredBuses.slice(startIndex, endIndex);
        if (pageBuses.length === 0) {
            tbody.innerHTML = '<tr><td colspan="15" style="text-align:center;">No buses match your filters.</td></tr>';
            return;
        }
        tbody.innerHTML = "";
        var currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
        var isAdminOrSupervisor = (currentUser.role === 'admin' || currentUser.role === 'supervisor');
        
        for (var idx = 0; idx < pageBuses.length; idx++) {
            var bus = pageBuses[idx];
            var serialNo = startIndex + idx + 1;
            var age = bus.computedAge !== null ? bus.computedAge.toFixed(2) : "N/A";
            var formattedDate = formatBusDate(bus.registrationDate);
            var orderDisplay = formatOrderDisplayForBusList(bus.orderNo, bus.orderDate);
            var row = tbody.insertRow();
            row.insertCell(0).innerText = serialNo;
            row.insertCell(1).innerText = safeToString(bus.busNo) || "—";
            row.insertCell(2).innerText = safeToString(bus.regNo) || "—";
            row.insertCell(3).innerText = formattedDate || "—";
            row.insertCell(4).innerText = age !== "N/A" ? age + " yrs" : "N/A";
            row.insertCell(5).innerText = safeToString(bus.makeType) || "—";
            row.insertCell(6).innerText = safeToString(bus.busClass) || "—";
            row.insertCell(7).innerText = safeToString(bus.depot) || "—";
            row.insertCell(8).innerText = safeToString(bus.workshop) || "—";
            row.insertCell(9).innerText = safeToString(bus.classDetail) || "—";
            row.insertCell(10).innerText = safeToString(bus.district) || "—";
            row.insertCell(11).innerText = safeToString(bus.engineNo) || "—";
            row.insertCell(12).innerText = safeToString(bus.chassisNo) || "—";
            row.insertCell(13).innerHTML = orderDisplay;
            var actionsCell = row.insertCell(14);
            var actionsHtml = '<button class="btn-sm btn-outline view-history-btn" data-busno="' + escapeHtml(String(bus.busNo)) + '" title="View Bus Transfer History" style="padding: 4px 8px; font-size: 0.7rem; cursor: pointer; border: 1px solid #e67e22; background: white; color: #e67e22; margin-right: 5px;"><i class="fas fa-history"></i> History</button>';
            if (isAdminOrSupervisor) {
                actionsHtml += '<button class="btn-sm btn-danger scrap-bus-btn" data-busno="' + escapeHtml(String(bus.busNo)) + '" title="Scrap Bus" style="padding: 4px 8px; font-size: 0.7rem; cursor: pointer; background: #dc2626; color: white; border: none; border-radius: 4px;"><i class="fas fa-trash-alt"></i> Scrap</button>';
            }
            actionsCell.innerHTML = actionsHtml;
        }
        
        var historyBtns = document.querySelectorAll('.view-history-btn');
        for (var i = 0; i < historyBtns.length; i++) {
            historyBtns[i].onclick = function() {
                var busNo = this.getAttribute('data-busno');
                if (window.transfer && window.transfer.showBusHistory) window.transfer.showBusHistory(busNo);
                else alert("Bus history feature is loading. Please try again.");
            };
        }
        var scrapBtns = document.querySelectorAll('.scrap-bus-btn');
        for (var i = 0; i < scrapBtns.length; i++) {
            scrapBtns[i].onclick = function() {
                var busNo = this.getAttribute('data-busno');
                if (window.transfer && window.transfer.showScrapModal) window.transfer.showScrapModal(busNo);
                else if (window.showScrapBusModal) window.showScrapBusModal(busNo);
                else alert("Scrap feature is loading. Please try again.");
            };
        }
        
        var pageStartSpan = document.getElementById("pageStart");
        var pageEndSpan = document.getElementById("pageEnd");
        var pageInfoSpan = document.getElementById("pageInfo");
        if (pageStartSpan) pageStartSpan.innerText = filteredBuses.length > 0 ? startIndex + 1 : 0;
        if (pageEndSpan) pageEndSpan.innerText = endIndex;
        if (pageInfoSpan) pageInfoSpan.innerText = "Page " + currentPage;
        var prevBtn = document.getElementById("prevPageBtn");
        var nextBtn = document.getElementById("nextPageBtn");
        var totalPages = Math.ceil(filteredBuses.length / rowsPerPage);
        if (prevBtn) prevBtn.disabled = currentPage === 1;
        if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
    } catch (error) { console.error("Error rendering bus table:", error); }
}

function updatePaginationInfo() {
    try {
        var totalPages = Math.ceil(filteredBuses.length / rowsPerPage);
        var prevBtn = document.getElementById("prevPageBtn");
        var nextBtn = document.getElementById("nextPageBtn");
        var pageInfoSpan = document.getElementById("pageInfo");
        var pageStartSpan = document.getElementById("pageStart");
        var pageEndSpan = document.getElementById("pageEnd");
        var startIndex = (currentPage - 1) * rowsPerPage;
        var endIndex = Math.min(startIndex + rowsPerPage, filteredBuses.length);
        if (pageStartSpan) pageStartSpan.innerText = filteredBuses.length > 0 ? startIndex + 1 : 0;
        if (pageEndSpan) pageEndSpan.innerText = endIndex;
        if (pageInfoSpan) pageInfoSpan.innerText = "Page " + currentPage + " of " + (totalPages || 1);
        if (prevBtn) prevBtn.disabled = currentPage === 1;
        if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
    } catch (error) { console.error("Error updating pagination:", error); }
}

function clearAllFilters() {
    try {
        filterState = { makeType: [], busClass: [], depot: [], workshop: [], district: [], classDetail: [] };
        var filterIds = ['makeType', 'busClass', 'depot', 'workshop', 'district', 'classDetail'];
        for (var i = 0; i < filterIds.length; i++) {
            var filterId = filterIds[i];
            var container = document.getElementById("multi-select-" + filterId);
            if (container) {
                var checkboxes = container.querySelectorAll('input[type="checkbox"]');
                for (var j = 0; j < checkboxes.length; j++) {
                    checkboxes[j].checked = false;
                }
            }
            updateSelectedTags(filterId);
            updateButtonText(filterId);
        }
        var universalSearch = document.getElementById("universalSearch");
        var ageFrom = document.getElementById("ageFrom");
        var ageTo = document.getElementById("ageTo");
        if (universalSearch) universalSearch.value = "";
        if (ageFrom) ageFrom.value = "";
        if (ageTo) ageTo.value = "";
        hardRefreshBusList();
    } catch (error) { console.error("Error clearing filters:", error); }
}

function exportFilteredData() {
    try {
        if (filteredBuses.length === 0) { alert("No data to export!"); return; }
        var exportData = [];
        for (var idx = 0; idx < filteredBuses.length; idx++) {
            var bus = filteredBuses[idx];
            var orderInfo = "";
            if (bus.orderNo) {
                orderInfo = bus.orderNo;
                if (bus.orderDate) {
                    try { orderInfo += " dated: " + String(bus.orderDate).split('-').reverse().join('/'); } catch(e) {}
                }
            } else if (bus.orderDate) {
                try { orderInfo = "dated: " + String(bus.orderDate).split('-').reverse().join('/'); } catch(e) {}
            }
            exportData.push({
                'Sl. No': idx + 1,
                'Bus No': safeToString(bus.busNo),
                'Reg No': safeToString(bus.regNo),
                'Registration Date': formatBusDate(bus.registrationDate),
                'Age (Years)': bus.computedAge !== null ? bus.computedAge.toFixed(2) : "N/A",
                'Make & Type': safeToString(bus.makeType),
                'Class': safeToString(bus.busClass),
                'Class Detail': safeToString(bus.classDetail),
                'Depot': safeToString(bus.depot),
                'District': safeToString(bus.district),
                'Workshop': safeToString(bus.workshop),
                'Engine No': safeToString(bus.engineNo),
                'Chassis No': safeToString(bus.chassisNo),
                'Order No/Ref. No': orderInfo
            });
        }
        var worksheet = XLSX.utils.json_to_sheet(exportData);
        var workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Filtered Fleet Data");
        XLSX.writeFile(workbook, "kerala_rtc_filtered_" + new Date().toISOString().slice(0,10) + ".xlsx");
        alert("Exported " + filteredBuses.length + " buses successfully!");
        addActivityLog("EXPORT_FILTERED_DATA", "Exported " + filteredBuses.length + " filtered buses to Excel");
    } catch (error) { console.error("Error exporting data:", error); alert("Error exporting data. Please try again."); }
}

function addActivityLog(action, details) {
    try {
        var currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
        var activityLog = JSON.parse(localStorage.getItem("keralaRtcActivityLog") || "[]");
        activityLog.unshift({
            id: Date.now(),
            timestamp: new Date().toISOString(),
            action: action,
            details: details,
            user: currentUser.username || "system",
            role: currentUser.role || "system",
            ip_address: '127.0.0.1'
        });
        if (activityLog.length > 1000) activityLog = activityLog.slice(0, 1000);
        localStorage.setItem("keralaRtcActivityLog", JSON.stringify(activityLog));
    } catch(e) { console.error("Error adding activity log:", e); }
}

function setupSortHandlers() {
    try {
        var headers = document.querySelectorAll("#fullBusTableHead th[data-sort]");
        for (var i = 0; i < headers.length; i++) {
            var header = headers[i];
            var column = header.getAttribute("data-sort");
            if (column === 'actions') { header.style.cursor = 'default'; continue; }
            header.style.cursor = "pointer";
            header.onclick = (function(col) {
                return function() {
                    if (currentSort.column === col) currentSort.direction = currentSort.direction === 'asc' ? 'desc' : 'asc';
                    else { currentSort.column = col; currentSort.direction = 'asc'; }
                    var allHeaders = document.querySelectorAll("#fullBusTableHead th[data-sort]");
                    for (var j = 0; j < allHeaders.length; j++) {
                        allHeaders[j].classList.remove('sort-asc', 'sort-desc');
                        var icon = allHeaders[j].querySelector('.sort-icon');
                        if (icon) icon.className = 'fas fa-sort sort-icon';
                    }
                    this.classList.add(currentSort.direction === 'asc' ? 'sort-asc' : 'sort-desc');
                    var icon = this.querySelector('.sort-icon');
                    if (icon) icon.className = currentSort.direction === 'asc' ? 'fas fa-sort-up sort-icon' : 'fas fa-sort-down sort-icon';
                    sortFilteredBuses();
                    renderBusTable();
                };
            })(column);
        }
    } catch (error) { console.error("Error setting up sort handlers:", error); }
}

function escapeHtml(text) {
    if (!text) return "";
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function attachEventListeners() {
    try {
        console.log("Attaching event listeners...");
        var universalSearch = document.getElementById("universalSearch");
        if (universalSearch) universalSearch.oninput = function() { hardRefreshBusList(); };
        var ageFrom = document.getElementById("ageFrom");
        var ageTo = document.getElementById("ageTo");
        if (ageFrom) ageFrom.oninput = function() { hardRefreshBusList(); };
        if (ageTo) ageTo.oninput = function() { hardRefreshBusList(); };
        var clearBtn = document.getElementById("clearAllFiltersBtn");
        if (clearBtn) clearBtn.onclick = function() { clearAllFilters(); };
        var exportBtn = document.getElementById("exportFilteredBtn");
        if (exportBtn) exportBtn.onclick = function() { exportFilteredData(); };
        var prevBtn = document.getElementById("prevPageBtn");
        var nextBtn = document.getElementById("nextPageBtn");
        if (prevBtn) prevBtn.onclick = function() { if (currentPage > 1) { currentPage--; renderBusTable(); updatePaginationInfo(); } };
        if (nextBtn) nextBtn.onclick = function() { var totalPages = Math.ceil(filteredBuses.length / rowsPerPage); if (currentPage < totalPages) { currentPage++; renderBusTable(); updatePaginationInfo(); } };
        setupSortHandlers();
    } catch (error) { console.error("Error attaching event listeners:", error); }
}

window.buslist = {
    init: initBusList,
    refresh: function() { console.log("Manual refresh called"); hardRefreshBusList(); },
    updateFilters: updateFilterOptions,
    hardRefresh: hardRefreshBusList,
    debug: function() {
        console.log("=== BUS LIST DEBUG ===");
        var fleetData = window.fleetData || (typeof fleetData !== 'undefined' ? fleetData : null);
        console.log("window.fleetData length:", fleetData ? fleetData.length : "undefined");
        console.log("filteredBuses length:", filteredBuses.length);
        console.log("Current depot filter:", filterState.depot);
        console.log("Current makeType filter:", filterState.makeType);
        console.log("Current busClass filter:", filterState.busClass);
        console.log("Current classDetail filter:", filterState.classDetail);
        var user = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
        console.log("Current user role:", user.role, "username:", user.username);
        console.log("Workshop mapping:", BUSLIST_WORKSHOP_MAPPING);
        if (user.role === 'workshopincharge') {
            var mappedWorkshop = getWorkshopFromMapping(user.username);
            console.log("Workshop incharge " + user.username + " mapped to workshop: \"" + mappedWorkshop + "\"");
            if (fleetData && fleetData.length > 0) {
                var workshopsInData = [...new Set(fleetData.map(function(b) { return b.workshop; }))];
                console.log("Workshops available in data:", workshopsInData);
                console.log("Matching buses:", fleetData.filter(function(b) { return b.workshop === mappedWorkshop; }).length);
            }
        }
    }
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initBusList);
else initBusList();