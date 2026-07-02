// ==================== DOCK POSITION MODULE - COMPLETE VERSION ====================

let dockEntries = [];
let dockReasons = [];
let dockTypes = [];
let dockLocations = [];
let currentDockUser = null;
let dockFleetData = [];
let dockChangeRequests = [];
let selectedBusForDock = null;

// Storage keys
const DOCK_STORAGE_KEY = "keralaRtcDockEntries";
const DOCK_CHANGE_REQUESTS_KEY = "keralaRtcDockChangeRequests";

// Predefined lists
const DOCK_REASONS_LIST = [
    "ACCIDENT", "AIR SYSTEM/DOOR RELATED", "ALTERATION", "BODY GLASS RELATED",
    "BODY REPAIRS", "BRAKE RELATED", "BTC/REFURBISHMENT", "CF", "CLASS CONVERSION",
    "CLUTCH", "CROWN", "DDU/QRV/RG2 VALVE", "ELECTRICAL RELATED", "ENGINE", "FIP",
    "FRONT AXLE/I BEAM", "FUEL AND COOLING SYSTEM RELATED", "GEARBOX", "LOW PULLING/OVERHEAT",
    "OIL LEAK", "PREVENTIVE MAINTENANCE", "PROPELLER SHAFT", "RADIATOR", "RELEASING WORK",
    "SCRAP/PARK", "STARTING TROUBLE", "STEERING SYSTEM", "STORE SPARE PARTS", "SUSPENSION RELATED",
    "TYRE ONLY"
];

const DOCK_TYPES_LIST = [
    "ACCIDENT", "ALTERATION", "BTC/REFURBISHMENT", "CF", "RC & STORE ITEMS",
    "RC ITEM", "RELEASING WORK", "RUNNING REPAIRS", "SCRAP/PARK", "STORE ITEMS ALONE"
];

const DOCK_LOCATIONS_LIST = [
    "ADR", "ALP", "ALV", "ANK", "ARD", "ARK", "ATL", "CDM", "CGR", "CHR",
    "CHT", "CLD", "CTL", "CTR", "CTY", "EDT", "EKM", "EMY", "ETP", "GVR",
    "HPD", "IJK", "KDR", "KGD", "KHD", "KKD", "KKM", "KLM", "KLP", "KMG",
    "KMR", "KMY", "KNI", "KNP", "KNR", "KPM", "KPT", "KTD", "KTM", "KTP",
    "KTR", "KYM", "MKD", "MLA", "MLP", "MLT", "MND", "MNR", "MPY", "MVK",
    "MVP", "NBR", "NDD", "NDM", "NPR", "NTA", "PBR", "PDK", "PDM", "PLA",
    "PLD", "PLK", "PLR", "PMN", "PNI", "PNK", "PNR", "PPD", "PPM", "PRK",
    "PSL", "PTA", "PVM", "PVR", "RNI", "SBY", "TDP", "TDY", "TLY", "TPM",
    "TSR", "TSY", "TVL", "TVM", "VDA", "VDK", "VJD", "VKB", "VKM", "VND",
    "VRD", "VTR", "VZM", "PBA", "CWS", "RWM", "RWA", "RWE", "RWK",
    "AUTHORISED SERVICE CENTER", "POLICE CUSTODY"
];

// Workshop Incharge mapping
const WORKSHOP_INCHARGE_MAPPING = {
    "CWS": { workshop: "Central Works", depot: "CWS" },
    "RWM": { workshop: "Regional Workshop Mavelikkara", depot: "RWM" },
    "RWA": { workshop: "Regional Workshop Aluva", depot: "RWA" },
    "RWE": { workshop: "Regional Workshop Edappal", depot: "RWE" },
    "RWK": { workshop: "Regional Workshop Kozhikkode", depot: "RWK" }
};

// ==================== INITIALIZATION ====================

function initDockPosition() {
    console.log("Initializing Dock Position Module...");
    
    currentDockUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    
    if (!currentDockUser || !currentDockUser.username) {
        console.error("No user logged in");
        return;
    }
    
    console.log("Current user:", currentDockUser.username, "Role:", currentDockUser.role);
    
    loadFleetDataForDock();
    loadDockEntriesLocal();
    loadDockChangeRequests();
    setupDropdowns();
    setupDockEventListeners();
    setupDockBusSearch();
    setupRequirementsSuggestions();
    setDefaultDates();
    updateDockUIBasedOnRole();
    renderDockTable();
    
    console.log("Dock Position Module initialized with", dockFleetData.length, "buses,", dockEntries.length, "dock entries");
}

// ==================== FLEET DATA LOADING ====================

function loadFleetDataForDock() {
    try {
        if (typeof window.fleetData !== 'undefined' && window.fleetData && window.fleetData.length > 0) {
            dockFleetData = applyRoleBasedFiltering(window.fleetData);
            console.log("Fleet data loaded from window:", dockFleetData.length, "buses");
            return;
        }
        
        var stored = localStorage.getItem("keralaRtcFleetData");
        if (stored) {
            var parsedData = JSON.parse(stored);
            dockFleetData = applyRoleBasedFiltering(parsedData);
            console.log("Fleet data loaded from localStorage:", dockFleetData.length, "buses");
            return;
        }
        
        console.warn("No fleet data found, using sample data");
        dockFleetData = applyRoleBasedFiltering(getSampleFleetData());
        
    } catch (error) {
        console.error("Error loading fleet data:", error);
        dockFleetData = applyRoleBasedFiltering(getSampleFleetData());
    }
}

