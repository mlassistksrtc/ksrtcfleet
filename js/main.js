// ==================== MAIN APPLICATION ====================

// Global fleetData variable
let fleetData = [];

// ==================== MODAL FUNCTIONS ====================

function showDetailModal(title, items, total, unit = "buses") {
    const modal = document.getElementById("detailModal");
    const modalTitle = document.getElementById("modalTitle");
    const modalContent = document.getElementById("modalContent");
    const modalFooter = document.getElementById("modalFooter");
    
    if (!modal) return;
    
    modalTitle.innerHTML = `<i class="fas fa-chart-line"></i> ${title}`;
    
    if (!items || items.length === 0) {
        modalContent.innerHTML = '<p style="text-align:center; color:#6b7280;">No data available</p>';
    } else {
        let contentHtml = '<ul class="detail-list">';
        items.forEach((item, index) => {
            const isFirst = index === 0;
            contentHtml += `
                <li class="detail-list-item ${isFirst ? 'highlight' : ''}">
                    <span class="detail-item-name">${escapeHtml(String(item[0]))}</span>
                    <span class="detail-item-count">${item[1]} ${unit}</span>
                </li>
            `;
        });
        contentHtml += '</ul>';
        modalContent.innerHTML = contentHtml;
    }
    
    if (modalFooter) {
        modalFooter.innerHTML = `Total: ${total} ${unit}`;
    }
    
    modal.classList.remove("hide");
}

function closeModal() {
    const modal = document.getElementById("detailModal");
    if (modal) modal.classList.add("hide");
}

function escapeHtml(text) {
    if (!text) return "";
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ==================== EXCEL UPLOAD ====================

async function uploadExcel(file) {
    const reader = new FileReader();
    const uploadMsg = document.getElementById("uploadMsg");
    
    reader.onload = async function(e) {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
            const rows = XLSX.utils.sheet_to_json(firstSheet, { defval: "" });
            
            if (!rows.length) {
                if (uploadMsg) uploadMsg.innerHTML = "<span class='error'>Excel is empty!</span>";
                return;
            }
            
            const newFleet = [];
            for (let row of rows) {
                const bus = {
                    busNo: row.BUSNO || row.busNo || "",
                    regNo: row.REGNO || row.regNo || "",
                    registrationDate: row.Date_of_Reg || row.registrationDate || "",
                    makeType: row['MAKE & TYPE'] || row.makeType || "",
                    busClass: row.CLASS || row.busClass || "",
                    classDetail: row['CLASS - DETAIL'] || row.classDetail || "",
                    depot: row['ALLOTTED DEPOT'] || row.depot || "",
                    workshop: row.WORKSHOP || row.workshop || "",
                    district: row.DISTRICT || row.district || "",
                    engineNo: row['ENGINE NUMBER'] || row.engineNo || "",
                    chassisNo: row['CHASSIS NUMBER'] || row.chassisNo || ""
                };
                if ((bus.busNo || bus.regNo) && bus.registrationDate) {
                    newFleet.push(bus);
                }
            }
            
            if (newFleet.length === 0) {
                if (uploadMsg) uploadMsg.innerHTML = "<span class='error'>No valid bus entries found. Required: BUSNO/REGNO and Date_of_Reg</span>";
                return;
            }
            
            fleetData = newFleet;
            window.fleetData = fleetData;
            localStorage.setItem("keralaRtcFleetData", JSON.stringify(fleetData));
            if (uploadMsg) uploadMsg.innerHTML = `<span class='success'>✅ Success! ${newFleet.length.toLocaleString()} buses imported. Database updated.</span>`;
            await refreshDashboard();
            
            const fileInput = document.getElementById("excelUpload");
            if (fileInput) fileInput.value = "";
            setTimeout(() => {
                if (uploadMsg && uploadMsg.innerHTML.includes('Success')) uploadMsg.innerHTML = '';
            }, 5000);
        } catch (error) {
            console.error("Upload error:", error);
            if (uploadMsg) uploadMsg.innerHTML = "<span class='error'>Error parsing Excel file. Please check format.</span>";
        }
    };
    
    reader.onerror = function() {
        if (uploadMsg) uploadMsg.innerHTML = "<span class='error'>Error reading file.</span>";
    };
    
    reader.readAsArrayBuffer(file);
}

// ==================== KPI CLICK HANDLERS ====================

