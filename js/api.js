// ============================================================
// COMPLETE API CLIENT - VERSION 3.0
// ============================================================

class FleetAPI {
    static API_BASE = window.location.protocol === 'file:' 
        ? '' 
        : 'backend/api.php';
    
    static isLocalFile() {
        return window.location.protocol === 'file:';
    }
    
    // ============================================================
    // AUTHENTICATION
    // ============================================================
    
    static async login(username, password) {
        if (this.isLocalFile()) {
            return this.offlineLogin(username, password);
        }
        
        try {
            const response = await fetch(`${this.API_BASE}?action=login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ username, password })
            });
            return await response.json();
        } catch (error) {
            console.error('Login error:', error);
            return { success: false, error: error.message };
        }
    }
    
    static async checkSession() {
        if (this.isLocalFile()) {
            const user = localStorage.getItem('rtcCurrentUser');
            return { success: !!user, user: user ? JSON.parse(user) : null };
        }
        
        try {
            const response = await fetch(`${this.API_BASE}?action=check_session`, {
                method: 'GET',
                credentials: 'include'
            });
            return await response.json();
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
    
    static async logout() {
        if (this.isLocalFile()) {
            localStorage.removeItem('rtcCurrentUser');
            return { success: true };
        }
        
        try {
            const response = await fetch(`${this.API_BASE}?action=logout`, {
                method: 'POST',
                credentials: 'include'
            });
            return await response.json();
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
    
    static async changePassword(oldPassword, newPassword) {
        const response = await this.request('change_password', {
            old_password: oldPassword,
            new_password: newPassword
        });
        return response;
    }
    
    // ============================================================
    // FLEET DATA
    // ============================================================
    
    static async getFleet() {
        if (this.isLocalFile()) {
            const stored = localStorage.getItem('keralaRtcFleetData');
            return { success: true, data: stored ? JSON.parse(stored) : [] };
        }
        
        const response = await this.request('get_fleet', {}, 'GET');
        return response;
    }
    
    static async addBus(busData) {
        return this.request('add_bus', busData);
    }
    
    static async updateBus(busData) {
        return this.request('update_bus', busData);
    }
    
    static async transferBus(transferData) {
        return this.request('transfer_bus', transferData);
    }
    
    static async scrapBus(busNo, reason, agendaItemNo, totalKilometers, isReferenceOnly) {
        return this.request('scrap_bus', {
            busNo,
            reason,
            agendaItemNo,
            totalKilometers,
            isReferenceOnly
        });
    }
    
    static async restoreBus(scrapId, restoreReason) {
        return this.request('restore_bus', {
            scrapId,
            restoreReason
        });
    }
    
    static async getScrappedBuses() {
        if (this.isLocalFile()) {
            const stored = localStorage.getItem('keralaRtcScrappedBuses');
            return { success: true, data: stored ? JSON.parse(stored) : [] };
        }
        
        return this.request('get_scrapped_buses', {}, 'GET');
    }
    
    // ============================================================
    // DOCK POSITION
    // ============================================================
    
    static async getDockEntries() {
        if (this.isLocalFile()) {
            const stored = localStorage.getItem('keralaRtcDockEntries');
            return { success: true, data: stored ? JSON.parse(stored) : [] };
        }
        
        return this.request('get_dock_entries', {}, 'GET');
    }
    
    static async addDockEntry(entryData) {
        return this.request('add_dock_entry', entryData);
    }
    
    static async updateDockEntry(entryData) {
        return this.request('update_dock_entry', entryData);
    }
    
    static async releaseDockEntry(entryId) {
        return this.request('release_dock_entry', { id: entryId });
    }
    
    static async approveDockEntry(entryId) {
        return this.request('approve_dock_entry', { id: entryId });
    }
    
    static async rejectDockEntry(entryId, reason) {
        return this.request('reject_dock_entry', { id: entryId, reason });
    }
    
    static async deleteDockEntry(entryId) {
        return this.request('delete_dock_entry', { id: entryId });
    }
    
    // ============================================================
    // DOCK CHANGE REQUESTS
    // ============================================================
    
    static async requestDockChange(entryId, changes, reason) {
        return this.request('request_dock_change', {
            entryId,
            changes,
            reason
        });
    }
    
    static async approveDockChange(requestId) {
        return this.request('approve_dock_change', { requestId });
    }
    
    static async rejectDockChange(requestId, reason) {
        return this.request('reject_dock_change', { requestId, reason });
    }
    
    static async getDockChangeRequests() {
        return this.request('get_dock_change_requests', {}, 'GET');
    }
    
    static async getChangeRequestHistory() {
        return this.request('get_change_request_history', {}, 'GET');
    }
    
    // ============================================================
    // CLAIMS
    // ============================================================
    
    static async getClaims() {
        if (this.isLocalFile()) {
            const stored = localStorage.getItem('keralaRtcClaims');
            return { success: true, data: stored ? JSON.parse(stored) : [] };
        }
        
        return this.request('get_claims', {}, 'GET');
    }
    
    static async getClaim(claimId) {
        return this.request('get_claim', { claimId }, 'GET');
    }
    
    static async addClaim(claimData) {
        return this.request('add_claim', claimData);
    }
    
    static async updateClaim(claimData) {
        return this.request('update_claim', claimData);
    }
    
    static async deleteClaim(claimId) {
        return this.request('delete_claim', { claimId });
    }
    
    static async uploadClaimDocument(claimId, documentType, file) {
        const formData = new FormData();
        formData.append('claimId', claimId);
        formData.append('documentType', documentType);
        formData.append('file', file);
        
        return this.requestFormData('upload_claim_document', formData);
    }
    
    static async getClaimDocuments(claimId) {
        return this.request('get_claim_documents', { claimId }, 'GET');
    }
    
    static async getClaimAuditTrail(claimId) {
        return this.request('get_claim_audit_trail', { claimId }, 'GET');
    }
    
    // ============================================================
    // USERS
    // ============================================================
    
    static async getUsers() {
        if (this.isLocalFile()) {
            const stored = localStorage.getItem('rtcFleetUsers');
            return { success: true, data: stored ? JSON.parse(stored) : [] };
        }
        
        return this.request('get_users', {}, 'GET');
    }
    
    static async addUser(userData) {
        return this.request('add_user', userData);
    }
    
    static async updateUser(userData) {
        return this.request('update_user', userData);
    }
    
    static async deleteUser(userId) {
        return this.request('delete_user', { id: userId });
    }
    
    static async resetPassword(userId, newPassword) {
        return this.request('reset_password', {
            userId,
            newPassword
        });
    }
    
    // ============================================================
    // ACTIVITY LOG
    // ============================================================
    
    static async getActivityLog() {
        if (this.isLocalFile()) {
            const stored = localStorage.getItem('keralaRtcActivityLog');
            return { success: true, data: stored ? JSON.parse(stored) : [] };
        }
        
        return this.request('get_activity_log', {}, 'GET');
    }
    
    static async clearActivityLog() {
        return this.request('clear_activity_log', {});
    }
    
    // ============================================================
    // STATISTICS
    // ============================================================
    
    static async getDashboardStats() {
        return this.request('get_dashboard_stats', {}, 'GET');
    }
    
    static async getDepotAnalytics(params = {}) {
        return this.request('get_depot_analytics', params, 'GET');
    }
    
    static async getDriverAnalytics(params = {}) {
        return this.request('get_driver_analytics', params, 'GET');
    }
    
    // ============================================================
    // SYNC
    // ============================================================
    
    static async getSyncStatus() {
        if (this.isLocalFile()) {
            return { success: true, data: { db_status: 'offline', pending_sync: 0 } };
        }
        
        const response = await fetch(`${this.API_BASE}?action=sync_status`);
        return await response.json();
    }
    
    static async syncPush(items) {
        return this.request('sync_push', {
            items: items,
            batch_id: 'batch_' + Date.now()
        });
    }
    
    static async syncPull(lastSync = null, entities = 'all') {
        let url = `${this.API_BASE}?action=sync_pull`;
        if (lastSync) url += `&last_sync=${encodeURIComponent(lastSync)}`;
        if (entities) url += `&entities=${encodeURIComponent(entities)}`;
        
        const response = await fetch(url, {
            method: 'GET',
            credentials: 'include'
        });
        return await response.json();
    }
    
    // ============================================================
    // BACKUP
    // ============================================================
    
    static async createBackup() {
        return this.request('create_backup', {});
    }
    
    static async getBackups() {
        return this.request('get_backups', {}, 'GET');
    }
    
    static async restoreBackup(backupId) {
        return this.request('restore_backup', { backupId });
    }
    
    static async deleteBackup(backupId) {
        return this.request('delete_backup', { backupId });
    }
    
    // ============================================================
    // HELPER METHODS
    // ============================================================
    
    static async request(action, data = {}, method = 'POST') {
        if (this.isLocalFile()) {
            console.warn('Offline mode:', action);
            return { success: false, offline: true, error: 'Offline mode' };
        }
        
        try {
            const options = {
                method: method,
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                credentials: 'include'
            };
            
            if (method !== 'GET' && data) {
                options.body = JSON.stringify(data);
            }
            
            // Add CSRF token
            const csrfToken = this.getCSRFToken();
            if (csrfToken) {
                options.headers['X-CSRF-Token'] = csrfToken;
            }
            
            const url = `${this.API_BASE}?action=${action}`;
            const response = await fetch(url, options);
            
            const result = await response.json();
            
            // Handle session expiration
            if (response.status === 401) {
                window.dispatchEvent(new CustomEvent('auth:expired'));
            }
            
            return result;
        } catch (error) {
            console.error(`API Error (${action}):`, error);
            return { success: false, error: error.message };
        }
    }
    
    static async requestFormData(action, formData) {
        if (this.isLocalFile()) {
            console.warn('Offline mode:', action);
            return { success: false, offline: true, error: 'Offline mode' };
        }
        
        try {
            const csrfToken = this.getCSRFToken();
            if (csrfToken) {
                formData.append('csrf_token', csrfToken);
            }
            
            const response = await fetch(`${this.API_BASE}?action=${action}`, {
                method: 'POST',
                credentials: 'include',
                body: formData
            });
            
            return await response.json();
        } catch (error) {
            console.error(`API Error (${action}):`, error);
            return { success: false, error: error.message };
        }
    }
    
    static getCSRFToken() {
        return localStorage.getItem('csrf_token') || '';
    }
    
    static setCSRFToken(token) {
        if (token) localStorage.setItem('csrf_token', token);
    }
    
    // ============================================================
    // OFFLINE MODE
    // ============================================================
    
    static offlineLogin(username, password) {
        const users = JSON.parse(localStorage.getItem('rtcFleetUsers') || '[]');
        const user = users.find(u => 
            u.username === username && 
            u.password === password && 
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
}

// ============================================================
// OFFLINE SYNC MANAGER
// ============================================================

class OfflineSyncManager {
    static STORAGE_KEY = 'offline_sync_queue';
    
    static getQueue() {
        const stored = localStorage.getItem(this.STORAGE_KEY);
        return stored ? JSON.parse(stored) : [];
    }
    
    static saveQueue(queue) {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(queue));
    }
    
    static addToQueue(entityType, entityId, action, data) {
        const queue = this.getQueue();
        queue.push({
            id: Date.now(),
            entity_type: entityType,
            entity_id: entityId,
            action: action,
            data: data,
            created_at: new Date().toISOString(),
            attempts: 0
        });
        this.saveQueue(queue);
        this.processQueue();
    }
    
    static async processQueue() {
        if (window.navigator && !window.navigator.onLine) {
            console.log('Offline: Waiting for network...');
            return;
        }
        
        const queue = this.getQueue();
        if (queue.length === 0) return;
        
        console.log(`Processing ${queue.length} offline items...`);
        let processed = [];
        let failed = [];
        
        for (const item of queue) {
            try {
                let result;
                switch (item.entity_type) {
                    case 'dock_entry':
                        if (item.action === 'create') {
                            result = await FleetAPI.addDockEntry(item.data);
                        } else if (item.action === 'update') {
                            result = await FleetAPI.updateDockEntry(item.data);
                        } else if (item.action === 'delete') {
                            result = await FleetAPI.deleteDockEntry(item.data.id);
                        }
                        break;
                    case 'claim':
                        if (item.action === 'create') {
                            result = await FleetAPI.addClaim(item.data);
                        } else if (item.action === 'update') {
                            result = await FleetAPI.updateClaim(item.data);
                        }
                        break;
                    case 'transfer':
                        if (item.action === 'create') {
                            result = await FleetAPI.transferBus(item.data);
                        }
                        break;
                }
                
                if (result && result.success) {
                    processed.push(item);
                } else {
                    item.attempts++;
                    if (item.attempts >= 3) {
                        failed.push(item);
                    } else {
                        // Keep for retry
                        continue;
                    }
                }
            } catch (e) {
                console.error('Sync failed for item:', item, e);
                item.attempts++;
                if (item.attempts >= 3) {
                    failed.push(item);
                }
            }
        }
        
        // Update queue
        const remaining = queue.filter(item => 
            !processed.includes(item) && !failed.includes(item)
        );
        
        // Add failed with error flag
        failed.forEach(item => {
            item.error = 'Max retries exceeded';
            remaining.push(item);
        });
        
        this.saveQueue(remaining);
        
        if (processed.length > 0) {
            console.log(`Synced ${processed.length} items successfully`);
            // Show notification
            this.showSyncNotification(processed.length);
        }
        
        if (failed.length > 0) {
            console.error(`${failed.length} items failed to sync`);
        }
    }
    
    static showSyncNotification(count) {
        const toast = document.createElement('div');
        toast.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: #10b981;
            color: white;
            padding: 12px 20px;
            border-radius: 12px;
            z-index: 10000;
            animation: slideInRight 0.3s ease;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            font-size: 0.85rem;
        `;
        toast.innerHTML = `<i class="fas fa-sync-alt"></i> Synced ${count} items successfully`;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }
}

// ============================================================
// AUTO SYNC
// ============================================================

let syncInterval = null;

function startAutoSync(interval = 30000) {
    if (syncInterval) clearInterval(syncInterval);
    
    syncInterval = setInterval(() => {
        // Check if online
        if (window.navigator && !window.navigator.onLine) return;
        
        // Process offline queue
        OfflineSyncManager.processQueue();
        
        // Pull updates from server
        if (FleetAPI.isLocalFile()) return;
        
        const lastSync = localStorage.getItem('last_sync_time');
        FleetAPI.syncPull(lastSync, 'all').then(result => {
            if (result.success && result.data) {
                // Merge data
                mergeSyncedData(result.data);
                localStorage.setItem('last_sync_time', result.timestamp);
            }
        }).catch(e => console.error('Auto sync failed:', e));
        
    }, interval);
}

function stopAutoSync() {
    if (syncInterval) {
        clearInterval(syncInterval);
        syncInterval = null;
    }
}

function mergeSyncedData(data) {
    // Merge fleet data
    if (data.fleet && data.fleet.length > 0) {
        let currentFleet = JSON.parse(localStorage.getItem('keralaRtcFleetData') || '[]');
        
        // Update or add new records
        data.fleet.forEach(serverBus => {
            const index = currentFleet.findIndex(b => b.id === serverBus.id);
            if (index !== -1) {
                currentFleet[index] = serverBus;
            } else {
                currentFleet.push(serverBus);
            }
        });
        
        localStorage.setItem('keralaRtcFleetData', JSON.stringify(currentFleet));
        
        // Update window.fleetData
        window.fleetData = currentFleet;
        
        // Notify modules
        if (window.buslist && window.buslist.refresh) {
            setTimeout(() => window.buslist.refresh(), 100);
        }
        if (window.transfer && window.transfer.refresh) {
            setTimeout(() => window.transfer.refresh(), 100);
        }
    }
    
    // Merge dock entries
    if (data.dock && data.dock.length > 0) {
        let currentDock = JSON.parse(localStorage.getItem('keralaRtcDockEntries') || '[]');
        
        data.dock.forEach(serverEntry => {
            const index = currentDock.findIndex(e => e.id === serverEntry.id);
            if (index !== -1) {
                currentDock[index] = serverEntry;
            } else {
                currentDock.push(serverEntry);
            }
        });
        
        localStorage.setItem('keralaRtcDockEntries', JSON.stringify(currentDock));
        
        // Notify dock module
        if (window.dockposition && window.dockposition.refresh) {
            setTimeout(() => window.dockposition.refresh(), 100);
        }
    }
    
    // Merge claims
    if (data.claims && data.claims.length > 0) {
        let currentClaims = JSON.parse(localStorage.getItem('keralaRtcClaims') || '[]');
        
        data.claims.forEach(serverClaim => {
            const index = currentClaims.findIndex(c => c.id === serverClaim.id);
            if (index !== -1) {
                currentClaims[index] = serverClaim;
            } else {
                currentClaims.push(serverClaim);
            }
        });
        
        localStorage.setItem('keralaRtcClaims', JSON.stringify(currentClaims));
        
        // Notify claims module
        if (window.ClaimsEnhanced && window.ClaimsEnhanced.init) {
            setTimeout(() => window.ClaimsEnhanced.init(), 100);
        }
    }
    
    // Merge notifications
    if (data.notifications && data.notifications.length > 0) {
        let currentNotifs = JSON.parse(localStorage.getItem('userNotifications') || '[]');
        
        data.notifications.forEach(serverNotif => {
            const exists = currentNotifs.some(n => n.id === serverNotif.id);
            if (!exists) {
                currentNotifs.unshift(serverNotif);
            }
        });
        
        localStorage.setItem('userNotifications', JSON.stringify(currentNotifs));
    }
    
    // Merge settings
    if (data.settings) {
        Object.keys(data.settings).forEach(key => {
            localStorage.setItem(`setting_${key}`, data.settings[key]);
        });
    }
}

// ============================================================
// INITIALIZATION
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
    // Start auto sync if not offline
    if (!FleetAPI.isLocalFile()) {
        startAutoSync(30000);
    }
    
    // Listen for online events
    window.addEventListener('online', () => {
        console.log('Network online - processing sync queue');
        OfflineSyncManager.processQueue();
    });
    
    // Listen for auth expired events
    window.addEventListener('auth:expired', () => {
        console.warn('Session expired - redirecting to login');
        localStorage.removeItem('rtcCurrentUser');
        if (!window.location.pathname.includes('login.html')) {
            window.location.href = 'login.html';
        }
    });
});

// Export for use in other modules
window.FleetAPI = FleetAPI;
window.OfflineSyncManager = OfflineSyncManager;
window.startAutoSync = startAutoSync;
window.stopAutoSync = stopAutoSync;