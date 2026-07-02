// ==================== LAYOUT LOADER ====================
// Self-contained layout system - No external HTML files needed

(function() {
    'use strict';

    // ===== State =====
    var layoutLoaded = false;
    var currentUser = null;
    var isDarkMode = localStorage.getItem('darkMode') === 'true';

    // ===== Get Current User =====
    function getCurrentUser() {
        try {
            return JSON.parse(localStorage.getItem('rtcCurrentUser') || '{}');
        } catch(e) {
            return {};
        }
    }

    // ===== Build Header HTML =====
    function buildHeaderHTML() {
        return `
            <header class="layout-header" id="layoutHeader">
                <div class="header-left">
                    <button class="breadcrumb-toggle" id="breadcrumbToggle" aria-label="Toggle sidebar">
                        <i class="fas fa-bars"></i>
                    </button>
                    <nav class="breadcrumb" id="breadcrumb">
                        <a href="home.html"><i class="fas fa-home"></i></a>
                        <span class="separator">/</span>
                        <span class="current" id="breadcrumbCurrent">Dashboard</span>
                    </nav>
                </div>

                <div class="header-right">
                    <div class="header-search">
                        <i class="fas fa-search"></i>
                        <input type="text" id="globalSearchInput" placeholder="Search buses, drivers, depots..." aria-label="Global search">
                        <span class="search-shortcut">⌘K</span>
                    </div>

                    <div class="header-actions">
                        <button class="header-action-btn" id="notificationBtn" aria-label="Notifications">
                            <i class="fas fa-bell"></i>
                            <span class="badge" id="notificationBadge" style="display:none;">0</span>
                        </button>
                        <button class="header-action-btn" id="helpBtn" aria-label="Help">
                            <i class="fas fa-question-circle"></i>
                        </button>
                    </div>

                    <button class="theme-toggle" id="themeToggle" aria-label="Toggle theme">
                        <i class="fas fa-moon"></i>
                    </button>

                    <div class="header-user" id="headerUser">
                        <div class="header-user-avatar" id="headerUserAvatar">G</div>
                        <div class="header-user-info">
                            <span class="header-user-name" id="headerUserName">Guest</span>
                            <span class="header-user-role" id="headerUserRole">Viewer</span>
                        </div>
                        <i class="fas fa-chevron-down header-user-dropdown"></i>
                    </div>
                </div>
            </header>
        `;
    }

    // ===== Build Sidebar HTML =====
    function buildSidebarHTML() {
        return `
            <aside class="layout-sidebar" id="layoutSidebar">
                <div class="sidebar-header">
                    <a href="home.html" class="sidebar-logo">
                        <div class="sidebar-logo-icon">
                            <i class="fas fa-bus"></i>
                        </div>
                        <span class="sidebar-logo-text">KSRTC Fleet</span>
                    </a>
                    <button class="sidebar-toggle" id="sidebarToggle" aria-label="Toggle sidebar">
                        <i class="fas fa-chevron-left"></i>
                    </button>
                </div>

                <nav class="sidebar-nav" id="sidebarNav">
                    <div class="sidebar-menu-group">
                        <div class="sidebar-menu-group-title">Main</div>
                        
                        <a href="home.html" class="sidebar-menu-item" data-page="home">
                            <i class="fas fa-chart-line sidebar-menu-icon"></i>
                            <span class="menu-text">Dashboard</span>
                        </a>
                        
                        <a href="index.html" class="sidebar-menu-item" data-page="index">
                            <i class="fas fa-bus sidebar-menu-icon"></i>
                            <span class="menu-text">Fleet Manager</span>
                        </a>
                        
                        <a href="dockposition.html" class="sidebar-menu-item" data-page="dockposition">
                            <i class="fas fa-anchor sidebar-menu-icon"></i>
                            <span class="menu-text">Dock Position</span>
                        </a>
                        
                        <a href="enhanced-dashboard.html" class="sidebar-menu-item" data-page="enhanced-dashboard">
                            <i class="fas fa-chart-pie sidebar-menu-icon"></i>
                            <span class="menu-text">Analytics</span>
                        </a>
                    </div>

                    <div class="sidebar-menu-group admin-menu" id="adminMenuGroup" style="display: none;">
                        <div class="sidebar-menu-group-title">Administration</div>
                        
                        <a href="index.html?section=usermanager" class="sidebar-menu-item" data-page="users">
                            <i class="fas fa-users-cog sidebar-menu-icon"></i>
                            <span class="menu-text">User Management</span>
                        </a>
                        
                        <a href="index.html?section=scrapped" class="sidebar-menu-item" data-page="scrapped">
                            <i class="fas fa-trash-alt sidebar-menu-icon"></i>
                            <span class="menu-text">Scrapped Buses</span>
                        </a>
                    </div>
                </nav>

                <div class="sidebar-footer">
                    <div class="sidebar-user" id="sidebarUser">
                        <div class="sidebar-user-avatar" id="sidebarUserAvatar">G</div>
                        <div class="sidebar-user-info">
                            <div class="sidebar-user-name" id="sidebarUserName">Guest</div>
                            <div class="sidebar-user-role" id="sidebarUserRole">Viewer</div>
                        </div>
                    </div>

                    <div class="sidebar-footer-actions">
                        <div class="sidebar-footer-action" id="themeToggleSidebar">
                            <i class="fas fa-moon"></i>
                            <span>Dark Mode</span>
                        </div>
                        <div class="sidebar-footer-action" id="logoutBtn">
                            <i class="fas fa-sign-out-alt"></i>
                            <span>Logout</span>
                        </div>
                    </div>
                </div>
            </aside>

            <div class="sidebar-overlay" id="sidebarOverlay"></div>
            <button class="mobile-menu-btn" id="mobileMenuBtn" aria-label="Open menu">
                <i class="fas fa-bars"></i>
            </button>
        `;
    }

    // ===== Build Footer HTML =====
    function buildFooterHTML() {
        return `
            <footer class="layout-footer" id="layoutFooter">
                <div class="footer-left">
                    <span class="footer-brand">
                        <i class="fas fa-bus"></i> KSRTC Fleet Management
                    </span>
                    <span class="footer-divider"></span>
                    <span class="footer-version">v3.0.0</span>
                    <span class="footer-divider"></span>
                    <span>&copy; 2025 Kerala RTC</span>
                </div>
                <div class="footer-right">
                    <span class="footer-status">
                        <span class="status-dot online" id="footerStatusDot"></span>
                        <span id="footerStatusText">Online</span>
                    </span>
                    <span class="footer-divider"></span>
                    <span class="footer-time" id="footerTime">--:--:--</span>
                </div>
            </footer>
        `;
    }

    // ===== Build Complete Layout =====
    function buildLayout() {
        var container = document.getElementById('layoutContainer');
        if (!container) {
            console.error('Layout container not found');
            return;
        }

        // If layout already exists, don't rebuild
        if (container.querySelector('.layout-container')) {
            return;
        }

        console.log('Building layout...');

        // Save existing content
        var existingContent = container.innerHTML;

        // Build layout HTML
        var layoutHtml = '';
        layoutHtml += '<div class="layout-container">';
        layoutHtml += buildHeaderHTML();
        layoutHtml += buildSidebarHTML();
        layoutHtml += '<main class="layout-main" id="layoutMain">';
        layoutHtml += '<div class="layout-content" id="layoutContent">';
        // Preserve existing content
        layoutHtml += existingContent;
        layoutHtml += '</div>'; // layout-content
        layoutHtml += buildFooterHTML();
        layoutHtml += '</main>'; // layout-main
        layoutHtml += '</div>'; // layout-container

        container.innerHTML = layoutHtml;

        layoutLoaded = true;

        // Initialize layout components
        initLayoutComponents();

        console.log('Layout built successfully');
    }

    // ===== Initialize Layout Components =====
    function initLayoutComponents() {
        // Set user info
        updateUserInfo();

        // Set dark mode
        initDarkMode();

        // Set active menu item
        highlightActiveMenuItem();

        // Setup sidebar toggle
        setupSidebarToggle();

        // Setup mobile menu
        setupMobileMenu();

        // Setup theme toggle
        setupThemeToggle();

        // Setup logout
        setupLogout();

        // Update time
        updateFooterTime();
        setInterval(updateFooterTime, 1000);

        // Show admin menu based on role
        var user = getCurrentUser();
        var adminMenu = document.getElementById('adminMenuGroup');
        if (adminMenu) {
            adminMenu.style.display = (user.role === 'admin' || user.role === 'supervisor') ? 'block' : 'none';
        }

        // Initialize page modules
        setTimeout(initializePageModules, 200);

        console.log('Layout initialized successfully');
    }

    // ===== Update User Info =====
    function updateUserInfo() {
        var user = getCurrentUser();
        currentUser = user;

        // Sidebar user info
        var userNameEl = document.getElementById('sidebarUserName');
        var userRoleEl = document.getElementById('sidebarUserRole');
        var userAvatarEl = document.getElementById('sidebarUserAvatar');

        if (userNameEl) {
            userNameEl.textContent = user.fullName || user.username || 'Guest';
        }

        if (userRoleEl) {
            var roleMap = {
                'admin': 'Admin',
                'supervisor': 'Supervisor',
                'workshopincharge': 'Workshop Incharge',
                'operator': 'Operator',
                'viewer': 'Viewer'
            };
            userRoleEl.textContent = roleMap[user.role] || 'Viewer';
        }

        if (userAvatarEl) {
            userAvatarEl.textContent = (user.fullName || user.username || 'G').charAt(0).toUpperCase();
        }

        // Header user info
        var headerUserName = document.getElementById('headerUserName');
        var headerUserRole = document.getElementById('headerUserRole');
        var headerUserAvatar = document.getElementById('headerUserAvatar');

        if (headerUserName) {
            headerUserName.textContent = user.fullName || user.username || 'Guest';
        }

        if (headerUserRole) {
            var roleMap = {
                'admin': 'Admin',
                'supervisor': 'Supervisor',
                'workshopincharge': 'Workshop Incharge',
                'operator': 'Operator',
                'viewer': 'Viewer'
            };
            headerUserRole.textContent = roleMap[user.role] || 'Viewer';
        }

        if (headerUserAvatar) {
            headerUserAvatar.textContent = (user.fullName || user.username || 'G').charAt(0).toUpperCase();
        }
    }

    // ===== Init Dark Mode =====
    function initDarkMode() {
        if (isDarkMode) {
            document.documentElement.setAttribute('data-theme', 'dark');
        }

        var themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            themeToggle.innerHTML = isDarkMode ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
        }

        var themeToggleSidebar = document.getElementById('themeToggleSidebar');
        if (themeToggleSidebar) {
            var icon = themeToggleSidebar.querySelector('i');
            var text = themeToggleSidebar.querySelector('span');
            if (icon) icon.className = isDarkMode ? 'fas fa-sun' : 'fas fa-moon';
            if (text) text.textContent = isDarkMode ? 'Light Mode' : 'Dark Mode';
        }
    }

    // ===== Highlight Active Menu Item =====
    function highlightActiveMenuItem() {
        var currentPath = window.location.pathname;
        var currentFile = currentPath.split('/').pop() || 'home.html';

        var menuItems = document.querySelectorAll('.sidebar-menu-item');
        menuItems.forEach(function(item) {
            var href = item.getAttribute('href');
            if (href) {
                if (href.includes(currentFile)) {
                    item.classList.add('active');
                }
                if (currentFile === 'index.html' && href === 'index.html') {
                    item.classList.add('active');
                }
                if (currentFile === 'home.html' && href === 'home.html') {
                    item.classList.add('active');
                }
                if (href.includes('?section=')) {
                    var urlParams = new URLSearchParams(window.location.search);
                    var section = urlParams.get('section');
                    if (section && href.includes('section=' + section)) {
                        item.classList.add('active');
                    }
                }
            }
        });
    }

    // ===== Setup Sidebar Toggle =====
    function setupSidebarToggle() {
        var toggleBtn = document.getElementById('sidebarToggle');
        var sidebar = document.querySelector('.layout-sidebar');
        var main = document.getElementById('layoutMain');

        if (toggleBtn && sidebar) {
            toggleBtn.addEventListener('click', function() {
                sidebar.classList.toggle('collapsed');
                if (main) {
                    main.classList.toggle('sidebar-collapsed');
                }
                localStorage.setItem('sidebarCollapsed', sidebar.classList.contains('collapsed'));
            });

            var isCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';
            if (isCollapsed) {
                sidebar.classList.add('collapsed');
                if (main) {
                    main.classList.add('sidebar-collapsed');
                }
            }
        }
    }

    // ===== Setup Mobile Menu =====
    function setupMobileMenu() {
        var menuBtn = document.getElementById('mobileMenuBtn');
        var sidebar = document.querySelector('.layout-sidebar');
        var overlay = document.querySelector('.sidebar-overlay');

        if (menuBtn && sidebar) {
            menuBtn.addEventListener('click', function() {
                sidebar.classList.toggle('mobile-open');
                if (overlay) {
                    overlay.classList.toggle('active');
                }
            });
        }

        if (overlay) {
            overlay.addEventListener('click', function() {
                sidebar.classList.remove('mobile-open');
                overlay.classList.remove('active');
            });
        }

        window.addEventListener('resize', function() {
            if (window.innerWidth > 768 && sidebar) {
                sidebar.classList.remove('mobile-open');
                if (overlay) {
                    overlay.classList.remove('active');
                }
            }
        });
    }

    // ===== Setup Theme Toggle =====
    function setupThemeToggle() {
        var themeToggle = document.getElementById('themeToggle');
        var themeToggleSidebar = document.getElementById('themeToggleSidebar');

        function toggleTheme() {
            isDarkMode = !isDarkMode;
            document.documentElement.setAttribute('data-theme', isDarkMode ? 'dark' : 'light');
            localStorage.setItem('darkMode', isDarkMode);

            if (themeToggle) {
                themeToggle.innerHTML = isDarkMode ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
            }

            if (themeToggleSidebar) {
                var icon = themeToggleSidebar.querySelector('i');
                var text = themeToggleSidebar.querySelector('span');
                if (icon) icon.className = isDarkMode ? 'fas fa-sun' : 'fas fa-moon';
                if (text) text.textContent = isDarkMode ? 'Light Mode' : 'Dark Mode';
            }

            var darkModeSettingCheckbox = document.getElementById('darkModeSettingCheckbox');
            if (darkModeSettingCheckbox) {
                darkModeSettingCheckbox.checked = isDarkMode;
            }
        }

        if (themeToggle) {
            themeToggle.addEventListener('click', toggleTheme);
        }

        if (themeToggleSidebar) {
            themeToggleSidebar.addEventListener('click', toggleTheme);
        }
    }

    // ===== Setup Logout =====
    function setupLogout() {
        var logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', function(e) {
                e.preventDefault();
                if (confirm('Are you sure you want to logout?')) {
                    localStorage.removeItem('rtcCurrentUser');
                    window.location.href = 'login.html';
                }
            });
        }
    }

    // ===== Update Footer Time =====
    function updateFooterTime() {
        var timeEl = document.getElementById('footerTime');
        if (timeEl) {
            var now = new Date();
            var dateStr = now.toLocaleDateString('en-IN');
            var timeStr = now.toLocaleTimeString('en-IN', { hour12: false });
            timeEl.textContent = dateStr + ' ' + timeStr;
        }
    }

    // ===== Initialize Page Modules =====
    function initializePageModules() {
        var currentPath = window.location.pathname;
        var currentFile = currentPath.split('/').pop() || 'home.html';

        console.log('Initializing modules for:', currentFile);

        // Fleet Manager (index.html)
        if (currentFile === 'index.html' || currentFile === '') {
            if (typeof initApp === 'function') {
                try { initApp(); } catch(e) { console.warn('initApp failed:', e); }
            }
            if (typeof window.buslist !== 'undefined' && window.buslist.init) {
                try { setTimeout(function() { window.buslist.init(); }, 200); } catch(e) { console.warn('buslist.init failed:', e); }
            }
            if (typeof window.transfer !== 'undefined' && window.transfer.init) {
                try { setTimeout(function() { window.transfer.init(); }, 300); } catch(e) { console.warn('transfer.init failed:', e); }
            }
            if (typeof window.usermanager !== 'undefined' && window.usermanager.init) {
                try { setTimeout(function() { window.usermanager.init(); }, 400); } catch(e) { console.warn('usermanager.init failed:', e); }
            }
        }

        // Home Dashboard
        if (currentFile === 'home.html') {
            if (typeof initHome === 'function') {
                try { initHome(); } catch(e) { console.warn('initHome failed:', e); }
            }
        }

        // Dock Position
        if (currentFile === 'dockposition.html') {
            if (typeof initDockPosition === 'function') {
                try { initDockPosition(); } catch(e) { console.warn('initDockPosition failed:', e); }
            }
        }

        // Enhanced Dashboard
        if (currentFile === 'enhanced-dashboard.html') {
            if (typeof initEnhancedDashboard === 'function') {
                try { initEnhancedDashboard(); } catch(e) { console.warn('initEnhancedDashboard failed:', e); }
            }
        }

        // Enhanced Features (all pages)
        if (typeof initEnhancedFeatures === 'function') {
            try { setTimeout(initEnhancedFeatures, 500); } catch(e) { console.warn('initEnhancedFeatures failed:', e); }
        }
    }

    // ===== Public API =====
    window.Layout = {
        load: function() {
            if (layoutLoaded) {
                console.log('Layout already loaded, refreshing...');
                initLayoutComponents();
                return;
            }
            buildLayout();
        },
        refresh: function() {
            updateUserInfo();
            highlightActiveMenuItem();
            updateFooterTime();
            initDarkMode();
        },
        getCurrentUser: getCurrentUser
    };

    // ===== Auto-init =====
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            if (document.getElementById('layoutContainer')) {
                setTimeout(function() {
                    Layout.load();
                }, 50);
            }
        });
    } else {
        if (document.getElementById('layoutContainer')) {
            setTimeout(function() {
                Layout.load();
            }, 50);
        }
    }

    console.log('Layout loader ready (self-contained)');
})();