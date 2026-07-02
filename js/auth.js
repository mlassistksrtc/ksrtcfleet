// ==================== AUTHENTICATION MODULE - SECURE VERSION ====================

(function() {
    'use strict';
    
    let currentUser = null;
    let csrfToken = null;
    let sessionCheckInterval = null;
    
    // API endpoints
    const API_URL = window.location.protocol === 'file:' ? '' : 'backend/api.php';
    const isLocalFile = window.location.protocol === 'file:';
    
    // Session timeout in milliseconds (30 minutes)
    const SESSION_TIMEOUT = 30 * 60 * 1000;
    let lastActivity = Date.now();
    
    // ==================== SESSION MANAGEMENT ====================
    
    function updateLastActivity() {
        lastActivity = Date.now();
    }
    
    function checkSessionTimeout() {
        if (currentUser && (Date.now() - lastActivity) > SESSION_TIMEOUT) {
            console.log('Session expired due to inactivity');
            logout();
            if (typeof showToast === 'function') {
                showToast('Session expired. Please login again.', 'warning');
            }
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 2000);
        }
    }
    
    function startSessionMonitor() {
        if (sessionCheckInterval) clearInterval(sessionCheckInterval);
        sessionCheckInterval = setInterval(checkSessionTimeout, 60000); // Check every minute
        
        // Track user activity
        ['click', 'mousemove', 'keypress', 'scroll', 'touchstart'].forEach(event => {
            document.addEventListener(event, updateLastActivity);
        });
    }
    
    function stopSessionMonitor() {
        if (sessionCheckInterval) {
            clearInterval(sessionCheckInterval);
            sessionCheckInterval = null;
        }
    }
    
    // ==================== API CALLS ====================
    
    async function apiRequest(action, data = {}, method = 'POST') {
        if (isLocalFile) {
            // Offline mode - use localStorage
            console.warn('Offline mode - using localStorage for:', action);
            return handleOfflineRequest(action, data);
        }
        
        const headers = {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest'
        };
        
        if (csrfToken) {
            headers['X-CSRF-Token'] = csrfToken;
        }
        
        try {
            const response = await fetch(`${API_URL}?action=${action}`, {
                method: method,
                headers: headers,
                credentials: 'include', // Important for cookies
                body: JSON.stringify(data)
            });
            
            const result = await response.json();
            
            // Update CSRF token if provided
            if (result.csrf_token) {
                csrfToken = result.csrf_token;
            }
            
            // Handle session expiration
            if (response.status === 401) {
                console.warn('Session expired');
                logout();
                if (typeof showToast === 'function') {
                    showToast('Session expired. Please login again.', 'warning');
                }
                setTimeout(() => {
                    window.location.href = 'login.html';
                }, 1500);
            }
            
            return result;
        } catch (error) {
            console.error(`API Error (${action}):`, error);
            return { success: false, error: error.message, offline: true };
        }
    }
    
    // ==================== OFFLINE HANDLING ====================
    
    function handleOfflineRequest(action, data) {
        switch(action) {
            case 'login':
                return handleOfflineLogin(data);
            case 'logout':
                localStorage.removeItem('rtcCurrentUser');
                return { success: true };
            default:
                return { success: false, offline: true, error: 'Offline mode' };
        }
    }
    
    function handleOfflineLogin(data) {
        const users = JSON.parse(localStorage.getItem('rtcFleetUsers') || '[]');
        const user = users.find(u => 
            u.username === data.username && 
            u.password === data.password && 
            u.status === 'active'
        );
        
        if (user) {
            const sessionUser = {
                id: user.id,
                username: user.username,
                role: user.role,
                fullName: user.fullName,
                email: user.email,
                offline: true
            };
            localStorage.setItem('rtcCurrentUser', JSON.stringify(sessionUser));
            return { 
                success: true, 
                user: sessionUser,
                offline: true,
                warning: 'Offline mode - some features may be limited'
            };
        }
        return { success: false, error: 'Invalid credentials' };
    }
    
    // ==================== LOGIN / LOGOUT ====================
    
    async function login(username, password) {
        updateLastActivity();
        
        const result = await apiRequest('login', { username, password });
        
        if (result.success) {
            currentUser = result.user;
            if (result.csrf_token) csrfToken = result.csrf_token;
            
            // Store minimal user data (no password!)
            const sessionUser = {
                id: currentUser.id,
                username: currentUser.username,
                role: currentUser.role,
                fullName: currentUser.fullName,
                email: currentUser.email
            };
            localStorage.setItem('rtcCurrentUser', JSON.stringify(sessionUser));
            
            startSessionMonitor();
            
            if (result.warning) {
                console.warn(result.warning);
            }
            
            return true;
        }
        
        return false;
    }
    
    function logout() {
        stopSessionMonitor();
        apiRequest('logout', {}, 'POST').catch(console.error);
        localStorage.removeItem('rtcCurrentUser');
        currentUser = null;
        csrfToken = null;
    }
    
    // ==================== SESSION LOADING ====================
    
    function loadSession() {
        const stored = localStorage.getItem('rtcCurrentUser');
        if (stored) {
            try {
                currentUser = JSON.parse(stored);
                startSessionMonitor();
                return currentUser;
            } catch(e) {
                currentUser = null;
            }
        }
        return null;
    }
    
    // ==================== PERMISSION CHECKS ====================
    
    function isLoggedIn() {
        return currentUser !== null;
    }
    
    function isAdmin() {
        return currentUser && currentUser.role === 'admin';
    }
    
    function isSupervisor() {
        return currentUser && (currentUser.role === 'admin' || currentUser.role === 'supervisor');
    }
    
    function isWorkshopIncharge() {
        return currentUser && currentUser.role === 'workshopincharge';
    }
    
    function isOperator() {
        return currentUser && currentUser.role === 'operator';
    }
    
    function hasPermission(permission) {
        if (!currentUser) return false;
        
        const permissions = {
            admin: {
                viewDashboard: true, exportData: true, addBus: true, editBus: true,
                transferBus: true, uploadExcel: true, clearData: true, manageUsers: true,
                resetPassword: true, deleteUser: true, viewActivityLog: true,
                approveChanges: true, deleteDockEntries: true
            },
            supervisor: {
                viewDashboard: true, exportData: true, addBus: true, editBus: true,
                transferBus: true, viewActivityLog: false, manageUsers: false,
                approveChanges: true, deleteDockEntries: false
            },
            workshopincharge: {
                viewDashboard: true, exportData: false, addBus: false, editBus: false,
                transferBus: false, approveChanges: true, deleteDockEntries: false
            },
            operator: {
                viewDashboard: true, exportData: false, addBus: false, editBus: false,
                transferBus: false, approveChanges: false, deleteDockEntries: false
            },
            viewer: {
                viewDashboard: true, exportData: false, addBus: false, editBus: false,
                transferBus: false, approveChanges: false, deleteDockEntries: false
            }
        };
        
        return permissions[currentUser.role]?.[permission] || false;
    }
    
    function getCurrentUser() {
        return currentUser;
    }
    
    function getCSRFToken() {
        return csrfToken;
    }
    
    // ==================== USER MANAGEMENT ====================
    
    async function getAllUsers() {
        if (!isAdmin()) return [];
        const result = await apiRequest('get_users');
        return result.success ? result.data : [];
    }
    
    async function addUser(userData) {
        if (!isAdmin()) return { success: false, error: 'Permission denied' };
        return await apiRequest('add_user', userData);
    }
    
    async function updateUser(userData) {
        if (!isAdmin()) return { success: false, error: 'Permission denied' };
        return await apiRequest('update_user', userData);
    }
    
    async function resetPassword(userId, newPassword) {
        if (!isAdmin()) return { success: false, error: 'Permission denied' };
        return await apiRequest('reset_password', { userId, newPassword });
    }
    
    // ==================== INITIALIZATION ====================
    
    function init() {
        loadSession();
        
        // Set up activity monitoring
        updateLastActivity();
        ['click', 'keypress', 'scroll'].forEach(event => {
            document.addEventListener(event, updateLastActivity);
        });
        
        console.log('Auth module initialized', currentUser ? `User: ${currentUser.username}` : 'No session');
    }
    
    // Initialize
    init();
    
    // Export
    window.auth = {
        login,
        logout,
        isLoggedIn,
        isAdmin,
        isSupervisor,
        isWorkshopIncharge,
        isOperator,
        hasPermission,
        getCurrentUser,
        getCSRFToken,
        getAllUsers,
        addUser,
        updateUser,
        resetPassword,
        apiRequest
    };
})();