function setupKpiClickHandlers() {
    const kpiCards = document.querySelectorAll('.kpi-card.clickable');
    
    kpiCards.forEach(card => {
        const kpiType = card.getAttribute('data-kpi');
        
        card.onclick = function(e) {
            e.stopPropagation();
            if (!fleetData || fleetData.length === 0) {
                alert("No fleet data available. Please upload an Excel file first.");
                return;
            }
            
            let title = "", items = [], total = fleetData.length;
            
            switch(kpiType) {
                case 'totalFleet':
                    title = "Total Fleet";
                    items = [["Total Buses", fleetData.length]];
                    break;
                case 'makeType':
                    title = "Make & Type Distribution";
                    const makeMap = new Map();
                    fleetData.forEach(b => {
                        const make = b.makeType || "Unknown";
                        makeMap.set(make, (makeMap.get(make) || 0) + 1);
                    });
                    items = Array.from(makeMap.entries()).sort((a,b) => b[1] - a[1]);
                    break;
                case 'busClass':
                    title = "Bus Class Distribution";
                    const classMap = new Map();
                    fleetData.forEach(b => {
                        let className = b.busClass || "Unknown";
                        classMap.set(className, (classMap.get(className) || 0) + 1);
                    });
                    items = Array.from(classMap.entries()).sort((a,b) => b[1] - a[1]);
                    break;
                case 'classDetail':
                    title = "Class Detail Distribution";
                    const detailMap = new Map();
                    fleetData.forEach(b => {
                        const detail = b.classDetail || "Unknown";
                        detailMap.set(detail, (detailMap.get(detail) || 0) + 1);
                    });
                    items = Array.from(detailMap.entries()).sort((a,b) => b[1] - a[1]);
                    break;
                case 'district':
                    title = "District Distribution";
                    const districtMap = new Map();
                    fleetData.forEach(b => {
                        const district = b.district || "Unknown";
                        districtMap.set(district, (districtMap.get(district) || 0) + 1);
                    });
                    items = Array.from(districtMap.entries()).sort((a,b) => b[1] - a[1]);
                    break;
                case 'depots':
                    title = "Depot Distribution";
                    const depotMap = new Map();
                    fleetData.forEach(b => {
                        const depot = b.depot || "Unknown";
                        depotMap.set(depot, (depotMap.get(depot) || 0) + 1);
                    });
                    items = Array.from(depotMap.entries()).sort((a,b) => b[1] - a[1]);
                    break;
                case 'workshops':
                    title = "Workshop Distribution";
                    const workshopMap = new Map();
                    fleetData.forEach(b => {
                        const workshop = b.workshop || "Unknown";
                        workshopMap.set(workshop, (workshopMap.get(workshop) || 0) + 1);
                    });
                    items = Array.from(workshopMap.entries()).sort((a,b) => b[1] - a[1]);
                    break;
                case 'swiftBuses':
                    title = "Swift Buses";
                    const swiftBuses = fleetData.filter(b => {
                        const busClass = String(b.busClass || '').toUpperCase();
                        return busClass.includes('SWIFT');
                    });
                    const swiftMap = new Map();
                    swiftBuses.forEach(b => {
                        let className = b.busClass || "SWIFT";
                        swiftMap.set(className, (swiftMap.get(className) || 0) + 1);
                    });
                    items = Array.from(swiftMap.entries()).sort((a,b) => b[1] - a[1]);
                    total = swiftBuses.length;
                    break;
                case 'swiftElectricBuses':
                    title = "Swift Electric Buses";
                    const electricBuses = fleetData.filter(b => {
                        const busClass = String(b.busClass || '').toUpperCase();
                        return busClass.includes('SWIFT - EV');
                    });
                    const electricMap = new Map();
                    electricBuses.forEach(b => {
                        let className = b.busClass || "SWIFT - EV";
                        electricMap.set(className, (electricMap.get(className) || 0) + 1);
                    });
                    items = Array.from(electricMap.entries()).sort((a,b) => b[1] - a[1]);
                    total = electricBuses.length;
                    break;
                default:
                    title = "Details";
                    items = [["Data", fleetData.length]];
            }
            
            if (items.length > 0) {
                showDetailModal(title, items, total, "buses");
            } else {
                alert("No data available for this KPI.");
            }
        };
    });
}

// ==================== AGE DISTRIBUTION HANDLERS ====================

function calculateBusAge(registrationDate) {
    if (!registrationDate) return null;
    try {
        let birthDate = new Date(registrationDate);
        if (isNaN(birthDate.getTime())) return null;
        let today = new Date();
        let age = (today - birthDate) / (1000 * 60 * 60 * 24 * 365.25);
        return age > 0 ? age : 0;
    } catch(e) {
        return null;
    }
}

function getAgeBin(age) {
    if (age < 1) return "0-1";
    if (age < 2) return "1-2";
    if (age < 3) return "2-3";
    if (age < 4) return "3-4";
    if (age < 5) return "4-5";
    if (age < 6) return "5-6";
    if (age < 7) return "6-7";
    if (age < 8) return "7-8";
    if (age < 9) return "8-9";
    if (age < 10) return "9-10";
    if (age < 11) return "10-11";
    if (age < 12) return "11-12";
    if (age < 13) return "12-13";
    if (age < 14) return "13-14";
    if (age < 15) return "14-15";
    return "15+";
}

