// ==================== WORKSHOP MANAGEMENT MODULE ====================

let workshopData = [];
let workOrders = [];
let technicians = [];
let qualityChecks = [];

// Load workshop data
function loadWorkshopData() {
    const stored = localStorage.getItem("workshopData");
    if (stored) {
        try {
            workshopData = JSON.parse(stored);
        } catch(e) {
            workshopData = [];
        }
    }
    
    const storedOrders = localStorage.getItem("workOrders");
    if (storedOrders) {
        try {
            workOrders = JSON.parse(storedOrders);
        } catch(e) {
            workOrders = [];
        }
    }
    
    const storedTechs = localStorage.getItem("technicians");
    if (storedTechs) {
        try {
            technicians = JSON.parse(storedTechs);
        } catch(e) {
            technicians = [];
        }
    }
}

function saveWorkshopData() {
    localStorage.setItem("workshopData", JSON.stringify(workshopData));
    localStorage.setItem("workOrders", JSON.stringify(workOrders));
    localStorage.setItem("technicians", JSON.stringify(technicians));
}

// Work Order Management
function createWorkOrder(busNo, issueType, priority, assignedTech, description) {
    const workOrder = {
        id: Date.now(),
        orderNo: `WO-${Date.now().toString().slice(-8)}`,
        busNo: busNo,
        issueType: issueType,
        priority: priority,
        assignedTech: assignedTech,
        description: description,
        status: "Pending",
        createdAt: new Date().toISOString(),
        startedAt: null,
        completedAt: null,
        estimatedHours: 0,
        actualHours: 0,
        partsUsed: [],
        qualityCheck: null
    };
    workOrders.unshift(workOrder);
    saveWorkshopData();
    return workOrder;
}

function updateWorkOrderStatus(orderId, status, actualHours = null) {
    const order = workOrders.find(o => o.id === orderId);
    if (order) {
        order.status = status;
        if (status === "In Progress" && !order.startedAt) {
            order.startedAt = new Date().toISOString();
        }
        if (status === "Completed" && !order.completedAt) {
            order.completedAt = new Date().toISOString();
            if (actualHours) order.actualHours = actualHours;
        }
        saveWorkshopData();
    }
}

function assignTechnicianToWorkOrder(orderId, techId) {
    const order = workOrders.find(o => o.id === orderId);
    const tech = technicians.find(t => t.id === techId);
    if (order && tech) {
        order.assignedTech = tech.name;
        order.assignedTechId = techId;
        saveWorkshopData();
    }
}

// Quality Control
function addQualityCheck(orderId, checkItems, passed, remarks) {
    const qualityCheck = {
        id: Date.now(),
        orderId: orderId,
        checkItems: checkItems,
        passed: passed,
        remarks: remarks,
        checkedBy: currentUser?.username,
        checkedAt: new Date().toISOString()
    };
    
    if (!qualityChecks) qualityChecks = [];
    qualityChecks.push(qualityCheck);
    
    const order = workOrders.find(o => o.id === orderId);
    if (order) {
        order.qualityCheck = qualityCheck;
        order.status = passed ? "Quality Passed" : "Quality Failed";
    }
    
    saveWorkshopData();
    localStorage.setItem("qualityChecks", JSON.stringify(qualityChecks));
}

// Technician Management
function addTechnician(name, specialization, skillLevel, contact) {
    const tech = {
        id: Date.now(),
        name: name,
        specialization: specialization,
        skillLevel: skillLevel,
        contact: contact,
        status: "Active",
        tasksCompleted: 0,
        avgRating: 0,
        joinedAt: new Date().toISOString()
    };
    technicians.push(tech);
    saveWorkshopData();
    return tech;
}

function updateTechnicianPerformance(techId, taskCompleted, rating) {
    const tech = technicians.find(t => t.id === techId);
    if (tech) {
        tech.tasksCompleted += taskCompleted;
        tech.avgRating = ((tech.avgRating * (tech.tasksCompleted - taskCompleted)) + rating) / tech.tasksCompleted;
        saveWorkshopData();
    }
}

// Render Workshop Dashboard
function renderWorkshopDashboard() {
    const container = document.getElementById("workshopDashboard");
    if (!container) return;
    
    const pendingOrders = workOrders.filter(o => o.status === "Pending").length;
    const inProgress = workOrders.filter(o => o.status === "In Progress").length;
    const completed = workOrders.filter(o => o.status === "Completed").length;
    const qualityPending = workOrders.filter(o => o.status === "Completed" && !o.qualityCheck).length;
    
    container.innerHTML = `
        <div class="workshop-stats-grid">
            <div class="stat-card"><div class="stat-value">${pendingOrders}</div><div class="stat-label">Pending Orders</div></div>
            <div class="stat-card"><div class="stat-value">${inProgress}</div><div class="stat-label">In Progress</div></div>
            <div class="stat-card"><div class="stat-value">${completed}</div><div class="stat-label">Completed</div></div>
            <div class="stat-card"><div class="stat-value">${qualityPending}</div><div class="stat-label">Pending QC</div></div>
        </div>
        <div class="workshop-table-wrapper">
            <table class="data-table">
                <thead><tr><th>Order No</th><th>Bus No</th><th>Issue Type</th><th>Priority</th><th>Assigned To</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>${workOrders.slice(0, 20).map(order => `
                    <tr>
                        <td>${order.orderNo}</td>
                        <td>${order.busNo}</td>
                        <td>${order.issueType}</td>
                        <td><span class="priority-${order.priority.toLowerCase()}">${order.priority}</span></td>
                        <td>${order.assignedTech || 'Unassigned'}</td>
                        <td><span class="status-${order.status.toLowerCase().replace(' ', '-')}">${order.status}</span></td>
                        <td><button class="btn-sm" onclick="viewWorkOrder(${order.id})">View</button></td>
                    </tr>
                `).join('')}</tbody>
            </table>
        </div>
    `;
}