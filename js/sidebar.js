// ==================== ENTERPRISE SIDEBAR MODULE ====================
// Handles sidebar navigation, state management, and responsive behavior

(function() {
    'use strict';
    
    // Menu Configuration
    const MENU_CONFIG = {
        items: [
            { id: 'home', icon: 'fas fa-home', label: 'Dashboard', url: 'home.html', roles: ['admin', 'supervisor', 'workshopincharge', 'operator', 'viewer'], group: 'main' },
            { id: 'fleet', icon: 'fas fa-chart-line', label: 'Fleet Manager', url: 'index.html', roles: ['admin', 'supervisor', 'workshopincharge', 'operator', 'viewer'], group: 'main' },
            { id: 'dock', icon: 'fas fa-anchor', label: 'Dock Position', url: 'dockposition.html', roles: ['admin', 'supervisor', 'workshopincharge', 'operator'], group: 'main' },
            { id: 'claims', icon: 'fas fa-file-invoice-dollar', label: 'Claims Management', url: 'claims.html', roles: ['admin', 'supervisor', 'workshopincharge', 'operator'], group: 'main' },
            { id: 'enhanced', icon: 'fas fa-chart-pie', label: 'Analytics', url: 'enhanced-dashboard.html', roles: ['admin', 'supervisor', 'workshopincharge', 'operator', 'viewer'], group: 'analytics' },
            { id: 'users', icon: 'fas fa-users-cog', label: 'User Management', url: 'index.html?section=usermanager', roles: ['admin'], group: 'admin' },
            { id: 'scrapped', icon: 'fas fa-trash-alt', label: 'Scrapped Buses', url: 'index.html?section=scrapped', roles: ['admin', 'supervisor'], group: 'admin' }
        ],
        footerItems: [
            { id: 'profile', icon: 'fas fa-user-circle', label: 'My Profile', action: 'showProfile', roles: ['admin', 'supervisor', 'workshopincharge', 'operator', 'viewer'] },
            { id: 'settings', icon: 'fas fa-cog', label: 'Settings', action: 'showSettings', roles: ['admin', 'supervisor'] },
            { id: 'darkmode', icon: 'fas fa-moon', label: 'Dark Mode', action: 'toggleDarkMode', roles: ['admin', 'supervisor', 'workshopincharge', 'operator', 'viewer'] },
            { id: 'logout', icon: 'fas fa-sign-out-alt', label: 'Logout', action: 'logout', roles: ['admin', 'supervisor', 'workshopincharge', 'operator', 'viewer'] }
        ]
    };
    
    // Sidebar State
    let sidebarState = {
        collapsed: false,
        mobileOpen: false,
        currentPage: '',
        currentUser: null
    };
    
    // Initialize Sidebar
    function initSidebar() {
        console.log('Initializing Enterprise Sidebar...');
        
        // Get current user
        sidebarState.currentUser = JSON.parse(localStorage.getItem('rtcCurrentUser') || '{}');
        
        // Get current page
        const currentPath = window.location.pathname;
        const currentFile = currentPath.split('/').pop() || 'home.html';
        sidebarState.currentPage = currentFile;
        
        // Build sidebar HTML
        buildSidebar();
        
        // Load saved state
        loadSavedState();
        
        // Setup event listeners
        setupEventListeners();
        
        // Highlight active menu item
        highlightActiveMenuItem();
        
        // Update user info in sidebar
        updateUserInfo();
        
        console.log('Sidebar initialized successfully');
    }
    
    // Build Sidebar HTML
    function buildSidebar() {
        const existingSidebar = document.querySelector('.main-sidebar');
        if (existingSidebar) return;
        
        const userRole = sidebarState.currentUser?.role || 'viewer';
        
        // Filter menu items by role
        const visibleItems = MENU_CONFIG.items.filter(item => 
            item.roles.includes(userRole)
        );
        
        // Group items
        const mainItems = visibleItems.filter(item => item.group === 'main');
        const analyticsItems = visibleItems.filter(item => item.group === 'analytics');
        const adminItems = visibleItems.filter(item => item.group === 'admin');
        
        // Filter footer items by role
        const visibleFooterItems = MENU_CONFIG.footerItems.filter(item => 
            item.roles.includes(userRole)
        );
        
        // Build sidebar HTML
        const sidebarHTML = `
            <div class="main-sidebar ${sidebarState.collapsed ? 'collapsed' : ''}" id="mainSidebar">
                <!-- Sidebar Header -->
                <div class="sidebar-header">
                    <a href="home.html" class="sidebar-logo">
                        <div class="sidebar-logo-icon">
                            <i class="fas fa-bus"></i>
                        </div>
                        <span class="sidebar-logo-text">KSRTC Fleet</span>
                    </a>
                    <button class="sidebar-toggle" id="sidebarToggleBtn" title="Collapse/Expand">
                        <i class="fas fa-chevron-left"></i>
                    </button>
                </div>
                
                <!-- Sidebar Navigation -->
                <nav class="sidebar-nav">
                    ${mainItems.length > 0 ? `
                        <div class="sidebar-menu-group">
                            <div class="sidebar-menu-group-title">MAIN MENU</div>
                            ${mainItems.map((item, idx) => `
                                <a href="${item.url}" class="sidebar-menu-item" data-page="${item.id}" data-tooltip="${item.label}" style="--item-index: ${idx}">
                                    <i class="${item.icon} sidebar-menu-icon"></i>
                                    <span class="sidebar-menu-text">${item.label}</span>
                                    ${item.id === 'claims' ? '<span class="sidebar-menu-badge" id="claimsBadge" style="display:none;">0</span>' : ''}
                                    ${item.id === 'dock' ? '<span class="sidebar-menu-badge" id="dockBadge" style="display:none;">0</span>' : ''}
                                </a>
                            `).join('')}
                        </div>
                    ` : ''}
                    
                    ${analyticsItems.length > 0 ? `
                        <div class="sidebar-menu-group">
                            <div class="sidebar-menu-group-title">ANALYTICS</div>
                            ${analyticsItems.map((item, idx) => `
                                <a href="${item.url}" class="sidebar-menu-item" data-page="${item.id}" data-tooltip="${item.label}" style="--item-index: ${idx + mainItems.length}">
                                    <i class="${item.icon} sidebar-menu-icon"></i>
                                    <span class="sidebar-menu-text">${item.label}</span>
                                </a>
                            `).join('')}
                        </div>
                    ` : ''}
                    
                    ${adminItems.length > 0 ? `
                        <div class="sidebar-menu-group">
                            <div class="sidebar-menu-group-title">ADMIN</div>
                            ${adminItems.map((item, idx) => `
                                <a href="${item.url}" class="sidebar-menu-item" data-page="${item.id}" data-tooltip="${item.label}" style="--item-index: ${idx + mainItems.length + analyticsItems.length}">
                                    <i class="${item.icon} sidebar-menu-icon"></i>
                                    <span class="sidebar-menu-text">${item.label}</span>
                                </a>
                            `).join('')}
                        </div>
                    ` : ''}
                </nav>
                
                <!-- Sidebar Footer -->
                <div class="sidebar-footer">
                    <div class="sidebar-user-info" id="sidebarUserInfo">
                        <div class="sidebar-user-avatar">
                            <i class="fas fa-user-circle"></i>
                        </div>
                        <div class="sidebar-user-details">
                            <div class="sidebar-user-name" id="sidebarUserName">Loading...</div>
                            <div class="sidebar-user-role" id="sidebarUserRole">Viewer</div>
                        </div>
                    </div>
                    
                    ${visibleFooterItems.map(item => `
                        <div class="sidebar-footer-item" data-action="${item.action}">
                            <i class="${item.icon} sidebar-menu-icon"></i>
                            <span class="sidebar-menu-text">${item.label}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
            
            <!-- Mobile Overlay -->
            <div class="sidebar-overlay" id="sidebarOverlay"></div>
            
            <!-- Mobile Menu Button -->
            <div class="mobile-menu-btn" id="mobileMenuBtn">
                <i class="fas fa-bars"></i>
            </div>
        `;
        
        // Insert sidebar at beginning of body
        document.body.insertAdjacentHTML('afterbegin', sidebarHTML);
    }
    
    // Load saved sidebar state from localStorage
    function loadSavedState() {
        const savedCollapsed = localStorage.getItem('sidebar_collapsed');
        if (savedCollapsed === 'true') {
            sidebarState.collapsed = true;
            const sidebar = document.getElementById('mainSidebar');
            if (sidebar) sidebar.classList.add('collapsed');
        }
    }
    
    // Save sidebar state
    function saveState() {
        localStorage.setItem('sidebar_collapsed', sidebarState.collapsed);
    }
    
    // Toggle sidebar collapse
    function toggleSidebar() {
        const sidebar = document.getElementById('mainSidebar');
        if (!sidebar) return;
        
        sidebarState.collapsed = !sidebarState.collapsed;
        
        if (sidebarState.collapsed) {
            sidebar.classList.add('collapsed');
        } else {
            sidebar.classList.remove('collapsed');
        }
        
        saveState();
    }
    
    // Toggle mobile sidebar
    function toggleMobileSidebar() {
        const sidebar = document.getElementById('mainSidebar');
        const overlay = document.getElementById('sidebarOverlay');
        
        if (!sidebar) return;
        
        sidebarState.mobileOpen = !sidebarState.mobileOpen;
        
        if (sidebarState.mobileOpen) {
            sidebar.classList.add('mobile-open');
            if (overlay) overlay.classList.add('active');
            document.body.style.overflow = 'hidden';
        } else {
            sidebar.classList.remove('mobile-open');
            if (overlay) overlay.classList.remove('active');
            document.body.style.overflow = '';
        }
    }
    
    // Close mobile sidebar
    function closeMobileSidebar() {
        const sidebar = document.getElementById('mainSidebar');
        const overlay = document.getElementById('sidebarOverlay');
        
        sidebarState.mobileOpen = false;
        if (sidebar) sidebar.classList.remove('mobile-open');
        if (overlay) overlay.classList.remove('active');
        document.body.style.overflow = '';
    }
    
    // Highlight active menu item
    function highlightActiveMenuItem() {
        const currentFile = sidebarState.currentPage;
        const menuItems = document.querySelectorAll('.sidebar-menu-item');
        
        menuItems.forEach(item => {
            const href = item.getAttribute('href');
            if (href && href.includes(currentFile)) {
                item.classList.add('active');
            } else if (currentFile === 'index.html' && href === 'index.html') {
                item.classList.add('active');
            } else if (currentFile === 'home.html' && href === 'home.html') {
                item.classList.add('active');
            } else {
                // Check for query parameters
                if (currentFile === 'index.html' && href === 'index.html?section=usermanager') {
                    // Special handling for user management section
                    const urlParams = new URLSearchParams(window.location.search);
                    const section = urlParams.get('section');
                    if (section === 'usermanager' && item.getAttribute('data-page') === 'users') {
                        item.classList.add('active');
                    }
                }
            }
        });
    }
    
    // Update user info in sidebar
    function updateUserInfo() {
        const user = sidebarState.currentUser;
        const userNameSpan = document.getElementById('sidebarUserName');
        const userRoleSpan = document.getElementById('sidebarUserRole');
        
        if (userNameSpan && user.username) {
            const displayName = user.fullName || user.username;
            userNameSpan.textContent = displayName.length > 20 ? displayName.substring(0, 18) + '...' : displayName;
        }
        
        if (userRoleSpan && user.role) {
            let roleDisplay = user.role;
            const roleMap = {
                'admin': 'Admin',
                'supervisor': 'Supervisor',
                'workshopincharge': 'Workshop Incharge',
                'operator': 'Operator',
                'viewer': 'Viewer'
            };
            userRoleSpan.textContent = roleMap[roleDisplay] || roleDisplay;
        }
    }
    
    // Update notification badges
    function updateBadges() {
        // Update claims badge
        const claims = JSON.parse(localStorage.getItem('keralaRtcClaims') || '[]');
        const pendingClaims = claims.filter(c => c.settlementStatus === 'pending').length;
        const claimsBadge = document.getElementById('claimsBadge');
        if (claimsBadge) {
            if (pendingClaims > 0) {
                claimsBadge.textContent = pendingClaims > 99 ? '99+' : pendingClaims;
                claimsBadge.style.display = 'inline-block';
            } else {
                claimsBadge.style.display = 'none';
            }
        }
        
        // Update dock badge
        const dockEntries = JSON.parse(localStorage.getItem('keralaRtcDockEntries') || '[]');
        const pendingDocks = dockEntries.filter(e => e.status === 'Pending Approval').length;
        const dockBadge = document.getElementById('dockBadge');
        if (dockBadge) {
            if (pendingDocks > 0) {
                dockBadge.textContent = pendingDocks > 99 ? '99+' : pendingDocks;
                dockBadge.style.display = 'inline-block';
            } else {
                dockBadge.style.display = 'none';
            }
        }
    }
    
    // Show profile modal/dialog
    function showProfile() {
        // You can implement a profile modal here
        alert('Profile feature coming soon!\n\nUsername: ' + (sidebarState.currentUser?.username || 'Guest') + 
              '\nRole: ' + (sidebarState.currentUser?.role || 'Viewer'));
    }
    
    // Show settings
    function showSettings() {
        alert('Settings feature coming soon!\n\nDark mode can be toggled from the sidebar.');
    }
    
    // Toggle dark mode
    function toggleDarkMode() {
        document.body.classList.toggle('dark-mode');
        const isDarkMode = document.body.classList.contains('dark-mode');
        localStorage.setItem('darkMode', isDarkMode);
        
        // Update icon in sidebar
        const darkModeItem = document.querySelector('.sidebar-footer-item[data-action="toggleDarkMode"] i');
        if (darkModeItem) {
            darkModeItem.className = isDarkMode ? 'fas fa-sun sidebar-menu-icon' : 'fas fa-moon sidebar-menu-icon';
        }
        
        // Show toast notification
        showToastMessage(`Dark mode ${isDarkMode ? 'enabled' : 'disabled'}`, 'info');
    }
    
    // Logout function
    function logout() {
        if (confirm('Are you sure you want to logout?')) {
            // Add activity log
            addActivityLog('LOGOUT', 'User logged out');
            // Clear session
            localStorage.removeItem('rtcCurrentUser');
            // Redirect to login
            window.location.href = 'login.html';
        }
    }
    
    // Show toast message
    function showToastMessage(message, type = 'success') {
        const toast = document.createElement('div');
        toast.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: ${type === 'error' ? '#dc2626' : type === 'warning' ? '#f59e0b' : '#10b981'};
            color: white;
            padding: 12px 20px;
            border-radius: 12px;
            z-index: 10000;
            animation: slideInRight 0.3s ease;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            font-size: 0.85rem;
        `;
        toast.innerHTML = `<i class="fas ${type === 'error' ? 'fa-exclamation-circle' : type === 'warning' ? 'fa-exclamation-triangle' : 'fa-check-circle'}"></i> ${message}`;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }
    
    // Add activity log
    function addActivityLog(action, details) {
        try {
            const user = sidebarState.currentUser;
            let logs = JSON.parse(localStorage.getItem('keralaRtcActivityLog') || '[]');
            logs.unshift({
                id: Date.now(),
                timestamp: new Date().toISOString(),
                action: action,
                details: details,
                user: user?.username || 'system',
                role: user?.role || 'system',
                ip_address: '127.0.0.1'
            });
            if (logs.length > 1000) logs = logs.slice(0, 1000);
            localStorage.setItem('keralaRtcActivityLog', JSON.stringify(logs));
        } catch(e) {
            console.error('Error adding activity log:', e);
        }
    }
    
    // Handle window resize
    function handleResize() {
        if (window.innerWidth > 768 && sidebarState.mobileOpen) {
            closeMobileSidebar();
        }
    }
    
    // Setup event listeners
    function setupEventListeners() {
        // Sidebar toggle button
        const toggleBtn = document.getElementById('sidebarToggleBtn');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', toggleSidebar);
        }
        
        // Mobile menu button
        const mobileBtn = document.getElementById('mobileMenuBtn');
        if (mobileBtn) {
            mobileBtn.addEventListener('click', toggleMobileSidebar);
        }
        
        // Mobile overlay
        const overlay = document.getElementById('sidebarOverlay');
        if (overlay) {
            overlay.addEventListener('click', closeMobileSidebar);
        }
        
        // Footer action items
        const footerItems = document.querySelectorAll('.sidebar-footer-item');
        footerItems.forEach(item => {
            const action = item.getAttribute('data-action');
            if (action) {
                item.addEventListener('click', (e) => {
                    e.preventDefault();
                    switch(action) {
                        case 'showProfile':
                            showProfile();
                            break;
                        case 'showSettings':
                            showSettings();
                            break;
                        case 'toggleDarkMode':
                            toggleDarkMode();
                            break;
                        case 'logout':
                            logout();
                            break;
                    }
                    // Close mobile sidebar after action
                    if (window.innerWidth <= 768) {
                        closeMobileSidebar();
                    }
                });
            }
        });
        
        // User info click
        const userInfo = document.getElementById('sidebarUserInfo');
        if (userInfo) {
            userInfo.addEventListener('click', showProfile);
        }
        
        // Window resize
        window.addEventListener('resize', handleResize);
        
        // Update badges periodically
        setInterval(updateBadges, 30000);
        updateBadges();
        
        // Check dark mode on load
        if (localStorage.getItem('darkMode') === 'true') {
            document.body.classList.add('dark-mode');
            const darkModeIcon = document.querySelector('.sidebar-footer-item[data-action="toggleDarkMode"] i');
            if (darkModeIcon) darkModeIcon.className = 'fas fa-sun sidebar-menu-icon';
        }
    }
    
    // Public API
    window.sidebar = {
        init: initSidebar,
        toggle: toggleSidebar,
        closeMobile: closeMobileSidebar,
        updateBadges: updateBadges,
        refresh: function() {
            updateUserInfo();
            updateBadges();
            highlightActiveMenuItem();
        }
    };
    
    // Auto-initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initSidebar);
    } else {
        initSidebar();
    }
})();