function setupAgeDistributionClickHandler() {
    const ageSection = document.getElementById("ageSectionTitle");
    const ageGrid = document.getElementById("ageGrid");
    
    if (ageSection) {
        ageSection.onclick = () => {
            if (!fleetData || fleetData.length === 0) {
                alert("No fleet data available. Please upload an Excel file first.");
                return;
            }
            showAgeDistributionModal();
        };
    }
    
    if (ageGrid) {
        ageGrid.onclick = (e) => {
            const ageCard = e.target.closest('.age-badge');
            if (ageCard) {
                const ageRange = ageCard.querySelector('.age-range')?.innerText || "";
                const count = parseInt(ageCard.querySelector('.age-count')?.innerText || "0");
                if (count > 0) {
                    showAgeRangeDetail(ageRange, count);
                }
            }
        };
    }
}

function showAgeDistributionModal() {
    const ageBuckets = {
        "0-1": 0, "1-2": 0, "2-3": 0, "3-4": 0, "4-5": 0,
        "5-6": 0, "6-7": 0, "7-8": 0, "8-9": 0, "9-10": 0,
        "10-11": 0, "11-12": 0, "12-13": 0, "13-14": 0, "14-15": 0, "15+": 0
    };
    
    fleetData.forEach(bus => {
        const age = calculateBusAge(bus.registrationDate);
        if (age !== null && age >= 0) {
            const bin = getAgeBin(age);
            if (bin && ageBuckets.hasOwnProperty(bin)) ageBuckets[bin]++;
        }
    });
    
    const items = Object.entries(ageBuckets).filter(([_, count]) => count > 0);
    showDetailModal("Age Distribution (Years)", items, fleetData.length, "buses");
}

function showAgeRangeDetail(ageRange, count) {
    let minAge = 0, maxAge = 999;
    const rangeParts = ageRange.split('-');
    if (ageRange === '15+') {
        minAge = 15;
    } else if (rangeParts.length === 2) {
        minAge = parseFloat(rangeParts[0]);
        maxAge = parseFloat(rangeParts[1]);
    }
    
    const busesInRange = fleetData.filter(bus => {
        const age = calculateBusAge(bus.registrationDate);
        return age !== null && age >= minAge && age < maxAge;
    });
    
    const classMap = new Map();
    busesInRange.forEach(bus => {
        let className = bus.busClass || "Unknown";
        classMap.set(className, (classMap.get(className) || 0) + 1);
    });
    
    const items = Array.from(classMap.entries()).sort((a, b) => b[1] - a[1]);
    showDetailModal(`Buses aged ${ageRange} years`, items, busesInRange.length, "buses");
}

// ==================== AGE GRID UPDATE ====================

function updateAgeGrid(data) {
    const ageGrid = document.getElementById("ageGrid");
    if (!ageGrid) return;
    
    if (!data || data.length === 0) {
        ageGrid.innerHTML = '<div class="loading-placeholder">No data available</div>';
        return;
    }
    
    const ageBuckets = {
        "0-1": 0, "1-2": 0, "2-3": 0, "3-4": 0, "4-5": 0,
        "5-6": 0, "6-7": 0, "7-8": 0, "8-9": 0, "9-10": 0,
        "10-11": 0, "11-12": 0, "12-13": 0, "13-14": 0, "14-15": 0, "15+": 0
    };
    
    data.forEach(bus => {
        const age = calculateBusAge(bus.registrationDate);
        if (age !== null && age >= 0) {
            const bin = getAgeBin(age);
            if (bin && ageBuckets.hasOwnProperty(bin)) ageBuckets[bin]++;
        }
    });
    
    const maxCount = Math.max(...Object.values(ageBuckets));
    let html = '';
    
    for (const [range, count] of Object.entries(ageBuckets)) {
        const isMax = count === maxCount && maxCount > 0;
        const percentage = data.length > 0 ? ((count / data.length) * 100).toFixed(1) : "0";
        html += `
            <div class="age-badge ${isMax ? 'highlight' : ''}">
                <div class="age-range">${range} yrs</div>
                <div class="age-count">${count}</div>
                <div class="age-percentage">${percentage}%</div>
            </div>
        `;
    }
    
    ageGrid.innerHTML = html;
}

// ==================== KPI UPDATES ====================

function updateKPIs(data) {
    if (!data || data.length === 0) {
        document.getElementById("totalFleet").innerText = "0";
        document.getElementById("makeTypeCount").innerText = "0";
        document.getElementById("classCount").innerText = "0";
        document.getElementById("classDetailCount").innerText = "0";
        document.getElementById("districtCount").innerText = "0";
        document.getElementById("swiftCount").innerText = "0";
        document.getElementById("swiftElectricCount").innerText = "0";
        document.getElementById("depotCount").innerText = "0";
        document.getElementById("workshopCount").innerText = "0";
        return;
    }
    
    const total = data.length;
    
    const makeTypes = new Set(data.map(b => b.makeType || "Unknown").filter(m => m !== "Unknown" && m !== "N/A" && m !== ""));
    const classCount = new Set(data.map(b => b.busClass || "Unknown").filter(c => c !== "Unknown" && c !== "")).size;
    const classDetailCount = new Set(data.map(b => b.classDetail || "").filter(cd => cd !== "" && cd !== "Unknown")).size;
    const districtCount = new Set(data.map(b => b.district || "").filter(d => d !== "" && d !== "Unknown")).size;
    const swiftCount = data.filter(b => {
        const busClass = String(b.busClass || '').toUpperCase();
        return busClass.includes('SWIFT');
    }).length;
    const swiftElectricCount = data.filter(b => {
        const busClass = String(b.busClass || '').toUpperCase();
        return busClass.includes('SWIFT - EV');
    }).length;
    const depotCount = new Set(data.map(b => b.depot || "Unknown").filter(d => d !== "Unknown" && d !== "")).size;
    const workshopCount = new Set(data.map(b => b.workshop || "Unknown").filter(w => w !== "Unknown" && w !== "")).size;
    
    document.getElementById("totalFleet").innerText = total.toLocaleString();
    document.getElementById("makeTypeCount").innerText = makeTypes.size;
    document.getElementById("classCount").innerText = classCount;
    document.getElementById("classDetailCount").innerText = classDetailCount;
    document.getElementById("districtCount").innerText = districtCount;
    document.getElementById("swiftCount").innerText = swiftCount.toLocaleString();
    document.getElementById("swiftElectricCount").innerText = swiftElectricCount.toLocaleString();
    document.getElementById("depotCount").innerText = depotCount;
    document.getElementById("workshopCount").innerText = workshopCount;
}

