// ==================== HOME PAGE MODULE ====================

// Role-based tile visibility configuration
const TILE_CONFIG = {
    'fleet-manager': {
        minRole: 'viewer',
        url: 'index.html',
        enabled: true,
        icon: 'fas fa-bus',
        title: 'Fleet Manager',
        description: 'Complete fleet management including bus list, transfers, analytics, and reporting'
    },
    'dock-position': {
        minRole: 'operator',
        url: 'dockposition.html',
        enabled: true,
        icon: 'fas fa-anchor',
        title: 'Dock Position',
        description: 'Manage bus docking, maintenance entries, and release tracking'
    },
    'claims': {
        minRole: 'operator',
        url: 'claims.html',
        enabled: true,
        icon: 'fas fa-file-invoice-dollar',
        title: 'Claims Management',
        description: 'Insurance claims, settlements, and recovery tracking system'
    },
    'kmpl-details': {
        minRole: 'supervisor',
        url: '#',
        enabled: false,
        icon: 'fas fa-tachometer-alt',
        title: 'KMPL Details',
        description: 'Fuel efficiency tracking, mileage analysis, and consumption reports'
    },
    'maintenance': {
        minRole: 'supervisor',
        url: '#',
        enabled: false,
        icon: 'fas fa-tools',
        title: 'Maintenance Schedule',
        description: 'Track bus maintenance schedules, service history, and reminders'
    },
    'drivers': {
        minRole: 'supervisor',
        url: '#',
        enabled: false,
        icon: 'fas fa-id-card',
        title: 'Driver Management',
        description: 'Driver details, duty allocation, and performance tracking'
    },
    'reports': {
        minRole: 'viewer',
        url: '#',
        enabled: false,
        icon: 'fas fa-chart-pie',
        title: 'Reports & Analytics',
        description: 'Advanced reporting, custom analytics, and data visualization'
    }
};

// Workshop Incharge mapping
const WORKSHOP_INCHARGE_MAPPING = {
    "CWS": { workshop: "Central Works", depot: "CWS" },
    "RWM": { workshop: "Regional Workshop Mavelikkara", depot: "RWM" },
    "RWA": { workshop: "Regional Workshop Aluva", depot: "RWA" },
    "RWE": { workshop: "Regional Workshop Edappal", depot: "RWE" },
    "RWK": { workshop: "Regional Workshop Kozhikkode", depot: "RWK" }
};

// Role hierarchy for permission checking
const ROLE_HIERARCHY = {
    'admin': 4,
    'supervisor': 3,
    'workshopincharge': 2,
    'operator': 2,
    'viewer': 1
};

// Check if user has permission for a tile
function hasTilePermission(requiredRole) {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    const userRole = currentUser.role || 'viewer';
    
    const userRoleLevel = ROLE_HIERARCHY[userRole] || 1;
    const requiredRoleLevel = ROLE_HIERARCHY[requiredRole] || 1;
    
    return userRoleLevel >= requiredRoleLevel;
}

// Format date to dd/mm/yyyy hh:mm:ss
function formatDateTime(dateStr) {
    if (!dateStr) return "-";
    try {
        const d = new Date(dateStr);
        if (!isNaN(d.getTime())) {
            const day = d.getDate().toString().padStart(2, '0');
            const month = (d.getMonth() + 1).toString().padStart(2, '0');
            const year = d.getFullYear();
            const hours = d.getHours().toString().padStart(2, '0');
            const minutes = d.getMinutes().toString().padStart(2, '0');
            const seconds = d.getSeconds().toString().padStart(2, '0');
            return day + '/' + month + '/' + year + ' ' + hours + ':' + minutes + ':' + seconds;
        }
        return dateStr;
    } catch(e) {
        return dateStr;
    }
}

// Get user full name by username
function getUserFullName(username) {
    const users = JSON.parse(localStorage.getItem("rtcFleetUsers") || "[]");
    for (let i = 0; i < users.length; i++) {
        if (users[i].username === username) {
            return users[i].fullName || username;
        }
    }
    return username;
}

// Helper function to get user role from username
function getUserRoleFromUsername(username) {
    const users = JSON.parse(localStorage.getItem("rtcFleetUsers") || "[]");
    for (let i = 0; i < users.length; i++) {
        if (users[i].username === username) {
            return users[i].role || 'user';
        }
    }
    // Special case for 'admin' username
    if (username === 'admin') return 'admin';
    return 'user';
}

