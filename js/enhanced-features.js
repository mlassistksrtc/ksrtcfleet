// ==================== ENHANCED FEATURES MODULE ====================
// This file adds new features WITHOUT modifying existing functions

(function() {
    'use strict';
    
    // Wait for DOM to be fully loaded
    function initEnhancedFeatures() {
        console.log("Initializing enhanced features...");
        
        // Check if we're on home page or index page
        if (!document.querySelector('.app-container') && !document.querySelector('.claims-container')) {
            console.log("Not on main page, skipping enhanced features");
            return;
        }
        
        // Add all enhanced features safely
        addScrappedBusesTile();
        addClaimsManagementTile();
        addTransferPatternButton();
        addFleetHealthWidget();
        addDepotPerformanceWidget();
        addSystemHealthIndicator();
        addNotificationBell();
        initUserTour();
        
        // Start background processes only on home/dashboard page
        if (document.querySelector('.dashboard-grid') || document.querySelector('.kpi-grid')) {
            startNotificationPolling();
            startAutoArchiving();
        }
        
        console.log("Enhanced features initialized successfully");
    }
    
    // ==================== HELPER FUNCTIONS ====================
    
    // Get MASTER fleet data directly from localStorage (not role-filtered)
    function getMasterFleetData() {
        var stored = localStorage.getItem("keralaRtcFleetData");
        if (stored) {
            try {
                return JSON.parse(stored);
            } catch(e) {
                return [];
            }
        }
        return [];
    }
    
    // Get MASTER dock entries directly from localStorage
    function getMasterDockEntries() {
        var stored = localStorage.getItem("keralaRtcDockEntries");
        if (stored) {
            try {
                return JSON.parse(stored);
            } catch(e) {
                return [];
            }
        }
        return [];
    }
    
    // Correct age calculation based on registration date
    function calculateBusAgeCorrect(registrationDate) {
        if (!registrationDate) return null;
        try {
            var birthDate = null;
            
            if (typeof registrationDate === 'string') {
                // Try DD/MM/YYYY format
                if (registrationDate.includes('/')) {
                    var parts = registrationDate.split('/');
                    if (parts.length === 3) {
                        birthDate = new Date(parts[2], parts[1] - 1, parts[0]);
                    }
                }
                // Try YYYY-MM-DD format
                else if (registrationDate.includes('-')) {
                    var parts = registrationDate.split('-');
                    if (parts.length === 3) {
                        birthDate = new Date(parts[0], parts[1] - 1, parts[2]);
                    }
                }
                else {
                    birthDate = new Date(registrationDate);
                }
            } else if (typeof registrationDate === 'number') {
                var excelEpoch = new Date(1899, 11, 30);
                birthDate = new Date(excelEpoch.getTime() + registrationDate * 86400000);
            }
            
            if (!birthDate || isNaN(birthDate.getTime())) return null;
            
            var today = new Date();
            var age = (today - birthDate) / (1000 * 60 * 60 * 24 * 365.25);
            return age > 0 ? age : 0;
        } catch(e) {
            console.warn("Age calculation error for:", registrationDate, e);
            return null;
        }
    }
    
    function formatDateDMY(dateStr) {
        if (!dateStr) return "-";
        try {
            var d = new Date(dateStr);
            if (!isNaN(d.getTime())) {
                var day = d.getDate().toString().padStart(2, '0');
                var month = (d.getMonth() + 1).toString().padStart(2, '0');
                var year = d.getFullYear();
                return day + '/' + month + '/' + year;
            }
            if (typeof dateStr === 'string' && dateStr.includes('/')) {
                return dateStr;
            }
            return dateStr;
        } catch(e) {
            return dateStr;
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
            return dateStr;
        } catch(e) {
            return dateStr;
        }
    }
    
    function escapeHtml(text) {
        if (!text) return "";
        var div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    function showToastMessage(message, type) {
        var toast = document.createElement('div');
        var bgColor = type === 'error' ? '#dc2626' : (type === 'warning' ? '#f59e0b' : '#10b981');
        toast.style.cssText = 'position: fixed; bottom: 20px; right: 20px; background: ' + bgColor + '; color: white; padding: 12px 20px; border-radius: 8px; z-index: 10001; animation: slideInRight 0.3s ease; box-shadow: 0 4px 12px rgba(0,0,0,0.15);';
        toast.innerHTML = '<i class="fas ' + (type === 'error' ? 'fa-exclamation-circle' : (type === 'warning' ? 'fa-exclamation-triangle' : 'fa-check-circle')) + '"></i> ' + escapeHtml(message);
        document.body.appendChild(toast);
        setTimeout(function() { toast.remove(); }, 3000);
    }
    
    // ==================== CLAIMS MANAGEMENT TILE ====================
    
    function addClaimsManagementTile() {
        if (document.getElementById('claimsManagementTile')) return;
        
        var sectionTiles = document.getElementById('sectionTiles');
        if (!sectionTiles) return;
        
        // Get current user to check role
        var currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
        
        // Claims tile should be visible to operator and above
        var claimsTile = document.createElement('div');
        claimsTile.id = 'claimsManagementTile';
        claimsTile.className = 'section-tile';
        claimsTile.setAttribute('data-section', 'claims');
        claimsTile.innerHTML = `
            <div class="section-tile-icon"><i class="fas fa-file-invoice-dollar"></i></div>
            <div class="section-tile-content">
                <h3>Claims Management</h3>
                <p>Insurance claims, settlements, and recovery tracking system</p>
            </div>
        `;
        
        // Find where to insert - after Dock Position tile or before scrapped tile
        var dockTile = null;
        var tiles = sectionTiles.children;
        for (var i = 0; i < tiles.length; i++) {
            if (tiles[i].getAttribute('data-section') === 'dock-position') {
                dockTile = tiles[i];
                break;
            }
        }
        
        if (dockTile && dockTile.nextSibling) {
            sectionTiles.insertBefore(claimsTile, dockTile.nextSibling);
        } else {
            sectionTiles.appendChild(claimsTile);
        }
        
        claimsTile.addEventListener('click', function() {
            // Mark active tile
            var allTiles = document.querySelectorAll('.section-tile');
            for (var i = 0; i < allTiles.length; i++) {
                allTiles[i].classList.remove('active');
            }
            this.classList.add('active');
            
            // Hide all sections
            var sections = ['dashboardSection', 'buslistSection', 'transferSection', 'usermanagerSection', 'scrappedSection'];
            for (var i = 0; i < sections.length; i++) {
                var el = document.getElementById(sections[i]);
                if (el) el.style.display = 'none';
            }
            
            // Navigate to claims.html
            window.location.href = 'claims.html';
        });
    }
    
    // ==================== SCRAPPED BUSES TILE ====================
    
    function addScrappedBusesTile() {
        if (document.getElementById('scrappedTile')) return;
        
        var sectionTiles = document.getElementById('sectionTiles');
        if (!sectionTiles) return;
        
        var currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
        if (currentUser.role !== 'admin' && currentUser.role !== 'supervisor') return;
        
        var scrappedTile = document.createElement('div');
        scrappedTile.id = 'scrappedTile';
        scrappedTile.className = 'section-tile';
        scrappedTile.setAttribute('data-section', 'scrapped');
        scrappedTile.innerHTML = `
            <div class="section-tile-icon"><i class="fas fa-trash-alt"></i></div>
            <div class="section-tile-content">
                <h3>Scrapped Buses</h3>
                <p>View, edit, restore and bulk import scrapped buses</p>
            </div>
        `;
        
        var userManagerTile = document.getElementById('userManagerTile');
        if (userManagerTile) {
            sectionTiles.insertBefore(scrappedTile, userManagerTile);
        } else {
            sectionTiles.appendChild(scrappedTile);
        }
        
        scrappedTile.addEventListener('click', function() {
            var allTiles = document.querySelectorAll('.section-tile');
            for (var i = 0; i < allTiles.length; i++) {
                allTiles[i].classList.remove('active');
            }
            this.classList.add('active');
            
            var sections = ['dashboardSection', 'buslistSection', 'transferSection', 'usermanagerSection'];
            for (var i = 0; i < sections.length; i++) {
                var el = document.getElementById(sections[i]);
                if (el) el.style.display = 'none';
            }
            
            var allDynamicSections = document.querySelectorAll('.section-content');
            for (var i = 0; i < allDynamicSections.length; i++) {
                var sec = allDynamicSections[i];
                if (sec.id !== 'scrappedSection') {
                    sec.style.display = 'none';
                }
            }
            
            var scrappedSection = document.getElementById('scrappedSection');
            if (!scrappedSection) {
                scrappedSection = createScrappedSection();
                document.querySelector('.app-container').appendChild(scrappedSection);
            } else {
                scrappedSection.style.display = 'block';
            }
            
            if (typeof renderScrappedBusesTable === 'function') {
                renderScrappedBusesTable();
            }
        });
    }
    
    function createScrappedSection() {
        var currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
        
        var section = document.createElement('div');
        section.id = 'scrappedSection';
        section.className = 'section-content';
        section.style.display = 'block';
        section.innerHTML = `
            <div class="user-management-container">
                <div class="user-header">
                    <h2><i class="fas fa-trash-alt"></i> Scrapped Buses Management <span style="font-size: 0.7rem; background: #fef3c7; padding: 2px 8px; border-radius: 20px; margin-left: 10px;">Reference Records</span></h2>
                    <div class="user-header-actions">
                        <div class="search-wrapper" style="display: inline-block; width: 250px; margin-right: 10px;">
                            <i class="fas fa-search search-icon"></i>
                            <input type="text" id="scrappedSearchInput" placeholder="Search by Bus No, Agenda No, Reason..." style="padding: 8px 12px 8px 35px; border-radius: 8px; border: 1px solid #cbd5e1; width: 100%;">
                        </div>
                        <button class="btn btn-sm btn-outline" id="refreshScrappedBtn"><i class="fas fa-sync-alt"></i> Refresh</button>
                        <button class="btn btn-sm btn-excel" id="exportScrappedExcelBtn"><i class="fas fa-file-excel"></i> Export to Excel</button>
                        <button class="btn btn-sm btn-pdf" id="exportScrappedPdfBtn"><i class="fas fa-file-pdf"></i> Export to PDF</button>
                        ${currentUser.role === 'admin' ? '<button class="btn btn-sm btn-primary" id="bulkScrapImportBtn"><i class="fas fa-file-import"></i> Bulk Import</button>' : ''}
                        ${currentUser.role === 'admin' ? '<button class="btn btn-sm btn-danger" id="clearAllScrapBtn" style="background: #dc2626; color: white;"><i class="fas fa-trash-alt"></i> Clear All</button>' : ''}
                    </div>
                </div>
                <div class="info-message" style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 10px; margin-bottom: 15px; border-radius: 8px;">
                    <i class="fas fa-info-circle"></i> <strong>Note:</strong> These are reference records only. Buses shown here may still be active in the master fleet.
                </div>
                <div class="table-card">
                    <div class="section-title"><i class="fas fa-trash-alt"></i> Scrapped Buses List</div>
                    <div class="table-wrapper">
                        <table id="scrappedBusesTable">
                            <thead>
                                <tr><th>Sl No</th><th>Bus No</th><th>Class</th><th>Make & Type</th><th>Reg Date</th><th>Depot</th><th>Workshop</th><th>Agenda Item No</th><th>Total KM</th><th>Scrapped Date</th><th>Scrapped By</th><th>Actions</th></tr>
                            </thead>
                            <tbody id="scrappedBusesTableBody"><tr><td colspan="12">Loading...</div> </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        
        setTimeout(function() {
            var searchInput = document.getElementById('scrappedSearchInput');
            if (searchInput) {
                searchInput.addEventListener('keyup', function() {
                    if (typeof renderScrappedBusesTable === 'function') renderScrappedBusesTable();
                });
            }
            
            var refreshBtn = document.getElementById('refreshScrappedBtn');
            if (refreshBtn) {
                refreshBtn.onclick = function() {
                    if (typeof renderScrappedBusesTable === 'function') renderScrappedBusesTable();
                };
            }
            
            var exportExcelBtn = document.getElementById('exportScrappedExcelBtn');
            if (exportExcelBtn) {
                exportExcelBtn.onclick = function() {
                    if (typeof exportScrappedToExcel === 'function') exportScrappedToExcel();
                };
            }
            
            var exportPdfBtn = document.getElementById('exportScrappedPdfBtn');
            if (exportPdfBtn) {
                exportPdfBtn.onclick = function() {
                    if (typeof exportScrappedToPDF === 'function') exportScrappedToPDF();
                };
            }
            
            if (currentUser.role === 'admin') {
                var bulkImportBtn = document.getElementById('bulkScrapImportBtn');
                if (bulkImportBtn) {
                    bulkImportBtn.onclick = function() {
                        if (typeof showBulkScrapImportModal === 'function') showBulkScrapImportModal();
                    };
                }
                
                var clearAllScrapBtn = document.getElementById('clearAllScrapBtn');
                if (clearAllScrapBtn) {
                    clearAllScrapBtn.onclick = function() {
                        if (typeof clearAllScrapRecords === 'function') clearAllScrapRecords();
                    };
                }
            }
            
            if (typeof renderScrappedBusesTable === 'function') {
                renderScrappedBusesTable();
            }
        }, 100);
        
        return section;
    }
    
    // ==================== ADD TRANSFER PATTERN BUTTON ====================
    
    function addTransferPatternButton() {
        if (document.getElementById('transferPatternBtn')) return;
        
        var analyticsSection = document.querySelector('.analytics-section .section-title');
        if (!analyticsSection) {
            var sectionTitles = document.querySelectorAll('.section-title');
            for (var i = 0; i < sectionTitles.length; i++) {
                if (sectionTitles[i].innerText.includes('KPI') || sectionTitles[i].innerText.includes('Dashboard')) {
                    analyticsSection = sectionTitles[i];
                    break;
                }
            }
            if (!analyticsSection) return;
        }
        
        var patternBtn = document.createElement('button');
        patternBtn.id = 'transferPatternBtn';
        patternBtn.className = 'btn btn-sm btn-outline';
        patternBtn.innerHTML = '<i class="fas fa-chart-pie"></i> Transfer Patterns';
        patternBtn.style.marginLeft = '10px';
        patternBtn.onclick = function() {
            if (typeof showTransferPatternAnalytics === 'function') {
                showTransferPatternAnalytics();
            } else {
                showToastMessage("Transfer patterns feature available in transfer module", "info");
            }
        };
        analyticsSection.appendChild(patternBtn);
        
        var compareBtn = document.createElement('button');
        compareBtn.id = 'compareBusesBtn';
        compareBtn.className = 'btn btn-sm btn-outline';
        compareBtn.innerHTML = '<i class="fas fa-chart-line"></i> Compare Buses';
        compareBtn.style.marginLeft = '10px';
        compareBtn.onclick = function() {
            if (typeof openCompareBusesModal === 'function') {
                openCompareBusesModal();
            } else {
                showToastMessage("Compare buses feature available in transfer module", "info");
            }
        };
        analyticsSection.appendChild(compareBtn);
        
        var bulkExportBtn = document.createElement('button');
        bulkExportBtn.id = 'bulkExportBtn';
        bulkExportBtn.className = 'btn btn-sm btn-outline';
        bulkExportBtn.innerHTML = '<i class="fas fa-download"></i> Bulk Export';
        bulkExportBtn.style.marginLeft = '10px';
        bulkExportBtn.onclick = function() {
            if (typeof openBulkExportModal === 'function') {
                openBulkExportModal();
            } else {
                showToastMessage("Bulk export feature available in transfer module", "info");
            }
        };
        analyticsSection.appendChild(bulkExportBtn);
        
        var currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
        if (currentUser.role === 'admin' || currentUser.role === 'supervisor') {
            var staleBtn = document.createElement('button');
            staleBtn.id = 'staleTransferSettingsBtn';
            staleBtn.className = 'btn btn-sm btn-outline';
            staleBtn.innerHTML = '<i class="fas fa-bell"></i> Stale Alert Settings';
            staleBtn.style.marginLeft = '10px';
            staleBtn.onclick = function() {
                if (typeof showStaleTransferSettings === 'function') {
                    showStaleTransferSettings();
                } else {
                    showToastMessage("Stale alert settings available in transfer module", "info");
                }
            };
            analyticsSection.appendChild(staleBtn);
        }
    }
    
    // ==================== 1. FLEET HEALTH WIDGET ====================
    
    function addFleetHealthWidget() {
        if (document.getElementById('fleetHealthWidget')) return;
        
        var analyticsGrid = document.querySelector('.analytics-grid');
        if (!analyticsGrid) return;
        
        var healthCard = document.createElement('div');
        healthCard.id = 'fleetHealthWidget';
        healthCard.className = 'analytics-card';
        healthCard.style.cursor = 'pointer';
        healthCard.innerHTML = `
            <h3><i class="fas fa-heartbeat"></i> Fleet Health Dashboard</h3>
            <div id="fleetHealthStats" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;"></div>
            <div style="margin-top: 10px; text-align: center;">
                <button class="btn-sm btn-outline" onclick="window.refreshFleetHealthWidget && window.refreshFleetHealthWidget()">Refresh</button>
                <button class="btn-sm btn-outline" onclick="window.exportFleetHealthReport && window.exportFleetHealthReport()" style="margin-left: 8px;">Export Report</button>
            </div>
        `;
        
        healthCard.addEventListener('click', function(e) {
            if (e.target.tagName !== 'BUTTON') {
                showFleetHealthDetails();
            }
        });
        
        analyticsGrid.appendChild(healthCard);
        updateFleetHealth();
        setInterval(updateFleetHealth, 60000);
    }
    
    function updateFleetHealth() {
        var fleetData = getMasterFleetData();
        var dockEntries = getMasterDockEntries();
        
        var totalBuses = fleetData.length;
        var activeDocked = dockEntries.filter(function(e) { 
            return e.status !== "Released" && e.status !== "Rejected"; 
        }).length;
        var availableBuses = totalBuses - activeDocked;
        var availability = totalBuses > 0 ? ((availableBuses / totalBuses) * 100).toFixed(1) : 0;
        
        var youngBuses = 0;
        var mediumBuses = 0;
        var oldBuses = 0;
        var veryOldBuses = 0;
        
        for (var i = 0; i < fleetData.length; i++) {
            var bus = fleetData[i];
            var age = calculateBusAgeCorrect(bus.registrationDate);
            if (age !== null && !isNaN(age)) {
                if (age >= 0 && age < 5) youngBuses++;
                else if (age >= 5 && age < 10) mediumBuses++;
                else if (age >= 10 && age < 15) oldBuses++;
                else if (age >= 15) veryOldBuses++;
            }
        }
        
        var availabilityColor = '#10b981';
        if (availability < 70) availabilityColor = '#e67e22';
        if (availability < 50) availabilityColor = '#dc2626';
        
        var container = document.getElementById('fleetHealthStats');
        if (!container) return;
        
        container.innerHTML = `
            <div class="fleet-stat-item" data-stat="availability" data-title="Fleet Availability" style="background: #f8fafc; border-radius: 12px; padding: 10px; text-align: center; cursor: pointer;">
                <div style="font-size: 1.5rem; font-weight: 800; color: ${availabilityColor};">${availability}%</div>
                <div style="font-size: 0.7rem;">Fleet Availability</div>
            </div>
            <div class="fleet-stat-item" data-stat="workshop" data-title="Buses in Workshop" style="background: #f8fafc; border-radius: 12px; padding: 10px; text-align: center; cursor: pointer;">
                <div style="font-size: 1.5rem; font-weight: 800; color: #e67e22;">${activeDocked}</div>
                <div style="font-size: 0.7rem;">In Workshop</div>
            </div>
            <div class="fleet-stat-item" data-stat="young" data-title="Young Fleet (0-5 years)" style="background: #d1fae5; border-radius: 12px; padding: 10px; text-align: center; cursor: pointer;">
                <div style="font-size: 1.5rem; font-weight: 800; color: #065f46;">${youngBuses}</div>
                <div style="font-size: 0.7rem;">0-5 Years (Young)</div>
            </div>
            <div class="fleet-stat-item" data-stat="veryold" data-title="Old Fleet (15+ years)" style="background: #fee2e2; border-radius: 12px; padding: 10px; text-align: center; cursor: pointer;">
                <div style="font-size: 1.5rem; font-weight: 800; color: #991b1b;">${veryOldBuses}</div>
                <div style="font-size: 0.7rem;">15+ Years (Old)</div>
            </div>
        `;
        
        var statItems = container.querySelectorAll('.fleet-stat-item');
        for (var i = 0; i < statItems.length; i++) {
            var item = statItems[i];
            var statType = item.getAttribute('data-stat');
            var statTitle = item.getAttribute('data-title');
            item.onclick = (function(type, title) {
                return function() { showFleetStatDetail(type, title, fleetData, dockEntries); };
            })(statType, statTitle);
        }
        
        window.fleetHealthData = {
            totalBuses: totalBuses,
            activeDocked: activeDocked,
            availableBuses: availableBuses,
            availability: availability,
            youngBuses: youngBuses,
            mediumBuses: mediumBuses,
            oldBuses: oldBuses,
            veryOldBuses: veryOldBuses,
            fleetData: fleetData,
            dockEntries: dockEntries
        };
    }
    
    function showFleetHealthDetails() {
        var data = window.fleetHealthData;
        if (!data) {
            showToastMessage("No fleet data available", "error");
            return;
        }
        
        var modal = document.createElement('div');
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-card" style="max-width: 750px;">
                <div class="modal-header">
                    <h3><i class="fas fa-heartbeat"></i> Fleet Health Dashboard - Detailed View</h3>
                    <button class="modal-close" onclick="this.closest('.modal').remove()">&times;</button>
                </div>
                <div class="modal-body">
                    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin-bottom: 20px;">
                        <div style="background: #f8fafc; border-radius: 12px; padding: 15px; text-align: center;">
                            <div style="font-size: 1.8rem; font-weight: 800; color: #1e5631;">${data.totalBuses}</div>
                            <div style="font-size: 0.7rem;">Total Fleet</div>
                        </div>
                        <div style="background: #f8fafc; border-radius: 12px; padding: 15px; text-align: center;">
                            <div style="font-size: 1.8rem; font-weight: 800; color: #10b981;">${data.availableBuses}</div>
                            <div style="font-size: 0.7rem;">Available Buses</div>
                        </div>
                        <div style="background: #f8fafc; border-radius: 12px; padding: 15px; text-align: center;">
                            <div style="font-size: 1.8rem; font-weight: 800; color: #e67e22;">${data.activeDocked}</div>
                            <div style="font-size: 0.7rem;">In Workshop</div>
                        </div>
                    </div>
                    <h4>Age Distribution (from Master Fleet Data)</h4>
                    <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 10px;">
                        <div style="background: #d1fae5; border-radius: 12px; padding: 10px; text-align: center;">
                            <div style="font-size: 1.5rem; font-weight: 800; color: #065f46;">${data.youngBuses}</div>
                            <div style="font-size: 0.65rem;">0-5 Years (Young)</div>
                        </div>
                        <div style="background: #dbeafe; border-radius: 12px; padding: 10px; text-align: center;">
                            <div style="font-size: 1.5rem; font-weight: 800; color: #1e40af;">${data.mediumBuses}</div>
                            <div style="font-size: 0.65rem;">5-10 Years</div>
                        </div>
                        <div style="background: #fef3c7; border-radius: 12px; padding: 10px; text-align: center;">
                            <div style="font-size: 1.5rem; font-weight: 800; color: #92400e;">${data.oldBuses}</div>
                            <div style="font-size: 0.65rem;">10-15 Years</div>
                        </div>
                        <div style="background: #fee2e2; border-radius: 12px; padding: 10px; text-align: center;">
                            <div style="font-size: 1.5rem; font-weight: 800; color: #991b1b;">${data.veryOldBuses}</div>
                            <div style="font-size: 0.65rem;">15+ Years (Old)</div>
                        </div>
                    </div>
                    <div class="progress-bar" style="margin-top: 20px; height: 20px; background: #e2e8f0; border-radius: 10px; overflow: hidden;">
                        <div class="progress-fill" style="width: ${data.availability}%; height: 100%; background: linear-gradient(90deg, #e67e22, #f39c12); border-radius: 10px;"></div>
                    </div>
                    <div style="text-align: center; margin-top: 10px; font-size: 0.75rem;">Fleet Availability: ${data.availability}%</div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-outline" onclick="this.closest('.modal').remove()">Close</button>
                    <button class="btn btn-primary" onclick="window.exportFleetHealthReport && window.exportFleetHealthReport()">Export Full Report</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }
    
    function showFleetStatDetail(statType, title, fleetData, dockEntries) {
        var data = [];
        
        switch(statType) {
            case 'availability':
                var availableBuses = fleetData.filter(function(bus) {
                    var isDocked = dockEntries.some(function(entry) {
                        return entry.busNo === bus.busNo && entry.status !== "Released" && entry.status !== "Rejected";
                    });
                    return !isDocked;
                });
                data = availableBuses.map(function(bus, idx) {
                    return {
                        'Sl No': idx + 1,
                        'Bus No': bus.busNo || '-',
                        'Reg No': bus.regNo || '-',
                        'Depot': bus.depot || '-',
                        'Make Type': bus.makeType || '-',
                        'Class': bus.busClass || '-'
                    };
                });
                break;
            case 'workshop':
                var dockedBuses = dockEntries.filter(function(entry) {
                    return entry.status !== "Released" && entry.status !== "Rejected";
                });
                data = dockedBuses.map(function(entry, idx) {
                    return {
                        'Sl No': idx + 1,
                        'Bus No': entry.busNo,
                        'Depot': entry.homeDepot || entry.depot || '-',
                        'Docked Since': formatDateDMY(entry.dateOfDock),
                        'Reason': entry.dockReason || '-',
                        'Expected Release': formatDateDMY(entry.proposedReleaseDate)
                    };
                });
                break;
            case 'young':
                var youngBuses = fleetData.filter(function(bus) {
                    var age = calculateBusAgeCorrect(bus.registrationDate);
                    return age !== null && !isNaN(age) && age >= 0 && age < 5;
                });
                data = youngBuses.map(function(bus, idx) {
                    var age = calculateBusAgeCorrect(bus.registrationDate);
                    return {
                        'Sl No': idx + 1,
                        'Bus No': bus.busNo || '-',
                        'Reg No': bus.regNo || '-',
                        'Registration Date': formatDateDMY(bus.registrationDate),
                        'Age (Years)': age ? age.toFixed(2) : 'N/A',
                        'Depot': bus.depot || '-',
                        'Make Type': bus.makeType || '-'
                    };
                });
                break;
            case 'veryold':
                var veryOldBuses = fleetData.filter(function(bus) {
                    var age = calculateBusAgeCorrect(bus.registrationDate);
                    return age !== null && !isNaN(age) && age >= 15;
                });
                data = veryOldBuses.map(function(bus, idx) {
                    var age = calculateBusAgeCorrect(bus.registrationDate);
                    return {
                        'Sl No': idx + 1,
                        'Bus No': bus.busNo || '-',
                        'Reg No': bus.regNo || '-',
                        'Registration Date': formatDateDMY(bus.registrationDate),
                        'Age (Years)': age ? age.toFixed(2) : 'N/A',
                        'Depot': bus.depot || '-',
                        'Make Type': bus.makeType || '-'
                    };
                });
                break;
            default:
                return;
        }
        
        showDetailModal(title + ' (' + data.length + ' records)', data);
    }
    
    function showDetailModal(title, data) {
        var modal = document.createElement('div');
        modal.className = 'modal';
        
        var tableHtml = '<div style="overflow-x: auto;"><table style="width:100%; border-collapse: collapse; font-size: 0.75rem;"><thead><tr>';
        if (data.length > 0) {
            var headers = Object.keys(data[0]);
            for (var h = 0; h < headers.length; h++) {
                tableHtml += '<th style="padding: 10px 8px; text-align: left; border-bottom: 2px solid #e2e8f0; background: #f8fafc;">' + escapeHtml(headers[h]) + '</th>';
            }
        }
        tableHtml += '</thead><tbody>';
        
        for (var i = 0; i < data.length; i++) {
            var row = data[i];
            tableHtml += '<tr>';
            for (var key in row) {
                tableHtml += '<td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">' + escapeHtml(String(row[key])) + '</td>';
            }
            tableHtml += '</tr>';
        }
        tableHtml += '</tbody></table></div>';
        
        modal.innerHTML = `
            <div class="modal-card" style="max-width: 1000px; max-height: 80vh;">
                <div class="modal-header">
                    <h3><i class="fas fa-chart-line"></i> ${escapeHtml(title)}</h3>
                    <button class="modal-close" onclick="this.closest('.modal').remove()">&times;</button>
                </div>
                <div class="modal-body" style="overflow-x: auto;">
                    ${tableHtml}
                </div>
                <div class="modal-footer">
                    <button class="btn btn-outline" onclick="this.closest('.modal').remove()">Close</button>
                    <button class="btn btn-primary" onclick="exportDetailToExcel(${JSON.stringify(data).replace(/"/g, '&quot;')}, '${escapeHtml(title).replace(/'/g, "\\'")}')">Export to Excel</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }
    
    window.exportDetailToExcel = function(data, title) {
        if (!data || data.length === 0) {
            showToastMessage("No data to export", "warning");
            return;
        }
        var worksheet = XLSX.utils.json_to_sheet(data);
        var workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, title.substring(0, 31));
        XLSX.writeFile(workbook, title.replace(/[^a-zA-Z0-9]/g, '_') + '_' + new Date().toISOString().slice(0,10) + '.xlsx');
        showToastMessage("Exported successfully!", "success");
    };
    
    window.exportFleetHealthReport = function() {
        var data = window.fleetHealthData;
        if (!data) {
            showToastMessage("No fleet data available", "error");
            return;
        }
        
        var reportData = [
            { Metric: 'Report Generated', Value: formatDateTimeDMY(new Date().toISOString()) },
            { Metric: '', Value: '' },
            { Metric: 'FLEET SUMMARY', Value: '' },
            { Metric: 'Total Fleet', Value: data.totalBuses },
            { Metric: 'Available Buses', Value: data.availableBuses },
            { Metric: 'In Workshop', Value: data.activeDocked },
            { Metric: 'Fleet Availability', Value: data.availability + '%' },
            { Metric: '', Value: '' },
            { Metric: 'AGE DISTRIBUTION', Value: '' },
            { Metric: 'Young Fleet (0-5 Years)', Value: data.youngBuses },
            { Metric: 'Medium Fleet (5-10 Years)', Value: data.mediumBuses },
            { Metric: 'Old Fleet (10-15 Years)', Value: data.oldBuses },
            { Metric: 'Very Old Fleet (15+ Years)', Value: data.veryOldBuses }
        ];
        
        var worksheet = XLSX.utils.json_to_sheet(reportData);
        var workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Fleet Health Report");
        XLSX.writeFile(workbook, "fleet_health_report_" + new Date().toISOString().slice(0,10) + ".xlsx");
        showToastMessage("Fleet health report exported!", "success");
    };
    
    window.refreshFleetHealthWidget = updateFleetHealth;
    
    // ==================== 2. DEPOT PERFORMANCE WIDGET ====================
    
    function addDepotPerformanceWidget() {
        if (document.getElementById('depotPerformanceWidget')) return;
        
        var analyticsGrid = document.querySelector('.analytics-grid');
        if (!analyticsGrid) return;
        
        var depotCard = document.createElement('div');
        depotCard.id = 'depotPerformanceWidget';
        depotCard.className = 'analytics-card';
        depotCard.style.cursor = 'pointer';
        depotCard.innerHTML = `
            <h3><i class="fas fa-chart-bar"></i> Depot Performance Tracking</h3>
            <div id="depotPerformanceList" style="max-height: 300px; overflow-y: auto;"></div>
            <div style="margin-top: 10px; text-align: center;">
                <button class="btn-sm btn-outline" onclick="window.refreshDepotPerformanceWidget && window.refreshDepotPerformanceWidget()">Refresh</button>
            </div>
        `;
        
        depotCard.addEventListener('click', function(e) {
            if (e.target.tagName !== 'BUTTON') {
                showDepotPerformanceDetails();
            }
        });
        
        analyticsGrid.appendChild(depotCard);
        updateDepotPerformance();
        setInterval(updateDepotPerformance, 120000);
    }
    
    function updateDepotPerformance() {
        var dockEntries = getMasterDockEntries();
        
        var depotStats = {};
        for (var i = 0; i < dockEntries.length; i++) {
            var entry = dockEntries[i];
            var depot = entry.homeDepot || entry.depot;
            if (!depot) continue;
            if (!depotStats[depot]) {
                depotStats[depot] = { total: 0, completed: 0, totalDays: 0 };
            }
            depotStats[depot].total++;
            if (entry.status === "Released") {
                depotStats[depot].completed++;
                var dockDays = calculateDaysDifference(entry.dateOfDock, entry.actualReleaseDate);
                depotStats[depot].totalDays += dockDays;
            }
        }
        
        var container = document.getElementById('depotPerformanceList');
        if (!container) return;
        
        var sortedDepots = Object.keys(depotStats).sort(function(a, b) {
            return depotStats[b].total - depotStats[a].total;
        });
        
        if (sortedDepots.length === 0) {
            container.innerHTML = '<div style="text-align:center; padding:20px;">No depot data available</div>';
            return;
        }
        
        var html = '<div style="display: grid; gap: 10px;">';
        for (var i = 0; i < sortedDepots.length; i++) {
            var depot = sortedDepots[i];
            var stats = depotStats[depot];
            var completionRate = stats.total > 0 ? ((stats.completed / stats.total) * 100).toFixed(1) : 0;
            var avgDays = stats.completed > 0 ? (stats.totalDays / stats.completed).toFixed(1) : 0;
            html += `
                <div class="depot-stat-item" data-depot="${escapeHtml(depot)}" style="background: #f8fafc; border-radius: 12px; padding: 10px; cursor: pointer;">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                        <strong>${escapeHtml(depot)}</strong>
                        <span>${stats.total} docks</span>
                    </div>
                    <div class="progress-bar" style="height: 6px; background: #e2e8f0; border-radius: 3px; overflow: hidden;">
                        <div style="width: ${completionRate}%; height: 100%; background: #e67e22; border-radius: 3px;"></div>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 0.7rem; margin-top: 5px;">
                        <span>✅ ${completionRate}% completed</span>
                        <span>⏱️ Avg ${avgDays} days</span>
                    </div>
                </div>
            `;
        }
        html += '</div>';
        container.innerHTML = html;
        
        var depotItems = container.querySelectorAll('.depot-stat-item');
        for (var i = 0; i < depotItems.length; i++) {
            var item = depotItems[i];
            var depotName = item.getAttribute('data-depot');
            item.onclick = (function(name) {
                return function() { showDepotDetail(name, dockEntries); };
            })(depotName);
        }
        
        window.depotStatsData = depotStats;
    }
    
    function calculateDaysDifference(start, end) {
        if (!start) return 0;
        try {
            var s = new Date(start);
            var e = end ? new Date(end) : new Date();
            return Math.ceil(Math.abs(e - s) / (1000 * 60 * 60 * 24));
        } catch(e) { return 0; }
    }
    
    function showDepotDetail(depotName, dockEntries) {
        var depotEntries = dockEntries.filter(function(entry) {
            return (entry.homeDepot === depotName || entry.depot === depotName);
        });
        
        var data = depotEntries.map(function(entry, idx) {
            return {
                'Sl No': idx + 1,
                'Bus No': entry.busNo,
                'Date of Dock': formatDateDMY(entry.dateOfDock),
                'Status': entry.status,
                'Reason': entry.dockReason || '-',
                'Released Date': entry.actualReleaseDate ? formatDateDMY(entry.actualReleaseDate) : '-'
            };
        });
        
        showDetailModal('Depot Details: ' + depotName + ' (' + depotEntries.length + ' entries)', data);
    }
    
    function showDepotPerformanceDetails() {
        var stats = window.depotStatsData;
        if (!stats || Object.keys(stats).length === 0) {
            showToastMessage("No depot performance data available", "warning");
            return;
        }
        
        var data = [];
        var depots = Object.keys(stats);
        for (var i = 0; i < depots.length; i++) {
            var depot = depots[i];
            var s = stats[depot];
            var completionRate = s.total > 0 ? ((s.completed / s.total) * 100).toFixed(1) : 0;
            var avgDays = s.completed > 0 ? (s.totalDays / s.completed).toFixed(1) : 0;
            data.push({
                'Depot': depot,
                'Total Docks': s.total,
                'Completed': s.completed,
                'Completion Rate': completionRate + '%',
                'Average Days': avgDays
            });
        }
        
        showDetailModal('Depot Performance Summary (' + data.length + ' depots)', data);
    }
    
    window.refreshDepotPerformanceWidget = updateDepotPerformance;
    
    // ==================== 4. NOTIFICATION CENTER ====================
    
    var notificationsList = [];
    
    function addNotificationBell() {
        if (document.getElementById('notificationBell')) return;
        
        var userArea = document.querySelector('.user-area');
        if (!userArea) return;
        
        var bell = document.createElement('div');
        bell.id = 'notificationBell';
        bell.style.cssText = 'position: relative; cursor: pointer; margin-right: 10px;';
        bell.innerHTML = '<i class="fas fa-bell" style="font-size: 1.2rem; color: #e67e22;"></i><span id="notifBadge" style="position: absolute; top: -8px; right: -8px; background: #ef4444; color: white; font-size: 0.6rem; padding: 2px 6px; border-radius: 20px; display: none;">0</span>';
        bell.onclick = toggleNotificationPanel;
        bell.title = "Notifications";
        
        userArea.insertBefore(bell, userArea.firstChild);
        
        loadStoredNotifications();
        startNotificationPolling();
    }
    
    function loadStoredNotifications() {
        var stored = localStorage.getItem("userNotifications");
        if (stored) {
            try {
                notificationsList = JSON.parse(stored);
                updateNotificationBadge();
            } catch(e) {}
        }
    }
    
    function saveStoredNotifications() {
        localStorage.setItem("userNotifications", JSON.stringify(notificationsList));
        updateNotificationBadge();
    }
    
    function updateNotificationBadge() {
        var unreadCount = notificationsList.filter(function(n) { return !n.read; }).length;
        var badge = document.getElementById('notifBadge');
        if (badge) {
            badge.innerText = unreadCount;
            badge.style.display = unreadCount > 0 ? 'flex' : 'none';
        }
    }
    
    function toggleNotificationPanel() {
        var panel = document.getElementById('notificationPanel');
        if (panel) {
            panel.remove();
            return;
        }
        
        panel = document.createElement('div');
        panel.id = 'notificationPanel';
        panel.style.cssText = 'position: fixed; top: 80px; right: 20px; width: 380px; background: white; border-radius: 16px; box-shadow: 0 10px 40px rgba(0,0,0,0.2); z-index: 10000; max-height: 500px; overflow: hidden;';
        
        if (document.body.classList.contains('dark-mode')) {
            panel.style.background = '#1e293b';
        }
        
        var listHtml = '';
        if (notificationsList.length === 0) {
            listHtml = '<div style="text-align:center; padding:40px;">No notifications</div>';
        } else {
            listHtml = '<div style="max-height: 400px; overflow-y: auto;">';
            for (var i = 0; i < Math.min(notificationsList.length, 30); i++) {
                var n = notificationsList[i];
                var formattedTime = formatDateTimeDMY(n.timestamp);
                listHtml += `
                    <div class="notification-item" data-id="${n.id}" style="padding: 12px 15px; border-bottom: 1px solid #e2e8f0; cursor: pointer; ${!n.read ? 'background: #fef9f0;' : ''}">
                        <div style="font-weight: 600; font-size: 0.85rem;">${escapeHtml(n.action)}</div>
                        <div style="font-size: 0.75rem; color: #64748b;">${escapeHtml(n.details)}</div>
                        <div style="font-size: 0.65rem; color: #94a3b8; margin-top: 4px;">${formattedTime} - ${escapeHtml(n.user)}</div>
                    </div>
                `;
            }
            listHtml += '</div>';
        }
        
        panel.innerHTML = `
            <div style="padding: 15px; background: linear-gradient(135deg, #1e5631, #2a6b40); color: white; display: flex; justify-content: space-between;">
                <h4 style="margin:0;"><i class="fas fa-bell"></i> Notifications Center</h4>
                <button id="markAllReadBtn" style="background: rgba(255,255,255,0.2); border: none; color: white; padding: 5px 10px; border-radius: 20px; cursor: pointer;">Mark all read</button>
            </div>
            ${listHtml}
            <div style="padding: 10px; text-align: center; border-top: 1px solid #e2e8f0;">
                <button id="clearAllNotifBtn" style="background: none; border: none; color: #dc2626; cursor: pointer;">Clear all notifications</button>
            </div>
        `;
        
        document.body.appendChild(panel);
        
        panel.querySelectorAll('.notification-item').forEach(function(item) {
            item.addEventListener('click', function() {
                var id = parseInt(this.getAttribute('data-id'));
                var notif = notificationsList.find(function(n) { return n.id === id; });
                if (notif) {
                    notif.read = true;
                    saveStoredNotifications();
                    this.style.background = '';
                }
            });
        });
        
        document.getElementById('markAllReadBtn').onclick = function() {
            notificationsList.forEach(function(n) { n.read = true; });
            saveStoredNotifications();
            panel.remove();
        };
        
        document.getElementById('clearAllNotifBtn').onclick = function() {
            if (confirm("Clear all notifications?")) {
                notificationsList = [];
                saveStoredNotifications();
                panel.remove();
            }
        };
    }
    
    function startNotificationPolling() {
        setInterval(function() {
            var logs = JSON.parse(localStorage.getItem("keralaRtcActivityLog") || "[]");
            var lastCheck = localStorage.getItem("lastNotifCheck") || new Date().toISOString();
            var currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
            
            var newLogs = logs.filter(function(log) {
                return new Date(log.timestamp) > new Date(lastCheck) && log.user !== currentUser.username;
            });
            
            if (newLogs.length > 0) {
                for (var i = 0; i < newLogs.length; i++) {
                    notificationsList.unshift({
                        id: Date.now(),
                        timestamp: newLogs[i].timestamp,
                        action: newLogs[i].action,
                        details: newLogs[i].details,
                        user: newLogs[i].user,
                        read: false
                    });
                }
                if (notificationsList.length > 100) notificationsList = notificationsList.slice(0, 100);
                saveStoredNotifications();
                updateNotificationBadge();
            }
            
            localStorage.setItem("lastNotifCheck", new Date().toISOString());
        }, 30000);
    }
    
    function startAutoArchiving() {
        setInterval(function() {
            var lastArchive = localStorage.getItem("lastArchiveDate");
            var today = new Date().toISOString().split('T')[0];
            if (lastArchive === today) return;
            
            var dockEntries = JSON.parse(localStorage.getItem("keralaRtcDockEntries") || "[]");
            var sixMonthsAgo = new Date();
            sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
            
            var oldEntries = dockEntries.filter(function(e) {
                return new Date(e.dateOfDock) < sixMonthsAgo && e.status === "Released";
            });
            
            if (oldEntries.length > 0) {
                var archive = JSON.parse(localStorage.getItem("archivedDockEntries") || "[]");
                archive = archive.concat(oldEntries);
                if (archive.length > 5000) archive = archive.slice(-5000);
                localStorage.setItem("archivedDockEntries", JSON.stringify(archive));
                
                var newEntries = dockEntries.filter(function(e) {
                    return !(new Date(e.dateOfDock) < sixMonthsAgo && e.status === "Released");
                });
                localStorage.setItem("keralaRtcDockEntries", JSON.stringify(newEntries));
            }
            
            localStorage.setItem("lastArchiveDate", today);
        }, 86400000);
    }
    
    // ==================== USER TOUR ====================
    
    function initUserTour() {
        if (localStorage.getItem("userTourCompleted")) return;
        
        setTimeout(function() {
            var promptDiv = document.createElement('div');
            promptDiv.id = 'tourPrompt';
            promptDiv.style.cssText = 'position: fixed; bottom: 20px; right: 20px; background: #1e5631; color: white; padding: 15px 20px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.2); z-index: 10000; max-width: 300px;';
            promptDiv.innerHTML = `
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
                    <i class="fas fa-graduation-cap" style="font-size: 1.5rem;"></i>
                    <strong>Welcome to Fleet Management System!</strong>
                </div>
                <p style="font-size: 0.8rem; margin-bottom: 15px;">✨ Features Available:<br>
                • Dashboard with KPIs and Heatmaps<br>
                • Complete Bus List with filters<br>
                • Bus Transfer & Addition<br>
                • Scrapped Buses Management (Admin/Supervisor)<br>
                • Claims Management (Operator+)<br>
                • User Management (Admin only)</p>
                <div style="display: flex; gap: 10px;">
                    <button id="dismissTourBtn" class="btn-sm" style="background: rgba(255,255,255,0.2); color: white; border: none; padding: 5px 12px; border-radius: 20px; cursor: pointer;">Got it!</button>
                </div>
            `;
            document.body.appendChild(promptDiv);
            
            var dismissBtn = document.getElementById('dismissTourBtn');
            if (dismissBtn) {
                dismissBtn.onclick = function() {
                    promptDiv.remove();
                    localStorage.setItem("userTourCompleted", "true");
                };
            }
        }, 3000);
    }
    
    // ==================== SYSTEM HEALTH INDICATOR ====================
    
    function addSystemHealthIndicator() {
        if (document.getElementById('healthIndicator')) return;
        
        var footer = document.querySelector('.footer-note');
        if (!footer) return;
        
        var healthSpan = document.createElement('span');
        healthSpan.id = 'healthIndicator';
        healthSpan.style.marginLeft = '15px';
        healthSpan.style.cursor = 'pointer';
        healthSpan.style.fontSize = '0.7rem';
        healthSpan.innerHTML = '<i class="fas fa-circle" style="color: #10b981;"></i> System Online';
        healthSpan.onclick = function() {
            var totalSize = 0;
            for (var i = 0; i < localStorage.length; i++) {
                var key = localStorage.key(i);
                var value = localStorage.getItem(key);
                totalSize += (key.length + (value ? value.length : 0)) * 2;
            }
            var user = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
            var message = 'System Health Report\n\n';
            message += 'Storage Used: ' + (totalSize / (1024 * 1024)).toFixed(2) + ' MB / ~5 MB\n';
            message += 'User: ' + (user.username || 'Guest') + ' (' + (user.role || 'viewer') + ')\n';
            message += 'Status: Operational\n\n';
            message += 'Tip: Use "Clear All Logs" in Activity Log if storage is high.';
            alert(message);
        };
        footer.appendChild(healthSpan);
    }
    
    // Add CSS styles
    var style = document.createElement('style');
    style.textContent = `
        @keyframes slideInRight {
            from { opacity: 0; transform: translateX(100px); }
            to { opacity: 1; transform: translateX(0); }
        }
        .progress-bar {
            background: #e2e8f0;
            border-radius: 3px;
            overflow: hidden;
        }
        body.dark-mode .fleet-stat-item,
        body.dark-mode .depot-stat-item {
            background: #0f172a !important;
        }
        body.dark-mode .modal-card {
            background: #1e293b;
        }
        body.dark-mode .modal-header {
            background: linear-gradient(135deg, #0f172a, #1e293b);
        }
        body.dark-mode #scrappedSection .user-management-container {
            background: #1e293b;
        }
        body.dark-mode #scrappedSection .info-message {
            background: #1e293b !important;
            color: #e2e8f0;
        }
        body.dark-mode #scrappedSection .table-card {
            background: #1e293b;
        }
        body.dark-mode #scrappedSearchInput {
            background: #0f172a;
            border-color: #475569;
            color: #e2e8f0;
        }
    `;
    document.head.appendChild(style);
    
    // Start initialization
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initEnhancedFeatures);
    } else {
        setTimeout(initEnhancedFeatures, 500);
    }
})();