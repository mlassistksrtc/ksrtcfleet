<?php
// ============================================================
// COMPLETE API ENDPOINTS - KSRTC FLEET MANAGEMENT
// Version: 3.0.0
// ============================================================

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-CSRF-Token');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once 'config.php';
require_once 'db.php';
require_once 'auth.php';
require_once 'fleet.php';
require_once 'dock.php';
require_once 'claims.php';
require_once 'sync.php';

$db = Database::getInstance();
$conn = $db->getConnection();

// ============================================================
// ROUTER
// ============================================================
$action = $_GET['action'] ?? $_POST['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

// Public endpoints (no auth required)
$public_actions = ['login', 'logout', 'sync_status', 'health_check'];

// Check rate limiting for public endpoints
if (in_array($action, $public_actions)) {
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    $stmt = $conn->prepare("
        SELECT COUNT(*) FROM rate_limits 
        WHERE ip_address = ? AND action = ? 
        AND request_time > DATE_SUB(NOW(), INTERVAL 1 MINUTE)
    ");
    $stmt->execute([$ip, $action]);
    $requests = $stmt->fetchColumn();
    
    if ($requests > 30) {
        jsonResponse(false, null, 'Rate limit exceeded. Please try again later.', 429);
        exit();
    }
    
    $stmt = $conn->prepare("INSERT INTO rate_limits (ip_address, action) VALUES (?, ?)");
    $stmt->execute([$ip, $action]);
}

// ============================================================
// ROUTE HANDLING
// ============================================================
try {
    switch ($action) {
        // ============ AUTHENTICATION ============
        case 'login':
            handleLogin($conn);
            break;
            
        case 'logout':
            handleLogout($conn);
            break;
            
        case 'check_session':
            handleCheckSession($conn);
            break;
            
        case 'change_password':
            requireAuth();
            handleChangePassword($conn);
            break;
            
        case 'reset_password':
            requireRole(['admin', 'supervisor']);
            handleResetPassword($conn);
            break;
            
        // ============ USERS ============
        case 'get_users':
            requireRole(['admin', 'supervisor']);
            handleGetUsers($conn);
            break;
            
        case 'add_user':
            requireRole(['admin']);
            handleAddUser($conn);
            break;
            
        case 'update_user':
            requireRole(['admin']);
            handleUpdateUser($conn);
            break;
            
        case 'delete_user':
            requireRole(['admin']);
            handleDeleteUser($conn);
            break;
            
        // ============ FLEET DATA ============
        case 'get_fleet':
            requireAuth();
            handleGetFleet($conn);
            break;
            
        case 'add_bus':
            requireRole(['admin', 'supervisor']);
            handleAddBus($conn);
            break;
            
        case 'update_bus':
            requireRole(['admin', 'supervisor']);
            handleUpdateBus($conn);
            break;
            
        case 'transfer_bus':
            requireRole(['admin', 'supervisor']);
            handleTransferBus($conn);
            break;
            
        case 'scrap_bus':
            requireRole(['admin', 'supervisor']);
            handleScrapBus($conn);
            break;
            
        case 'restore_bus':
            requireRole(['admin', 'supervisor']);
            handleRestoreBus($conn);
            break;
            
        case 'get_scrapped_buses':
            requireRole(['admin', 'supervisor']);
            handleGetScrappedBuses($conn);
            break;
            
        case 'bulk_import_scrap':
            requireRole(['admin']);
            handleBulkImportScrap($conn);
            break;
            
        // ============ DOCK POSITION ============
        case 'get_dock_entries':
            requireAuth();
            handleGetDockEntries($conn);
            break;
            
        case 'get_dock_entry':
            requireAuth();
            handleGetDockEntry($conn);
            break;
            
        case 'add_dock_entry':
            requireRole(['admin', 'supervisor', 'operator']);
            handleAddDockEntry($conn);
            break;
            
        case 'update_dock_entry':
            requireRole(['admin', 'supervisor', 'workshopincharge']);
            handleUpdateDockEntry($conn);
            break;
            
        case 'release_dock_entry':
            requireRole(['admin', 'supervisor', 'workshopincharge', 'operator']);
            handleReleaseDockEntry($conn);
            break;
            
        case 'approve_dock_entry':
            requireRole(['admin', 'supervisor', 'workshopincharge']);
            handleApproveDockEntry($conn);
            break;
            
        case 'reject_dock_entry':
            requireRole(['admin', 'supervisor', 'workshopincharge']);
            handleRejectDockEntry($conn);
            break;
            
        case 'delete_dock_entry':
            requireRole(['admin']);
            handleDeleteDockEntry($conn);
            break;
            
        // ============ DOCK CHANGE REQUESTS ============
        case 'request_dock_change':
            requireRole(['admin', 'supervisor', 'operator']);
            handleRequestDockChange($conn);
            break;
            
        case 'approve_dock_change':
            requireRole(['admin', 'supervisor', 'workshopincharge']);
            handleApproveDockChange($conn);
            break;
            
        case 'reject_dock_change':
            requireRole(['admin', 'supervisor', 'workshopincharge']);
            handleRejectDockChange($conn);
            break;
            
        case 'get_dock_change_requests':
            requireRole(['admin', 'supervisor', 'workshopincharge']);
            handleGetDockChangeRequests($conn);
            break;
            
        case 'get_change_request_history':
            requireAuth();
            handleGetChangeRequestHistory($conn);
            break;
            
        // ============ CLAIMS ============
        case 'get_claims':
            requireAuth();
            handleGetClaims($conn);
            break;
            
        case 'get_claim':
            requireAuth();
            handleGetClaim($conn);
            break;
            
        case 'add_claim':
            requireRole(['admin', 'supervisor', 'operator']);
            handleAddClaim($conn);
            break;
            
        case 'update_claim':
            requireRole(['admin', 'supervisor', 'operator']);
            handleUpdateClaim($conn);
            break;
            
        case 'delete_claim':
            requireRole(['admin', 'supervisor']);
            handleDeleteClaim($conn);
            break;
            
        case 'upload_claim_document':
            requireRole(['admin', 'supervisor', 'operator']);
            handleUploadClaimDocument($conn);
            break;
            
        case 'get_claim_documents':
            requireAuth();
            handleGetClaimDocuments($conn);
            break;
            
        case 'get_claim_audit_trail':
            requireRole(['admin', 'supervisor']);
            handleGetClaimAuditTrail($conn);
            break;
            
        // ============ ACTIVITY LOG ============
        case 'get_activity_log':
            requireAuth();
            handleGetActivityLog($conn);
            break;
            
        case 'clear_activity_log':
            requireRole(['admin']);
            handleClearActivityLog($conn);
            break;
            
        // ============ STATISTICS & ANALYTICS ============
        case 'get_dashboard_stats':
            requireAuth();
            handleGetDashboardStats($conn);
            break;
            
        case 'get_depot_analytics':
            requireRole(['admin', 'supervisor']);
            handleGetDepotAnalytics($conn);
            break;
            
        case 'get_driver_analytics':
            requireRole(['admin', 'supervisor']);
            handleGetDriverAnalytics($conn);
            break;
            
        // ============ SYNC ============
        case 'sync_status':
            handleSyncStatus($conn);
            break;
            
        case 'sync_push':
            requireAuth();
            handleSyncPush($conn);
            break;
            
        case 'sync_pull':
            requireAuth();
            handleSyncPull($conn);
            break;
            
        // ============ BACKUP ============
        case 'create_backup':
            requireRole(['admin']);
            handleCreateBackup($conn);
            break;
            
        case 'get_backups':
            requireRole(['admin']);
            handleGetBackups($conn);
            break;
            
        case 'restore_backup':
            requireRole(['admin']);
            handleRestoreBackup($conn);
            break;
            
        case 'delete_backup':
            requireRole(['admin']);
            handleDeleteBackup($conn);
            break;
            
        // ============ HEALTH CHECK ============
        case 'health_check':
            handleHealthCheck($conn);
            break;
            
        default:
            jsonResponse(false, null, 'Invalid action: ' . $action, 400);
    }
} catch (Exception $e) {
    logError("API Error", ['action' => $action, 'error' => $e->getMessage()]);
    jsonResponse(false, null, 'Server error: ' . $e->getMessage(), 500);
}