<?php
// ============================================================
// CONFIGURATION - COMPLETE VERSION
// ============================================================

// ==================== DATABASE CONFIGURATION ====================
define('DB_HOST', 'localhost');
define('DB_NAME', 'ksrtc_fleet');
define('DB_USER', 'your_username');
define('DB_PASS', 'your_password');

// ==================== SECURITY SETTINGS ====================
define('PASSWORD_PEPPER', 'KSRTC_SECURE_PEPPER_2024_V3');
define('CSRF_TOKEN_KEY', 'ksrtc_csrf_token');
define('SESSION_LIFETIME', 7200); // 2 hours
define('MAX_LOGIN_ATTEMPTS', 5);
define('LOCKOUT_TIME', 15); // 15 minutes

// ==================== CORS CONFIGURATION ====================
$allowed_origins = [
    'http://localhost:3000',
    'http://localhost:5500',
    'https://yourdomain.com',
    'null'
];

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, $allowed_origins) || $origin === 'null') {
    header('Access-Control-Allow-Origin: ' . $origin);
}
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-CSRF-Token');
header('Access-Control-Allow-Credentials: true');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

header('Content-Type: application/json');

// ==================== ERROR REPORTING ====================
error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);
ini_set('error_log', __DIR__ . '/logs/error.log');

// ==================== SESSION CONFIGURATION ====================
session_name('KSRTC_SESSION');
session_set_cookie_params([
    'lifetime' => SESSION_LIFETIME,
    'path' => '/',
    'domain' => '',
    'secure' => true,
    'httponly' => true,
    'samesite' => 'Strict'
]);

session_start();

// ==================== TIMEZONE ====================
date_default_timezone_set('Asia/Kolkata');

// ==================== CREATE LOGS DIRECTORY ====================
if (!is_dir(__DIR__ . '/logs')) {
    mkdir(__DIR__ . '/logs', 0755, true);
}

// ==================== HELPER FUNCTIONS ====================
function generateCSRFToken() {
    if (empty($_SESSION[CSRF_TOKEN_KEY])) {
        $_SESSION[CSRF_TOKEN_KEY] = bin2hex(random_bytes(32));
    }
    return $_SESSION[CSRF_TOKEN_KEY];
}

function verifyCSRFToken($token) {
    return isset($_SESSION[CSRF_TOKEN_KEY]) && hash_equals($_SESSION[CSRF_TOKEN_KEY], $token);
}

function hashPassword($password) {
    return password_hash($password . PASSWORD_PEPPER, PASSWORD_BCRYPT, ['cost' => 12]);
}

function verifyPassword($password, $hash) {
    return password_verify($password . PASSWORD_PEPPER, $hash);
}

function sanitizeInput($data, $type = 'string') {
    if ($type === 'int') {
        return filter_var($data, FILTER_VALIDATE_INT);
    } elseif ($type === 'email') {
        return filter_var($data, FILTER_VALIDATE_EMAIL);
    } elseif ($type === 'float') {
        return filter_var($data, FILTER_VALIDATE_FLOAT);
    }
    return htmlspecialchars(strip_tags(trim($data)), ENT_QUOTES, 'UTF-8');
}

function validateDate($date, $format = 'Y-m-d') {
    $d = DateTime::createFromFormat($format, $date);
    return $d && $d->format($format) === $date;
}

function jsonResponse($success, $data = null, $error = null, $statusCode = 200) {
    http_response_code($statusCode);
    echo json_encode([
        'success' => $success,
        'data' => $data,
        'error' => $error,
        'timestamp' => time()
    ]);
    exit();
}

function logError($message, $context = []) {
    $logEntry = date('Y-m-d H:i:s') . ' - ' . $message . ' - ' . json_encode($context) . PHP_EOL;
    error_log($logEntry, 3, __DIR__ . '/logs/error.log');
}

function logActivity($conn, $userId, $username, $action, $details) {
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    $userAgent = $_SERVER['HTTP_USER_AGENT'] ?? '';
    $userRole = $_SESSION['user_role'] ?? '';
    
    $stmt = $conn->prepare("
        INSERT INTO activity_log (user_id, username, user_role, action, details, ip_address, user_agent) 
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ");
    $stmt->execute([$userId, $username, $userRole, $action, $details, $ip, $userAgent]);
}