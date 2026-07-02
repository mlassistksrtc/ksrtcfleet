// ==================== TRANSFER & ADDITION MODULE WITH ENHANCED FEATURES ====================

let selectedBusForTransfer = null;
let selectedBusForEdit = null;
let transferHistory = [];
let scrappedBuses = [];
let depotWorkshopDistrictMap = new Map();
let currentBusHistoryData = [];
let staleTransferThreshold = 730; // Default 2 years in days
let selectedBusesForCompare = [];
let transferAnalyticsData = null;

// Workshop Incharge mapping
const TRANSFER_WORKSHOP_INCHARGE_MAPPING = {
    "CWS": { workshop: "Central Works", depot: "CWS" },
    "RWM": { workshop: "Regional Workshop Mavelikkara", depot: "RWM" },
    "RWA": { workshop: "Regional Workshop Aluva", depot: "RWA" },
    "RWE": { workshop: "Regional Workshop Edappal", depot: "RWE" },
    "RWK": { workshop: "Regional Workshop Kozhikkode", depot: "RWK" }
};

// ==================== DATE FORMATTING FUNCTIONS (UNIFIED & FIXED) ====================

// Master date parser - converts any date format to a valid Date object
function parseToDateObject(dateValue) {
    if (!dateValue) return null;
    
    try {
        // If it's already a valid Date object
        if (dateValue instanceof Date && !isNaN(dateValue.getTime())) {
            return dateValue;
        }
        
        // Handle Excel serial number
        if (typeof dateValue === 'number' || (!isNaN(dateValue) && String(dateValue).length < 6 && String(dateValue).length > 0)) {
            let serial = parseInt(dateValue);
            if (serial > 25569 && serial < 50000) {
                let excelEpoch = new Date(1899, 11, 30);
                let date = new Date(excelEpoch.getTime() + serial * 86400000);
                if (!isNaN(date.getTime()) && date.getFullYear() > 1900) {
                    return date;
                }
            }
        }
        
        // Handle string dates
        if (typeof dateValue === 'string') {
            let cleanDate = dateValue.split(' ')[0].split('T')[0];
            
            // Check for DD/MM/YYYY format
            let ddmmyyMatch = cleanDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
            if (ddmmyyMatch) {
                let day = parseInt(ddmmyyMatch[1], 10);
                let month = parseInt(ddmmyyMatch[2], 10) - 1;
                let year = parseInt(ddmmyyMatch[3], 10);
                let date = new Date(year, month, day);
                if (!isNaN(date.getTime()) && date.getFullYear() > 1900) {
                    return date;
                }
            }
            
            // Check for YYYY-MM-DD format
            let yyyymmddMatch = cleanDate.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
            if (yyyymmddMatch) {
                let year = parseInt(yyyymmddMatch[1], 10);
                let month = parseInt(yyyymmddMatch[2], 10) - 1;
                let day = parseInt(yyyymmddMatch[3], 10);
                let date = new Date(year, month, day);
                if (!isNaN(date.getTime()) && date.getFullYear() > 1900) {
                    return date;
                }
            }
            
            // Check for DD-MM-YYYY format
            let ddmmyyHyphenMatch = cleanDate.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
            if (ddmmyyHyphenMatch) {
                let day = parseInt(ddmmyyHyphenMatch[1], 10);
                let month = parseInt(ddmmyyHyphenMatch[2], 10) - 1;
                let year = parseInt(ddmmyyHyphenMatch[3], 10);
                let date = new Date(year, month, day);
                if (!isNaN(date.getTime()) && date.getFullYear() > 1900) {
                    return date;
                }
            }
            
            // Check for MM/DD/YYYY format (American)
            let mmddyyMatch = cleanDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
            if (mmddyyMatch && parseInt(mmddyyMatch[1], 10) <= 12) {
                let month = parseInt(mmddyyMatch[1], 10) - 1;
                let day = parseInt(mmddyyMatch[2], 10);
                let year = parseInt(mmddyyMatch[3], 10);
                let date = new Date(year, month, day);
                if (!isNaN(date.getTime()) && date.getFullYear() > 1900) {
                    return date;
                }
            }
        }
        
        // Try native Date parsing as last resort
        let d = new Date(dateValue);
        if (!isNaN(d.getTime()) && d.getFullYear() > 1900 && d.getFullYear() < 2100) {
            return d;
        }
        
        return null;
    } catch(e) {
        console.error("Date parsing error:", e, dateValue);
        return null;
    }
}

// Format date to DD/MM/YYYY for display
function formatDateToDMY(dateValue) {
    if (!dateValue) return "";
    
    try {
        let date = parseToDateObject(dateValue);
        if (date) {
            let day = date.getDate().toString().padStart(2, '0');
            let month = (date.getMonth() + 1).toString().padStart(2, '0');
            let year = date.getFullYear();
            return day + "/" + month + "/" + year;
        }
        
        // If parsing failed, try to extract from string directly
        if (typeof dateValue === 'string') {
            let match = dateValue.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
            if (match) {
                let day = match[1].padStart(2, '0');
                let month = match[2].padStart(2, '0');
                let year = match[3];
                return day + "/" + month + "/" + year;
            }
        }
        
        return String(dateValue);
    } catch(e) {
        console.error("formatDateToDMY error:", e);
        return String(dateValue);
    }
}

// Format date to YYYY-MM-DD for input fields
function formatDateToYMD(dateValue) {
    if (!dateValue) return "";
    
    try {
        let date = parseToDateObject(dateValue);
        if (date) {
            let year = date.getFullYear();
            let month = (date.getMonth() + 1).toString().padStart(2, '0');
            let day = date.getDate().toString().padStart(2, '0');
            return year + "-" + month + "-" + day;
        }
        return "";
    } catch(e) {
        console.error("formatDateToYMD error:", e);
        return "";
    }
}

function formatDateTimeDMY(dateStr) {
    if (!dateStr) return "-";
    try {
        if (typeof dateStr === 'string' && /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}/.test(dateStr)) {
            return dateStr;
        }
        
        let d = new Date(dateStr);
        if (!isNaN(d.getTime()) && d.getFullYear() > 1900 && d.getFullYear() < 2100) {
            let day = d.getDate().toString().padStart(2, '0');
            let month = (d.getMonth() + 1).toString().padStart(2, '0');
            let year = d.getFullYear();
            let hours = d.getHours().toString().padStart(2, '0');
            let minutes = d.getMinutes().toString().padStart(2, '0');
            let seconds = d.getSeconds().toString().padStart(2, '0');
            return day + "/" + month + "/" + year + " " + hours + ":" + minutes + ":" + seconds;
        }
        return formatDateToDMY(dateStr);
    } catch(e) {
        return formatDateToDMY(dateStr);
    }
}

function formatDuration(days) {
    if (days < 30) return days + " days";
    else if (days < 365) {
        const months = Math.floor(days / 30);
        const remainingDays = days % 30;
        return remainingDays > 0 ? months + " months " + remainingDays + " days" : months + " months";
    } else {
        const years = Math.floor(days / 365);
        const remainingDays = days % 365;
        return remainingDays > 0 ? years + " years " + remainingDays + " days" : years + " years";
    }
}

function formatOrderDisplay(orderNo, orderDate) {
    if (!orderNo && !orderDate) return "—";
    if (orderNo && orderDate) {
        try {
            let formattedDate = formatDateToDMY(orderDate);
            return escapeHtml(orderNo) + '<br><small style="font-size:0.65rem; color:#e67e22;">dated: ' + formattedDate + '</small>';
        } catch(e) { return orderNo; }
    }
    if (orderNo) return escapeHtml(orderNo);
    if (orderDate) {
        try { return "dated: " + formatDateToDMY(orderDate); }
        catch(e) { return "dated: " + orderDate; }
    }
    return "—";
}

function safeStr(val) {
    if (val === null || val === undefined) return "";
    return String(val);
}

function escapeHtml(text) {
    if (!text) return "";
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ==================== ACTIVE FLEET FUNCTIONS ====================

function getActiveFleetData() {
    return window.fleetData || JSON.parse(localStorage.getItem("keralaRtcFleetData") || "[]");
}

function saveActiveFleetData(fleetDataArray) {
    window.fleetData = fleetDataArray;
    localStorage.setItem("keralaRtcFleetData", JSON.stringify(fleetDataArray));
}

function isBusActive(busNo) {
    const fleetData = getActiveFleetData();
    return fleetData.some(b => String(b.busNo) === busNo);
}

// ==================== SCRAPPED BUSES FUNCTIONS ====================

function loadScrappedBuses() {
    const stored = localStorage.getItem("keralaRtcScrappedBuses");
    if (stored) {
        try {
            scrappedBuses = JSON.parse(stored);
        } catch(e) {
            scrappedBuses = [];
        }
    } else {
        scrappedBuses = [];
    }
    return scrappedBuses;
}

function saveScrappedBuses() {
    localStorage.setItem("keralaRtcScrappedBuses", JSON.stringify(scrappedBuses));
}

// ==================== CLEAR ALL SCRAP RECORDS (ADMIN ONLY) ====================

function clearAllScrapRecords() {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    
    // Only Admin can clear scrap records
    if (currentUser.role !== 'admin') {
        alert("Only Admin can clear scrap records!");
        return;
    }
    
    if (scrappedBuses.length === 0) {
        alert("No scrap records to clear!");
        return;
    }
    
    // Confirm with user
    const confirmMessage = "⚠️ WARNING: This action will permanently delete ALL " + scrappedBuses.length + " scrap records.\n\nThis includes:\n- All regular scrap records\n- All reference-only scrap records\n\nThis action CANNOT be undone!\n\nAre you absolutely sure you want to proceed?";
    
    if (confirm(confirmMessage)) {
        // Double confirmation for safety
        const userInput = prompt("⚠️ FINAL WARNING: Type 'DELETE' to confirm permanent deletion of all scrap records:");
        
        if (userInput === "DELETE") {
            // Clear the scrappedBuses array
            scrappedBuses = [];
            saveScrappedBuses();
            
            // Refresh the table display
            renderScrappedBusesTable();
            
            // Add activity log
            addActivityLog("CLEAR_ALL_SCRAP_RECORDS", "All scrap records cleared by admin.", currentUser.id);
            
            alert("✅ All scrap records have been permanently deleted!");
            
            // Refresh dashboard if visible
            if (typeof refreshDashboard === 'function') refreshDashboard();
        } else {
            alert("Confirmation failed. No records were deleted.");
        }
    }
}

// Regular scrap function - REMOVES bus from active fleet
function scrapBus(busNo, reason, agendaItemNo, totalKilometers) {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    if (currentUser.role !== 'admin' && currentUser.role !== 'supervisor') {
        alert("Only Admin and Supervisor can scrap buses!");
        return false;
    }
    
    let fleetDataArray = getActiveFleetData();
    const busIndex = fleetDataArray.findIndex(b => String(b.busNo) === busNo);
    if (busIndex === -1) {
        alert("Bus not found in active fleet!");
        return false;
    }
    
    const bus = fleetDataArray[busIndex];
    const busTransfers = transferHistory.filter(t => t.busNo === busNo);
    
    const scrapRecord = {
        id: Date.now(),
        busData: { ...bus },
        transferHistory: [...busTransfers],
        scrappedDate: new Date().toISOString(),
        scrappedBy: currentUser.username,
        reason: reason,
        agendaItemNo: agendaItemNo,
        totalKilometers: totalKilometers ? parseFloat(totalKilometers) : null,
        restoredDate: null,
        restoredBy: null,
        restoreReason: null,
        isReferenceOnly: false,
        scrapType: 'regular'
    };
    
    scrappedBuses.unshift(scrapRecord);
    saveScrappedBuses();
    
    // Remove from active fleet
    fleetDataArray.splice(busIndex, 1);
    saveActiveFleetData(fleetDataArray);
    
    // Remove transfer history records
    transferHistory = transferHistory.filter(t => t.busNo !== busNo);
    saveTransferHistory();
    
    addActivityLog("BUS_SCRAPPED", "Bus " + busNo + " scrapped. Agenda No: " + agendaItemNo + ", Reason: " + reason + (totalKilometers ? ", KM: " + totalKilometers : ""), currentUser.id);
    
    if (typeof refreshDashboard === 'function') refreshDashboard();
    if (window.buslist && window.buslist.refresh) setTimeout(() => window.buslist.refresh(), 300);
    if (typeof renderScrappedBusesTable === 'function') renderScrappedBusesTable();
    
    alert("✅ Bus " + busNo + " has been scrapped and removed from active fleet.");
    return true;
}

function restoreScrappedBus(scrapId, restoreReason) {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    if (currentUser.role !== 'admin' && currentUser.role !== 'supervisor') {
        alert("Only Admin and Supervisor can restore scrapped buses!");
        return false;
    }
    
    if (!restoreReason || restoreReason.trim() === "") {
        alert("Restore reason is mandatory!");
        return false;
    }
    
    const scrapIndex = scrappedBuses.findIndex(s => s.id === scrapId);
    if (scrapIndex === -1) {
        alert("Scrap record not found!");
        return false;
    }
    
    const scrapRecord = scrappedBuses[scrapIndex];
    
    // For reference-only records, we cannot restore because bus is still active
    if (scrapRecord.isReferenceOnly) {
        alert("This is a reference-only scrap record. The bus is still active in fleet. Use 'Edit' to modify the record instead.");
        return false;
    }
    
    let fleetDataArray = getActiveFleetData();
    
    if (fleetDataArray.some(b => String(b.busNo) === scrapRecord.busData.busNo)) {
        alert("Bus " + scrapRecord.busData.busNo + " already exists in active fleet!");
        return false;
    }
    
    fleetDataArray.push(scrapRecord.busData);
    saveActiveFleetData(fleetDataArray);
    
    for (let i = 0; i < scrapRecord.transferHistory.length; i++) {
        transferHistory.push(scrapRecord.transferHistory[i]);
    }
    saveTransferHistory();
    
    scrappedBuses[scrapIndex].restoredDate = new Date().toISOString();
    scrappedBuses[scrapIndex].restoredBy = currentUser.username;
    scrappedBuses[scrapIndex].restoreReason = restoreReason;
    saveScrappedBuses();
    
    addActivityLog("BUS_RESTORED", "Bus " + scrapRecord.busData.busNo + " restored from scrap. Reason: " + restoreReason, currentUser.id);
    
    if (typeof refreshDashboard === 'function') refreshDashboard();
    if (window.buslist && window.buslist.refresh) setTimeout(() => window.buslist.refresh(), 300);
    if (typeof renderScrappedBusesTable === 'function') renderScrappedBusesTable();
    
    alert("✅ Bus " + scrapRecord.busData.busNo + " has been restored to active fleet!");
    return true;
}

function showScrapBusModal(busNo) {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    if (currentUser.role !== 'admin' && currentUser.role !== 'supervisor') {
        alert("Only Admin and Supervisor can scrap buses!");
        return;
    }
    
    let modal = document.getElementById('scrapBusModal');
    if (modal) modal.remove();
    
    modal = document.createElement('div');
    modal.id = 'scrapBusModal';
    modal.className = 'login-modal';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); display: flex; justify-content: center; align-items: center; z-index: 10000;';
    
    modal.innerHTML = '<div class="modal-card" style="max-width: 500px; width: 90%; max-height: 90vh; background: white; border-radius: 24px; overflow: hidden; display: flex; flex-direction: column;">' +
        '<div class="modal-header" style="background: linear-gradient(135deg, #dc2626, #ef4444); padding: 15px 20px; color: white; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;">' +
            '<h3 style="margin: 0;"><i class="fas fa-trash-alt"></i> Scrap Bus - ' + escapeHtml(busNo) + '</h3>' +
            '<button class="modal-close" onclick="this.closest(\'.login-modal\').remove()" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button>' +
        '</div>' +
        '<div class="modal-body" style="padding: 20px; overflow-y: auto; flex: 1;">' +
            '<div class="warning-message" style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; margin-bottom: 20px; border-radius: 8px;">' +
                '<i class="fas fa-exclamation-triangle" style="color: #f59e0b;"></i>' +
                '<strong style="color: #92400e;">⚠️ WARNING!</strong>' +
                '<p style="color: #92400e; margin: 5px 0 0 0; font-size: 0.8rem;">This will permanently remove the bus from active fleet and move it to scrapped records.</p>' +
            '</div>' +
            '<div class="form-group">' +
                '<label><strong>Agenda Item No. *</strong></label>' +
                '<input type="text" id="agendaItemNo" class="form-control" placeholder="e.g., 150/430/2025" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;">' +
                '<small style="color: #64748b; font-size: 0.7rem;">Format: Meeting No./Agenda No./Year</small>' +
            '</div>' +
            '<div class="form-group">' +
                '<label>Total Kilometers (Optional)</label>' +
                '<input type="number" id="totalKilometers" class="form-control" placeholder="Enter total kilometers run" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;" step="1" min="0">' +
            '</div>' +
            '<div class="form-group">' +
                '<label><strong>Reason for Scrapping *</strong></label>' +
                '<textarea id="scrapReason" class="form-control" rows="3" placeholder="Please provide a detailed reason for scrapping this bus..." style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;"></textarea>' +
            '</div>' +
        '</div>' +
        '<div class="modal-footer" style="padding: 12px 20px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0; flex-shrink: 0;">' +
            '<button class="btn btn-outline" onclick="this.closest(\'.login-modal\').remove()">Cancel</button>' +
            '<button class="btn btn-danger" id="confirmScrapBtn">Confirm Scrap</button>' +
        '</div>' +
    '</div>';
    
    document.body.appendChild(modal);
    
    const modalBody = modal.querySelector('.modal-body');
    if (modalBody) {
        modalBody.style.maxHeight = 'calc(90vh - 130px)';
        modalBody.style.overflowY = 'auto';
    }
    
    document.getElementById('confirmScrapBtn').onclick = () => {
        const agendaItemNo = document.getElementById('agendaItemNo').value.trim();
        const totalKilometers = document.getElementById('totalKilometers').value;
        const reason = document.getElementById('scrapReason').value.trim();
        
        if (!agendaItemNo) {
            alert("Please enter Agenda Item No.");
            return;
        }
        if (!reason) {
            alert("Please provide a reason for scrapping the bus");
            return;
        }
        
        scrapBus(busNo, reason, agendaItemNo, totalKilometers);
        modal.remove();
    };
}