// FIXED: Filter activity logs based on user role with proper hierarchy
function filterActivityLogsByRole(logs, currentUser, allUsers) {
    if (!currentUser || !logs) return [];
    
    const role = currentUser.role;
    const username = currentUser.username;
    
    // Admin can see all logs (highest level)
    if (role === 'admin') {
        return logs;
    }
    
    // FIXED: Supervisor can see their own, workshop incharge, and operator activities (EXCLUDE admin)
    if (role === 'supervisor') {
        return logs.filter(function(log) {
            // Get the actual role of the log's user
            const logUserRole = log.role || getUserRoleFromUsername(log.user);
            
            // Supervisor sees their own activities
            if (log.user === username) return true;
            // Supervisor sees workshop incharge activities
            if (logUserRole === 'workshopincharge') return true;
            // Supervisor sees operator activities
            if (logUserRole === 'operator') return true;
            // EXCLUDE admin activities (check by role and by username)
            if (logUserRole === 'admin') return false;
            if (log.user === 'admin') return false;
            return false;
        });
    }
    
    // Workshop Incharge - see their own logs + operators under their workshop
    if (role === 'workshopincharge') {
        const userWorkshop = WORKSHOP_INCHARGE_MAPPING[username] ? WORKSHOP_INCHARGE_MAPPING[username].workshop : username + " Workshop";
        const userDepot = WORKSHOP_INCHARGE_MAPPING[username] ? WORKSHOP_INCHARGE_MAPPING[username].depot : username;
        
        // Get all operators under this workshop
        const workshopOperators = [];
        if (allUsers) {
            for (let i = 0; i < allUsers.length; i++) {
                const u = allUsers[i];
                if (u.role === 'operator' && (u.workshop === userWorkshop || u.depot === userDepot || u.username === userDepot)) {
                    workshopOperators.push(u.username);
                }
            }
        }
        
        return logs.filter(function(log) {
            // Workshop incharge sees their own activities
            if (log.user === username) return true;
            // Workshop incharge sees operators under their workshop
            if (log.role === 'operator' && workshopOperators.indexOf(log.user) !== -1) return true;
            // EXCLUDE admin, supervisor, other workshop incharge activities
            return false;
        });
    }
    
    // Operator - see only their own logs
    if (role === 'operator') {
        return logs.filter(function(log) {
            return log.user === username;
        });
    }
    
    // Viewer - see limited logs (no sensitive info)
    if (role === 'viewer') {
        const allowedActions = ['LOGIN', 'LOGOUT', 'VIEW_REPORT', 'EXPORT'];
        return logs.filter(function(log) {
            return allowedActions.indexOf(log.action) !== -1;
        });
    }
    
    return logs;
}

// Update tile visibility based on user role
function updateTileVisibility() {
    const tiles = document.querySelectorAll('.tile');
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    const userRole = currentUser.role || 'viewer';
    
    console.log("Updating tile visibility for role:", userRole);
    
    tiles.forEach(tile => {
        const moduleName = tile.getAttribute('data-module');
        const requiredRole = tile.getAttribute('data-required-role');
        const config = TILE_CONFIG[moduleName];
        
        if (!config) {
            tile.style.display = 'none';
            return;
        }
        
        if (!config.enabled) {
            tile.classList.add('disabled');
            tile.style.cursor = 'not-allowed';
            tile.style.display = 'flex';
            
            const footer = tile.querySelector('.tile-footer');
            if (footer) {
                footer.innerHTML = '<span class="status coming-soon">Coming Soon</span><i class="fas fa-lock"></i>';
            }
        } else if (requiredRole && !hasTilePermission(requiredRole)) {
            tile.style.display = 'none';
            console.log(`Hiding tile ${moduleName} - required role: ${requiredRole}, user role: ${userRole}`);
        } else {
            tile.style.display = 'flex';
            tile.classList.remove('disabled');
            
            const footer = tile.querySelector('.tile-footer');
            if (footer && config && config.enabled) {
                footer.innerHTML = '<span class="status active">Active</span><i class="fas fa-arrow-right"></i>';
            }
            console.log(`Showing tile ${moduleName} - accessible to role: ${userRole}`);
        }
    });
}

