// ==================== CLAIMS MANAGEMENT MODULE ====================
// COMPLETE 3-STEP WORKFLOW
// Step 1: Claim Initiation (Operator/Workshop)
// Step 2: Liability Confirmation (Workshop Incharge/Supervisor)
// Step 3: Settlement Confirmation (Admin/Supervisor)
// Recovery: Optional update after settlement

(function() {
    'use strict';
    
    // ==================== GLOBAL VARIABLES ====================
    let currentUser = null;
    let allClaims = [];
    let filteredClaims = [];
    let auditTrail = [];
    let workflowLogs = [];
    let currentPage = 1;
    let rowsPerPage = 20;
    let currentStatusFilter = 'all';
    let currentRecoveryFilter = 'all';
    let currentPriorityFilter = 'all';
    let currentDepotFilter = 'all';
    let ledgerSearchTerm = '';
    let globalSearchTerm = '';
    let ledgerDateFrom = '';
    let ledgerDateTo = '';
    let editingClaimId = null;
    let currentViewingClaimId = null;
    let claimDocuments = {};
    let availableBuses = [];
    
    // Storage keys
    const CLAIMS_STORAGE_KEY = 'keralaRtcClaims';
    const AUDIT_STORAGE_KEY = 'claimsAuditTrail';
    const DOCUMENTS_STORAGE_KEY = 'claimDocuments';
    const WORKFLOW_STORAGE_KEY = 'claimWorkflowLogs';
    
    // Document types - 12 main + 2 workflow docs
    const DOCUMENT_TYPES = [
        { id: 'spot_survey', name: 'Spot Survey', accept: '.pdf,.jpg,.png', icon: 'fa-clipboard-list' },
        { id: 'intimation_form', name: 'Claim Intimation Form', accept: '.pdf,.jpg,.png', icon: 'fa-file-alt' },
        { id: 'claim_form', name: 'Claim Form', accept: '.pdf,.jpg,.png', icon: 'fa-file-invoice' },
        { id: 'estimate', name: 'Estimate', accept: '.pdf', icon: 'fa-calculator' },
        { id: 'license', name: 'Driving License (Self-attested)', accept: '.pdf,.jpg,.png', icon: 'fa-id-card' },
        { id: 'rc_book', name: 'RC Book (Attested)', accept: '.pdf,.jpg,.png', icon: 'fa-book' },
        { id: 'permit', name: 'Permit (Attested)', accept: '.pdf,.jpg,.png', icon: 'fa-passport' },
        { id: 'fitness', name: 'Fitness (Attested)', accept: '.pdf,.jpg,.png', icon: 'fa-heartbeat' },
        { id: 'insurance', name: 'Insurance', accept: '.pdf,.jpg,.png', icon: 'fa-shield-alt' },
        { id: 'trip_sheet', name: 'Trip Sheet', accept: '.pdf,.jpg,.png', icon: 'fa-clipboard' },
        { id: 'final_bill', name: 'Final Bill and Receipt', accept: '.pdf', icon: 'fa-receipt' },
        { id: 'fir', name: 'FIR & Driver Confirmation', accept: '.pdf,.jpg,.png', icon: 'fa-file-signature' },
        { id: 'liability_certificate', name: 'Liability Confirmation Certificate', accept: '.pdf,.jpg,.png', icon: 'fa-certificate' },
        { id: 'bank_statement', name: 'Bank Statement', accept: '.pdf,.jpg,.png', icon: 'fa-university' }
    ];
    
    // Status labels
    const STATUS_LABELS = {
        'pending': { label: 'Pending', color: '#f59e0b', icon: 'fa-clock', class: 'status-pending' },
        'liability_confirmed': { label: 'Liability Confirmed', color: '#8b5cf6', icon: 'fa-check-circle', class: 'status-liability' },
        'settled': { label: 'Settled', color: '#10b981', icon: 'fa-check-double', class: 'status-settled' }
    };
    
    // Role permissions
    const WORKFLOW_PERMISSIONS = {
        canCreateClaim: ['admin', 'supervisor', 'operator', 'workshopincharge'],
        canEditClaim: ['admin', 'supervisor', 'operator', 'workshopincharge'],
        canUploadDocuments: ['admin', 'supervisor', 'operator', 'workshopincharge'],
        canConfirmLiability: ['admin', 'supervisor', 'workshopincharge'],
        canConfirmSettlement: ['admin', 'supervisor'],
        canUpdateRecovery: ['admin', 'supervisor', 'operator', 'workshopincharge'],
        canDeleteClaim: ['admin', 'supervisor'],
        canViewAuditTrail: ['admin', 'supervisor']
    };
    
    // Workshop mapping
    const WORKSHOP_INCHARGE_MAPPING = {
        "CWS": { workshop: "Central Works", depot: "CWS" },
        "RWM": { workshop: "Regional Workshop Mavelikkara", depot: "RWM" },
        "RWA": { workshop: "Regional Workshop Aluva", depot: "RWA" },
        "RWE": { workshop: "Regional Workshop Edappal", depot: "RWE" },
        "RWK": { workshop: "Regional Workshop Kozhikkode", depot: "RWK" }
    };
    
    // ==================== HELPER FUNCTIONS ====================
    
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    function formatCurrency(amount) {
        if (amount === null || amount === undefined) return '₹0';
        return '₹' + Number(amount).toLocaleString('en-IN');
    }
    
    function formatDateDMY(dateStr) {
        if (!dateStr) return '-';
        try {
            const d = new Date(dateStr);
            if (!isNaN(d.getTime())) {
                const day = String(d.getDate()).padStart(2, '0');
                const month = String(d.getMonth() + 1).padStart(2, '0');
                const year = d.getFullYear();
                return day + '/' + month + '/' + year;
            }
            return dateStr;
        } catch(e) {
            return dateStr;
        }
    }
    
    function formatDateTimeDMY(dateStr) {
        if (!dateStr) return '-';
        try {
            const d = new Date(dateStr);
            if (!isNaN(d.getTime())) {
                const day = String(d.getDate()).padStart(2, '0');
                const month = String(d.getMonth() + 1).padStart(2, '0');
                const year = d.getFullYear();
                const hours = String(d.getHours()).padStart(2, '0');
                const minutes = String(d.getMinutes()).padStart(2, '0');
                return day + '/' + month + '/' + year + ' ' + hours + ':' + minutes;
            }
            return dateStr;
        } catch(e) {
            return dateStr;
        }
    }
    
    function getCurrentUser() {
        try {
            return JSON.parse(localStorage.getItem('rtcCurrentUser') || '{}');
        } catch(e) {
            return {};
        }
    }
    
    function hasPermission(action) {
        const user = getCurrentUser();
        const role = user.role || 'viewer';
        return WORKFLOW_PERMISSIONS[action] && WORKFLOW_PERMISSIONS[action].indexOf(role) !== -1;
    }
    
    function getUsersByRole(role) {
        try {
            const allUsers = JSON.parse(localStorage.getItem('rtcFleetUsers') || '[]');
            return allUsers.filter(u => u.role === role && u.status === 'active');
        } catch(e) {
            return [];
        }
    }
    
    function showToast(message, type) {
        type = type || 'success';
        const existingToast = document.querySelector('.toast-notification');
        if (existingToast) existingToast.remove();
        
        const toast = document.createElement('div');
        toast.className = 'toast-notification';
        const colors = {
            success: '#10b981',
            error: '#dc2626',
            warning: '#f59e0b',
            info: '#3b82f6'
        };
        const icons = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };
        toast.style.cssText = 'position: fixed; bottom: 20px; right: 20px; background: ' + (colors[type] || colors.success) + '; color: white; padding: 12px 20px; border-radius: 12px; z-index: 10000; display: flex; align-items: center; gap: 10px; font-size: 0.85rem; box-shadow: 0 4px 12px rgba(0,0,0,0.15); animation: slideInRight 0.3s ease; max-width: 450px;';
        toast.innerHTML = '<i class="fas ' + (icons[type] || icons.success) + '"></i> ' + escapeHtml(message);
        document.body.appendChild(toast);
        setTimeout(function() { if (toast.parentNode) toast.remove(); }, 4000);
    }
    
    function addActivityLog(action, details) {
        try {
            const user = getCurrentUser();
            let activityLog = JSON.parse(localStorage.getItem('keralaRtcActivityLog') || '[]');
            activityLog.unshift({
                id: Date.now(),
                timestamp: new Date().toISOString(),
                action: action,
                details: details,
                user: user.username || 'system',
                role: user.role || 'viewer',
                ip_address: '127.0.0.1'
            });
            if (activityLog.length > 2000) activityLog = activityLog.slice(0, 2000);
            localStorage.setItem('keralaRtcActivityLog', JSON.stringify(activityLog));
        } catch(e) {
            console.error('Error adding activity log:', e);
        }
    }
    
    function addAuditTrail(claimId, claimNo, busNo, fieldName, oldValue, newValue) {
        const user = getCurrentUser();
        auditTrail.unshift({
            id: Date.now(),
            timestamp: new Date().toISOString(),
            claimId: claimId,
            claimNo: claimNo,
            busNo: busNo,
            fieldName: fieldName,
            oldValue: String(oldValue || ''),
            newValue: String(newValue || ''),
            changedBy: user.username || 'system',
            role: user.role || 'viewer'
        });
        if (auditTrail.length > 500) auditTrail = auditTrail.slice(0, 500);
        localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(auditTrail));
    }
    
    function addWorkflowLog(claimId, step, status, details) {
        const user = getCurrentUser();
        const log = {
            id: Date.now(),
            claimId: claimId,
            step: step,
            status: status,
            details: details || '',
            performedBy: user.username || 'system',
            performedByRole: user.role || 'viewer',
            performedAt: new Date().toISOString()
        };
        workflowLogs.unshift(log);
        if (workflowLogs.length > 500) workflowLogs = workflowLogs.slice(0, 500);
        localStorage.setItem(WORKFLOW_STORAGE_KEY, JSON.stringify(workflowLogs));
        return log;
    }
    
    function getWorkflowLogs(claimId) {
        return workflowLogs.filter(function(log) { return log.claimId === claimId; });
    }
    
    function sendNotification(recipients, title, message, type) {
        type = type || 'info';
        try {
            let notifications = JSON.parse(localStorage.getItem('userNotifications') || '[]');
            var timestamp = new Date().toISOString();
            
            for (var i = 0; i < recipients.length; i++) {
                var recipient = recipients[i];
                notifications.unshift({
                    id: Date.now() + i,
                    userId: recipient.id,
                    username: recipient.username,
                    title: title,
                    message: message,
                    type: type,
                    read: false,
                    createdAt: timestamp
                });
            }
            
            if (notifications.length > 500) notifications = notifications.slice(0, 500);
            localStorage.setItem('userNotifications', JSON.stringify(notifications));
            
            addActivityLog('NOTIFICATION_SENT', title + ' - ' + message + ' (' + recipients.length + ' recipients)');
        } catch(e) {
            console.error('Error sending notification:', e);
        }
    }
    
    // ==================== DATA LOADING/SAVING ====================
    
    function loadClaimsFromStorage() {
        var stored = localStorage.getItem(CLAIMS_STORAGE_KEY);
        if (stored) {
            try {
                allClaims = JSON.parse(stored);
                if (!allClaims || allClaims.length === 0) {
                    allClaims = getSeedClaims();
                }
            } catch(e) {
                allClaims = getSeedClaims();
            }
        } else {
            allClaims = getSeedClaims();
            localStorage.setItem(CLAIMS_STORAGE_KEY, JSON.stringify(allClaims));
        }
        
        var docsStored = localStorage.getItem(DOCUMENTS_STORAGE_KEY);
        if (docsStored) {
            try {
                claimDocuments = JSON.parse(docsStored);
            } catch(e) {
                claimDocuments = {};
            }
        }
        
        var workflowStored = localStorage.getItem(WORKFLOW_STORAGE_KEY);
        if (workflowStored) {
            try {
                workflowLogs = JSON.parse(workflowStored);
            } catch(e) {
                workflowLogs = [];
            }
        }
        
        return allClaims;
    }
    
    function saveClaimsToStorage() {
        localStorage.setItem(CLAIMS_STORAGE_KEY, JSON.stringify(allClaims));
    }
    
    function saveDocumentsToStorage() {
        localStorage.setItem(DOCUMENTS_STORAGE_KEY, JSON.stringify(claimDocuments));
    }
    
    function loadAuditTrail() {
        var stored = localStorage.getItem(AUDIT_STORAGE_KEY);
        if (stored) {
            try {
                auditTrail = JSON.parse(stored);
            } catch(e) {
                auditTrail = [];
            }
        }
        return auditTrail;
    }
    
    function getSeedClaims() {
        return [
            {
                id: '1',
                claimId: 'CLM20260001',
                claimDate: '2026-01-10',
                accidentPlace: 'Kazhakoottam Junction',
                busNumber: 'ATC001',
                registrationNumber: 'KL-01-AB-1234',
                driverName: 'Rajesh Kumar P.',
                driverPenNo: 'G25800',
                insuranceCompany: 'United India Insurance Co. Ltd.',
                policyType: 'Comprehensive',
                claimAmount: 150000,
                settledAmount: 0,
                shortfall: 150000,
                surveyorName: 'Vinod Krishnan',
                surveyorMobile: '9447218321',
                intimationDate: '2026-01-12',
                workshopName: 'KSRTC Central Workshop',
                settlementStatus: 'pending',
                liability_confirmation_amount: 0,
                liability_confirmation_date: null,
                liability_confirmed_by: null,
                liability_confirmed_at: null,
                liability_certificate_document: null,
                settlement_confirmed_by: null,
                settlement_confirmed_at: null,
                bank_statement_document: null,
                bank_statement_confirmed: false,
                settlement_remarks: null,
                recoveryStatus: 'none',
                recoveryAmount: 0,
                recovery_updated_by: null,
                recovery_updated_at: null,
                priority: 'high',
                remarks: 'Initial claim filed',
                settlementDate: null,
                createdAt: '2026-01-12T10:00:00Z',
                createdBy: 'operator',
                depot: 'TVM',
                attendedDepot: 'TVM'
            }
        ];
    }
    
    function getNextClaimNumber() {
        var currentYear = new Date().getFullYear();
        var yearClaims = allClaims.filter(function(c) { return c.claimId && c.claimId.indexOf('CLM' + currentYear) === 0; });
        var maxNum = 0;
        for (var i = 0; i < yearClaims.length; i++) {
            var num = parseInt(yearClaims[i].claimId.slice(-4)) || 0;
            if (num > maxNum) maxNum = num;
        }
        var nextNum = maxNum + 1;
        return 'CLM' + currentYear + String(nextNum).padStart(4, '0');
    }
    
    function loadAvailableBuses() {
        var fleetData = [];
        if (window.fleetData && window.fleetData.length > 0) {
            fleetData = window.fleetData;
        } else {
            var stored = localStorage.getItem('keralaRtcFleetData');
            if (stored) {
                try {
                    fleetData = JSON.parse(stored);
                } catch(e) {
                    fleetData = [];
                }
            }
        }
        availableBuses = fleetData.map(function(bus) {
            return {
                busNo: bus.busNo || '',
                regNo: bus.regNo || '',
                makeType: bus.makeType || '',
                busClass: bus.busClass || '',
                depot: bus.depot || '',
                workshop: bus.workshop || ''
            };
        }).filter(function(bus) { return bus.busNo !== ''; });
        return availableBuses;
    }
    
    // ==================== DUPLICATE CHECK ====================
    
    function checkDuplicateClaim(busNumber, claimDate, excludeId) {
        var normalizedDate = claimDate;
        if (typeof claimDate === 'string' && claimDate.indexOf('/') !== -1) {
            var parts = claimDate.split('/');
            normalizedDate = parts[2] + '-' + parts[1] + '-' + parts[0];
        }
        
        var duplicates = allClaims.filter(function(c) {
            var cDate = c.claimDate;
            if (typeof cDate === 'string' && cDate.indexOf('/') !== -1) {
                var cParts = cDate.split('/');
                cDate = cParts[2] + '-' + cParts[1] + '-' + cParts[0];
            }
            
            var isSameBus = c.busNumber === busNumber;
            var isSameDate = cDate === normalizedDate;
            var isDifferent = excludeId ? c.id !== excludeId : true;
            
            return isSameBus && isSameDate && isDifferent;
        });
        
        return duplicates;
    }
    
    function showDuplicateWarning(busNumber, claimDate, duplicates) {
        var msg = '⚠️ DUPLICATE CLAIM DETECTED!\n\n';
        msg += 'Bus ' + busNumber + ' already has a claim on ' + formatDateDMY(claimDate) + ':\n\n';
        for (var i = 0; i < Math.min(duplicates.length, 3); i++) {
            var d = duplicates[i];
            msg += '• ' + d.claimId + ' - Status: ' + (STATUS_LABELS[d.settlementStatus] ? STATUS_LABELS[d.settlementStatus].label : d.settlementStatus) + '\n';
        }
        if (duplicates.length > 3) {
            msg += '... and ' + (duplicates.length - 3) + ' more\n';
        }
        msg += '\nDo you want to continue adding this claim anyway?';
        return confirm(msg);
    }
    
    // ==================== WORKFLOW FUNCTIONS ====================
    
    // STEP 2: Liability Confirmation
    function confirmLiability(claimId, liabilityAmount, liabilityDate, certificateData) {
        var claim = null;
        for (var i = 0; i < allClaims.length; i++) {
            if (allClaims[i].id === claimId) {
                claim = allClaims[i];
                break;
            }
        }
        if (!claim) {
            showToast('Claim not found!', 'error');
            return false;
        }
        
        if (claim.settlementStatus !== 'pending') {
            showToast('Claim is already processed!', 'warning');
            return false;
        }
        
        if (!hasPermission('canConfirmLiability')) {
            showToast('You do not have permission to confirm liability!', 'error');
            return false;
        }
        
        var user = getCurrentUser();
        
        claim.liability_confirmation_amount = liabilityAmount;
        claim.liability_confirmation_date = liabilityDate || new Date().toISOString().split('T')[0];
        claim.liability_confirmed_by = user.username;
        claim.liability_confirmed_at = new Date().toISOString();
        claim.settlementStatus = 'liability_confirmed';
        claim.settledAmount = liabilityAmount;
        claim.shortfall = claim.claimAmount - liabilityAmount;
        claim.claimAmount = liabilityAmount;
        
        if (certificateData) {
            claim.liability_certificate_document = certificateData;
            if (!claimDocuments[claimId]) claimDocuments[claimId] = {};
            claimDocuments[claimId]['liability_certificate'] = certificateData;
            saveDocumentsToStorage();
        }
        
        saveClaimsToStorage();
        addWorkflowLog(claimId, 'liability_confirmation', 'completed', 'Liability confirmed for ₹' + liabilityAmount.toLocaleString() + ' by ' + user.username);
        addAuditTrail(claimId, claim.claimId, claim.busNumber, 'liability_confirmation', 'pending', 'liability_confirmed (₹' + liabilityAmount.toLocaleString() + ')');
        
        var admins = getUsersByRole('admin');
        var supervisors = getUsersByRole('supervisor');
        var recipients = admins.concat(supervisors);
        
        sendNotification(recipients, '🔄 Liability Confirmed', 'Claim ' + claim.claimId + ' - Bus ' + claim.busNumber + ' liability confirmed for ₹' + liabilityAmount.toLocaleString() + '. Settlement pending.', 'info');
        
        showToast('Liability confirmed for ₹' + liabilityAmount.toLocaleString(), 'success');
        addActivityLog('LIABILITY_CONFIRMED', 'Liability confirmed for claim ' + claim.claimId + ' - Bus ' + claim.busNumber + ': ₹' + liabilityAmount.toLocaleString());
        
        renderClaimsTable();
        updateStats();
        updateWorkflowUI(claimId);
        return true;
    }
    
    // STEP 3: Settlement Confirmation
    function confirmSettlement(claimId, settlementAmount, settlementDate, bankStatementData, remarks) {
        var claim = null;
        for (var i = 0; i < allClaims.length; i++) {
            if (allClaims[i].id === claimId) {
                claim = allClaims[i];
                break;
            }
        }
        if (!claim) {
            showToast('Claim not found!', 'error');
            return false;
        }
        
        if (claim.settlementStatus !== 'liability_confirmed') {
            showToast('Liability must be confirmed before settlement!', 'warning');
            return false;
        }
        
        if (!hasPermission('canConfirmSettlement')) {
            showToast('You do not have permission to confirm settlement!', 'error');
            return false;
        }
        
        var user = getCurrentUser();
        
        claim.settledAmount = settlementAmount;
        claim.settlementStatus = 'settled';
        claim.settlement_confirmed_by = user.username;
        claim.settlement_confirmed_at = new Date().toISOString();
        claim.settlement_date = settlementDate || new Date().toISOString().split('T')[0];
        claim.settlement_remarks = remarks || '';
        claim.shortfall = claim.claimAmount - settlementAmount;
        if (claim.shortfall < 0) claim.shortfall = 0;
        
        if (bankStatementData) {
            claim.bank_statement_document = bankStatementData;
            if (!claimDocuments[claimId]) claimDocuments[claimId] = {};
            claimDocuments[claimId]['bank_statement'] = bankStatementData;
            claim.bank_statement_confirmed = true;
            saveDocumentsToStorage();
        }
        
        saveClaimsToStorage();
        addWorkflowLog(claimId, 'settlement_confirmation', 'completed', 'Settlement confirmed for ₹' + settlementAmount.toLocaleString() + ' by ' + user.username);
        addAuditTrail(claimId, claim.claimId, claim.busNumber, 'settlement_confirmation', 'liability_confirmed', 'settled (₹' + settlementAmount.toLocaleString() + ')');
        
        var workshopUsers = getUsersByRole('workshopincharge');
        var operators = getUsersByRole('operator');
        
        var claimWorkshop = claim.workshopName || '';
        var claimDepot = claim.attendedDepot || '';
        
        var relevantWorkshopUsers = workshopUsers.filter(function(u) {
            return u.workshop === claimWorkshop || u.username === claimWorkshop;
        });
        var relevantOperators = operators.filter(function(u) {
            return u.depot === claimDepot || u.username === claimDepot;
        });
        var recipients = relevantWorkshopUsers.concat(relevantOperators);
        
        if (recipients.length > 0) {
            sendNotification(recipients, '✅ Settlement Completed', 'Claim ' + claim.claimId + ' - Bus ' + claim.busNumber + ' has been settled for ₹' + settlementAmount.toLocaleString() + '. Please update recovery status if applicable.', 'success');
        }
        
        showToast('Settlement confirmed for ₹' + settlementAmount.toLocaleString(), 'success');
        addActivityLog('SETTLEMENT_CONFIRMED', 'Settlement confirmed for claim ' + claim.claimId + ' - Bus ' + claim.busNumber + ': ₹' + settlementAmount.toLocaleString());
        
        renderClaimsTable();
        updateStats();
        updateWorkflowUI(claimId);
        return true;
    }
    
    // Recovery Update (Optional)
    function updateRecoveryStatus(claimId, recoveryStatus, recoveryAmount, remarks) {
        var claim = null;
        for (var i = 0; i < allClaims.length; i++) {
            if (allClaims[i].id === claimId) {
                claim = allClaims[i];
                break;
            }
        }
        if (!claim) {
            showToast('Claim not found!', 'error');
            return false;
        }
        
        if (claim.settlementStatus !== 'settled') {
            showToast('Claim must be settled before updating recovery!', 'warning');
            return false;
        }
        
        if (!hasPermission('canUpdateRecovery')) {
            showToast('You do not have permission to update recovery status!', 'error');
            return false;
        }
        
        var user = getCurrentUser();
        var oldStatus = claim.recoveryStatus;
        
        claim.recoveryStatus = recoveryStatus;
        claim.recoveryAmount = recoveryAmount || 0;
        claim.recovery_updated_by = user.username;
        claim.recovery_updated_at = new Date().toISOString();
        
        if (remarks) {
            claim.remarks = remarks;
        }
        
        saveClaimsToStorage();
        addWorkflowLog(claimId, 'recovery_update', recoveryStatus, 'Recovery updated to ' + recoveryStatus + ' by ' + user.username);
        addAuditTrail(claimId, claim.claimId, claim.busNumber, 'recovery_status', oldStatus, recoveryStatus);
        
        if (recoveryStatus === 'pending' || recoveryStatus === 'initiated') {
            var admins = getUsersByRole('admin');
            var supervisors = getUsersByRole('supervisor');
            var recipients = admins.concat(supervisors);
            sendNotification(recipients, '📋 Recovery Update', 'Recovery status updated to ' + recoveryStatus + ' for claim ' + claim.claimId + ' - Bus ' + claim.busNumber, 'warning');
        }
        
        showToast('Recovery status updated to ' + recoveryStatus, 'success');
        addActivityLog('RECOVERY_UPDATED', 'Recovery updated for claim ' + claim.claimId + ': ' + recoveryStatus + ' - ₹' + (recoveryAmount || 0).toLocaleString());
        
        renderClaimsTable();
        updateStats();
        updateWorkflowUI(claimId);
        return true;
    }
    
    // ==================== UI FUNCTIONS ====================
    
    function renderClaimWorkflowUI(claim) {
        if (!claim) return '';
        
        var statusInfo = STATUS_LABELS[claim.settlementStatus] || STATUS_LABELS['pending'];
        var canConfirmLiability = hasPermission('canConfirmLiability') && claim.settlementStatus === 'pending';
        var canConfirmSettlement = hasPermission('canConfirmSettlement') && claim.settlementStatus === 'liability_confirmed';
        var canUpdateRecovery = hasPermission('canUpdateRecovery') && claim.settlementStatus === 'settled';
        
        var html = '';
        html += '<div class="workflow-container">';
        html += '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">';
        html += '<h4 style="margin: 0; font-size: 1rem;"><i class="fas fa-project-diagram"></i> Workflow Status</h4>';
        html += '<span class="workflow-status-badge" style="padding: 4px 12px; border-radius: 20px; font-size: 0.7rem; font-weight: 600; background: ' + statusInfo.color + '; color: white;"><i class="fas ' + statusInfo.icon + '"></i> ' + statusInfo.label + '</span>';
        html += '</div>';
        
        // Workflow steps
        html += '<div class="workflow-steps">';
        html += renderWorkflowStep(1, 'Claim Initiated', claim.createdAt, true);
        html += renderWorkflowConnector(claim.settlementStatus !== 'pending');
        html += renderWorkflowStep(2, 'Liability Confirmed', claim.liability_confirmed_at, claim.settlementStatus === 'liability_confirmed' || claim.settlementStatus === 'settled');
        html += renderWorkflowConnector(claim.settlementStatus === 'settled');
        html += renderWorkflowStep(3, 'Settlement Done', claim.settlement_confirmed_at, claim.settlementStatus === 'settled');
        html += '</div>';
        
        // Workflow details
        html += '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px;">';
        html += renderWorkflowDetail('Claim Amount', formatCurrency(claim.claimAmount), '#e67e22');
        html += renderWorkflowDetail('Liability Amount', formatCurrency(claim.liability_confirmation_amount || 0), '#8b5cf6');
        html += renderWorkflowDetail('Settled Amount', formatCurrency(claim.settledAmount), '#10b981');
        html += renderWorkflowDetail('Shortfall', formatCurrency(claim.shortfall || 0), '#dc2626');
        if (claim.liability_confirmed_by) {
            html += renderWorkflowDetail('Liability Confirmed By', claim.liability_confirmed_by, '#8b5cf6');
        }
        if (claim.settlement_confirmed_by) {
            html += renderWorkflowDetail('Settlement Confirmed By', claim.settlement_confirmed_by, '#10b981');
        }
        if (claim.recoveryStatus && claim.recoveryStatus !== 'none') {
            html += renderWorkflowDetail('Recovery Status', claim.recoveryStatus, '#f59e0b');
        }
        if (claim.recoveryAmount > 0) {
            html += renderWorkflowDetail('Recovery Amount', formatCurrency(claim.recoveryAmount), '#f59e0b');
        }
        html += '</div>';
        
        // Action buttons
        html += '<div style="display: flex; gap: 12px; margin-top: 20px; flex-wrap: wrap;">';
        if (canConfirmLiability) {
            html += '<button class="btn btn-accent" onclick="ClaimsEnhanced.showConfirmLiabilityModal(\'' + claim.id + '\')" style="background: #8b5cf6;"><i class="fas fa-check-circle"></i> Confirm Liability</button>';
        }
        if (canConfirmSettlement) {
            html += '<button class="btn btn-success" onclick="ClaimsEnhanced.showConfirmSettlementModal(\'' + claim.id + '\')"><i class="fas fa-check-double"></i> Confirm Settlement</button>';
        }
        if (canUpdateRecovery) {
            html += '<button class="btn btn-warning" onclick="ClaimsEnhanced.showUpdateRecoveryModal(\'' + claim.id + '\')" style="background: #f59e0b; color: white;"><i class="fas fa-hand-holding-usd"></i> Update Recovery</button>';
        }
        if (claim.settlementStatus === 'settled') {
            html += '<button class="btn btn-outline" onclick="ClaimsEnhanced.viewWorkflowHistory(\'' + claim.id + '\')"><i class="fas fa-history"></i> View History</button>';
        }
        html += '</div>';
        html += '</div>';
        
        return html;
    }
    
    function renderWorkflowStep(step, label, date, isActive) {
        var isCompleted = !!date;
        var status = isCompleted ? 'completed' : (isActive ? 'active' : 'inactive');
        var color = isCompleted ? '#10b981' : (isActive ? '#e67e22' : '#cbd5e1');
        var icon = isCompleted ? 'fa-check-circle' : (isActive ? 'fa-spinner fa-pulse' : 'fa-circle');
        
        return '<div class="workflow-step"><div class="workflow-step-icon" style="background: ' + color + ';"><i class="fas ' + icon + '"></i></div><div class="workflow-step-label" style="color: ' + color + ';">' + label + '</div>' + (date ? '<div class="workflow-step-date">' + formatDateTimeDMY(date) + '</div>' : '') + '</div>';
    }
    
    function renderWorkflowConnector(isActive) {
        var color = isActive ? '#10b981' : '#cbd5e1';
        return '<div class="workflow-connector" style="background: ' + color + ';"></div>';
    }
    
    function renderWorkflowDetail(label, value, color) {
        return '<div class="workflow-detail-item" style="border-left-color: ' + color + ';"><div class="workflow-detail-label">' + label + '</div><div class="workflow-detail-value">' + value + '</div></div>';
    }
    
    // ==================== MODALS ====================
    
    function showConfirmLiabilityModal(claimId) {
        var claim = null;
        for (var i = 0; i < allClaims.length; i++) {
            if (allClaims[i].id === claimId) {
                claim = allClaims[i];
                break;
            }
        }
        if (!claim) return;
        
        var modal = document.createElement('div');
        modal.className = 'modal';
        modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; z-index: 10000;';
        modal.innerHTML = '<div class="modal-card" style="max-width: 600px; width: 90%; max-height: 85vh; background: white; border-radius: 24px; overflow: hidden; display: flex; flex-direction: column;"><div class="modal-header" style="background: linear-gradient(135deg, #8b5cf6, #7c3aed); padding: 18px 24px; color: white; display: flex; justify-content: space-between; align-items: center;"><h3 style="margin: 0; font-size: 1.1rem;"><i class="fas fa-check-circle"></i> Confirm Liability</h3><button class="modal-close" onclick="this.closest(\'.modal\').remove()" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button></div><div class="modal-body" style="padding: 24px; overflow-y: auto; flex: 1;"><div style="margin-bottom: 20px; padding: 15px; background: #f8fafc; border-radius: 12px;"><div><strong>Claim ID:</strong> ' + escapeHtml(claim.claimId) + '</div><div><strong>Bus Number:</strong> ' + escapeHtml(claim.busNumber) + '</div><div><strong>Claim Amount:</strong> ' + formatCurrency(claim.claimAmount) + '</div></div><div class="form-group"><label style="display: block; font-weight: 600; font-size: 0.85rem; margin-bottom: 5px;"><i class="fas fa-rupee-sign" style="color: #8b5cf6;"></i> Liability Confirmation Amount *</label><input type="number" id="liabilityAmount" class="form-control" value="' + claim.claimAmount + '" step="1000" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;"><small style="color: #64748b; font-size: 0.7rem;">Enter the amount confirmed by insurance company</small></div><div class="form-group"><label style="display: block; font-weight: 600; font-size: 0.85rem; margin-bottom: 5px;"><i class="fas fa-calendar-alt" style="color: #8b5cf6;"></i> Confirmation Date</label><input type="date" id="liabilityDate" class="form-control" value="' + new Date().toISOString().split('T')[0] + '" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;"></div><div class="form-group"><label style="display: block; font-weight: 600; font-size: 0.85rem; margin-bottom: 5px;"><i class="fas fa-file-pdf" style="color: #8b5cf6;"></i> Liability Certificate</label><input type="file" id="liabilityCertificate" accept=".pdf,.jpg,.png" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 8px;"><small style="color: #64748b; font-size: 0.7rem;">Upload liability confirmation certificate (optional)</small></div><div style="margin-top: 15px; padding: 12px; background: #fef3c7; border-radius: 8px; border-left: 4px solid #f59e0b;"><i class="fas fa-info-circle" style="color: #f59e0b;"></i><span style="font-size: 0.8rem; color: #92400e;">This will send a notification to Supervisor and Admin for settlement confirmation.</span></div></div><div class="modal-footer" style="padding: 16px 24px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0;"><button class="btn btn-outline" onclick="this.closest(\'.modal\').remove()">Cancel</button><button class="btn btn-accent" onclick="ClaimsEnhanced.submitLiabilityConfirmation(\'' + claimId + '\')" style="background: #8b5cf6; color: white; border: none; padding: 10px 24px; border-radius: 8px; cursor: pointer;"><i class="fas fa-check-circle"></i> Confirm Liability</button></div></div>';
        document.body.appendChild(modal);
    }
    
    function submitLiabilityConfirmation(claimId) {
        var amountInput = document.getElementById('liabilityAmount');
        var dateInput = document.getElementById('liabilityDate');
        var fileInput = document.getElementById('liabilityCertificate');
        var amount = parseFloat(amountInput.value);
        var date = dateInput.value;
        var file = fileInput.files ? fileInput.files[0] : null;
        
        if (!amount || amount <= 0) {
            showToast('Please enter a valid liability amount', 'error');
            return;
        }
        if (!date) {
            showToast('Please select a confirmation date', 'error');
            return;
        }
        
        var certificateData = null;
        if (file) {
            var reader = new FileReader();
            reader.onload = function(e) {
                certificateData = {
                    name: file.name,
                    data: e.target.result,
                    type: file.type,
                    size: file.size,
                    uploadDate: new Date().toISOString()
                };
                confirmLiability(claimId, amount, date, certificateData);
            };
            reader.readAsDataURL(file);
        } else {
            confirmLiability(claimId, amount, date, null);
        }
        
        var modal = document.querySelector('.modal');
        if (modal) modal.remove();
    }
    
    function showConfirmSettlementModal(claimId) {
        var claim = null;
        for (var i = 0; i < allClaims.length; i++) {
            if (allClaims[i].id === claimId) {
                claim = allClaims[i];
                break;
            }
        }
        if (!claim) return;
        
        var modal = document.createElement('div');
        modal.className = 'modal';
        modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; z-index: 10000;';
        modal.innerHTML = '<div class="modal-card" style="max-width: 600px; width: 90%; max-height: 85vh; background: white; border-radius: 24px; overflow: hidden; display: flex; flex-direction: column;"><div class="modal-header" style="background: linear-gradient(135deg, #10b981, #059669); padding: 18px 24px; color: white; display: flex; justify-content: space-between; align-items: center;"><h3 style="margin: 0; font-size: 1.1rem;"><i class="fas fa-check-double"></i> Confirm Settlement</h3><button class="modal-close" onclick="this.closest(\'.modal\').remove()" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button></div><div class="modal-body" style="padding: 24px; overflow-y: auto; flex: 1;"><div style="margin-bottom: 20px; padding: 15px; background: #f8fafc; border-radius: 12px;"><div><strong>Claim ID:</strong> ' + escapeHtml(claim.claimId) + '</div><div><strong>Bus Number:</strong> ' + escapeHtml(claim.busNumber) + '</div><div><strong>Liability Amount:</strong> ' + formatCurrency(claim.liability_confirmation_amount || claim.claimAmount) + '</div><div style="color: #10b981; margin-top: 5px;"><strong>Status:</strong> <i class="fas fa-check-circle"></i> Liability Confirmed</div></div><div class="form-group"><label style="display: block; font-weight: 600; font-size: 0.85rem; margin-bottom: 5px;"><i class="fas fa-rupee-sign" style="color: #10b981;"></i> Settlement Amount *</label><input type="number" id="settlementAmount" class="form-control" value="' + (claim.liability_confirmation_amount || claim.claimAmount) + '" step="1000" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;"><small style="color: #64748b; font-size: 0.7rem;">Enter the amount received in bank statement</small></div><div class="form-group"><label style="display: block; font-weight: 600; font-size: 0.85rem; margin-bottom: 5px;"><i class="fas fa-calendar-alt" style="color: #10b981;"></i> Settlement Date</label><input type="date" id="settlementDate" class="form-control" value="' + new Date().toISOString().split('T')[0] + '" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;"></div><div class="form-group"><label style="display: block; font-weight: 600; font-size: 0.85rem; margin-bottom: 5px;"><i class="fas fa-university" style="color: #10b981;"></i> Bank Statement</label><input type="file" id="bankStatement" accept=".pdf,.jpg,.png" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 8px;"><small style="color: #64748b; font-size: 0.7rem;">Upload bank statement showing the received amount (optional)</small></div><div class="form-group"><label style="display: block; font-weight: 600; font-size: 0.85rem; margin-bottom: 5px;"><i class="fas fa-comment" style="color: #10b981;"></i> Settlement Remarks</label><textarea id="settlementRemarks" class="form-control" rows="3" placeholder="Add any remarks about the settlement..." style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;"></textarea></div><div style="margin-top: 15px; padding: 12px; background: #d1fae5; border-radius: 8px; border-left: 4px solid #10b981;"><i class="fas fa-info-circle" style="color: #10b981;"></i><span style="font-size: 0.8rem; color: #065f46;">This will notify the Workshop and Unit to update recovery status if applicable.</span></div></div><div class="modal-footer" style="padding: 16px 24px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0;"><button class="btn btn-outline" onclick="this.closest(\'.modal\').remove()">Cancel</button><button class="btn btn-success" onclick="ClaimsEnhanced.submitSettlementConfirmation(\'' + claimId + '\')" style="background: #10b981; color: white; border: none; padding: 10px 24px; border-radius: 8px; cursor: pointer;"><i class="fas fa-check-double"></i> Confirm Settlement</button></div></div>';
        document.body.appendChild(modal);
    }
    
    function submitSettlementConfirmation(claimId) {
        var amountInput = document.getElementById('settlementAmount');
        var dateInput = document.getElementById('settlementDate');
        var fileInput = document.getElementById('bankStatement');
        var remarksInput = document.getElementById('settlementRemarks');
        var amount = parseFloat(amountInput.value);
        var date = dateInput.value;
        var remarks = remarksInput ? remarksInput.value : '';
        var file = fileInput.files ? fileInput.files[0] : null;
        
        if (!amount || amount <= 0) {
            showToast('Please enter a valid settlement amount', 'error');
            return;
        }
        if (!date) {
            showToast('Please select a settlement date', 'error');
            return;
        }
        
        var bankStatementData = null;
        if (file) {
            var reader = new FileReader();
            reader.onload = function(e) {
                bankStatementData = {
                    name: file.name,
                    data: e.target.result,
                    type: file.type,
                    size: file.size,
                    uploadDate: new Date().toISOString()
                };
                confirmSettlement(claimId, amount, date, bankStatementData, remarks);
            };
            reader.readAsDataURL(file);
        } else {
            confirmSettlement(claimId, amount, date, null, remarks);
        }
        
        var modal = document.querySelector('.modal');
        if (modal) modal.remove();
    }
    
    function showUpdateRecoveryModal(claimId) {
        var claim = null;
        for (var i = 0; i < allClaims.length; i++) {
            if (allClaims[i].id === claimId) {
                claim = allClaims[i];
                break;
            }
        }
        if (!claim) return;
        
        var modal = document.createElement('div');
        modal.className = 'modal';
        modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; z-index: 10000;';
        modal.innerHTML = '<div class="modal-card" style="max-width: 600px; width: 90%; max-height: 85vh; background: white; border-radius: 24px; overflow: hidden; display: flex; flex-direction: column;"><div class="modal-header" style="background: linear-gradient(135deg, #f59e0b, #d97706); padding: 18px 24px; color: white; display: flex; justify-content: space-between; align-items: center;"><h3 style="margin: 0; font-size: 1.1rem;"><i class="fas fa-hand-holding-usd"></i> Update Recovery</h3><button class="modal-close" onclick="this.closest(\'.modal\').remove()" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button></div><div class="modal-body" style="padding: 24px; overflow-y: auto; flex: 1;"><div style="margin-bottom: 20px; padding: 15px; background: #f8fafc; border-radius: 12px;"><div><strong>Claim ID:</strong> ' + escapeHtml(claim.claimId) + '</div><div><strong>Bus Number:</strong> ' + escapeHtml(claim.busNumber) + '</div><div><strong>Settlement Amount:</strong> ' + formatCurrency(claim.settledAmount) + '</div><div style="color: #10b981; margin-top: 5px;"><strong>Status:</strong> <i class="fas fa-check-double"></i> Settled</div></div><div class="form-group"><label style="display: block; font-weight: 600; font-size: 0.85rem; margin-bottom: 5px;"><i class="fas fa-chart-line" style="color: #f59e0b;"></i> Recovery Status *</label><select id="recoveryStatusSelect" class="form-control" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;"><option value="none">None</option><option value="initiated">Initiated</option><option value="pending">Pending</option><option value="recovered">Recovered</option><option value="waived">Waived</option></select></div><div class="form-group"><label style="display: block; font-weight: 600; font-size: 0.85rem; margin-bottom: 5px;"><i class="fas fa-rupee-sign" style="color: #f59e0b;"></i> Recovery Amount</label><input type="number" id="recoveryAmountInput" class="form-control" value="' + (claim.recoveryAmount || 0) + '" step="1000" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;"></div><div class="form-group"><label style="display: block; font-weight: 600; font-size: 0.85rem; margin-bottom: 5px;"><i class="fas fa-comment" style="color: #f59e0b;"></i> Remarks</label><textarea id="recoveryRemarks" class="form-control" rows="3" placeholder="Add any remarks about recovery..." style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;">' + (claim.remarks || '') + '</textarea></div><div style="margin-top: 15px; padding: 12px; background: #fef3c7; border-radius: 8px; border-left: 4px solid #f59e0b;"><i class="fas fa-info-circle" style="color: #f59e0b;"></i><span style="font-size: 0.8rem; color: #92400e;">This will notify Admin/Supervisor if recovery is marked as pending or initiated.</span></div></div><div class="modal-footer" style="padding: 16px 24px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0;"><button class="btn btn-outline" onclick="this.closest(\'.modal\').remove()">Cancel</button><button class="btn btn-warning" onclick="ClaimsEnhanced.submitRecoveryUpdate(\'' + claimId + '\')" style="background: #f59e0b; color: white; border: none; padding: 10px 24px; border-radius: 8px; cursor: pointer;"><i class="fas fa-save"></i> Update Recovery</button></div></div>';
        document.body.appendChild(modal);
    }
    
    function submitRecoveryUpdate(claimId) {
        var statusSelect = document.getElementById('recoveryStatusSelect');
        var amountInput = document.getElementById('recoveryAmountInput');
        var remarksInput = document.getElementById('recoveryRemarks');
        var status = statusSelect.value;
        var amount = parseFloat(amountInput.value) || 0;
        var remarks = remarksInput.value;
        
        if (!status) {
            showToast('Please select a recovery status', 'error');
            return;
        }
        
        updateRecoveryStatus(claimId, status, amount, remarks);
        var modal = document.querySelector('.modal');
        if (modal) modal.remove();
    }
    
    function viewWorkflowHistory(claimId) {
        var logs = getWorkflowLogs(claimId);
        var claim = null;
        for (var i = 0; i < allClaims.length; i++) {
            if (allClaims[i].id === claimId) {
                claim = allClaims[i];
                break;
            }
        }
        if (!claim) {
            showToast('Claim not found!', 'error');
            return;
        }
        
        var modal = document.createElement('div');
        modal.className = 'modal';
        modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; z-index: 10000;';
        
        var logsHtml = '';
        var stepColors = {
            'claim_initiation': '#e67e22',
            'liability_confirmation': '#8b5cf6',
            'settlement_confirmation': '#10b981',
            'recovery_update': '#f59e0b'
        };
        var stepLabels = {
            'claim_initiation': 'Claim Initiation',
            'liability_confirmation': 'Liability Confirmation',
            'settlement_confirmation': 'Settlement Confirmation',
            'recovery_update': 'Recovery Update'
        };
        
        if (logs.length === 0) {
            logsHtml = '<div style="text-align: center; padding: 40px; color: #64748b;">No workflow history available</div>';
        } else {
            logsHtml = '<div style="max-height: 400px; overflow-y: auto;">';
            for (var i = 0; i < logs.length; i++) {
                var log = logs[i];
                var color = stepColors[log.step] || '#6b7280';
                var label = stepLabels[log.step] || log.step;
                logsHtml += '<div style="padding: 12px; border-left: 4px solid ' + color + '; margin-bottom: 10px; background: #f8fafc; border-radius: 8px;"><div style="display: flex; justify-content: space-between; align-items: center;"><div><span style="font-weight: 600; color: ' + color + ';"><i class="fas fa-circle" style="font-size: 0.5rem;"></i> ' + label + '</span><span style="font-size: 0.7rem; color: #64748b; margin-left: 10px;">' + formatDateTimeDMY(log.performedAt) + '</span></div><span style="font-size: 0.7rem; padding: 2px 8px; border-radius: 12px; background: ' + color + '20; color: ' + color + ';">' + log.status + '</span></div><div style="font-size: 0.8rem; color: #1e293b; margin-top: 5px;">' + escapeHtml(log.details || '') + '</div><div style="font-size: 0.65rem; color: #64748b; margin-top: 5px;"><i class="fas fa-user"></i> ' + escapeHtml(log.performedBy) + ' (' + escapeHtml(log.performedByRole) + ')</div></div>';
            }
            logsHtml += '</div>';
        }
        
        modal.innerHTML = '<div class="modal-card" style="max-width: 700px; width: 90%; max-height: 85vh; background: white; border-radius: 24px; overflow: hidden; display: flex; flex-direction: column;"><div class="modal-header" style="background: linear-gradient(135deg, #1e5631, #2a6b40); padding: 18px 24px; color: white; display: flex; justify-content: space-between; align-items: center;"><h3 style="margin: 0; font-size: 1.1rem;"><i class="fas fa-history"></i> Workflow History - ' + escapeHtml(claim.claimId) + '</h3><button class="modal-close" onclick="this.closest(\'.modal\').remove()" style="background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer;">&times;</button></div><div class="modal-body" style="padding: 24px; overflow-y: auto; flex: 1;"><div style="margin-bottom: 20px; padding: 15px; background: #f8fafc; border-radius: 12px;"><div><strong>Bus Number:</strong> ' + escapeHtml(claim.busNumber) + '</div><div><strong>Status:</strong> ' + (STATUS_LABELS[claim.settlementStatus] ? STATUS_LABELS[claim.settlementStatus].label : claim.settlementStatus) + '</div><div><strong>Total Steps:</strong> ' + logs.length + '</div></div>' + logsHtml + '</div><div class="modal-footer" style="padding: 16px 24px; background: #f8fafc; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid #e2e8f0;"><button class="btn btn-outline" onclick="this.closest(\'.modal\').remove()">Close</button></div></div>';
        document.body.appendChild(modal);
    }
    
    // ==================== UPDATE WORKFLOW UI ====================
    
    function updateWorkflowUI(claimId) {
        var claim = null;
        for (var i = 0; i < allClaims.length; i++) {
            if (allClaims[i].id === claimId) {
                claim = allClaims[i];
                break;
            }
        }
        if (!claim) return;
        
        var viewModal = document.getElementById('viewClaimModal');
        if (viewModal && !viewModal.classList.contains('hide')) {
            var content = document.getElementById('viewClaimContent');
            if (content) {
                var workflowContainer = content.querySelector('.workflow-container');
                if (workflowContainer) {
                    var newWorkflowHtml = renderClaimWorkflowUI(claim);
                    workflowContainer.outerHTML = newWorkflowHtml;
                }
            }
        }
    }
    
    // ==================== VIEW CLAIM DETAILS ====================
    
    function viewClaimDetails(claimId) {
        var claim = null;
        for (var i = 0; i < allClaims.length; i++) {
            if (allClaims[i].id === claimId) {
                claim = allClaims[i];
                break;
            }
        }
        if (!claim) {
            showToast('Claim not found!', 'error');
            return;
        }
        
        currentViewingClaimId = claimId;
        var modal = document.getElementById('viewClaimModal');
        var content = document.getElementById('viewClaimContent');
        if (!modal || !content) return;
        
        var docs = claimDocuments[claimId] || {};
        var documentsHtml = '<div style="margin-top: 15px;"><h4 style="font-size: 0.85rem; margin-bottom: 10px;"><i class="fas fa-paperclip"></i> Uploaded Documents</h4><div class="modal-documents-list">';
        var hasDocuments = false;
        for (var i = 0; i < DOCUMENT_TYPES.length; i++) {
            var doc = DOCUMENT_TYPES[i];
            if (docs[doc.id]) {
                hasDocuments = true;
                documentsHtml += '<div class="modal-doc-item"><div style="display: flex; align-items: center; gap: 8px; flex: 1;"><i class="fas ' + doc.icon + '"></i><span title="' + escapeHtml(docs[doc.id].name) + '">' + (docs[doc.id].name.length > 30 ? escapeHtml(docs[doc.id].name.substring(0, 27)) + '...' : escapeHtml(docs[doc.id].name)) + '</span></div><button class="download-doc-btn" onclick="ClaimsEnhanced.downloadDocument(\'' + claimId + '\', \'' + doc.id + '\')"><i class="fas fa-download"></i> Download</button></div>';
            }
        }
        if (!hasDocuments) {
            documentsHtml += '<div style="padding: 15px; text-align: center; color: var(--gray-500);">No documents uploaded for this claim</div>';
        }
        documentsHtml += '</div></div>';
        
        content.innerHTML = '<div class="claim-details-grid"><div class="detail-item"><div class="detail-label">Claim ID</div><div class="detail-value"><strong>' + escapeHtml(claim.claimId) + '</strong></div></div><div class="detail-item"><div class="detail-label">Status</div><div class="detail-value"><span class="status-badge ' + (STATUS_LABELS[claim.settlementStatus] ? STATUS_LABELS[claim.settlementStatus].class : 'status-pending') + '">' + (STATUS_LABELS[claim.settlementStatus] ? STATUS_LABELS[claim.settlementStatus].label : claim.settlementStatus) + '</span></div></div><div class="detail-item"><div class="detail-label">Attended Depot</div><div class="detail-value"><span class="depot-badge">' + escapeHtml(claim.attendedDepot || '-') + '</span></div></div><div class="detail-item"><div class="detail-label">Date of Accident</div><div class="detail-value">' + formatDateDMY(claim.claimDate) + '</div></div><div class="detail-item"><div class="detail-label">Place of Accident</div><div class="detail-value">' + escapeHtml(claim.accidentPlace || '-') + '</div></div><div class="detail-item"><div class="detail-label">Bus Number</div><div class="detail-value">' + escapeHtml(claim.busNumber || '-') + '</div></div><div class="detail-item"><div class="detail-label">Registration Number</div><div class="detail-value">' + escapeHtml(claim.registrationNumber || '-') + '</div></div><div class="detail-item"><div class="detail-label">Driver Name</div><div class="detail-value">' + escapeHtml(claim.driverName || '-') + '</div></div><div class="detail-item"><div class="detail-label">Driver PEN No</div><div class="detail-value">' + escapeHtml(claim.driverPenNo || '-') + '</div></div><div class="detail-item"><div class="detail-label">Insurance Company</div><div class="detail-value">' + escapeHtml(claim.insuranceCompany || '-') + '</div></div><div class="detail-item"><div class="detail-label">Policy Type</div><div class="detail-value">' + escapeHtml(claim.policyType || '-') + '</div></div><div class="detail-item"><div class="detail-label">Claim Amount</div><div class="detail-value">' + formatCurrency(claim.claimAmount) + '</div></div><div class="detail-item"><div class="detail-label">Settled Amount</div><div class="detail-value">' + formatCurrency(claim.settledAmount) + '</div></div><div class="detail-item"><div class="detail-label">Shortfall</div><div class="detail-value" style="color: #dc2626;">' + formatCurrency(claim.shortfall) + '</div></div>';
        
        if (claim.liability_confirmation_amount > 0) {
            content.innerHTML += '<div class="detail-item"><div class="detail-label">Liability Amount</div><div class="detail-value" style="color: #8b5cf6;">' + formatCurrency(claim.liability_confirmation_amount) + '</div></div>';
        }
        if (claim.liability_confirmed_by) {
            content.innerHTML += '<div class="detail-item"><div class="detail-label">Liability Confirmed By</div><div class="detail-value">' + escapeHtml(claim.liability_confirmed_by) + '</div></div>';
        }
        if (claim.settlement_confirmed_by) {
            content.innerHTML += '<div class="detail-item"><div class="detail-label">Settlement Confirmed By</div><div class="detail-value">' + escapeHtml(claim.settlement_confirmed_by) + '</div></div>';
        }
        
        content.innerHTML += '<div class="detail-item"><div class="detail-label">Surveyor</div><div class="detail-value">' + escapeHtml(claim.surveyorName || '-') + '</div></div><div class="detail-item"><div class="detail-label">Surveyor Mobile</div><div class="detail-value">' + escapeHtml(claim.surveyorMobile || '-') + '</div></div><div class="detail-item"><div class="detail-label">Intimation Date</div><div class="detail-value">' + (formatDateDMY(claim.intimationDate) || '-') + '</div></div><div class="detail-item"><div class="detail-label">Workshop</div><div class="detail-value">' + escapeHtml(claim.workshopName || '-') + '</div></div><div class="detail-item"><div class="detail-label">Priority</div><div class="detail-value">' + (claim.priority || 'low') + '</div></div><div class="detail-item"><div class="detail-label">Recovery Status</div><div class="detail-value">' + (claim.recoveryStatus || 'none') + '</div></div><div class="detail-item"><div class="detail-label">Recovery Amount</div><div class="detail-value">' + formatCurrency(claim.recoveryAmount) + '</div></div>';
        
        if (claim.recovery_updated_by) {
            content.innerHTML += '<div class="detail-item"><div class="detail-label">Recovery Updated By</div><div class="detail-value">' + escapeHtml(claim.recovery_updated_by) + '</div></div>';
        }
        
        content.innerHTML += '<div class="detail-item"><div class="detail-label">Remarks</div><div class="detail-value">' + escapeHtml(claim.remarks || 'No remarks') + '</div></div></div>';
        content.innerHTML += renderClaimWorkflowUI(claim);
        content.innerHTML += documentsHtml;
        
        modal.classList.remove('hide');
    }
    
    // ==================== DOWNLOAD DOCUMENT ====================
    
    function downloadDocument(claimId, docType) {
        var docs = claimDocuments[claimId];
        if (!docs || !docs[docType]) {
            showToast('Document not found', 'error');
            return;
        }
        var doc = docs[docType];
        var link = document.createElement('a');
        link.href = doc.data;
        link.download = doc.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast('Downloading ' + doc.name, 'success');
    }
    
    // ==================== FILTER FUNCTIONS ====================
    
    function getFilteredClaims() {
        var filtered = allClaims.slice();
        var user = getCurrentUser();
        var canViewAll = user.role === 'admin' || user.role === 'supervisor';
        
        if (!canViewAll && user.role === 'operator') {
            filtered = filtered.filter(function(c) { return c.attendedDepot === user.username; });
        } else if (!canViewAll && user.role === 'workshopincharge') {
            var mappedDepot = WORKSHOP_INCHARGE_MAPPING[user.username] ? WORKSHOP_INCHARGE_MAPPING[user.username].depot : user.username;
            filtered = filtered.filter(function(c) { return c.attendedDepot === mappedDepot; });
        }
        
        if (globalSearchTerm && globalSearchTerm.trim() !== '') {
            var term = globalSearchTerm.toLowerCase().trim();
            filtered = filtered.filter(function(c) {
                return (c.attendedDepot && c.attendedDepot.toLowerCase().indexOf(term) !== -1) ||
                       (c.claimId && c.claimId.toLowerCase().indexOf(term) !== -1) ||
                       (c.busNumber && c.busNumber.toLowerCase().indexOf(term) !== -1) ||
                       (c.driverName && c.driverName.toLowerCase().indexOf(term) !== -1) ||
                       (c.registrationNumber && c.registrationNumber.toLowerCase().indexOf(term) !== -1) ||
                       (c.accidentPlace && c.accidentPlace.toLowerCase().indexOf(term) !== -1);
            });
        }
        
        if (ledgerSearchTerm && ledgerSearchTerm.trim() !== '') {
            var term = ledgerSearchTerm.toLowerCase().trim();
            filtered = filtered.filter(function(c) {
                return (c.claimId && c.claimId.toLowerCase().indexOf(term) !== -1) ||
                       (c.busNumber && c.busNumber.toLowerCase().indexOf(term) !== -1) ||
                       (c.driverName && c.driverName.toLowerCase().indexOf(term) !== -1);
            });
        }
        
        if (currentStatusFilter && currentStatusFilter !== 'all') {
            filtered = filtered.filter(function(c) { return c.settlementStatus === currentStatusFilter; });
        }
        
        if (currentRecoveryFilter && currentRecoveryFilter !== 'all') {
            filtered = filtered.filter(function(c) { return c.recoveryStatus === currentRecoveryFilter; });
        }
        
        if (currentPriorityFilter && currentPriorityFilter !== 'all') {
            filtered = filtered.filter(function(c) { return c.priority === currentPriorityFilter; });
        }
        
        if (currentDepotFilter && currentDepotFilter !== 'all') {
            filtered = filtered.filter(function(c) { return c.attendedDepot === currentDepotFilter; });
        }
        
        if (ledgerDateFrom) {
            filtered = filtered.filter(function(c) { return c.claimDate >= ledgerDateFrom; });
        }
        if (ledgerDateTo) {
            filtered = filtered.filter(function(c) { return c.claimDate <= ledgerDateTo; });
        }
        
        filtered.sort(function(a, b) { return new Date(b.claimDate) - new Date(a.claimDate); });
        
        var resultCountSpan = document.getElementById('resultCount');
        if (resultCountSpan) resultCountSpan.innerText = filtered.length;
        
        return filtered;
    }
    
    // ==================== RENDER FUNCTIONS ====================
    
    function renderClaimsTable() {
        var tbody = document.getElementById('claimsTableBody');
        if (!tbody) return;
        
        filteredClaims = getFilteredClaims();
        var start = (currentPage - 1) * rowsPerPage;
        var end = Math.min(start + rowsPerPage, filteredClaims.length);
        var pageClaims = filteredClaims.slice(start, end);
        
        if (pageClaims.length === 0) {
            tbody.innerHTML = '<tr><td colspan="14" style="text-align:center;">No claims found</td></tr>';
            return;
        }
        
        tbody.innerHTML = '';
        var user = getCurrentUser();
        var canEditAll = user.role === 'admin' || user.role === 'supervisor';
        
        for (var i = 0; i < pageClaims.length; i++) {
            var claim = pageClaims[i];
            var row = tbody.insertRow();
            var serialNo = start + i + 1;
            var statusInfo = STATUS_LABELS[claim.settlementStatus] || STATUS_LABELS['pending'];
            var statusClass = statusInfo.class || 'status-pending';
            var statusLabel = statusInfo.label || claim.settlementStatus;
            var canEdit = canEditAll || claim.createdBy === user.username;
            
            row.insertCell(0).innerHTML = serialNo;
            row.insertCell(1).innerHTML = '<span class="depot-badge">' + escapeHtml(claim.attendedDepot || '-') + '</span>';
            row.insertCell(2).innerHTML = claim.claimId || '-';
            row.insertCell(3).innerHTML = formatDateDMY(claim.claimDate);
            row.insertCell(4).innerHTML = escapeHtml(claim.accidentPlace || '-');
            row.insertCell(5).innerHTML = escapeHtml(claim.busNumber || '-');
            row.insertCell(6).innerHTML = escapeHtml(claim.registrationNumber || '-');
            row.insertCell(7).innerHTML = escapeHtml(claim.driverName || '-');
            row.insertCell(8).innerHTML = escapeHtml(claim.driverPenNo || '-');
            row.insertCell(9).innerHTML = escapeHtml(claim.insuranceCompany || '-');
            row.insertCell(10).innerHTML = claim.policyType || '-';
            row.insertCell(11).innerHTML = formatCurrency(claim.claimAmount);
            row.insertCell(12).innerHTML = '<span class="status-badge ' + statusClass + '">' + statusLabel + '</span>';
            
            var actionsCell = row.insertCell(13);
            var actionsHtml = '<button class="action-btn view" onclick="ClaimsEnhanced.viewClaimDetails(\'' + claim.id + '\')" title="View Details"><i class="fas fa-eye"></i></button>';
            if (canEdit && claim.settlementStatus === 'pending') {
                actionsHtml += '<button class="action-btn edit" onclick="ClaimsEnhanced.editClaim(\'' + claim.id + '\')" title="Edit Claim"><i class="fas fa-edit"></i></button>';
            }
            if (canEditAll) {
                actionsHtml += '<button class="action-btn delete" onclick="ClaimsEnhanced.deleteClaim(\'' + claim.id + '\')" title="Delete Claim"><i class="fas fa-trash"></i></button>';
            }
            if (claim.settlementStatus === 'settled') {
                actionsHtml += '<button class="action-btn history" onclick="ClaimsEnhanced.viewWorkflowHistory(\'' + claim.id + '\')" title="View History" style="color: #8b5cf6;"><i class="fas fa-history"></i></button>';
            }
            actionsCell.innerHTML = actionsHtml;
        }
        
        updatePaginationInfo();
    }
    
    function updatePaginationInfo() {
        var totalRecords = filteredClaims.length;
        var totalPages = Math.ceil(totalRecords / rowsPerPage);
        var start = (currentPage - 1) * rowsPerPage + 1;
        var end = Math.min(currentPage * rowsPerPage, totalRecords);
        
        var pageStartSpan = document.getElementById('pageStart');
        var pageEndSpan = document.getElementById('pageEnd');
        var totalRecordsSpan = document.getElementById('totalRecords');
        var pageInfoSpan = document.getElementById('pageInfo');
        var prevBtn = document.getElementById('prevPageBtn');
        var nextBtn = document.getElementById('nextPageBtn');
        
        if (pageStartSpan) pageStartSpan.innerText = totalRecords > 0 ? start : 0;
        if (pageEndSpan) pageEndSpan.innerText = end;
        if (totalRecordsSpan) totalRecordsSpan.innerText = totalRecords;
        if (pageInfoSpan) pageInfoSpan.innerText = 'Page ' + currentPage + ' of ' + (totalPages || 1);
        if (prevBtn) prevBtn.disabled = currentPage === 1;
        if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
    }
    
    function updateStats() {
        var totalElem = document.getElementById('totalClaims');
        var pendingElem = document.getElementById('pendingClaims');
        var settledElem = document.getElementById('settledClaims');
        var recoveryElem = document.getElementById('recoveryPending');
        
        var total = allClaims.length;
        var pending = allClaims.filter(function(c) { return c.settlementStatus === 'pending' || c.settlementStatus === 'liability_confirmed'; }).length;
        var settled = allClaims.filter(function(c) { return c.settlementStatus === 'settled'; }).length;
        var recoveryPending = allClaims.filter(function(c) { return c.recoveryStatus !== 'none' && c.recoveryStatus !== 'recovered' && c.recoveryStatus !== 'waived'; }).length;
        
        if (totalElem) totalElem.innerText = total;
        if (pendingElem) pendingElem.innerText = pending;
        if (settledElem) settledElem.innerText = settled;
        if (recoveryElem) recoveryElem.innerText = recoveryPending;
    }
    
    // ==================== EDIT CLAIM ====================
    
    function editClaim(claimId) {
        var claim = null;
        for (var i = 0; i < allClaims.length; i++) {
            if (allClaims[i].id === claimId) {
                claim = allClaims[i];
                break;
            }
        }
        if (!claim) {
            showToast('Claim not found!', 'error');
            return;
        }
        
        var user = getCurrentUser();
        var canEdit = user.role === 'admin' || user.role === 'supervisor' || claim.createdBy === user.username;
        if (!canEdit || claim.settlementStatus !== 'pending') {
            showToast('You cannot edit this claim', 'error');
            return;
        }
        
        editingClaimId = claimId;
        document.getElementById('claimId').value = claim.id;
        document.getElementById('attendedDepot').value = claim.attendedDepot || '';
        document.getElementById('accidentDate').value = claim.claimDate || '';
        document.getElementById('accidentPlace').value = claim.accidentPlace || '';
        document.getElementById('busNumber').value = claim.busNumber || '';
        document.getElementById('registrationNumber').value = claim.registrationNumber || '';
        document.getElementById('driverName').value = claim.driverName || '';
        document.getElementById('driverPenNo').value = claim.driverPenNo || '';
        document.getElementById('insuranceCompany').value = claim.insuranceCompany || '';
        document.getElementById('policyType').value = claim.policyType || 'Comprehensive';
        document.getElementById('claimAmount').value = claim.claimAmount || 0;
        document.getElementById('surveyorName').value = claim.surveyorName || '';
        document.getElementById('surveyorMobile').value = claim.surveyorMobile || '';
        document.getElementById('intimationDate').value = claim.intimationDate || '';
        document.getElementById('workshopName').value = claim.workshopName || '';
        document.getElementById('settlementStatus').value = claim.settlementStatus || 'pending';
        document.getElementById('settledAmount').value = claim.settledAmount || 0;
        document.getElementById('recoveryStatus').value = claim.recoveryStatus || 'none';
        document.getElementById('recoveryAmount').value = claim.recoveryAmount || 0;
        document.getElementById('remarks').value = claim.remarks || '';
        document.getElementById('priority').value = claim.priority || 'medium';
        if (claim.waiverReason) document.getElementById('waiverReason').value = claim.waiverReason;
        
        calculateShortfall();
        toggleWaiverReason();
        
        var saveBtn = document.getElementById('saveClaimBtn');
        if (saveBtn) saveBtn.innerHTML = '<i class="fas fa-save"></i> Update Claim';
        
        showToast('Editing claim ' + claim.claimId, 'info');
        var claimEntryTab = document.querySelector('.main-tab[data-tab="entry"]');
        if (claimEntryTab) claimEntryTab.click();
    }
    
    // ==================== DELETE CLAIM ====================
    
    function deleteClaim(claimId) {
        var claim = null;
        for (var i = 0; i < allClaims.length; i++) {
            if (allClaims[i].id === claimId) {
                claim = allClaims[i];
                break;
            }
        }
        if (!claim) {
            showToast('Claim not found!', 'error');
            return;
        }
        
        var user = getCurrentUser();
        if (user.role !== 'admin' && user.role !== 'supervisor') {
            showToast('Only admin and supervisor can delete claims', 'error');
            return;
        }
        
        if (confirm('Are you sure you want to delete claim ' + claim.claimId + '? This action cannot be undone.')) {
            var index = -1;
            for (var i = 0; i < allClaims.length; i++) {
                if (allClaims[i].id === claimId) {
                    index = i;
                    break;
                }
            }
            if (index !== -1) {
                allClaims.splice(index, 1);
                saveClaimsToStorage();
                if (claimDocuments[claimId]) {
                    delete claimDocuments[claimId];
                    saveDocumentsToStorage();
                }
                addActivityLog('CLAIM_DELETED', 'Deleted claim ' + claim.claimId);
                showToast('Claim deleted successfully', 'success');
                renderClaimsTable();
                updateStats();
                renderAuditTrail();
            }
        }
    }
    
    // ==================== SAVE CLAIM ====================
    
    function saveClaim() {
        var claimIdField = document.getElementById('claimId');
        var claimId = claimIdField ? claimIdField.value : '';
        var isEdit = claimId && claimId !== '';
        
        var attendedDepot = document.getElementById('attendedDepot') ? document.getElementById('attendedDepot').value : '';
        var accidentDate = document.getElementById('accidentDate') ? document.getElementById('accidentDate').value : '';
        var accidentPlace = document.getElementById('accidentPlace') ? document.getElementById('accidentPlace').value : '';
        var busNumber = document.getElementById('busNumber') ? document.getElementById('busNumber').value : '';
        var registrationNumber = document.getElementById('registrationNumber') ? document.getElementById('registrationNumber').value : '';
        var driverName = document.getElementById('driverName') ? document.getElementById('driverName').value : '';
        var driverPenNo = document.getElementById('driverPenNo') ? document.getElementById('driverPenNo').value : '';
        var insuranceCompany = document.getElementById('insuranceCompany') ? document.getElementById('insuranceCompany').value : '';
        var policyType = document.getElementById('policyType') ? document.getElementById('policyType').value : 'Comprehensive';
        var claimAmount = parseFloat(document.getElementById('claimAmount') ? document.getElementById('claimAmount').value : 0);
        var surveyorName = document.getElementById('surveyorName') ? document.getElementById('surveyorName').value : '';
        var surveyorMobile = document.getElementById('surveyorMobile') ? document.getElementById('surveyorMobile').value : '';
        var intimationDate = document.getElementById('intimationDate') ? document.getElementById('intimationDate').value : '';
        var workshopName = document.getElementById('workshopName') ? document.getElementById('workshopName').value : '';
        var settlementStatus = document.getElementById('settlementStatus') ? document.getElementById('settlementStatus').value : 'pending';
        var settledAmount = parseFloat(document.getElementById('settledAmount') ? document.getElementById('settledAmount').value : 0);
        var recoveryStatus = document.getElementById('recoveryStatus') ? document.getElementById('recoveryStatus').value : 'none';
        var recoveryAmount = parseFloat(document.getElementById('recoveryAmount') ? document.getElementById('recoveryAmount').value : 0);
        var remarks = document.getElementById('remarks') ? document.getElementById('remarks').value : '';
        var priority = document.getElementById('priority') ? document.getElementById('priority').value : 'medium';
        var waiverReason = document.getElementById('waiverReason') ? document.getElementById('waiverReason').value : '';
        
        if (!attendedDepot) { showToast('Please select attended depot', 'error'); return; }
        if (!accidentPlace) { showToast('Please enter accident place', 'error'); return; }
        if (!busNumber) { showToast('Please enter bus number', 'error'); return; }
        if (!driverName) { showToast('Please enter driver name', 'error'); return; }
        
        if (surveyorMobile && !/^[6-9]\d{9}$/.test(surveyorMobile)) {
            showToast('Invalid mobile number format', 'error');
            return;
        }
        
        if (recoveryStatus === 'waived' && !waiverReason) {
            showToast('Waiver reason is required when recovery is waived', 'error');
            return;
        }
        
        // Check for duplicates
        var duplicates = checkDuplicateClaim(busNumber, accidentDate, isEdit ? claimId : null);
        if (duplicates.length > 0) {
            if (!showDuplicateWarning(busNumber, accidentDate, duplicates)) {
                return;
            }
        }
        
        var shortfall = claimAmount - settledAmount;
        var user = getCurrentUser();
        var claimData = {
            attendedDepot: attendedDepot,
            claimDate: accidentDate,
            accidentPlace: accidentPlace,
            busNumber: busNumber,
            registrationNumber: registrationNumber,
            driverName: driverName,
            driverPenNo: driverPenNo,
            insuranceCompany: insuranceCompany,
            policyType: policyType,
            claimAmount: claimAmount,
            surveyorName: surveyorName,
            surveyorMobile: surveyorMobile,
            intimationDate: intimationDate,
            workshopName: workshopName,
            settlementStatus: settlementStatus,
            settledAmount: settledAmount,
            recoveryStatus: recoveryStatus,
            recoveryAmount: recoveryAmount,
            remarks: remarks,
            priority: priority,
            shortfall: shortfall < 0 ? 0 : shortfall,
            liability_confirmation_amount: 0,
            liability_confirmation_date: null,
            liability_confirmed_by: null,
            liability_confirmed_at: null,
            liability_certificate_document: null,
            settlement_confirmed_by: null,
            settlement_confirmed_at: null,
            bank_statement_document: null,
            bank_statement_confirmed: false,
            settlement_remarks: null,
            recovery_updated_by: null,
            recovery_updated_at: null
        };
        
        if (recoveryStatus === 'waived') {
            claimData.waiverReason = waiverReason;
        }
        
        if (isEdit) {
            var index = -1;
            for (var i = 0; i < allClaims.length; i++) {
                if (allClaims[i].id === claimId) {
                    index = i;
                    break;
                }
            }
            if (index !== -1) {
                var oldClaim = allClaims[index];
                claimData.id = claimId;
                claimData.claimId = oldClaim.claimId;
                claimData.createdAt = oldClaim.createdAt;
                claimData.createdBy = oldClaim.createdBy;
                claimData.depot = oldClaim.depot;
                
                // Preserve workflow fields
                claimData.liability_confirmation_amount = oldClaim.liability_confirmation_amount || 0;
                claimData.liability_confirmation_date = oldClaim.liability_confirmation_date;
                claimData.liability_confirmed_by = oldClaim.liability_confirmed_by;
                claimData.liability_confirmed_at = oldClaim.liability_confirmed_at;
                claimData.liability_certificate_document = oldClaim.liability_certificate_document;
                claimData.settlement_confirmed_by = oldClaim.settlement_confirmed_by;
                claimData.settlement_confirmed_at = oldClaim.settlement_confirmed_at;
                claimData.bank_statement_document = oldClaim.bank_statement_document;
                claimData.bank_statement_confirmed = oldClaim.bank_statement_confirmed;
                claimData.settlement_remarks = oldClaim.settlement_remarks;
                claimData.recovery_updated_by = oldClaim.recovery_updated_by;
                claimData.recovery_updated_at = oldClaim.recovery_updated_at;
                
                allClaims[index] = claimData;
                showToast('Claim updated successfully', 'success');
                addActivityLog('CLAIM_UPDATED', 'Updated claim ' + oldClaim.claimId);
            }
        } else {
            var newId = String(Date.now());
            var newClaimNumber = getNextClaimNumber();
            claimData.id = newId;
            claimData.claimId = newClaimNumber;
            claimData.createdAt = new Date().toISOString();
            claimData.createdBy = user.username || 'system';
            claimData.depot = attendedDepot;
            allClaims.unshift(claimData);
            showToast('Claim added successfully. Claim ID: ' + newClaimNumber, 'success');
            addActivityLog('CLAIM_ADDED', 'Added new claim ' + newClaimNumber + ' for bus ' + busNumber + ' at depot ' + attendedDepot);
        }
        
        saveClaimsToStorage();
        resetClaimForm();
        
        var saveBtn = document.getElementById('saveClaimBtn');
        if (saveBtn) saveBtn.innerHTML = '<i class="fas fa-save"></i> Save Claim';
        
        renderClaimsTable();
        updateStats();
        renderAuditTrail();
        
        var ledgerTab = document.querySelector('.main-tab[data-tab="claims"]');
        if (ledgerTab) ledgerTab.click();
    }
    
    // ==================== RESET FORM ====================
    
    function resetClaimForm() {
        editingClaimId = null;
        var form = document.getElementById('claimForm');
        if (form) form.reset();
        var today = new Date().toISOString().split('T')[0];
        var accidentDate = document.getElementById('accidentDate');
        if (accidentDate) accidentDate.value = today;
        var shortfallDisplay = document.getElementById('calculatedShortfall');
        var totalDisplay = document.getElementById('totalCostDisplay');
        var settledDisplay = document.getElementById('settledAmountDisplay');
        if (shortfallDisplay) shortfallDisplay.innerHTML = '₹0';
        if (totalDisplay) totalDisplay.innerHTML = '₹0';
        if (settledDisplay) settledDisplay.innerHTML = '₹0';
        var waiverGroup = document.getElementById('waiverReasonGroup');
        if (waiverGroup) waiverGroup.style.display = 'none';
        var recoveryStatus = document.getElementById('recoveryStatus');
        if (recoveryStatus) recoveryStatus.value = 'none';
        var settlementStatus = document.getElementById('settlementStatus');
        if (settlementStatus) settlementStatus.value = 'pending';
        var claimIdField = document.getElementById('claimId');
        if (claimIdField) claimIdField.value = '';
        var saveBtn = document.getElementById('saveClaimBtn');
        if (saveBtn) saveBtn.innerHTML = '<i class="fas fa-save"></i> Save Claim';
        showToast('Form reset', 'info');
    }
    
    // ==================== CALCULATE SHORTFALL ====================
    
    function calculateShortfall() {
        var claimAmount = parseFloat(document.getElementById('claimAmount') ? document.getElementById('claimAmount').value : 0);
        var settledAmount = parseFloat(document.getElementById('settledAmount') ? document.getElementById('settledAmount').value : 0);
        var shortfall = Math.max(0, claimAmount - settledAmount);
        var shortfallDisplay = document.getElementById('calculatedShortfall');
        var totalDisplay = document.getElementById('totalCostDisplay');
        var settledDisplay = document.getElementById('settledAmountDisplay');
        if (shortfallDisplay) shortfallDisplay.innerHTML = formatCurrency(shortfall);
        if (totalDisplay) totalDisplay.innerHTML = formatCurrency(claimAmount);
        if (settledDisplay) settledDisplay.innerHTML = formatCurrency(settledAmount);
        return shortfall;
    }
    
    function toggleWaiverReason() {
        var recoveryStatus = document.getElementById('recoveryStatus') ? document.getElementById('recoveryStatus').value : '';
        var waiverGroup = document.getElementById('waiverReasonGroup');
        if (waiverGroup) {
            waiverGroup.style.display = recoveryStatus === 'waived' ? 'block' : 'none';
        }
    }
    
    // ==================== RENDER AUDIT TRAIL ====================
    
    function renderAuditTrail() {
        var tbody = document.getElementById('auditTrailBody');
        if (!tbody) return;
        if (auditTrail.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;">No audit records found</td></tr>';
            return;
        }
        tbody.innerHTML = '';
        var displayLogs = auditTrail.slice(0, 100);
        for (var i = 0; i < displayLogs.length; i++) {
            var log = displayLogs[i];
            var row = tbody.insertRow();
            row.insertCell(0).innerHTML = formatDateTimeDMY(log.timestamp);
            row.insertCell(1).innerHTML = log.claimNo || '-';
            row.insertCell(2).innerHTML = log.busNo || '-';
            row.insertCell(3).innerHTML = log.fieldName || '-';
            row.insertCell(4).innerHTML = escapeHtml(String(log.oldValue || '-'));
            row.insertCell(5).innerHTML = escapeHtml(String(log.newValue || '-'));
            row.insertCell(6).innerHTML = log.changedBy || '-';
            row.insertCell(7).innerHTML = log.role || '-';
        }
    }
    
    // ==================== DOCUMENT UPLOAD ====================
    
    function setupDocumentUpload() {
        for (var i = 0; i < DOCUMENT_TYPES.length; i++) {
            var doc = DOCUMENT_TYPES[i];
            var input = document.getElementById('doc_' + doc.id);
            if (input) {
                var newInput = input.cloneNode(true);
                input.parentNode.replaceChild(newInput, input);
                newInput.addEventListener('change', function(e, docId) {
                    return function() {
                        var claimIdField = document.getElementById('claimId');
                        var claimId = claimIdField ? claimIdField.value : null;
                        var tempId = 'temp_' + Date.now();
                        var storageId = (claimId && claimId !== '') ? claimId : tempId;
                        if (this.files && this.files[0]) {
                            var reader = new FileReader();
                            reader.onload = function(evt) {
                                if (!claimDocuments[storageId]) claimDocuments[storageId] = {};
                                claimDocuments[storageId][docId] = {
                                    name: this.files[0].name,
                                    data: evt.target.result,
                                    uploadDate: new Date().toISOString(),
                                    size: this.files[0].size,
                                    type: this.files[0].type,
                                    docType: DOCUMENT_TYPES.find(function(d) { return d.id === docId; }).name
                                };
                                saveDocumentsToStorage();
                                var statusSpan = document.getElementById('doc_' + docId + '_status');
                                if (statusSpan) {
                                    statusSpan.innerHTML = '<i class="fas fa-check-circle" style="color:#10b981;"></i> ' + this.files[0].name;
                                    statusSpan.style.color = '#10b981';
                                }
                                showToast(DOCUMENT_TYPES.find(function(d) { return d.id === docId; }).name + ' uploaded successfully', 'success');
                            }.bind(this);
                            reader.readAsDataURL(this.files[0]);
                        }
                    };
                }(newInput, doc.id));
            }
        }
    }
    
    function populateDocumentsGrid() {
        var container = document.getElementById('documentsGrid');
        if (!container) return;
        var html = '';
        for (var i = 0; i < DOCUMENT_TYPES.length; i++) {
            var doc = DOCUMENT_TYPES[i];
            html += '<div class="document-item"><div class="document-label"><i class="fas ' + doc.icon + '"></i> ' + doc.name + '</div><input type="file" id="doc_' + doc.id + '" class="document-input" accept="' + doc.accept + '"><div class="document-status" id="doc_' + doc.id + '_status"><i class="fas fa-cloud-upload-alt"></i> Not uploaded</div></div>';
        }
        container.innerHTML = html;
    }
    
    // ==================== POPULATE DEPOT DROPDOWNS ====================
    
    function populateDepotDropdowns() {
        var attendedDepotSelect = document.getElementById('attendedDepot');
        var ledgerDepotFilter = document.getElementById('ledgerDepotFilter');
        if (!attendedDepotSelect) return;
        
        var depots = ['TVM', 'KLM', 'PTA', 'EKM', 'KKD', 'TSR', 'CWS', 'RWM', 'RWA', 'RWE', 'RWK'];
        attendedDepotSelect.innerHTML = '<option value="">Select Depot</option>';
        if (ledgerDepotFilter) ledgerDepotFilter.innerHTML = '<option value="all">All Depots</option>';
        
        for (var i = 0; i < depots.length; i++) {
            attendedDepotSelect.innerHTML += '<option value="' + depots[i] + '">' + depots[i] + '</option>';
            if (ledgerDepotFilter) {
                ledgerDepotFilter.innerHTML += '<option value="' + depots[i] + '">' + depots[i] + '</option>';
            }
        }
        
        var user = getCurrentUser();
        if (user.role === 'operator' && user.username) {
            if (Array.from(attendedDepotSelect.options).some(function(opt) { return opt.value === user.username; })) {
                attendedDepotSelect.value = user.username;
            }
        }
    }
    
    // ==================== BUS SEARCH ====================
    
    function setupBusSearch() {
        var busNumberInput = document.getElementById('busNumber');
        var suggestionsDiv = document.getElementById('busSuggestions');
        if (!busNumberInput) return;
        
        var newInput = busNumberInput.cloneNode(true);
        busNumberInput.parentNode.replaceChild(newInput, busNumberInput);
        newInput.addEventListener('input', function() {
            var searchTerm = this.value.trim().toUpperCase();
            if (searchTerm.length < 2) {
                if (suggestionsDiv) suggestionsDiv.classList.remove('show');
                return;
            }
            var matches = availableBuses.filter(function(bus) {
                return bus.busNo && bus.busNo.toUpperCase().indexOf(searchTerm) !== -1;
            }).slice(0, 10);
            if (matches.length === 0) {
                if (suggestionsDiv) suggestionsDiv.classList.remove('show');
                return;
            }
            if (suggestionsDiv) {
                var html = '';
                for (var i = 0; i < matches.length; i++) {
                    var bus = matches[i];
                    html += '<div class="dropdown-suggestion" data-busno="' + escapeHtml(bus.busNo) + '" data-regno="' + escapeHtml(bus.regNo || '') + '"><strong>' + escapeHtml(bus.busNo) + '</strong><span style="display:block; font-size:0.7rem; color:#64748b;">' + escapeHtml(bus.regNo || '') + ' | ' + escapeHtml(bus.makeType || '') + ' | ' + escapeHtml(bus.depot || '') + '</span></div>';
                }
                suggestionsDiv.innerHTML = html;
                suggestionsDiv.classList.add('show');
                var suggestions = suggestionsDiv.querySelectorAll('.dropdown-suggestion');
                for (var j = 0; j < suggestions.length; j++) {
                    suggestions[j].addEventListener('click', function() {
                        var busNo = this.getAttribute('data-busno');
                        var regNo = this.getAttribute('data-regno');
                        newInput.value = busNo;
                        var regField = document.getElementById('registrationNumber');
                        if (regField) regField.value = regNo;
                        suggestionsDiv.classList.remove('show');
                    });
                }
            }
        });
        document.addEventListener('click', function(e) {
            if (suggestionsDiv && !newInput.contains(e.target) && !suggestionsDiv.contains(e.target)) {
                suggestionsDiv.classList.remove('show');
            }
        });
    }
    
    // ==================== FILTER TOGGLE ====================
    
    function setupFilterToggle() {
        var filterToggle = document.getElementById('filterToggle');
        var filterBody = document.getElementById('filterBody');
        if (filterToggle && filterBody) {
            var newToggle = filterToggle.cloneNode(true);
            filterToggle.parentNode.replaceChild(newToggle, filterToggle);
            newToggle.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                filterBody.classList.toggle('show');
                var icon = newToggle.querySelector('i:last-child');
                if (icon) {
                    if (filterBody.classList.contains('show')) {
                        icon.classList.remove('fa-chevron-down');
                        icon.classList.add('fa-chevron-up');
                    } else {
                        icon.classList.remove('fa-chevron-up');
                        icon.classList.add('fa-chevron-down');
                    }
                }
            });
        }
    }
    
    // ==================== EVENT LISTENERS ====================
    
    function setupEventListeners() {
        var saveBtn = document.getElementById('saveClaimBtn');
        var resetFormBtn = document.getElementById('resetFormBtn');
        var claimAmount = document.getElementById('claimAmount');
        var settledAmount = document.getElementById('settledAmount');
        var recoveryStatus = document.getElementById('recoveryStatus');
        var applyFiltersBtn = document.getElementById('applyFiltersBtn');
        var resetFiltersBtn = document.getElementById('resetFiltersBtn');
        var exportClaimsBtn = document.getElementById('exportClaimsBtn');
        var backupDataBtn = document.getElementById('backupDataBtn');
        var bulkUploadBtn = document.getElementById('bulkUploadBtn');
        var closeBulkModal = document.getElementById('closeBulkModal');
        var cancelBulkBtn = document.getElementById('cancelBulkBtn');
        var downloadTemplateBtn = document.getElementById('downloadTemplateBtn');
        var uploadBulkBtn = document.getElementById('uploadBulkBtn');
        var bulkExcelFile = document.getElementById('bulkExcelFile');
        var closeViewModalBtn = document.getElementById('closeViewModalBtn');
        var closeViewFooterBtn = document.getElementById('closeViewFooterBtn');
        var downloadAllDocsBtn = document.getElementById('downloadAllDocsBtn');
        var clearAuditLogBtn = document.getElementById('clearAuditLogBtn');
        
        if (saveBtn) {
            var newSaveBtn = saveBtn.cloneNode(true);
            saveBtn.parentNode.replaceChild(newSaveBtn, saveBtn);
            newSaveBtn.onclick = saveClaim;
        }
        if (resetFormBtn) {
            var newResetFormBtn = resetFormBtn.cloneNode(true);
            resetFormBtn.parentNode.replaceChild(newResetFormBtn, resetFormBtn);
            newResetFormBtn.onclick = resetClaimForm;
        }
        if (claimAmount) {
            var newClaimAmount = claimAmount.cloneNode(true);
            claimAmount.parentNode.replaceChild(newClaimAmount, claimAmount);
            newClaimAmount.oninput = calculateShortfall;
        }
        if (settledAmount) {
            var newSettledAmount = settledAmount.cloneNode(true);
            settledAmount.parentNode.replaceChild(newSettledAmount, settledAmount);
            newSettledAmount.oninput = calculateShortfall;
        }
        if (recoveryStatus) {
            var newRecoveryStatus = recoveryStatus.cloneNode(true);
            recoveryStatus.parentNode.replaceChild(newRecoveryStatus, recoveryStatus);
            newRecoveryStatus.onchange = toggleWaiverReason;
        }
        if (applyFiltersBtn) {
            var newApplyFiltersBtn = applyFiltersBtn.cloneNode(true);
            applyFiltersBtn.parentNode.replaceChild(newApplyFiltersBtn, applyFiltersBtn);
            newApplyFiltersBtn.onclick = applyFilters;
        }
        if (resetFiltersBtn) {
            var newResetFiltersBtn = resetFiltersBtn.cloneNode(true);
            resetFiltersBtn.parentNode.replaceChild(newResetFiltersBtn, resetFiltersBtn);
            newResetFiltersBtn.onclick = resetFilters;
        }
        if (exportClaimsBtn) {
            var newExportClaimsBtn = exportClaimsBtn.cloneNode(true);
            exportClaimsBtn.parentNode.replaceChild(newExportClaimsBtn, exportClaimsBtn);
            newExportClaimsBtn.onclick = exportToExcel;
        }
        if (backupDataBtn) {
            var newBackupDataBtn = backupDataBtn.cloneNode(true);
            backupDataBtn.parentNode.replaceChild(newBackupDataBtn, backupDataBtn);
            newBackupDataBtn.onclick = backupData;
        }
        if (bulkUploadBtn) {
            var newBulkUploadBtn = bulkUploadBtn.cloneNode(true);
            bulkUploadBtn.parentNode.replaceChild(newBulkUploadBtn, bulkUploadBtn);
            newBulkUploadBtn.onclick = function() {
                var modal = document.getElementById('bulkUploadModal');
                if (modal) modal.classList.remove('hide');
            };
        }
        if (closeBulkModal) {
            var newCloseBulkModal = closeBulkModal.cloneNode(true);
            closeBulkModal.parentNode.replaceChild(newCloseBulkModal, closeBulkModal);
            newCloseBulkModal.onclick = function() {
                var modal = document.getElementById('bulkUploadModal');
                if (modal) modal.classList.add('hide');
            };
        }
        if (cancelBulkBtn) {
            var newCancelBulkBtn = cancelBulkBtn.cloneNode(true);
            cancelBulkBtn.parentNode.replaceChild(newCancelBulkBtn, cancelBulkBtn);
            newCancelBulkBtn.onclick = function() {
                var modal = document.getElementById('bulkUploadModal');
                if (modal) modal.classList.add('hide');
            };
        }
        if (downloadTemplateBtn) {
            var newDownloadTemplateBtn = downloadTemplateBtn.cloneNode(true);
            downloadTemplateBtn.parentNode.replaceChild(newDownloadTemplateBtn, downloadTemplateBtn);
            newDownloadTemplateBtn.onclick = downloadTemplate;
        }
        if (uploadBulkBtn) {
            var newUploadBulkBtn = uploadBulkBtn.cloneNode(true);
            uploadBulkBtn.parentNode.replaceChild(newUploadBulkBtn, uploadBulkBtn);
            newUploadBulkBtn.onclick = function() {
                if (bulkExcelFile && bulkExcelFile.files && bulkExcelFile.files[0]) {
                    processBulkUpload(bulkExcelFile.files[0]);
                } else {
                    showToast('Please select a file', 'warning');
                }
            };
        }
        if (closeViewModalBtn) {
            var newCloseViewModalBtn = closeViewModalBtn.cloneNode(true);
            closeViewModalBtn.parentNode.replaceChild(newCloseViewModalBtn, closeViewModalBtn);
            newCloseViewModalBtn.onclick = function() {
                var modal = document.getElementById('viewClaimModal');
                if (modal) modal.classList.add('hide');
            };
        }
        if (closeViewFooterBtn) {
            var newCloseViewFooterBtn = closeViewFooterBtn.cloneNode(true);
            closeViewFooterBtn.parentNode.replaceChild(newCloseViewFooterBtn, closeViewFooterBtn);
            newCloseViewFooterBtn.onclick = function() {
                var modal = document.getElementById('viewClaimModal');
                if (modal) modal.classList.add('hide');
            };
        }
        if (downloadAllDocsBtn) {
            var newDownloadAllDocsBtn = downloadAllDocsBtn.cloneNode(true);
            downloadAllDocsBtn.parentNode.replaceChild(newDownloadAllDocsBtn, downloadAllDocsBtn);
            newDownloadAllDocsBtn.onclick = function() {
                if (window.currentViewingClaimId) {
                    downloadAllDocumentsAsZip(window.currentViewingClaimId);
                }
            };
        }
        if (clearAuditLogBtn) {
            var newClearAuditLogBtn = clearAuditLogBtn.cloneNode(true);
            clearAuditLogBtn.parentNode.replaceChild(newClearAuditLogBtn, clearAuditLogBtn);
            newClearAuditLogBtn.onclick = function() {
                if (confirm('Clear all audit logs?')) {
                    auditTrail = [];
                    localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(auditTrail));
                    renderAuditTrail();
                    showToast('Audit log cleared', 'success');
                }
            };
        }
        
        // Pagination
        var prevBtn = document.getElementById('prevPageBtn');
        var nextBtn = document.getElementById('nextPageBtn');
        var rowsSelect = document.getElementById('rowsPerPageSelect');
        if (prevBtn) {
            var newPrevBtn = prevBtn.cloneNode(true);
            prevBtn.parentNode.replaceChild(newPrevBtn, prevBtn);
            newPrevBtn.onclick = function() {
                if (currentPage > 1) { currentPage--; renderClaimsTable(); }
            };
        }
        if (nextBtn) {
            var newNextBtn = nextBtn.cloneNode(true);
            nextBtn.parentNode.replaceChild(newNextBtn, nextBtn);
            newNextBtn.onclick = function() {
                var totalPages = Math.ceil(filteredClaims.length / rowsPerPage);
                if (currentPage < totalPages) { currentPage++; renderClaimsTable(); }
            };
        }
        if (rowsSelect) {
            var newRowsSelect = rowsSelect.cloneNode(true);
            rowsSelect.parentNode.replaceChild(newRowsSelect, rowsSelect);
            newRowsSelect.onchange = function(e) {
                rowsPerPage = parseInt(e.target.value);
                currentPage = 1;
                renderClaimsTable();
            };
        }
        
        // Navigation
        var homeBtn = document.getElementById('homeBtn');
        var fleetManagerBtn = document.getElementById('fleetManagerBtn');
        var dockPositionBtn = document.getElementById('dockPositionBtn');
        var logoutBtn = document.getElementById('logoutBtn');
        var darkModeToggle = document.getElementById('darkModeToggle');
        
        if (homeBtn) {
            var newHomeBtn = homeBtn.cloneNode(true);
            homeBtn.parentNode.replaceChild(newHomeBtn, homeBtn);
            newHomeBtn.onclick = function() { window.location.href = 'home.html'; };
        }
        if (fleetManagerBtn) {
            var newFleetManagerBtn = fleetManagerBtn.cloneNode(true);
            fleetManagerBtn.parentNode.replaceChild(newFleetManagerBtn, fleetManagerBtn);
            newFleetManagerBtn.onclick = function() { window.location.href = 'index.html'; };
        }
        if (dockPositionBtn) {
            var newDockPositionBtn = dockPositionBtn.cloneNode(true);
            dockPositionBtn.parentNode.replaceChild(newDockPositionBtn, dockPositionBtn);
            newDockPositionBtn.onclick = function() { window.location.href = 'dockposition.html'; };
        }
        if (logoutBtn) {
            var newLogoutBtn = logoutBtn.cloneNode(true);
            logoutBtn.parentNode.replaceChild(newLogoutBtn, logoutBtn);
            newLogoutBtn.onclick = function() {
                addActivityLog('LOGOUT', 'User logged out');
                localStorage.removeItem('rtcCurrentUser');
                window.location.href = 'login.html';
            };
        }
        if (darkModeToggle) {
            var newDarkModeToggle = darkModeToggle.cloneNode(true);
            darkModeToggle.parentNode.replaceChild(newDarkModeToggle, darkModeToggle);
            newDarkModeToggle.onclick = function() {
                document.body.classList.toggle('dark-mode');
                localStorage.setItem('darkMode', document.body.classList.contains('dark-mode'));
            };
        }
        
        // Tab switching
        var mainTabs = document.querySelectorAll('.main-tab');
        for (var i = 0; i < mainTabs.length; i++) {
            var tab = mainTabs[i];
            var newTab = tab.cloneNode(true);
            tab.parentNode.replaceChild(newTab, tab);
            newTab.onclick = function() {
                var targetTab = this.getAttribute('data-tab');
                document.querySelectorAll('.main-tab').forEach(function(t) { t.classList.remove('active'); });
                this.classList.add('active');
                document.querySelectorAll('.tab-content').forEach(function(c) { c.classList.remove('active'); });
                var activeContent = document.getElementById('tab-' + targetTab);
                if (activeContent) activeContent.classList.add('active');
                if (targetTab === 'reports') {
                    renderDepotAnalytics();
                    renderDriverAnalytics();
                }
                if (targetTab === 'audit') renderAuditTrail();
                if (targetTab === 'claims') renderClaimsTable();
            };
        }
        
        // Global search
        var globalSearchInput = document.getElementById('globalSearchInput');
        if (globalSearchInput) {
            var newGlobalSearchInput = globalSearchInput.cloneNode(true);
            globalSearchInput.parentNode.replaceChild(newGlobalSearchInput, globalSearchInput);
            var searchTimeout;
            newGlobalSearchInput.oninput = function() {
                clearTimeout(searchTimeout);
                searchTimeout = setTimeout(function() {
                    globalSearchTerm = newGlobalSearchInput.value;
                    currentPage = 1;
                    renderClaimsTable();
                }, 300);
            };
        }
        var clearSearchBtn = document.getElementById('clearSearchBtn');
        if (clearSearchBtn) {
            var newClearSearchBtn = clearSearchBtn.cloneNode(true);
            clearSearchBtn.parentNode.replaceChild(newClearSearchBtn, clearSearchBtn);
            newClearSearchBtn.onclick = function() {
                globalSearchTerm = '';
                if (globalSearchInput) globalSearchInput.value = '';
                currentPage = 1;
                renderClaimsTable();
                showToast('Search cleared', 'success');
            };
        }
        
        // Filter buttons
        var applyFiltersBtn2 = document.getElementById('applyFiltersBtn');
        if (applyFiltersBtn2) {
            var newApplyFiltersBtn2 = applyFiltersBtn2.cloneNode(true);
            applyFiltersBtn2.parentNode.replaceChild(newApplyFiltersBtn2, applyFiltersBtn2);
            newApplyFiltersBtn2.onclick = applyFilters;
        }
        var resetFiltersBtn2 = document.getElementById('resetFiltersBtn');
        if (resetFiltersBtn2) {
            var newResetFiltersBtn2 = resetFiltersBtn2.cloneNode(true);
            resetFiltersBtn2.parentNode.replaceChild(newResetFiltersBtn2, resetFiltersBtn2);
            newResetFiltersBtn2.onclick = resetFilters;
        }
    }
    
    // ==================== FILTER FUNCTIONS ====================
    
    function applyFilters() {
        var searchInput = document.getElementById('ledgerSearchInput');
        var statusFilter = document.getElementById('ledgerStatusFilter');
        var recoveryFilter = document.getElementById('ledgerRecoveryFilter');
        var priorityFilter = document.getElementById('ledgerPriorityFilter');
        var depotFilter = document.getElementById('ledgerDepotFilter');
        var dateFrom = document.getElementById('ledgerDateFrom');
        var dateTo = document.getElementById('ledgerDateTo');
        
        ledgerSearchTerm = searchInput ? searchInput.value : '';
        currentStatusFilter = statusFilter ? statusFilter.value : 'all';
        currentRecoveryFilter = recoveryFilter ? recoveryFilter.value : 'all';
        currentPriorityFilter = priorityFilter ? priorityFilter.value : 'all';
        currentDepotFilter = depotFilter ? depotFilter.value : 'all';
        ledgerDateFrom = dateFrom ? dateFrom.value : '';
        ledgerDateTo = dateTo ? dateTo.value : '';
        currentPage = 1;
        renderClaimsTable();
        showToast('Filters applied', 'success');
    }
    
    function resetFilters() {
        var searchInput = document.getElementById('ledgerSearchInput');
        var statusFilter = document.getElementById('ledgerStatusFilter');
        var recoveryFilter = document.getElementById('ledgerRecoveryFilter');
        var priorityFilter = document.getElementById('ledgerPriorityFilter');
        var depotFilter = document.getElementById('ledgerDepotFilter');
        var dateFrom = document.getElementById('ledgerDateFrom');
        var dateTo = document.getElementById('ledgerDateTo');
        
        if (searchInput) searchInput.value = '';
        if (statusFilter) statusFilter.value = 'all';
        if (recoveryFilter) recoveryFilter.value = 'all';
        if (priorityFilter) priorityFilter.value = 'all';
        if (depotFilter) depotFilter.value = 'all';
        if (dateFrom) dateFrom.value = '';
        if (dateTo) dateTo.value = '';
        
        ledgerSearchTerm = '';
        currentStatusFilter = 'all';
        currentRecoveryFilter = 'all';
        currentPriorityFilter = 'all';
        currentDepotFilter = 'all';
        ledgerDateFrom = '';
        ledgerDateTo = '';
        currentPage = 1;
        renderClaimsTable();
        showToast('Filters reset', 'success');
    }
    
    // ==================== EXPORT FUNCTIONS ====================
    
    function exportToExcel() {
        if (filteredClaims.length === 0) {
            showToast('No data to export!', 'warning');
            return;
        }
        var exportData = [];
        for (var i = 0; i < filteredClaims.length; i++) {
            var claim = filteredClaims[i];
            exportData.push({
                'Sl No': i + 1,
                'Attended Depot': claim.attendedDepot,
                'Claim ID': claim.claimId,
                'Claim Date': formatDateDMY(claim.claimDate),
                'Accident Place': claim.accidentPlace,
                'Bus Number': claim.busNumber,
                'Registration Number': claim.registrationNumber,
                'Driver Name': claim.driverName,
                'Driver PEN No': claim.driverPenNo,
                'Insurance Company': claim.insuranceCompany,
                'Policy Type': claim.policyType,
                'Claim Amount (₹)': claim.claimAmount,
                'Settled Amount (₹)': claim.settledAmount,
                'Shortfall (₹)': claim.shortfall,
                'Settlement Status': claim.settlementStatus,
                'Liability Amount (₹)': claim.liability_confirmation_amount || 0,
                'Recovery Status': claim.recoveryStatus,
                'Recovery Amount (₹)': claim.recoveryAmount,
                'Surveyor Name': claim.surveyorName,
                'Surveyor Mobile': claim.surveyorMobile,
                'Intimation Date': formatDateDMY(claim.intimationDate),
                'Workshop Name': claim.workshopName,
                'Priority': claim.priority,
                'Remarks': claim.remarks
            });
        }
        var ws = XLSX.utils.json_to_sheet(exportData);
        var wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Claims Data');
        XLSX.writeFile(wb, 'claims_export_' + new Date().toISOString().slice(0,10) + '.xlsx');
        showToast('Exported ' + filteredClaims.length + ' claims!', 'success');
        addActivityLog('CLAIMS_EXPORT', 'Exported ' + filteredClaims.length + ' claims to Excel');
    }
    
    function backupData() {
        var backup = {
            timestamp: new Date().toISOString(),
            version: '3.0',
            claims: allClaims,
            auditTrail: auditTrail,
            documents: claimDocuments,
            workflowLogs: workflowLogs
        };
        var blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'claims_backup_' + new Date().toISOString().slice(0,19).replace(/:/g, '-') + '.json';
        a.click();
        URL.revokeObjectURL(url);
        showToast('Backup created!', 'success');
    }
    
    function downloadTemplate() {
        var template = [{
            'Attended Depot': 'TVM',
            'Claim Date': '15/01/2026',
            'Accident Place': 'Example Junction',
            'Bus Number': 'ATC001',
            'Registration Number': 'KL-01-AB-1234',
            'Driver Name': 'John Doe',
            'Driver PEN No': 'G12345',
            'Insurance Company': 'United India Insurance',
            'Policy Type': 'Comprehensive',
            'Claim Amount': 50000,
            'Surveyor Name': 'Sample Surveyor',
            'Surveyor Mobile': '9876543210',
            'Intimation Date': '16/01/2026',
            'Workshop Name': 'Central Workshop',
            'Settlement Status': 'pending',
            'Remarks': 'Sample claim'
        }];
        var ws = XLSX.utils.json_to_sheet(template);
        var wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Claims Template');
        XLSX.writeFile(wb, 'claims_upload_template.xlsx');
        showToast('Template downloaded', 'success');
    }
    
    function processBulkUpload(file) {
        var reader = new FileReader();
        reader.onload = function(e) {
            var data = new Uint8Array(e.target.result);
            var workbook = XLSX.read(data, { type: 'array' });
            var sheet = workbook.Sheets[workbook.SheetNames[0]];
            var rows = XLSX.utils.sheet_to_json(sheet);
            if (rows.length === 0) {
                showToast('No data found', 'error');
                return;
            }
            var successCount = 0;
            var errors = [];
            var user = getCurrentUser();
            
            for (var i = 0; i < rows.length; i++) {
                try {
                    var row = rows[i];
                    var claimDate = row['Claim Date'] || '';
                    if (claimDate && claimDate.indexOf('/') !== -1) {
                        var parts = claimDate.split('/');
                        claimDate = parts[2] + '-' + parts[1] + '-' + parts[0];
                    }
                    var intimationDate = row['Intimation Date'] || '';
                    if (intimationDate && intimationDate.indexOf('/') !== -1) {
                        var parts2 = intimationDate.split('/');
                        intimationDate = parts2[2] + '-' + parts2[1] + '-' + parts2[0];
                    }
                    var attendedDepot = row['Attended Depot'] || user.depot || 'TVM';
                    
                    var newClaim = {
                        id: String(Date.now() + Math.random()),
                        claimId: getNextClaimNumber(),
                        attendedDepot: attendedDepot,
                        claimDate: claimDate,
                        accidentPlace: row['Accident Place'] || '',
                        busNumber: row['Bus Number'] || '',
                        registrationNumber: row['Registration Number'] || '',
                        driverName: row['Driver Name'] || '',
                        driverPenNo: row['Driver PEN No'] || '',
                        insuranceCompany: row['Insurance Company'] || 'Unknown',
                        policyType: row['Policy Type'] || 'Comprehensive',
                        claimAmount: parseFloat(row['Claim Amount'] || 0),
                        surveyorName: row['Surveyor Name'] || '',
                        surveyorMobile: row['Surveyor Mobile'] || '',
                        intimationDate: intimationDate,
                        workshopName: row['Workshop Name'] || '',
                        settlementStatus: row['Settlement Status'] || 'pending',
                        settledAmount: 0,
                        recoveryStatus: 'none',
                        recoveryAmount: 0,
                        remarks: row['Remarks'] || '',
                        priority: 'medium',
                        settlementDate: '',
                        shortfall: parseFloat(row['Claim Amount'] || 0),
                        depot: user.depot || '',
                        createdAt: new Date().toISOString(),
                        createdBy: user.username || 'system',
                        liability_confirmation_amount: 0,
                        liability_confirmation_date: null,
                        liability_confirmed_by: null,
                        liability_confirmed_at: null,
                        liability_certificate_document: null,
                        settlement_confirmed_by: null,
                        settlement_confirmed_at: null,
                        bank_statement_document: null,
                        bank_statement_confirmed: false,
                        settlement_remarks: null,
                        recovery_updated_by: null,
                        recovery_updated_at: null
                    };
                    newClaim.shortfall = newClaim.claimAmount;
                    allClaims.push(newClaim);
                    successCount++;
                } catch(err) {
                    errors.push('Row ' + (i + 2) + ': ' + err.message);
                }
            }
            
            saveClaimsToStorage();
            renderClaimsTable();
            updateStats();
            var modal = document.getElementById('bulkUploadModal');
            if (modal) modal.classList.add('hide');
            if (errors.length > 0) {
                showToast('Uploaded ' + successCount + ' claims with ' + errors.length + ' errors', 'warning');
                console.error('Bulk upload errors:', errors);
            } else {
                showToast('Successfully uploaded ' + successCount + ' claims!', 'success');
            }
        };
        reader.readAsArrayBuffer(file);
    }
    
    function downloadAllDocumentsAsZip(claimId) {
        var docs = claimDocuments[claimId];
        if (!docs || Object.keys(docs).length === 0) {
            showToast('No documents to download', 'warning');
            return;
        }
        showToast('Preparing ZIP file...', 'info');
        try {
            var zip = new JSZip();
            var claim = null;
            for (var i = 0; i < allClaims.length; i++) {
                if (allClaims[i].id === claimId) {
                    claim = allClaims[i];
                    break;
                }
            }
            var folderName = 'Claim_' + (claim ? claim.claimId : claimId) + '_Documents';
            
            for (var key in docs) {
                if (docs.hasOwnProperty(key)) {
                    var doc = docs[key];
                    var base64Data = doc.data.split(',')[1];
                    var fileName = key + '_' + doc.name;
                    zip.file(folderName + '/' + fileName, base64Data, { base64: true });
                }
            }
            zip.generateAsync({ type: 'blob' }).then(function(content) {
                saveAs(content, folderName + '.zip');
                showToast('ZIP file downloaded!', 'success');
            });
        } catch(error) {
            console.error('ZIP creation error:', error);
            showToast('Error creating ZIP file', 'error');
        }
    }
    
    // ==================== ANALYTICS FUNCTIONS ====================
    
    function renderDepotAnalytics() {
        var tbody = document.getElementById('depotAnalyticsBody');
        if (!tbody) return;
        var filteredClaims = getFilteredClaims();
        var depotStats = {};
        for (var i = 0; i < filteredClaims.length; i++) {
            var claim = filteredClaims[i];
            var depot = claim.attendedDepot || 'Unknown';
            if (!depotStats[depot]) {
                depotStats[depot] = {
                    totalClaims: 0,
                    totalClaimAmount: 0,
                    totalSettledAmount: 0,
                    totalPendingAmount: 0,
                    totalRecoveryAmount: 0,
                    recoveryPendingAmount: 0,
                    recoveredAmount: 0
                };
            }
            var stats = depotStats[depot];
            stats.totalClaims++;
            stats.totalClaimAmount += claim.claimAmount;
            stats.totalSettledAmount += claim.settledAmount;
            if (claim.settlementStatus === 'pending' || claim.settlementStatus === 'liability_confirmed') {
                stats.totalPendingAmount += claim.claimAmount - claim.settledAmount;
            }
            if (claim.recoveryStatus === 'recovered') {
                stats.recoveredAmount += claim.recoveryAmount;
            } else if (claim.recoveryStatus === 'pending' || claim.recoveryStatus === 'initiated') {
                stats.recoveryPendingAmount += claim.recoveryAmount;
            }
            stats.totalRecoveryAmount += claim.recoveryAmount;
        }
        var depotsArray = Object.keys(depotStats).map(function(depot) {
            var stats = depotStats[depot];
            var recoveryEfficiency = stats.totalRecoveryAmount > 0 ? (stats.recoveredAmount / stats.totalRecoveryAmount) * 100 : 0;
            return { depot: depot, ...stats, recoveryEfficiency: Math.round(recoveryEfficiency), totalPendingAmount: stats.totalPendingAmount };
        });
        depotsArray.sort(function(a, b) { return b.totalClaimAmount - a.totalClaimAmount; });
        
        if (depotsArray.length === 0) {
            tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;">No data available</td></tr>';
            return;
        }
        tbody.innerHTML = '';
        for (var i = 0; i < depotsArray.length; i++) {
            var depot = depotsArray[i];
            var row = tbody.insertRow();
            var rank = i + 1;
            var isTopDepot = rank <= 3;
            row.insertCell(0).innerHTML = rank + (isTopDepot ? '<span class="top-depot-badge">TOP</span>' : '');
            row.insertCell(1).innerHTML = '<strong>' + escapeHtml(depot.depot) + '</strong>';
            row.insertCell(2).innerHTML = depot.totalClaims;
            row.insertCell(3).innerHTML = formatCurrency(depot.totalClaimAmount);
            row.insertCell(4).innerHTML = formatCurrency(depot.totalSettledAmount);
            row.insertCell(5).innerHTML = formatCurrency(depot.totalPendingAmount);
            row.insertCell(6).innerHTML = formatCurrency(depot.totalRecoveryAmount);
            row.insertCell(7).innerHTML = formatCurrency(depot.recoveryPendingAmount);
            var efficiencyClass = depot.recoveryEfficiency >= 70 ? 'color: #10b981; font-weight: bold;' : (depot.recoveryEfficiency >= 40 ? 'color: #f59e0b; font-weight: bold;' : 'color: #dc2626; font-weight: bold;');
            row.insertCell(8).innerHTML = '<span style="' + efficiencyClass + '">' + depot.recoveryEfficiency + '%</span>';
            row.insertCell(9).innerHTML = '<button class="btn-sm btn-outline drill-link" onclick="ClaimsEnhanced.showDepotClaims(\'' + escapeHtml(depot.depot) + '\')"><i class="fas fa-eye"></i> View Claims</button>';
        }
    }
    
    function renderDriverAnalytics() {
        var tbody = document.getElementById('driverAnalyticsBody');
        if (!tbody) return;
        var filteredClaims = getFilteredClaims();
        var driverStats = {};
        for (var i = 0; i < filteredClaims.length; i++) {
            var claim = filteredClaims[i];
            var penNo = claim.driverPenNo || 'Unknown';
            var driverName = claim.driverName || 'Unknown';
            if (!driverStats[penNo]) {
                driverStats[penNo] = {
                    driverName: driverName,
                    penNo: penNo,
                    totalClaims: 0,
                    totalClaimAmount: 0,
                    totalSettledAmount: 0,
                    pendingAmount: 0,
                    totalRecoveryAmount: 0,
                    recoveryPendingAmount: 0
                };
            }
            var stats = driverStats[penNo];
            stats.totalClaims++;
            stats.totalClaimAmount += claim.claimAmount;
            stats.totalSettledAmount += claim.settledAmount;
            if (claim.settlementStatus === 'pending' || claim.settlementStatus === 'liability_confirmed') {
                stats.pendingAmount += claim.claimAmount - claim.settledAmount;
            }
            if (claim.recoveryStatus === 'pending' || claim.recoveryStatus === 'initiated') {
                stats.recoveryPendingAmount += claim.recoveryAmount;
            }
            stats.totalRecoveryAmount += claim.recoveryAmount;
        }
        var driversArray = Object.values(driverStats);
        driversArray.sort(function(a, b) { return b.totalClaimAmount - a.totalClaimAmount; });
        
        var searchTerm = document.getElementById('driverSearchInput') ? document.getElementById('driverSearchInput').value.toLowerCase().trim() : '';
        var filteredDrivers = driversArray;
        if (searchTerm) {
            filteredDrivers = driversArray.filter(function(d) {
                return d.driverName.toLowerCase().indexOf(searchTerm) !== -1 || d.penNo.toLowerCase().indexOf(searchTerm) !== -1;
            });
        }
        
        if (filteredDrivers.length === 0) {
            tbody.innerHTML = '<tr><td colspan="11" style="text-align:center;">No driver data available</td></tr>';
            return;
        }
        tbody.innerHTML = '';
        for (var i = 0; i < filteredDrivers.length; i++) {
            var driver = filteredDrivers[i];
            var row = tbody.insertRow();
            var serialNo = i + 1;
            var isHighRisk = driver.totalClaims >= 2;
            row.insertCell(0).innerHTML = serialNo;
            row.insertCell(1).innerHTML = '<strong>' + escapeHtml(driver.driverName) + '</strong>';
            row.insertCell(2).innerHTML = escapeHtml(driver.penNo);
            row.insertCell(3).innerHTML = driver.totalClaims;
            row.insertCell(4).innerHTML = formatCurrency(driver.totalClaimAmount);
            row.insertCell(5).innerHTML = formatCurrency(driver.totalSettledAmount);
            row.insertCell(6).innerHTML = formatCurrency(driver.pendingAmount);
            row.insertCell(7).innerHTML = formatCurrency(driver.totalRecoveryAmount);
            row.insertCell(8).innerHTML = formatCurrency(driver.recoveryPendingAmount);
            row.insertCell(9).innerHTML = isHighRisk ? '<span class="high-risk-badge"><i class="fas fa-exclamation-triangle"></i> High Risk</span>' : '<span style="color:#10b981;"><i class="fas fa-check-circle"></i> Low Risk</span>';
            row.insertCell(10).innerHTML = '<button class="btn-sm btn-outline drill-link" onclick="ClaimsEnhanced.showDriverClaims(\'' + escapeHtml(driver.penNo) + '\')"><i class="fas fa-eye"></i> View Claims</button>';
        }
    }
    
    function showDepotClaims(depotName) {
        var filtered = allClaims.filter(function(c) { return c.attendedDepot === depotName; });
        if (filtered.length === 0) {
            showToast('No claims found for this depot', 'warning');
            return;
        }
        var message = '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n';
        message += '              CLAIMS FOR DEPOT: ' + depotName + '\n';
        message += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n';
        for (var i = 0; i < Math.min(filtered.length, 20); i++) {
            var claim = filtered[i];
            message += (i + 1) + '. Claim ID: ' + claim.claimId + '\n';
            message += '   Date: ' + formatDateDMY(claim.claimDate) + ' | Bus: ' + claim.busNumber + '\n';
            message += '   Driver: ' + claim.driverName + ' | Amount: ' + formatCurrency(claim.claimAmount) + '\n';
            message += '   Status: ' + claim.settlementStatus + ' | Recovery: ' + claim.recoveryStatus + '\n';
            message += '   ───────────────────────────────────────────────\n';
        }
        if (filtered.length > 20) {
            message += '\n... and ' + (filtered.length - 20) + ' more claims\n';
        }
        message += '\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n';
        message += 'Total Claims: ' + filtered.length + '\n';
        message += 'Total Amount: ' + formatCurrency(filtered.reduce(function(sum, c) { return sum + c.claimAmount; }, 0)) + '\n';
        message += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
        alert(message);
        addActivityLog('DEPOT_DRILLDOWN', 'Viewed claims for depot ' + depotName);
    }
    
    function showDriverClaims(penNo) {
        var filtered = allClaims.filter(function(c) { return c.driverPenNo === penNo; });
        if (filtered.length === 0) {
            showToast('No claims found for this driver', 'warning');
            return;
        }
        var driverName = filtered[0].driverName;
        var message = '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n';
        message += '              CLAIMS FOR DRIVER: ' + driverName + '\n';
        message += '              PEN No: ' + penNo + '\n';
        message += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n';
        for (var i = 0; i < Math.min(filtered.length, 20); i++) {
            var claim = filtered[i];
            message += (i + 1) + '. Claim ID: ' + claim.claimId + '\n';
            message += '   Date: ' + formatDateDMY(claim.claimDate) + ' | Depot: ' + claim.attendedDepot + '\n';
            message += '   Bus: ' + claim.busNumber + ' | Amount: ' + formatCurrency(claim.claimAmount) + '\n';
            message += '   Status: ' + claim.settlementStatus + ' | Recovery: ' + claim.recoveryStatus + '\n';
            message += '   ───────────────────────────────────────────────\n';
        }
        if (filtered.length > 20) {
            message += '\n... and ' + (filtered.length - 20) + ' more claims\n';
        }
        message += '\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n';
        message += 'Total Claims: ' + filtered.length + '\n';
        message += 'Total Amount: ' + formatCurrency(filtered.reduce(function(sum, c) { return sum + c.claimAmount; }, 0)) + '\n';
        message += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
        alert(message);
        addActivityLog('DRIVER_DRILLDOWN', 'Viewed claims for driver ' + driverName + ' (' + penNo + ')');
    }
    
    // ==================== KPI CLICK HANDLERS ====================
    
    function setupKpiClickHandlers() {
        var statCards = document.querySelectorAll('.stat-card');
        for (var i = 0; i < statCards.length; i++) {
            var card = statCards[i];
            var filter = card.getAttribute('data-filter');
            var newCard = card.cloneNode(true);
            card.parentNode.replaceChild(newCard, card);
            newCard.onclick = function(f) {
                return function() {
                    var searchInput = document.getElementById('globalSearchInput');
                    var statusFilter = document.getElementById('ledgerStatusFilter');
                    var recoveryFilter = document.getElementById('ledgerRecoveryFilter');
                    var priorityFilter = document.getElementById('ledgerPriorityFilter');
                    var depotFilter = document.getElementById('ledgerDepotFilter');
                    
                    if (searchInput) searchInput.value = '';
                    if (recoveryFilter) recoveryFilter.value = 'all';
                    if (priorityFilter) priorityFilter.value = 'all';
                    if (depotFilter) depotFilter.value = 'all';
                    globalSearchTerm = '';
                    
                    if (f === 'all') {
                        if (statusFilter) statusFilter.value = 'all';
                        currentStatusFilter = 'all';
                        currentRecoveryFilter = 'all';
                        currentPriorityFilter = 'all';
                        currentDepotFilter = 'all';
                    } else if (f === 'pending') {
                        if (statusFilter) statusFilter.value = 'pending';
                        currentStatusFilter = 'pending';
                    } else if (f === 'settled') {
                        if (statusFilter) statusFilter.value = 'settled';
                        currentStatusFilter = 'settled';
                    } else if (f === 'recovery') {
                        if (recoveryFilter) recoveryFilter.value = 'pending';
                        currentRecoveryFilter = 'pending';
                    }
                    currentPage = 1;
                    renderClaimsTable();
                    var claimsTab = document.querySelector('.main-tab[data-tab="claims"]');
                    if (claimsTab) claimsTab.click();
                    showToast('Showing ' + f + ' claims', 'info');
                };
            }(filter);
        }
    }
    
    // ==================== DATE RANGE FOR REPORTS ====================
    
    var reportDateFrom = '';
    var reportDateTo = '';
    
    function applyDateRangeFilter() {
        var dateFrom = document.getElementById('reportDateFrom');
        var dateTo = document.getElementById('reportDateTo');
        reportDateFrom = dateFrom ? dateFrom.value : '';
        reportDateTo = dateTo ? dateTo.value : '';
        renderDepotAnalytics();
        renderDriverAnalytics();
        showToast('Report updated', 'success');
    }
    
    function resetDateRangeFilter() {
        var dateFrom = document.getElementById('reportDateFrom');
        var dateTo = document.getElementById('reportDateTo');
        if (dateFrom) dateFrom.value = '';
        if (dateTo) dateTo.value = '';
        reportDateFrom = '';
        reportDateTo = '';
        renderDepotAnalytics();
        renderDriverAnalytics();
        showToast('Reset to all time', 'success');
    }
    
    // ==================== UPDATE USER DISPLAY ====================
    
    function updateUserDisplay() {
        var user = getCurrentUser();
        currentUser = user;
        var statusSpan = document.getElementById('loginStatusSpan');
        if (statusSpan && user.username) {
            var roleDisplay = user.role === 'admin' ? 'Admin' : user.role === 'supervisor' ? 'Supervisor' : user.role === 'workshopincharge' ? 'Workshop Incharge' : user.role === 'operator' ? 'Operator' : 'Viewer';
            statusSpan.innerHTML = '<i class="fas fa-user-circle"></i> ' + user.username + ' (' + roleDisplay + ')';
        }
        if (localStorage.getItem('darkMode') === 'true') document.body.classList.add('dark-mode');
    }
    
    // ==================== INITIALIZATION ====================
    
    function init() {
        console.log('Initializing Enhanced Claims Module with 3-Step Workflow...');
        updateUserDisplay();
        loadClaimsFromStorage();
        loadAuditTrail();
        loadAvailableBuses();
        populateDepotDropdowns();
        populateDocumentsGrid();
        setupBusSearch();
        setupDocumentUpload();
        setupFilterToggle();
        setupKpiClickHandlers();
        
        // Date range filter buttons
        var applyDateRangeBtn = document.getElementById('applyDateRangeBtn');
        if (applyDateRangeBtn) {
            var newApplyDateRangeBtn = applyDateRangeBtn.cloneNode(true);
            applyDateRangeBtn.parentNode.replaceChild(newApplyDateRangeBtn, applyDateRangeBtn);
            newApplyDateRangeBtn.onclick = applyDateRangeFilter;
        }
        var resetDateRangeBtn = document.getElementById('resetDateRangeBtn');
        if (resetDateRangeBtn) {
            var newResetDateRangeBtn = resetDateRangeBtn.cloneNode(true);
            resetDateRangeBtn.parentNode.replaceChild(newResetDateRangeBtn, resetDateRangeBtn);
            newResetDateRangeBtn.onclick = resetDateRangeFilter;
        }
        
        // Report export buttons
        var exportDepotExcel = document.getElementById('exportDepotReportExcel');
        if (exportDepotExcel) {
            var newExportDepotExcel = exportDepotExcel.cloneNode(true);
            exportDepotExcel.parentNode.replaceChild(newExportDepotExcel, exportDepotExcel);
            newExportDepotExcel.onclick = exportDepotReportToExcel;
        }
        var exportDepotPDF = document.getElementById('exportDepotReportPDF');
        if (exportDepotPDF) {
            var newExportDepotPDF = exportDepotPDF.cloneNode(true);
            exportDepotPDF.parentNode.replaceChild(newExportDepotPDF, exportDepotPDF);
            newExportDepotPDF.onclick = exportDepotReportToPDF;
        }
        var exportDriverExcel = document.getElementById('exportDriverReportExcel');
        if (exportDriverExcel) {
            var newExportDriverExcel = exportDriverExcel.cloneNode(true);
            exportDriverExcel.parentNode.replaceChild(newExportDriverExcel, exportDriverExcel);
            newExportDriverExcel.onclick = exportDriverReportToExcel;
        }
        var exportDriverPDF = document.getElementById('exportDriverReportPDF');
        if (exportDriverPDF) {
            var newExportDriverPDF = exportDriverPDF.cloneNode(true);
            exportDriverPDF.parentNode.replaceChild(newExportDriverPDF, exportDriverPDF);
            newExportDriverPDF.onclick = exportDriverReportToPDF;
        }
        
        // Driver search input
        var driverSearchInput = document.getElementById('driverSearchInput');
        if (driverSearchInput) {
            var newDriverSearchInput = driverSearchInput.cloneNode(true);
            driverSearchInput.parentNode.replaceChild(newDriverSearchInput, driverSearchInput);
            var driverSearchTimeout;
            newDriverSearchInput.oninput = function() {
                clearTimeout(driverSearchTimeout);
                driverSearchTimeout = setTimeout(function() {
                    renderDriverAnalytics();
                }, 300);
            };
        }
        
        filteredClaims = getFilteredClaims();
        renderClaimsTable();
        updateStats();
        renderDepotAnalytics();
        renderDriverAnalytics();
        setupEventListeners();
        renderAuditTrail();
        
        var today = new Date().toISOString().split('T')[0];
        var accidentDate = document.getElementById('accidentDate');
        if (accidentDate) accidentDate.value = today;
        
        addActivityLog('CLAIMS_VIEW', 'Accessed Claims Management module');
        console.log('Claims Module initialized with', allClaims.length, 'claims');
    }
    
    // ==================== EXPORT FUNCTIONS ====================
    
    function exportDepotReportToExcel() {
        var filteredClaims = getFilteredClaims();
        var depotStats = {};
        for (var i = 0; i < filteredClaims.length; i++) {
            var claim = filteredClaims[i];
            var depot = claim.attendedDepot || 'Unknown';
            if (!depotStats[depot]) {
                depotStats[depot] = { totalClaims: 0, totalClaimAmount: 0, totalSettledAmount: 0, totalPendingAmount: 0, totalRecoveryAmount: 0, recoveryPendingAmount: 0, recoveredAmount: 0 };
            }
            var stats = depotStats[depot];
            stats.totalClaims++;
            stats.totalClaimAmount += claim.claimAmount;
            stats.totalSettledAmount += claim.settledAmount;
            if (claim.settlementStatus === 'pending' || claim.settlementStatus === 'liability_confirmed') {
                stats.totalPendingAmount += claim.claimAmount - claim.settledAmount;
            }
            if (claim.recoveryStatus === 'recovered') {
                stats.recoveredAmount += claim.recoveryAmount;
            } else if (claim.recoveryStatus === 'pending' || claim.recoveryStatus === 'initiated') {
                stats.recoveryPendingAmount += claim.recoveryAmount;
            }
            stats.totalRecoveryAmount += claim.recoveryAmount;
        }
        var depotsArray = Object.keys(depotStats).map(function(depot) {
            var stats = depotStats[depot];
            var recoveryEfficiency = stats.totalRecoveryAmount > 0 ? (stats.recoveredAmount / stats.totalRecoveryAmount) * 100 : 0;
            return { depot: depot, ...stats, recoveryEfficiency: Math.round(recoveryEfficiency), totalPendingAmount: stats.totalPendingAmount };
        });
        depotsArray.sort(function(a, b) { return b.totalClaimAmount - a.totalClaimAmount; });
        var exportData = depotsArray.map(function(depot, idx) {
            return {
                'Rank': idx + 1,
                'Depot Name': depot.depot,
                'Total Claims': depot.totalClaims,
                'Total Claim Amount (₹)': depot.totalClaimAmount,
                'Total Settled Amount (₹)': depot.totalSettledAmount,
                'Total Pending Amount (₹)': depot.totalPendingAmount,
                'Total Recovery Amount (₹)': depot.totalRecoveryAmount,
                'Recovery Pending Amount (₹)': depot.recoveryPendingAmount,
                'Recovery Efficiency (%)': depot.recoveryEfficiency
            };
        });
        var ws = XLSX.utils.json_to_sheet(exportData);
        var wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Depot wise Report');
        XLSX.writeFile(wb, 'depot_wise_report_' + new Date().toISOString().slice(0,10) + '.xlsx');
        showToast('Depot report exported!', 'success');
    }
    
    function exportDepotReportToPDF() {
        var filteredClaims = getFilteredClaims();
        var depotStats = {};
        for (var i = 0; i < filteredClaims.length; i++) {
            var claim = filteredClaims[i];
            var depot = claim.attendedDepot || 'Unknown';
            if (!depotStats[depot]) {
                depotStats[depot] = { totalClaims: 0, totalClaimAmount: 0, totalSettledAmount: 0, totalPendingAmount: 0, totalRecoveryAmount: 0, recoveryPendingAmount: 0, recoveredAmount: 0 };
            }
            var stats = depotStats[depot];
            stats.totalClaims++;
            stats.totalClaimAmount += claim.claimAmount;
            stats.totalSettledAmount += claim.settledAmount;
            if (claim.settlementStatus === 'pending' || claim.settlementStatus === 'liability_confirmed') {
                stats.totalPendingAmount += claim.claimAmount - claim.settledAmount;
            }
            if (claim.recoveryStatus === 'recovered') {
                stats.recoveredAmount += claim.recoveryAmount;
            } else if (claim.recoveryStatus === 'pending' || claim.recoveryStatus === 'initiated') {
                stats.recoveryPendingAmount += claim.recoveryAmount;
            }
            stats.totalRecoveryAmount += claim.recoveryAmount;
        }
        var depotsArray = Object.keys(depotStats).map(function(depot) {
            var stats = depotStats[depot];
            var recoveryEfficiency = stats.totalRecoveryAmount > 0 ? (stats.recoveredAmount / stats.totalRecoveryAmount) * 100 : 0;
            return { depot: depot, ...stats, recoveryEfficiency: Math.round(recoveryEfficiency), totalPendingAmount: stats.totalPendingAmount };
        });
        depotsArray.sort(function(a, b) { return b.totalClaimAmount - a.totalClaimAmount; });
        
        if (typeof window.jspdf === 'undefined') {
            showToast('PDF library not loaded', 'error');
            return;
        }
        var jsPDF = window.jspdf.jsPDF;
        var doc = new jsPDF({ orientation: 'landscape' });
        doc.setFontSize(16);
        doc.text('Depot-wise Claim Analytics Report', 14, 20);
        doc.setFontSize(10);
        doc.text('Generated: ' + new Date().toLocaleString(), 14, 30);
        if (reportDateFrom || reportDateTo) {
            doc.text('Period: ' + (reportDateFrom || 'Start') + ' to ' + (reportDateTo || 'End'), 14, 38);
        }
        var tableData = depotsArray.map(function(depot) {
            return [depot.depot, depot.totalClaims.toString(), '₹' + depot.totalClaimAmount.toLocaleString(), '₹' + depot.totalSettledAmount.toLocaleString(), '₹' + depot.totalPendingAmount.toLocaleString(), depot.recoveryEfficiency + '%'];
        });
        if (typeof doc.autoTable === 'function') {
            doc.autoTable({
                head: [['Depot', 'Claims', 'Claim Amount', 'Settled', 'Pending', 'Recovery Eff.']],
                body: tableData,
                startY: 45,
                theme: 'striped',
                headStyles: { fillColor: [30, 86, 49] }
            });
        }
        doc.save('depot_wise_report_' + new Date().toISOString().slice(0,10) + '.pdf');
        showToast('Depot report exported to PDF', 'success');
    }
    
    function exportDriverReportToExcel() {
        var filteredClaims = getFilteredClaims();
        var driverStats = {};
        for (var i = 0; i < filteredClaims.length; i++) {
            var claim = filteredClaims[i];
            var penNo = claim.driverPenNo || 'Unknown';
            var driverName = claim.driverName || 'Unknown';
            if (!driverStats[penNo]) {
                driverStats[penNo] = { driverName: driverName, penNo: penNo, totalClaims: 0, totalClaimAmount: 0, totalSettledAmount: 0, pendingAmount: 0, totalRecoveryAmount: 0, recoveryPendingAmount: 0 };
            }
            var stats = driverStats[penNo];
            stats.totalClaims++;
            stats.totalClaimAmount += claim.claimAmount;
            stats.totalSettledAmount += claim.settledAmount;
            if (claim.settlementStatus === 'pending' || claim.settlementStatus === 'liability_confirmed') {
                stats.pendingAmount += claim.claimAmount - claim.settledAmount;
            }
            if (claim.recoveryStatus === 'pending' || claim.recoveryStatus === 'initiated') {
                stats.recoveryPendingAmount += claim.recoveryAmount;
            }
            stats.totalRecoveryAmount += claim.recoveryAmount;
        }
        var driversArray = Object.values(driverStats);
        driversArray.sort(function(a, b) { return b.totalClaimAmount - a.totalClaimAmount; });
        var exportData = driversArray.map(function(driver, idx) {
            return {
                'Sl No': idx + 1,
                'Driver Name': driver.driverName,
                'PEN No': driver.penNo,
                'Total Claims': driver.totalClaims,
                'Total Claim Amount (₹)': driver.totalClaimAmount,
                'Total Settled Amount (₹)': driver.totalSettledAmount,
                'Pending Amount (₹)': driver.pendingAmount,
                'Total Recovery Amount (₹)': driver.totalRecoveryAmount,
                'Recovery Pending (₹)': driver.recoveryPendingAmount,
                'Risk Status': driver.totalClaims >= 2 ? 'High Risk' : 'Low Risk'
            };
        });
        var ws = XLSX.utils.json_to_sheet(exportData);
        var wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Driver wise Report');
        XLSX.writeFile(wb, 'driver_wise_report_' + new Date().toISOString().slice(0,10) + '.xlsx');
        showToast('Driver report exported!', 'success');
    }
    
    function exportDriverReportToPDF() {
        var filteredClaims = getFilteredClaims();
        var driverStats = {};
        for (var i = 0; i < filteredClaims.length; i++) {
            var claim = filteredClaims[i];
            var penNo = claim.driverPenNo || 'Unknown';
            var driverName = claim.driverName || 'Unknown';
            if (!driverStats[penNo]) {
                driverStats[penNo] = { driverName: driverName, penNo: penNo, totalClaims: 0, totalClaimAmount: 0, totalSettledAmount: 0, pendingAmount: 0, totalRecoveryAmount: 0, recoveryPendingAmount: 0 };
            }
            var stats = driverStats[penNo];
            stats.totalClaims++;
            stats.totalClaimAmount += claim.claimAmount;
            stats.totalSettledAmount += claim.settledAmount;
            if (claim.settlementStatus === 'pending' || claim.settlementStatus === 'liability_confirmed') {
                stats.pendingAmount += claim.claimAmount - claim.settledAmount;
            }
            if (claim.recoveryStatus === 'pending' || claim.recoveryStatus === 'initiated') {
                stats.recoveryPendingAmount += claim.recoveryAmount;
            }
            stats.totalRecoveryAmount += claim.recoveryAmount;
        }
        var driversArray = Object.values(driverStats);
        driversArray.sort(function(a, b) { return b.totalClaimAmount - a.totalClaimAmount; });
        
        if (typeof window.jspdf === 'undefined') {
            showToast('PDF library not loaded', 'error');
            return;
        }
        var jsPDF = window.jspdf.jsPDF;
        var doc = new jsPDF({ orientation: 'landscape' });
        doc.setFontSize(16);
        doc.text('Driver-wise Claim Analytics Report', 14, 20);
        doc.setFontSize(10);
        doc.text('Generated: ' + new Date().toLocaleString(), 14, 30);
        if (reportDateFrom || reportDateTo) {
            doc.text('Period: ' + (reportDateFrom || 'Start') + ' to ' + (reportDateTo || 'End'), 14, 38);
        }
        var topDrivers = driversArray.slice(0, 20);
        var tableData = topDrivers.map(function(driver) {
            return [driver.driverName, driver.penNo, driver.totalClaims.toString(), '₹' + driver.totalClaimAmount.toLocaleString(), driver.totalClaims >= 2 ? 'High Risk' : 'Low Risk'];
        });
        if (typeof doc.autoTable === 'function') {
            doc.autoTable({
                head: [['Driver Name', 'PEN No', 'Claims', 'Total Amount', 'Risk Status']],
                body: tableData,
                startY: 45,
                theme: 'striped',
                headStyles: { fillColor: [30, 86, 49] }
            });
        }
        doc.save('driver_wise_report_' + new Date().toISOString().slice(0,10) + '.pdf');
        showToast('Driver report exported to PDF', 'success');
    }
    
    // ==================== EXPOSE PUBLIC API ====================
    
    window.ClaimsEnhanced = {
        init: init,
        refresh: function() {
            loadClaimsFromStorage();
            renderClaimsTable();
            updateStats();
            renderDepotAnalytics();
            renderDriverAnalytics();
            renderAuditTrail();
        },
        viewClaimDetails: viewClaimDetails,
        editClaim: editClaim,
        deleteClaim: deleteClaim,
        downloadDocument: downloadDocument,
        downloadAllDocumentsAsZip: downloadAllDocumentsAsZip,
        showConfirmLiabilityModal: showConfirmLiabilityModal,
        submitLiabilityConfirmation: submitLiabilityConfirmation,
        showConfirmSettlementModal: showConfirmSettlementModal,
        submitSettlementConfirmation: submitSettlementConfirmation,
        showUpdateRecoveryModal: showUpdateRecoveryModal,
        submitRecoveryUpdate: submitRecoveryUpdate,
        viewWorkflowHistory: viewWorkflowHistory,
        showDepotClaims: showDepotClaims,
        showDriverClaims: showDriverClaims,
        calculateShortfall: calculateShortfall,
        toggleWaiverReason: toggleWaiverReason,
        resetClaimForm: resetClaimForm
    };
    
    // ==================== AUTO-INITIALIZATION ====================
    
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            if (document.getElementById('claimsTableBody')) {
                if (window.ClaimsEnhanced && window.ClaimsEnhanced.init) {
                    window.ClaimsEnhanced.init();
                }
            }
        });
    } else {
        if (document.getElementById('claimsTableBody')) {
            if (window.ClaimsEnhanced && window.ClaimsEnhanced.init) {
                window.ClaimsEnhanced.init();
            }
        }
    }
})();