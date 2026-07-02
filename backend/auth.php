<?php
// ============================================================
// AUTHENTICATION MODULE
// ============================================================

function handleLogin($conn) {
    $input = json_decode(file_get_contents('php://input'), true);
    $username = sanitizeInput($input['username'] ?? '');
    $password = $input['password'] ?? '';
    
    // Rate limiting
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    $stmt = $conn->prepare("
        SELECT COUNT(*) FROM login_attempts 
        WHERE ip_address = ? AND success = FALSE 
        AND attempt_time > DATE_SUB(NOW(), INTERVAL 15 MINUTE)
    ");
    $stmt->execute([$ip]);
    $attempts = $stmt->fetchColumn();
    
    if ($attempts >= MAX_LOGIN_ATTEMPTS) {
        jsonResponse(false, null, 'Too many login attempts. Please try again later.', 429);
        return;
    }
    
    // Get user
    $stmt = $conn->prepare("
        SELECT id, username, full_name, email, role, depot, workshop, status, 
               password_hash, locked_until, login_attempts 
        FROM users WHERE username = ?
    ");
    $stmt->execute([$username]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if (!$user) {
        // Log failed attempt
        $stmt = $conn->prepare("INSERT INTO login_attempts (ip_address, username, success) VALUES (?, ?, FALSE)");
        $stmt->execute([$ip, $username]);
        jsonResponse(false, null, 'Invalid credentials', 401);
        return;
    }
    
    // Check if account is locked
    if ($user['locked_until'] && strtotime($user['locked_until']) > time()) {
        jsonResponse(false, null, 'Account locked. Try again later.', 403);
        return;
    }
    
    // Verify password
    if (!password_verify($password . PASSWORD_PEPPER, $user['password_hash'])) {
        // Update login attempts
        $stmt = $conn->prepare("UPDATE users SET login_attempts = login_attempts + 1 WHERE id = ?");
        $stmt->execute([$user['id']]);
        
        // Lock account if too many attempts        if ($user['login_attempts'] + 1 >= MAX_LOGIN_ATTEMPTS) {
            $stmt = $conn->prepare("UPDATE users SET locked_until = DATE_ADD(NOW(), INTERVAL LOCKOUT_TIME MINUTE) WHERE id = ?");
            $stmt->execute([$user['id']]);
        }
        
        $stmt = $conn->prepare("INSERT INTO login_attempts (ip_address, username, success) VALUES (?, ?, FALSE)");
        $stmt->execute([$ip, $username]);
        jsonResponse(false, null, 'Invalid credentials', 401);
        return;
    }
    
    // Check if account is active
    if ($user['status'] !== 'active') {
        jsonResponse(false, null, 'Account is not active. Please contact administrator.', 403);
        return;
    }
    
    // Clear login attempts
    $stmt = $conn->prepare("
        UPDATE users SET login_attempts = 0, locked_until = NULL, last_login = NOW() 
        WHERE id = ?
    ");
    $stmt->execute([$user['id']]);
    
    $stmt = $conn->prepare("DELETE FROM login_attempts WHERE ip_address = ? AND success = FALSE");
    $stmt->execute([$ip]);
    
    // Create session
    $session_id = bin2hex(random_bytes(32));
    $user_agent = $_SERVER['HTTP_USER_AGENT'] ?? '';
    
    $stmt = $conn->prepare("
        INSERT INTO user_sessions (user_id, session_id, ip_address, user_agent) 
        VALUES (?, ?, ?, ?)
    ");
    $stmt->execute([$user['id'], $session_id, $ip, $user_agent]);
    
    // Set session cookie
    setcookie('auth_token', $session_id, [
        'expires' => time() + SESSION_LIFETIME,
        'path' => '/',
        'domain' => '',
        'secure' => true,
        'httponly' => true,
        'samesite' => 'Strict'
    ]);
    
    // Generate CSRF token
    $csrf_token = bin2hex(random_bytes(32));
    $_SESSION[CSRF_TOKEN_KEY] = $csrf_token;
    
    // Log activity
    logActivity($conn, $user['id'], $user['username'], 'LOGIN', 'User logged in successfully');
    
    jsonResponse(true, [
        'user' => [
            'id' => $user['id'],
            'username' => $user['username'],
            'fullName' => $user['full_name'],
            'email' => $user['email'],
            'role' => $user['role'],
            'depot' => $user['depot'],
            'workshop' => $user['workshop']
        ],
        'csrf_token' => $csrf_token
    ]);
}

function handleCheckSession($conn) {
    $session_id = $_COOKIE['auth_token'] ?? '';
    
    if (!$session_id) {
        jsonResponse(false, null, 'No session', 401);
        return;
    }
    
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
        return;
    }
    
    // Update last activity
    $stmt = $conn->prepare("UPDATE user_sessions SET last_activity = NOW() WHERE session_id = ?");
    $stmt->execute([$session_id]);
    
    jsonResponse(true, [
        'user' => [
            'id' => $session['user_id'],
            'username' => $session['username'],
            'fullName' => $session['full_name'],
            'role' => $session['role'],
            'depot' => $session['depot'],
            'workshop' => $session['workshop']
        ]
    ]);
}

function handleLogout($conn) {
    $session_id = $_COOKIE['auth_token'] ?? '';
    
    if ($session_id) {
        $stmt = $conn->prepare("UPDATE user_sessions SET is_active = FALSE WHERE session_id = ?");
        $stmt->execute([$session_id]);
        
        setcookie('auth_token', '', [
            'expires' => time() - 3600,
            'path' => '/',
            'secure' => true,
            'httponly' => true,
            'samesite' => 'Strict'
        ]);
    }
    
    session_destroy();
    jsonResponse(true, ['message' => 'Logged out successfully']);
}

function handleChangePassword($conn) {
    requireAuth();
    
    $input = json_decode(file_get_contents('php://input'), true);
    $old_password = $input['old_password'] ?? '';
    $new_password = $input['new_password'] ?? '';
    
    $user_id = $_SESSION['user_id'];
    
    $stmt = $conn->prepare("SELECT password_hash FROM users WHERE id = ?");
    $stmt->execute([$user_id]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if (!password_verify($old_password . PASSWORD_PEPPER, $user['password_hash'])) {
        jsonResponse(false, null, 'Current password is incorrect', 401);
        return;
    }
    
    if (strlen($new_password) < 8) {
        jsonResponse(false, null, 'Password must be at least 8 characters', 400);
        return;
    }
    
    if (!preg_match('/[A-Z]/', $new_password) || 
        !preg_match('/[a-z]/', $new_password) || 
        !preg_match('/[0-9]/', $new_password)) {
        jsonResponse(false, null, 'Password must contain uppercase, lowercase and numbers', 400);
        return;
    }
    
    $hash = password_hash($new_password . PASSWORD_PEPPER, PASSWORD_BCRYPT);
    
    $stmt = $conn->prepare("
        UPDATE users SET password_hash = ?, password_changed_at = NOW() 
        WHERE id = ?
    ");
    $stmt->execute([$hash, $user_id]);
    
    logActivity($conn, $user_id, $_SESSION['username'], 'PASSWORD_CHANGE', 'Password changed successfully');
    jsonResponse(true, ['message' => 'Password changed successfully']);
}