// Load recent activity with role-based filtering
function loadRecentActivity() {
    const activityList = document.getElementById('activityList');
    if (!activityList) return;
    
    try {
        const allLogs = JSON.parse(localStorage.getItem("keralaRtcActivityLog") || "[]");
        const allUsers = JSON.parse(localStorage.getItem("rtcFleetUsers") || "[]");
        const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
        
        // Apply role-based filtering
        const filteredLogs = filterActivityLogsByRole(allLogs, currentUser, allUsers);
        
        if (filteredLogs.length === 0) {
            activityList.innerHTML = '<div class="activity-item"><i class="fas fa-info-circle"></i><div class="activity-details"><div class="activity-action">No recent activities</div><div class="activity-time">Start using the system to see activities here</div></div></div>';
            return;
        }
        
        // Show last 10 activities
        const recentActivities = filteredLogs.slice(0, 10);
        activityList.innerHTML = '';
        
        for (let i = 0; i < recentActivities.length; i++) {
            const activity = recentActivities[i];
            const item = document.createElement('div');
            item.className = 'activity-item';
            
            let iconClass = 'fas fa-bell';
            const action = (activity.action || '').toUpperCase();
            
            if (action.includes('LOGIN')) iconClass = 'fas fa-sign-in-alt';
            else if (action.includes('LOGOUT')) iconClass = 'fas fa-sign-out-alt';
            else if (action.includes('TRANSFER')) iconClass = 'fas fa-exchange-alt';
            else if (action.includes('BUS_ADD')) iconClass = 'fas fa-plus-circle';
            else if (action.includes('BUS_EDIT')) iconClass = 'fas fa-edit';
            else if (action.includes('USER_ADD')) iconClass = 'fas fa-user-plus';
            else if (action.includes('DOCK_ENTRY') || action.includes('DOCK_ADD') || action.includes('DOCK_CREATED')) iconClass = 'fas fa-anchor';
            else if (action.includes('DOCK_RELEASE') || action.includes('RELEASED') || action.includes('BUS_RELEASED')) iconClass = 'fas fa-check-circle';
            else if (action.includes('DOCK_APPROVE') || action.includes('CHANGE_REQUEST_APPROVED')) iconClass = 'fas fa-thumbs-up';
            else if (action.includes('CHANGE_REQUEST_REJECTED')) iconClass = 'fas fa-thumbs-down';
            else if (action.includes('EXPORT')) iconClass = 'fas fa-download';
            else if (action.includes('UPLOAD')) iconClass = 'fas fa-upload';
            else if (action.includes('PASSWORD_CHANGE')) iconClass = 'fas fa-key';
            else if (action.includes('LOG_CLEARED')) iconClass = 'fas fa-trash-alt';
            
            const userFullName = getUserFullName(activity.user);
            const formattedTime = formatDateTime(activity.timestamp);
            
            item.innerHTML = '<i class="' + iconClass + '"></i>' +
                '<div class="activity-details">' +
                    '<div class="activity-action">' + escapeHtml(activity.action || 'Unknown Action') + '</div>' +
                    '<div class="activity-time">' + escapeHtml(formattedTime) + '</div>' +
                    '<div class="activity-user">' + escapeHtml(activity.user || activity.username || 'System') + ' (' + escapeHtml(userFullName) + ')</div>' +
                '</div>';
            activityList.appendChild(item);
        }
        
    } catch (error) {
        console.error("Error loading activities:", error);
        activityList.innerHTML = '<div class="activity-item"><i class="fas fa-exclamation-triangle"></i><div class="activity-details"><div class="activity-action">Unable to load activities</div><div class="activity-time">Please refresh the page</div></div></div>';
    }
}

// Escape HTML helper
function escapeHtml(text) {
    if (!text) return "";
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Setup tile click handlers
function setupTileHandlers() {
    const tiles = document.querySelectorAll('.tile');
    
    tiles.forEach(tile => {
        const newTile = tile.cloneNode(true);
        tile.parentNode.replaceChild(newTile, tile);
        
        newTile.addEventListener('click', (e) => {
            if (newTile.classList.contains('disabled')) {
                const moduleName = newTile.getAttribute('data-module');
                const config = TILE_CONFIG[moduleName];
                
                if (config && !config.enabled) {
                    alert(`"${config.title}" module is coming soon! Stay tuned for updates.`);
                } else {
                    alert('This module will be available in future updates.');
                }
                return;
            }
            
            const moduleName = newTile.getAttribute('data-module');
            const config = TILE_CONFIG[moduleName];
            
            if (config && config.url && config.url !== '#') {
                addActivityLog("MODULE_ACCESS", `Accessed ${config.title} module`, currentUserId);
                window.location.href = config.url;
            }
        });
    });
}

// Add activity log helper
let currentUserId = null;

function addActivityLog(action, details, userId) {
    try {
        let activityLog = [];
        const storedLog = localStorage.getItem("keralaRtcActivityLog");
        if (storedLog) {
            try {
                activityLog = JSON.parse(storedLog);
            } catch(e) {}
        }
        
        const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
        
        // Get user role
        let userRole = currentUser.role || 'user';
        const users = JSON.parse(localStorage.getItem("rtcFleetUsers") || "[]");
        for (let i = 0; i < users.length; i++) {
            if (users[i].username === currentUser.username) {
                userRole = users[i].role || 'user';
                break;
            }
        }
        
        activityLog.unshift({
            id: Date.now(),
            timestamp: new Date().toISOString(),
            action: action,
            details: details,
            user: currentUser.username || "system",
            username: currentUser.username || "system",
            userId: userId || (currentUser.id || null),
            role: userRole,
            ip_address: '127.0.0.1'
        });
        
        if (activityLog.length > 1000) activityLog = activityLog.slice(0, 1000);
        localStorage.setItem("keralaRtcActivityLog", JSON.stringify(activityLog));
    } catch(e) {
        console.error("Error adding activity log:", e);
    }
}

// Update welcome message with user info
function updateWelcomeMessage() {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    const userNameSpan = document.getElementById('userName');
    const loginStatusSpan = document.getElementById('loginStatusSpan');
    
    if (currentUser && currentUser.username) {
        currentUserId = currentUser.id;
        const displayName = currentUser.fullName || currentUser.username;
        if (userNameSpan) userNameSpan.textContent = displayName;
        
        if (loginStatusSpan) {
            let roleDisplay = currentUser.role || 'viewer';
            if (roleDisplay === 'admin') roleDisplay = 'Admin';
            else if (roleDisplay === 'supervisor') roleDisplay = 'Supervisor';
            else if (roleDisplay === 'workshopincharge') roleDisplay = 'Workshop Incharge';
            else if (roleDisplay === 'operator') roleDisplay = 'Operator';
            else if (roleDisplay === 'viewer') roleDisplay = 'Viewer';
            
            loginStatusSpan.innerHTML = '<i class="fas fa-check-circle"></i> ' + escapeHtml(currentUser.username) + ' (' + roleDisplay + ')';
        }
    } else {
        if (userNameSpan) userNameSpan.textContent = 'User';
        if (loginStatusSpan) loginStatusSpan.innerHTML = '<i class="fas fa-user-circle"></i> Guest (Viewer)';
    }
}

// Logout handler
function setupLogoutHandler() {
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        const newLogoutBtn = logoutBtn.cloneNode(true);
        logoutBtn.parentNode.replaceChild(newLogoutBtn, logoutBtn);
        
        newLogoutBtn.addEventListener('click', () => {
            addActivityLog("LOGOUT", "User logged out", currentUserId);
            if (window.auth && window.auth.logout) {
                window.auth.logout();
            } else {
                localStorage.removeItem("rtcCurrentUser");
            }
            window.location.href = "login.html";
        });
    }
}

