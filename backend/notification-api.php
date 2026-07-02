<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once 'db.php';

$action = $_GET['action'] ?? $_POST['action'] ?? '';

switch($action) {
    case 'get_notifications':
        getNotifications($conn);
        break;
    case 'mark_read':
        markNotificationRead($conn);
        break;
    case 'send_email':
        sendEmailNotification($conn);
        break;
    default:
        echo json_encode(['success' => false, 'error' => 'Invalid action']);
}

function getNotifications($conn) {
    $userId = $_GET['user_id'] ?? 0;
    $limit = intval($_GET['limit'] ?? 50);
    
    $stmt = $conn->prepare("SELECT * FROM notifications WHERE user_id = ? OR user_id = 0 ORDER BY created_at DESC LIMIT ?");
    $stmt->execute([$userId, $limit]);
    $notifications = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    echo json_encode($notifications);
}

function markNotificationRead($conn) {
    $input = json_decode(file_get_contents('php://input'), true);
    $notificationId = $input['notification_id'] ?? 0;
    
    $stmt = $conn->prepare("UPDATE notifications SET is_read = 1 WHERE id = ?");
    $stmt->execute([$notificationId]);
    
    echo json_encode(['success' => true]);
}

function sendEmailNotification($conn) {
    $input = json_decode(file_get_contents('php://input'), true);
    $to = $input['to'] ?? '';
    $subject = $input['subject'] ?? '';
    $body = $input['body'] ?? '';
    
    // Log email attempt
    $stmt = $conn->prepare("INSERT INTO email_log (recipient, subject, body, sent_at) VALUES (?, ?, ?, NOW())");
    $stmt->execute([$to, $subject, $body]);
    
    // In production, integrate with actual email service
    echo json_encode(['success' => true, 'message' => 'Email notification logged']);
}
?>