// ==================== HEATMAP FUNCTIONS ====================

let currentHeatmapType = 'district';

function safeString(value) {
    if (value === null || value === undefined) return "";
    return String(value).trim();
}

function getHeatTileClass(percentage) {
    const percent = parseFloat(percentage);
    if (isNaN(percent)) return 'heat-minimal';
    if (percent >= 80) return 'heat-intense';
    if (percent >= 60) return 'heat-high';
    if (percent >= 40) return 'heat-medium';
    if (percent >= 20) return 'heat-low';
    if (percent >= 5) return 'heat-very-low';
    return 'heat-minimal';
}

function formatPercentage(percent) {
    if (isNaN(percent)) return "0.00%";
    return percent.toFixed(2) + "%";
}

function renderDistrictHeatmap() {
    const heatmapGrid = document.getElementById('heatmapGrid');
    if (!heatmapGrid) return;
    
    if (!fleetData || fleetData.length === 0) {
        heatmapGrid.innerHTML = '<div class="no-data-message"><i class="fas fa-database"></i><p>No data available. Please upload fleet data.</p></div>';
        return;
    }
    
    const mapData = new Map();
    const total = fleetData.length;
    
    fleetData.forEach(bus => {
        let district = safeString(bus.district);
        if (district && district !== "" && district !== "Unknown" && district !== "N/A") {
            mapData.set(district, (mapData.get(district) || 0) + 1);
        }
    });
    
    const sorted = Array.from(mapData.entries()).sort((a, b) => b[1] - a[1]);
    
    if (sorted.length === 0) {
        heatmapGrid.innerHTML = '<div class="no-data-message"><i class="fas fa-map-marker-alt"></i><p>No district data available</p></div>';
        return;
    }
    
    let html = '';
    sorted.forEach(([name, count]) => {
        const percent = (count / total) * 100;
        const tileClass = getHeatTileClass(percent);
        const percentDisplay = formatPercentage(percent);
        
        html += `
            <div class="heatmap-card ${tileClass}">
                <div class="heatmap-name" title="${escapeHtml(name)}">${escapeHtml(name)}</div>
                <div class="heatmap-count">${count.toLocaleString()}</div>
                <div class="heatmap-percentage">${percentDisplay}</div>
            </div>
        `;
    });
    
    heatmapGrid.innerHTML = html;
}

function renderDepotHeatmap() {
    const heatmapGrid = document.getElementById('heatmapGrid');
    if (!heatmapGrid) return;
    
    if (!fleetData || fleetData.length === 0) {
        heatmapGrid.innerHTML = '<div class="no-data-message"><i class="fas fa-database"></i><p>No data available. Please upload fleet data.</p></div>';
        return;
    }
    
    const mapData = new Map();
    const total = fleetData.length;
    
    fleetData.forEach(bus => {
        let depot = safeString(bus.depot);
        if (depot && depot !== "" && depot !== "Unknown" && depot !== "N/A") {
            mapData.set(depot, (mapData.get(depot) || 0) + 1);
        }
    });
    
    const sorted = Array.from(mapData.entries()).sort((a, b) => b[1] - a[1]);
    
    if (sorted.length === 0) {
        heatmapGrid.innerHTML = '<div class="no-data-message"><i class="fas fa-building"></i><p>No depot data available</p></div>';
        return;
    }
    
    let html = '';
    sorted.forEach(([name, count]) => {
        const percent = (count / total) * 100;
        const tileClass = getHeatTileClass(percent);
        const percentDisplay = formatPercentage(percent);
        
        html += `
            <div class="heatmap-card ${tileClass}">
                <div class="heatmap-name" title="${escapeHtml(name)}">${escapeHtml(name)}</div>
                <div class="heatmap-count">${count.toLocaleString()}</div>
                <div class="heatmap-percentage">${percentDisplay}</div>
            </div>
        `;
    });
    
    heatmapGrid.innerHTML = html;
}

