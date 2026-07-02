<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once 'db.php';

$action = $_GET['action'] ?? $_POST['action'] ?? '';

switch($action) {
    case 'create_backup':
        createBackup($conn);
        break;
    case 'get_backups':
        getBackups($conn);
        break;
    case 'restore_backup':
        restoreBackup($conn);
        break;
    case 'delete_backup':
        deleteBackup($conn);
        break;
    default:
        echo json_encode(['success' => false, 'error' => 'Invalid action']);
}

function createBackup($conn) {
    $backupId = 'backup_' . date('Ymd_His');
    $backupData = [];
    
    // Get all tables
    $tables = ['fleet_data', 'users', 'transfer_history', 'activity_log', 'dock_entries', 'dock_change_requests', 'dock_approval_history'];
    
    foreach ($tables as $table) {
        $stmt = $conn->query("SELECT * FROM $table");
        $backupData[$table] = $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
    
    $backupFile = [
        'id' => $backupId,
        'created_at' => date('Y-m-d H:i:s'),
        'data' => $backupData,
        'version' => '1.0'
    ];
    
    // Save to file
    $backupDir = '../backups/';
    if (!is_dir($backupDir)) {
        mkdir($backupDir, 0777, true);
    }
    
    file_put_contents($backupDir . $backupId . '.json', json_encode($backupFile));
    
    // Save to database
    $stmt = $conn->prepare("INSERT INTO backups (backup_id, created_at, file_name, size) VALUES (?, ?, ?, ?)");
    $stmt->execute([$backupId, date('Y-m-d H:i:s'), $backupId . '.json', filesize($backupDir . $backupId . '.json')]);
    
    echo json_encode(['success' => true, 'backup_id' => $backupId, 'message' => 'Backup created successfully']);
}

function getBackups($conn) {
    $stmt = $conn->query("SELECT * FROM backups ORDER BY created_at DESC LIMIT 20");
    $backups = $stmt->fetchAll(PDO::FETCH_ASSOC);
    echo json_encode($backups);
}

function restoreBackup($conn) {
    $input = json_decode(file_get_contents('php://input'), true);
    $backupId = $input['backup_id'] ?? '';
    
    $backupDir = '../backups/';
    $backupFile = $backupDir . $backupId . '.json';
    
    if (!file_exists($backupFile)) {
        echo json_encode(['success' => false, 'error' => 'Backup file not found']);
        return;
    }
    
    $backupData = json_decode(file_get_contents($backupFile), true);
    
    try {
        $conn->beginTransaction();
        
        foreach ($backupData['data'] as $table => $rows) {
            // Truncate table
            $conn->exec("TRUNCATE TABLE $table");
            
            // Insert data
            if (!empty($rows)) {
                $columns = array_keys($rows[0]);
                $placeholders = implode(',', array_fill(0, count($columns), '?'));
                $stmt = $conn->prepare("INSERT INTO $table (" . implode(',', $columns) . ") VALUES ($placeholders)");
                
                foreach ($rows as $row) {
                    $stmt->execute(array_values($row));
                }
            }
        }
        
        $conn->commit();
        echo json_encode(['success' => true, 'message' => 'Backup restored successfully']);
    } catch(Exception $e) {
        $conn->rollBack();
        echo json_encode(['success' => false, 'error' => $e->getMessage()]);
    }
}

function deleteBackup($conn) {
    $input = json_decode(file_get_contents('php://input'), true);
    $backupId = $input['backup_id'] ?? '';
    
    $backupDir = '../backups/';
    $backupFile = $backupDir . $backupId . '.json';
    
    if (file_exists($backupFile)) {
        unlink($backupFile);
    }
    
    $stmt = $conn->prepare("DELETE FROM backups WHERE backup_id = ?");
    $stmt->execute([$backupId]);
    
    echo json_encode(['success' => true, 'message' => 'Backup deleted successfully']);
}
?>