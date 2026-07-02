<?php
// ============================================================
// CLAIMS MANAGEMENT - BACKEND API
// Version: 2.0.0
// ============================================================

require_once 'config.php';
require_once 'db.php';
require_once 'auth.php';

// ============================================================
// CLAIM CRUD OPERATIONS
// ============================================================

/**
 * Get all claims with filtering
 */
function handleGetClaims($conn) {
    $userId = $_SESSION['user_id'];
    $role = $_SESSION['user_role'];
    $username = $_SESSION['username'];
    
    $sql = "SELECT * FROM claims WHERE 1=1";
    $params = [];
    
    // Role-based filtering
    if ($role === 'operator') {
        $sql .= " AND attended_depot = ?";
        $params[] = $username;
    } elseif ($role === 'workshopincharge') {
        $workshop = $_SESSION['user_workshop'] ?? '';
        $sql .= " AND workshop_name = ?";
        $params[] = $workshop;
    }
    
    // Additional filters
    if (isset($_GET['status']) && $_GET['status'] !== 'all') {
        $sql .= " AND settlement_status = ?";
        $params[] = $_GET['status'];
    }
    
    if (isset($_GET['depot']) && $_GET['depot'] !== 'all') {
        $sql .= " AND attended_depot = ?";
        $params[] = $_GET['depot'];
    }
    
    if (isset($_GET['from_date']) && $_GET['from_date']) {
        $sql .= " AND claim_date >= ?";
        $params[] = $_GET['from_date'];
    }
    
    if (isset($_GET['to_date']) && $_GET['to_date']) {
        $sql .= " AND claim_date <= ?";
        $params[] = $_GET['to_date'];
    }
    
    $sql .= " ORDER BY created_at DESC";
    
    $stmt = $conn->prepare($sql);
    $stmt->execute($params);
    $claims = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    // Get documents for each claim
    foreach ($claims as &$claim) {
        $stmt = $conn->prepare("SELECT document_type, document_name, uploaded_at FROM claim_documents WHERE claim_id = ?");
        $stmt->execute([$claim['id']]);
        $claim['documents'] = $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
    
    jsonResponse(true, $claims);
}

/**
 * Get single claim by ID
 */
function handleGetClaim($conn) {
    $claimId = $_GET['claimId'] ?? 0;
    
    $stmt = $conn->prepare("SELECT * FROM claims WHERE id = ?");
    $stmt->execute([$claimId]);
    $claim = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if (!$claim) {
        jsonResponse(false, null, 'Claim not found', 404);
        return;
    }
    
    // Get documents
    $stmt = $conn->prepare("SELECT * FROM claim_documents WHERE claim_id = ?");
    $stmt->execute([$claimId]);
    $claim['documents'] = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    // Get workflow logs
    $stmt = $conn->prepare("SELECT * FROM claim_workflow_log WHERE claim_id = ? ORDER BY performed_at DESC");
    $stmt->execute([$claimId]);
    $claim['workflow_logs'] = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    jsonResponse(true, $claim);
}

/**
 * Add new claim (Step 1)
 */
function handleAddClaim($conn) {
    requireCSRF();
    
    $input = json_decode(file_get_contents('php://input'), true);
    
    $attendedDepot = sanitizeInput($input['attendedDepot'] ?? '');
    $claimDate = $input['claimDate'] ?? '';
    $accidentPlace = sanitizeInput($input['accidentPlace'] ?? '');
    $busNumber = sanitizeInput($input['busNumber'] ?? '');
    $registrationNumber = sanitizeInput($input['registrationNumber'] ?? '');
    $driverName = sanitizeInput($input['driverName'] ?? '');
    $driverPenNo = sanitizeInput($input['driverPenNo'] ?? '');
    $insuranceCompany = sanitizeInput($input['insuranceCompany'] ?? '');
    $policyType = sanitizeInput($input['policyType'] ?? 'Comprehensive');
    $claimAmount = floatval($input['claimAmount'] ?? 0);
    $surveyorName = sanitizeInput($input['surveyorName'] ?? '');
    $surveyorMobile = sanitizeInput($input['surveyorMobile'] ?? '');
    $intimationDate = $input['intimationDate'] ?? null;
    $workshopName = sanitizeInput($input['workshopName'] ?? '');
    $priority = sanitizeInput($input['priority'] ?? 'medium');
    $remarks = sanitizeInput($input['remarks'] ?? '');
    $settlementStatus = 'pending';
    $recoveryStatus = 'none';
    $recoveryAmount = 0;
    
    // Validation
    if (!$attendedDepot || !$claimDate || !$accidentPlace || !$busNumber || !$registrationNumber || !$driverName || !$driverPenNo) {
        jsonResponse(false, null, 'Missing required fields', 400);
        return;
    }
    
    // Generate claim ID
    $year = date('Y');
    $stmt = $conn->prepare("SELECT COUNT(*) FROM claims WHERE claim_id LIKE 'CLM{$year}%'");
    $stmt->execute();
    $count = $stmt->fetchColumn();
    $claimId = 'CLM' . $year . str_pad($count + 1, 4, '0', STR_PAD_LEFT);
    
    $conn->beginTransaction();
    
    try {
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
        
        $shortfall = $claimAmount; // Initially full amount is shortfall
        
        $stmt->execute([
            $claimId, $attendedDepot, $claimDate, $accidentPlace, $busNumber,
            $registrationNumber, $driverName, $driverPenNo, $insuranceCompany,
            $policyType, $claimAmount, 0, $shortfall, $surveyorName,
            $surveyorMobile, $intimationDate, $workshopName, $settlementStatus,
            $recoveryStatus, $recoveryAmount, $priority, $remarks, $_SESSION['username']
        ]);
        
        $insertId = $conn->lastInsertId();
        
        // Add workflow log
        $stmt = $conn->prepare("
            INSERT INTO claim_workflow_log (claim_id, step, status, details, performed_by, performed_by_role) 
            VALUES (?, 'claim_initiation', 'created', ?, ?, ?)
        ");
        $stmt->execute([
            $insertId,
            "Claim created for bus {$busNumber} at {$attendedDepot}",
            $_SESSION['username'],
            $_SESSION['user_role']
        ]);
        
        // Add activity log
        logActivity($conn, $_SESSION['user_id'], $_SESSION['username'], 'CLAIM_CREATED', 
            "Claim {$claimId} created for bus {$busNumber}");
        
        $conn->commit();
        
        jsonResponse(true, [
            'id' => $insertId,
            'claimId' => $claimId,
            'message' => 'Claim created successfully'
        ]);
        
    } catch (Exception $e) {
        $conn->rollback();
        logError("Failed to create claim", ['error' => $e->getMessage()]);
        jsonResponse(false, null, 'Failed to create claim: ' . $e->getMessage(), 500);
    }
}

/**
 * Update claim
 */
function handleUpdateClaim($conn) {
    requireCSRF();
    
    $input = json_decode(file_get_contents('php://input'), true);
    $claimId = $input['id'] ?? 0;
    
    $claim = getClaimById($conn, $claimId);
    if (!$claim) {
        jsonResponse(false, null, 'Claim not found', 404);
        return;
    }
    
    $allowedFields = [
        'attendedDepot' => 'attended_depot',
        'claimDate' => 'claim_date',
        'accidentPlace' => 'accident_place',
        'busNumber' => 'bus_number',
        'registrationNumber' => 'registration_number',
        'driverName' => 'driver_name',
        'driverPenNo' => 'driver_pen_no',
        'insuranceCompany' => 'insurance_company',
        'policyType' => 'policy_type',
        'claimAmount' => 'claim_amount',
        'settledAmount' => 'settled_amount',
        'surveyorName' => 'surveyor_name',
        'surveyorMobile' => 'surveyor_mobile',
        'intimationDate' => 'intimation_date',
        'workshopName' => 'workshop_name',
        'priority' => 'priority',
        'remarks' => 'remarks'
    ];
    
    $updates = [];
    $params = [];
    
    foreach ($allowedFields as $inputKey => $dbField) {
        if (isset($input[$inputKey])) {
            $value = $input[$inputKey];
            if (in_array($dbField, ['claim_amount', 'settled_amount'])) {
                $value = floatval($value);
            }
            $updates[] = "{$dbField} = ?";
            $params[] = $value;
            
            // Track changes for audit
            if ($claim[$dbField] != $value) {
                addAuditTrailRecord($conn, $claimId, $claim['claim_id'], $claim['bus_number'], 
                    $dbField, $claim[$dbField], $value, $_SESSION['username'], $_SESSION['user_role']);
            }
        }
    }
    
    if (empty($updates)) {
        jsonResponse(false, null, 'No changes to update', 400);
        return;
    }
    
    // Recalculate shortfall
    $claimAmount = $input['claimAmount'] ?? $claim['claim_amount'];
    $settledAmount = $input['settledAmount'] ?? $claim['settled_amount'];
    $shortfall = $claimAmount - $settledAmount;
    if ($shortfall < 0) $shortfall = 0;
    $updates[] = "shortfall = ?";
    $params[] = $shortfall;
    
    $params[] = $_SESSION['username'];
    $params[] = $claimId;
    
    $sql = "UPDATE claims SET " . implode(', ', $updates) . ", modified_by = ?, modified_at = NOW() WHERE id = ?";
    
    $conn->beginTransaction();
    
    try {
        $stmt = $conn->prepare($sql);
        $stmt->execute($params);
        
        logActivity($conn, $_SESSION['user_id'], $_SESSION['username'], 'CLAIM_UPDATED', 
            "Claim {$claim['claim_id']} updated");
        
        $conn->commit();
        jsonResponse(true, ['message' => 'Claim updated successfully']);
        
    } catch (Exception $e) {
        $conn->rollback();
        logError("Failed to update claim", ['error' => $e->getMessage()]);
        jsonResponse(false, null, 'Failed to update claim: ' . $e->getMessage(), 500);
    }
}

// ============================================================
// STEP 2: LIABILITY CONFIRMATION
// ============================================================

function handleConfirmLiability($conn) {
    requireCSRF();
    
    $input = json_decode(file_get_contents('php://input'), true);
    $claimId = $input['claimId'] ?? 0;
    $liabilityAmount = floatval($input['liabilityAmount'] ?? 0);
    $liabilityDate = $input['liabilityDate'] ?? date('Y-m-d');
    $certificateData = $input['certificateData'] ?? null;
    
    if ($liabilityAmount <= 0) {
        jsonResponse(false, null, 'Liability amount must be greater than 0', 400);
        return;
    }
    
    $claim = getClaimById($conn, $claimId);
    if (!$claim) {
        jsonResponse(false, null, 'Claim not found', 404);
        return;
    }
    
    if ($claim['settlement_status'] !== 'pending') {
        jsonResponse(false, null, 'Claim is already processed', 400);
        return;
    }
    
    $conn->beginTransaction();
    
    try {
        // Update claim with liability confirmation
        $stmt = $conn->prepare("
            UPDATE claims SET 
                settlement_status = 'liability_confirmed',
                liability_confirmation_amount = ?,
                liability_confirmation_date = ?,
                liability_confirmed_by = ?,
                liability_confirmed_at = NOW(),
                settled_amount = ?,
                shortfall = ?,
                modified_by = ?,
                modified_at = NOW()
            WHERE id = ?
        ");
        
        $shortfall = $claim['claim_amount'] - $liabilityAmount;
        if ($shortfall < 0) $shortfall = 0;
        
        $stmt->execute([
            $liabilityAmount,
            $liabilityDate,
            $_SESSION['username'],
            $liabilityAmount,
            $shortfall,
            $_SESSION['username'],
            $claimId
        ]);
        
        // Store certificate if provided
        if ($certificateData) {
            $stmt = $conn->prepare("
                INSERT INTO claim_documents (claim_id, document_type, document_name, document_data, uploaded_by) 
                VALUES (?, 'liability_certificate', ?, ?, ?)
            ");
            $stmt->execute([
                $claimId,
                $certificateData['name'] ?? 'liability_certificate.pdf',
                $certificateData['data'] ?? '',
                $_SESSION['username']
            ]);
        }
        
        // Add workflow log
        $stmt = $conn->prepare("
            INSERT INTO claim_workflow_log (claim_id, step, status, details, performed_by, performed_by_role) 
            VALUES (?, 'liability_confirmation', 'completed', ?, ?, ?)
        ");
        $stmt->execute([
            $claimId,
            "Liability confirmed for ₹" . number_format($liabilityAmount, 2),
            $_SESSION['username'],
            $_SESSION['user_role']
        ]);
        
        // Add audit trail
        addAuditTrailRecord($conn, $claimId, $claim['claim_id'], $claim['bus_number'],
            'settlement_status', 'pending', 'liability_confirmed', $_SESSION['username'], $_SESSION['user_role']);
        
        logActivity($conn, $_SESSION['user_id'], $_SESSION['username'], 'LIABILITY_CONFIRMED', 
            "Liability confirmed for claim {$claim['claim_id']} - ₹" . number_format($liabilityAmount, 2));
        
        $conn->commit();
        
        jsonResponse(true, [
            'message' => 'Liability confirmed successfully',
            'claimId' => $claim['claim_id']
        ]);
        
    } catch (Exception $e) {
        $conn->rollback();
        logError("Failed to confirm liability", ['error' => $e->getMessage()]);
        jsonResponse(false, null, 'Failed to confirm liability: ' . $e->getMessage(), 500);
    }
}

// ============================================================
// STEP 3: SETTLEMENT CONFIRMATION
// ============================================================

function handleConfirmSettlement($conn) {
    requireCSRF();
    
    $input = json_decode(file_get_contents('php://input'), true);
    $claimId = $input['claimId'] ?? 0;
    $settlementAmount = floatval($input['settlementAmount'] ?? 0);
    $settlementDate = $input['settlementDate'] ?? date('Y-m-d');
    $bankStatementData = $input['bankStatementData'] ?? null;
    $remarks = sanitizeInput($input['remarks'] ?? '');
    
    if ($settlementAmount <= 0) {
        jsonResponse(false, null, 'Settlement amount must be greater than 0', 400);
        return;
    }
    
    $claim = getClaimById($conn, $claimId);
    if (!$claim) {
        jsonResponse(false, null, 'Claim not found', 404);
        return;
    }
    
    if ($claim['settlement_status'] !== 'liability_confirmed') {
        jsonResponse(false, null, 'Liability must be confirmed before settlement', 400);
        return;
    }
    
    $conn->beginTransaction();
    
    try {
        // Update claim with settlement confirmation
        $stmt = $conn->prepare("
            UPDATE claims SET 
                settlement_status = 'settled',
                settled_amount = ?,
                settlement_confirmed_by = ?,
                settlement_confirmed_at = NOW(),
                settlement_date = ?,
                settlement_remarks = ?,
                shortfall = ?,
                modified_by = ?,
                modified_at = NOW()
            WHERE id = ?
        ");
        
        $shortfall = $claim['liability_confirmation_amount'] - $settlementAmount;
        if ($shortfall < 0) $shortfall = 0;
        
        $stmt->execute([
            $settlementAmount,
            $_SESSION['username'],
            $settlementDate,
            $remarks,
            $shortfall,
            $_SESSION['username'],
            $claimId
        ]);
        
        // Store bank statement if provided
        if ($bankStatementData) {
            $stmt = $conn->prepare("
                INSERT INTO claim_documents (claim_id, document_type, document_name, document_data, uploaded_by) 
                VALUES (?, 'bank_statement', ?, ?, ?)
            ");
            $stmt->execute([
                $claimId,
                $bankStatementData['name'] ?? 'bank_statement.pdf',
                $bankStatementData['data'] ?? '',
                $_SESSION['username']
            ]);
        }
        
        // Add workflow log
        $stmt = $conn->prepare("
            INSERT INTO claim_workflow_log (claim_id, step, status, details, performed_by, performed_by_role) 
            VALUES (?, 'settlement_confirmation', 'completed', ?, ?, ?)
        ");
        $stmt->execute([
            $claimId,
            "Settlement confirmed for ₹" . number_format($settlementAmount, 2),
            $_SESSION['username'],
            $_SESSION['user_role']
        ]);
        
        // Add audit trail
        addAuditTrailRecord($conn, $claimId, $claim['claim_id'], $claim['bus_number'],
            'settlement_status', 'liability_confirmed', 'settled', $_SESSION['username'], $_SESSION['user_role']);
        
        logActivity($conn, $_SESSION['user_id'], $_SESSION['username'], 'SETTLEMENT_CONFIRMED', 
            "Settlement confirmed for claim {$claim['claim_id']} - ₹" . number_format($settlementAmount, 2));
        
        $conn->commit();
        
        jsonResponse(true, [
            'message' => 'Settlement confirmed successfully',
            'claimId' => $claim['claim_id']
        ]);
        
    } catch (Exception $e) {
        $conn->rollback();
        logError("Failed to confirm settlement", ['error' => $e->getMessage()]);
        jsonResponse(false, null, 'Failed to confirm settlement: ' . $e->getMessage(), 500);
    }
}

// ============================================================
// RECOVERY UPDATE
// ============================================================

function handleUpdateRecovery($conn) {
    requireCSRF();
    
    $input = json_decode(file_get_contents('php://input'), true);
    $claimId = $input['claimId'] ?? 0;
    $recoveryStatus = sanitizeInput($input['recoveryStatus'] ?? 'none');
    $recoveryAmount = floatval($input['recoveryAmount'] ?? 0);
    $remarks = sanitizeInput($input['remarks'] ?? '');
    
    $claim = getClaimById($conn, $claimId);
    if (!$claim) {
        jsonResponse(false, null, 'Claim not found', 404);
        return;
    }
    
    if ($claim['settlement_status'] !== 'settled') {
        jsonResponse(false, null, 'Claim must be settled before updating recovery', 400);
        return;
    }
    
    $conn->beginTransaction();
    
    try {
        $stmt = $conn->prepare("
            UPDATE claims SET 
                recovery_status = ?,
                recovery_amount = ?,
                recovery_updated_by = ?,
                recovery_updated_at = NOW(),
                remarks = CONCAT(COALESCE(remarks, ''), ?),
                modified_by = ?,
                modified_at = NOW()
            WHERE id = ?
        ");
        
        $remarksText = $remarks ? "\nRecovery update: " . $remarks : '';
        
        $stmt->execute([
            $recoveryStatus,
            $recoveryAmount,
            $_SESSION['username'],
            $remarksText,
            $_SESSION['username'],
            $claimId
        ]);
        
        // Add workflow log
        $stmt = $conn->prepare("
            INSERT INTO claim_workflow_log (claim_id, step, status, details, performed_by, performed_by_role) 
            VALUES (?, 'recovery_update', ?, ?, ?, ?)
        ");
        $stmt->execute([
            $claimId,
            $recoveryStatus,
            "Recovery updated to {$recoveryStatus} - ₹" . number_format($recoveryAmount, 2),
            $_SESSION['username'],
            $_SESSION['user_role']
        ]);
        
        // Add audit trail
        addAuditTrailRecord($conn, $claimId, $claim['claim_id'], $claim['bus_number'],
            'recovery_status', $claim['recovery_status'], $recoveryStatus, $_SESSION['username'], $_SESSION['user_role']);
        
        logActivity($conn, $_SESSION['user_id'], $_SESSION['username'], 'RECOVERY_UPDATED', 
            "Recovery updated for claim {$claim['claim_id']}: {$recoveryStatus} - ₹" . number_format($recoveryAmount, 2));
        
        $conn->commit();
        
        jsonResponse(true, [
            'message' => 'Recovery updated successfully',
            'claimId' => $claim['claim_id']
        ]);
        
    } catch (Exception $e) {
        $conn->rollback();
        logError("Failed to update recovery", ['error' => $e->getMessage()]);
        jsonResponse(false, null, 'Failed to update recovery: ' . $e->getMessage(), 500);
    }
}

// ============================================================
// DOCUMENT OPERATIONS
// ============================================================

function handleUploadClaimDocument($conn) {
    requireCSRF();
    
    $claimId = $_POST['claimId'] ?? 0;
    $documentType = sanitizeInput($_POST['documentType'] ?? '');
    $file = $_FILES['file'] ?? null;
    
    if (!$claimId || !$documentType || !$file || $file['error'] !== UPLOAD_ERR_OK) {
        jsonResponse(false, null, 'Invalid file upload', 400);
        return;
    }
    
    $claim = getClaimById($conn, $claimId);
    if (!$claim) {
        jsonResponse(false, null, 'Claim not found', 404);
        return;
    }
    
    $fileData = file_get_contents($file['tmp_name']);
    $fileName = $file['name'];
    $fileSize = $file['size'];
    $mimeType = $file['type'];
    
    $conn->beginTransaction();
    
    try {
        $stmt = $conn->prepare("
            INSERT INTO claim_documents (claim_id, document_type, document_name, document_data, file_size, mime_type, uploaded_by) 
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([
            $claimId,
            $documentType,
            $fileName,
            $fileData,
            $fileSize,
            $mimeType,
            $_SESSION['username']
        ]);
        
        logActivity($conn, $_SESSION['user_id'], $_SESSION['username'], 'DOCUMENT_UPLOADED', 
            "Document uploaded for claim {$claim['claim_id']}: {$fileName}");
        
        $conn->commit();
        
        jsonResponse(true, [
            'message' => 'Document uploaded successfully',
            'documentId' => $conn->lastInsertId()
        ]);
        
    } catch (Exception $e) {
        $conn->rollback();
        logError("Failed to upload document", ['error' => $e->getMessage()]);
        jsonResponse(false, null, 'Failed to upload document: ' . $e->getMessage(), 500);
    }
}

function handleGetClaimDocuments($conn) {
    $claimId = $_GET['claimId'] ?? 0;
    
    $stmt = $conn->prepare("SELECT * FROM claim_documents WHERE claim_id = ? ORDER BY uploaded_at DESC");
    $stmt->execute([$claimId]);
    $documents = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    jsonResponse(true, $documents);
}

// ============================================================
// WORKFLOW LOGS
// ============================================================

function handleGetWorkflowLogs($conn) {
    $claimId = $_GET['claimId'] ?? 0;
    
    $stmt = $conn->prepare("
        SELECT * FROM claim_workflow_log 
        WHERE claim_id = ? 
        ORDER BY performed_at ASC
    ");
    $stmt->execute([$claimId]);
    $logs = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    jsonResponse(true, $logs);
}

// ============================================================
// AUDIT TRAIL
// ============================================================

function handleGetAuditTrail($conn) {
    $claimId = $_GET['claimId'] ?? 0;
    
    $stmt = $conn->prepare("
        SELECT * FROM claim_audit_trail 
        WHERE claim_id = ? 
        ORDER BY changed_at DESC
    ");
    $stmt->execute([$claimId]);
    $audit = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    jsonResponse(true, $audit);
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

function getClaimById($conn, $claimId) {
    $stmt = $conn->prepare("SELECT * FROM claims WHERE id = ?");
    $stmt->execute([$claimId]);
    return $stmt->fetch(PDO::FETCH_ASSOC);
}

function addAuditTrailRecord($conn, $claimId, $claimNo, $busNo, $fieldName, $oldValue, $newValue, $changedBy, $role) {
    $stmt = $conn->prepare("
        INSERT INTO claim_audit_trail (claim_id, claim_no, bus_no, field_name, old_value, new_value, changed_by, changed_by_role) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $stmt->execute([$claimId, $claimNo, $busNo, $fieldName, $oldValue, $newValue, $changedBy, $role]);
}

// ============================================================
// DELETE CLAIM (Admin Only)
// ============================================================

function handleDeleteClaim($conn) {
    requireRole(['admin', 'supervisor']);
    requireCSRF();
    
    $input = json_decode(file_get_contents('php://input'), true);
    $claimId = $input['claimId'] ?? 0;
    
    $claim = getClaimById($conn, $claimId);
    if (!$claim) {
        jsonResponse(false, null, 'Claim not found', 404);
        return;
    }
    
    $conn->beginTransaction();
    
    try {
        // Delete documents
        $stmt = $conn->prepare("DELETE FROM claim_documents WHERE claim_id = ?");
        $stmt->execute([$claimId]);
        
        // Delete audit trail
        $stmt = $conn->prepare("DELETE FROM claim_audit_trail WHERE claim_id = ?");
        $stmt->execute([$claimId]);
        
        // Delete workflow logs
        $stmt = $conn->prepare("DELETE FROM claim_workflow_log WHERE claim_id = ?");
        $stmt->execute([$claimId]);
        
        // Delete claim
        $stmt = $conn->prepare("DELETE FROM claims WHERE id = ?");
        $stmt->execute([$claimId]);
        
        logActivity($conn, $_SESSION['user_id'], $_SESSION['username'], 'CLAIM_DELETED', 
            "Claim {$claim['claim_id']} deleted");
        
        $conn->commit();
        
        jsonResponse(true, ['message' => 'Claim deleted successfully']);
        
    } catch (Exception $e) {
        $conn->rollback();
        logError("Failed to delete claim", ['error' => $e->getMessage()]);
        jsonResponse(false, null, 'Failed to delete claim: ' . $e->getMessage(), 500);
    }
}

// ============================================================
// ROUTING
// ============================================================

$action = $_GET['action'] ?? $_POST['action'] ?? '';

switch ($action) {
    // CRUD Operations
    case 'get_claims':
        handleGetClaims($conn);
        break;
        
    case 'get_claim':
        handleGetClaim($conn);
        break;
        
    case 'add_claim':
        requireRole(['admin', 'supervisor', 'operator', 'workshopincharge']);
        handleAddClaim($conn);
        break;
        
    case 'update_claim':
        requireRole(['admin', 'supervisor', 'operator', 'workshopincharge']);
        handleUpdateClaim($conn);
        break;
        
    case 'delete_claim':
        handleDeleteClaim($conn);
        break;
        
    // Workflow Actions
    case 'confirm_liability':
        requireRole(['admin', 'supervisor', 'workshopincharge']);
        handleConfirmLiability($conn);
        break;
        
    case 'confirm_settlement':
        requireRole(['admin', 'supervisor']);
        handleConfirmSettlement($conn);
        break;
        
    case 'update_recovery':
        requireRole(['admin', 'supervisor', 'operator', 'workshopincharge']);
        handleUpdateRecovery($conn);
        break;
        
    // Document Operations
    case 'upload_claim_document':
        requireRole(['admin', 'supervisor', 'operator', 'workshopincharge']);
        handleUploadClaimDocument($conn);
        break;
        
    case 'get_claim_documents':
        requireAuth();
        handleGetClaimDocuments($conn);
        break;
        
    // Workflow Logs
    case 'get_workflow_logs':
        requireAuth();
        handleGetWorkflowLogs($conn);
        break;
        
    // Audit Trail
    case 'get_claim_audit_trail':
        requireAuth();
        handleGetAuditTrail($conn);
        break;
        
    default:
        jsonResponse(false, null, 'Invalid action: ' . $action, 400);
}
?>