function renderWorkshopHeatmap() {
    const heatmapGrid = document.getElementById('heatmapGrid');
    if (!heatmapGrid) return;
    
    if (!fleetData || fleetData.length === 0) {
        heatmapGrid.innerHTML = '<div class="no-data-message"><i class="fas fa-database"></i><p>No data available. Please upload fleet data.</p></div>';
        return;
    }
    
    const mapData = new Map();
    const total = fleetData.length;
    
    fleetData.forEach(bus => {
        let workshop = safeString(bus.workshop);
        if (workshop && workshop !== "" && workshop !== "Unknown" && workshop !== "N/A") {
            mapData.set(workshop, (mapData.get(workshop) || 0) + 1);
        }
    });
    
    const sorted = Array.from(mapData.entries()).sort((a, b) => b[1] - a[1]);
    
    if (sorted.length === 0) {
        heatmapGrid.innerHTML = '<div class="no-data-message"><i class="fas fa-tools"></i><p>No workshop data available</p></div>';
        return;
    }
    
    let html = '';
    sorted.forEach(([name, count]) => {
        const percent = (count / total) * 100;
        const tileClass = getHeatTileClass(percent);
        const percentDisplay = formatPercentage(percent);
        
        html += `
            <div class="heatmap-card ${tileClass}">
                <div class="heatmap-name" title="${escapeHtml(name)}">${escapeHtml(name)}</div>
                <div class="heatmap-count">${count.toLocaleString()}</div>
                <div class="heatmap-percentage">${percentDisplay}</div>
            </div>
        `;
    });
    
    heatmapGrid.innerHTML = html;
}

function renderMakeTypeHeatmap() {
    const heatmapGrid = document.getElementById('heatmapGrid');
    if (!heatmapGrid) return;
    
    if (!fleetData || fleetData.length === 0) {
        heatmapGrid.innerHTML = '<div class="no-data-message"><i class="fas fa-database"></i><p>No data available. Please upload fleet data.</p></div>';
        return;
    }
    
    const mapData = new Map();
    const total = fleetData.length;
    
    fleetData.forEach(bus => {
        let makeType = safeString(bus.makeType);
        if (makeType && makeType !== "" && makeType !== "Unknown" && makeType !== "N/A") {
            mapData.set(makeType, (mapData.get(makeType) || 0) + 1);
        }
    });
    
    const sorted = Array.from(mapData.entries()).sort((a, b) => b[1] - a[1]);
    
    if (sorted.length === 0) {
        heatmapGrid.innerHTML = '<div class="no-data-message"><i class="fas fa-industry"></i><p>No make & type data available</p></div>';
        return;
    }
    
    let html = '';
    sorted.forEach(([name, count]) => {
        const percent = (count / total) * 100;
        const tileClass = getHeatTileClass(percent);
        const percentDisplay = formatPercentage(percent);
        
        html += `
            <div class="heatmap-card ${tileClass}">
                <div class="heatmap-name" title="${escapeHtml(name)}">${escapeHtml(name)}</div>
                <div class="heatmap-count">${count.toLocaleString()}</div>
                <div class="heatmap-percentage">${percentDisplay}</div>
            </div>
        `;
    });
    
    heatmapGrid.innerHTML = html;
}

function renderBusClassHeatmap() {
    const heatmapGrid = document.getElementById('heatmapGrid');
    if (!heatmapGrid) return;
    
    if (!fleetData || fleetData.length === 0) {
        heatmapGrid.innerHTML = '<div class="no-data-message"><i class="fas fa-database"></i><p>No data available. Please upload fleet data.</p></div>';
        return;
    }
    
    const mapData = new Map();
    const total = fleetData.length;
    
    fleetData.forEach(bus => {
        let busClass = safeString(bus.busClass);
        if (busClass && busClass !== "" && busClass !== "Unknown" && busClass !== "N/A") {
            mapData.set(busClass, (mapData.get(busClass) || 0) + 1);
        }
    });
    
    const sorted = Array.from(mapData.entries()).sort((a, b) => b[1] - a[1]);
    
    if (sorted.length === 0) {
        heatmapGrid.innerHTML = '<div class="no-data-message"><i class="fas fa-tag"></i><p>No bus class data available</p></div>';
        return;
    }
    
    let html = '';
    sorted.forEach(([name, count]) => {
        const percent = (count / total) * 100;
        const tileClass = getHeatTileClass(percent);
        const percentDisplay = formatPercentage(percent);
        
        html += `
            <div class="heatmap-card ${tileClass}">
                <div class="heatmap-name" title="${escapeHtml(name)}">${escapeHtml(name)}</div>
                <div class="heatmap-count">${count.toLocaleString()}</div>
                <div class="heatmap-percentage">${percentDisplay}</div>
            </div>
        `;
    });
    
    heatmapGrid.innerHTML = html;
}