function showEditScrappedModal(scrapId) {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    if (currentUser.role !== 'admin' && currentUser.role !== 'supervisor') {
        alert("Only Admin and Supervisor can edit scrapped records!");
        return;
    }
    
    const scrap = scrappedBuses.find(s => s.id === scrapId);
    if (!scrap) return;
    
    let modal = document.getElementById('editScrappedModal');
    if (modal) modal.remove();
    
    modal = document.createElement('div');
    modal.id = 'editScrappedModal';
    modal.className = 'login-modal';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); display: flex; justify-content: center; align-items: center; z-index: 10000;';
    
    modal.innerHTML = '<div class="modal-card" style="max-width: 500px; width: 90%; max-height: 90vh; background: white; border-radius: 24px; overflow: hidden; display: flex; flex-direction: column;">' +
        '<div class="modal-header" style="background: linear-gradient(135deg, #e67e22, #f39c12); padding: 15px 20px; color: white; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;">' +
            '<h3 style="margin: 0;"><i class="fas fa-edit"></i> Edit Scrapped Record - ' + escapeHtml(scrap.busData.busNo) + '</h3>' +
            '<button class="modal-close" onclick="this.closest(\'.login-modal\').remove()" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button>' +
        '</div>' +
        '<div class="modal-body" style="padding: 20px; overflow-y: auto; flex: 1;">' +
            '<div class="form-group">' +
                '<label><strong>Agenda Item No.</strong></label>' +
                '<input type="text" id="editAgendaItemNo" class="form-control" value="' + escapeHtml(scrap.agendaItemNo || '') + '" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;">' +
            '</div>' +
            '<div class="form-group">' +
                '<label>Total Kilometers</label>' +
                '<input type="number" id="editTotalKilometers" class="form-control" value="' + (scrap.totalKilometers || '') + '" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;" step="1" min="0">' +
            '</div>' +
            '<div class="form-group">' +
                '<label><strong>Scrapping Reason</strong></label>' +
                '<textarea id="editReason" class="form-control" rows="4" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;">' + escapeHtml(scrap.reason || '') + '</textarea>' +
            '</div>' +
            (scrap.isReferenceOnly ? '<div class="info-message" style="background: #dbeafe; padding: 10px; border-radius: 8px; margin-top: 10px;"><i class="fas fa-info-circle"></i> This is a reference-only record. The bus remains active in fleet.</div>' : '') +
        '</div>' +
        '<div class="modal-footer" style="padding: 12px 20px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0; flex-shrink: 0;">' +
            '<button class="btn btn-outline" onclick="this.closest(\'.login-modal\').remove()">Cancel</button>' +
            '<button class="btn btn-primary" id="confirmEditScrapBtn">Save Changes</button>' +
        '</div>' +
    '</div>';
    
    document.body.appendChild(modal);
    
    const modalBody = modal.querySelector('.modal-body');
    if (modalBody) {
        modalBody.style.maxHeight = 'calc(90vh - 130px)';
        modalBody.style.overflowY = 'auto';
    }
    
    document.getElementById('confirmEditScrapBtn').onclick = () => {
        const newAgendaItemNo = document.getElementById('editAgendaItemNo').value.trim();
        const newTotalKilometers = document.getElementById('editTotalKilometers').value;
        const newReason = document.getElementById('editReason').value.trim();
        
        if (!newAgendaItemNo) {
            alert("Agenda Item No. cannot be empty");
            return;
        }
        if (!newReason) {
            alert("Reason cannot be empty");
            return;
        }
        
        const scrapIndex = scrappedBuses.findIndex(s => s.id === scrapId);
        if (scrapIndex !== -1) {
            scrappedBuses[scrapIndex].agendaItemNo = newAgendaItemNo;
            scrappedBuses[scrapIndex].totalKilometers = newTotalKilometers ? parseFloat(newTotalKilometers) : null;
            scrappedBuses[scrapIndex].reason = newReason;
            saveScrappedBuses();
            renderScrappedBusesTable();
            addActivityLog("SCRAP_RECORD_EDITED", "Scrap record for bus " + scrap.busData.busNo + " edited. Agenda No: " + newAgendaItemNo, currentUser.id);
            alert("Scrap record updated successfully!");
        }
        modal.remove();
    };
}

function showRestoreScrapModal(scrapId) {
    const scrap = scrappedBuses.find(s => s.id === scrapId);
    if (!scrap) return;
    
    if (scrap.isReferenceOnly) {
        alert("This is a reference-only scrap record. The bus is still active in fleet and cannot be restored. Use 'Edit' to modify the record instead.");
        return;
    }
    
    let modal = document.getElementById('restoreScrapModal');
    if (modal) modal.remove();
    
    modal = document.createElement('div');
    modal.id = 'restoreScrapModal';
    modal.className = 'login-modal';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); display: flex; justify-content: center; align-items: center; z-index: 10000;';
    
    modal.innerHTML = '<div class="modal-card" style="max-width: 500px; width: 90%; max-height: 90vh; background: white; border-radius: 24px; overflow: hidden; display: flex; flex-direction: column;">' +
        '<div class="modal-header" style="background: linear-gradient(135deg, #10b981, #059669); padding: 15px 20px; color: white; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;">' +
            '<h3 style="margin: 0;"><i class="fas fa-undo-alt"></i> Restore Bus - ' + escapeHtml(scrap.busData.busNo) + '</h3>' +
            '<button class="modal-close" onclick="this.closest(\'.login-modal\').remove()" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button>' +
        '</div>' +
        '<div class="modal-body" style="padding: 20px; overflow-y: auto; flex: 1;">' +
            '<div class="warning-message" style="background: #d1fae5; border-left: 4px solid #10b981; padding: 12px; margin-bottom: 20px; border-radius: 8px;">' +
                '<i class="fas fa-info-circle" style="color: #10b981;"></i>' +
                '<strong style="color: #065f46;">Restore Bus</strong>' +
                '<p style="color: #065f46; margin: 5px 0 0 0; font-size: 0.8rem;">This bus will be moved back to active fleet.</p>' +
            '</div>' +
            '<div class="form-group">' +
                '<label><strong>Reason for Restoration *</strong></label>' +
                '<textarea id="restoreReason" class="form-control" rows="4" placeholder="Please provide a detailed reason for restoring this bus..." style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;"></textarea>' +
            '</div>' +
        '</div>' +
        '<div class="modal-footer" style="padding: 12px 20px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0; flex-shrink: 0;">' +
            '<button class="btn btn-outline" onclick="this.closest(\'.login-modal\').remove()">Cancel</button>' +
            '<button class="btn btn-success" id="confirmRestoreBtn">Confirm Restore</button>' +
        '</div>' +
    '</div>';
    
    document.body.appendChild(modal);
    
    const modalBody = modal.querySelector('.modal-body');
    if (modalBody) {
        modalBody.style.maxHeight = 'calc(90vh - 130px)';
        modalBody.style.overflowY = 'auto';
    }
    
    document.getElementById('confirmRestoreBtn').onclick = () => {
        const restoreReason = document.getElementById('restoreReason').value.trim();
        if (!restoreReason) {
            alert("Please provide a reason for restoring the bus");
            return;
        }
        restoreScrappedBus(scrapId, restoreReason);
        modal.remove();
    };
}

function showScrappedBusHistory(scrapId) {
    const scrap = scrappedBuses.find(s => s.id === scrapId);
    if (!scrap) return;
    
    let modal = document.getElementById('scrappedBusHistoryModal');
    if (modal) modal.remove();
    
    const history = [
        { date: scrap.scrappedDate, type: "SCRAPPED", details: { reason: scrap.reason, scrappedBy: scrap.scrappedBy, agendaItemNo: scrap.agendaItemNo, totalKilometers: scrap.totalKilometers } }
    ];
    
    if (scrap.restoredDate) {
        history.push({ date: scrap.restoredDate, type: "RESTORED", details: { restoredBy: scrap.restoredBy, restoreReason: scrap.restoreReason } });
    }
    
    const transfers = (scrap.transferHistory || []).map(t => ({ date: t.dateTime, type: "TRANSFER", details: t }));
    const allHistory = [...transfers, ...history].sort((a, b) => new Date(a.date) - new Date(b.date));
    
    let timelineHtml = '<div style="position: relative; padding-left: 30px;">';
    for (let i = 0; i < allHistory.length; i++) {
        const event = allHistory[i];
        let bgColor = '#6b7280', icon = 'fa-info-circle', title = event.type;
        let detailsHtml = '';
        
        if (event.type === 'TRANSFER') {
            bgColor = '#e67e22';
            icon = 'fa-exchange-alt';
            title = 'Depot Transfer';
            detailsHtml = '<div><strong>From:</strong> ' + escapeHtml(event.details.fromDepot || '-') + ' / ' + escapeHtml(event.details.fromWorkshop || '-') + '</div>' +
                '<div><strong>To:</strong> ' + escapeHtml(event.details.toDepot || '-') + ' / ' + escapeHtml(event.details.toWorkshop || '-') + '</div>' +
                '<div><strong>Order No:</strong> ' + escapeHtml(event.details.orderNo || '-') + '</div>' +
                '<div><strong>Transferred By:</strong> ' + escapeHtml(event.details.transferredBy || '-') + '</div>';
        } else if (event.type === 'SCRAPPED') {
            bgColor = '#dc2626';
            icon = 'fa-trash-alt';
            title = 'Bus Scrapped';
            detailsHtml = '<div><strong>Agenda Item No.:</strong> ' + escapeHtml(event.details.agendaItemNo || '-') + '</div>' +
                '<div><strong>Total Kilometers:</strong> ' + (event.details.totalKilometers ? event.details.totalKilometers.toLocaleString() : '-') + '</div>' +
                '<div><strong>Reason:</strong> ' + escapeHtml(event.details.reason) + '</div>' +
                '<div><strong>Scrapped By:</strong> ' + escapeHtml(event.details.scrappedBy) + '</div>' +
                (scrap.isReferenceOnly ? '<div><strong>Note:</strong> Reference record only - Bus remains active in fleet</div>' : '');
        } else if (event.type === 'RESTORED') {
            bgColor = '#10b981';
            icon = 'fa-undo';
            title = 'Bus Restored';
            detailsHtml = '<div><strong>Restored By:</strong> ' + escapeHtml(event.details.restoredBy) + '</div>' +
                '<div><strong>Restore Reason:</strong> ' + escapeHtml(event.details.restoreReason || '-') + '</div>';
        }
        
        timelineHtml += '<div style="position: relative; margin-bottom: 25px;">' +
            '<div style="position: absolute; left: -25px; top: 5px; width: 12px; height: 12px; background: ' + bgColor + '; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 0 2px ' + bgColor + ';"></div>' +
            (i !== allHistory.length - 1 ? '<div style="position: absolute; left: -20px; top: 17px; width: 2px; height: calc(100% + 5px); background: #e2e8f0;"></div>' : '') +
            '<div style="background: #f8fafc; border-radius: 12px; padding: 15px; margin-left: 10px; border-left: 4px solid ' + bgColor + ';">' +
                '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">' +
                    '<div><i class="fas ' + icon + '" style="color: ' + bgColor + ';"></i> <strong>' + title + '</strong></div>' +
                    '<span style="font-size: 0.7rem; color: #64748b;">' + formatDateTimeDMY(event.date) + '</span>' +
                '</div>' +
                '<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; font-size: 0.75rem;">' + detailsHtml + '</div>' +
            '</div>' +
        '</div>';
    }
    timelineHtml += '</div>';
    
    modal = document.createElement('div');
    modal.id = 'scrappedBusHistoryModal';
    modal.className = 'login-modal';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); display: flex; justify-content: center; align-items: center; z-index: 10000;';
    
    modal.innerHTML = '<div class="modal-card" style="max-width: 900px; width: 95%; max-height: 90vh; background: white; border-radius: 24px; overflow: hidden; display: flex; flex-direction: column;">' +
        '<div class="modal-header" style="background: linear-gradient(135deg, #1e5631, #2a6b40); padding: 15px 20px; color: white; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;">' +
            '<h3 style="margin: 0;"><i class="fas fa-history"></i> Complete History - ' + escapeHtml(scrap.busData.busNo) + '</h3>' +
            '<button class="modal-close" onclick="this.closest(\'.login-modal\').remove()" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button>' +
        '</div>' +
        '<div class="modal-body" style="padding: 20px; overflow-y: auto; flex: 1;">' +
            '<div style="margin-bottom: 20px; padding: 15px; background: #f8fafc; border-radius: 16px;">' +
                '<h4>Bus Details ' + (scrap.isReferenceOnly ? '<span style="font-size: 0.7rem; background: #fef3c7; padding: 2px 8px; border-radius: 20px; margin-left: 10px;">Reference Record</span>' : '') + '</h4>' +
                '<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px;">' +
                    '<div><strong>Bus No:</strong> ' + escapeHtml(scrap.busData.busNo) + '</div>' +
                    '<div><strong>Reg No:</strong> ' + escapeHtml(scrap.busData.regNo || '-') + '</div>' +
                    '<div><strong>Make & Type:</strong> ' + escapeHtml(scrap.busData.makeType || '-') + '</div>' +
                    '<div><strong>Class:</strong> ' + escapeHtml(scrap.busData.busClass || '-') + '</div>' +
                    '<div><strong>Depot:</strong> ' + escapeHtml(scrap.busData.depot || '-') + '</div>' +
                    '<div><strong>Workshop:</strong> ' + escapeHtml(scrap.busData.workshop || '-') + '</div>' +
                    '<div><strong>Registration Date:</strong> ' + formatDateToDMY(scrap.busData.registrationDate) + '</div>' +
                    '<div><strong>Agenda Item No.:</strong> ' + escapeHtml(scrap.agendaItemNo || '-') + '</div>' +
                    '<div><strong>Total Kilometers:</strong> ' + (scrap.totalKilometers ? scrap.totalKilometers.toLocaleString() : '-') + '</div>' +
                '</div>' +
                (scrap.isReferenceOnly ? '<div style="margin-top: 10px; padding: 8px; background: #fef3c7; border-radius: 8px;"><i class="fas fa-info-circle"></i> <strong>Note:</strong> This is a reference-only record. The bus remains active in the master fleet.</div>' : '') +
            '</div>' +
            '<h4>Timeline</h4>' + timelineHtml +
        '</div>' +
        '<div class="modal-footer" style="padding: 12px 20px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0; flex-shrink: 0;">' +
            '<button class="btn btn-outline" onclick="this.closest(\'.login-modal\').remove()">Close</button>' +
            (!scrap.restoredDate && !scrap.isReferenceOnly ? '<button class="btn btn-success" onclick="showRestoreScrapModal(' + scrap.id + '); this.closest(\'.login-modal\').remove();" style="background: #10b981;">Restore Bus</button>' : '') +
        '</div>' +
    '</div>';
    
    document.body.appendChild(modal);
    
    const modalBody = modal.querySelector('.modal-body');
    if (modalBody) {
        modalBody.style.maxHeight = 'calc(90vh - 120px)';
        modalBody.style.overflowY = 'auto';
    }
}

function renderScrappedBusesTable() {
    const tbody = document.getElementById('scrappedBusesTableBody');
    if (!tbody) return;
    
    loadScrappedBuses();
    
    const searchInput = document.getElementById('scrappedSearchInput');
    const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';
    
    let filteredScrapped = scrappedBuses;
    
    if (searchTerm) {
        filteredScrapped = scrappedBuses.filter(scrap => {
            return (scrap.busData.busNo && scrap.busData.busNo.toLowerCase().includes(searchTerm)) ||
                   (scrap.agendaItemNo && scrap.agendaItemNo.toLowerCase().includes(searchTerm)) ||
                   (scrap.reason && scrap.reason.toLowerCase().includes(searchTerm)) ||
                   (scrap.scrappedBy && scrap.scrappedBy.toLowerCase().includes(searchTerm)) ||
                   (scrap.busData.depot && scrap.busData.depot.toLowerCase().includes(searchTerm));
        });
    }
    
    if (filteredScrapped.length === 0) {
        tbody.innerHTML = '<tr><td colspan="12" style="text-align:center;">No scrapped buses found</div><tr>';
        return;
    }
    
    tbody.innerHTML = "";
    for (let i = 0; i < filteredScrapped.length; i++) {
        const scrap = filteredScrapped[i];
        const row = tbody.insertRow();
        
        const isStillActive = !scrap.isReferenceOnly ? false : isBusActive(scrap.busData.busNo);
        const activeWarning = (scrap.isReferenceOnly && isStillActive) ? ' <span style="color: #f59e0b;" title="Reference record - Bus is still active in fleet!"><i class="fas fa-exclamation-triangle"></i></span>' : '';
        const referenceBadge = scrap.isReferenceOnly ? ' <span style="background: #fef3c7; padding: 2px 6px; border-radius: 12px; font-size: 0.6rem;">Reference</span>' : '';
        
        row.insertCell(0).innerHTML = i + 1;
        row.insertCell(1).innerHTML = '<strong>' + escapeHtml(scrap.busData.busNo) + '</strong>' + referenceBadge + activeWarning;
        row.insertCell(2).innerHTML = escapeHtml(scrap.busData.busClass || '-');
        row.insertCell(3).innerHTML = escapeHtml(scrap.busData.makeType || '-');
        row.insertCell(4).innerHTML = formatDateToDMY(scrap.busData.registrationDate);
        row.insertCell(5).innerHTML = escapeHtml(scrap.busData.depot || '-');
        row.insertCell(6).innerHTML = escapeHtml(scrap.busData.workshop || '-');
        row.insertCell(7).innerHTML = escapeHtml(scrap.agendaItemNo || '-');
        row.insertCell(8).innerHTML = scrap.totalKilometers ? scrap.totalKilometers.toLocaleString() + ' km' : '-';
        row.insertCell(9).innerHTML = formatDateTimeDMY(scrap.scrappedDate);
        row.insertCell(10).innerHTML = escapeHtml(scrap.scrappedBy);
        
        const actionsCell = row.insertCell(11);
        actionsCell.innerHTML = '<button class="btn-sm btn-outline view-scrap-history-btn" data-id="' + scrap.id + '" title="View Full History" style="margin-right: 5px;"><i class="fas fa-history"></i> History</button>' +
            '<button class="btn-sm btn-outline edit-scrap-btn" data-id="' + scrap.id + '" title="Edit Record" style="margin-right: 5px; color: #e67e22;"><i class="fas fa-edit"></i></button>' +
            (!scrap.restoredDate && !scrap.isReferenceOnly ? '<button class="btn-sm btn-success restore-scrap-btn" data-id="' + scrap.id + '" title="Restore Bus" style="background: #10b981; color: white; border: none;"><i class="fas fa-undo"></i> Restore</button>' : (scrap.isReferenceOnly ? '<span style="color: #f59e0b;">Reference Only</span>' : '<span style="color: #10b981;">Restored</span>'));
    }
    
    document.querySelectorAll('.view-scrap-history-btn').forEach(btn => {
        btn.onclick = () => {
            const id = parseInt(btn.getAttribute('data-id'));
            showScrappedBusHistory(id);
        };
    });
    
    document.querySelectorAll('.edit-scrap-btn').forEach(btn => {
        btn.onclick = () => {
            const id = parseInt(btn.getAttribute('data-id'));
            showEditScrappedModal(id);
        };
    });
    
    document.querySelectorAll('.restore-scrap-btn').forEach(btn => {
        btn.onclick = () => {
            const id = parseInt(btn.getAttribute('data-id'));
            showRestoreScrapModal(id);
        };
    });
}

