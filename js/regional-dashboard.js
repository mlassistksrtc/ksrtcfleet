// ==================== REGIONAL DASHBOARD ====================

const DISTRICTS = [
    "Thiruvananthapuram", "Kollam", "Pathanamthitta", "Alappuzha", "Kottayam",
    "Idukki", "Ernakulam", "Thrissur", "Palakkad", "Malappuram", "Kozhikode",
    "Wayanad", "Kannur", "Kasaragod"
];

function getRegionalStats() {
    const fleetData = getFleetDataSource();
    const districtStats = {};
    
    DISTRICTS.forEach(district => {
        districtStats[district] = {
            total: 0,
            swift: 0,
            electric: 0,
            depots: new Set(),
            workshops: new Set()
        };
    });
    
    fleetData.forEach(bus => {
        const district = bus.district || "Unknown";
        if (districtStats[district]) {
            districtStats[district].total++;
            if ((bus.busClass || '').toUpperCase().includes('SWIFT')) districtStats[district].swift++;
            if ((bus.busClass || '').toUpperCase().includes('EV')) districtStats[district].electric++;
            if (bus.depot) districtStats[district].depots.add(bus.depot);
            if (bus.workshop) districtStats[district].workshops.add(bus.workshop);
        }
    });
    
    return districtStats;
}

function renderRegionalDashboard() {
    const container = document.getElementById("regionalDashboard");
    if (!container) return;
    
    const stats = getRegionalStats();
    const sortedDistricts = Object.entries(stats).sort((a, b) => b[1].total - a[1].total);
    
    container.innerHTML = `
        <div class="regional-header">
            <h3><i class="fas fa-map-marked-alt"></i> District-wise Fleet Distribution</h3>
            <div class="regional-filters">
                <select id="regionFilter" onchange="filterRegionalData(this.value)">
                    <option value="all">All Districts</option>
                    ${DISTRICTS.map(d => `<option value="${d}">${d}</option>`).join('')}
                </select>
            </div>
        </div>
        <div class="regional-stats-grid">
            ${sortedDistricts.map(([district, data]) => `
                <div class="regional-card" onclick="showDistrictDetails('${district}')">
                    <div class="regional-name">${district}</div>
                    <div class="regional-stats">
                        <div class="regional-stat"><span class="stat-value">${data.total}</span><span class="stat-label">Total Buses</span></div>
                        <div class="regional-stat"><span class="stat-value">${data.swift}</span><span class="stat-label">Swift</span></div>
                        <div class="regional-stat"><span class="stat-value">${data.electric}</span><span class="stat-label">Electric</span></div>
                    </div>
                    <div class="regional-meta">
                        <span><i class="fas fa-building"></i> ${data.depots.size} Depots</span>
                        <span><i class="fas fa-tools"></i> ${data.workshops.size} Workshops</span>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function showDistrictDetails(district) {
    const fleetData = getFleetDataSource();
    const districtBuses = fleetData.filter(b => b.district === district);
    
    const depotStats = {};
    districtBuses.forEach(bus => {
        if (bus.depot) {
            depotStats[bus.depot] = (depotStats[bus.depot] || 0) + 1;
        }
    });
    
    showModal(`District Details: ${district}`, `
        <div class="district-details">
            <h4>Total Buses: ${districtBuses.length}</h4>
            <h5>Depot-wise Distribution:</h5>
            <ul class="detail-list">
                ${Object.entries(depotStats).sort((a,b) => b[1] - a[1]).map(([depot, count]) => `
                    <li><span class="item-name">${depot}</span><span class="item-count">${count} buses</span></li>
                `).join('')}
            </ul>
        </div>
    `);
}