function renderClassDetailHeatmap() {
    const heatmapGrid = document.getElementById('heatmapGrid');
    if (!heatmapGrid) return;
    
    if (!fleetData || fleetData.length === 0) {
        heatmapGrid.innerHTML = '<div class="no-data-message"><i class="fas fa-database"></i><p>No data available. Please upload fleet data.</p></div>';
        return;
    }
    
    const mapData = new Map();
    const total = fleetData.length;
    
    fleetData.forEach(bus => {
        let classDetail = safeString(bus.classDetail);
        if (classDetail && classDetail !== "" && classDetail !== "Unknown" && classDetail !== "N/A") {
            mapData.set(classDetail, (mapData.get(classDetail) || 0) + 1);
        }
    });
    
    const sorted = Array.from(mapData.entries()).sort((a, b) => b[1] - a[1]).slice(0, 30);
    
    if (sorted.length === 0) {
        heatmapGrid.innerHTML = '<div class="no-data-message"><i class="fas fa-info-circle"></i><p>No class detail data available</p></div>';
        return;
    }
    
    let html = '';
    sorted.forEach(([name, count]) => {
        const percent = (count / total) * 100;
        const tileClass = getHeatTileClass(percent);
        const percentDisplay = formatPercentage(percent);
        const displayName = name.length > 25 ? name.substring(0, 22) + '...' : name;
        
        html += `
            <div class="heatmap-card ${tileClass}">
                <div class="heatmap-name" title="${escapeHtml(name)}">${escapeHtml(displayName)}</div>
                <div class="heatmap-count">${count.toLocaleString()}</div>
                <div class="heatmap-percentage">${percentDisplay}</div>
            </div>
        `;
    });
    
    heatmapGrid.innerHTML = html;
}

function renderHeatmap() {
    switch(currentHeatmapType) {
        case 'district':
            renderDistrictHeatmap();
            break;
        case 'depot':
            renderDepotHeatmap();
            break;
        case 'workshop':
            renderWorkshopHeatmap();
            break;
        case 'makeType':
            renderMakeTypeHeatmap();
            break;
        case 'busClass':
            renderBusClassHeatmap();
            break;
        case 'classDetail':
            renderClassDetailHeatmap();
            break;
        default:
            renderDistrictHeatmap();
    }
}

function setupHeatmapTiles() {
    const tiles = document.querySelectorAll('.heatmap-tile');
    
    if (tiles.length === 0) return;
    
    tiles.forEach(tile => {
        tile.removeEventListener('click', tile._handler);
        
        const handler = function() {
            const heatmapType = this.getAttribute('data-heatmap');
            tiles.forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            currentHeatmapType = heatmapType;
            renderHeatmap();
        };
        
        tile._handler = handler;
        tile.addEventListener('click', handler);
    });
}

// ==================== DASHBOARD REFRESH ====================

async function refreshDashboard() {
    if (!fleetData) {
        fleetData = [];
        window.fleetData = [];
    }
    
    updateKPIs(fleetData);
    updateAgeGrid(fleetData);
    renderHeatmap();
    setupHeatmapTiles();
    setupKpiClickHandlers();
    setupAgeDistributionClickHandler();
    
    // Refresh buslist
    if (window.buslist) {
        setTimeout(() => {
            if (typeof window.buslist.refresh === 'function') {
                window.buslist.refresh();
            } else if (typeof window.buslist.init === 'function') {
                window.buslist.init();
            }
        }, 200);
    }
    
    // Refresh transfer module
    if (window.transfer && typeof window.transfer.refresh === 'function') {
        setTimeout(() => window.transfer.refresh(), 250);
    }
}

// ==================== CLEAR DATA ====================

async function clearAllData() {
    if (confirm("⚠️ Delete entire fleet database? This action cannot be undone.")) {
        fleetData = [];
        window.fleetData = fleetData;
        localStorage.setItem("keralaRtcFleetData", JSON.stringify(fleetData));
        await refreshDashboard();
        const uploadMsg = document.getElementById("uploadMsg");
        if (uploadMsg) {
            uploadMsg.innerHTML = "<span class='success'>Database cleared.</span>";
            setTimeout(() => {
                if (uploadMsg.innerHTML.includes('cleared')) uploadMsg.innerHTML = '';
            }, 3000);
        }
    }
}

// ==================== AUTH UI UPDATE ====================

function getCurrentUser() {
    const stored = localStorage.getItem("rtcCurrentUser");
    if (stored) {
        try {
            return JSON.parse(stored);
        } catch(e) {
            return null;
        }
    }
    return null;
}

function isAdmin() {
    const user = getCurrentUser();
    return user && user.role === 'admin';
}

function hasPermission(permission) {
    const user = getCurrentUser();
    if (!user) return false;
    if (user.role === 'admin') return true;
    if (user.role === 'supervisor' && (permission === 'transferBus' || permission === 'uploadExcel' || permission === 'exportData')) return true;
    if (permission === 'viewData') return true;
    return false;
}