// ==================== BULK SCRAP IMPORT FUNCTIONS ====================

function showBulkScrapImportModal() {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    if (currentUser.role !== 'admin') {
        alert("Only Admin can perform bulk scrap import!");
        return;
    }
    
    let modal = document.getElementById('bulkScrapImportModal');
    if (modal) modal.remove();
    
    modal = document.createElement('div');
    modal.id = 'bulkScrapImportModal';
    modal.className = 'login-modal';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); display: flex; justify-content: center; align-items: center; z-index: 10000;';
    
    modal.innerHTML = '<div class="modal-card" style="max-width: 750px; width: 90%; max-height: 90vh; background: white; border-radius: 24px; overflow: hidden; display: flex; flex-direction: column;">' +
        '<div class="modal-header" style="background: linear-gradient(135deg, #1e5631, #2a6b40); padding: 15px 20px; color: white; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;">' +
            '<h3 style="margin: 0;"><i class="fas fa-file-excel"></i> Bulk Scrap Import (Reference Only)</h3>' +
            '<button class="modal-close" onclick="this.closest(\'.login-modal\').remove()" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button>' +
        '</div>' +
        '<div class="modal-body" style="padding: 20px; overflow-y: auto; flex: 1;">' +
            '<div class="info-message" style="background: #dbeafe; border-left: 4px solid #3b82f6; padding: 12px; margin-bottom: 20px; border-radius: 8px;">' +
                '<i class="fas fa-info-circle"></i>' +
                '<strong>Important Notes:</strong>' +
                '<ul style="margin: 10px 0 0 20px; font-size: 0.75rem;">' +
                    '<li>This import <strong>DOES NOT modify</strong> master fleet data</li>' +
                    '<li>Buses remain active in fleet even after scrap record is created</li>' +
                    '<li>All Excel data is stored in scrap record for reference only</li>' +
                    '<li><strong>No cross-checking with master fleet data</strong> - Any bus number can be imported</li>' +
                    '<li>These records will NEVER appear in Bus List or Transfer sections</li>' +
                '</ul>' +
            '</div>' +
            '<div class="form-group">' +
                '<label><strong>Select Excel File</strong></label>' +
                '<input type="file" id="bulkScrapExcel" accept=".xlsx, .xls" class="form-control" style="padding: 8px;">' +
            '</div>' +
            '<div id="bulkScrapPreview" style="margin-top: 15px; max-height: 300px; overflow-y: auto; display: none;">' +
                '<h4>Preview</h4>' +
                '<div id="bulkScrapPreviewContent"></div>' +
            '</div>' +
        '</div>' +
        '<div class="modal-footer" style="padding: 12px 20px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0; flex-shrink: 0;">' +
            '<button class="btn btn-outline" onclick="this.closest(\'.login-modal\').remove()">Cancel</button>' +
            '<button class="btn btn-primary" id="confirmBulkScrapBtn"><i class="fas fa-upload"></i> Import</button>' +
            '<button class="btn btn-outline" id="downloadScrapTemplateBtn"><i class="fas fa-download"></i> Download Template</button>' +
        '</div>' +
    '</div>';
    
    document.body.appendChild(modal);
    
    const modalBody = modal.querySelector('.modal-body');
    if (modalBody) {
        modalBody.style.maxHeight = 'calc(90vh - 130px)';
        modalBody.style.overflowY = 'auto';
    }
    
    const fileInput = document.getElementById('bulkScrapExcel');
    const previewDiv = document.getElementById('bulkScrapPreview');
    const previewContent = document.getElementById('bulkScrapPreviewContent');
    
    fileInput.onchange = function(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = function(evt) {
            const data = new Uint8Array(evt.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const sheet = workbook.Sheets[workbook.SheetNames[0]];
            const rows = XLSX.utils.sheet_to_json(sheet);
            
            if (rows.length === 0) {
                previewContent.innerHTML = '<div class="error">No data found in Excel file</div>';
                previewDiv.style.display = 'block';
                return;
            }
            
            let previewHtml = '<table style="width:100%; border-collapse: collapse; font-size: 0.7rem;"><thead><tr>';
            const headers = Object.keys(rows[0]);
            headers.forEach(h => {
                previewHtml += '<th style="padding: 5px; border:1px solid #ddd;">' + escapeHtml(h) + '</th>';
            });
            previewHtml += '</thead><tbody>';
            
            rows.slice(0, 10).forEach(row => {
                previewHtml += '<tr>';
                headers.forEach(h => {
                    previewHtml += '<td style="padding: 5px; border:1px solid #ddd;">' + escapeHtml(String(row[h] || '-')) + '</td>';
                });
                previewHtml += '</tr>';
            });
            if (rows.length > 10) {
                previewHtml += '<tr><td colspan="' + headers.length + '" style="padding: 5px; text-align:center;">... and ' + (rows.length - 10) + ' more rows</div></tr>';
            }
            previewHtml += '</tbody></td>';
            previewContent.innerHTML = previewHtml;
            previewDiv.style.display = 'block';
        };
        reader.readAsArrayBuffer(file);
    };
    
    document.getElementById('downloadScrapTemplateBtn').onclick = () => downloadScrapTemplate();
    document.getElementById('confirmBulkScrapBtn').onclick = () => processBulkScrapImport();
}

function downloadScrapTemplate() {
    const templateData = [
        {
            'Bus No': 'KL-01-AB-1234',
            'Registration No': 'KL157124',
            'Class': 'SWIFT',
            'Make & Type': 'Ashok Leyland',
            'Registration Date': formatDateToDMY(new Date().toISOString()),
            'Depot': 'TVM',
            'Workshop': 'Central Works',
            'Agenda Item No': '150/430/2025',
            'Total Kilometers': '450000',
            'Scrapped Date': formatDateToDMY(new Date().toISOString()),
            'Reason': 'Age and maintenance issues'
        }
    ];
    
    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Scrap Template");
    XLSX.writeFile(workbook, "scrap_buses_template.xlsx");
    alert("Template downloaded! Please fill the data and upload.");
}

function processBulkScrapImport() {
    const fileInput = document.getElementById('bulkScrapExcel');
    const file = fileInput.files[0];
    
    if (!file) {
        alert("Please select an Excel file");
        return;
    }
    
    const reader = new FileReader();
    reader.onload = function(evt) {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet);
        
        if (rows.length === 0) {
            alert("No data found in Excel file");
            return;
        }
        
        const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
        
        loadScrappedBuses();
        
        const errors = [];
        const warnings = [];
        const successRecords = [];
        const duplicateInFile = new Set();
        const busNosInFile = new Set();
        const multipleScrapRecords = [];
        
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const busNo = (row['Bus No'] || row['BUSNO'] || row['busNo'] || '').toString().trim();
            const regNo = (row['Registration No'] || row['RegistrationNo'] || row['regNo'] || '').toString().trim();
            const agendaItemNo = (row['Agenda Item No'] || row['AgendaItemNo'] || row['agendaItemNo'] || '').toString().trim();
            const reason = (row['Reason'] || row['reason'] || 'Bulk import').toString().trim();
            const totalKilometers = row['Total Kilometers'] || row['TotalKilometers'] || row['totalKilometers'];
            
            let excelClass = (row['Class'] || row['class'] || '').toString().trim();
            let excelMakeType = (row['Make & Type'] || row['MakeType'] || row['makeType'] || '').toString().trim();
            let excelRegDate = (row['Registration Date'] || row['RegistrationDate'] || row['registrationDate'] || '').toString().trim();
            let excelDepot = (row['Depot'] || row['depot'] || '').toString().trim();
            let excelWorkshop = (row['Workshop'] || row['workshop'] || '').toString().trim();
            let excelScrappedDate = (row['Scrapped Date'] || row['ScrappedDate'] || '').toString().trim();
            
            const rowNum = i + 2;
            
            if (busNosInFile.has(busNo)) {
                duplicateInFile.add(busNo);
                errors.push("Row " + rowNum + ": Duplicate Bus No \"" + busNo + "\" found within the import file");
                continue;
            }
            if (busNo) busNosInFile.add(busNo);
            
            if (!busNo) {
                errors.push("Row " + rowNum + ": Bus No is required");
                continue;
            }
            
            if (!agendaItemNo) {
                errors.push("Row " + rowNum + ": Agenda Item No is required for bus " + busNo);
                continue;
            }
            
            // NO CROSS-CHECKING WITH MASTER FLEET DATA - REMOVED THE VALIDATION
            
            const existingScrapRecords = scrappedBuses.filter(s => String(s.busData.busNo) === busNo);
            if (existingScrapRecords.length > 0) {
                multipleScrapRecords.push({
                    row: rowNum,
                    busNo: busNo,
                    existingCount: existingScrapRecords.length
                });
                warnings.push("Row " + rowNum + ": Bus \"" + busNo + "\" already has " + existingScrapRecords.length + " existing scrap record(s). This will create another reference record.");
            }
            
            // Format dates
            let formattedRegDate = excelRegDate;
            if (!formattedRegDate || formattedRegDate === "") {
                formattedRegDate = formatDateToDMY(new Date().toISOString());
            }
            
            let formattedScrappedDate = excelScrappedDate;
            if (!formattedScrappedDate || formattedScrappedDate === "") {
                formattedScrappedDate = formatDateToDMY(new Date().toISOString());
            }
            
            // Use defaults if Excel values are missing
            if (!excelClass) excelClass = "Unknown";
            if (!excelMakeType) excelMakeType = "Unknown";
            if (!excelDepot) excelDepot = "Unknown";
            if (!excelWorkshop) excelWorkshop = "Unknown";
            
            const scrapBusData = {
                busNo: busNo,
                regNo: regNo || "Unknown",
                busClass: excelClass,
                makeType: excelMakeType,
                registrationDate: formattedRegDate,
                depot: excelDepot,
                workshop: excelWorkshop,
                district: "",
                engineNo: "",
                chassisNo: ""
            };
            
            // Get transfer history for this bus (if any exists)
            const busTransfers = transferHistory.filter(t => t.busNo === busNo);
            
            const scrapRecord = {
                id: Date.now() + i + Math.random(),
                busData: scrapBusData,
                transferHistory: [...busTransfers],
                scrappedDate: (() => {
                    try {
                        let d = parseToDateObject(formattedScrappedDate);
                        return d ? d.toISOString() : new Date().toISOString();
                    } catch(e) {
                        return new Date().toISOString();
                    }
                })(),
                scrappedBy: currentUser.username || 'system',
                reason: reason,
                agendaItemNo: agendaItemNo,
                totalKilometers: totalKilometers ? parseFloat(totalKilometers) : null,
                restoredDate: null,
                restoredBy: null,
                restoreReason: null,
                isReferenceOnly: true,
                importSource: 'bulk_import_reference',
                importDate: new Date().toISOString(),
                note: 'REFERENCE ONLY - No cross-check with master fleet. Bus remains active in fleet.'
            };
            
            successRecords.push({
                row: rowNum,
                busNo: busNo,
                scrapRecord: scrapRecord
            });
        }
        
        let successCount = 0;
        
        for (const record of successRecords) {
            scrappedBuses.unshift(record.scrapRecord);
            successCount++;
        }
        
        saveScrappedBuses();
        
        if (typeof refreshDashboard === 'function') refreshDashboard();
        if (window.buslist && window.buslist.refresh) setTimeout(() => window.buslist.refresh(), 300);
        renderScrappedBusesTable();
        
        showBulkImportReport(successCount, errors, warnings, rows.length, duplicateInFile, multipleScrapRecords);
        
        if (successCount > 0) {
            addActivityLog("BULK_SCRAP_IMPORT_REFERENCE", "Bulk import: " + successCount + " reference scrap records created (no master fleet cross-check).", currentUser.id);
        }
        
        const modal = document.getElementById('bulkScrapImportModal');
        if (modal) modal.remove();
    };
    reader.readAsArrayBuffer(file);
}

function showBulkImportReport(successCount, errors, warnings, totalRows, duplicateInFile, multipleScrapRecords) {
    let modal = document.getElementById('importReportModal');
    if (modal) modal.remove();
    
    const hasErrors = errors.length > 0;
    let statusColor = '#10b981';
    let statusIcon = '✅';
    let statusText = 'Import Completed Successfully (Reference Only)';
    
    if (hasErrors && successCount === 0) {
        statusColor = '#dc2626';
        statusIcon = '❌';
        statusText = 'Import Failed';
    } else if (hasErrors && successCount > 0) {
        statusColor = '#f59e0b';
        statusIcon = '⚠️';
        statusText = 'Import Completed with Errors (Reference Only)';
    }
    
    modal = document.createElement('div');
    modal.id = 'importReportModal';
    modal.className = 'login-modal';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); display: flex; justify-content: center; align-items: center; z-index: 10001;';
    
    modal.innerHTML = '<div class="modal-card" style="max-width: 800px; width: 95%; max-height: 85vh; background: white; border-radius: 24px; overflow: hidden; display: flex; flex-direction: column;">' +
        '<div class="modal-header" style="background: linear-gradient(135deg, ' + statusColor + ', ' + statusColor + 'cc); padding: 15px 20px; color: white; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;">' +
            '<h3 style="margin: 0;"><i class="fas fa-file-alt"></i> Bulk Import Report (Reference Only)</h3>' +
            '<button class="modal-close" onclick="this.closest(\'.login-modal\').remove()" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button>' +
        '</div>' +
        '<div class="modal-body" style="padding: 20px; overflow-y: auto; flex: 1;">' +
            '<div style="text-align: center; padding: 20px; background: ' + statusColor + '10; border-radius: 16px; margin-bottom: 20px;">' +
                '<div style="font-size: 3rem;">' + statusIcon + '</div>' +
                '<div style="font-size: 1.2rem; font-weight: bold; margin-top: 10px;">' + statusText + '</div>' +
                '<div style="font-size: 0.8rem; margin-top: 5px; color: #64748b;">Master fleet data was NOT modified</div>' +
                '<div style="font-size: 0.8rem; margin-top: 5px; color: #64748b;">No cross-checking was performed with master fleet</div>' +
            '</div>' +
            '<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin-bottom: 20px;">' +
                '<div style="background: #f8fafc; border-radius: 12px; padding: 12px; text-align: center;">' +
                    '<div style="font-size: 1.8rem; font-weight: 800; color: #1e5631;">' + totalRows + '</div>' +
                    '<div style="font-size: 0.7rem;">Total Rows Processed</div>' +
                '</div>' +
                '<div style="background: #d1fae5; border-radius: 12px; padding: 12px; text-align: center;">' +
                    '<div style="font-size: 1.8rem; font-weight: 800; color: #10b981;">' + successCount + '</div>' +
                    '<div style="font-size: 0.7rem;">Reference Records Created</div>' +
                '</div>' +
                '<div style="background: #fee2e2; border-radius: 12px; padding: 12px; text-align: center;">' +
                    '<div style="font-size: 1.8rem; font-weight: 800; color: #dc2626;">' + errors.length + '</div>' +
                    '<div style="font-size: 0.7rem;">Errors</div>' +
                '</div>' +
            '</div>' +
            '<div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; margin-bottom: 20px; border-radius: 8px;">' +
                '<i class="fas fa-info-circle" style="color: #f59e0b;"></i>' +
                '<strong style="margin-left: 5px;">Important Note:</strong>' +
                '<p style="margin: 8px 0 0 0; font-size: 0.75rem;">These are REFERENCE ONLY records. No validation was performed against master fleet. Buses remain ACTIVE in the master fleet and will appear in Bus List and Transfer sections. Use the regular "Scrap Bus" button to permanently remove buses from active fleet.</p>' +
            '</div>' +
            (duplicateInFile.size > 0 ? '<div style="margin-bottom: 20px;"><h4 style="color: #f59e0b;"><i class="fas fa-copy"></i> Duplicate Bus Numbers in File</h4><div style="background: #fef3c7; padding: 10px; border-radius: 8px;">' + Array.from(duplicateInFile).map(busNo => '<div>• ' + escapeHtml(busNo) + '</div>').join('') + '</div></div>' : '') +
            (multipleScrapRecords.length > 0 ? '<div style="margin-bottom: 20px;"><h4 style="color: #f59e0b;"><i class="fas fa-copy"></i> Multiple Scrap Records Found (' + multipleScrapRecords.length + ')</h4><div style="background: #fef3c7; padding: 10px; border-radius: 8px; max-height: 200px; overflow-y: auto;">' + multipleScrapRecords.map(record => '<div style="padding: 5px 0; border-bottom: 1px solid #fde68a; font-size: 0.75rem;">• Row ' + record.row + ': Bus "' + record.busNo + '" already has ' + record.existingCount + ' existing scrap record(s)</div>').join('') + '</div></div>' : '') +
            (errors.length > 0 ? '<div style="margin-bottom: 20px;"><h4 style="color: #dc2626;"><i class="fas fa-times-circle"></i> Errors (' + errors.length + ')</h4><div style="background: #fee2e2; padding: 10px; border-radius: 8px; max-height: 300px; overflow-y: auto;">' + errors.map(err => '<div style="padding: 5px 0; border-bottom: 1px solid #fecaca; font-size: 0.75rem;">• ' + escapeHtml(err) + '</div>').join('') + '</div></div>' : '') +
            (warnings.length > 0 ? '<div style="margin-bottom: 20px;"><h4 style="color: #f59e0b;"><i class="fas fa-exclamation-triangle"></i> Warnings (' + warnings.length + ')</h4><div style="background: #fef3c7; padding: 10px; border-radius: 8px;">' + warnings.map(warn => '<div style="padding: 5px 0; border-bottom: 1px solid #fde68a; font-size: 0.75rem;">• ' + escapeHtml(warn) + '</div>').join('') + '</div></div>' : '') +
        '</div>' +
        '<div class="modal-footer" style="padding: 12px 20px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0; flex-shrink: 0;">' +
            '<button class="btn btn-outline" onclick="this.closest(\'.login-modal\').remove()">Close</button>' +
        '</div>' +
    '</div>';
    
    document.body.appendChild(modal);
    
    const modalBody = modal.querySelector('.modal-body');
    if (modalBody) {
        modalBody.style.maxHeight = 'calc(85vh - 120px)';
        modalBody.style.overflowY = 'auto';
    }
}