function applyRoleBasedFiltering(fleetData) {
    if (!fleetData || fleetData.length === 0) return [];
    
    var role = currentDockUser ? currentDockUser.role : null;
    var username = currentDockUser ? currentDockUser.username : null;
    
    if (role === 'admin' || role === 'supervisor') {
        return fleetData;
    }
    
    if (role === 'workshopincharge') {
        var userWorkshop = WORKSHOP_INCHARGE_MAPPING[username] ? WORKSHOP_INCHARGE_MAPPING[username].workshop : username + " Workshop";
        return fleetData.filter(function(bus) { return bus.workshop === userWorkshop; });
    }
    
    if (role === 'operator') {
        return fleetData.filter(function(bus) { return bus.depot === username; });
    }
    
    return fleetData;
}

function getSampleFleetData() {
    return [
        { busNo: "ATC200", regNo: "KL-01-AB-1234", makeType: "Ashok Leyland", busClass: "ORDINARY", depot: "TVM", workshop: "Central Works", district: "Thiruvananthapuram" },
        { busNo: "ATC201", regNo: "KL-01-AB-1235", makeType: "Tata Motors", busClass: "SUPER DELUXE", depot: "TVM", workshop: "Central Works", district: "Thiruvananthapuram" },
        { busNo: "KLM102", regNo: "KL-02-CD-4567", makeType: "Volvo", busClass: "SWIFT", depot: "KLM", workshop: "KLM Workshop", district: "Kollam" },
        { busNo: "PTA305", regNo: "KL-03-EF-7890", makeType: "Ashok Leyland", busClass: "FAST PASSENGER", depot: "PTA", workshop: "PTA Workshop", district: "Pathanamthitta" },
        { busNo: "EKM045", regNo: "KL-07-GH-2345", makeType: "Ashok Leyland", busClass: "ORDINARY", depot: "EKM", workshop: "Regional Workshop Aluva", district: "Ernakulam" }
    ];
}

// ==================== DROPDOWN SETUP ====================

function setupDropdowns() {
    var reasonSelect = document.getElementById('dockReason');
    if (reasonSelect) {
        reasonSelect.innerHTML = '<option value="">Select Reason for Dock</option>';
        for (var i = 0; i < DOCK_REASONS_LIST.length; i++) {
            var option = document.createElement('option');
            option.value = DOCK_REASONS_LIST[i];
            option.textContent = DOCK_REASONS_LIST[i];
            reasonSelect.appendChild(option);
        }
    }
    
    var typeSelect = document.getElementById('typeOfDock');
    if (typeSelect) {
        typeSelect.innerHTML = '<option value="">Select Type of Dock</option>';
        for (var i = 0; i < DOCK_TYPES_LIST.length; i++) {
            var option = document.createElement('option');
            option.value = DOCK_TYPES_LIST[i];
            option.textContent = DOCK_TYPES_LIST[i];
            typeSelect.appendChild(option);
        }
    }
    
    var locationSelect = document.getElementById('dockedAtLocation');
    if (locationSelect) {
        locationSelect.innerHTML = '<option value="">Select Docked At</option>';
        for (var i = 0; i < DOCK_LOCATIONS_LIST.length; i++) {
            var option = document.createElement('option');
            option.value = DOCK_LOCATIONS_LIST[i];
            option.textContent = DOCK_LOCATIONS_LIST[i];
            locationSelect.appendChild(option);
        }
    }
}

// ==================== REQUIREMENTS SUGGESTIONS ====================

function setupRequirementsSuggestions() {
    var requirementsInput = document.getElementById('requirements');
    var suggestionsDropdown = document.getElementById('suggestionsDropdown');
    
    if (!requirementsInput || !suggestionsDropdown) return;
    
    var commonRequirements = [
        "Engine oil change", "Brake pad replacement", "AC gas refill",
        "Electrical wiring check", "Tire alignment", "Battery replacement",
        "Clutch adjustment", "Gearbox service", "Coolant top up",
        "Filter replacement", "Welding work", "Painting touch up",
        "Seat repair", "Light replacement", "Wiper blade change"
    ];
    
    requirementsInput.addEventListener('input', function() {
        var value = this.value.toLowerCase().trim();
        
        if (value.length < 2) {
            suggestionsDropdown.classList.remove('show');
            return;
        }
        
        var matches = [];
        for (var i = 0; i < commonRequirements.length; i++) {
            if (commonRequirements[i].toLowerCase().includes(value)) {
                matches.push(commonRequirements[i]);
                if (matches.length >= 5) break;
            }
        }
        
        if (matches.length === 0) {
            suggestionsDropdown.classList.remove('show');
            return;
        }
        
        var html = '';
        for (var i = 0; i < matches.length; i++) {
            html += '<div class="suggestion-item">' + escapeHtmlForDock(matches[i]) + '</div>';
        }
        suggestionsDropdown.innerHTML = html;
        suggestionsDropdown.classList.add('show');
        
        var suggestionItems = suggestionsDropdown.querySelectorAll('.suggestion-item');
        for (var i = 0; i < suggestionItems.length; i++) {
            suggestionItems[i].addEventListener('click', function() {
                var currentValue = requirementsInput.value;
                var suggestion = this.textContent;
                requirementsInput.value = currentValue ? currentValue + ", " + suggestion : suggestion;
                suggestionsDropdown.classList.remove('show');
            });
        }
    });
    
    document.addEventListener('click', function(e) {
        if (!requirementsInput.contains(e.target) && !suggestionsDropdown.contains(e.target)) {
            suggestionsDropdown.classList.remove('show');
        }
    });
}