// Fleet Manager button handler
function setupFleetManagerBtn() {
    const fleetManagerBtn = document.getElementById('fleetManagerBtn');
    if (fleetManagerBtn) {
        const newBtn = fleetManagerBtn.cloneNode(true);
        fleetManagerBtn.parentNode.replaceChild(newBtn, fleetManagerBtn);
        
        newBtn.addEventListener('click', () => {
            addActivityLog("MODULE_ACCESS", "Accessed Fleet Manager module", currentUserId);
            window.location.href = 'index.html';
        });
    }
}

// Dock Position button handler
function setupDockPositionBtn() {
    const dockPositionBtn = document.getElementById('dockPositionBtn');
    if (dockPositionBtn) {
        const newBtn = dockPositionBtn.cloneNode(true);
        dockPositionBtn.parentNode.replaceChild(newBtn, dockPositionBtn);
        
        newBtn.addEventListener('click', () => {
            addActivityLog("MODULE_ACCESS", "Accessed Dock Position module", currentUserId);
            window.location.href = 'dockposition.html';
        });
    }
}

// Claims button handler
function setupClaimsBtn() {
    const claimsBtn = document.getElementById('claimsBtn');
    if (claimsBtn) {
        const newBtn = claimsBtn.cloneNode(true);
        claimsBtn.parentNode.replaceChild(newBtn, claimsBtn);
        
        newBtn.addEventListener('click', () => {
            addActivityLog("MODULE_ACCESS", "Accessed Claims Management module", currentUserId);
            window.location.href = 'claims.html';
        });
    }
}

// Initialize home page
async function initHome() {
    console.log("Initializing home page...");
    
    // Load auth if available
    if (window.auth) {
        window.auth.loadUsers();
        window.auth.loadSession();
    }
    
    // Update current user info
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    currentUserId = currentUser.id;
    
    // Update UI elements
    updateWelcomeMessage();
    updateTileVisibility();
    setupTileHandlers();
    setupLogoutHandler();
    setupFleetManagerBtn();
    setupDockPositionBtn();
    setupClaimsBtn();
    loadRecentActivity();
    
    // Refresh activity every 30 seconds
    setInterval(loadRecentActivity, 30000);
    
    console.log("Home page initialized successfully for user:", currentUser.username, "Role:", currentUser.role);
}

// Make functions available globally for debugging
window.homeModule = {
    init: initHome,
    updateTileVisibility: updateTileVisibility,
    loadRecentActivity: loadRecentActivity,
    TILE_CONFIG: TILE_CONFIG,
    WORKSHOP_INCHARGE_MAPPING: WORKSHOP_INCHARGE_MAPPING
};

// Start when DOM is ready - only if this is the home page
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
        if (document.querySelector('.tile-grid')) {
            initHome();
        }
    });
} else {
    if (document.querySelector('.tile-grid')) {
        initHome();
    }
}