// ==================== STALE TRANSFER NOTIFICATION ====================

function loadStaleTransferThreshold() {
    const saved = localStorage.getItem("staleTransferThreshold");
    if (saved) staleTransferThreshold = parseInt(saved);
    return staleTransferThreshold;
}

function saveStaleTransferThreshold(days) {
    staleTransferThreshold = days;
    localStorage.setItem("staleTransferThreshold", days.toString());
}

function checkStaleTransfers() {
    const fleetData = getActiveFleetData();
    const transfers = loadTransferHistoryFromStorage();
    const staleBuses = [];
    const today = new Date();
    
    for (let i = 0; i < fleetData.length; i++) {
        const bus = fleetData[i];
        const busTransfers = transfers.filter(t => t.busNo === bus.busNo);
        if (busTransfers.length > 0) {
            const lastTransfer = busTransfers.sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime))[0];
            const lastTransferDate = new Date(lastTransfer.dateTime);
            const daysSinceLastTransfer = Math.floor((today - lastTransferDate) / (1000 * 60 * 60 * 24));
            if (daysSinceLastTransfer > staleTransferThreshold) {
                staleBuses.push({ busNo: bus.busNo, currentDepot: bus.depot, lastTransferDate: lastTransfer.dateTime, daysSince: daysSinceLastTransfer });
            }
        }
    }
    return staleBuses;
}

function showStaleTransferNotification() {
    const staleBuses = checkStaleTransfers();
    if (staleBuses.length > 0) {
        const notification = document.createElement('div');
        notification.style.cssText = 'position: fixed; top: 20px; right: 20px; background: #fef3c7; color: #92400e; padding: 15px; border-radius: 12px; z-index: 10000; box-shadow: 0 4px 12px rgba(0,0,0,0.15); max-width: 350px; border-left: 4px solid #f59e0b;';
        notification.innerHTML = '<div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;"><i class="fas fa-exclamation-triangle"></i><strong>Stale Transfer Alert</strong></div>' +
            '<div style="font-size: 0.8rem;">' + staleBuses.length + ' bus(es) haven\'t been transferred in over ' + Math.floor(staleTransferThreshold / 365) + ' year(s):</div>' +
            '<ul style="margin: 10px 0 0 20px; font-size: 0.75rem;">' + staleBuses.slice(0, 5).map(b => '<li>' + b.busNo + ' - ' + b.currentDepot + ' (' + Math.floor(b.daysSince / 365) + ' years)</li>').join('') + (staleBuses.length > 5 ? '<li>... and ' + (staleBuses.length - 5) + ' more</li>' : '') + '</ul>' +
            '<button onclick="this.parentElement.remove()" style="margin-top: 10px; background: #f59e0b; color: white; border: none; padding: 5px 10px; border-radius: 5px; cursor: pointer;">Dismiss</button>';
        document.body.appendChild(notification);
        setTimeout(() => notification.remove(), 10000);
    }
}

// ==================== TRANSFER SUMMARY & DURATION ====================

function getTransferSummary(history) {
    const transfers = history.filter(h => h.type === 'TRANSFER');
    const uniqueDepots = new Set();
    transfers.forEach(t => { if (t.details.fromDepot) uniqueDepots.add(t.details.fromDepot); if (t.details.toDepot) uniqueDepots.add(t.details.toDepot); });
    const currentBus = history.find(h => h.type === 'CURRENT');
    if (currentBus && currentBus.details.depot) uniqueDepots.add(currentBus.details.depot);
    return { 
        totalTransfers: transfers.length, 
        firstTransferDate: transfers.length > 0 ? transfers[0].date : null, 
        lastTransferDate: transfers.length > 0 ? transfers[transfers.length - 1].date : null, 
        totalDepotsServed: uniqueDepots.size 
    };
}

function calculateTransferDurations(history) {
    const durations = [];
    let prevDepot = null, prevDate = null;
    for (let i = 0; i < history.length; i++) {
        const event = history[i];
        if (event.type === 'TRANSFER') {
            if (prevDepot && prevDate) {
                const startDate = new Date(prevDate);
                const endDate = new Date(event.date);
                const days = Math.floor((endDate - startDate) / (1000 * 60 * 60 * 24));
                durations.push({ 
                    depot: prevDepot, 
                    fromDate: prevDate, 
                    toDate: event.date, 
                    durationDays: days, 
                    durationFormatted: formatDuration(days) 
                });
            }
            prevDepot = event.details.fromDepot;
            prevDate = event.date;
        }
    }
    const currentEvent = history.find(h => h.type === 'CURRENT');
    if (currentEvent && prevDepot && prevDate) {
        const startDate = new Date(prevDate);
        const endDate = new Date();
        const days = Math.floor((endDate - startDate) / (1000 * 60 * 60 * 24));
        durations.push({ 
            depot: prevDepot, 
            fromDate: prevDate, 
            toDate: 'Present', 
            durationDays: days, 
            durationFormatted: formatDuration(days) 
        });
    }
    return durations;
}

// ==================== COMPARE BUSES FEATURE ====================

function openCompareBusesModal() {
    const fleetData = getActiveFleetData();
    let modal = document.getElementById('compareBusesModal');
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.id = 'compareBusesModal';
    modal.className = 'login-modal';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); display: flex; justify-content: center; align-items: center; z-index: 10000; backdrop-filter: blur(4px);';
    modal.innerHTML = '<div class="modal-card" style="max-width: 700px; width: 90%; max-height: 85vh; overflow: hidden; background: white; border-radius: 24px;">' +
        '<div class="modal-header" style="background: linear-gradient(135deg, #1e5631, #2a6b40); padding: 15px 20px; color: white; display: flex; justify-content: space-between; align-items: center;">' +
            '<h3 style="margin: 0;"><i class="fas fa-chart-line"></i> Compare Buses</h3>' +
            '<button class="modal-close" onclick="this.closest(\'.login-modal\').remove()" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button>' +
        '</div>' +
        '<div class="modal-body" style="padding: 20px; overflow-y: auto; max-height: 60vh;">' +
            '<div class="form-group"><label>Select Buses to Compare</label><div id="busSelectionList" style="max-height: 300px; overflow-y: auto; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">' +
                fleetData.map(bus => '<div style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><label style="display: flex; align-items: center; gap: 10px; cursor: pointer;"><input type="checkbox" class="compare-bus-checkbox" value="' + escapeHtml(bus.busNo) + '" data-depot="' + escapeHtml(bus.depot) + '"><span><strong>' + escapeHtml(bus.busNo) + '</strong> - ' + escapeHtml(bus.depot) + ' (' + escapeHtml(bus.makeType || 'N/A') + ')</span></label></div>').join('') +
            '</div></div>' +
        '</div>' +
        '<div class="modal-footer" style="padding: 12px 20px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0;">' +
            '<button class="btn btn-outline" onclick="this.closest(\'.login-modal\').remove()">Cancel</button>' +
            '<button class="btn btn-primary" id="generateCompareReportBtn">Generate Comparison Report</button>' +
        '</div>' +
    '</div>';
    document.body.appendChild(modal);
    document.getElementById('generateCompareReportBtn').onclick = () => {
        const selectedCheckboxes = document.querySelectorAll('.compare-bus-checkbox:checked');
        const selectedBuses = Array.from(selectedCheckboxes).map(cb => ({ busNo: cb.value, depot: cb.getAttribute('data-depot') }));
        if (selectedBuses.length < 2) { alert("Please select at least 2 buses to compare"); return; }
        generateCompareReport(selectedBuses);
        modal.remove();
    };
}

function generateCompareReport(selectedBuses) {
    const transfers = loadTransferHistoryFromStorage();
    const reportData = [];
    for (let i = 0; i < selectedBuses.length; i++) {
        const bus = selectedBuses[i];
        const busTransfers = transfers.filter(t => t.busNo === bus.busNo);
        const history = getBusHistoryComplete(bus.busNo, busTransfers);
        const summary = getTransferSummary(history);
        const durations = calculateTransferDurations(history);
        const avgStay = durations.length > 0 ? durations.reduce((sum, d) => sum + d.durationDays, 0) / durations.length : 0;
        reportData.push({ 
            busNo: bus.busNo, 
            currentDepot: bus.depot, 
            totalTransfers: summary.totalTransfers, 
            totalDepots: summary.totalDepotsServed, 
            avgStayDays: Math.round(avgStay), 
            avgStayFormatted: formatDuration(Math.round(avgStay)), 
            firstTransfer: summary.firstTransferDate ? formatDateTimeDMY(summary.firstTransferDate) : 'N/A', 
            lastTransfer: summary.lastTransferDate ? formatDateTimeDMY(summary.lastTransferDate) : 'N/A' 
        });
    }
    showCompareReportModal(reportData, selectedBuses);
}

function showCompareReportModal(reportData, selectedBuses) {
    let modal = document.getElementById('compareReportModal');
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.id = 'compareReportModal';
    modal.className = 'login-modal';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); display: flex; justify-content: center; align-items: center; z-index: 10000; backdrop-filter: blur(4px);';
    modal.innerHTML = '<div class="modal-card" style="max-width: 900px; width: 95%; max-height: 85vh; overflow: hidden; background: white; border-radius: 24px;">' +
        '<div class="modal-header" style="background: linear-gradient(135deg, #1e5631, #2a6b40); padding: 15px 20px; color: white; display: flex; justify-content: space-between; align-items: center;">' +
            '<h3 style="margin: 0;"><i class="fas fa-chart-line"></i> Bus Comparison Report</h3>' +
            '<button class="modal-close" onclick="this.closest(\'.login-modal\').remove()" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button>' +
        '</div>' +
        '<div class="modal-body" style="padding: 20px; overflow-y: auto; max-height: 60vh;">' +
            '<table style="width: 100%; border-collapse: collapse;">' +
                '<thead><tr><th style="padding: 10px; background: #f8fafc; border-bottom: 2px solid #e2e8f0;">Parameter</th>' + selectedBuses.map(bus => '<th style="padding: 10px; background: #f8fafc; border-bottom: 2px solid #e2e8f0;">' + escapeHtml(bus.busNo) + '</th>').join('') + '</tr></thead>' +
                '<tbody>' +
                    '<tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><strong>Current Depot</strong></td>' + reportData.map(d => '<td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">' + escapeHtml(d.currentDepot) + '</td>').join('') + '</tr>' +
                    '<tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><strong>Total Transfers</strong></td>' + reportData.map(d => '<td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">' + d.totalTransfers + '</td>').join('') + '</tr>' +
                    '<tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><strong>Depots Served</strong></td>' + reportData.map(d => '<td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">' + d.totalDepots + '</td>').join('') + '</tr>' +
                    '<tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><strong>Average Stay</strong></td>' + reportData.map(d => '<td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">' + d.avgStayFormatted + '</td>').join('') + '</tr>' +
                    '<tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><strong>First Transfer</strong></td>' + reportData.map(d => '<td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">' + d.firstTransfer + '</td>').join('') + '</tr>' +
                    '<tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><strong>Last Transfer</strong></td>' + reportData.map(d => '<td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">' + d.lastTransfer + '</td>').join('') + '</tr>' +
                '</tbody>' +
            '</table>' +
        '</div>' +
        '<div class="modal-footer" style="padding: 12px 20px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0;">' +
            '<button class="btn btn-outline" onclick="this.closest(\'.login-modal\').remove()">Close</button>' +
            '<button class="btn btn-primary" onclick="exportCompareReportToExcel(' + JSON.stringify(reportData).replace(/"/g, '&quot;') + ', ' + JSON.stringify(selectedBuses.map(b => b.busNo)).replace(/"/g, '&quot;') + ')">Export to Excel</button>' +
            '<button class="btn btn-primary" onclick="exportCompareReportToPDF(' + JSON.stringify(reportData).replace(/"/g, '&quot;') + ', ' + JSON.stringify(selectedBuses.map(b => b.busNo)).replace(/"/g, '&quot;') + ')">Export to PDF</button>' +
        '</div>' +
    '</div>';
    document.body.appendChild(modal);
}

function exportCompareReportToExcel(reportData, busNos) {
    const exportData = reportData.map(d => ({ 'Bus No': d.busNo, 'Current Depot': d.currentDepot, 'Total Transfers': d.totalTransfers, 'Depots Served': d.totalDepots, 'Average Stay': d.avgStayFormatted, 'First Transfer': d.firstTransfer, 'Last Transfer': d.lastTransfer }));
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Bus Comparison");
    XLSX.writeFile(workbook, "bus_comparison_" + new Date().toISOString().slice(0,10) + ".xlsx");
    alert("Comparison report exported to Excel!");
}

function exportCompareReportToPDF(reportData, busNos) {
    if (typeof window.jspdf === 'undefined') { alert("PDF library not ready"); return; }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(16);
    doc.text("Bus Comparison Report", 14, 20);
    doc.setFontSize(10);
    doc.text("Generated: " + new Date().toLocaleString(), 14, 30);
    const tableData = reportData.map(d => [d.busNo, d.currentDepot, d.totalTransfers, d.totalDepots, d.avgStayFormatted, d.firstTransfer, d.lastTransfer]);
    if (typeof doc.autoTable === 'function') {
        doc.autoTable({ head: [['Bus No', 'Current Depot', 'Total Transfers', 'Depots Served', 'Average Stay', 'First Transfer', 'Last Transfer']], body: tableData, startY: 40, theme: 'striped', headStyles: { fillColor: [30, 86, 49] } });
    }
    doc.save("bus_comparison_" + new Date().toISOString().slice(0,10) + ".pdf");
    alert("Comparison report exported to PDF!");
}

// ==================== TRANSFER PATTERN ANALYTICS ====================

function generateTransferPatternAnalytics() {
    const transfers = loadTransferHistoryFromStorage();
    const routeCounts = new Map();
    for (let i = 0; i < transfers.length; i++) {
        const t = transfers[i];
        const route = t.fromDepot + " → " + t.toDepot;
        routeCounts.set(route, (routeCounts.get(route) || 0) + 1);
    }
    const sortedRoutes = Array.from(routeCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);
    return { topRoutes: sortedRoutes, totalTransfers: transfers.length, uniqueRoutes: routeCounts.size };
}

function showTransferPatternAnalytics() {
    const patterns = generateTransferPatternAnalytics();
    let modal = document.getElementById('patternAnalyticsModal');
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.id = 'patternAnalyticsModal';
    modal.className = 'login-modal';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); display: flex; justify-content: center; align-items: center; z-index: 10000; backdrop-filter: blur(4px);';
    modal.innerHTML = '<div class="modal-card" style="max-width: 700px; width: 90%; max-height: 85vh; overflow: hidden; background: white; border-radius: 24px;">' +
        '<div class="modal-header" style="background: linear-gradient(135deg, #1e5631, #2a6b40); padding: 15px 20px; color: white; display: flex; justify-content: space-between; align-items: center;">' +
            '<h3 style="margin: 0;"><i class="fas fa-chart-pie"></i> Transfer Pattern Analytics</h3>' +
            '<button class="modal-close" onclick="this.closest(\'.login-modal\').remove()" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button>' +
        '</div>' +
        '<div class="modal-body" style="padding: 20px; overflow-y: auto; max-height: 60vh;">' +
            '<div style="margin-bottom: 20px;"><h4>Summary</h4><div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px;">' +
                '<div style="background: #f8fafc; border-radius: 12px; padding: 15px; text-align: center;"><div style="font-size: 1.8rem; font-weight: 800; color: #1e5631;">' + patterns.totalTransfers + '</div><div style="font-size: 0.7rem;">Total Transfers</div></div>' +
                '<div style="background: #f8fafc; border-radius: 12px; padding: 15px; text-align: center;"><div style="font-size: 1.8rem; font-weight: 800; color: #1e5631;">' + patterns.uniqueRoutes + '</div><div style="font-size: 0.7rem;">Unique Routes</div></div>' +
            '</div></div>' +
            '<h4>Top Transfer Routes</h4><div style="margin-top: 10px;">' + patterns.topRoutes.map(([route, count], idx) => '<div style="display: flex; justify-content: space-between; padding: 10px; border-bottom: 1px solid #e2e8f0;"><span><strong>' + (idx + 1) + '.</strong> ' + escapeHtml(route) + '</span><span style="color: #e67e22; font-weight: 700;">' + count + ' transfers</span></div>').join('') + (patterns.topRoutes.length === 0 ? '<div style="text-align: center; padding: 20px;">No transfer data available</div>' : '') + '</div>' +
        '</div>' +
        '<div class="modal-footer" style="padding: 12px 20px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0;">' +
            '<button class="btn btn-outline" onclick="this.closest(\'.login-modal\').remove()">Close</button>' +
            '<button class="btn btn-primary" onclick="exportPatternAnalyticsToExcel()">Export to Excel</button>' +
        '</div>' +
    '</div>';
    document.body.appendChild(modal);
    window.currentPatternAnalytics = patterns;
}

function exportPatternAnalyticsToExcel() {
    const patterns = window.currentPatternAnalytics;
    if (!patterns) return;
    const exportData = patterns.topRoutes.map(([route, count], idx) => ({ 'Sl No': idx + 1, 'Transfer Route': route, 'Number of Transfers': count }));
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Transfer Patterns");
    XLSX.writeFile(workbook, "transfer_patterns_" + new Date().toISOString().slice(0,10) + ".xlsx");
    alert("Pattern analytics exported to Excel!");
}

// ==================== BULK HISTORY EXPORT ====================