function updateUIByAuth() {
    const loginStatusSpan = document.getElementById("loginStatusSpan");
    const logoutBtn = document.getElementById("logoutBtn");
    const adminZone = document.getElementById("adminZone");
    const transferTile = document.getElementById("transferTile");
    const userManagerTile = document.getElementById("userManagerTile");
    
    const user = getCurrentUser();
    if (user) {
        if (loginStatusSpan) loginStatusSpan.innerHTML = `<i class="fas fa-check-circle"></i> ${user.username} (${user.role})`;
        if (logoutBtn) logoutBtn.style.display = "inline-block";
        if (adminZone) adminZone.style.display = isAdmin() ? "block" : "none";
        if (transferTile) transferTile.style.display = hasPermission('transferBus') ? "flex" : "none";
        if (userManagerTile) userManagerTile.style.display = isAdmin() ? "flex" : "none";
    } else {
        if (loginStatusSpan) loginStatusSpan.innerHTML = `<i class="fas fa-user-circle"></i> Not logged in`;
        if (logoutBtn) logoutBtn.style.display = "none";
        if (adminZone) adminZone.style.display = "none";
        if (transferTile) transferTile.style.display = "none";
        if (userManagerTile) userManagerTile.style.display = "none";
    }
}

// ==================== TAB NAVIGATION ====================

function setupTabNavigation() {
    const sectionTiles = document.querySelectorAll('.section-tile');
    const sections = ['dashboardSection', 'buslistSection', 'transferSection', 'usermanagerSection'];
    
    if (sectionTiles.length === 0) return;
    
    sectionTiles.forEach(tile => {
        tile.addEventListener('click', function() {
            const targetSection = this.getAttribute('data-section');
            const targetId = `${targetSection}Section`;
            
            sectionTiles.forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            
            sections.forEach(sectionId => {
                const section = document.getElementById(sectionId);
                if (section) section.style.display = 'none';
            });
            
            const activeSection = document.getElementById(targetId);
            if (activeSection) activeSection.style.display = 'block';
            
            if (targetSection === 'buslist' && window.buslist) {
                setTimeout(() => {
                    if (typeof window.buslist.refresh === 'function') {
                        window.buslist.refresh();
                    } else if (typeof window.buslist.init === 'function') {
                        window.buslist.init();
                    }
                }, 100);
            } else if (targetSection === 'transfer' && window.transfer) {
                setTimeout(() => {
                    if (typeof window.transfer.refresh === 'function') {
                        window.transfer.refresh();
                    } else if (typeof window.transfer.init === 'function') {
                        window.transfer.init();
                    }
                }, 100);
            } else if (targetSection === 'usermanager' && window.usermanager && isAdmin()) {
                setTimeout(() => {
                    if (typeof window.usermanager.refresh === 'function') {
                        window.usermanager.refresh();
                    } else if (typeof window.usermanager.init === 'function') {
                        window.usermanager.init();
                    }
                }, 100);
            } else if (targetSection === 'dashboard') {
                renderHeatmap();
            }
        });
    });
}

// ==================== EVENT LISTENERS ====================

function initEventListeners() {
    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
        logoutBtn.onclick = () => {
            localStorage.removeItem("rtcCurrentUser");
            window.location.href = "login.html";
        };
    }
    
    const closeModalBtn = document.getElementById("closeModalBtn");
    const closeModalFooterBtn = document.getElementById("closeModalFooterBtn");
    const detailModal = document.getElementById("detailModal");
    
    if (closeModalBtn) closeModalBtn.onclick = closeModal;
    if (closeModalFooterBtn) closeModalFooterBtn.onclick = closeModal;
    if (detailModal) {
        detailModal.onclick = (e) => {
            if (e.target === detailModal) closeModal();
        };
    }
    
    const uploadBtn = document.getElementById("uploadBtn");
    const clearBtn = document.getElementById("clearDataBtn");
    const exportBtn = document.getElementById("exportBtn");
    const fileInput = document.getElementById("excelUpload");
    
    if (uploadBtn) {
        uploadBtn.onclick = () => {
            if (!hasPermission('uploadExcel')) {
                const uploadMsg = document.getElementById("uploadMsg");
                if (uploadMsg) uploadMsg.innerHTML = "<span class='error'>You don't have permission to upload database.</span>";
                return;
            }
            if (fileInput && fileInput.files.length === 0) {
                const uploadMsg = document.getElementById("uploadMsg");
                if (uploadMsg) uploadMsg.innerHTML = "<span class='error'>Select an Excel file first.</span>";
                return;
            }
            if (fileInput) uploadExcel(fileInput.files[0]);
        };
    }
    
    if (clearBtn) {
        clearBtn.onclick = () => {
            if (!isAdmin()) {
                alert("You don't have permission to clear fleet data.");
                return;
            }
            clearAllData();
        };
    }
    
    if (exportBtn) {
        exportBtn.onclick = () => {
            if (!hasPermission('exportData')) {
                alert("You don't have permission to export data.");
                return;
            }
            if (fleetData.length === 0) {
                alert("No data to export");
                return;
            }
            const ws = XLSX.utils.json_to_sheet(fleetData);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Fleet Data');
            XLSX.writeFile(wb, `fleet_data_${new Date().toISOString().slice(0,10)}.xlsx`);
        };
    }
    
    const homeBtn = document.getElementById("homeBtn");
    if (homeBtn) {
        homeBtn.onclick = () => {
            window.location.href = "home.html";
        };
    }
    
    const darkModeToggle = document.getElementById("darkModeToggle");
    if (darkModeToggle) {
        darkModeToggle.onclick = () => {
            document.body.classList.toggle('dark-mode');
            localStorage.setItem('darkMode', document.body.classList.contains('dark-mode'));
        };
    }
}

