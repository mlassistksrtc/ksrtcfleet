<?php
// ============================================================
// FLEET MANAGEMENT MODULE
// ============================================================

function handleGetFleet($conn) {
    $userId = $_SESSION['user_id'];
    $role = $_SESSION['user_role'];
    $username = $_SESSION['username'];
    
    $sql = "SELECT * FROM fleet_data WHERE is_active = TRUE";
    $params = [];
    
    // Role-based filtering
    if ($role === 'workshopincharge') {
        $workshop = $_SESSION['user_workshop'] ?? '';
        $sql .= " AND workshop = ?";
        $params[] = $workshop;
    } elseif ($role === 'operator') {
        $depot = $_SESSION['user_depot'] ?? '';
        $sql .= " AND depot = ?";
        $params[] = $depot;
    }
    
    $sql .= " ORDER BY bus_no";
    
    $stmt = $conn->prepare($sql);
    $stmt->execute($params);
    $fleet = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    jsonResponse(true, $fleet);
}

function handleAddBus($conn) {
    $input = json_decode(file_get_contents('php://input'), true);
    
    $busNo = sanitizeInput($input['busNo'] ?? '');
    $regNo = sanitizeInput($input['regNo'] ?? '');
    $regDate = $input['regDate'] ?? '';
    $makeType = sanitizeInput($input['makeType'] ?? '');
    $busClass = sanitizeInput($input['busClass'] ?? '');
    $classDetail = sanitizeInput($input['classDetail'] ?? '');
    $depot = sanitizeInput($input['depot'] ?? '');
    $workshop = sanitizeInput($input['workshop'] ?? '');
    $district = sanitizeInput($input['district'] ?? '');
    $engineNo = sanitizeInput($input['engineNo'] ?? '');
    $chassisNo = sanitizeInput($input['chassisNo'] ?? '');
    $orderNo = sanitizeInput($input['orderNo'] ?? '');
    $orderDate = $input['orderDate'] ?? null;
    
    // Validate
    if (empty($busNo) || empty($regNo) || empty($regDate) || empty($makeType) || empty($busClass) || empty($depot)) {
        jsonResponse(false, null, 'Missing required fields', 400);
        return;
    }
    
    // Check duplicate
    $stmt = $conn->prepare("SELECT id FROM fleet_data WHERE bus_no = ? OR reg_no = ?");
    $stmt->execute([$busNo, $regNo]);
    if ($stmt->fetch()) {
        jsonResponse(false, null, 'Bus number or registration number already exists', 409);
        return;
    }
    
    $stmt = $conn->prepare("
        INSERT INTO fleet_data (
            bus_no, reg_no, reg_date, make_type, bus_class, class_detail, depot, workshop, 
            district, engine_no, chassis_no, order_no, order_date, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");
    
    $stmt->execute([
        $busNo, $regNo, $regDate, $makeType, $busClass, $classDetail, $depot, $workshop,
        $district, $engineNo, $chassisNo, $orderNo, $orderDate, $_SESSION['username']
    ]);
    
    logActivity($conn, $_SESSION['user_id'], $_SESSION['username'], 'BUS_ADD', "Added bus: {$busNo}");
    jsonResponse(true, ['message' => 'Bus added successfully']);
}

function handleUpdateBus($conn) {
    requireCSRF();
    
    $input = json_decode(file_get_contents('php://input'), true);
    
    $id = $input['id'] ?? 0;
    $busNo = sanitizeInput($input['busNo'] ?? '');
    $regNo = sanitizeInput($input['regNo'] ?? '');
    $regDate = $input['regDate'] ?? '';
    $makeType = sanitizeInput($input['makeType'] ?? '');
    $busClass = sanitizeInput($input['busClass'] ?? '');
    $classDetail = sanitizeInput($input['classDetail'] ?? '');
    $depot = sanitizeInput($input['depot'] ?? '');
    $workshop = sanitizeInput($input['workshop'] ?? '');
    $district = sanitizeInput($input['district'] ?? '');
    $engineNo = sanitizeInput($input['engineNo'] ?? '');
    $chassisNo = sanitizeInput($input['chassisNo'] ?? '');
    $orderNo = sanitizeInput($input['orderNo'] ?? '');
    $orderDate = $input['orderDate'] ?? null;
    
    if (empty($busNo) || empty($regNo) || empty($regDate) || empty($makeType) || empty($busClass) || empty($depot)) {
        jsonResponse(false, null, 'Missing required fields', 400);
        return;
    }
    
    $stmt = $conn->prepare("
        UPDATE fleet_data SET
            bus_no = ?, reg_no = ?, reg_date = ?, make_type = ?, bus_class = ?, 
            class_detail = ?, depot = ?, workshop = ?, district = ?, engine_no = ?, 
            chassis_no = ?, order_no = ?, order_date = ?, updated_by = ?
        WHERE id = ?
    ");
    
    $stmt->execute([
        $busNo, $regNo, $regDate, $makeType, $busClass, $classDetail, $depot, $workshop,
        $district, $engineNo, $chassisNo, $orderNo, $orderDate, $_SESSION['username'], $id
    ]);
    
    logActivity($conn, $_SESSION['user_id'], $_SESSION['username'], 'BUS_UPDATE', "Updated bus: {$busNo}");
    jsonResponse(true, ['message' => 'Bus updated successfully']);
}

function handleTransferBus($conn) {
    requireCSRF();
    
    $input = json_decode(file_get_contents('php://input'), true);
    
    $busNo = sanitizeInput($input['busNo'] ?? '');
    $fromDepot = sanitizeInput($input['fromDepot'] ?? '');
    $toDepot = sanitizeInput($input['toDepot'] ?? '');
    $fromWorkshop = sanitizeInput($input['fromWorkshop'] ?? '');
    $toWorkshop = sanitizeInput($input['toWorkshop'] ?? '');
    $orderNo = sanitizeInput($input['orderNo'] ?? '');
    $orderDate = $input['orderDate'] ?? null;
    $remarks = sanitizeInput($input['remarks'] ?? '');
    
    if (empty($busNo) || empty($toDepot)) {
        jsonResponse(false, null, 'Missing required fields', 400);
        return;
    }
    
    $conn->beginTransaction();
    
    try {
        // Update fleet data
        $stmt = $conn->prepare("
            UPDATE fleet_data SET depot = ?, workshop = ?, updated_by = ? 
            WHERE bus_no = ?
        ");
        $stmt->execute([$toDepot, $toWorkshop, $_SESSION['username'], $busNo]);
        
        // Log transfer
        $stmt = $conn->prepare("
            INSERT INTO transfer_history (
                bus_no, from_depot, to_depot, from_workshop, to_workshop, 
                order_no, order_date, transferred_by, remarks
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([
            $busNo, $fromDepot, $toDepot, $fromWorkshop, $toWorkshop,
            $orderNo, $orderDate, $_SESSION['username'], $remarks
        ]);
        
        $conn->commit();
        
        logActivity($conn, $_SESSION['user_id'], $_SESSION['username'], 'BUS_TRANSFER', 
            "Bus {$busNo}: {$fromDepot} → {$toDepot}");
        
        jsonResponse(true, ['message' => 'Bus transferred successfully']);
        
    } catch (Exception $e) {
        $conn->rollback();
        logError("Transfer failed", ['bus' => $busNo, 'error' => $e->getMessage()]);
        jsonResponse(false, null, 'Transfer failed: ' . $e->getMessage(), 500);
    }
}

function handleScrapBus($conn) {
    requireCSRF();
    
    $input = json_decode(file_get_contents('php://input'), true);
    
    $busNo = sanitizeInput($input['busNo'] ?? '');
    $reason = sanitizeInput($input['reason'] ?? '');
    $agendaItemNo = sanitizeInput($input['agendaItemNo'] ?? '');
    $totalKilometers = $input['totalKilometers'] ?? null;
    $isReferenceOnly = $input['isReferenceOnly'] ?? false;
    
    if (empty($busNo) || empty($reason) || empty($agendaItemNo)) {
        jsonResponse(false, null, 'Missing required fields', 400);
        return;
    }
    
    $conn->beginTransaction();
    
    try {
        // Get bus data
        $stmt = $conn->prepare("SELECT * FROM fleet_data WHERE bus_no = ? AND is_active = TRUE");
        $stmt->execute([$busNo]);
        $bus = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if (!$bus) {
            jsonResponse(false, null, 'Bus not found or already scrapped', 404);
            return;
        }
        
        if (!$isReferenceOnly) {
            // Get transfer history
            $stmt = $conn->prepare("SELECT * FROM transfer_history WHERE bus_no = ?");
            $stmt->execute([$busNo]);
            $transfers = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            // Add to scrapped buses
            $stmt = $conn->prepare("
                INSERT INTO scrapped_buses (
                    bus_no, bus_data, transfer_history, agenda_item_no, total_kilometers,
                    scrapped_by, reason, is_reference_only
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ");
            $stmt->execute([
                $busNo,
                json_encode($bus),
                json_encode($transfers),
                $agendaItemNo,
                $totalKilometers,
                $_SESSION['username'],
                $reason,
                $isReferenceOnly ? 1 : 0
            ]);
            
            // Remove from active fleet
            $stmt = $conn->prepare("UPDATE fleet_data SET is_active = FALSE WHERE bus_no = ?");
            $stmt->execute([$busNo]);
        }
        
        $conn->commit();
        
        logActivity($conn, $_SESSION['user_id'], $_SESSION['username'], 'BUS_SCRAPPED', 
            "Bus {$busNo} scrapped. Agenda: {$agendaItemNo}" . ($isReferenceOnly ? ' (Reference only)' : ''));
        
        jsonResponse(true, ['message' => 'Bus scrapped successfully']);
        
    } catch (Exception $e) {
        $conn->rollback();
        logError("Scrap failed", ['bus' => $busNo, 'error' => $e->getMessage()]);
        jsonResponse(false, null, 'Scrap failed: ' . $e->getMessage(), 500);
    }
}