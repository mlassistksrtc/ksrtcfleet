<?php
// ============================================================
// DATA SYNC MODULE
// ============================================================

function handleSyncStatus($conn) {
    // Check database connection
    try {
        $conn->query("SELECT 1");
        $db_status = 'connected';
    } catch (PDOException $e) {
        $db_status = 'disconnected';
    }
    
    // Count pending sync items
    $stmt = $conn->query("SELECT COUNT(*) FROM sync_queue WHERE synced_at IS NULL");
    $pending = $stmt->fetchColumn();
    
    jsonResponse(true, [
        'db_status' => $db_status,
        'pending_sync' => (int)$pending,
        'server_time' => date('Y-m-d H:i:s'),
        'version' => '3.0.0'
    ]);
}

function handleSyncPush($conn) {
    requireCSRF();
    
    $input = json_decode(file_get_contents('php://input'), true);
    $items = $input['items'] ?? [];
    $batchId = $input['batch_id'] ?? uniqid('sync_');
    
    if (empty($items)) {
        jsonResponse(false, null, 'No items to sync', 400);
        return;
    }
    
    $success = 0;
    $failed = 0;
    $errors = [];
    
    $conn->beginTransaction();
    
    try {
        foreach ($items as $item) {
            $entityType = $item['entity_type'] ?? '';
            $action = $item['action'] ?? '';
            $data = $item['data'] ?? [];
            
            if (empty($entityType) || empty($action)) {
                $failed++;
                $errors[] = 'Missing entity_type or action';
                continue;
            }
            
            try {
                switch ($entityType) {
                    case 'dock_entry':
                        if ($action === 'create') {
                            handleSyncCreateDockEntry($conn, $data);
                        } elseif ($action === 'update') {
                            handleSyncUpdateDockEntry($conn, $data);
                        } elseif ($action === 'delete') {
                            handleSyncDeleteDockEntry($conn, $data);
                        }
                        break;
                        
                    case 'claim':
                        if ($action === 'create') {
                            handleSyncCreateClaim($conn, $data);
                        } elseif ($action === 'update') {
                            handleSyncUpdateClaim($conn, $data);
                        }
                        break;
                        
                    case 'transfer':
                        if ($action === 'create') {
                            handleSyncCreateTransfer($conn, $data);
                        }
                        break;
                        
                    default:
                        $failed++;
                        $errors[] = "Unknown entity type: {$entityType}";
                        continue 2;
                }
                
                $success++;
                
                // Record sync success
                $stmt = $conn->prepare("
                    INSERT INTO sync_queue (entity_type, entity_id, action, data, synced_at) 
                    VALUES (?, ?, ?, ?, NOW())
                ");
                $stmt->execute([
                    $entityType,
                    $item['entity_id'] ?? '',
                    $action,
                    json_encode($data)
                ]);
                
            } catch (Exception $e) {
                $failed++;
                $errors[] = $e->getMessage();
                
                // Record sync failure
                $stmt = $conn->prepare("
                    INSERT INTO sync_queue (entity_type, entity_id, action, data, attempts, error) 
                    VALUES (?, ?, ?, ?, 1, ?)
                ");
                $stmt->execute([
                    $entityType,
                    $item['entity_id'] ?? '',
                    $action,
                    json_encode($data),
                    $e->getMessage()
                ]);
            }
        }
        
        $conn->commit();
        
        jsonResponse(true, [
            'success' => $success,
            'failed' => $failed,
            'errors' => $errors,
            'batch_id' => $batchId
        ]);
        
    } catch (Exception $e) {
        $conn->rollback();
        logError("Sync push failed", ['batch' => $batchId, 'error' => $e->getMessage()]);
        jsonResponse(false, null, 'Sync failed: ' . $e->getMessage(), 500);
    }
}

function handleSyncPull($conn) {
    requireAuth();
    
    $userId = $_SESSION['user_id'];
    $lastSync = $_GET['last_sync'] ?? date('Y-m-d H:i:s', strtotime('-1 day'));
    $entities = $_GET['entities'] ?? 'all';
    
    $result = [];
    
    try {
        // Get updated fleet data
        if ($entities === 'all' || strpos($entities, 'fleet') !== false) {
            $stmt = $conn->prepare("
                SELECT * FROM fleet_data 
                WHERE updated_at > ? OR created_at > ?
                ORDER BY updated_at DESC
            ");
            $stmt->execute([$lastSync, $lastSync]);
            $result['fleet'] = $stmt->fetchAll(PDO::FETCH_ASSOC);
        }
        
        // Get updated dock entries
        if ($entities === 'all' || strpos($entities, 'dock') !== false) {
            $stmt = $conn->prepare("
                SELECT * FROM dock_entries 
                WHERE created_at > ? OR last_modified > ?
                ORDER BY created_at DESC
            ");
            $stmt->execute([$lastSync, $lastSync]);
            $result['dock'] = $stmt->fetchAll(PDO::FETCH_ASSOC);
        }
        
        // Get updated claims
        if ($entities === 'all' || strpos($entities, 'claims') !== false) {
            $stmt = $conn->prepare("
                SELECT * FROM claims 
                WHERE created_at > ? OR modified_at > ?
                ORDER BY created_at DESC
            ");
            $stmt->execute([$lastSync, $lastSync]);
            $result['claims'] = $stmt->fetchAll(PDO::FETCH_ASSOC);
        }
        
        // Get pending change requests
        if ($entities === 'all' || strpos($entities, 'requests') !== false) {
            $stmt = $conn->prepare("
                SELECT * FROM dock_change_requests 
                WHERE status = 'pending'
                ORDER BY requested_at DESC
            ");
            $stmt->execute();
            $result['change_requests'] = $stmt->fetchAll(PDO::FETCH_ASSOC);
        }
        
        // Get notifications for user
        $stmt = $conn->prepare("
            SELECT * FROM notifications 
            WHERE user_id = ? OR user_id IS NULL
            AND is_read = FALSE
            ORDER BY created_at DESC
            LIMIT 50
        ");
        $stmt->execute([$userId]);
        $result['notifications'] = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Get system settings
        $stmt = $conn->query("SELECT setting_key, setting_value FROM dock_settings");
        $settings = [];
        while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
            $settings[$row['setting_key']] = $row['setting_value'];
        }
        $result['settings'] = $settings;
        
        jsonResponse(true, [
            'timestamp' => date('Y-m-d H:i:s'),
            'data' => $result
        ]);
        
    } catch (Exception $e) {
        logError("Sync pull failed", ['error' => $e->getMessage()]);
        jsonResponse(false, null, 'Sync pull failed: ' . $e->getMessage(), 500);
    }
}

// ============================================================
// SYNC HELPER FUNCTIONS
// ============================================================

function handleSyncCreateDockEntry($conn, $data) {
    $stmt = $conn->prepare("
        INSERT INTO dock_entries (
            bus_no, reg_no, bus_make_type, bus_class, original_home_depot, original_home_workshop,
            home_depot, home_workshop, docked_at, dock_reason, type_of_dock, workshop,
            requirements, remarks, date_of_dock, proposed_release_date, status,
            is_home_depot_changed, created_by, created_by_role
        ) VALUES (
            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
        )
    ");
    
    $stmt->execute([
        $data['bus_no'] ?? '',
        $data['reg_no'] ?? '',
        $data['bus_make_type'] ?? '',
        $data['bus_class'] ?? '',
        $data['original_home_depot'] ?? '',
        $data['original_home_workshop'] ?? '',
        $data['home_depot'] ?? '',
        $data['home_workshop'] ?? '',
        $data['docked_at'] ?? '',
        $data['dock_reason'] ?? '',
        $data['type_of_dock'] ?? '',
        $data['workshop'] ?? '',
        $data['requirements'] ?? '',
        $data['remarks'] ?? '',
        $data['date_of_dock'] ?? date('Y-m-d'),
        $data['proposed_release_date'] ?? date('Y-m-d', strtotime('+7 days')),
        $data['status'] ?? 'Docked',
        $data['is_home_depot_changed'] ?? 0,
        $_SESSION['username'] ?? 'system',
        $_SESSION['user_role'] ?? 'viewer'
    ]);
    
    return $conn->lastInsertId();
}

function handleSyncCreateClaim($conn, $data) {
    $stmt = $conn->prepare("
        INSERT INTO claims (
            claim_id, attended_depot, claim_date, accident_place, bus_number,
            registration_number, driver_name, driver_pen_no, insurance_company,
            policy_type, claim_amount, settled_amount, shortfall, surveyor_name,
            surveyor_mobile, intimation_date, workshop_name, settlement_status,
            recovery_status, recovery_amount, priority, remarks, created_by
        ) VALUES (
            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
        )
    ");
    
    $claimId = $data['claim_id'] ?? 'CLM' . date('Y') . str_pad(rand(1, 9999), 4, '0', STR_PAD_LEFT);
    
    $stmt->execute([
        $claimId,
        $data['attended_depot'] ?? $_SESSION['user_depot'] ?? '',
        $data['claim_date'] ?? date('Y-m-d'),
        $data['accident_place'] ?? '',
        $data['bus_number'] ?? '',
        $data['registration_number'] ?? '',
        $data['driver_name'] ?? '',
        $data['driver_pen_no'] ?? '',
        $data['insurance_company'] ?? '',
        $data['policy_type'] ?? 'Comprehensive',
        $data['claim_amount'] ?? 0,
        $data['settled_amount'] ?? 0,
        $data['shortfall'] ?? 0,
        $data['surveyor_name'] ?? '',
        $data['surveyor_mobile'] ?? '',
        $data['intimation_date'] ?? null,
        $data['workshop_name'] ?? '',
        $data['settlement_status'] ?? 'pending',
        $data['recovery_status'] ?? 'none',
        $data['recovery_amount'] ?? 0,
        $data['priority'] ?? 'medium',
        $data['remarks'] ?? '',
        $_SESSION['username'] ?? 'system'
    ]);
    
    return $conn->lastInsertId();
}

function handleSyncCreateTransfer($conn, $data) {
    $stmt = $conn->prepare("
        INSERT INTO transfer_history (
            bus_no, from_depot, to_depot, from_workshop, to_workshop,
            order_no, order_date, transferred_by, remarks
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");
    
    $stmt->execute([
        $data['bus_no'] ?? '',
        $data['from_depot'] ?? '',
        $data['to_depot'] ?? '',
        $data['from_workshop'] ?? '',
        $data['to_workshop'] ?? '',
        $data['order_no'] ?? '',
        $data['order_date'] ?? null,
        $_SESSION['username'] ?? 'system',
        $data['remarks'] ?? ''
    ]);
    
    return $conn->lastInsertId();
}

function handleSyncUpdateDockEntry($conn, $data) {
    $id = $data['id'] ?? 0;
    if (!$id) return;
    
    $fields = [];
    $params = [];
    
    $allowedFields = [
        'bus_no', 'reg_no', 'bus_make_type', 'bus_class', 'home_depot', 'home_workshop',
        'docked_at', 'dock_reason', 'type_of_dock', 'workshop', 'requirements', 'remarks',
        'date_of_dock', 'proposed_release_date', 'status', 'is_home_depot_changed'
    ];
    
    foreach ($allowedFields as $field) {
        if (isset($data[$field])) {
            $fields[] = "$field = ?";
            $params[] = $data[$field];
        }
    }
    
    if (empty($fields)) return;
    
    $params[] = date('Y-m-d H:i:s');
    $params[] = $_SESSION['username'] ?? 'system';
    $params[] = $id;
    
    $sql = "UPDATE dock_entries SET " . implode(', ', $fields) . ", last_modified = ?, last_modified_by = ? WHERE id = ?";
    
    $stmt = $conn->prepare($sql);
    $stmt->execute($params);
}

function handleSyncDeleteDockEntry($conn, $data) {
    $id = $data['id'] ?? 0;
    if (!$id) return;
    
    $stmt = $conn->prepare("DELETE FROM dock_entries WHERE id = ?");
    $stmt->execute([$id]);
}