function openBulkExportModal() {
    const fleetData = getActiveFleetData();
    let modal = document.getElementById('bulkExportModal');
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.id = 'bulkExportModal';
    modal.className = 'login-modal';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); display: flex; justify-content: center; align-items: center; z-index: 10000; backdrop-filter: blur(4px);';
    modal.innerHTML = '<div class="modal-card" style="max-width: 700px; width: 90%; max-height: 85vh; overflow: hidden; background: white; border-radius: 24px;">' +
        '<div class="modal-header" style="background: linear-gradient(135deg, #1e5631, #2a6b40); padding: 15px 20px; color: white; display: flex; justify-content: space-between; align-items: center;">' +
            '<h3 style="margin: 0;"><i class="fas fa-download"></i> Bulk History Export</h3>' +
            '<button class="modal-close" onclick="this.closest(\'.login-modal\').remove()" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button>' +
        '</div>' +
        '<div class="modal-body" style="padding: 20px; overflow-y: auto; max-height: 60vh;">' +
            '<div class="form-group"><label>Select Buses to Export</label>' +
            '<div style="margin-bottom: 10px;"><button id="selectAllBusesBtn" class="btn-sm btn-outline">Select All</button> <button id="deselectAllBusesBtn" class="btn-sm btn-outline">Deselect All</button></div>' +
            '<div id="bulkBusSelectionList" style="max-height: 400px; overflow-y: auto; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">' +
                fleetData.map(bus => '<div style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><label style="display: flex; align-items: center; gap: 10px; cursor: pointer;"><input type="checkbox" class="bulk-export-checkbox" value="' + escapeHtml(bus.busNo) + '"><span><strong>' + escapeHtml(bus.busNo) + '</strong> - ' + escapeHtml(bus.depot) + ' (' + escapeHtml(bus.makeType || 'N/A') + ')</span></label></div>').join('') +
            '</div></div>' +
        '</div>' +
        '<div class="modal-footer" style="padding: 12px 20px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0;">' +
            '<button class="btn btn-outline" onclick="this.closest(\'.login-modal\').remove()">Cancel</button>' +
            '<button class="btn btn-primary" id="bulkExportExcelBtn"><i class="fas fa-file-excel"></i> Export to Excel</button>' +
            '<button class="btn btn-primary" id="bulkExportPdfBtn"><i class="fas fa-file-pdf"></i> Export to PDF</button>' +
        '</div>' +
    '</div>';
    document.body.appendChild(modal);
    document.getElementById('selectAllBusesBtn').onclick = () => document.querySelectorAll('.bulk-export-checkbox').forEach(cb => cb.checked = true);
    document.getElementById('deselectAllBusesBtn').onclick = () => document.querySelectorAll('.bulk-export-checkbox').forEach(cb => cb.checked = false);
    document.getElementById('bulkExportExcelBtn').onclick = () => performBulkExport('excel');
    document.getElementById('bulkExportPdfBtn').onclick = () => performBulkExport('pdf');
}

async function performBulkExport(format) {
    const selectedCheckboxes = document.querySelectorAll('.bulk-export-checkbox:checked');
    const selectedBuses = Array.from(selectedCheckboxes).map(cb => cb.value);
    if (selectedBuses.length === 0) { alert("Please select at least one bus to export"); return; }
    const transfers = loadTransferHistoryFromStorage();
    const allHistory = [];
    for (let i = 0; i < selectedBuses.length; i++) {
        const busNo = selectedBuses[i];
        const busTransfers = transfers.filter(t => t.busNo === busNo);
        const history = getBusHistoryComplete(busNo, busTransfers);
        const summary = getTransferSummary(history);
        allHistory.push({ busNo: busNo, summary: summary, history: history });
    }
    if (format === 'excel') exportBulkHistoryToExcel(allHistory);
    else exportBulkHistoryToPDF(allHistory);
    const modal = document.getElementById('bulkExportModal');
    if (modal) modal.remove();
}

function exportBulkHistoryToExcel(allHistory) {
    const exportData = [];
    for (let i = 0; i < allHistory.length; i++) {
        const bus = allHistory[i];
        for (let j = 0; j < bus.history.length; j++) {
            const event = bus.history[j];
            let eventType = '', details = '';
            switch(event.type) {
                case 'ADDED': eventType = 'Bus Added'; details = "Depot: " + event.details.depot + ", Workshop: " + event.details.workshop; break;
                case 'TRANSFER': eventType = 'Depot Transfer'; details = "From: " + event.details.fromDepot + " → To: " + event.details.toDepot + ", Order: " + (event.details.orderNo || 'N/A') + ", By: " + event.details.transferredBy; break;
                case 'CURRENT': eventType = 'Current Status'; details = "Depot: " + event.details.depot + ", Workshop: " + event.details.workshop; break;
            }
            exportData.push({ 'Bus No': bus.busNo, 'Total Transfers': bus.summary.totalTransfers, 'Event Date': formatDateTimeDMY(event.date), 'Event Type': eventType, 'Details': details });
        }
    }
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Bulk Bus History");
    XLSX.writeFile(workbook, "bulk_bus_history_" + new Date().toISOString().slice(0,10) + ".xlsx");
    alert("Exported history of " + allHistory.length + " buses to Excel!");
}

function exportBulkHistoryToPDF(allHistory) {
    if (typeof window.jspdf === 'undefined') { alert("PDF library not ready"); return; }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(16);
    doc.text("Bulk Bus History Report", 14, 20);
    doc.setFontSize(10);
    doc.text("Generated: " + new Date().toLocaleString(), 14, 30);
    doc.text("Total Buses: " + allHistory.length, 14, 38);
    let yOffset = 50;
    for (let i = 0; i < allHistory.length; i++) {
        const bus = allHistory[i];
        if (yOffset > 250) { doc.addPage(); yOffset = 20; }
        doc.setFontSize(12);
        doc.text("Bus: " + bus.busNo + " (Total Transfers: " + bus.summary.totalTransfers + ")", 14, yOffset);
        yOffset += 8;
        const tableData = bus.history.map(event => [formatDateTimeDMY(event.date), event.type === 'ADDED' ? 'Added' : (event.type === 'TRANSFER' ? 'Transfer' : 'Current'), event.type === 'TRANSFER' ? (event.details.fromDepot + " → " + event.details.toDepot) : (event.details.depot || '-')]);
        if (typeof doc.autoTable === 'function') {
            doc.autoTable({ head: [['Date', 'Event', 'Details']], body: tableData, startY: yOffset, theme: 'striped', headStyles: { fillColor: [30, 86, 49] }, margin: { left: 14, right: 14 } });
            yOffset = doc.lastAutoTable.finalY + 15;
        } else yOffset += 10;
    }
    doc.save("bulk_bus_history_" + new Date().toISOString().slice(0,10) + ".pdf");
    alert("Exported history of " + allHistory.length + " buses to PDF!");
}

// ==================== ENHANCED BUS HISTORY MODAL ====================

function getBusHistoryComplete(busNo, busTransfers) {
    const fleetData = getActiveFleetData();
    const currentBus = fleetData.find(b => b.busNo === busNo);
    const history = [];
    
    busTransfers.sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime));
    
    for (let i = 0; i < busTransfers.length; i++) {
        const transfer = busTransfers[i];
        history.push({ 
            id: transfer.id, 
            date: transfer.dateTime, 
            type: "TRANSFER", 
            details: { 
                fromDepot: transfer.fromDepot, 
                toDepot: transfer.toDepot, 
                fromWorkshop: transfer.fromWorkshop, 
                toWorkshop: transfer.toWorkshop, 
                orderNo: transfer.orderNo, 
                orderDate: transfer.orderDate, 
                transferredBy: transfer.transferredBy 
            } 
        });
    }
    
    if (currentBus && currentBus.registrationDate) {
        history.push({ 
            date: currentBus.registrationDate, 
            type: "ADDED", 
            details: { 
                depot: currentBus.depot, 
                workshop: currentBus.workshop, 
                regNo: currentBus.regNo, 
                makeType: currentBus.makeType, 
                busClass: currentBus.busClass 
            } 
        });
    }
    
    if (currentBus) {
        history.push({ 
            date: new Date().toISOString(), 
            type: "CURRENT", 
            details: { 
                depot: currentBus.depot, 
                workshop: currentBus.workshop, 
                district: currentBus.district, 
                orderNo: currentBus.orderNo, 
                orderDate: currentBus.orderDate 
            } 
        });
    }
    
    history.sort((a, b) => new Date(a.date) - new Date(b.date));
    return history;
}

function showBusHistoryModal(busNo) {
    const fleetData = getActiveFleetData();
    const bus = fleetData.find(b => b.busNo === busNo);
    if (!bus) { alert("Bus not found in active fleet!"); return; }
    if (!canViewBusHistory(bus)) { alert("You don't have permission to view history of this bus!"); return; }
    const transfers = loadTransferHistoryFromStorage();
    const busTransfers = transfers.filter(t => t.busNo === busNo);
    const history = getBusHistoryComplete(busNo, busTransfers);
    const summary = getTransferSummary(history);
    const durations = calculateTransferDurations(history);
    currentBusHistoryData = history;
    let modal = document.getElementById('busHistoryModal');
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.id = 'busHistoryModal';
    modal.className = 'login-modal';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); display: flex; justify-content: center; align-items: center; z-index: 10000;';
    modal.innerHTML = '<div class="modal-card" style="max-width: 1000px; width: 95%; max-height: 85vh; overflow: hidden; background: white; border-radius: 24px; display: flex; flex-direction: column;">' +
        '<div class="modal-header" style="background: linear-gradient(135deg, #1e5631, #2a6b40); padding: 15px 20px; color: white; display: flex; justify-content: space-between; align-items: center;">' +
            '<h3 style="margin: 0;"><i class="fas fa-history"></i> Bus History - ' + escapeHtml(busNo) + '</h3>' +
            '<div><button id="exportBusHistoryPdfBtn" class="btn-sm" style="background: rgba(255,255,255,0.2); color: white; border: none; padding: 5px 12px; border-radius: 20px; margin-right: 10px; cursor: pointer;"><i class="fas fa-file-pdf"></i> Export PDF</button><button id="closeBusHistoryModalBtn" class="modal-close" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button></div>' +
        '</div>' +
        '<div class="modal-body" style="padding: 20px; overflow-y: auto; flex: 1;">' +
            '<div class="transfer-summary-card" style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-bottom: 20px; padding: 15px; background: #f8fafc; border-radius: 16px;">' +
                '<div style="text-align: center;"><div style="font-size: 1.8rem; font-weight: 800; color: #1e5631;">' + summary.totalTransfers + '</div><div style="font-size: 0.7rem;">Total Transfers</div></div>' +
                '<div style="text-align: center;"><div style="font-size: 0.9rem; font-weight: 600; color: #e67e22;">' + (summary.firstTransferDate ? formatDateToDMY(summary.firstTransferDate) : 'N/A') + '</div><div style="font-size: 0.7rem;">First Transfer</div></div>' +
                '<div style="text-align: center;"><div style="font-size: 0.9rem; font-weight: 600; color: #e67e22;">' + (summary.lastTransferDate ? formatDateToDMY(summary.lastTransferDate) : 'N/A') + '</div><div style="font-size: 0.7rem;">Last Transfer</div></div>' +
                '<div style="text-align: center;"><div style="font-size: 1.8rem; font-weight: 800; color: #1e5631;">' + summary.totalDepotsServed + '</div><div style="font-size: 0.7rem;">Depots Served</div></div>' +
            '</div>' +
            (durations.length > 0 ? '<div style="margin-bottom: 20px;"><h4><i class="fas fa-clock"></i> Stay Duration at Each Depot</h4><div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; margin-top: 10px;">' + durations.map(d => '<div style="background: #f8fafc; border-radius: 12px; padding: 12px; text-align: center; border-left: 3px solid #e67e22;"><div><strong>' + escapeHtml(d.depot) + '</strong></div><div style="font-size: 0.7rem; color: #64748b;">' + formatDateToDMY(d.fromDate) + ' → ' + (d.toDate === 'Present' ? 'Present' : formatDateToDMY(d.toDate)) + '</div><div style="font-size: 0.8rem; font-weight: 600; color: #e67e22; margin-top: 5px;">⏱️ ' + d.durationFormatted + '</div></div>').join('') + '</div></div>' : '') +
            '<h4><i class="fas fa-stream"></i> Timeline</h4>' +
            '<div class="history-filters" style="display: flex; gap: 15px; margin-bottom: 20px; flex-wrap: wrap;">' +
                '<div class="filter-group"><label style="font-size: 0.7rem; font-weight: 600;">Event Type</label><select id="historyEventFilter" style="padding: 6px 12px; border-radius: 8px; border: 1px solid #cbd5e1;"><option value="all">All Events</option><option value="ADDED">Added to Fleet</option><option value="TRANSFER">Depot Transfer</option><option value="CURRENT">Current Status</option></select></div>' +
                '<div class="filter-group"><label style="font-size: 0.7rem; font-weight: 600;">From Date</label><input type="date" id="historyDateFrom" style="padding: 6px 12px; border-radius: 8px; border: 1px solid #cbd5e1;"></div>' +
                '<div class="filter-group"><label style="font-size: 0.7rem; font-weight: 600;">To Date</label><input type="date" id="historyDateTo" style="padding: 6px 12px; border-radius: 8px; border: 1px solid #cbd5e1;"></div>' +
                '<div class="filter-group"><label>&nbsp;</label><button id="applyHistoryFilterBtn" class="btn-sm btn-primary" style="padding: 6px 12px;">Apply Filters</button></div>' +
            '</div>' +
            '<div id="busHistoryTimeline">' + renderBusHistoryTimelineEnhanced(history) + '</div>' +
        '</div>' +
        '<div class="modal-footer" style="padding: 12px 20px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0;">' +
            '<button id="closeBusHistoryFooterBtn" class="btn btn-outline">Close</button>' +
        '</div>' +
    '</div>';
    document.body.appendChild(modal);
    document.getElementById('closeBusHistoryModalBtn').onclick = () => modal.remove();
    document.getElementById('closeBusHistoryFooterBtn').onclick = () => modal.remove();
    document.getElementById('exportBusHistoryPdfBtn').onclick = () => exportBusHistoryToPDFEnhanced(busNo, history, summary, durations);
    document.getElementById('applyHistoryFilterBtn').onclick = () => filterBusHistoryEnhanced(history);
}

function renderBusHistoryTimelineEnhanced(history) {
    if (!history || history.length === 0) return '<div style="text-align: center; padding: 40px;">No history records found for this bus.</div>';
    let html = '<div style="position: relative; padding-left: 30px;">';
    for (let i = 0; i < history.length; i++) {
        const event = history[i];
        const eventDate = formatDateTimeDMY(event.date);
        let iconClass = '', bgColor = '', title = '', detailsHtml = '';
        switch(event.type) {
            case 'ADDED': 
                iconClass = 'fa-plus-circle'; 
                bgColor = '#10b981'; 
                title = 'Bus Added to Fleet'; 
                detailsHtml = '<div><strong>Depot:</strong> ' + escapeHtml(event.details.depot || '-') + '</div><div><strong>Workshop:</strong> ' + escapeHtml(event.details.workshop || '-') + '</div><div><strong>Registration No:</strong> ' + escapeHtml(event.details.regNo || '-') + '</div>'; 
                break;
            case 'TRANSFER': 
                iconClass = 'fa-exchange-alt'; 
                bgColor = '#e67e22'; 
                title = 'Depot Transfer'; 
                detailsHtml = '<div><strong>From:</strong> ' + escapeHtml(event.details.fromDepot || '-') + ' / ' + escapeHtml(event.details.fromWorkshop || '-') + '</div><div><strong>To:</strong> ' + escapeHtml(event.details.toDepot || '-') + ' / ' + escapeHtml(event.details.toWorkshop || '-') + '</div><div><strong>Order No/Ref:</strong> ' + escapeHtml(event.details.orderNo || '-') + '</div><div><strong>Order Date:</strong> ' + (event.details.orderDate ? formatDateToDMY(event.details.orderDate) : '-') + '</div><div><strong>Transferred By:</strong> ' + escapeHtml(event.details.transferredBy || '-') + '</div>'; 
                break;
            case 'CURRENT': 
                iconClass = 'fa-bus'; 
                bgColor = '#3498db'; 
                title = 'Current Status'; 
                detailsHtml = '<div><strong>Current Depot:</strong> ' + escapeHtml(event.details.depot || '-') + '</div><div><strong>Current Workshop:</strong> ' + escapeHtml(event.details.workshop || '-') + '</div><div><strong>District:</strong> ' + escapeHtml(event.details.district || '-') + '</div><div><strong>Order No/Ref:</strong> ' + escapeHtml(event.details.orderNo || '-') + '</div>'; 
                break;
            default: 
                iconClass = 'fa-info-circle'; 
                bgColor = '#6b7280'; 
                title = event.type; 
                detailsHtml = '<div>Unknown event type</div>';
        }
        html += '<div class="timeline-event" data-type="' + event.type + '" data-date="' + event.date + '" style="position: relative; margin-bottom: 25px;">' +
            '<div style="position: absolute; left: -25px; top: 5px; width: 12px; height: 12px; background: ' + bgColor + '; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 0 2px ' + bgColor + ';"></div>' +
            (i !== history.length - 1 ? '<div style="position: absolute; left: -20px; top: 17px; width: 2px; height: calc(100% + 5px); background: #e2e8f0;"></div>' : '') +
            '<div style="background: #f8fafc; border-radius: 12px; padding: 15px; margin-left: 10px; border-left: 4px solid ' + bgColor + ';">' +
                '<div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; margin-bottom: 10px;">' +
                    '<div><i class="fas ' + iconClass + '" style="color: ' + bgColor + '; margin-right: 8px;"></i><strong>' + title + '</strong></div>' +
                    '<span style="font-size: 0.7rem; color: #64748b;"><i class="fas fa-calendar-alt"></i> ' + eventDate + '</span>' +
                '</div>' +
                '<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; font-size: 0.75rem;">' + detailsHtml + '</div>' +
            '</div>' +
        '</div>';
    }
    html += '</div>';
    return html;
}