function escapeHtmlForDock(text) {
    if (!text) return "";
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ==================== LOCAL STORAGE FUNCTIONS ====================

function loadDockEntriesLocal() {
    var stored = localStorage.getItem(DOCK_STORAGE_KEY);
    if (stored) {
        try {
            dockEntries = JSON.parse(stored);
            console.log("Dock entries loaded from localStorage:", dockEntries.length);
        } catch (e) {
            console.error("Error parsing dock entries:", e);
            dockEntries = [];
        }
    } else {
        dockEntries = [];
    }
    renderDockTable();
}

function saveDockEntriesLocal() {
    localStorage.setItem(DOCK_STORAGE_KEY, JSON.stringify(dockEntries));
    console.log("Dock entries saved to localStorage:", dockEntries.length);
}

function loadDockChangeRequests() {
    var stored = localStorage.getItem(DOCK_CHANGE_REQUESTS_KEY);
    if (stored) {
        try {
            dockChangeRequests = JSON.parse(stored);
        } catch (e) {
            dockChangeRequests = [];
        }
    } else {
        dockChangeRequests = [];
    }
}

function saveDockChangeRequests() {
    localStorage.setItem(DOCK_CHANGE_REQUESTS_KEY, JSON.stringify(dockChangeRequests));
}

// ==================== DATE FUNCTIONS ====================

function setDefaultDates() {
    var today = new Date().toISOString().split('T')[0];
    var dateOfDockInput = document.getElementById('dateOfDock');
    var proposedReleaseDateInput = document.getElementById('proposedReleaseDate');
    
    if (dateOfDockInput) {
        dateOfDockInput.value = today;
        dateOfDockInput.max = today;
        if (currentDockUser && currentDockUser.role === 'operator') {
            dateOfDockInput.disabled = true;
            dateOfDockInput.title = "Operators can only use current date";
        }
    }
    
    if (proposedReleaseDateInput) {
        proposedReleaseDateInput.min = today;
        var nextWeek = new Date();
        nextWeek.setDate(nextWeek.getDate() + 7);
        proposedReleaseDateInput.value = nextWeek.toISOString().split('T')[0];
    }
}

function formatDateForDock(dateStr) {
    if (!dateStr) return '-';
    try {
        var str = String(dateStr);
        if (str.includes('-')) {
            var parts = str.split('-');
            if (parts.length === 3) {
                return parts[2] + '/' + parts[1] + '/' + parts[0];
            }
        }
        return str;
    } catch(e) {
        return dateStr;
    }
}

function calculateDockedDays(dateOfDock) {
    if (!dateOfDock) return 0;
    try {
        var dockDate = new Date(String(dateOfDock));
        var today = new Date();
        var diffTime = Math.abs(today - dockDate);
        var diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return diffDays;
    } catch(e) {
        return 0;
    }
}

// ==================== BUS SEARCH ====================

function setupDockBusSearch() {
    var searchInput = document.getElementById('busSearchDock');
    var resultsContainer = document.getElementById('busSearchResultsDock');
    
    if (!searchInput) {
        console.error("Bus search input not found");
        return;
    }
    
    console.log("Setting up bus search with", dockFleetData.length, "buses");
    
    searchInput.addEventListener('input', function() {
        var searchTerm = this.value.toLowerCase().trim();
        
        if (searchTerm.length < 2) {
            resultsContainer.classList.remove('show');
            return;
        }
        
        if (!dockFleetData || dockFleetData.length === 0) {
            resultsContainer.innerHTML = '<div class="search-result-item">No fleet data available. Please upload Excel in Fleet Manager first.</div>';
            resultsContainer.classList.add('show');
            return;
        }
        
        var matches = [];
        for (var i = 0; i < dockFleetData.length && matches.length < 10; i++) {
            var bus = dockFleetData[i];
            if (bus.busNo && String(bus.busNo).toLowerCase().includes(searchTerm)) {
                matches.push(bus);
            }
        }
        
        if (matches.length === 0) {
            resultsContainer.innerHTML = '<div class="search-result-item">No buses found</div>';
            resultsContainer.classList.add('show');
            return;
        }
        
        var html = '';
        for (var i = 0; i < matches.length; i++) {
            var bus = matches[i];
            html += '<div class="search-result-item" data-busno="' + escapeHtmlForDock(String(bus.busNo)) + '" data-depot="' + escapeHtmlForDock(bus.depot || '') + '" data-workshop="' + escapeHtmlForDock(bus.workshop || '') + '">' +
                '<span class="bus-no" style="font-weight:bold;">' + escapeHtmlForDock(String(bus.busNo)) + '</span>' +
                '<span class="reg-no" style="display:block; font-size:0.7rem; color:#666;">' + escapeHtmlForDock(String(bus.regNo || '')) + '</span>' +
                '<span class="depot-info" style="font-size:0.65rem; color:#e67e22;">Depot: ' + escapeHtmlForDock(bus.depot || 'N/A') + '</span>' +
                '</div>';
        }
        resultsContainer.innerHTML = html;
        resultsContainer.classList.add('show');
        
        var resultItems = resultsContainer.querySelectorAll('.search-result-item');
        for (var i = 0; i < resultItems.length; i++) {
            resultItems[i].addEventListener('click', (function(item) {
                return function(e) {
                    e.stopPropagation();
                    var busNo = item.getAttribute('data-busno');
                    var busDepot = item.getAttribute('data-depot');
                    var busWorkshop = item.getAttribute('data-workshop');
                    searchInput.value = busNo;
                    resultsContainer.classList.remove('show');
                    autoFillBusDetails(busNo, busDepot, busWorkshop);
                };
            })(resultItems[i]));
        }
    });
    
    document.addEventListener('click', function(e) {
        if (!searchInput.contains(e.target) && !resultsContainer.contains(e.target)) {
            resultsContainer.classList.remove('show');
        }
    });
}

function autoFillBusDetails(busNo, busDepot, busWorkshop) {
    var bus = null;
    for (var i = 0; i < dockFleetData.length; i++) {
        if (String(dockFleetData[i].busNo) === busNo) {
            bus = dockFleetData[i];
            break;
        }
    }
    
    if (!bus) {
        console.log("Bus not found:", busNo);
        return;
    }
    
    console.log("Auto-filling details for bus:", busNo);
    
    selectedBusForDock = bus;
    
    var makeTypeField = document.getElementById('busMakeType');
    var classField = document.getElementById('busClass');
    var depotField = document.getElementById('busDepot');
    var workshopField = document.getElementById('busWorkshop');
    var homeDepotSelect = document.getElementById('homeDepot');
    
    if (makeTypeField) makeTypeField.value = bus.makeType || 'N/A';
    if (classField) classField.value = bus.busClass || 'N/A';
    if (depotField) depotField.value = bus.depot || 'N/A';
    if (workshopField) workshopField.value = bus.workshop || 'N/A';
    
    if (currentDockUser && currentDockUser.role === 'operator' && bus.depot !== currentDockUser.username) {
        var confirmDock = confirm(
            "⚠️ CROSS-DEPOT DOCKING WARNING!\n\n" +
            "Bus " + busNo + " BELONGS to depot \"" + bus.depot + "\" in master fleet.\n\n" +
            "You are an operator from depot \"" + currentDockUser.username + "\".\n\n" +
            "This bus will be DOCKED under depot \"" + currentDockUser.username + "\".\n\n" +
            "The master fleet data will NOT be changed.\n\n" +
            "Do you want to proceed with docking this bus?"
        );
        
        if (!confirmDock) {
            document.getElementById('busSearchDock').value = '';
            selectedBusForDock = null;
            return;
        }
    }
    
    if (homeDepotSelect) {
        if (currentDockUser && currentDockUser.role === 'operator') {
            homeDepotSelect.value = currentDockUser.username;
            homeDepotSelect.disabled = true;
        } else if (currentDockUser && currentDockUser.role === 'workshopincharge') {
            var workshopDepot = WORKSHOP_INCHARGE_MAPPING[currentDockUser.username] ? WORKSHOP_INCHARGE_MAPPING[currentDockUser.username].depot : currentDockUser.username;
            homeDepotSelect.value = workshopDepot;
            homeDepotSelect.disabled = true;
        } else {
            homeDepotSelect.value = bus.depot || '';
            homeDepotSelect.disabled = false;
        }
    }
    
    showMessageForDock("✅ Bus " + busNo + " loaded successfully", 'success');
}

// ==================== ADD DOCK ENTRY ====================

function addDockEntry() {
    var busNo = document.getElementById('busSearchDock').value.trim().toUpperCase();
    var dockedAt = document.getElementById('dockedAtLocation').value;
    var reasonForDock = document.getElementById('dockReason').value;
    var typeOfDock = document.getElementById('typeOfDock').value;
    var dateOfDock = document.getElementById('dateOfDock').value;
    var proposedReleaseDate = document.getElementById('proposedReleaseDate').value;
    var workshop = document.getElementById('busWorkshop').value;
    var requirements = document.getElementById('requirements').value;
    var busMakeType = document.getElementById('busMakeType').value;
    var busClass = document.getElementById('busClass').value;
    var homeDepot = document.getElementById('homeDepot') ? document.getElementById('homeDepot').value : '';
    var remarks = document.getElementById('dockRemarks') ? document.getElementById('dockRemarks').value : '';
    
    if (!busNo) {
        alert('Please search and select a bus number');
        return;
    }
    
    var busExists = false;
    for (var i = 0; i < dockFleetData.length; i++) {
        if (String(dockFleetData[i].busNo) === busNo) {
            busExists = true;
            break;
        }
    }
    
    if (!busExists) {
        alert('Bus number not found in fleet database. Please check and try again.');
        return;
    }
    
    if (!dockedAt) {
        alert('Please select dock location');
        return;
    }
    
    if (!reasonForDock) {
        alert('Please select a reason for dock');
        return;
    }
    
    if (!typeOfDock) {
        alert('Please select type of dock');
        return;
    }
    
    if (!dateOfDock) {
        alert('Please select date of dock');
        return;
    }
    
    if (!proposedReleaseDate) {
        alert('Please select proposed release date');
        return;
    }
    
    var activeDock = null;
    for (var i = 0; i < dockEntries.length; i++) {
        var entry = dockEntries[i];
        if (entry.bus_no === busNo && entry.status !== 'Released' && entry.status !== 'Rejected') {
            activeDock = entry;
            break;
        }
    }
    
    if (activeDock) {
        alert("Bus " + busNo + " is already docked! Please release it first.");
        return;
    }
    
    var today = new Date().toISOString().split('T')[0];
    if (dateOfDock !== today && currentDockUser && currentDockUser.role === 'operator') {
        alert('Operators can only use current date for date of dock');
        return;
    }
    
    if (proposedReleaseDate < today) {
        alert('Proposed release date cannot be in the past');
        return;
    }
    
    var status = 'Docked';
    var needsApproval = false;
    
    if (currentDockUser && currentDockUser.role === 'operator') {
        if (dateOfDock !== today || proposedReleaseDate < today) {
            status = 'Pending Approval';
            needsApproval = true;
        } else {
            status = 'Docked';
        }
    }
    
    var newEntry = {
        id: Date.now(),
        bus_no: busNo,
        bus_make_type: busMakeType,
        bus_class: busClass,
        home_depot: homeDepot || (selectedBusForDock ? selectedBusForDock.depot : ''),
        original_home_depot: selectedBusForDock ? selectedBusForDock.depot : '',
        docked_at: dockedAt,
        reason_for_dock: reasonForDock,
        type_of_dock: typeOfDock,
        workshop: workshop,
        requirements: requirements,
        remarks: remarks,
        date_of_dock: dateOfDock,
        proposed_release_date: proposedReleaseDate,
        actual_release_date: null,
        status: status,
        docked_days: 0,
        created_by: currentDockUser.username,
        created_by_role: currentDockUser.role,
        created_at: new Date().toISOString(),
        approved_by: null,
        approved_at: null,
        released_by: null,
        released_at: null,
        needs_approval: needsApproval
    };
    
    dockEntries.unshift(newEntry);
    saveDockEntriesLocal();
    renderDockTable();
    resetDockForm();
    
    addActivityLogForDock("DOCK_ENTRY", "Dock entry created for bus " + busNo + " (" + status + ")", currentDockUser.id);
    
    if (needsApproval) {
        alert("Dock entry submitted for approval! Status: " + status);
    } else {
        alert("Dock entry added successfully! Status: " + status);
    }
}

// ==================== APPROVE / REJECT ====================

function approveDockEntry(entryId) {
    if (!confirm('Approve this dock entry?')) return;
    
    var entryIndex = -1;
    for (var i = 0; i < dockEntries.length; i++) {
        if (dockEntries[i].id === entryId) {
            entryIndex = i;
            break;
        }
    }
    if (entryIndex === -1) return;
    
    dockEntries[entryIndex].status = 'Docked';
    dockEntries[entryIndex].approved_by = currentDockUser.username;
    dockEntries[entryIndex].approved_at = new Date().toISOString();
    dockEntries[entryIndex].needs_approval = false;
    
    saveDockEntriesLocal();
    renderDockTable();
    addActivityLogForDock("DOCK_APPROVE", "Dock entry " + entryId + " for bus " + dockEntries[entryIndex].bus_no + " approved", currentDockUser.id);
    alert('Dock entry approved successfully!');
}

function rejectDockEntry(entryId) {
    var reason = prompt('Please enter rejection reason:');
    if (!reason) return;
    
    var entryIndex = -1;
    for (var i = 0; i < dockEntries.length; i++) {
        if (dockEntries[i].id === entryId) {
            entryIndex = i;
            break;
        }
    }
    if (entryIndex === -1) return;
    
    dockEntries[entryIndex].status = 'Rejected';
    dockEntries[entryIndex].rejection_reason = reason;
    dockEntries[entryIndex].rejected_by = currentDockUser.username;
    dockEntries[entryIndex].rejected_at = new Date().toISOString();
    
    saveDockEntriesLocal();
    renderDockTable();
    addActivityLogForDock("DOCK_REJECT", "Dock entry " + entryId + " for bus " + dockEntries[entryIndex].bus_no + " rejected. Reason: " + reason, currentDockUser.id);
    alert('Dock entry rejected!');
}

// ==================== RELEASE BUS ====================

function releaseDockEntry(entryId) {
    var entry = null;
    for (var i = 0; i < dockEntries.length; i++) {
        if (dockEntries[i].id === entryId) {
            entry = dockEntries[i];
            break;
        }
    }
    if (!entry) return;
    
    var dockDays = calculateDockedDays(entry.date_of_dock);
    
    if (!confirm("Release bus " + entry.bus_no + " from dock?\n\nDocked since: " + formatDateForDock(entry.date_of_dock) + "\nDocked days: " + dockDays + " days\n\nProceed?")) return;
    
    var entryIndex = -1;
    for (var i = 0; i < dockEntries.length; i++) {
        if (dockEntries[i].id === entryId) {
            entryIndex = i;
            break;
        }
    }
    if (entryIndex === -1) return;
    
    var today = new Date().toISOString().split('T')[0];
    dockEntries[entryIndex].status = 'Released';
    dockEntries[entryIndex].actual_release_date = today;
    dockEntries[entryIndex].released_by = currentDockUser.username;
    dockEntries[entryIndex].released_at = new Date().toISOString();
    dockEntries[entryIndex].docked_days = dockDays;
    
    saveDockEntriesLocal();
    renderDockTable();
    addActivityLogForDock("DOCK_RELEASE", "Bus " + entry.bus_no + " released from dock after " + dockDays + " days", currentDockUser.id);
    alert("Bus " + entry.bus_no + " released successfully!");
}

// ==================== EDIT / DELETE ====================

function editDockEntry(entryId) {
    var entry = null;
    for (var i = 0; i < dockEntries.length; i++) {
        if (dockEntries[i].id === entryId) {
            entry = dockEntries[i];
            break;
        }
    }
    if (!entry) return;
    
    var newProposedDate = prompt('Enter new proposed release date (YYYY-MM-DD):', entry.proposed_release_date);
    if (!newProposedDate) return;
    
    var today = new Date().toISOString().split('T')[0];
    if (newProposedDate < today) {
        alert('Proposed release date cannot be in the past');
        return;
    }
    
    var newDateOfDock = entry.date_of_dock;
    if (currentDockUser && currentDockUser.role !== 'operator') {
        var newDate = prompt('Enter new date of dock (YYYY-MM-DD) or leave blank to keep current:', entry.date_of_dock);
        if (newDate && newDate !== entry.date_of_dock) {
            if (newDate > today) {
                alert('Date of dock cannot be in the future');
                return;
            }
            newDateOfDock = newDate;
        }
    }
    
    var entryIndex = -1;
    for (var i = 0; i < dockEntries.length; i++) {
        if (dockEntries[i].id === entryId) {
            entryIndex = i;
            break;
        }
    }
    if (entryIndex !== -1) {
        dockEntries[entryIndex].proposed_release_date = newProposedDate;
        dockEntries[entryIndex].date_of_dock = newDateOfDock;
        dockEntries[entryIndex].last_modified = new Date().toISOString();
        dockEntries[entryIndex].last_modified_by = currentDockUser.username;
        
        saveDockEntriesLocal();
        renderDockTable();
        addActivityLogForDock("DOCK_EDIT", "Dock entry " + entryId + " for bus " + entry.bus_no + " edited", currentDockUser.id);
        alert('Dock entry updated successfully!');
    }
}

function deleteDockEntry(entryId) {
    if (!confirm('Delete this dock entry? This action cannot be undone.')) return;
    
    var entry = null;
    for (var i = 0; i < dockEntries.length; i++) {
        if (dockEntries[i].id === entryId) {
            entry = dockEntries[i];
            break;
        }
    }
    var newEntries = [];
    for (var i = 0; i < dockEntries.length; i++) {
        if (dockEntries[i].id !== entryId) {
            newEntries.push(dockEntries[i]);
        }
    }
    dockEntries = newEntries;
    saveDockEntriesLocal();
    renderDockTable();
    addActivityLogForDock("DOCK_DELETE", "Dock entry " + entryId + " for bus " + (entry ? entry.bus_no : '') + " deleted", currentDockUser.id);
    alert('Dock entry deleted successfully!');
}

// ==================== RENDER TABLE ====================

function renderDockTable() {
    var tbody = document.getElementById('dockTableBody');
    if (!tbody) return;
    
    var displayEntries = [];
    for (var i = 0; i < dockEntries.length; i++) {
        displayEntries.push(dockEntries[i]);
    }
    
    if (currentDockUser && currentDockUser.role === 'operator') {
        var filtered = [];
        for (var i = 0; i < displayEntries.length; i++) {
            if (displayEntries[i].created_by === currentDockUser.username) {
                filtered.push(displayEntries[i]);
            }
        }
        displayEntries = filtered;
    } else if (currentDockUser && currentDockUser.role === 'workshopincharge') {
        var userWorkshop = WORKSHOP_INCHARGE_MAPPING[currentDockUser.username] ? WORKSHOP_INCHARGE_MAPPING[currentDockUser.username].workshop : currentDockUser.username + " Workshop";
        var filtered = [];
        for (var i = 0; i < displayEntries.length; i++) {
            if (displayEntries[i].workshop === userWorkshop) {
                filtered.push(displayEntries[i]);
            }
        }
        displayEntries = filtered;
    }
    
    displayEntries.sort(function(a, b) {
        return new Date(b.date_of_dock) - new Date(a.date_of_dock);
    });
    
    if (displayEntries.length === 0) {
        tbody.innerHTML = '<tr><td colspan="13" style="text-align:center;">No dock entries found</div></td>';
        return;
    }
    
    tbody.innerHTML = '';
    for (var i = 0; i < displayEntries.length; i++) {
        var entry = displayEntries[i];
        var row = tbody.insertRow();
        var dockDays = calculateDockedDays(entry.date_of_dock);
        
        row.insertCell(0).innerText = i + 1;
        row.insertCell(1).innerHTML = entry.bus_no;
        row.insertCell(2).innerHTML = entry.home_depot || '-';
        row.insertCell(3).innerHTML = entry.docked_at || '-';
        row.insertCell(4).innerHTML = entry.reason_for_dock || '-';
        row.insertCell(5).innerHTML = entry.type_of_dock || '-';
        row.insertCell(6).innerHTML = formatDateForDock(entry.date_of_dock);
        row.insertCell(7).innerHTML = formatDateForDock(entry.proposed_release_date);
        row.insertCell(8).innerHTML = entry.actual_release_date ? formatDateForDock(entry.actual_release_date) : '-';
        row.insertCell(9).innerHTML = dockDays;
        row.insertCell(10).innerHTML = getStatusBadgeForDock(entry.status);
        row.insertCell(11).innerHTML = entry.created_by;
        row.insertCell(12).innerHTML = getActionButtonsForDock(entry);
    }
}

function getStatusBadgeForDock(status) {
    if (status === 'Docked') {
        return '<span class="status-badge status-docked"><i class="fas fa-tools"></i> Docked</span>';
    } else if (status === 'Released') {
        return '<span class="status-badge status-released"><i class="fas fa-check-circle"></i> Released</span>';
    } else if (status === 'Pending Approval') {
        return '<span class="status-badge status-pending"><i class="fas fa-clock"></i> Pending</span>';
    } else if (status === 'Rejected') {
        return '<span class="status-badge status-rejected"><i class="fas fa-times-circle"></i> Rejected</span>';
    } else if (status === 'In Progress') {
        return '<span class="status-badge status-progress"><i class="fas fa-spinner"></i> In Progress</span>';
    }
    return '<span class="status-badge">' + status + '</span>';
}

function getActionButtonsForDock(entry) {
    var userRole = currentDockUser ? currentDockUser.role : null;
    var isAdmin = userRole === 'admin';
    var isSupervisor = userRole === 'supervisor';
    var isWorkshopIncharge = userRole === 'workshopincharge';
    var isOperator = userRole === 'operator';
    var isCreator = entry.created_by === (currentDockUser ? currentDockUser.username : null);
    
    var buttons = '';
    
    if ((isAdmin || isSupervisor || isWorkshopIncharge) && entry.status === 'Pending Approval') {
        buttons += '<button class="action-btn approve" onclick="window.approveDockEntry(' + entry.id + ')" title="Approve"><i class="fas fa-check-circle"></i></button>';
        buttons += '<button class="action-btn reject" onclick="window.rejectDockEntry(' + entry.id + ')" title="Reject"><i class="fas fa-times-circle"></i></button>';
    }
    
    if (entry.status === 'Docked') {
        if (isOperator && isCreator) {
            buttons += '<button class="action-btn release" onclick="window.releaseDockEntry(' + entry.id + ')" title="Release"><i class="fas fa-sign-out-alt"></i></button>';
        } else if (isAdmin || isSupervisor || isWorkshopIncharge) {
            buttons += '<button class="action-btn release" onclick="window.releaseDockEntry(' + entry.id + ')" title="Release"><i class="fas fa-sign-out-alt"></i></button>';
        }
    }
    
    if (isAdmin || isSupervisor || isWorkshopIncharge) {
        buttons += '<button class="action-btn edit" onclick="window.editDockEntry(' + entry.id + ')" title="Edit"><i class="fas fa-edit"></i></button>';
    }
    
    if (isAdmin) {
        buttons += '<button class="action-btn delete" onclick="window.deleteDockEntry(' + entry.id + ')" title="Delete"><i class="fas fa-trash-alt"></i></button>';
    }
    
    return buttons || '-';
}

// ==================== RESET FORM ====================

function resetDockForm() {
    var searchInput = document.getElementById('busSearchDock');
    var makeTypeField = document.getElementById('busMakeType');
    var classField = document.getElementById('busClass');
    var depotField = document.getElementById('busDepot');
    var workshopField = document.getElementById('busWorkshop');
    var reasonSelect = document.getElementById('dockReason');
    var typeSelect = document.getElementById('typeOfDock');
    var locationSelect = document.getElementById('dockedAtLocation');
    var requirementsInput = document.getElementById('requirements');
    var remarksInput = document.getElementById('dockRemarks');
    var homeDepotSelect = document.getElementById('homeDepot');
    
    if (searchInput) searchInput.value = '';
    if (makeTypeField) makeTypeField.value = '';
    if (classField) classField.value = '';
    if (depotField) depotField.value = '';
    if (workshopField) workshopField.value = '';
    if (reasonSelect) reasonSelect.value = '';
    if (typeSelect) typeSelect.value = '';
    if (locationSelect) locationSelect.value = '';
    if (requirementsInput) requirementsInput.value = '';
    if (remarksInput) remarksInput.value = '';
    if (homeDepotSelect) {
        homeDepotSelect.value = '';
        homeDepotSelect.disabled = false;
    }
    
    setDefaultDates();
    selectedBusForDock = null;
    showMessageForDock('Form reset', 'info');
}

// ==================== UI HELPERS ====================

function updateDockUIBasedOnRole() {
    var role = currentDockUser ? currentDockUser.role : null;
    var permissionNote = document.getElementById('dockPermissionNote');
    
    if (permissionNote) {
        if (role === 'operator') {
            permissionNote.innerHTML = '<i class="fas fa-info-circle"></i> Operator: Your entries will be marked as "Docked" for current dates. Date changes require supervisor/admin approval. You can release your own docked buses.';
            permissionNote.style.cssText = "color: #3498db; padding: 10px; background: #eff6ff; border-radius: 8px; margin-top: 15px;";
        } else if (role === 'workshopincharge') {
            permissionNote.innerHTML = '<i class="fas fa-wrench"></i> Workshop Incharge: You can view/edit entries under your workshop, approve requests, and release buses.';
            permissionNote.style.cssText = "color: #8b5cf6; padding: 10px; background: #ede9fe; border-radius: 8px; margin-top: 15px;";
        } else if (role === 'supervisor') {
            permissionNote.innerHTML = '<i class="fas fa-check-circle"></i> Supervisor: Full access to all dock entries. Can approve, edit dates, and release any bus.';
            permissionNote.style.cssText = "color: #e67e22; padding: 10px; background: #fff7ed; border-radius: 8px; margin-top: 15px;";
        } else if (role === 'admin') {
            permissionNote.innerHTML = '<i class="fas fa-shield-alt"></i> Admin: Full access. Can edit, approve, release, and delete entries.';
            permissionNote.style.cssText = "color: #dc2626; padding: 10px; background: #fef2f2; border-radius: 8px; margin-top: 15px;";
        }
    }
}

function showMessageForDock(message, type) {
    var msgDiv = document.getElementById('uploadMsg');
    if (msgDiv) {
        msgDiv.textContent = message;
        msgDiv.className = 'upload-message ' + type;
        msgDiv.style.display = 'block';
        setTimeout(function() {
            msgDiv.style.display = 'none';
        }, 3000);
    } else {
        console.log(type + ": " + message);
    }
}

function addActivityLogForDock(action, details, userId) {
    try {
        var activityLog = [];
        var storedLog = localStorage.getItem("keralaRtcActivityLog");
        if (storedLog) {
            try {
                activityLog = JSON.parse(storedLog);
            } catch(e) {}
        }
        
        activityLog.unshift({
            id: Date.now(),
            timestamp: new Date().toLocaleString(),
            action: action,
            details: details,
            user: currentDockUser ? currentDockUser.username : 'system',
            userId: userId,
            role: currentDockUser ? currentDockUser.role : null
        });
        
        if (activityLog.length > 1000) activityLog = activityLog.slice(0, 1000);
        localStorage.setItem("keralaRtcActivityLog", JSON.stringify(activityLog));
    } catch(e) {
        console.error("Error adding activity log:", e);
    }
}

// ==================== EVENT LISTENERS ====================

function setupDockEventListeners() {
    var addBtn = document.getElementById('addDockEntryBtn');
    var resetBtn = document.getElementById('resetDockFormBtn');
    var refreshBtn = document.getElementById('refreshDockTableBtn');
    
    if (addBtn) addBtn.onclick = addDockEntry;
    if (resetBtn) resetBtn.onclick = resetDockForm;
    if (refreshBtn) refreshBtn.onclick = function() { 
        loadDockEntriesLocal(); 
        renderDockTable();
        showMessageForDock('Table refreshed!', 'success');
    };
}

// Make functions globally available
window.approveDockEntry = approveDockEntry;
window.rejectDockEntry = rejectDockEntry;
window.releaseDockEntry = releaseDockEntry;
window.editDockEntry = editDockEntry;
window.deleteDockEntry = deleteDockEntry;

// Export module
window.dockposition = {
    init: initDockPosition,
    refresh: function() {
        loadDockEntriesLocal();
        renderDockTable();
    }
};

// Auto-initialize when script loads
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDockPosition);
} else {
    initDockPosition();
}