// ==================== DOCK POSITION MANAGEMENT MODULE ====================
// Role-Based Access Control Implementation with Cross-Depot Docking and Change Request System

(function() {
    'use strict';
    
    // Global variables
    let dockEntries = [];
    let dockChangeRequests = [];
    let changeRequestHistory = [];
    let dockPermissions = { canAdd: false, canEdit: false, canDelete: false, canApprove: false };
    let currentUser = null;
    let availableBuses = [];
    let allDepots = [];
    let allWorkshops = [];
    let originalHomeDepot = null;
    let originalHomeWorkshop = null;
    let currentSelectedBus = null;
    let selectedItems = [];
    let batchMode = false;
    let dockCharts = {};
    let autoRefreshTimer = null;
    let currentDetailData = [];

    // Workshop Incharge mapping
    const WORKSHOP_INCHARGE_MAPPING = {
        "CWS": { workshop: "Central Works", depot: "CWS" },
        "RWM": { workshop: "Regional Workshop Mavelikkara", depot: "RWM" },
        "RWA": { workshop: "Regional Workshop Aluva", depot: "RWA" },
        "RWE": { workshop: "Regional Workshop Edappal", depot: "RWE" },
        "RWK": { workshop: "Regional Workshop Kozhikkode", depot: "RWK" }
    };

    // Workshop mapping for depot to workshop conversion
    const DEPOT_TO_WORKSHOP_MAPPING = {
        "CWS": "Central Works",
        "RWM": "Regional Workshop Mavelikkara",
        "RWA": "Regional Workshop Aluva",
        "RWE": "Regional Workshop Edappal",
        "RWK": "Regional Workshop Kozhikkode"
    };

    // ==================== DEFAULT LISTS ====================
    
    const DEFAULT_DOCK_LOCATIONS = [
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
        "AUTHORISED CENTER", "POLICE CUSTODY"
    ];

    const DEFAULT_DOCK_REASONS = [
        "ACCIDENT", "AIR SYSTEM/DOOR RELATED", "ALTERATION", "BODY GLASS RELATED",
        "BODY REPAIRS", "BRAKE RELATED", "BTC/REFURBISHMENT", "CF", "CLASS CONVERSION",
        "CLUTCH", "CROWN", "DDU/QRV/RG2 VALVE", "ELECTRICAL RELATED", "ENGINE", "FIP",
        "FRONT AXLE/I BEAM", "FUEL AND COOLING SYSTEM RELATED", "GEARBOX", "LOW PULLING/OVERHEAT",
        "OIL LEAK", "PREVENTIVE MAINTENANCE", "PROPELLER SHAFT", "RADIATOR", "RELEASING WORK",
        "SCRAP/PARK", "STARTING TROUBLE", "STEERING SYSTEM", "STORE SPARE PARTS", "SUSPENSION RELATED",
        "TYRE ONLY"
    ];

    const DEFAULT_DOCK_TYPES = [
        "ACCIDENT", "ALTERATION", "BTC/REFURBISHMENT", "CF", "RC & STORE ITEMS",
        "RC ITEM", "RELEASING WORK", "RUNNING REPAIRS", "SCRAP/PARK", "STORE ITEMS ALONE"
    ];

    // Helper functions
    function safeStr(val) {
        if (val === null || val === undefined) return "";
        return String(val);
    }

    function escapeHtml(text) {
        if (!text) return "";
        var div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function formatDateDMY(dateStr) {
        if (!dateStr) return "-";
        try {
            if (typeof dateStr === 'string' && dateStr.includes('T')) {
                var d = new Date(dateStr);
                if (!isNaN(d.getTime())) {
                    var day = d.getDate().toString().padStart(2, '0');
                    var month = (d.getMonth() + 1).toString().padStart(2, '0');
                    var year = d.getFullYear();
                    return day + '/' + month + '/' + year;
                }
            }
            if (typeof dateStr === 'string' && dateStr.includes('-')) {
                var parts = dateStr.split('-');
                if (parts.length === 3) {
                    return parts[2] + '/' + parts[1] + '/' + parts[0];
                }
            }
            if (typeof dateStr === 'string' && dateStr.includes('/')) {
                return dateStr;
            }
            return String(dateStr);
        } catch(e) {
            return String(dateStr);
        }
    }

    function formatDateTimeDMY(dateStr) {
        if (!dateStr) return "-";
        try {
            var d = new Date(dateStr);
            if (!isNaN(d.getTime())) {
                var day = d.getDate().toString().padStart(2, '0');
                var month = (d.getMonth() + 1).toString().padStart(2, '0');
                var year = d.getFullYear();
                var hours = d.getHours().toString().padStart(2, '0');
                var minutes = d.getMinutes().toString().padStart(2, '0');
                return day + '/' + month + '/' + year + ' ' + hours + ':' + minutes;
            }
            return formatDateDMY(dateStr);
        } catch(e) {
            return formatDateDMY(dateStr);
        }
    }

    function formatDateYMD(dateStr) {
        if (!dateStr) return "";
        try {
            if (typeof dateStr === 'string' && dateStr.includes('/')) {
                var parts = dateStr.split('/');
                if (parts.length === 3) {
                    return parts[2] + '-' + parts[1] + '-' + parts[0];
                }
            }
            if (typeof dateStr === 'string' && dateStr.includes('T')) {
                var d = new Date(dateStr);
                if (!isNaN(d.getTime())) {
                    return d.toISOString().split('T')[0];
                }
            }
            return dateStr;
        } catch(e) {
            return dateStr;
        }
    }

    function parseDateSafe(dateStr) {
        if (!dateStr) return null;
        try {
            if (typeof dateStr === 'string' && dateStr.includes('-')) {
                var parts = dateStr.split('-');
                if (parts.length === 3) {
                    return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
                }
            }
            if (typeof dateStr === 'string' && dateStr.includes('/')) {
                var parts = dateStr.split('/');
                if (parts.length === 3) {
                    return new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
                }
            }
            return new Date(dateStr);
        } catch(e) {
            return null;
        }
    }

    function calculateDockedDays(dateOfDock) {
        if (!dateOfDock) return 0;
        try {
            var dockDate = parseDateSafe(dateOfDock);
            if (!dockDate) return 0;
            var today = new Date();
            today.setHours(0, 0, 0, 0);
            dockDate.setHours(0, 0, 0, 0);
            var diffTime = today - dockDate;
            var diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            return diffDays >= 0 ? diffDays + 1 : 1;
        } catch(e) {
            return 1;
        }
    }

    function getFleetDataSource() {
        if (window.fleetData && window.fleetData.length > 0) return window.fleetData;
        var stored = localStorage.getItem("keralaRtcFleetData");
        if (stored) {
            try {
                var parsed = JSON.parse(stored);
                if (parsed && parsed.length > 0) {
                    window.fleetData = parsed;
                    return parsed;
                }
            } catch(e) {}
        }
        return [];
    }

    function getActiveDocksCount() {
        return dockEntries.filter(function(e) { 
            return e.status !== "Released" && e.status !== "Rejected"; 
        }).length;
    }

    function getCrossDepotActiveCount() {
        return dockEntries.filter(function(e) { 
            return e.isHomeDepotChanged === true && e.status !== "Released" && e.status !== "Rejected"; 
        }).length;
    }

    function getOverdueActiveCount() {
        var today = new Date().toISOString().split('T')[0];
        return dockEntries.filter(function(e) { 
            return e.proposedReleaseDate < today && e.status !== "Released" && e.status !== "Rejected"; 
        }).length;
    }

    function getPendingApprovalsCount() {
        return dockEntries.filter(function(e) { 
            return e.status === "Pending Approval"; 
        }).length;
    }

    // FIXED: Get pending change requests count - only count pending status
    function getPendingChangeRequestsCount() {
        return dockChangeRequests.filter(function(r) { 
            return r.status === "pending"; 
        }).length;
    }

    function getTodayDocksCount() {
        var today = new Date().toISOString().split('T')[0];
        return dockEntries.filter(function(e) { 
            return e.dateOfDock === today && e.status !== "Released" && e.status !== "Rejected"; 
        }).length;
    }

    function getTodayReleasesCount() {
        var today = new Date().toISOString().split('T')[0];
        return dockEntries.filter(function(e) { 
            return e.actualReleaseDate === today || e.releasedDate === today; 
        }).length;
    }

    function filterEntriesByUserRole(entries) {
        if (!currentUser) return entries;
        var role = currentUser.role;
        var username = currentUser.username;
        
        if (role === 'admin' || role === 'supervisor') return entries;
        
        if (role === 'workshopincharge') {
            var userWorkshop = WORKSHOP_INCHARGE_MAPPING[username] ? WORKSHOP_INCHARGE_MAPPING[username].workshop : username + " Workshop";
            return entries.filter(function(entry) { 
                return entry.workshop === userWorkshop || 
                    entry.homeWorkshop === userWorkshop ||
                    entry.originalHomeWorkshop === userWorkshop;
            });
        }
        
        if (role === 'operator') {
            return entries.filter(function(entry) { 
                return entry.createdBy === username; 
            });
        }
        
        return entries;
    }

    function filterHistoryByUserRole(history) {
        if (!currentUser) return history;
        var role = currentUser.role;
        var username = currentUser.username;
        
        if (role === 'admin' || role === 'supervisor') return history;
        
        if (role === 'workshopincharge') {
            var userWorkshop = WORKSHOP_INCHARGE_MAPPING[username] ? WORKSHOP_INCHARGE_MAPPING[username].workshop : username + " Workshop";
            return history.filter(function(h) { 
                return h.workshop === userWorkshop || h.homeWorkshop === userWorkshop;
            });
        }
        
        if (role === 'operator') {
            return history.filter(function(h) { 
                return h.requestedBy === username; 
            });
        }
        
        return history;
    }

    function getStatusBadge(status, dockDate, proposedDate, hasEditRequest) {
        var dockDays = calculateDockedDays(dockDate);
        var today = new Date();
        var proposed = proposedDate ? parseDateSafe(proposedDate) : null;
        
        if (status === "Released") {
            return '<span class="status-badge released"><i class="fas fa-check-circle"></i> Released</span>';
        } else if (status === "Rejected") {
            return '<span class="status-badge rejected"><i class="fas fa-times-circle"></i> Rejected</span>';
        } else if (hasEditRequest) {
            return '<span class="status-badge pending-edit"><i class="fas fa-clock"></i> Change Requested</span>';
        } else if (proposed && dockDays > 2 && today > proposed) {
            return '<span class="status-badge delayed"><i class="fas fa-exclamation-triangle"></i> Delayed</span>';
        } else if (dockDays > 5) {
            return '<span class="status-badge long-stay"><i class="fas fa-hourglass-half"></i> Long Stay</span>';
        }
        return '<span class="status-badge active"><i class="fas fa-tools"></i> Active</span>';
    }

    function canEditEntry(entry) {
        if (!currentUser) return false;
        if (currentUser.role === 'admin' || currentUser.role === 'supervisor') return true;
        if (currentUser.role === 'workshopincharge') return true;
        if (currentUser.role === 'operator') return entry.createdBy === currentUser.username;
        return false;
    }

    function canApproveChanges() {
        if (!currentUser) return false;
        return (currentUser.role === 'admin' || currentUser.role === 'supervisor' || currentUser.role === 'workshopincharge');
    }

    // Storage functions
    function loadDockEntries() {
        var stored = localStorage.getItem("keralaRtcDockEntries");
        if (stored) {
            try {
                dockEntries = JSON.parse(stored);
                console.log("Loaded dock entries:", dockEntries.length);
            } catch(e) {
                dockEntries = [];
            }
        } else {
            dockEntries = [];
        }
        return dockEntries;
    }

    function saveDockEntries() {
        localStorage.setItem("keralaRtcDockEntries", JSON.stringify(dockEntries));
    }

    function loadChangeRequests() {
        var stored = localStorage.getItem("keralaRtcDockChangeRequests");
        if (stored) {
            try {
                dockChangeRequests = JSON.parse(stored);
                console.log("Loaded change requests:", dockChangeRequests.length);
            } catch(e) {
                dockChangeRequests = [];
            }
        } else {
            dockChangeRequests = [];
        }
        
        var historyStored = localStorage.getItem("keralaRtcChangeRequestHistory");
        if (historyStored) {
            try {
                changeRequestHistory = JSON.parse(historyStored);
            } catch(e) {
                changeRequestHistory = [];
            }
        } else {
            changeRequestHistory = [];
        }
        
        return dockChangeRequests;
    }

    function saveChangeRequests() {
        localStorage.setItem("keralaRtcDockChangeRequests", JSON.stringify(dockChangeRequests));
        localStorage.setItem("keralaRtcChangeRequestHistory", JSON.stringify(changeRequestHistory));
    }

    function addToChangeRequestHistory(request, status, processedBy, rejectionReason) {
        var entry = dockEntries.find(function(e) { return e.id === request.dockEntryId; });
        
        var historyRecord = {
            id: request.id,
            busNo: request.busNo,
            workshop: entry ? entry.workshop : '',
            homeWorkshop: entry ? entry.homeWorkshop : '',
            requestedChanges: request.changes,
            reason: request.reason,
            status: status,
            rejectionReason: rejectionReason || null,
            requestedBy: request.requestedBy,
            requestedByRole: request.requestedByRole,
            requestedAt: request.requestedAt,
            processedBy: processedBy,
            processedAt: new Date().toISOString()
        };
        
        changeRequestHistory.unshift(historyRecord);
        
        if (changeRequestHistory.length > 500) {
            changeRequestHistory = changeRequestHistory.slice(0, 500);
        }
        
        saveChangeRequests();
    }

    function getWorkshopFromMasterData(depot) {
        if (!depot) return "";
        var busWithDepot = availableBuses.find(function(b) { return b.depot === depot && b.workshop; });
        if (busWithDepot && busWithDepot.workshop) {
            return busWithDepot.workshop;
        }
        if (DEPOT_TO_WORKSHOP_MAPPING[depot]) {
            return DEPOT_TO_WORKSHOP_MAPPING[depot];
        }
        return "";
    }

    function getUserDefaultDepotAndWorkshop() {
        if (!currentUser) return { depot: "", workshop: "" };
        
        var role = currentUser.role;
        var username = currentUser.username;
        
        if (role === 'operator') {
            var depot = username;
            var workshop = getWorkshopFromMasterData(depot);
            return { depot: depot, workshop: workshop };
        }
        
        if (role === 'workshopincharge' && WORKSHOP_INCHARGE_MAPPING[username]) {
            return { 
                depot: WORKSHOP_INCHARGE_MAPPING[username].depot, 
                workshop: WORKSHOP_INCHARGE_MAPPING[username].workshop 
            };
        }
        
        return { depot: "", workshop: "" };
    }

    function updatePermissions() {
        var user = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
        currentUser = user;
        var role = user.role || "viewer";
        
        var canAdd = false, canEdit = false, canDelete = false, canApprove = false;
        
        if (role === 'admin') {
            canAdd = true;
            canEdit = true;
            canDelete = true;
            canApprove = true;
        } else if (role === 'supervisor') {
            canAdd = true;
            canEdit = true;
            canDelete = false;
            canApprove = true;
        } else if (role === 'workshopincharge') {
            canAdd = false;
            canEdit = true;
            canDelete = false;
            canApprove = true;
        } else if (role === 'operator') {
            canAdd = true;
            canEdit = false;
            canDelete = false;
            canApprove = false;
        }
        
        dockPermissions = {
            canAdd: canAdd,
            canEdit: canEdit,
            canDelete: canDelete,
            canApprove: canApprove,
            role: role,
            username: user.username
        };
        
        var noteDiv = document.getElementById("dockPermissionNote");
        if (noteDiv) {
            if (role === 'admin') {
                noteDiv.innerHTML = '<i class="fas fa-shield-alt"></i> Admin: Full access. Can approve change requests.';
            } else if (role === 'supervisor') {
                noteDiv.innerHTML = '<i class="fas fa-check-circle"></i> Supervisor: Can edit, approve change requests, and release entries.';
            } else if (role === 'workshopincharge') {
                noteDiv.innerHTML = '<i class="fas fa-wrench"></i> Workshop Incharge: Can approve change requests and release entries. View only your workshop data.';
            } else if (role === 'operator') {
                noteDiv.innerHTML = '<i class="fas fa-info-circle"></i> Operator: Can request changes to dock dates. Changes require approval.';
            } else {
                noteDiv.style.display = 'none';
            }
        }
        
        var addForm = document.getElementById('sub-tab-entry');
        if (addForm && role === 'workshopincharge') {
            addForm.style.display = 'none';
        }
        
        return dockPermissions;
    }

    function loadAvailableBuses() {
        var fleetData = getFleetDataSource();
        availableBuses = fleetData.map(function(bus) {
            return {
                busNo: safeStr(bus.busNo),
                regNo: safeStr(bus.regNo),
                makeType: safeStr(bus.makeType),
                busClass: safeStr(bus.busClass),
                depot: safeStr(bus.depot),
                workshop: safeStr(bus.workshop),
                district: safeStr(bus.district)
            };
        }).filter(function(bus) { return bus.busNo !== ""; });
        
        allDepots = [];
        var depotSet = new Set();
        for (var i = 0; i < availableBuses.length; i++) {
            var d = availableBuses[i].depot;
            if (d && d !== "Unknown" && d !== "") {
                if (!depotSet.has(d)) {
                    depotSet.add(d);
                    allDepots.push(d);
                }
            }
        }
        
        allWorkshops = [];
        var workshopSet = new Set();
        for (var j = 0; j < availableBuses.length; j++) {
            var w = availableBuses[j].workshop;
            if (w && w !== "Unknown" && w !== "") {
                if (!workshopSet.has(w)) {
                    workshopSet.add(w);
                    allWorkshops.push(w);
                }
            }
        }
        
        for (var key in WORKSHOP_INCHARGE_MAPPING) {
            if (WORKSHOP_INCHARGE_MAPPING.hasOwnProperty(key)) {
                var mapping = WORKSHOP_INCHARGE_MAPPING[key];
                if (allDepots.indexOf(mapping.depot) === -1) allDepots.push(mapping.depot);
                if (allWorkshops.indexOf(mapping.workshop) === -1) allWorkshops.push(mapping.workshop);
            }
        }
        
        allDepots.sort();
        allWorkshops.sort();
        
        return availableBuses;
    }

    function checkBusDockingStatus(busNo) {
        var activeEntry = dockEntries.find(function(entry) { 
            return entry.busNo === busNo && entry.status !== "Released" && entry.status !== "Rejected";
        });
        if (activeEntry) {
            return {
                isDocked: true,
                dockedAt: activeEntry.dockedAt,
                dateOfDock: activeEntry.dateOfDock,
                daysDocked: calculateDockedDays(activeEntry.dateOfDock),
                homeDepot: activeEntry.homeDepot
            };
        }
        return { isDocked: false };
    }

    function getWorkshopForDepot(depot) {
        return getWorkshopFromMasterData(depot);
    }

    function showToastNotification(title, message, type) {
        var container = document.getElementById('toastContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toastContainer';
            container.style.cssText = 'position: fixed; top: 20px; right: 20px; z-index: 10000; width: 350px; max-width: 90%;';
            document.body.appendChild(container);
        }
        
        var toast = document.createElement('div');
        var bgColor = type === 'error' ? '#fee2e2' : (type === 'warning' ? '#fef3c7' : '#d1fae5');
        var textColor = type === 'error' ? '#dc2626' : (type === 'warning' ? '#92400e' : '#10b981');
        var icon = type === 'error' ? 'fa-exclamation-circle' : (type === 'warning' ? 'fa-exclamation-triangle' : 'fa-check-circle');
        
        toast.style.cssText = 'background: white; border-radius: 12px; padding: 12px 15px; margin-bottom: 10px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); display: flex; align-items: center; gap: 12px; border-left: 4px solid ' + textColor + '; animation: slideInRight 0.3s ease;';
        toast.innerHTML = 
            '<div style="color: ' + textColor + ';"><i class="fas ' + icon + '"></i></div>' +
            '<div style="flex: 1;">' +
                '<div style="font-weight: 700; font-size: 0.85rem;">' + escapeHtml(title) + '</div>' +
                '<div style="font-size: 0.75rem; color: #64748b;">' + escapeHtml(message) + '</div>' +
            '</div>' +
            '<button style="background: none; border: none; cursor: pointer; color: #94a3b8;" onclick="this.parentElement.remove()">&times;</button>';
        
        container.appendChild(toast);
        setTimeout(function() { if (toast) toast.remove(); }, 5000);
    }

    // ==================== CHANGE REQUEST FUNCTIONS ====================
    
    function requestDateChange(entryId, newDateOfDock, newProposedReleaseDate, reason) {
        var entry = dockEntries.find(function(e) { return e.id === entryId; });
        if (!entry) {
            showDockMessage("Entry not found!", "error");
            return false;
        }
        
        var existingRequest = dockChangeRequests.find(function(r) { 
            return r.dockEntryId === entryId && r.status === "pending"; 
        });
        
        if (existingRequest) {
            showDockMessage("A change request is already pending for this entry!", "error");
            return false;
        }
        
        var changes = {};
        if (newDateOfDock && newDateOfDock !== entry.dateOfDock) {
            changes.dateOfDock = { old: entry.dateOfDock, new: newDateOfDock };
        }
        if (newProposedReleaseDate && newProposedReleaseDate !== entry.proposedReleaseDate) {
            changes.proposedReleaseDate = { old: entry.proposedReleaseDate, new: newProposedReleaseDate };
        }
        
        if (Object.keys(changes).length === 0) {
            showDockMessage("No changes detected!", "warning");
            return false;
        }
        
        var changeRequest = {
            id: Date.now(),
            dockEntryId: entryId,
            busNo: entry.busNo,
            workshop: entry.workshop,
            homeWorkshop: entry.homeWorkshop,
            requestedBy: currentUser ? currentUser.username : "system",
            requestedByRole: currentUser ? currentUser.role : "operator",
            requestedAt: new Date().toISOString(),
            changes: changes,
            reason: reason || "No reason provided",
            status: "pending",
            approvedBy: null,
            approvedAt: null,
            rejectionReason: null
        };
        
        dockChangeRequests.unshift(changeRequest);
        saveChangeRequests();
        
        entry.hasPendingChangeRequest = true;
        saveDockEntries();
        
        showDockMessage("Change request submitted for approval!", "success");
        addActivityLog("CHANGE_REQUEST_SUBMITTED", "Change request submitted for bus " + entry.busNo + " - Reason: " + (reason || "N/A"), currentUser ? currentUser.id : null);
        
        renderDockTable();
        renderChangeRequestsTable();
        renderRequestHistoryTable();
        updateDashboardStats();
        updatePendingChangesCount();
        return true;
    }
    
    function approveChangeRequest(requestId, approverName) {
        var request = dockChangeRequests.find(function(r) { return r.id === requestId; });
        if (!request) {
            showDockMessage("Request not found!", "error");
            return false;
        }
        
        if (request.status !== "pending") {
            showDockMessage("This request has already been processed!", "warning");
            return false;
        }
        
        var entry = dockEntries.find(function(e) { return e.id === request.dockEntryId; });
        if (!entry) {
            showDockMessage("Associated dock entry not found!", "error");
            return false;
        }
        
        var changeDetails = [];
        if (request.changes.dateOfDock) {
            entry.dateOfDock = request.changes.dateOfDock.new;
            changeDetails.push("Date of Dock from " + formatDateDMY(request.changes.dateOfDock.old) + " to " + formatDateDMY(request.changes.dateOfDock.new));
        }
        if (request.changes.proposedReleaseDate) {
            entry.proposedReleaseDate = request.changes.proposedReleaseDate.new;
            changeDetails.push("Proposed Release from " + formatDateDMY(request.changes.proposedReleaseDate.old) + " to " + formatDateDMY(request.changes.proposedReleaseDate.new));
        }
        
        entry.lastModified = new Date().toISOString();
        entry.lastModifiedBy = approverName;
        entry.hasPendingChangeRequest = false;
        
        request.status = "approved";
        request.approvedBy = approverName;
        request.approvedAt = new Date().toISOString();
        
        saveDockEntries();
        
        addToChangeRequestHistory(request, "approved", approverName, null);
        
        dockChangeRequests = dockChangeRequests.filter(function(r) { return r.id !== requestId; });
        saveChangeRequests();
        
        showDockMessage("Change request approved! Updated: " + changeDetails.join(", "), "success");
        addActivityLog("CHANGE_REQUEST_APPROVED", "Change request for bus " + entry.busNo + " approved by " + approverName + ". Changes: " + changeDetails.join(", "), currentUser ? currentUser.id : null);
        
        renderDockTable();
        renderChangeRequestsTable();
        renderRequestHistoryTable();
        updateDashboardStats();
        updatePendingChangesCount();
        refreshAllData();
        return true;
    }
    
    function rejectChangeRequest(requestId, approverName, rejectionReason) {
        var request = dockChangeRequests.find(function(r) { return r.id === requestId; });
        if (!request) {
            showDockMessage("Request not found!", "error");
            return false;
        }
        
        if (request.status !== "pending") {
            showDockMessage("This request has already been processed!", "warning");
            return false;
        }
        
        var entry = dockEntries.find(function(e) { return e.id === request.dockEntryId; });
        if (entry) {
            entry.hasPendingChangeRequest = false;
            saveDockEntries();
        }
        
        request.status = "rejected";
        request.approvedBy = approverName;
        request.approvedAt = new Date().toISOString();
        request.rejectionReason = rejectionReason || "No reason provided";
        
        addToChangeRequestHistory(request, "rejected", approverName, rejectionReason);
        
        dockChangeRequests = dockChangeRequests.filter(function(r) { return r.id !== requestId; });
        saveChangeRequests();
        
        var currentUsername = currentUser ? currentUser.username : null;
        if (currentUsername === request.requestedBy) {
            showToastNotification("Change Request Rejected", "Your request for bus " + request.busNo + " was rejected. Reason: " + rejectionReason, "error");
        }
        
        showDockMessage("Change request rejected!", "warning");
        addActivityLog("CHANGE_REQUEST_REJECTED", "Change request for bus " + request.busNo + " rejected by " + approverName + ". Reason: " + rejectionReason, currentUser ? currentUser.id : null);
        
        renderDockTable();
        renderChangeRequestsTable();
        renderRequestHistoryTable();
        updateDashboardStats();
        updatePendingChangesCount();
        return true;
    }
    
    function showChangeRequestModal(entryId) {
        var entry = dockEntries.find(function(e) { return e.id === entryId; });
        if (!entry) return;
        
        var modal = document.getElementById('changeRequestModal');
        var modalTitle = document.getElementById('changeRequestModalTitle');
        var modalBody = document.getElementById('changeRequestModalBody');
        
        if (!modal || !modalBody) return;
        
        modalTitle.innerHTML = '<i class="fas fa-calendar-alt"></i> Request Date Change - Bus ' + escapeHtml(entry.busNo);
        
        var currentDateOfDock = entry.dateOfDock;
        var currentProposedRelease = entry.proposedReleaseDate;
        var formattedCurrentDock = formatDateDMY(currentDateOfDock);
        var formattedCurrentRelease = formatDateDMY(currentProposedRelease);
        
        var ymdDock = formatDateYMD(currentDateOfDock);
        var ymdRelease = formatDateYMD(currentProposedRelease);
        
        modalBody.innerHTML = 
            '<div class="form-group">' +
                '<label><i class="fas fa-calendar-alt"></i> Current Date of Dock</label>' +
                '<input type="text" class="form-control" value="' + formattedCurrentDock + '" readonly disabled style="background:#f1f5f9;">' +
            '</div>' +
            '<div class="form-group">' +
                '<label><i class="fas fa-calendar-day"></i> New Date of Dock</label>' +
                '<input type="date" id="newDateOfDock" class="form-control" value="' + ymdDock + '">' +
            '</div>' +
            '<div class="form-group">' +
                '<label><i class="fas fa-calendar-check"></i> Current Proposed Release Date</label>' +
                '<input type="text" class="form-control" value="' + formattedCurrentRelease + '" readonly disabled style="background:#f1f5f9;">' +
            '</div>' +
            '<div class="form-group">' +
                '<label><i class="fas fa-calendar-week"></i> New Proposed Release Date</label>' +
                '<input type="date" id="newProposedReleaseDate" class="form-control" value="' + ymdRelease + '">' +
            '</div>' +
            '<div class="form-group">' +
                '<label><i class="fas fa-comment"></i> Reason for Change *</label>' +
                '<textarea id="changeReason" class="form-control" rows="3" placeholder="Please explain why you need to change the dates..."></textarea>' +
            '</div>';
        
        modal.style.display = 'flex';
        
        var submitBtn = document.getElementById('submitChangeRequestBtn');
        if (submitBtn) {
            var newSubmitBtn = submitBtn.cloneNode(true);
            submitBtn.parentNode.replaceChild(newSubmitBtn, submitBtn);
            
            newSubmitBtn.onclick = function() {
                var newDateOfDock = document.getElementById('newDateOfDock').value;
                var newProposedReleaseDate = document.getElementById('newProposedReleaseDate').value;
                var reason = document.getElementById('changeReason').value;
                
                if (!reason) {
                    alert("Please provide a reason for the change request");
                    return;
                }
                
                requestDateChange(entryId, newDateOfDock, newProposedReleaseDate, reason);
                modal.style.display = 'none';
            };
        }
    }
    
    function showRejectModal(requestId) {
        var modal = document.getElementById('rejectModal');
        var rejectReason = document.getElementById('rejectReason');
        if (rejectReason) rejectReason.value = '';
        modal.style.display = 'flex';
        
        var confirmBtn = document.getElementById('confirmRejectBtn');
        if (confirmBtn) {
            var newConfirmBtn = confirmBtn.cloneNode(true);
            confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);
            
            newConfirmBtn.onclick = function() {
                var reason = document.getElementById('rejectReason').value;
                if (!reason) {
                    alert("Please provide a rejection reason");
                    return;
                }
                var approverName = currentUser ? currentUser.username : "system";
                rejectChangeRequest(requestId, approverName, reason);
                modal.style.display = 'none';
            };
        }
    }
    
    function renderChangeRequestsTable() {
        var tbody = document.getElementById('changeRequestsTableBody');
        if (!tbody) return;
        
        if (!canApproveChanges()) {
            var container = document.getElementById('changeRequestsContainer');
            if (container) container.style.display = 'none';
            return;
        }
        
        var container = document.getElementById('changeRequestsContainer');
        if (container) container.style.display = 'block';
        
        var pendingRequests = dockChangeRequests.filter(function(r) { return r.status === "pending"; });
        
        var pendingCountSpan = document.getElementById('pendingChangesCount');
        var pendingChangesCountDisplay = document.getElementById('pendingChangesCountDisplay');
        var pendingChangesTabBadge = document.getElementById('pendingChangesTabBadge');
        
        if (pendingCountSpan) pendingCountSpan.innerText = pendingRequests.length;
        if (pendingChangesCountDisplay) pendingChangesCountDisplay.innerText = pendingRequests.length;
        if (pendingChangesTabBadge) {
            pendingChangesTabBadge.innerText = pendingRequests.length;
            pendingChangesTabBadge.style.display = pendingRequests.length > 0 ? 'inline-block' : 'none';
        }
        
        if (pendingRequests.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;">No pending change requests</div></td>';
            return;
        }
        
        tbody.innerHTML = "";
        for (var i = 0; i < pendingRequests.length; i++) {
            var req = pendingRequests[i];
            var row = tbody.insertRow();
            
            var changeDetails = '';
            if (req.changes.dateOfDock) {
                var oldDate = formatDateDMY(req.changes.dateOfDock.old);
                var newDate = formatDateDMY(req.changes.dateOfDock.new);
                changeDetails += '<div><strong>Date of Dock:</strong> ' + oldDate + ' → ' + newDate + '</div>';
            }
            if (req.changes.proposedReleaseDate) {
                var oldRelease = formatDateDMY(req.changes.proposedReleaseDate.old);
                var newRelease = formatDateDMY(req.changes.proposedReleaseDate.new);
                changeDetails += '<div><strong>Proposed Release:</strong> ' + oldRelease + ' → ' + newRelease + '</div>';
            }
            
            var formattedRequestedDate = formatDateTimeDMY(req.requestedAt);
            var requestedByDisplay = req.requestedBy || 'Unknown';
            if (req.requestedByRole) {
                requestedByDisplay = requestedByDisplay + ' (' + req.requestedByRole + ')';
            }
            
            row.insertCell(0).innerHTML = i + 1;
            row.insertCell(1).innerHTML = '<strong>' + escapeHtml(req.busNo) + '</strong>';
            row.insertCell(2).innerHTML = changeDetails;
            row.insertCell(3).innerHTML = escapeHtml(req.reason || '-');
            row.insertCell(4).innerHTML = escapeHtml(requestedByDisplay);
            row.insertCell(5).innerHTML = '<span class="status-badge pending-edit">Pending</span>';
            
            var actionsCell = row.insertCell(6);
            actionsCell.innerHTML = 
                '<button class="action-btn approve-btn" onclick="window.approveChangeRequest(' + req.id + ')" title="Approve"><i class="fas fa-check-circle"></i></button>' +
                '<button class="action-btn reject-btn" onclick="window.showRejectModal(' + req.id + ')" title="Reject"><i class="fas fa-times-circle"></i></button>';
            
            row.insertCell(7).innerHTML = formattedRequestedDate;
        }
    }
    
    function renderRequestHistoryTable() {
        var tbody = document.getElementById('requestHistoryTableBody');
        if (!tbody) return;
        
        var searchTerm = '';
        var searchInput = document.getElementById('historySearchInput');
        if (searchInput) searchTerm = searchInput.value.toLowerCase().trim();
        
        var statusFilter = '';
        var statusSelect = document.getElementById('historyStatusFilter');
        if (statusSelect) statusFilter = statusSelect.value;
        
        var filteredHistory = filterHistoryByUserRole(changeRequestHistory);
        
        if (searchTerm) {
            filteredHistory = filteredHistory.filter(function(h) {
                return h.busNo.toLowerCase().indexOf(searchTerm) !== -1 ||
                    (h.requestedBy && h.requestedBy.toLowerCase().indexOf(searchTerm) !== -1);
            });
        }
        
        if (statusFilter && statusFilter !== 'all') {
            filteredHistory = filteredHistory.filter(function(h) { return h.status === statusFilter; });
        }
        
        if (filteredHistory.length === 0) {
            tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;">No request history found</div><tr>';
            return;
        }
        
        tbody.innerHTML = "";
        for (var i = 0; i < filteredHistory.length; i++) {
            var h = filteredHistory[i];
            var row = tbody.insertRow();
            
            var changeDetails = '';
            if (h.requestedChanges.dateOfDock) {
                var oldDate = formatDateDMY(h.requestedChanges.dateOfDock.old);
                var newDate = formatDateDMY(h.requestedChanges.dateOfDock.new);
                changeDetails += '<div><strong>Date of Dock:</strong> ' + oldDate + ' → ' + newDate + '</div>';
            }
            if (h.requestedChanges.proposedReleaseDate) {
                var oldRelease = formatDateDMY(h.requestedChanges.proposedReleaseDate.old);
                var newRelease = formatDateDMY(h.requestedChanges.proposedReleaseDate.new);
                changeDetails += '<div><strong>Proposed Release:</strong> ' + oldRelease + ' → ' + newRelease + '</div>';
            }
            
            var formattedRequestedAt = formatDateTimeDMY(h.requestedAt);
            var formattedProcessedAt = formatDateTimeDMY(h.processedAt);
            
            var statusClass = h.status === 'approved' ? 'status-badge released' : 'status-badge rejected';
            var statusIcon = h.status === 'approved' ? 'fa-check-circle' : 'fa-times-circle';
            
            row.insertCell(0).innerHTML = i + 1;
            row.insertCell(1).innerHTML = '<strong>' + escapeHtml(h.busNo) + '</strong>';
            row.insertCell(2).innerHTML = changeDetails;
            row.insertCell(3).innerHTML = escapeHtml(h.reason || '-');
            row.insertCell(4).innerHTML = h.status === 'rejected' ? escapeHtml(h.rejectionReason || '-') : '-';
            row.insertCell(5).innerHTML = escapeHtml(h.requestedBy || 'Unknown') + (h.requestedByRole ? ' (' + h.requestedByRole + ')' : '');
            row.insertCell(6).innerHTML = '<span class="' + statusClass + '"><i class="fas ' + statusIcon + '"></i> ' + (h.status === 'approved' ? 'Approved' : 'Rejected') + '</span>';
            row.insertCell(7).innerHTML = escapeHtml(h.processedBy || '-');
            row.insertCell(8).innerHTML = formattedRequestedAt;
            row.insertCell(9).innerHTML = formattedProcessedAt;
        }
    }
    
    function updatePendingChangesCount() {
        var pendingCount = getPendingChangeRequestsCount();
        var badge = document.getElementById('pendingChangesBadge');
        if (badge) {
            badge.innerText = pendingCount;
            badge.style.display = pendingCount > 0 ? 'inline-block' : 'none';
        }
        
        var tabBadge = document.getElementById('pendingChangesTabBadge');
        if (tabBadge) {
            tabBadge.innerText = pendingCount;
            tabBadge.style.display = pendingCount > 0 ? 'inline-block' : 'none';
        }
        
        var pendingChangesCountDisplay = document.getElementById('pendingChangesCountDisplay');
        if (pendingChangesCountDisplay) {
            pendingChangesCountDisplay.innerText = pendingCount;
        }
    }
    
    function clearRequestHistory() {
        if (!dockPermissions.canDelete) {
            showDockMessage("Only Admin can clear history!", "error");
            return;
        }
        
        if (confirm("Delete all request history? This action cannot be undone.")) {
            changeRequestHistory = [];
            saveChangeRequests();
            renderRequestHistoryTable();
            showDockMessage("Request history cleared!", "success");
            addActivityLog("HISTORY_CLEARED", "Change request history cleared by admin", currentUser ? currentUser.id : null);
        }
    }
    
    function exportHistoryToExcel() {
        if (changeRequestHistory.length === 0) {
            showDockMessage("No history data to export!", "warning");
            return;
        }
        
        var exportData = changeRequestHistory.map(function(h, idx) {
            var dateChange = '';
            if (h.requestedChanges.dateOfDock) {
                dateChange = formatDateDMY(h.requestedChanges.dateOfDock.old) + ' → ' + formatDateDMY(h.requestedChanges.dateOfDock.new);
            }
            var releaseChange = '';
            if (h.requestedChanges.proposedReleaseDate) {
                releaseChange = formatDateDMY(h.requestedChanges.proposedReleaseDate.old) + ' → ' + formatDateDMY(h.requestedChanges.proposedReleaseDate.new);
            }
            
            return {
                'Sl No': idx + 1,
                'Bus No': h.busNo,
                'Date of Dock Change': dateChange,
                'Proposed Release Change': releaseChange,
                'Reason': h.reason,
                'Rejection Reason': h.rejectionReason || '-',
                'Requested By': h.requestedBy + (h.requestedByRole ? ' (' + h.requestedByRole + ')' : ''),
                'Status': h.status === 'approved' ? 'Approved' : 'Rejected',
                'Processed By': h.processedBy || '-',
                'Requested At': formatDateTimeDMY(h.requestedAt),
                'Processed At': formatDateTimeDMY(h.processedAt)
            };
        });
        
        var worksheet = XLSX.utils.json_to_sheet(exportData);
        var workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Change Request History");
        XLSX.writeFile(workbook, "change_request_history_" + new Date().toISOString().slice(0,10) + ".xlsx");
        showDockMessage("History exported to Excel!", "success");
    }
    
    function filterHistory() {
        renderRequestHistoryTable();
    }
    
    // ==================== KPI DETAIL FUNCTIONS ====================
    
    function showKpiDetailModal(title, entries) {
        var modal = document.getElementById('kpiDetailModal');
        var modalTitle = document.getElementById('kpiModalTitle');
        var modalBody = document.getElementById('kpiModalBody');
        
        if (!modal || !modalBody) return;
        
        modalTitle.innerHTML = '<i class="fas fa-chart-line"></i> ' + title + ' (' + entries.length + ' records)';
        
        if (entries.length === 0) {
            modalBody.innerHTML = '<div style="text-align:center; padding:40px;">No records found</div>';
            modal.style.display = 'flex';
            return;
        }
        
        currentDetailData = entries.map(function(entry, idx) {
            return {
                'Sl No': idx + 1,
                'Bus No': entry.busNo || entry.bus_no,
                'Original Depot': entry.originalHomeDepot || '-',
                'Docking Depot': entry.homeDepot || entry.home_depot || '-',
                'Cross-Depot': entry.isHomeDepotChanged ? 'Yes' : 'No',
                'Date of Dock': formatDateDMY(entry.dateOfDock || entry.date_of_dock),
                'Docked At': entry.dockedAt || entry.docked_at,
                'Reason': entry.dockReason || entry.reason_for_dock,
                'Status': entry.status,
                'Docked Days': calculateDockedDays(entry.dateOfDock || entry.date_of_dock)
            };
        });
        
        var tableHtml = '<div style="overflow-x: auto;"><table class="detail-table">' +
            '<thead><tr>' +
            '<th>Sl No</th><th>Bus No</th><th>Original Depot</th><th>Docking Depot</th><th>Cross-Depot</th><th>Date of Dock</th><th>Docked At</th><th>Reason</th><th>Status</th><th>Days</th>' +
            '</thead><tbody>';
        
        for (var i = 0; i < entries.length; i++) {
            var entry = entries[i];
            var isCrossDepot = entry.isHomeDepotChanged === true;
            tableHtml += '<tr>' +
                '<td>' + (i + 1) + '</td>' +
                '<td><strong>' + escapeHtml(entry.busNo || entry.bus_no) + '</strong>' + (isCrossDepot ? '<br><small style="color:#e67e22;">⚡ Cross-depot</small>' : '') + '</td>' +
                '<td>' + escapeHtml(entry.originalHomeDepot || '-') + '</td>' +
                '<td>' + escapeHtml(entry.homeDepot || entry.home_depot || '-') + '</td>' +
                '<td>' + (isCrossDepot ? '<span style="color:#e67e22;">Yes ⚡</span>' : 'No') + '</td>' +
                '<td>' + formatDateDMY(entry.dateOfDock || entry.date_of_dock) + '</td>' +
                '<td>' + escapeHtml(entry.dockedAt || entry.docked_at || '-') + '</td>' +
                '<td>' + escapeHtml(entry.dockReason || entry.reason_for_dock || '-') + '</td>' +
                '<td><span class="status-badge ' + (entry.status === 'Released' ? 'released' : (entry.status === 'Pending Approval' ? 'pending-edit' : 'active')) + '">' + (entry.status || 'Active') + '</span></td>' +
                '<td>' + calculateDockedDays(entry.dateOfDock || entry.date_of_dock) + '</td>' +
            '</tr>';
        }
        
        tableHtml += '</tbody></table></div>';
        modalBody.innerHTML = tableHtml;
        modal.style.display = 'flex';
    }
    
    function closeKpiDetailModal() {
        var modal = document.getElementById('kpiDetailModal');
        if (modal) modal.style.display = 'none';
        currentDetailData = [];
    }
    
    function exportKpiDetailToExcel() {
        if (currentDetailData.length === 0) {
            showDockMessage("No data to export!", "warning");
            return;
        }
        var worksheet = XLSX.utils.json_to_sheet(currentDetailData);
        var workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "KPI Details");
        XLSX.writeFile(workbook, "kpi_details_" + new Date().toISOString().slice(0,10) + ".xlsx");
        showDockMessage("Exported to Excel!", "success");
    }
    
    function showTodayDocksDetail() {
        var entries = JSON.parse(localStorage.getItem("keralaRtcDockEntries") || "[]");
        var today = new Date().toISOString().split('T')[0];
        var filtered = filterEntriesByUserRole(entries.filter(function(e) { 
            return (e.dateOfDock === today) && e.status !== "Released" && e.status !== "Rejected"; 
        }));
        showKpiDetailModal("Today's Docks", filtered);
    }
    
    function showTodayReleasesDetail() {
        var entries = JSON.parse(localStorage.getItem("keralaRtcDockEntries") || "[]");
        var today = new Date().toISOString().split('T')[0];
        var filtered = filterEntriesByUserRole(entries.filter(function(e) { 
            return e.actualReleaseDate === today || e.releasedDate === today; 
        }));
        showKpiDetailModal("Today's Releases", filtered);
    }
    
    function showActiveDocksDetail() {
        var entries = JSON.parse(localStorage.getItem("keralaRtcDockEntries") || "[]");
        var filtered = filterEntriesByUserRole(entries.filter(function(e) { 
            return e.status !== "Released" && e.status !== "Rejected"; 
        }));
        showKpiDetailModal("Active Docks", filtered);
    }
    
    function showPendingApprovalsDetail() {
        var entries = JSON.parse(localStorage.getItem("keralaRtcDockEntries") || "[]");
        var filtered = filterEntriesByUserRole(entries.filter(function(e) { 
            return e.status === "Pending Approval"; 
        }));
        showKpiDetailModal("Pending Approvals", filtered);
    }
    
    function showOverdueDocksDetail() {
        var entries = JSON.parse(localStorage.getItem("keralaRtcDockEntries") || "[]");
        var today = new Date().toISOString().split('T')[0];
        var filtered = filterEntriesByUserRole(entries.filter(function(e) { 
            return (e.proposedReleaseDate < today) && e.status !== "Released" && e.status !== "Rejected"; 
        }));
        showKpiDetailModal("Overdue Docks", filtered);
    }
    
    function showCrossDepotDocksDetail() {
        var entries = JSON.parse(localStorage.getItem("keralaRtcDockEntries") || "[]");
        var filtered = filterEntriesByUserRole(entries.filter(function(e) { 
            return e.isHomeDepotChanged === true && e.status !== "Released" && e.status !== "Rejected"; 
        }));
        showKpiDetailModal("Cross-Depot Docks", filtered);
    }
    
    function showPendingChangesDetail() {
        // FIXED: Get entries that have pending change requests
        var pendingRequestEntryIds = dockChangeRequests.filter(function(r) { 
            return r.status === "pending"; 
        }).map(function(r) { 
            return r.dockEntryId; 
        });
        
        var entries = JSON.parse(localStorage.getItem("keralaRtcDockEntries") || "[]");
        var filtered = filterEntriesByUserRole(entries.filter(function(e) { 
            return pendingRequestEntryIds.indexOf(e.id) !== -1; 
        }));
        showKpiDetailModal("Pending Change Requests", filtered);
    }

    // ==================== DROPDOWN POPULATION ====================
    
    function populateDropdowns() {
        var dockedAtSelect = document.getElementById("dockedAtLocation");
        if (dockedAtSelect) {
            dockedAtSelect.innerHTML = '<option value="">Select Docked At</option>';
            for (var i = 0; i < DEFAULT_DOCK_LOCATIONS.length; i++) {
                var loc = DEFAULT_DOCK_LOCATIONS[i];
                dockedAtSelect.innerHTML += '<option value="' + escapeHtml(loc) + '">' + escapeHtml(loc) + '</option>';
            }
        }
        
        var dockReasonSelect = document.getElementById("dockReason");
        if (dockReasonSelect) {
            dockReasonSelect.innerHTML = '<option value="">Select Reason for Dock</option>';
            for (var j = 0; j < DEFAULT_DOCK_REASONS.length; j++) {
                var reason = DEFAULT_DOCK_REASONS[j];
                dockReasonSelect.innerHTML += '<option value="' + escapeHtml(reason) + '">' + escapeHtml(reason) + '</option>';
            }
        }
        
        var typeOfDockSelect = document.getElementById("typeOfDock");
        if (typeOfDockSelect) {
            typeOfDockSelect.innerHTML = '<option value="">Select Type of Dock</option>';
            for (var k = 0; k < DEFAULT_DOCK_TYPES.length; k++) {
                var type = DEFAULT_DOCK_TYPES[k];
                typeOfDockSelect.innerHTML += '<option value="' + escapeHtml(type) + '">' + escapeHtml(type) + '</option>';
            }
        }
        
        var homeDepotSelect = document.getElementById("homeDepot");
        if (homeDepotSelect && allDepots.length > 0) {
            homeDepotSelect.innerHTML = '<option value="">Select Home Depot</option>';
            for (var d = 0; d < allDepots.length; d++) {
                var depot = allDepots[d];
                homeDepotSelect.innerHTML += '<option value="' + escapeHtml(depot) + '">' + escapeHtml(depot) + '</option>';
            }
        }
        
        var today = new Date().toISOString().split('T')[0];
        var dateOfDock = document.getElementById("dateOfDock");
        if (dateOfDock) {
            dateOfDock.value = today;
            dateOfDock.max = today;
            if (currentUser && currentUser.role === 'operator') {
                dateOfDock.disabled = true;
                dateOfDock.title = "Operators can only use current date";
            }
        }
        
        var proposedRelease = document.getElementById("proposedReleaseDate");
        if (proposedRelease) {
            proposedRelease.min = today;
            var nextWeek = new Date();
            nextWeek.setDate(nextWeek.getDate() + 7);
            proposedRelease.value = nextWeek.toISOString().split('T')[0];
        }
        
        var workshopField = document.getElementById("workshop");
        if (workshopField) {
            workshopField.removeAttribute("disabled");
            workshopField.placeholder = "Enter workshop name";
        }
        
        if (dockPermissions.role === 'operator') {
            var userDefaults = getUserDefaultDepotAndWorkshop();
            if (userDefaults.depot && homeDepotSelect) {
                homeDepotSelect.value = userDefaults.depot;
                homeDepotSelect.disabled = true;
                homeDepotSelect.title = "Auto-selected based on your login";
            }
            if (userDefaults.workshop && workshopField) {
                workshopField.value = userDefaults.workshop;
                workshopField.disabled = true;
                workshopField.title = "Auto-selected based on your login";
            }
        }
    }

    function autoFillBusDetails(busNo, busDepot, busWorkshop, busMakeType, busClass, busRegNo) {
        var bus = availableBuses.find(function(b) { return b.busNo === busNo; });
        
        if (!bus) {
            console.warn("Bus not found in availableBuses:", busNo);
            return;
        }
        
        var makeTypeField = document.getElementById("busMakeType");
        if (makeTypeField) makeTypeField.value = bus.makeType || "";
        
        var classField = document.getElementById("busClass");
        if (classField) classField.value = bus.busClass || "";
        
        var workshopDisplayField = document.getElementById("busWorkshopDisplay");
        if (workshopDisplayField) workshopDisplayField.value = bus.workshop || "";
        
        originalHomeDepot = bus.depot;
        originalHomeWorkshop = bus.workshop;
        
        var homeDepotSelect = document.getElementById("homeDepot");
        var workshopField = document.getElementById("workshop");
        
        if (dockPermissions.role === 'operator') {
            var userDefaults = getUserDefaultDepotAndWorkshop();
            if (homeDepotSelect) {
                homeDepotSelect.value = userDefaults.depot;
                homeDepotSelect.disabled = true;
            }
            if (workshopField) {
                workshopField.value = userDefaults.workshop;
                workshopField.disabled = true;
            }
            
            if (userDefaults.depot && originalHomeDepot && userDefaults.depot !== originalHomeDepot) {
                var warningMsg = "CROSS-DEPOT DOCKING WARNING!\n\n" +
                    "Bus " + busNo + " BELONGS to depot \"" + originalHomeDepot + "\" in master fleet.\n" +
                    "Original Workshop: " + (originalHomeWorkshop || 'N/A') + "\n\n" +
                    "You are logged in as \"" + userDefaults.depot + "\" operator.\n" +
                    "This bus will be DOCKED under depot \"" + userDefaults.depot + "\".\n" +
                    "Workshop will be: " + userDefaults.workshop + "\n\n" +
                    "The master fleet data will NOT be changed.\n" +
                    "This is a CROSS-DEPOT docking.\n\n" +
                    "Do you want to proceed with docking this bus under \"" + userDefaults.depot + "\"?";
                
                if (!confirm(warningMsg)) {
                    document.getElementById("busSearchDock").value = "";
                    return;
                }
                showDockMessage("Cross-depot docking: " + originalHomeDepot + " -> " + userDefaults.depot, "warning");
            }
        } else if (homeDepotSelect && !homeDepotSelect.disabled) {
            if (bus.depot && allDepots.indexOf(bus.depot) !== -1) {
                homeDepotSelect.value = bus.depot;
            }
            
            if (workshopField && bus.workshop) {
                workshopField.value = bus.workshop;
            }
            
            homeDepotSelect.onchange = function() {
                var selectedDepot = this.value;
                var originalDepot = originalHomeDepot;
                
                if (selectedDepot && originalDepot && selectedDepot !== originalDepot) {
                    var newWorkshop = getWorkshopForDepot(selectedDepot);
                    
                    var warnMsg = "CROSS-DEPOT DOCKING WARNING!\n\n" +
                        "Bus " + busNo + " BELONGS to depot \"" + originalDepot + "\" in master fleet.\n" +
                        "Original Workshop: " + (originalHomeWorkshop || 'N/A') + "\n\n" +
                        "You are docking it under depot \"" + selectedDepot + "\".\n" +
                        "Workshop will be changed to: " + (newWorkshop || 'Unknown') + "\n\n" +
                        "The master fleet data will NOT be changed.\n\n" +
                        "Do you want to proceed with docking this bus under \"" + selectedDepot + "\"?";
                    
                    if (confirm(warnMsg)) {
                        if (workshopField && newWorkshop) {
                            workshopField.value = newWorkshop;
                        }
                        showDockMessage("Cross-depot docking: " + originalDepot + " -> " + selectedDepot, "warning");
                    } else {
                        homeDepotSelect.value = originalDepot;
                        if (workshopField && originalHomeWorkshop) {
                            workshopField.value = originalHomeWorkshop;
                        }
                    }
                } else if (selectedDepot) {
                    var newWorkshop = getWorkshopForDepot(selectedDepot);
                    if (workshopField && newWorkshop) {
                        workshopField.value = newWorkshop;
                    }
                }
            };
        }
        
        if (workshopField && !workshopField.value && bus.depot) {
            var defaultWorkshop = getWorkshopForDepot(bus.depot);
            if (defaultWorkshop) {
                workshopField.value = defaultWorkshop;
            }
        }
    }

    function setupBusSearch() {
        var searchInput = document.getElementById("busSearchDock");
        var resultsContainer = document.getElementById("busSearchResultsDock");
        
        if (!searchInput || !resultsContainer) return;
        
        resultsContainer.style.cssText = "position: absolute; top: 100%; left: 0; right: 0; background: white; border: 1px solid #cbd5e1; border-radius: 8px; max-height: 300px; overflow-y: auto; z-index: 1000; display: none; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);";
        
        var wrapper = searchInput.parentElement;
        if (wrapper) wrapper.style.position = 'relative';
        
        searchInput.addEventListener("input", function() {
            var searchTerm = this.value.trim().toUpperCase();
            
            if (searchTerm.length < 2) {
                resultsContainer.style.display = "none";
                resultsContainer.innerHTML = "";
                return;
            }
            
            var buses = loadAvailableBuses();
            var matches = buses.filter(function(bus) { return bus.busNo.toUpperCase().indexOf(searchTerm) !== -1; }).slice(0, 15);
            
            if (matches.length === 0) {
                resultsContainer.innerHTML = '<div style="padding: 10px; color: #666;">No matching buses found</div>';
                resultsContainer.style.display = "block";
                return;
            }
            
            var html = '';
            for (var i = 0; i < matches.length; i++) {
                var bus = matches[i];
                html += '<div class="bus-search-result" data-busno="' + escapeHtml(bus.busNo) + '" data-depot="' + escapeHtml(bus.depot) + '" data-workshop="' + escapeHtml(bus.workshop) + '" data-maketype="' + escapeHtml(bus.makeType) + '" data-class="' + escapeHtml(bus.busClass) + '" data-regno="' + escapeHtml(bus.regNo) + '" style="padding: 12px; cursor: pointer; border-bottom: 1px solid #e2e8f0;">' +
                    '<div style="font-weight: bold; color: #1e3c2c;">' + escapeHtml(bus.busNo) + '</div>' +
                    '<div style="font-size: 0.7rem; color: #666;">' + escapeHtml(bus.regNo) + ' | Depot: ' + escapeHtml(bus.depot) + ' | Workshop: ' + escapeHtml(bus.workshop) + '</div>' +
                    '<div style="font-size: 0.65rem; color: #e67e22;">' + escapeHtml(bus.makeType) + ' ' + escapeHtml(bus.busClass) + '</div>' +
                '</div>';
            }
            resultsContainer.innerHTML = html;
            resultsContainer.style.display = "block";
            
            var resultItems = resultsContainer.querySelectorAll('.bus-search-result');
            for (var j = 0; j < resultItems.length; j++) {
                var item = resultItems[j];
                item.addEventListener('click', function() {
                    var busNo = this.getAttribute('data-busno');
                    var depot = this.getAttribute('data-depot');
                    var workshop = this.getAttribute('data-workshop');
                    var makeType = this.getAttribute('data-maketype');
                    var busClass = this.getAttribute('data-class');
                    var regNo = this.getAttribute('data-regno');
                    
                    searchInput.value = busNo;
                    resultsContainer.style.display = "none";
                    
                    var dockingStatus = checkBusDockingStatus(busNo);
                    if (dockingStatus.isDocked) {
                        alert("Bus " + busNo + " is already docked at " + dockingStatus.dockedAt + " since " + formatDateDMY(dockingStatus.dateOfDock) + ". Days docked: " + dockingStatus.daysDocked);
                        searchInput.value = "";
                        return;
                    }
                    
                    autoFillBusDetails(busNo, depot, workshop, makeType, busClass, regNo);
                    showDockMessage("Bus " + busNo + " selected. Original depot: " + depot + ", Workshop: " + (workshop || 'N/A'), "success");
                });
            }
        });
        
        document.addEventListener('click', function(e) {
            if (!searchInput.contains(e.target) && !resultsContainer.contains(e.target)) {
                resultsContainer.style.display = "none";
            }
        });
    }

    function setupRequirementsSuggestions() {
        var requirementsInput = document.getElementById("requirements");
        var suggestionsDropdown = document.getElementById("suggestionsDropdown");
        if (!requirementsInput) return;
        
        var commonRequirements = [
            "Engine oil change", "Brake pad replacement", "AC gas refill",
            "Electrical wiring check", "Tire alignment", "Battery replacement",
            "Clutch adjustment", "Gearbox service", "Coolant top up",
            "Filter replacement", "Welding work", "Painting touch up",
            "Seat repair", "Light replacement", "Wiper blade change"
        ];
        
        if (suggestionsDropdown) {
            suggestionsDropdown.style.cssText = "position: absolute; top: 100%; left: 0; right: 0; background: white; border: 1px solid #cbd5e1; border-radius: 8px; max-height: 200px; overflow-y: auto; z-index: 1000; display: none; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);";
            var wrapper = requirementsInput.parentElement;
            if (wrapper) wrapper.style.position = 'relative';
        }
        
        requirementsInput.addEventListener("input", function() {
            var value = this.value.toLowerCase();
            
            if (value.length < 2) {
                if (suggestionsDropdown) suggestionsDropdown.style.display = "none";
                return;
            }
            
            var matches = commonRequirements.filter(function(req) { return req.toLowerCase().indexOf(value) !== -1; }).slice(0, 6);
            
            if (matches.length === 0) {
                if (suggestionsDropdown) suggestionsDropdown.style.display = "none";
                return;
            }
            
            if (suggestionsDropdown) {
                var html = '';
                for (var i = 0; i < matches.length; i++) {
                    html += '<div class="suggestion-item" style="padding: 8px 12px; cursor: pointer; border-bottom: 1px solid #e2e8f0;">' + escapeHtml(matches[i]) + '</div>';
                }
                suggestionsDropdown.innerHTML = html;
                suggestionsDropdown.style.display = "block";
                
                var suggestionItems = suggestionsDropdown.querySelectorAll('.suggestion-item');
                for (var j = 0; j < suggestionItems.length; j++) {
                    var item = suggestionItems[j];
                    item.addEventListener('click', function() {
                        var currentValue = requirementsInput.value;
                        var suggestion = this.textContent;
                        requirementsInput.value = currentValue ? currentValue + ", " + suggestion : suggestion;
                        suggestionsDropdown.style.display = "none";
                    });
                }
            }
        });
        
        document.addEventListener('click', function(e) {
            if (suggestionsDropdown && requirementsInput && 
                !requirementsInput.contains(e.target) && !suggestionsDropdown.contains(e.target)) {
                suggestionsDropdown.style.display = "none";
            }
        });
    }

    function addDockEntry() {
        if (!dockPermissions.canAdd) {
            showDockMessage("You don't have permission to add dock entries!", "error");
            return;
        }
        
        var busNo = document.getElementById("busSearchDock").value.trim().toUpperCase();
        var dockedAt = document.getElementById("dockedAtLocation").value;
        var dockReason = document.getElementById("dockReason").value;
        var typeOfDock = document.getElementById("typeOfDock").value;
        var dateOfDock = document.getElementById("dateOfDock").value;
        var proposedReleaseDate = document.getElementById("proposedReleaseDate").value;
        var workshop = document.getElementById("workshop").value;
        var requirements = document.getElementById("requirements").value;
        var busMakeType = document.getElementById("busMakeType").value;
        var busClass = document.getElementById("busClass").value;
        var homeDepot = document.getElementById("homeDepot").value;
        var remarks = document.getElementById("dockRemarks") ? document.getElementById("dockRemarks").value : "";
        
        if (!busNo || !dockedAt || !dockReason || !typeOfDock || !dateOfDock || !proposedReleaseDate) {
            showDockMessage("Please fill all required fields", "error");
            return;
        }
        
        var masterBus = availableBuses.find(function(b) { return b.busNo === busNo; });
        if (!masterBus) {
            showDockMessage("Bus number not found in fleet database!", "error");
            return;
        }
        
        var dockingStatus = checkBusDockingStatus(busNo);
        if (dockingStatus.isDocked) {
            alert("Bus " + busNo + " is already docked at " + dockingStatus.dockedAt + " since " + formatDateDMY(dockingStatus.dateOfDock) + ". Days docked: " + dockingStatus.daysDocked);
            return;
        }
        
        var today = new Date().toISOString().split('T')[0];
        var status = "Docked";
        
        if (dockPermissions.role === 'operator') {
            var userDefaults = getUserDefaultDepotAndWorkshop();
            homeDepot = userDefaults.depot;
            workshop = userDefaults.workshop;
        }
        
        var isCrossDepot = (homeDepot && originalHomeDepot && homeDepot !== originalHomeDepot);
        
        if (!workshop && homeDepot) {
            workshop = getWorkshopForDepot(homeDepot);
        }
        
        if (dockPermissions.role === "operator") {
            if (dateOfDock !== today || proposedReleaseDate < today) {
                status = "Pending Approval";
                if (!confirm("Date change requires approval. Submit for approval?")) return;
            }
        }
        
        var newEntry = {
            id: Date.now(),
            busNo: busNo,
            regNo: masterBus.regNo || "",
            busMakeType: busMakeType || masterBus.makeType || "",
            busClass: busClass || masterBus.busClass || "",
            originalHomeDepot: originalHomeDepot || masterBus.depot || "",
            originalHomeWorkshop: originalHomeWorkshop || masterBus.workshop || "",
            homeDepot: homeDepot || originalHomeDepot || masterBus.depot || "",
            homeWorkshop: workshop || originalHomeWorkshop || masterBus.workshop || "",
            dockedAt: dockedAt,
            dockReason: dockReason,
            typeOfDock: typeOfDock,
            workshop: workshop || "",
            requirements: requirements || "",
            remarks: remarks,
            dateOfDock: dateOfDock,
            proposedReleaseDate: proposedReleaseDate,
            actualReleaseDate: null,
            status: status,
            isHomeDepotChanged: isCrossDepot,
            hasPendingChangeRequest: false,
            createdBy: currentUser ? currentUser.username : "system",
            createdByRole: currentUser ? currentUser.role : "viewer",
            createdAt: new Date().toISOString(),
            lastModified: new Date().toISOString(),
            releasedBy: null,
            releasedAt: null,
            approvedBy: null,
            approvedAt: null
        };
        
        if (isCrossDepot) {
            newEntry.crossDepotNote = "Bus originally belongs to " + originalHomeDepot + "/" + originalHomeWorkshop + ". Docked under " + homeDepot + "/" + workshop;
            console.log("Cross-depot docking:", newEntry.crossDepotNote);
        }
        
        dockEntries.unshift(newEntry);
        saveDockEntries();
        renderDockTable();
        refreshAllData();
        resetDockForm();
        
        var crossDepotMsg = isCrossDepot ? " (Cross-depot: " + originalHomeDepot + " -> " + homeDepot + ")" : "";
        showDockMessage("Dock entry created for " + busNo + crossDepotMsg, "success");
        
        if (status === "Pending Approval") {
            alert("Dock entry submitted for approval! Status: " + status);
        }
        
        addActivityLog("DOCK_CREATED", "Dock entry created for bus " + busNo + " under depot " + homeDepot, currentUser ? currentUser.id : null);
    }

    function releaseBus(entryId) {
        var entry = dockEntries.find(function(e) { return e.id === entryId; });
        if (!entry || entry.status === "Released") return;
        
        if (!canEditEntry(entry)) {
            showDockMessage("You don't have permission to release this bus!", "error");
            return;
        }
        
        var dockDays = calculateDockedDays(entry.dateOfDock);
        var releaseMsg = entry.isHomeDepotChanged ? 
            "Release bus " + entry.busNo + " from dock?\n\n" +
            "Original Unit: " + entry.originalHomeDepot + " / " + entry.originalHomeWorkshop + "\n" +
            "Docking Unit: " + entry.homeDepot + " / " + entry.homeWorkshop + "\n" +
            "Docked days: " + dockDays + " day" + (dockDays !== 1 ? 's' : '') :
            "Release bus " + entry.busNo + " from dock?\n\nUnit: " + entry.homeDepot + "\nDocked days: " + dockDays + " day" + (dockDays !== 1 ? 's' : '');
        
        if (confirm(releaseMsg)) {
            entry.status = "Released";
            entry.actualReleaseDate = new Date().toISOString().split('T')[0];
            entry.releasedBy = currentUser ? currentUser.username : null;
            entry.releasedAt = new Date().toISOString();
            saveDockEntries();
            renderDockTable();
            refreshAllData();
            showDockMessage("Bus " + entry.busNo + " released from " + entry.homeDepot, "success");
            addActivityLog("BUS_RELEASED", "Bus " + entry.busNo + " released from dock", currentUser ? currentUser.id : null);
        }
    }

    function deleteDockEntry(entryId) {
        if (!dockPermissions.canDelete) {
            showDockMessage("Only Admin can delete entries!", "error");
            return;
        }
        
        if (confirm("Delete this entry? This cannot be undone.")) {
            dockEntries = dockEntries.filter(function(e) { return e.id !== entryId; });
            saveDockEntries();
            renderDockTable();
            refreshAllData();
            showDockMessage("Entry deleted", "success");
            addActivityLog("DOCK_DELETED", "Dock entry deleted", currentUser ? currentUser.id : null);
        }
    }

    function resetDockForm() {
        var searchInput = document.getElementById("busSearchDock");
        if (searchInput) searchInput.value = "";
        
        var makeTypeField = document.getElementById("busMakeType");
        if (makeTypeField) makeTypeField.value = "";
        
        var classField = document.getElementById("busClass");
        if (classField) classField.value = "";
        
        var workshopDisplay = document.getElementById("busWorkshopDisplay");
        if (workshopDisplay) workshopDisplay.value = "";
        
        var workshopField = document.getElementById("workshop");
        if (workshopField && !workshopField.disabled) workshopField.value = "";
        
        var requirementsField = document.getElementById("requirements");
        if (requirementsField) requirementsField.value = "";
        
        var remarksField = document.getElementById("dockRemarks");
        if (remarksField) remarksField.value = "";
        
        var homeDepot = document.getElementById("homeDepot");
        if (homeDepot && !homeDepot.disabled) homeDepot.value = "";
        
        var today = new Date().toISOString().split('T')[0];
        var dateOfDock = document.getElementById("dateOfDock");
        if (dateOfDock) {
            dateOfDock.value = today;
            if (currentUser && currentUser.role === 'operator') {
                dateOfDock.disabled = true;
            }
        }
        
        var nextWeek = new Date();
        nextWeek.setDate(nextWeek.getDate() + 7);
        var proposedRelease = document.getElementById("proposedReleaseDate");
        if (proposedRelease) proposedRelease.value = nextWeek.toISOString().split('T')[0];
        
        var selects = ["dockedAtLocation", "dockReason", "typeOfDock"];
        for (var i = 0; i < selects.length; i++) {
            var el = document.getElementById(selects[i]);
            if (el && el.options.length > 0) el.selectedIndex = 0;
        }
        
        if (dockPermissions.role === 'operator') {
            var userDefaults = getUserDefaultDepotAndWorkshop();
            if (homeDepot && !homeDepot.disabled) homeDepot.value = userDefaults.depot;
            if (workshopField && !workshopField.disabled) workshopField.value = userDefaults.workshop;
        }
        
        originalHomeDepot = null;
        originalHomeWorkshop = null;
    }

    function renderDockTable() {
        var tbody = document.getElementById("dockTableBody");
        if (!tbody) return;
        
        var searchFilter = "";
        var searchFilterEl = document.getElementById("busSearchFilter");
        if (searchFilterEl) searchFilter = searchFilterEl.value.trim().toUpperCase();
        
        var filteredEntries = dockEntries.filter(function(e) { return e.status !== "Released"; });
        filteredEntries = filterEntriesByUserRole(filteredEntries);
        
        if (searchFilter) {
            filteredEntries = filteredEntries.filter(function(e) { return e.busNo && e.busNo.toUpperCase().indexOf(searchFilter) !== -1; });
        }
        
        if (filteredEntries.length === 0) {
            tbody.innerHTML = '<tr><td colspan="17" style="text-align:center; padding: 40px;">No active dock entries found.您</div></td>';
            return;
        }
        
        tbody.innerHTML = "";
        var sortedEntries = filteredEntries.slice().sort(function(a, b) { 
            return new Date(b.dateOfDock) - new Date(a.dateOfDock); 
        });
        
        for (var i = 0; i < sortedEntries.length; i++) {
            var entry = sortedEntries[i];
            var row = tbody.insertRow();
            var dockDays = calculateDockedDays(entry.dateOfDock);
            var canEdit = canEditEntry(entry);
            var isCrossDepot = entry.isHomeDepotChanged === true;
            var hasPendingRequest = entry.hasPendingChangeRequest === true;
            
            var batchCol = row.insertCell(0);
            batchCol.className = "batch-col";
            batchCol.style.display = batchMode ? "table-cell" : "none";
            batchCol.innerHTML = canEdit ? '<input type="checkbox" class="entry-checkbox" data-id="' + entry.id + '">' : "";
            
            row.insertCell(1).innerText = i + 1;
            
            var tooltipText = isCrossDepot ? ("Original Unit: " + entry.originalHomeDepot + " / " + entry.originalHomeWorkshop) : ("Unit: " + entry.homeDepot + " / " + entry.homeWorkshop);
            row.insertCell(2).innerHTML = isCrossDepot ? 
                '<span style="color: #e67e22; cursor: help;" title="' + escapeHtml(tooltipText) + '">' + escapeHtml(entry.homeDepot || "-") + ' ⚡</span>' : 
                '<span title="' + escapeHtml(tooltipText) + '">' + escapeHtml(entry.homeDepot || "-") + '</span>';
            
            row.insertCell(3).innerHTML = '<strong>' + escapeHtml(entry.busNo) + '</strong>' + (isCrossDepot ? '<br><small style="font-size:0.6rem;color:#e67e22;" title="Cross-depot docking">⚡ Cross-depot</small>' : '');
            row.insertCell(4).innerText = entry.busMakeType || "-";
            row.insertCell(5).innerText = entry.busClass || "-";
            row.insertCell(6).innerText = formatDateDMY(entry.dateOfDock);
            row.insertCell(7).innerText = entry.dockedAt || "-";
            row.insertCell(8).innerText = entry.dockReason || "-";
            row.insertCell(9).innerText = (entry.requirements || "-").substring(0, 40);
            row.insertCell(10).innerText = entry.workshop || entry.homeWorkshop || "-";
            row.insertCell(11).innerHTML = formatDateDMY(entry.proposedReleaseDate);
            row.insertCell(12).innerText = entry.typeOfDock || "-";
            row.insertCell(13).innerText = dockDays;
            row.insertCell(14).innerHTML = getStatusBadge(entry.status, entry.dateOfDock, entry.proposedReleaseDate, hasPendingRequest);
            
            var actionsCell = row.insertCell(15);
            var actionsHtml = '';
            
            if (entry.status !== "Released") {
                if (canEdit) {
                    actionsHtml += '<button onclick="window.releaseBus(' + entry.id + ')" class="action-btn release-btn" title="Release"><i class="fas fa-check-double"></i></button>';
                }
                if (dockPermissions.role === 'operator' && !hasPendingRequest) {
                    actionsHtml += '<button onclick="window.showChangeRequestModal(' + entry.id + ')" class="action-btn edit-btn" title="Request Date Change"><i class="fas fa-calendar-alt"></i></button>';
                }
                if (hasPendingRequest && canApproveChanges()) {
                    actionsHtml += '<span title="Change request pending" style="color:#e67e22; margin:0 5px;"><i class="fas fa-clock"></i> Pending</span>';
                }
            }
            
            if (dockPermissions.canDelete) {
                actionsHtml += '<button onclick="window.deleteDockEntry(' + entry.id + ')" class="action-btn delete-btn" title="Delete"><i class="fas fa-trash-alt"></i></button>';
            }
            actionsCell.innerHTML = actionsHtml || "-";
        }
        
        var checkboxes = document.querySelectorAll('.entry-checkbox');
        for (var j = 0; j < checkboxes.length; j++) {
            var cb = checkboxes[j];
            cb.addEventListener('change', handleCheckboxChange);
        }
    }

    function handleCheckboxChange(e) {
        var id = parseInt(e.target.getAttribute('data-id'));
        if (e.target.checked) {
            if (selectedItems.indexOf(id) === -1) selectedItems.push(id);
        } else {
            var index = selectedItems.indexOf(id);
            if (index !== -1) selectedItems.splice(index, 1);
        }
        updateSelectedCount();
    }

    function updateSelectedCount() {
        var countSpan = document.getElementById("selectedCount");
        if (countSpan) countSpan.innerText = selectedItems.length;
    }

    function toggleBatchMode() {
        batchMode = !batchMode;
        var batchCols = document.querySelectorAll(".batch-col");
        var batchBar = document.getElementById("batchActionsBar");
        
        for (var i = 0; i < batchCols.length; i++) {
            batchCols[i].style.display = batchMode ? "table-cell" : "none";
        }
        
        if (batchBar) {
            if (batchMode) {
                batchBar.classList.add("show");
            } else {
                batchBar.classList.remove("show");
            }
        }
        
        if (!batchMode) {
            selectedItems = [];
            updateSelectedCount();
            var checkboxes = document.querySelectorAll('.entry-checkbox');
            for (var j = 0; j < checkboxes.length; j++) {
                checkboxes[j].checked = false;
            }
        }
    }

    function batchRelease() {
        if (selectedItems.length === 0) {
            showDockMessage("No items selected!", "error");
            return;
        }
        
        var crossDepotCount = 0;
        for (var i = 0; i < selectedItems.length; i++) {
            var entry = dockEntries.find(function(e) { return e.id === selectedItems[i]; });
            if (entry && entry.isHomeDepotChanged) crossDepotCount++;
        }
        
        var msg = crossDepotCount > 0 ? 
            "Release " + selectedItems.length + " selected bus(es)? (" + crossDepotCount + " cross-depot)" :
            "Release " + selectedItems.length + " selected bus(es)?";
        
        if (confirm(msg)) {
            for (var j = 0; j < selectedItems.length; j++) {
                var entry = dockEntries.find(function(e) { return e.id === selectedItems[j]; });
                if (entry && entry.status !== "Released") {
                    entry.status = "Released";
                    entry.actualReleaseDate = new Date().toISOString().split('T')[0];
                    entry.releasedBy = currentUser ? currentUser.username : null;
                    entry.releasedAt = new Date().toISOString();
                }
            }
            saveDockEntries();
            renderDockTable();
            refreshAllData();
            toggleBatchMode();
            showDockMessage("Released " + selectedItems.length + " bus(es)", "success");
        }
    }

    function searchBusHistory() {
        var searchInput = document.getElementById("busSearchFilter");
        if (!searchInput) return;
        
        var busNo = searchInput.value.trim().toUpperCase();
        if (!busNo) {
            renderDockTable();
            return;
        }
        
        var busEntries = dockEntries.filter(function(e) { return e.busNo && e.busNo.toUpperCase().indexOf(busNo) !== -1; });
        
        if (busEntries.length > 0) {
            showBusHistoryModal(busNo, busEntries);
        } else {
            alert("No dock history found for bus " + busNo);
        }
    }

    function showBusHistoryModal(busNo, entries) {
        var modal = document.getElementById("busHistoryModal");
        var historyTitle = document.getElementById("historyBusNo");
        var historyBody = document.getElementById("historyTableBody");
        
        if (!modal || !historyBody) return;
        if (historyTitle) historyTitle.innerText = busNo;
        
        historyBody.innerHTML = "";
        var sortedEntries = entries.slice().sort(function(a, b) { 
            return new Date(b.dateOfDock) - new Date(a.dateOfDock); 
        });
        
        for (var i = 0; i < sortedEntries.length; i++) {
            var entry = sortedEntries[i];
            var row = historyBody.insertRow();
            row.insertCell(0).innerText = formatDateDMY(entry.dateOfDock);
            row.insertCell(1).innerText = entry.status || "-";
            row.insertCell(2).innerText = entry.dockReason || "-";
            row.insertCell(3).innerText = entry.dockedAt || "-";
            row.insertCell(4).innerHTML = '<strong>' + escapeHtml(entry.homeDepot || "-") + '</strong>' + (entry.isHomeDepotChanged ? '<br><small>Cross-depot</small>' : '');
            row.insertCell(5).innerHTML = entry.isHomeDepotChanged ? '<span style="color:#e67e22;">' + escapeHtml(entry.originalHomeDepot || "-") + '</span>' : "-";
            row.insertCell(6).innerText = entry.homeWorkshop || "-";
            row.insertCell(7).innerText = entry.originalHomeWorkshop || "-";
            row.insertCell(8).innerText = entry.actualReleaseDate ? formatDateDMY(entry.actualReleaseDate) : "-";
        }
        
        modal.style.display = "flex";
    }

    function closeBusHistoryModal() {
        var modal = document.getElementById("busHistoryModal");
        if (modal) modal.style.display = "none";
    }

    function exportToExcel() {
        var exportData = [];
        for (var idx = 0; idx < dockEntries.length; idx++) {
            var entry = dockEntries[idx];
            exportData.push({
                'Sl. No': idx + 1,
                'Bus No': entry.busNo,
                'Original Depot': entry.originalHomeDepot || '-',
                'Original Workshop': entry.originalHomeWorkshop || '-',
                'Docking Depot': entry.homeDepot || '-',
                'Docking Workshop': entry.homeWorkshop || '-',
                'Cross-Depot': entry.isHomeDepotChanged ? 'Yes' : 'No',
                'Make & Type': entry.busMakeType,
                'Date of Dock': formatDateDMY(entry.dateOfDock),
                'Docked At': entry.dockedAt,
                'Reason': entry.dockReason,
                'Type': entry.typeOfDock,
                'Proposed Release': formatDateDMY(entry.proposedReleaseDate),
                'Status': entry.status,
                'Released Date': entry.actualReleaseDate ? formatDateDMY(entry.actualReleaseDate) : '-',
                'Docked Days': calculateDockedDays(entry.dateOfDock)
            });
        }
        
        var worksheet = XLSX.utils.json_to_sheet(exportData);
        var workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Dock Entries");
        XLSX.writeFile(workbook, "dock_entries_" + new Date().toISOString().slice(0,10) + ".xlsx");
        showDockMessage("Exported to Excel!", "success");
    }

    function exportToPDF() {
        if (typeof window.jspdf === 'undefined') {
            showDockMessage("PDF library not ready", "error");
            return;
        }
        
        var jsPDF = window.jspdf.jsPDF;
        var doc = new jsPDF({ orientation: 'landscape' });
        
        var tableData = [];
        for (var i = 0; i < Math.min(dockEntries.length, 50); i++) {
            var entry = dockEntries[i];
            tableData.push([
                entry.busNo,
                entry.originalHomeDepot || '-',
                entry.homeDepot || '-',
                entry.isHomeDepotChanged ? 'Yes' : 'No',
                formatDateDMY(entry.dateOfDock),
                entry.dockedAt || '-',
                (entry.dockReason || '-').substring(0, 20),
                entry.status,
                calculateDockedDays(entry.dateOfDock)
            ]);
        }
        
        if (typeof doc.autoTable === 'function') {
            doc.autoTable({
                head: [['Bus No', 'Original Depot', 'Docking Depot', 'Cross', 'Date', 'Location', 'Reason', 'Status', 'Days']],
                body: tableData,
                theme: 'striped',
                headStyles: { fillColor: [30, 60, 44] }
            });
        }
        
        doc.setFontSize(16);
        doc.text('Dock Entries Report', 14, 15);
        doc.save("dock_entries_" + new Date().toISOString().slice(0,10) + ".pdf");
        showDockMessage("Exported to PDF!", "success");
    }

    function updateTodaySummaryCards() {
        var todayDocks = document.getElementById("summaryTodayDocks");
        var todayReleases = document.getElementById("summaryTodayReleases");
        var pendingApprovals = document.getElementById("summaryPendingApprovals");
        
        if (todayDocks) todayDocks.innerText = getTodayDocksCount();
        if (todayReleases) todayReleases.innerText = getTodayReleasesCount();
        if (pendingApprovals) pendingApprovals.innerText = getPendingApprovalsCount();
    }

    // FIXED: Update Dashboard Stats - ensure all counts are accurate
    function updateDashboardStats() {
        var modernTodayDocks = document.getElementById("modernTodayDocks");
        var modernTodayReleases = document.getElementById("modernTodayReleases");
        var modernActiveDocks = document.getElementById("modernActiveDocks");
        var modernPendingApprovals = document.getElementById("modernPendingApprovals");
        var modernOverdueDocks = document.getElementById("modernOverdueDocks");
        var modernCrossDepotDocks = document.getElementById("modernCrossDepotDocks");
        
        if (modernTodayDocks) modernTodayDocks.innerText = getTodayDocksCount();
        if (modernTodayReleases) modernTodayReleases.innerText = getTodayReleasesCount();
        if (modernActiveDocks) modernActiveDocks.innerText = getActiveDocksCount();
        if (modernPendingApprovals) modernPendingApprovals.innerText = getPendingApprovalsCount();
        if (modernOverdueDocks) modernOverdueDocks.innerText = getOverdueActiveCount();
        if (modernCrossDepotDocks) modernCrossDepotDocks.innerText = getCrossDepotActiveCount();
        
        // FIXED: Update pending changes count directly from dockChangeRequests
        var pendingChangesCount = getPendingChangeRequestsCount();
        var pendingChangesCountDisplay = document.getElementById('pendingChangesCountDisplay');
        if (pendingChangesCountDisplay) pendingChangesCountDisplay.innerText = pendingChangesCount;
        
        updatePendingChangesCount();
    }

    function destroyAllCharts() {
        var chartNames = ['weeklyTrend', 'reasons', 'depotLoad'];
        for (var i = 0; i < chartNames.length; i++) {
            var chartName = chartNames[i];
            if (dockCharts[chartName]) {
                try {
                    dockCharts[chartName].destroy();
                } catch(e) {}
                dockCharts[chartName] = null;
            }
        }
    }

    function updateAnalytics() {
        if (typeof Chart === 'undefined') {
            console.warn("Chart.js not loaded yet, skipping analytics update");
            return;
        }
        
        var entries = filterEntriesByUserRole(dockEntries);
        
        function isCanvasAvailable(canvasId) {
            var canvas = document.getElementById(canvasId);
            if (!canvas) return false;
            if (!canvas.parentElement) return false;
            return true;
        }
        
        if (isCanvasAvailable("weeklyTrendChart")) {
            try {
                if (dockCharts.weeklyTrend) {
                    dockCharts.weeklyTrend.destroy();
                    dockCharts.weeklyTrend = null;
                }
                
                var weeklyData = [0,0,0,0,0,0,0];
                for (var i = 0; i < entries.length; i++) {
                    var e = entries[i];
                    var d = parseDateSafe(e.dateOfDock);
                    if (d && !isNaN(d.getDay())) {
                        var dayIndex = d.getDay();
                        if (dayIndex >= 0 && dayIndex < 7) {
                            weeklyData[dayIndex]++;
                        }
                    }
                }
                
                var weeklyCanvas = document.getElementById("weeklyTrendChart");
                if (weeklyCanvas && weeklyCanvas.getContext) {
                    dockCharts.weeklyTrend = new Chart(weeklyCanvas, {
                        type: 'line',
                        data: { 
                            labels: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], 
                            datasets: [{ 
                                label: 'Docks', 
                                data: weeklyData, 
                                borderColor: '#e67e22', 
                                backgroundColor: 'rgba(230,126,34,0.1)',
                                fill: true,
                                tension: 0.4
                            }] 
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: true,
                            plugins: {
                                legend: { position: 'top' }
                            }
                        }
                    });
                }
            } catch(e) {
                console.warn("Error creating weekly trend chart:", e.message);
                dockCharts.weeklyTrend = null;
            }
        }
        
        if (isCanvasAvailable("reasonsChart")) {
            try {
                if (dockCharts.reasons) {
                    dockCharts.reasons.destroy();
                    dockCharts.reasons = null;
                }
                
                var reasons = {};
                for (var j = 0; j < entries.length; j++) {
                    var entry = entries[j];
                    if (entry.dockReason) {
                        reasons[entry.dockReason] = (reasons[entry.dockReason] || 0) + 1;
                    }
                }
                var sortedReasons = Object.entries(reasons).sort(function(a,b) { return b[1] - a[1]; }).slice(0, 6);
                
                var reasonsCanvas = document.getElementById("reasonsChart");
                if (reasonsCanvas && reasonsCanvas.getContext) {
                    dockCharts.reasons = new Chart(reasonsCanvas, {
                        type: 'pie',
                        data: {
                            labels: sortedReasons.map(function(r) { return r[0]; }),
                            datasets: [{ 
                                data: sortedReasons.map(function(r) { return r[1]; }), 
                                backgroundColor: ['#e67e22','#3498db','#10b981','#f97316','#8b5cf6','#dc2626'] 
                            }]
                        },
                        options: { 
                            responsive: true,
                            maintainAspectRatio: true,
                            plugins: {
                                legend: { position: 'right' }
                            }
                        }
                    });
                }
            } catch(e) {
                console.warn("Error updating reasons chart:", e.message);
                dockCharts.reasons = null;
            }
        }
        
        if (isCanvasAvailable("depotLoadChart")) {
            try {
                if (dockCharts.depotLoad) {
                    dockCharts.depotLoad.destroy();
                    dockCharts.depotLoad = null;
                }
                
                var depots = {};
                for (var k = 0; k < entries.length; k++) {
                    var entryDepot = entries[k];
                    if (entryDepot.homeDepot) {
                        depots[entryDepot.homeDepot] = (depots[entryDepot.homeDepot] || 0) + 1;
                    }
                }
                var sortedDepots = Object.entries(depots).sort(function(a,b) { return b[1] - a[1]; }).slice(0, 8);
                
                var depotCanvas = document.getElementById("depotLoadChart");
                if (depotCanvas && depotCanvas.getContext) {
                    dockCharts.depotLoad = new Chart(depotCanvas, {
                        type: 'bar',
                        data: {
                            labels: sortedDepots.map(function(d) { return d[0]; }),
                            datasets: [{ 
                                label: 'Active Docks', 
                                data: sortedDepots.map(function(d) { return d[1]; }), 
                                backgroundColor: '#e67e22', 
                                borderRadius: 8 
                            }]
                        },
                        options: { 
                            responsive: true,
                            maintainAspectRatio: true,
                            plugins: {
                                legend: { position: 'top' }
                            },
                            scales: {
                                y: {
                                    beginAtZero: true,
                                    ticks: { stepSize: 1 }
                                }
                            }
                        }
                    });
                }
            } catch(e) {
                console.warn("Error updating depot chart:", e.message);
                dockCharts.depotLoad = null;
            }
        }
        
        // Update insights grid with current stats
        var insightsGrid = document.getElementById('insightsGrid');
        if (insightsGrid) {
            var totalDocks = entries.length;
            var avgDays = 0;
            for (var a = 0; a < entries.length; a++) {
                avgDays += calculateDockedDays(entries[a].dateOfDock);
            }
            avgDays = avgDays / (totalDocks || 1);
            
            var reasonsList = Object.keys(reasons || {});
            var topReason = reasonsList.length > 0 ? reasonsList[0] : 'N/A';
            
            insightsGrid.innerHTML = 
                '<div class="insight-card"><div class="insight-title">Total Docks</div><div class="insight-value">' + totalDocks + '</div><div class="insight-trend"><i class="fas fa-chart-line"></i> All time entries</div></div>' +
                '<div class="insight-card"><div class="insight-title">Avg Dock Duration</div><div class="insight-value">' + avgDays.toFixed(1) + ' days</div><div class="insight-trend"><i class="fas fa-clock"></i> Average time in dock</div></div>' +
                '<div class="insight-card"><div class="insight-title">Most Common Reason</div><div class="insight-value">' + escapeHtml(topReason) + '</div><div class="insight-trend"><i class="fas fa-exclamation-triangle"></i> Top issue</div></div>' +
                '<div class="insight-card"><div class="insight-title">Active Docks</div><div class="insight-value">' + getActiveDocksCount() + '</div><div class="insight-trend"><i class="fas fa-tools"></i> Currently in workshop</div></div>';
        }
        
        // Update top buses
        var busCounts = {};
        for (var b = 0; b < entries.length; b++) {
            var busEntry = entries[b];
            var busNo = busEntry.busNo;
            if (busNo) {
                busCounts[busNo] = (busCounts[busNo] || 0) + 1;
            }
        }
        var sortedBuses = Object.entries(busCounts).sort(function(a, b) { return b[1] - a[1]; }).slice(0, 10);
        var topBusesBody = document.getElementById('topBusesBody');
        if (topBusesBody) {
            if (sortedBuses.length === 0) {
                topBusesBody.innerHTML = '<tr><td colspan="5" style="text-align:center;">No data available</div></tr>';
            } else {
                var topHtml = '';
                for (var r = 0; r < sortedBuses.length; r++) {
                    topHtml += '<tr>' +
                        '<td><span class="rank-badge">' + (r + 1) + '</span></td>' +
                        '<td><strong>' + escapeHtml(sortedBuses[r][0]) + '</strong></td>' +
                        '<td>N/A</div>' +
                        '<td style="color:#e67e22;font-weight:700;">' + sortedBuses[r][1] + ' times</div>' +
                        '<td>N/A</div>' +
                    '</tr>';
                }
                topBusesBody.innerHTML = topHtml;
            }
        }
    }

    function addActivityLog(action, details, userId) {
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
                timestamp: new Date().toISOString(),
                action: action,
                details: details,
                user: currentUser ? currentUser.username : "system",
                userId: userId,
                role: currentUser ? currentUser.role : "system"
            });
            
            if (activityLog.length > 1000) activityLog = activityLog.slice(0, 1000);
            localStorage.setItem("keralaRtcActivityLog", JSON.stringify(activityLog));
        } catch(e) {
            console.error("Error adding activity log:", e);
        }
    }

    function showDockMessage(message, type) {
        var msgDiv = document.getElementById("uploadMsg");
        if (msgDiv) {
            var bgColor = type === 'error' ? '#fee2e2' : (type === 'warning' ? '#fef3c7' : '#d1fae5');
            var textColor = type === 'error' ? '#dc2626' : (type === 'warning' ? '#92400e' : '#10b981');
            msgDiv.textContent = message;
            msgDiv.style.cssText = "display: block; padding: 10px; background: " + bgColor + "; color: " + textColor + "; border-radius: 8px; margin: 10px 0;";
            setTimeout(function() { msgDiv.style.display = "none"; }, 3000);
        }
    }

    function startAutoRefresh() {
        if (autoRefreshTimer) clearInterval(autoRefreshTimer);
        autoRefreshTimer = setInterval(refreshAllData, 30000);
    }

    function stopAutoRefresh() {
        if (autoRefreshTimer) {
            clearInterval(autoRefreshTimer);
            autoRefreshTimer = null;
        }
    }

    function refreshAllData() {
        try {
            loadDockEntries();
            loadChangeRequests();
            renderDockTable();
            renderChangeRequestsTable();
            renderRequestHistoryTable();
            updateTodaySummaryCards();
            updateDashboardStats();
            updatePendingChangesCount();
            
            setTimeout(function() {
                try {
                    updateAnalytics();
                } catch(e) {
                    console.warn("Analytics update skipped:", e.message);
                }
            }, 150);
        } catch(e) {
            console.error("Error refreshing data:", e);
        }
    }

    function setupEventListeners() {
        var addBtn = document.getElementById("addDockEntryBtn");
        if (addBtn) addBtn.addEventListener("click", addDockEntry);
        
        var resetBtn = document.getElementById("resetDockFormBtn");
        if (resetBtn) resetBtn.addEventListener("click", resetDockForm);
        
        var exportExcelBtn = document.getElementById("exportExcelBtn");
        if (exportExcelBtn) exportExcelBtn.addEventListener("click", exportToExcel);
        
        var exportPdfBtn = document.getElementById("exportPdfBtn");
        if (exportPdfBtn) exportPdfBtn.addEventListener("click", exportToPDF);
        
        var searchHistoryBtn = document.getElementById("searchBusHistoryBtn");
        if (searchHistoryBtn) searchHistoryBtn.addEventListener("click", searchBusHistory);
        
        var clearSearchBtn = document.getElementById("clearSearchBtn");
        if (clearSearchBtn) {
            clearSearchBtn.addEventListener("click", function() {
                var searchInput = document.getElementById("busSearchFilter");
                if (searchInput) searchInput.value = "";
                renderDockTable();
            });
        }
        
        var refreshBtn = document.getElementById("refreshDockTableBtn");
        if (refreshBtn) refreshBtn.addEventListener("click", refreshAllData);
        
        var batchSelectBtn = document.getElementById("batchSelectBtn");
        if (batchSelectBtn) batchSelectBtn.addEventListener("click", toggleBatchMode);
        
        var batchReleaseBtn = document.getElementById("batchReleaseBtn");
        if (batchReleaseBtn) batchReleaseBtn.addEventListener("click", batchRelease);
        
        var batchCancelBtn = document.getElementById("batchCancelBtn");
        if (batchCancelBtn) batchCancelBtn.addEventListener("click", toggleBatchMode);
        
        var autoRefreshCheckbox = document.getElementById("autoRefreshCheckbox");
        if (autoRefreshCheckbox) {
            var saved = localStorage.getItem("dockAutoRefresh") === "true";
            autoRefreshCheckbox.checked = saved;
            if (saved) startAutoRefresh();
            autoRefreshCheckbox.addEventListener("change", function(e) {
                if (e.target.checked) {
                    startAutoRefresh();
                    localStorage.setItem("dockAutoRefresh", "true");
                } else {
                    stopAutoRefresh();
                    localStorage.setItem("dockAutoRefresh", "false");
                }
                var statusSpan = document.getElementById("autoRefreshStatus");
                if (statusSpan) statusSpan.innerText = e.target.checked ? "ON" : "OFF";
            });
        }
        
        var statusSpan = document.getElementById("autoRefreshStatus");
        if (statusSpan) {
            statusSpan.innerText = localStorage.getItem("dockAutoRefresh") === "true" ? "ON" : "OFF";
        }
        
        var closeRejectModal = document.getElementById("closeRejectModal");
        if (closeRejectModal) {
            closeRejectModal.addEventListener("click", function() {
                document.getElementById("rejectModal").style.display = "none";
            });
        }
        
        var cancelRejectBtn = document.getElementById("cancelRejectBtn");
        if (cancelRejectBtn) {
            cancelRejectBtn.addEventListener("click", function() {
                document.getElementById("rejectModal").style.display = "none";
            });
        }
        
        var historySearchInput = document.getElementById("historySearchInput");
        if (historySearchInput) {
            historySearchInput.addEventListener("input", function() {
                renderRequestHistoryTable();
            });
        }
        
        var historyStatusFilter = document.getElementById("historyStatusFilter");
        if (historyStatusFilter) {
            historyStatusFilter.addEventListener("change", function() {
                renderRequestHistoryTable();
            });
        }
        
        var clearHistoryBtn = document.getElementById("clearHistoryBtn");
        if (clearHistoryBtn) {
            clearHistoryBtn.addEventListener("click", clearRequestHistory);
        }
        
        var exportHistoryBtn = document.getElementById("exportHistoryBtn");
        if (exportHistoryBtn) {
            exportHistoryBtn.addEventListener("click", exportHistoryToExcel);
        }
    }

    function initTabs() {
        var mainTabs = document.querySelectorAll('.main-tab');
        var mainContents = document.querySelectorAll('.main-tab-content');
        
        if (mainTabs.length > 0) {
            for (var i = 0; i < mainTabs.length; i++) {
                var tab = mainTabs[i];
                tab.addEventListener('click', function() {
                    var target = this.getAttribute('data-main-tab');
                    for (var t = 0; t < mainTabs.length; t++) {
                        mainTabs[t].classList.remove('active');
                    }
                    for (var c = 0; c < mainContents.length; c++) {
                        mainContents[c].classList.remove('active');
                    }
                    this.classList.add('active');
                    var activeContent = document.getElementById("main-tab-" + target);
                    if (activeContent) activeContent.classList.add('active');
                    
                    if (target === 'analytics') {
                        setTimeout(function() {
                            try {
                                destroyAllCharts();
                                updateAnalytics();
                            } catch(e) {
                                console.warn("Analytics update on tab switch failed:", e.message);
                            }
                        }, 100);
                    }
                    
                    if (target === 'approvals') {
                        renderChangeRequestsTable();
                    }
                    
                    if (target === 'history') {
                        renderRequestHistoryTable();
                    }
                });
            }
        }
        
        var dockSubTabs = document.querySelectorAll('.dock-sub-tab');
        var dockSubContents = document.querySelectorAll('.dock-sub-content');
        
        if (dockSubTabs.length > 0) {
            for (var j = 0; j < dockSubTabs.length; j++) {
                var subTab = dockSubTabs[j];
                subTab.addEventListener('click', function() {
                    var target = this.getAttribute('data-sub-tab');
                    for (var t = 0; t < dockSubTabs.length; t++) {
                        dockSubTabs[t].classList.remove('active');
                    }
                    for (var c = 0; c < dockSubContents.length; c++) {
                        dockSubContents[c].classList.remove('active');
                    }
                    this.classList.add('active');
                    var activeContent = document.getElementById("sub-tab-" + target);
                    if (activeContent) activeContent.classList.add('active');
                });
            }
        }
        
        var dashboardTabs = document.querySelectorAll('.dashboard-tab');
        var dashboardPanels = document.querySelectorAll('.dashboard-panel');
        
        if (dashboardTabs.length > 0) {
            for (var k = 0; k < dashboardTabs.length; k++) {
                var dashTab = dashboardTabs[k];
                dashTab.addEventListener('click', function() {
                    var target = this.getAttribute('data-dashboard');
                    for (var t = 0; t < dashboardTabs.length; t++) {
                        dashboardTabs[t].classList.remove('active');
                    }
                    for (var p = 0; p < dashboardPanels.length; p++) {
                        dashboardPanels[p].classList.remove('active');
                    }
                    this.classList.add('active');
                    var activePanel = document.getElementById("dashboard-" + target);
                    if (activePanel) activePanel.classList.add('active');
                });
            }
        }
    }

    function cleanup() {
        destroyAllCharts();
        if (autoRefreshTimer) {
            clearInterval(autoRefreshTimer);
            autoRefreshTimer = null;
        }
    }

    function init() {
        console.log("Initializing Dock Position Management with Complete Change Request System...");
        try {
            updatePermissions();
            loadDockEntries();
            loadChangeRequests();
            loadAvailableBuses();
            populateDropdowns();
            setupBusSearch();
            setupRequirementsSuggestions();
            setupEventListeners();
            initTabs();
            refreshAllData();
            window.addEventListener('beforeunload', cleanup);
            console.log("Dock Module initialized successfully");
        } catch(e) {
            console.error("Error initializing dock module:", e);
        }
    }

    // Global exports
    window.releaseBus = releaseBus;
    window.deleteDockEntry = deleteDockEntry;
    window.closeBusHistoryModal = closeBusHistoryModal;
    window.toggleBatchMode = toggleBatchMode;
    window.batchRelease = batchRelease;
    window.showChangeRequestModal = showChangeRequestModal;
    window.approveChangeRequest = approveChangeRequest;
    window.showRejectModal = showRejectModal;
    window.rejectChangeRequest = rejectChangeRequest;
    window.closeKpiDetailModal = closeKpiDetailModal;
    window.exportKpiDetailToExcel = exportKpiDetailToExcel;
    window.showTodayDocksDetail = showTodayDocksDetail;
    window.showTodayReleasesDetail = showTodayReleasesDetail;
    window.showActiveDocksDetail = showActiveDocksDetail;
    window.showPendingApprovalsDetail = showPendingApprovalsDetail;
    window.showOverdueDocksDetail = showOverdueDocksDetail;
    window.showCrossDepotDocksDetail = showCrossDepotDocksDetail;
    window.showPendingChangesDetail = showPendingChangesDetail;
    window.filterHistory = filterHistory;
    window.refreshAllData = refreshAllData;
    window.updateDashboardStats = updateDashboardStats;
    
    window.showStatDetails = function(stat) {
        var values = {
            todayDocks: getTodayDocksCount(),
            todayReleases: getTodayReleasesCount(),
            activeDocks: getActiveDocksCount(),
            pendingApprovals: getPendingApprovalsCount(),
            overdueDocks: getOverdueActiveCount(),
            crossDepotDocks: getCrossDepotActiveCount(),
            pendingChanges: getPendingChangeRequestsCount()
        };
        var labels = {
            todayDocks: "Today's Docks", 
            todayReleases: "Today's Releases", 
            activeDocks: "Active Docks",
            pendingApprovals: "Pending Approvals", 
            overdueDocks: "Overdue Docks", 
            crossDepotDocks: "Cross-Depot Docks",
            pendingChanges: "Pending Change Requests"
        };
        alert(labels[stat] + ": " + values[stat]);
    };
    
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();