function filterBusHistoryEnhanced(history) {
    const eventFilter = document.getElementById('historyEventFilter').value;
    const dateFrom = document.getElementById('historyDateFrom').value;
    const dateTo = document.getElementById('historyDateTo').value;
    let filteredHistory = [...history];
    if (eventFilter !== 'all') filteredHistory = filteredHistory.filter(event => event.type === eventFilter);
    if (dateFrom) { const fromDate = new Date(dateFrom); fromDate.setHours(0,0,0,0); filteredHistory = filteredHistory.filter(event => new Date(event.date) >= fromDate); }
    if (dateTo) { const toDate = new Date(dateTo); toDate.setHours(23,59,59,999); filteredHistory = filteredHistory.filter(event => new Date(event.date) <= toDate); }
    const timelineContainer = document.getElementById('busHistoryTimeline');
    if (timelineContainer) timelineContainer.innerHTML = renderBusHistoryTimelineEnhanced(filteredHistory);
}

function exportBusHistoryToPDFEnhanced(busNo, history, summary, durations) {
    if (typeof window.jspdf === 'undefined') { alert("PDF library not ready"); return; }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(18); doc.setTextColor(30,86,49); doc.text("Bus History Report: " + busNo, 14, 20);
    doc.setFontSize(10); doc.setTextColor(100,116,139); doc.text("Generated: " + new Date().toLocaleString(), 14, 30);
    doc.text("Total Transfers: " + summary.totalTransfers + " | Depots Served: " + summary.totalDepotsServed, 14, 38);
    let yOffset = 50;
    if (durations.length > 0) {
        doc.setFontSize(12); doc.setTextColor(30,86,49); doc.text("Stay Duration at Each Depot:", 14, yOffset); yOffset += 8;
        const durationData = durations.map(d => [d.depot, formatDateToDMY(d.fromDate), d.toDate === 'Present' ? 'Present' : formatDateToDMY(d.toDate), d.durationFormatted]);
        if (typeof doc.autoTable === 'function') { doc.autoTable({ head: [['Depot', 'From Date', 'To Date', 'Duration']], body: durationData, startY: yOffset, theme: 'striped', headStyles: { fillColor: [30,86,49] }, margin: { left: 14, right: 14 } }); yOffset = doc.lastAutoTable.finalY + 15; }
    }
    const tableData = history.map(event => [formatDateTimeDMY(event.date), event.type === 'ADDED' ? 'Added' : (event.type === 'TRANSFER' ? 'Transfer' : 'Current'), event.type === 'TRANSFER' ? (event.details.fromDepot || '-') + " → " + (event.details.toDepot || '-') : (event.details.depot || '-'), event.type === 'TRANSFER' ? (event.details.orderNo || '-') : '-']);
    if (typeof doc.autoTable === 'function') { doc.autoTable({ head: [['Date & Time', 'Event Type', 'Details', 'Order No']], body: tableData, startY: yOffset, theme: 'striped', headStyles: { fillColor: [30,86,49] } }); }
    doc.save("bus_history_" + busNo + "_" + new Date().toISOString().slice(0,10) + ".pdf");
    alert("PDF exported successfully!");
}

function showStaleTransferSettings() {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    if (currentUser.role !== 'admin' && currentUser.role !== 'supervisor') { alert("Only Admin and Supervisor can configure this setting"); return; }
    let modal = document.getElementById('staleTransferModal');
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.id = 'staleTransferModal';
    modal.className = 'login-modal';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); display: flex; justify-content: center; align-items: center; z-index: 10000; backdrop-filter: blur(4px);';
    const currentYears = Math.floor(staleTransferThreshold / 365);
    const currentDays = staleTransferThreshold % 365;
    modal.innerHTML = '<div class="modal-card" style="max-width: 450px; width: 90%; background: white; border-radius: 24px; overflow: hidden;">' +
        '<div class="modal-header" style="background: linear-gradient(135deg, #1e5631, #2a6b40); padding: 15px 20px; color: white; display: flex; justify-content: space-between; align-items: center;">' +
            '<h3 style="margin: 0;"><i class="fas fa-bell"></i> Stale Transfer Alert Settings</h3>' +
            '<button class="modal-close" onclick="this.closest(\'.login-modal\').remove()" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button>' +
        '</div>' +
        '<div class="modal-body" style="padding: 20px;">' +
            '<div class="form-group"><label>Alert when bus hasn\'t been transferred for:</label>' +
                '<div style="display: flex; gap: 10px; margin-top: 10px;">' +
                    '<input type="number" id="staleYears" value="' + currentYears + '" min="0" step="1" style="width: 80px; padding: 8px; border: 1px solid #cbd5e1; border-radius: 8px;"> years ' +
                    '<input type="number" id="staleDays" value="' + currentDays + '" min="0" max="364" step="1" style="width: 80px; padding: 8px; border: 1px solid #cbd5e1; border-radius: 8px;"> days' +
                '</div>' +
                '<p style="font-size: 0.7rem; color: #64748b; margin-top: 8px;">Current threshold: ' + formatDuration(staleTransferThreshold) + '</p>' +
            '</div>' +
        '</div>' +
        '<div class="modal-footer" style="padding: 12px 20px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0;">' +
            '<button class="btn btn-outline" onclick="this.closest(\'.login-modal\').remove()">Cancel</button>' +
            '<button class="btn btn-primary" id="saveStaleThresholdBtn">Save Settings</button>' +
        '</div>' +
    '</div>';
    document.body.appendChild(modal);
    document.getElementById('saveStaleThresholdBtn').onclick = () => {
        const years = parseInt(document.getElementById('staleYears').value) || 0;
        const days = parseInt(document.getElementById('staleDays').value) || 0;
        const totalDays = (years * 365) + days;
        if (totalDays < 30) { alert("Threshold must be at least 30 days"); return; }
        saveStaleTransferThreshold(totalDays);
        modal.remove();
        alert("Stale transfer threshold updated to " + formatDuration(totalDays));
    };
}

function addActivityLog(action, details, userId) {
    try {
        let activityLog = JSON.parse(localStorage.getItem("keralaRtcActivityLog") || "[]");
        const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
        activityLog.unshift({ id: Date.now(), timestamp: new Date().toISOString(), action: action, details: details, user: currentUser.username || "system", role: currentUser.role || "system", ip_address: '127.0.0.1' });
        if (activityLog.length > 1000) activityLog = activityLog.slice(0, 1000);
        localStorage.setItem("keralaRtcActivityLog", JSON.stringify(activityLog));
    } catch(e) { console.error("Error adding activity log:", e); }
}

// ==================== EXISTING TRANSFER FUNCTIONS ====================

function loadTransferHistoryFromStorage() {
    const stored = localStorage.getItem("keralaRtcTransferHistory");
    if (stored) { try { return JSON.parse(stored); } catch(e) { return []; } }
    return [];
}

function loadTransferHistory() {
    const stored = localStorage.getItem("keralaRtcTransferHistory");
    if (stored) { try { transferHistory = JSON.parse(stored); } catch(e) { transferHistory = []; } }
    else { transferHistory = []; }
    return transferHistory;
}

function saveTransferHistory() {
    localStorage.setItem("keralaRtcTransferHistory", JSON.stringify(transferHistory));
}

function addTransferRecord(busNo, fromDepot, toDepot, fromWorkshop, toWorkshop, transferredBy, orderNo, orderDate) {
    const record = { id: Date.now(), dateTime: new Date().toISOString(), busNo: busNo, fromDepot: fromDepot, toDepot: toDepot, fromWorkshop: fromWorkshop, toWorkshop: toWorkshop, transferredBy: transferredBy, orderNo: orderNo || null, orderDate: orderDate || null };
    transferHistory.unshift(record);
    saveTransferHistory();
    renderTransferHistory();
    checkStaleTransfers();
    return record;
}