// ==================== INITIALIZATION ====================

async function loadFleetData() {
    const stored = localStorage.getItem("keralaRtcFleetData");
    if (stored) {
        try {
            fleetData = JSON.parse(stored);
        } catch(e) {
            fleetData = [];
        }
    } else {
        // Sample data
        fleetData = [
            { busNo: "KL-01-AB-1234", regNo: "KL-01-AB-1234", registrationDate: "2015-01-15", makeType: "Ashok Leyland", busClass: "ORDINARY", classDetail: "Standard", depot: "TVM", workshop: "Central Works", district: "Thiruvananthapuram" },
            { busNo: "KL-02-CD-5678", regNo: "KL-02-CD-5678", registrationDate: "2018-03-20", makeType: "Tata Motors", busClass: "SWIFT DELUXE", classDetail: "AC", depot: "KLM", workshop: "KLM Workshop", district: "Kollam" },
            { busNo: "KL-03-EF-9012", regNo: "KL-03-EF-9012", registrationDate: "2020-06-10", makeType: "Volvo", busClass: "ORDINARY", classDetail: "Luxury", depot: "PTA", workshop: "PTA Workshop", district: "Pathanamthitta" },
            { busNo: "KL-07-GH-2345", regNo: "KL-07-GH-2345", registrationDate: "2022-11-20", makeType: "Ashok Leyland", busClass: "SWIFT - EV", classDetail: "Electric", depot: "EKM", workshop: "Regional Workshop Aluva", district: "Ernakulam" },
            { busNo: "KL-11-IJ-1234", regNo: "KL-11-IJ-1234", registrationDate: "2019-08-15", makeType: "Tata Motors", busClass: "SWIFT SFP", classDetail: "Standard", depot: "KKD", workshop: "KKD Workshop", district: "Kozhikkode" },
            { busNo: "KL-10-KL-5678", regNo: "KL-10-KL-5678", registrationDate: "2023-01-10", makeType: "Volvo", busClass: "SWIFT - EV PLUS", classDetail: "Luxury EV", depot: "MLP", workshop: "MLP Workshop", district: "Malappuram" }
        ];
        localStorage.setItem("keralaRtcFleetData", JSON.stringify(fleetData));
    }
    window.fleetData = fleetData;
    return fleetData;
}

async function init() {
    // Check dark mode
    if (localStorage.getItem('darkMode') === 'true') {
        document.body.classList.add('dark-mode');
    }
    
    // Load fleet data
    await loadFleetData();
    
    // Update UI based on auth
    updateUIByAuth();
    
    // Initialize dashboard
    await refreshDashboard();
    
    // Setup tab navigation
    setupTabNavigation();
    
    // Setup event listeners
    initEventListeners();
    
    // Initialize buslist module if available
    if (window.buslist) {
        setTimeout(() => {
            if (typeof window.buslist.init === 'function') {
                window.buslist.init();
            } else if (typeof window.buslist.refresh === 'function') {
                window.buslist.refresh();
            }
        }, 200);
    }
    
    // Initialize transfer module if available
    if (window.transfer) {
        setTimeout(() => {
            if (typeof window.transfer.init === 'function') {
                window.transfer.init();
            } else if (typeof window.transfer.refresh === 'function') {
                window.transfer.refresh();
            }
        }, 300);
    }
    
    // Initialize user management if available and admin
    if (window.usermanager && isAdmin()) {
        setTimeout(() => {
            if (typeof window.usermanager.init === 'function') {
                window.usermanager.init();
            } else if (typeof window.usermanager.refresh === 'function') {
                window.usermanager.refresh();
            }
        }, 400);
    }
    
    console.log("Application initialized with", fleetData.length, "buses");
}

// Expose global functions
window.fleetData = fleetData;
window.renderHeatmap = renderHeatmap;
window.refreshFleetData = function() {
    window.fleetData = fleetData;
    refreshDashboard();
};
window.closeModal = closeModal;
window.showAgeDetails = showAgeRangeDetail;
window.showHeatmapDetails = function(name, count, percent) {
    showDetailModal(`Heatmap: ${name}`, [[name, count]], count, "buses");
};
window.resetUserPassword = function(username) {
    const newPassword = prompt(`Enter new password for ${username}:`);
    if (newPassword && newPassword.length >= 4) {
        alert(`Password reset for ${username} to: ${newPassword}`);
    } else {
        alert("Password must be at least 4 characters");
    }
};
window.deleteUser = function(username) {
    if (confirm(`Delete user ${username}?`)) {
        alert(`User ${username} deleted`);
    }
};

// Start application
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}