// ==================== DEPOT MANAGEMENT ====================

let depots = [];
let depotTransfers = [];

function loadDepots() {
    const stored = localStorage.getItem("depots");
    if (stored) {
        try {
            depots = JSON.parse(stored);
        } catch(e) {
            depots = [];
        }
    }
    
    const storedTransfers = localStorage.getItem("depotTransfers");
    if (storedTransfers) {
        try {
            depotTransfers = JSON.parse(storedTransfers);
        } catch(e) {
            depotTransfers = [];
        }
    }
}

function createDepot(depotCode, depotName, address, contactPerson, phone) {
    const depot = {
        id: Date.now(),
        depotCode: depotCode,
        depotName: depotName,
        address: address,
        contactPerson: contactPerson,
        phone: phone,
        fleetCount: 0,
        active: true,
        createdAt: new Date().toISOString()
    };
    depots.push(depot);
    localStorage.setItem("depots", JSON.stringify(depots));
    return depot;
}

function requestDepotTransfer(busNo, fromDepot, toDepot, reason) {
    const transferRequest = {
        id: Date.now(),
        requestNo: `DT-${Date.now().toString().slice(-8)}`,
        busNo: busNo,
        fromDepot: fromDepot,
        toDepot: toDepot,
        reason: reason,
        status: "Pending",
        requestedBy: currentUser?.username,
        requestedAt: new Date().toISOString(),
        approvedBy: null,
        approvedAt: null
    };
    depotTransfers.push(transferRequest);
    localStorage.setItem("depotTransfers", JSON.stringify(depotTransfers));
    
    addNotification("Depot Transfer Request", `Transfer request for bus ${busNo} from ${fromDepot} to ${toDepot}`, "info");
    return transferRequest;
}

function approveDepotTransfer(transferId) {
    const transfer = depotTransfers.find(t => t.id === transferId);
    if (transfer && hasPermission('EDIT_TRANSFER')) {
        transfer.status = "Approved";
        transfer.approvedBy = currentUser?.username;
        transfer.approvedAt = new Date().toISOString();
        
        // Update bus depot in fleet data
        updateBusDepot(transfer.busNo, transfer.toDepot);
        
        localStorage.setItem("depotTransfers", JSON.stringify(depotTransfers));
        addNotification("Depot Transfer Approved", `Bus ${transfer.busNo} transferred to ${transfer.toDepot}`, "success");
    }
}