function renderTransferHistory() {
    const tbody = document.getElementById("transferHistoryBody");
    if (!tbody) return;
    if (transferHistory.length === 0) { tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;">No transfer history available</div>'; return; }
    tbody.innerHTML = "";
    transferHistory.slice(0, 100).forEach(record => {
        const row = tbody.insertRow();
        row.insertCell(0).innerText = formatDateTimeDMY(record.dateTime);
        row.insertCell(1).innerText = record.busNo;
        row.insertCell(2).innerText = record.fromDepot;
        row.insertCell(3).innerText = record.toDepot;
        row.insertCell(4).innerText = record.fromWorkshop;
        row.insertCell(5).innerText = record.toWorkshop;
        row.insertCell(6).innerHTML = formatOrderDisplay(record.orderNo, record.orderDate);
        row.insertCell(7).innerText = record.transferredBy;
    });
}

function clearTransferHistory() {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    if (currentUser.role !== "admin") { alert("Only admin can clear transfer history!"); return; }
    if (confirm("⚠️ Delete all transfer history? This action cannot be undone.")) { transferHistory = []; saveTransferHistory(); renderTransferHistory(); alert("Transfer history cleared successfully!"); }
}

function getCurrentUserForHistory() { return JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}"); }

function canViewBusHistory(bus) {
    const currentUser = getCurrentUserForHistory();
    const role = currentUser.role, username = currentUser.username;
    if (role === 'admin' || role === 'supervisor') return true;
    if (role === 'workshopincharge') { const userWorkshop = TRANSFER_WORKSHOP_INCHARGE_MAPPING[username]?.workshop || username + " Workshop"; return bus.workshop === userWorkshop; }
    if (role === 'operator') return bus.depot === username;
    return false;
}

function buildDepotWorkshopDistrictMap() {
    let dataSource = getActiveFleetData();
    if (!dataSource || dataSource.length === 0) return;
    const depotData = new Map();
    dataSource.forEach(bus => {
        const depot = bus.depot;
        if (depot && depot !== "Unknown" && depot !== "" && depot !== "N/A") {
            if (!depotData.has(depot)) depotData.set(depot, { workshopCount: new Map(), districtCount: new Map() });
            const data = depotData.get(depot);
            if (bus.workshop && bus.workshop !== "Unknown" && bus.workshop !== "" && bus.workshop !== "N/A") data.workshopCount.set(bus.workshop, (data.workshopCount.get(bus.workshop) || 0) + 1);
            if (bus.district && bus.district !== "" && bus.district !== "Unknown") data.districtCount.set(bus.district, (data.districtCount.get(bus.district) || 0) + 1);
        }
    });
    depotData.forEach((data, depot) => {
        let mostCommonWorkshop = "", mostCommonDistrict = "";
        let maxWorkshopCount = 0, maxDistrictCount = 0;
        data.workshopCount.forEach((count, workshop) => { if (count > maxWorkshopCount) { maxWorkshopCount = count; mostCommonWorkshop = workshop; } });
        data.districtCount.forEach((count, district) => { if (count > maxDistrictCount) { maxDistrictCount = count; mostCommonDistrict = district; } });
        depotWorkshopDistrictMap.set(depot, { workshop: mostCommonWorkshop, district: mostCommonDistrict });
    });
}

function getWorkshopForDepot(depot) {
    const mapping = depotWorkshopDistrictMap.get(depot);
    if (mapping && mapping.workshop) return mapping.workshop;
    const dataSource = getActiveFleetData();
    const busWithDepot = dataSource.find(b => b.depot === depot && b.workshop && b.workshop !== "Unknown");
    if (busWithDepot && busWithDepot.workshop) return busWithDepot.workshop;
    return depot + " Workshop";
}

function getDistrictForDepot(depot) {
    const mapping = depotWorkshopDistrictMap.get(depot);
    if (mapping && mapping.district) return mapping.district;
    const dataSource = getActiveFleetData();
    const busWithDepot = dataSource.find(b => b.depot === depot && b.district && b.district !== "");
    if (busWithDepot && busWithDepot.district) return busWithDepot.district;
    return "";
}

function populateDropdowns() {
    const dataSource = getActiveFleetData();
    if (!dataSource.length) return;
    const makeTypes = [...new Set(dataSource.map(b => safeStr(b.makeType)).filter(m => m && m !== "Unknown" && m !== "N/A" && m !== ""))].sort();
    const classes = [...new Set(dataSource.map(b => safeStr(b.busClass)).filter(c => c && c !== "Unknown" && c !== ""))].sort();
    const classDetails = [...new Set(dataSource.map(b => safeStr(b.classDetail)).filter(cd => cd && cd !== ""))].sort();
    const depots = [...new Set(dataSource.map(b => safeStr(b.depot)).filter(d => d && d !== "Unknown" && d !== "" && d !== "N/A"))].sort();
    const newMakeType = document.getElementById("newMakeType");
    const newClass = document.getElementById("newClass");
    const newClassDetail = document.getElementById("newClassDetail");
    const newDepot = document.getElementById("newDepot");
    const newWorkshop = document.getElementById("newWorkshop");
    if (newMakeType) newMakeType.innerHTML = '<option value="">Select Make & Type</option>' + makeTypes.map(m => '<option value="' + escapeHtml(m) + '">' + escapeHtml(m) + '</option>').join('');
    if (newClass) newClass.innerHTML = '<option value="">Select Class</option>' + classes.map(c => '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + '</option>').join('');
    if (newClassDetail) newClassDetail.innerHTML = '<option value="">Select Class Detail</option>' + classDetails.map(cd => '<option value="' + escapeHtml(cd) + '">' + escapeHtml(cd) + '</option>').join('');
    if (newDepot) newDepot.innerHTML = '<option value="">Select Depot</option>' + depots.map(d => '<option value="' + escapeHtml(d) + '">' + escapeHtml(d) + '</option>').join('');
    const transferDepot = document.getElementById("transferDepot");
    if (transferDepot) transferDepot.innerHTML = '<option value="">Select Depot</option>' + depots.map(d => '<option value="' + escapeHtml(d) + '">' + escapeHtml(d) + '</option>').join('');
    const editMakeType = document.getElementById("editMakeType");
    const editClass = document.getElementById("editClass");
    const editClassDetail = document.getElementById("editClassDetail");
    const editDepot = document.getElementById("editDepot");
    const editWorkshop = document.getElementById("editWorkshop");
    if (editMakeType) editMakeType.innerHTML = '<option value="">Select Make & Type</option>' + makeTypes.map(m => '<option value="' + escapeHtml(m) + '">' + escapeHtml(m) + '</option>').join('');
    if (editClass) editClass.innerHTML = '<option value="">Select Class</option>' + classes.map(c => '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + '</option>').join('');
    if (editClassDetail) editClassDetail.innerHTML = '<option value="">Select Class Detail</option>' + classDetails.map(cd => '<option value="' + escapeHtml(cd) + '">' + escapeHtml(cd) + '</option>').join('');
    if (editDepot) editDepot.innerHTML = '<option value="">Select Depot</option>' + depots.map(d => '<option value="' + escapeHtml(d) + '">' + escapeHtml(d) + '</option>').join('');
    if (newDepot) newDepot.onchange = function() { updateWorkshopAndDistrict(this.value, newWorkshop, "newDistrict"); };
    if (editDepot) editDepot.onchange = function() { updateWorkshopAndDistrict(this.value, editWorkshop, "editDistrict"); };
}

function updateWorkshopAndDistrict(depot, workshopSelect, districtId) {
    const dataSource = getActiveFleetData();
    const workshopSelectElem = typeof workshopSelect === 'string' ? document.getElementById(workshopSelect) : workshopSelect;
    const districtInput = document.getElementById(districtId);
    if (!depot) { if (workshopSelectElem) workshopSelectElem.innerHTML = '<option value="">Select Workshop</option>'; if (districtInput) districtInput.value = ""; return; }
    const workshopsForDepot = [...new Set(dataSource.filter(b => b.depot === depot).map(b => b.workshop).filter(w => w && w !== "Unknown" && w !== ""))].sort();
    if (workshopSelectElem) workshopSelectElem.innerHTML = '<option value="">Select Workshop</option>' + workshopsForDepot.map(w => '<option value="' + escapeHtml(w) + '">' + escapeHtml(w) + '</option>').join('');
    const district = getDistrictForDepot(depot);
    if (districtInput && district) districtInput.value = district;
}

function setupBusSearch() {
    const searchInput = document.getElementById("busSearchInput");
    const resultsContainer = document.getElementById("busSearchResults");
    if (!searchInput) return;
    searchInput.addEventListener("input", function() {
        const searchTerm = this.value.toLowerCase().trim();
        if (searchTerm.length < 2) { resultsContainer.classList.remove("show"); return; }
        const dataSource = getActiveFleetData();
        const matches = dataSource.filter(bus => bus.busNo && String(bus.busNo).toLowerCase().includes(searchTerm)).slice(0, 10);
        if (matches.length === 0) { resultsContainer.innerHTML = '<div class="search-result-item">No buses found</div>'; resultsContainer.classList.add("show"); return; }
        resultsContainer.innerHTML = matches.map(bus => '<div class="search-result-item" data-busno="' + escapeHtml(String(bus.busNo)) + '"><span class="bus-no" style="font-weight:bold;">' + escapeHtml(String(bus.busNo)) + '</span><span class="reg-no" style="display:block; font-size:0.7rem; color:#666;">' + escapeHtml(String(bus.regNo || '')) + '</span><span class="order-info" style="font-size: 0.65rem; color: #e67e22; display: block;">' + formatOrderDisplay(bus.orderNo, bus.orderDate) + '</span></div>').join('');
        resultsContainer.classList.add("show");
        resultsContainer.querySelectorAll('.search-result-item').forEach(item => { item.addEventListener('click', () => { const busNo = item.getAttribute('data-busno'); searchInput.value = busNo; resultsContainer.classList.remove("show"); selectBusForTransfer(busNo); }); });
    });
    document.addEventListener('click', (e) => { if (!searchInput.contains(e.target) && !resultsContainer.contains(e.target)) resultsContainer.classList.remove("show"); });
}

// FIXED: calculateAgeFromRegDate function - properly handles dates
function calculateAgeFromRegDate(regDate) {
    if (!regDate) return null;
    
    try {
        // First format the date to DD/MM/YYYY
        let formattedDate = formatDateToDMY(regDate);
        if (!formattedDate || formattedDate === "" || formattedDate === "-") return null;
        
        // Parse DD/MM/YYYY format
        let parts = formattedDate.split('/');
        if (parts.length === 3) {
            let day = parseInt(parts[0], 10);
            let month = parseInt(parts[1], 10) - 1; // Month is 0-indexed in JS
            let year = parseInt(parts[2], 10);
            
            // Validate the parsed values
            if (isNaN(day) || isNaN(month) || isNaN(year)) return null;
            if (year < 1900 || year > 2100) return null;
            
            let birthDate = new Date(year, month, day);
            
            if (!isNaN(birthDate.getTime())) {
                const today = new Date();
                let age = (today - birthDate) / (1000 * 60 * 60 * 24 * 365.25);
                return age > 0 ? age : 0;
            }
        }
        
        return null;
    } catch(e) {
        console.error("Age calculation error:", e, regDate);
        return null;
    }
}

// FIXED: selectBusForTransfer function - properly formats registration date
function selectBusForTransfer(busNo) {
    const dataSource = getActiveFleetData();
    const bus = dataSource.find(b => String(b.busNo) === busNo);
    if (!bus) return;
    selectedBusForTransfer = bus;
    
    // Calculate age using the improved function
    const age = calculateAgeFromRegDate(bus.registrationDate);
    const formattedRegDate = formatDateToDMY(bus.registrationDate);
    
    document.getElementById("detailBusNo").innerText = safeStr(bus.busNo) || "-";
    document.getElementById("detailRegNo").innerText = safeStr(bus.regNo) || "-";
    document.getElementById("detailRegDate").innerText = formattedRegDate || "-";
    document.getElementById("detailAge").innerText = (age !== null && !isNaN(age)) ? age.toFixed(2) + " yrs" : "-";
    document.getElementById("detailMakeType").innerText = safeStr(bus.makeType) || "-";
    document.getElementById("detailClass").innerText = safeStr(bus.busClass) || "-";
    document.getElementById("detailClassDetail").innerText = safeStr(bus.classDetail) || "-";
    document.getElementById("detailCurrentDepot").innerText = safeStr(bus.depot) || "-";
    document.getElementById("detailCurrentWorkshop").innerText = safeStr(bus.workshop) || "-";
    document.getElementById("detailDistrict").innerText = safeStr(bus.district) || "-";
    document.getElementById("detailEngineNo").innerText = safeStr(bus.engineNo) || "-";
    document.getElementById("detailChassisNo").innerText = safeStr(bus.chassisNo) || "-";
    document.getElementById("detailOrderNo").innerHTML = formatOrderDisplay(bus.orderNo, bus.orderDate);
    document.getElementById("selectedBusDetails").style.display = "block";
    document.getElementById("transferOptions").style.display = "block";
    
    const transferDepot = document.getElementById("transferDepot");
    const transferWorkshop = document.getElementById("transferWorkshop");
    const transferOrderNo = document.getElementById("transferOrderNo");
    const transferOrderDate = document.getElementById("transferOrderDate");
    const confirmBtn = document.getElementById("confirmTransferBtn");
    
    if (transferDepot) transferDepot.value = "";
    if (transferWorkshop) transferWorkshop.innerHTML = '<option value="">Select Workshop</option>';
    if (transferOrderNo) transferOrderNo.value = "";
    if (transferOrderDate) transferOrderDate.value = "";
    if (confirmBtn) confirmBtn.disabled = true;
    
    if (transferDepot) {
        transferDepot.onchange = () => {
            if (transferDepot.value) {
                const selectedDepot = transferDepot.value;
                const autoWorkshop = getWorkshopForDepot(selectedDepot);
                const workshopsForDepot = [...new Set(getActiveFleetData().filter(b => b.depot === selectedDepot).map(b => b.workshop).filter(w => w && w !== "Unknown"))].sort();
                if (transferWorkshop) { 
                    transferWorkshop.innerHTML = '<option value="">Select Workshop</option>' + workshopsForDepot.map(w => '<option value="' + escapeHtml(w) + '">' + escapeHtml(w) + '</option>').join(''); 
                    if (autoWorkshop && autoWorkshop !== "Unknown") transferWorkshop.value = autoWorkshop; 
                }
                if (transferWorkshop && transferWorkshop.value) confirmBtn.disabled = false; 
                else confirmBtn.disabled = true;
            } else confirmBtn.disabled = true;
        };
    }
    
    if (transferWorkshop) { 
        transferWorkshop.onchange = () => { 
            if (transferDepot && transferDepot.value && transferWorkshop.value) confirmBtn.disabled = false; 
            else confirmBtn.disabled = true; 
        }; 
    }
}

function confirmTransfer() {
    if (!selectedBusForTransfer) { alert("Please select a bus first."); return; }
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    const isAdmin = currentUser.role === "admin";
    const isSupervisor = currentUser.role === "supervisor";
    if (!isAdmin && !isSupervisor) { alert("Only Admin and Supervisor can perform bus transfers!"); return; }
    const newDepot = document.getElementById("transferDepot").value;
    let newWorkshop = document.getElementById("transferWorkshop").value;
    const orderNo = document.getElementById("transferOrderNo").value.trim() || null;
    let orderDate = document.getElementById("transferOrderDate").value || null;
    if (!newDepot) { alert("Please select a depot for transfer."); return; }
    if (orderDate) { const dateRegex = /^\d{4}-\d{2}-\d{2}$/; if (!dateRegex.test(orderDate)) { alert("Please enter a valid date in YYYY-MM-DD format for Order Date."); return; } }
    if (!newWorkshop) { newWorkshop = getWorkshopForDepot(newDepot); if (!newWorkshop || newWorkshop === "Unknown") { alert("Please select a workshop for the new depot."); return; } }
    const oldDepot = selectedBusForTransfer.depot;
    const oldWorkshop = selectedBusForTransfer.workshop;
    if (oldDepot === newDepot && oldWorkshop === newWorkshop) { alert("Bus is already at the selected depot and workshop. No changes made."); return; }
    const newDistrict = getDistrictForDepot(newDepot);
    const message = "Confirm Transfer:\n\nBus No: " + selectedBusForTransfer.busNo + "\nFrom: " + oldDepot + " / " + oldWorkshop + "\nTo: " + newDepot + " / " + newWorkshop + "\nNew District: " + (newDistrict || "Auto-detected") + "\nOrder No/Ref: " + (orderNo || "Not provided") + "\n\nProceed with transfer?";
    if (confirm(message)) {
        selectedBusForTransfer.depot = newDepot;
        selectedBusForTransfer.workshop = newWorkshop;
        if (newDistrict) selectedBusForTransfer.district = newDistrict;
        if (orderNo || orderDate) { selectedBusForTransfer.orderNo = orderNo; selectedBusForTransfer.orderDate = orderDate; }
        let fleetDataArray = getActiveFleetData();
        const busIndex = fleetDataArray.findIndex(b => String(b.busNo) === selectedBusForTransfer.busNo);
        if (busIndex !== -1) fleetDataArray[busIndex] = { ...selectedBusForTransfer };
        saveActiveFleetData(fleetDataArray);
        addTransferRecord(selectedBusForTransfer.busNo, oldDepot, newDepot, oldWorkshop, newWorkshop, currentUser.username || "system", orderNo, orderDate);
        renderTransferHistory();
        
        // Update displayed details
        document.getElementById("detailCurrentDepot").innerText = newDepot;
        document.getElementById("detailCurrentWorkshop").innerText = newWorkshop;
        if (newDistrict) document.getElementById("detailDistrict").innerText = newDistrict;
        document.getElementById("detailOrderNo").innerHTML = formatOrderDisplay(orderNo, orderDate);
        
        if (typeof refreshDashboard === 'function') refreshDashboard();
        if (window.buslist) setTimeout(() => { if (typeof window.buslist.updateFilters === 'function') window.buslist.updateFilters(); if (typeof window.buslist.hardRefresh === 'function') window.buslist.hardRefresh(); else if (typeof window.buslist.refresh === 'function') window.buslist.refresh(); }, 300);
        if (window.auth && window.auth.addActivityLog) window.auth.addActivityLog("BUS_TRANSFER", "Bus " + selectedBusForTransfer.busNo + " transferred from " + oldDepot + "/" + oldWorkshop + " to " + newDepot + "/" + newWorkshop + ". Order: " + (orderNo || "None"), currentUser.id);
        alert("✅ Transfer successful!\nBus " + selectedBusForTransfer.busNo + " moved to " + newDepot + " / " + newWorkshop + "\nDistrict: " + (newDistrict || "Auto-detected"));
        const confirmBtn = document.getElementById("confirmTransferBtn");
        if (confirmBtn) confirmBtn.disabled = true;
        setTimeout(() => { buildDepotWorkshopDistrictMap(); populateDropdowns(); }, 100);
        checkStaleTransfers();
    }
}

function cancelTransfer() {
    selectedBusForTransfer = null;
    const selectedBusDetails = document.getElementById("selectedBusDetails");
    const transferOptions = document.getElementById("transferOptions");
    const busSearchInput = document.getElementById("busSearchInput");
    if (selectedBusDetails) selectedBusDetails.style.display = "none";
    if (transferOptions) transferOptions.style.display = "none";
    if (busSearchInput) busSearchInput.value = "";
    const transferDepot = document.getElementById("transferDepot");
    const transferWorkshop = document.getElementById("transferWorkshop");
    const transferOrderNo = document.getElementById("transferOrderNo");
    const transferOrderDate = document.getElementById("transferOrderDate");
    if (transferDepot) transferDepot.value = "";
    if (transferWorkshop) transferWorkshop.innerHTML = '<option value="">Select Workshop</option>';
    if (transferOrderNo) transferOrderNo.value = "";
    if (transferOrderDate) transferOrderDate.value = "";
    const confirmBtn = document.getElementById("confirmTransferBtn");
    if (confirmBtn) confirmBtn.disabled = true;
    const uploadMsg = document.getElementById("uploadMsg");
    if (uploadMsg) { uploadMsg.innerHTML = "<span class='success' style='color:#10b981;'>Transfer cancelled. You can select another bus.</span>"; setTimeout(() => { if (uploadMsg.innerHTML.includes('Transfer cancelled')) uploadMsg.innerHTML = ''; }, 3000); }
}

function addNewBus() {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    const isAdmin = currentUser.role === "admin";
    const isSupervisor = currentUser.role === "supervisor";
    if (!isAdmin && !isSupervisor) { alert("Only Admin and Supervisor can add new buses!"); return; }
    const busNo = document.getElementById("newBusNo").value.trim();
    const regNo = document.getElementById("newRegNo").value.trim();
    let regDateStr = document.getElementById("newRegDate").value;
    const makeType = document.getElementById("newMakeType").value;
    const busClass = document.getElementById("newClass").value;
    const classDetail = document.getElementById("newClassDetail").value;
    const depot = document.getElementById("newDepot").value;
    let workshop = document.getElementById("newWorkshop").value;
    const engineNo = document.getElementById("newEngineNo").value.trim();
    const chassisNo = document.getElementById("newChassisNo").value.trim();
    const orderNo = document.getElementById("newOrderNo").value.trim() || null;
    let orderDate = document.getElementById("newOrderDate").value || null;
    if (!busNo || !regNo || !regDateStr || !makeType || !busClass || !depot) { showAddBusMessage("Please fill all required fields (*)", "error"); return; }
    if (orderDate) { const dateRegex = /^\d{4}-\d{2}-\d{2}$/; if (!dateRegex.test(orderDate)) { showAddBusMessage("Please enter a valid date in YYYY-MM-DD format for Order Date.", "error"); return; } }
    let fleetDataArray = getActiveFleetData();
    if (fleetDataArray.some(b => String(b.busNo) === busNo)) { showAddBusMessage("Bus number \"" + busNo + "\" already exists!", "error"); return; }
    if (fleetDataArray.some(b => String(b.regNo) === regNo)) { showAddBusMessage("Registration number \"" + regNo + "\" already exists!", "error"); return; }
    if (!workshop) workshop = getWorkshopForDepot(depot);
    const district = getDistrictForDepot(depot);
    const newBus = { busNo, regNo, registrationDate: regDateStr, makeType, busClass, classDetail: classDetail || "", depot, workshop: workshop || "Unknown", district: district || "", engineNo: engineNo || "", chassisNo: chassisNo || "", orderNo, orderDate };
    fleetDataArray.push(newBus);
    saveActiveFleetData(fleetDataArray);
    if (typeof refreshDashboard === 'function') refreshDashboard();
    if (window.buslist) setTimeout(() => { if (typeof window.buslist.updateFilters === 'function') window.buslist.updateFilters(); if (typeof window.buslist.hardRefresh === 'function') window.buslist.hardRefresh(); else if (typeof window.buslist.refresh === 'function') window.buslist.refresh(); }, 300);
    populateDropdowns();
    buildDepotWorkshopDistrictMap();
    resetAddBusForm();
    showAddBusMessage("✅ Bus " + busNo + " added successfully! District: " + (district || "Auto-detected"), "success");
    if (window.auth && window.auth.addActivityLog) window.auth.addActivityLog("BUS_ADD", "New bus " + busNo + " added to " + depot + ". Order: " + (orderNo || "None"), currentUser.id);
}

function resetAddBusForm() {
    document.getElementById("newBusNo").value = "";
    document.getElementById("newRegNo").value = "";
    document.getElementById("newRegDate").value = "";
    document.getElementById("newMakeType").value = "";
    document.getElementById("newClass").value = "";
    document.getElementById("newClassDetail").value = "";
    document.getElementById("newDepot").value = "";
    const newWorkshop = document.getElementById("newWorkshop");
    if (newWorkshop) newWorkshop.innerHTML = '<option value="">Select Workshop</option>';
    document.getElementById("newDistrict").value = "";
    document.getElementById("newEngineNo").value = "";
    document.getElementById("newChassisNo").value = "";
    document.getElementById("newOrderNo").value = "";
    document.getElementById("newOrderDate").value = "";
    const msgDiv = document.getElementById("addBusMessage");
    if (msgDiv) msgDiv.style.display = "none";
}

function showAddBusMessage(message, type) {
    const msgDiv = document.getElementById("addBusMessage");
    if (!msgDiv) return;
    msgDiv.textContent = message;
    msgDiv.className = "form-message " + type;
    msgDiv.style.cssText = "display: block; padding: 10px; border-radius: 8px; margin-top: 15px; " + (type === 'error' ? 'background: #fee2e2; color: #dc2626;' : 'background: #d1fae5; color: #10b981;');
    setTimeout(() => { msgDiv.style.display = "none"; }, 5000);
}

function setupEditBusSearch() {
    const searchInput = document.getElementById("editBusSearchInput");
    const resultsContainer = document.getElementById("editBusSearchResults");
    if (!searchInput) return;
    searchInput.addEventListener("input", function() {
        const searchTerm = this.value.toLowerCase().trim();
        if (searchTerm.length < 2) { resultsContainer.classList.remove("show"); const editContainer = document.getElementById("editBusFormContainer"); if (editContainer) editContainer.style.display = "none"; return; }
        const dataSource = getActiveFleetData();
        const matches = dataSource.filter(bus => bus.busNo && String(bus.busNo).toLowerCase().includes(searchTerm)).slice(0, 10);
        if (matches.length === 0) { resultsContainer.innerHTML = '<div class="search-result-item">No buses found</div>'; resultsContainer.classList.add("show"); return; }
        resultsContainer.innerHTML = matches.map(bus => '<div class="search-result-item" data-busno="' + escapeHtml(String(bus.busNo)) + '"><span class="bus-no" style="font-weight:bold;">' + escapeHtml(String(bus.busNo)) + '</span><span class="reg-no" style="display:block; font-size:0.7rem; color:#666;">' + escapeHtml(String(bus.regNo || '')) + '</span></div>').join('');
        resultsContainer.classList.add("show");
        resultsContainer.querySelectorAll('.search-result-item').forEach(item => { item.addEventListener('click', () => { const busNo = item.getAttribute('data-busno'); searchInput.value = busNo; resultsContainer.classList.remove("show"); loadBusForEdit(busNo); }); });
    });
    document.addEventListener('click', (e) => { if (!searchInput.contains(e.target) && !resultsContainer.contains(e.target)) resultsContainer.classList.remove("show"); });
}

function loadBusForEdit(busNo) {
    const dataSource = getActiveFleetData();
    const bus = dataSource.find(b => String(b.busNo) === busNo);
    if (!bus) return;
    selectedBusForEdit = bus;
    let regDateForInput = "";
    if (bus.registrationDate) {
        try {
            let date = parseToDateObject(bus.registrationDate);
            if (date) {
                let year = date.getFullYear();
                let month = (date.getMonth() + 1).toString().padStart(2, '0');
                let day = date.getDate().toString().padStart(2, '0');
                regDateForInput = year + "-" + month + "-" + day;
            }
        } catch(e) { regDateForInput = ""; }
    }
    document.getElementById("editBusNo").value = safeStr(bus.busNo);
    document.getElementById("editRegNo").value = safeStr(bus.regNo);
    document.getElementById("editRegDate").value = regDateForInput;
    document.getElementById("editMakeType").value = bus.makeType || "";
    document.getElementById("editClass").value = bus.busClass || "";
    document.getElementById("editClassDetail").value = bus.classDetail || "";
    document.getElementById("editDepot").value = bus.depot || "";
    document.getElementById("editWorkshop").value = bus.workshop || "";
    document.getElementById("editDistrict").value = bus.district || "";
    document.getElementById("editEngineNo").value = safeStr(bus.engineNo);
    document.getElementById("editChassisNo").value = safeStr(bus.chassisNo);
    document.getElementById("editOrderNo").value = bus.orderNo || "";
    document.getElementById("editOrderDate").value = bus.orderDate || "";
    updateWorkshopForEdit(bus.depot);
    const editContainer = document.getElementById("editBusFormContainer");
    if (editContainer) editContainer.style.display = "block";
}

function updateWorkshopForEdit(depot) {
    const editWorkshop = document.getElementById("editWorkshop");
    if (!editWorkshop) return;
    if (!depot) { editWorkshop.innerHTML = '<option value="">Select Workshop</option>'; return; }
    const dataSource = getActiveFleetData();
    const workshopsForDepot = [...new Set(dataSource.filter(b => b.depot === depot).map(b => b.workshop).filter(w => w && w !== "Unknown"))].sort();
    editWorkshop.innerHTML = '<option value="">Select Workshop</option>' + workshopsForDepot.map(w => '<option value="' + escapeHtml(w) + '">' + escapeHtml(w) + '</option>').join('');
    if (selectedBusForEdit && selectedBusForEdit.workshop) editWorkshop.value = selectedBusForEdit.workshop;
}

function saveBusEdit() {
    if (!selectedBusForEdit) { alert("No bus selected for editing."); return; }
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    const isAdmin = currentUser.role === "admin";
    const isSupervisor = currentUser.role === "supervisor";
    if (!isAdmin && !isSupervisor) { alert("Only Admin and Supervisor can edit bus details!"); return; }
    const busNo = document.getElementById("editBusNo").value.trim();
    const regNo = document.getElementById("editRegNo").value.trim();
    let regDate = document.getElementById("editRegDate").value;
    const makeType = document.getElementById("editMakeType").value;
    const busClass = document.getElementById("editClass").value;
    const classDetail = document.getElementById("editClassDetail").value;
    const depot = document.getElementById("editDepot").value;
    let workshop = document.getElementById("editWorkshop").value;
    const engineNo = document.getElementById("editEngineNo").value.trim();
    const chassisNo = document.getElementById("editChassisNo").value.trim();
    const orderNo = document.getElementById("editOrderNo").value.trim() || null;
    let orderDate = document.getElementById("editOrderDate").value || null;
    if (!busNo || !regNo || !regDate || !makeType || !busClass || !depot) { showEditBusMessage("Please fill all required fields (*)", "error"); return; }
    if (orderDate) { const dateRegex = /^\d{4}-\d{2}-\d{2}$/; if (!dateRegex.test(orderDate)) { showEditBusMessage("Please enter a valid date in YYYY-MM-DD format for Order Date.", "error"); return; } }
    let fleetDataArray = getActiveFleetData();
    if (busNo !== selectedBusForEdit.busNo && fleetDataArray.some(b => String(b.busNo) === busNo)) { showEditBusMessage("Bus number \"" + busNo + "\" already exists!", "error"); return; }
    if (regNo !== selectedBusForEdit.regNo && fleetDataArray.some(b => String(b.regNo) === regNo)) { showEditBusMessage("Registration number \"" + regNo + "\" already exists!", "error"); return; }
    if (depot !== selectedBusForEdit.depot && !workshop) workshop = getWorkshopForDepot(depot);
    let district = document.getElementById("editDistrict").value;
    if (depot !== selectedBusForEdit.depot) district = getDistrictForDepot(depot);
    selectedBusForEdit.busNo = busNo;
    selectedBusForEdit.regNo = regNo;
    selectedBusForEdit.registrationDate = regDate;
    selectedBusForEdit.makeType = makeType;
    selectedBusForEdit.busClass = busClass;
    selectedBusForEdit.classDetail = classDetail;
    selectedBusForEdit.depot = depot;
    selectedBusForEdit.workshop = workshop || "Unknown";
    selectedBusForEdit.district = district || "";
    selectedBusForEdit.engineNo = engineNo;
    selectedBusForEdit.chassisNo = chassisNo;
    selectedBusForEdit.orderNo = orderNo;
    selectedBusForEdit.orderDate = orderDate;
    const busIndex = fleetDataArray.findIndex(b => String(b.busNo) === selectedBusForEdit.busNo);
    if (busIndex !== -1) fleetDataArray[busIndex] = { ...selectedBusForEdit };
    saveActiveFleetData(fleetDataArray);
    if (typeof refreshDashboard === 'function') refreshDashboard();
    if (window.buslist) setTimeout(() => { if (typeof window.buslist.updateFilters === 'function') window.buslist.updateFilters(); if (typeof window.buslist.hardRefresh === 'function') window.buslist.hardRefresh(); else if (typeof window.buslist.refresh === 'function') window.buslist.refresh(); }, 300);
    populateDropdowns();
    buildDepotWorkshopDistrictMap();
    document.getElementById("editBusSearchInput").value = "";
    const editContainer = document.getElementById("editBusFormContainer");
    if (editContainer) editContainer.style.display = "none";
    selectedBusForEdit = null;
    showEditBusMessage("✅ Bus " + busNo + " updated successfully!", "success");
    if (window.auth && window.auth.addActivityLog) window.auth.addActivityLog("BUS_EDIT", "Bus " + busNo + " details edited. Order: " + (orderNo || "None"), currentUser.id);
    setTimeout(() => { const msgDiv = document.getElementById("editBusMessage"); if (msgDiv) msgDiv.style.display = "none"; }, 3000);
}

function cancelEdit() {
    document.getElementById("editBusSearchInput").value = "";
    const editContainer = document.getElementById("editBusFormContainer");
    if (editContainer) editContainer.style.display = "none";
    selectedBusForEdit = null;
    const msgDiv = document.getElementById("editBusMessage");
    if (msgDiv) msgDiv.style.display = "none";
}

function showEditBusMessage(message, type) {
    const msgDiv = document.getElementById("editBusMessage");
    if (!msgDiv) return;
    msgDiv.textContent = message;
    msgDiv.style.cssText = "display: block; padding: 10px; border-radius: 8px; margin-top: 15px; " + (type === 'error' ? 'background: #fee2e2; color: #dc2626;' : 'background: #d1fae5; color: #10b981;');
    setTimeout(() => { if (msgDiv) msgDiv.style.display = "none"; }, 5000);
}

function addTransferPatternButton() {
    const analyticsSection = document.querySelector('.analytics-section .section-title');
    if (!analyticsSection || document.getElementById('transferPatternBtn')) return;
    const patternBtn = document.createElement('button');
    patternBtn.id = 'transferPatternBtn';
    patternBtn.className = 'btn btn-sm btn-outline';
    patternBtn.innerHTML = '<i class="fas fa-chart-pie"></i> Transfer Patterns';
    patternBtn.style.marginLeft = '10px';
    patternBtn.onclick = showTransferPatternAnalytics;
    analyticsSection.appendChild(patternBtn);
    const compareBtn = document.createElement('button');
    compareBtn.id = 'compareBusesBtn';
    compareBtn.className = 'btn btn-sm btn-outline';
    compareBtn.innerHTML = '<i class="fas fa-chart-line"></i> Compare Buses';
    compareBtn.style.marginLeft = '10px';
    compareBtn.onclick = openCompareBusesModal;
    analyticsSection.appendChild(compareBtn);
    const bulkExportBtn = document.createElement('button');
    bulkExportBtn.id = 'bulkExportBtn';
    bulkExportBtn.className = 'btn btn-sm btn-outline';
    bulkExportBtn.innerHTML = '<i class="fas fa-download"></i> Bulk Export';
    bulkExportBtn.style.marginLeft = '10px';
    bulkExportBtn.onclick = openBulkExportModal;
    analyticsSection.appendChild(bulkExportBtn);
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    if (currentUser.role === 'admin' || currentUser.role === 'supervisor') {
        const staleBtn = document.createElement('button');
        staleBtn.id = 'staleTransferSettingsBtn';
        staleBtn.className = 'btn btn-sm btn-outline';
        staleBtn.innerHTML = '<i class="fas fa-bell"></i> Stale Alert Settings';
        staleBtn.style.marginLeft = '10px';
        staleBtn.onclick = showStaleTransferSettings;
        analyticsSection.appendChild(staleBtn);
    }
}

function addScrappedBusesSectionTile() {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    if (currentUser.role !== 'admin' && currentUser.role !== 'supervisor') return;
    const sectionTiles = document.getElementById('sectionTiles');
    if (!sectionTiles || document.getElementById('scrappedTile')) return;
    const scrappedTile = document.createElement('div');
    scrappedTile.id = 'scrappedTile';
    scrappedTile.className = 'section-tile';
    scrappedTile.setAttribute('data-section', 'scrapped');
    scrappedTile.innerHTML = '<div class="section-tile-icon"><i class="fas fa-trash-alt"></i></div>' +
        '<div class="section-tile-content">' +
            '<h3>Scrapped Buses</h3>' +
            '<p>View, edit, restore and bulk import scrapped buses (Reference Only)</p>' +
        '</div>';
    sectionTiles.appendChild(scrappedTile);
    scrappedTile.addEventListener('click', () => {
        // Remove active class from all tiles and hide all sections
        document.querySelectorAll('.section-tile').forEach(t => t.classList.remove('active'));
        scrappedTile.classList.add('active');
        document.querySelectorAll('.section-content').forEach(s => s.style.display = 'none');
        
        let scrappedSection = document.getElementById('scrappedSection');
        if (!scrappedSection) {
            scrappedSection = document.createElement('div');
            scrappedSection.id = 'scrappedSection';
            scrappedSection.className = 'section-content';
            scrappedSection.style.display = 'block';
            scrappedSection.innerHTML = '<div class="user-management-container">' +
                '<div class="user-header">' +
                    '<h2><i class="fas fa-trash-alt"></i> Scrapped Buses Management <span style="font-size: 0.7rem; background: #fef3c7; padding: 2px 8px; border-radius: 20px; margin-left: 10px;">Reference Records</span></h2>' +
                    '<div class="user-header-actions">' +
                        '<div class="search-wrapper" style="display: inline-block; width: 250px; margin-right: 10px;">' +
                            '<i class="fas fa-search search-icon"></i>' +
                            '<input type="text" id="scrappedSearchInput" placeholder="Search by Bus No, Agenda No, Reason..." style="padding: 8px 12px 8px 35px; border-radius: 8px; border: 1px solid #cbd5e1; width: 100%;">' +
                        '</div>' +
                        '<button class="btn btn-sm btn-outline" id="refreshScrappedBtn"><i class="fas fa-sync-alt"></i> Refresh</button>' +
                        '<button class="btn btn-sm btn-excel" id="exportScrappedExcelBtn"><i class="fas fa-file-excel"></i> Export to Excel</button>' +
                        '<button class="btn btn-sm btn-pdf" id="exportScrappedPdfBtn"><i class="fas fa-file-pdf"></i> Export to PDF</button>' +
                        (currentUser.role === 'admin' ? '<button class="btn btn-sm btn-primary" id="bulkScrapImportBtn"><i class="fas fa-file-import"></i> Bulk Import (Reference Only)</button>' : '') +
                        (currentUser.role === 'admin' ? '<button class="btn btn-sm btn-danger" id="clearAllScrapBtn" style="background: #dc2626; color: white;"><i class="fas fa-trash-alt"></i> Clear All Scrap Records</button>' : '') +
                    '</div>' +
                '</div>' +
                '<div class="info-message" style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 10px; margin-bottom: 15px; border-radius: 8px;">' +
                    '<i class="fas fa-info-circle"></i> <strong>Note:</strong> These are reference records only. Buses shown here may still be active in the master fleet and will appear in Bus List and Transfer sections.' +
                '</div>' +
                '<div class="table-card">' +
                    '<div class="section-title"><i class="fas fa-trash-alt"></i> Scrapped Buses List (Reference)</div>' +
                    '<div class="table-wrapper">' +
                        '<table id="scrappedBusesTable">' +
                            '<thead>' +
                                '<tr>' +
                                    '<th>Sl No</th>' +
                                    '<th>Bus No</th>' +
                                    '<th>Class</th>' +
                                    '<th>Make & Type</th>' +
                                    '<th>Reg Date</th>' +
                                    '<th>Depot</th>' +
                                    '<th>Workshop</th>' +
                                    '<th>Agenda Item No</th>' +
                                    '<th>Total KM</th>' +
                                    '<th>Scrapped Date</th>' +
                                    '<th>Scrapped By</th>' +
                                    '<th>Actions</th>' +
                                '</td>' +
                            '</thead>' +
                            '<tbody id="scrappedBusesTableBody"><table><td colspan="12">Loading...</div> </tbody>' +
                        '</table>' +
                    '</div>' +
                '</div>' +
            '</div>';
            document.querySelector('.app-container').appendChild(scrappedSection);
            
            const searchInput = document.getElementById('scrappedSearchInput');
            if (searchInput) {
                searchInput.addEventListener('keyup', () => {
                    renderScrappedBusesTable();
                });
            }
            
            const refreshBtn = document.getElementById('refreshScrappedBtn');
            if (refreshBtn) {
                refreshBtn.onclick = () => renderScrappedBusesTable();
            }
            
            const exportExcelBtn = document.getElementById('exportScrappedExcelBtn');
            if (exportExcelBtn) {
                exportExcelBtn.onclick = () => exportScrappedToExcel();
            }
            
            const exportPdfBtn = document.getElementById('exportScrappedPdfBtn');
            if (exportPdfBtn) {
                exportPdfBtn.onclick = () => exportScrappedToPDF();
            }
            
            if (currentUser.role === 'admin') {
                const bulkImportBtn = document.getElementById('bulkScrapImportBtn');
                if (bulkImportBtn) {
                    bulkImportBtn.onclick = showBulkScrapImportModal;
                }
                
                const clearAllScrapBtn = document.getElementById('clearAllScrapBtn');
                if (clearAllScrapBtn) {
                    clearAllScrapBtn.onclick = clearAllScrapRecords;
                }
            }
        } else {
            scrappedSection.style.display = 'block';
            renderScrappedBusesTable();
            
            if (currentUser.role === 'admin') {
                const clearAllScrapBtn = document.getElementById('clearAllScrapBtn');
                if (clearAllScrapBtn) {
                    const newClearBtn = clearAllScrapBtn.cloneNode(true);
                    clearAllScrapBtn.parentNode.replaceChild(newClearBtn, clearAllScrapBtn);
                    newClearBtn.onclick = clearAllScrapRecords;
                }
            }
        }
        renderScrappedBusesTable();
    });
}

function exportScrappedToExcel() {
    if (scrappedBuses.length === 0) {
        alert("No scrapped buses to export!");
        return;
    }
    
    const exportData = scrappedBuses.map((scrap, idx) => ({
        'Sl No': idx + 1,
        'Bus No': scrap.busData.busNo,
        'Class': scrap.busData.busClass || '-',
        'Make & Type': scrap.busData.makeType || '-',
        'Registration No': scrap.busData.regNo || '-',
        'Registration Date': formatDateToDMY(scrap.busData.registrationDate),
        'Depot': scrap.busData.depot || '-',
        'Workshop': scrap.busData.workshop || '-',
        'Agenda Item No.': scrap.agendaItemNo || '-',
        'Total Kilometers': scrap.totalKilometers || '-',
        'Scrapped Date': formatDateTimeDMY(scrap.scrappedDate),
        'Scrapped By': scrap.scrappedBy,
        'Reason': scrap.reason,
        'Status': scrap.restoredDate ? 'Restored' : (scrap.isReferenceOnly ? 'Reference Only' : 'Scrapped'),
        'Restored Date': scrap.restoredDate ? formatDateTimeDMY(scrap.restoredDate) : '-',
        'Restore Reason': scrap.restoreReason || '-',
        'Note': scrap.note || (scrap.isReferenceOnly ? 'Reference record - Bus remains active in fleet' : 'Bus removed from active fleet')
    }));
    
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Scrapped Buses");
    XLSX.writeFile(workbook, "scrapped_buses_" + new Date().toISOString().slice(0,10) + ".xlsx");
    alert("Exported to Excel!");
}

function exportScrappedToPDF() {
    if (typeof window.jspdf === 'undefined') {
        alert("PDF library not ready");
        return;
    }
    
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape' });
    
    doc.setFontSize(16);
    doc.text("Scrapped Buses Report", 14, 20);
    doc.setFontSize(10);
    doc.text("Generated: " + new Date().toLocaleString(), 14, 30);
    doc.text("Total Records: " + scrappedBuses.length, 14, 38);
    doc.text("NOTE: Records marked \"Reference Only\" are for documentation only - buses remain active in fleet.", 14, 46);
    
    const tableData = scrappedBuses.slice(0, 50).map(scrap => [
        scrap.busData.busNo,
        scrap.busData.makeType || '-',
        scrap.busData.regNo || '-',
        formatDateToDMY(scrap.busData.registrationDate),
        scrap.agendaItemNo || '-',
        scrap.totalKilometers || '-',
        formatDateTimeDMY(scrap.scrappedDate),
        scrap.scrappedBy,
        scrap.restoredDate ? 'Restored' : (scrap.isReferenceOnly ? 'Reference' : 'Scrapped')
    ]);
    
    if (typeof doc.autoTable === 'function') {
        doc.autoTable({
            head: [['Bus No', 'Make & Type', 'Reg No', 'Reg Date', 'Agenda No.', 'Total KM', 'Scrapped Date', 'Scrapped By', 'Status']],
            body: tableData,
            startY: 55,
            theme: 'striped',
            headStyles: { fillColor: [30, 86, 49] }
        });
    }
    
    doc.save("scrapped_buses_" + new Date().toISOString().slice(0,10) + ".pdf");
    alert("Exported to PDF!");
}

function initTransferModule() {
    console.log("Initializing transfer module with enhanced features...");
    loadTransferHistory();
    loadScrappedBuses();
    renderTransferHistory();
    buildDepotWorkshopDistrictMap();
    populateDropdowns();
    setupTransferEventListeners();
    loadStaleTransferThreshold();
    addTransferPatternButton();
    addScrappedBusesSectionTile();
    setTimeout(() => checkStaleTransfers(), 5000);
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    const clearHistoryBtn = document.getElementById("clearHistoryBtn");
    if (clearHistoryBtn) clearHistoryBtn.style.display = currentUser.role === "admin" ? "inline-block" : "none";
}

function setupTransferEventListeners() {
    const confirmBtn = document.getElementById("confirmTransferBtn");
    const cancelTransferBtn = document.getElementById("cancelTransferBtn");
    const addBusBtn = document.getElementById("addBusBtn");
    const resetFormBtn = document.getElementById("resetFormBtn");
    const clearHistoryBtn = document.getElementById("clearHistoryBtn");
    const saveEditBtn = document.getElementById("saveEditBtn");
    const cancelEditBtn = document.getElementById("cancelEditBtn");
    if (confirmBtn) confirmBtn.onclick = confirmTransfer;
    if (cancelTransferBtn) cancelTransferBtn.onclick = cancelTransfer;
    if (addBusBtn) addBusBtn.onclick = addNewBus;
    if (resetFormBtn) resetFormBtn.onclick = resetAddBusForm;
    if (clearHistoryBtn) clearHistoryBtn.onclick = clearTransferHistory;
    if (saveEditBtn) saveEditBtn.onclick = saveBusEdit;
    if (cancelEditBtn) cancelEditBtn.onclick = cancelEdit;
    setupBusSearch();
    setupEditBusSearch();
}

window.transfer = {
    init: function() { console.log("transfer.init called"); const init = function() { const fleetData = getActiveFleetData(); if (fleetData && fleetData.length > 0) { initTransferModule(); } else { console.log("Waiting for fleet data to load..."); setTimeout(init, 500); } }; init(); },
    refresh: function() { buildDepotWorkshopDistrictMap(); populateDropdowns(); renderTransferHistory(); renderScrappedBusesTable(); checkStaleTransfers(); },
    showBusHistory: showBusHistoryModal,
    showScrapModal: showScrapBusModal
};

if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', () => { setTimeout(() => { if (window.transfer && typeof window.transfer.init === 'function') window.transfer.init(); }, 300); }); }