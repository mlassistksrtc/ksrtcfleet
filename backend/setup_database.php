<?php
require_once 'db.php';

$sql = "
-- Fleet Data Table
CREATE TABLE IF NOT EXISTS fleet_data (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bus_no VARCHAR(50) NOT NULL UNIQUE,
    reg_no VARCHAR(50) NOT NULL UNIQUE,
    reg_date DATE NOT NULL,
    make_type VARCHAR(100) DEFAULT '',
    bus_class VARCHAR(100) DEFAULT '',
    class_detail VARCHAR(100) DEFAULT '',
    depot VARCHAR(100) DEFAULT '',
    workshop VARCHAR(100) DEFAULT '',
    district VARCHAR(100) DEFAULT '',
    engine_no VARCHAR(100) DEFAULT '',
    chassis_no VARCHAR(100) DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_bus_no (bus_no),
    INDEX idx_depot (depot),
    INDEX idx_bus_class (bus_class)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Users Table
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) DEFAULT '',
    email VARCHAR(100) DEFAULT '',
    role ENUM('admin', 'supervisor', 'operator', 'viewer') DEFAULT 'viewer',
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP NULL,
    created_by VARCHAR(50) DEFAULT 'system',
    INDEX idx_username (username),
    INDEX idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Transfer History Table
CREATE TABLE IF NOT EXISTS transfer_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bus_no VARCHAR(50) NOT NULL,
    from_depot VARCHAR(100),
    to_depot VARCHAR(100),
    from_workshop VARCHAR(100),
    to_workshop VARCHAR(100),
    transferred_by VARCHAR(50),
    transferred_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_bus_no (bus_no),
    INDEX idx_transferred_at (transferred_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Activity Log Table
CREATE TABLE IF NOT EXISTS activity_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    username VARCHAR(50),
    action VARCHAR(100),
    details TEXT,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user_id (user_id),
    INDEX idx_action (action),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
";

try {
    $db = Database::getInstance();
    $conn = $db->getConnection();
    
    // Execute SQL
    $conn->exec($sql);
    
    // Insert default users (password: admin123, super123, oper123, view123)
    $defaultUsers = [
        ['admin', md5('admin123'), 'Administrator', 'admin@keralartc.com', 'admin'],
        ['supervisor', md5('super123'), 'Supervisor', 'supervisor@keralartc.com', 'supervisor'],
        ['operator', md5('oper123'), 'Operator', 'operator@keralartc.com', 'operator'],
        ['viewer', md5('view123'), 'Viewer', 'viewer@keralartc.com', 'viewer']
    ];
    
    $checkStmt = $conn->prepare("SELECT COUNT(*) FROM users WHERE username = ?");
    $insertStmt = $conn->prepare("INSERT INTO users (username, password, full_name, email, role) VALUES (?, ?, ?, ?, ?)");
    
    foreach ($defaultUsers as $user) {
        $checkStmt->execute([$user[0]]);
        if ($checkStmt->fetchColumn() == 0) {
            $insertStmt->execute($user);
        }
    }
    
    echo json_encode(['success' => true, 'message' => 'Database setup completed successfully!']);
    
} catch(PDOException $e) {
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}
?>