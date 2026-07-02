// ==================== DOCUMENT MANAGEMENT SYSTEM ====================

let documents = [];
let expiryAlerts = [];

const DOCUMENT_TYPES = [
    "Registration Certificate (RC)",
    "Insurance Certificate",
    "Pollution Under Control (PUC)",
    "Permit",
    "Fitness Certificate",
    "Road Tax Receipt",
    "Vehicle Inspection Report",
    "Maintenance Contract",
    "Warranty Card",
    "Other"
];

function loadDocuments() {
    const stored = localStorage.getItem("fleetDocuments");
    if (stored) {
        try {
            documents = JSON.parse(stored);
        } catch(e) {
            documents = [];
        }
    }
}

function saveDocuments() {
    localStorage.setItem("fleetDocuments", JSON.stringify(documents));
    checkExpiringDocuments();
}

function addDocument(busNo, documentType, documentNumber, issueDate, expiryDate, fileData = null) {
    const doc = {
        id: Date.now(),
        busNo: busNo,
        documentType: documentType,
        documentNumber: documentNumber,
        issueDate: issueDate,
        expiryDate: expiryDate,
        fileData: fileData,
        fileName: null,
        status: "Active",
        uploadedBy: currentUser?.username,
        uploadedAt: new Date().toISOString(),
        reminderSent: false
    };
    documents.push(doc);
    saveDocuments();
    return doc;
}

function checkExpiringDocuments() {
    const today = new Date();
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(today.getDate() + 30);
    
    expiryAlerts = documents.filter(doc => {
        if (!doc.expiryDate) return false;
        const expiry = new Date(doc.expiryDate);
        return expiry <= thirtyDaysFromNow && expiry >= today && doc.status === "Active";
    });
    
    localStorage.setItem("documentExpiryAlerts", JSON.stringify(expiryAlerts));
    return expiryAlerts;
}

function requestDocumentRenewal(docId) {
    const doc = documents.find(d => d.id === docId);
    if (doc) {
        doc.renewalRequested = true;
        doc.renewalRequestedAt = new Date().toISOString();
        doc.renewalRequestedBy = currentUser?.username;
        saveDocuments();
        
        // Add to activity log
        addActivityLog(currentUser?.id, currentUser?.username, "DOCUMENT_RENEWAL_REQUEST", 
            `Renewal requested for ${doc.documentType} - Bus ${doc.busNo}`);
    }
}

function uploadDocumentFile(docId, file, fileName) {
    const reader = new FileReader();
    reader.onload = function(e) {
        const doc = documents.find(d => d.id === docId);
        if (doc) {
            doc.fileData = e.target.result;
            doc.fileName = fileName;
            saveDocuments();
            alert("Document uploaded successfully!");
        }
    };
    reader.readAsDataURL(file);
}

function renderDocumentsDashboard() {
    const container = document.getElementById("documentsDashboard");
    if (!container) return;
    
    const expiringSoon = expiryAlerts.filter(d => {
        const expiry = new Date(d.expiryDate);
        const today = new Date();
        const daysLeft = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
        return daysLeft <= 30 && daysLeft > 0;
    }).length;
    
    const expired = documents.filter(d => {
        if (!d.expiryDate) return false;
        return new Date(d.expiryDate) < new Date() && d.status === "Active";
    }).length;
    
    container.innerHTML = `
        <div class="doc-stats-grid">
            <div class="stat-card"><div class="stat-value">${documents.length}</div><div class="stat-label">Total Documents</div></div>
            <div class="stat-card warning"><div class="stat-value">${expiringSoon}</div><div class="stat-label">Expiring Soon (30 days)</div></div>
            <div class="stat-card danger"><div class="stat-value">${expired}</div><div class="stat-label">Expired</div></div>
        </div>
        <div class="documents-table-wrapper">
            <table class="data-table">
                <thead><tr><th>Bus No</th><th>Document Type</th><th>Document No</th><th>Issue Date</th><th>Expiry Date</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>${documents.map(doc => {
                    const daysLeft = doc.expiryDate ? Math.ceil((new Date(doc.expiryDate) - new Date()) / (1000 * 60 * 60 * 24)) : null;
                    let statusClass = "active";
                    let statusText = "Valid";
                    if (daysLeft < 0) { statusClass = "expired"; statusText = "Expired"; }
                    else if (daysLeft < 30) { statusClass = "warning"; statusText = `${daysLeft} days left`; }
                    
                    return `<tr>
                        <td>${doc.busNo}</td>
                        <td>${doc.documentType}</td>
                        <td>${doc.documentNumber || '-'}</td>
                        <td>${doc.issueDate || '-'}</td>
                        <td>${doc.expiryDate || '-'}</td>
                        <td><span class="status-${statusClass}">${statusText}</span></td>
                        <td>
                            <button class="btn-sm" onclick="viewDocument(${doc.id})">View</button>
                            <button class="btn-sm" onclick="requestRenewal(${doc.id})">Request Renewal</button>
                        </td>
                    </tr>`;
                }).join('')}</tbody>
            </table>
        </div>
    `;
}