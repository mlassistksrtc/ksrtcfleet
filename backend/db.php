<?php
// ============================================================
// DATABASE CLASS - COMPLETE VERSION
// ============================================================

class Database {
    private static $instance = null;
    private $connection;
    private $maxRetries = 3;
    
    private function __construct() {
        $this->connect();
    }
    
    private function connect() {
        try {
            $this->connection = new PDO(
                "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4",
                DB_USER,
                DB_PASS,
                [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false,
                    PDO::ATTR_TIMEOUT => 30
                ]
            );
            
            // Set timezone
            $this->connection->exec("SET time_zone = '+05:30'");
            
        } catch(PDOException $e) {
            logError("Database connection failed", ['error' => $e->getMessage()]);
            jsonResponse(false, null, "Database connection failed. Please try again later.", 503);
        }
    }
    
    public static function getInstance() {
        if (self::$instance === null) {
            self::$instance = new Database();
        }
        return self::$instance;
    }
    
    public function getConnection() {
        return $this->connection;
    }
    
    public function beginTransaction() {
        return $this->connection->beginTransaction();
    }
    
    public function commit() {
        return $this->connection->commit();
    }
    
    public function rollback() {
        return $this->connection->rollBack();
    }
    
    public function executeWithRetry($sql, $params = [], $retryCount = 0) {
        try {
            $stmt = $this->connection->prepare($sql);
            $stmt->execute($params);
            return $stmt;
        } catch (PDOException $e) {
            if ($e->errorInfo[1] === 1213 && $retryCount < $this->maxRetries) {
                usleep(rand(10000, 50000));
                return $this->executeWithRetry($sql, $params, $retryCount + 1);
            }
            throw $e;
        }
    }
    
    public function lastInsertId() {
        return $this->connection->lastInsertId();
    }
    
    public function quote($value) {
        return $this->connection->quote($value);
    }
    
    public function prepare($sql) {
        return $this->connection->prepare($sql);
    }
    
    public function query($sql) {
        return $this->connection->query($sql);
    }
    
    public function exec($sql) {
        return $this->connection->exec($sql);
    }
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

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

function requireAuth() {
    $session_id = $_COOKIE['auth_token'] ?? '';
    
    if (!$session_id) {
        jsonResponse(false, null, 'Authentication required', 401);
        exit();
    }
    
    // Validate session
    $db = Database::getInstance();
    $conn = $db->getConnection();
    
    $stmt = $conn->prepare("
        SELECT s.*, u.username, u.full_name, u.role, u.depot, u.workshop 
        FROM user_sessions s
        JOIN users u ON s.user_id = u.id
        WHERE s.session_id = ? AND s.is_active = TRUE
        AND s.last_activity > DATE_SUB(NOW(), INTERVAL ? SECOND)
    ");
    $stmt->execute([$session_id, SESSION_LIFETIME]);
    $session = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if (!$session) {
        jsonResponse(false, null, 'Session expired', 401);
        exit();
    }
    
    // Update last activity
    $stmt = $conn->prepare("UPDATE user_sessions SET last_activity = NOW() WHERE session_id = ?");
    $stmt->execute([$session_id]);
    
    // Set session variables
    $_SESSION['user_id'] = $session['user_id'];
    $_SESSION['username'] = $session['username'];
    $_SESSION['user_role'] = $session['role'];
    $_SESSION['user_depot'] = $session['depot'];
    $_SESSION['user_workshop'] = $session['workshop'];
    
    return true;
}

function requireRole($roles) {
    requireAuth();
    if (!in_array($_SESSION['user_role'], (array)$roles)) {
        jsonResponse(false, null, 'Insufficient permissions', 403);
        exit();
    }
    return true;
}

function requireCSRF() {
    $headers = getallheaders();
    $token = $headers['X-CSRF-Token'] ?? $_POST['csrf_token'] ?? '';
    if (!verifyCSRFToken($token)) {
        jsonResponse(false, null, 'Invalid CSRF token', 403);
        exit();
    }
    return true;
}