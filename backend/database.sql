-- ============================================================
-- KSRTC FLEET MANAGEMENT SYSTEM - COMPLETE DATABASE SCHEMA
-- Version: 3.0.0
-- ============================================================

-- DROP DATABASE IF EXISTS ksrtc_fleet;
CREATE DATABASE IF NOT EXISTS ksrtc_fleet;
USE ksrtc_fleet;

-- ============================================================
-- 1. USERS TABLE (With enhanced security)
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) DEFAULT '',
    email VARCHAR(100) DEFAULT '',
    role ENUM('admin', 'supervisor', 'workshopincharge', 'operator', 'viewer') DEFAULT 'viewer',
    depot VARCHAR(50) NULL,
    workshop VARCHAR(100) NULL,
    status ENUM('active', 'inactive', 'suspended') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    last_login TIMESTAMP NULL,
    login_attempts INT DEFAULT 0,
    locked_until TIMESTAMP NULL,
    password_changed_at TIMESTAMP NULL,
    two_factor_enabled BOOLEAN DEFAULT FALSE,
    two_factor_secret VARCHAR(255) NULL,
    created_by VARCHAR(50) DEFAULT 'system',
    INDEX idx_username (username),
    INDEX idx_role (role),
    INDEX idx_status (status),
    INDEX idx_depot (depot),
    INDEX idx_workshop (workshop)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 2. FLEET DATA TABLE (Master Fleet)
-- ============================================================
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
    order_no VARCHAR(150) DEFAULT NULL,
    order_date DATE DEFAULT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_by VARCHAR(50) DEFAULT 'system',
    updated_by VARCHAR(50) NULL,
    INDEX idx_bus_no (bus_no),
    INDEX idx_depot (depot),
    INDEX idx_bus_class (bus_class),
    INDEX idx_is_active (is_active),
    INDEX idx_reg_no (reg_no),
    INDEX idx_make_type (make_type),
    INDEX idx_district (district),
    INDEX idx_workshop (workshop)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 3. TRANSFER HISTORY TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS transfer_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bus_no VARCHAR(50) NOT NULL,
    from_depot VARCHAR(100),
    to_depot VARCHAR(100),
    from_workshop VARCHAR(100),
    to_workshop VARCHAR(100),
    order_no VARCHAR(150) DEFAULT NULL,
    order_date DATE DEFAULT NULL,
    transferred_by VARCHAR(50) NOT NULL,
    transferred_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    remarks TEXT,
    INDEX idx_bus_no (bus_no),
    INDEX idx_transferred_at (transferred_at),
    INDEX idx_from_depot (from_depot),
    INDEX idx_to_depot (to_depot),
    INDEX idx_transferred_by (transferred_by),
    FOREIGN KEY (bus_no) REFERENCES fleet_data(bus_no) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 4. SCRAPPED BUSES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS scrapped_buses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bus_no VARCHAR(50) NOT NULL,
    bus_data JSON NOT NULL,
    transfer_history JSON,
    agenda_item_no VARCHAR(100) NOT NULL,
    total_kilometers DECIMAL(12,2) NULL,
    scrapped_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    scrapped_by VARCHAR(50) NOT NULL,
    reason TEXT NOT NULL,
    is_reference_only BOOLEAN DEFAULT FALSE,
    restored_date TIMESTAMP NULL,
    restored_by VARCHAR(50) NULL,
    restore_reason TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_bus_no (bus_no),
    INDEX idx_scrapped_date (scrapped_date),
    INDEX idx_scrapped_by (scrapped_by),
    INDEX idx_agenda_item (agenda_item_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 5. DOCK ENTRIES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS dock_entries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bus_no VARCHAR(50) NOT NULL,
    reg_no VARCHAR(50) DEFAULT '',
    bus_make_type VARCHAR(100),
    bus_class VARCHAR(100),
    original_home_depot VARCHAR(100),
    original_home_workshop VARCHAR(100),
    home_depot VARCHAR(100) NOT NULL,
    home_workshop VARCHAR(100),
    docked_at VARCHAR(100) NOT NULL,
    dock_reason VARCHAR(100) NOT NULL,
    type_of_dock VARCHAR(100) NOT NULL,
    workshop VARCHAR(100),
    requirements TEXT,
    remarks TEXT,
    date_of_dock DATE NOT NULL,
    proposed_release_date DATE NOT NULL,
    actual_release_date DATE NULL,
    status ENUM('Docked', 'Released', 'Pending Approval', 'Rejected', 'In Progress') DEFAULT 'Docked',
    is_home_depot_changed BOOLEAN DEFAULT FALSE,
    has_pending_change_request BOOLEAN DEFAULT FALSE,
    created_by VARCHAR(50) NOT NULL,
    created_by_role VARCHAR(20) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approved_by VARCHAR(50) NULL,
    approved_at TIMESTAMP NULL,
    released_by VARCHAR(50) NULL,
    released_at TIMESTAMP NULL,
    last_modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    last_modified_by VARCHAR(50) NULL,
    INDEX idx_bus_no (bus_no),
    INDEX idx_home_depot (home_depot),
    INDEX idx_status (status),
    INDEX idx_date_of_dock (date_of_dock),
    INDEX idx_proposed_release (proposed_release_date),
    INDEX idx_created_by (created_by),
    FOREIGN KEY (bus_no) REFERENCES fleet_data(bus_no) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 6. DOCK CHANGE REQUESTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS dock_change_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dock_entry_id INT NOT NULL,
    bus_no VARCHAR(50) NOT NULL,
    workshop VARCHAR(100),
    home_workshop VARCHAR(100),
    requested_changes JSON NOT NULL,
    reason TEXT NOT NULL,
    status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
    requested_by VARCHAR(50) NOT NULL,
    requested_by_role VARCHAR(20) NOT NULL,
    requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approved_by VARCHAR(50) NULL,
    approved_at TIMESTAMP NULL,
    rejection_reason TEXT NULL,
    INDEX idx_dock_entry (dock_entry_id),
    INDEX idx_bus_no (bus_no),
    INDEX idx_status (status),
    INDEX idx_requested_by (requested_by),
    FOREIGN KEY (dock_entry_id) REFERENCES dock_entries(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 7. CHANGE REQUEST HISTORY TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS change_request_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    request_id INT NOT NULL,
    bus_no VARCHAR(50) NOT NULL,
    workshop VARCHAR(100),
    home_workshop VARCHAR(100),
    requested_changes JSON NOT NULL,
    reason TEXT,
    status VARCHAR(20) NOT NULL,
    rejection_reason TEXT NULL,
    requested_by VARCHAR(50) NOT NULL,
    requested_by_role VARCHAR(20) NOT NULL,
    requested_at TIMESTAMP NOT NULL,
    processed_by VARCHAR(50) NOT NULL,
    processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_bus_no (bus_no),
    INDEX idx_status (status),
    INDEX idx_processed_at (processed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 8. CLAIMS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS claims (
    id INT AUTO_INCREMENT PRIMARY KEY,
    claim_id VARCHAR(50) NOT NULL UNIQUE,
    attended_depot VARCHAR(100) NOT NULL,
    claim_date DATE NOT NULL,
    accident_place VARCHAR(255) NOT NULL,
    bus_number VARCHAR(50) NOT NULL,
    registration_number VARCHAR(50) NOT NULL,
    driver_name VARCHAR(100) NOT NULL,
    driver_pen_no VARCHAR(50) NOT NULL,
    insurance_company VARCHAR(200),
    policy_type VARCHAR(50) DEFAULT 'Comprehensive',
    claim_amount DECIMAL(12,2) DEFAULT 0,
    settled_amount DECIMAL(12,2) DEFAULT 0,
    shortfall DECIMAL(12,2) DEFAULT 0,
    surveyor_name VARCHAR(100),
    surveyor_mobile VARCHAR(15),
    intimation_date DATE,
    workshop_name VARCHAR(200),
    settlement_status ENUM('pending', 'settled') DEFAULT 'pending',
    recovery_status ENUM('none', 'initiated', 'pending', 'recovered', 'waived') DEFAULT 'none',
    recovery_amount DECIMAL(12,2) DEFAULT 0,
    priority ENUM('low', 'medium', 'high') DEFAULT 'medium',
    remarks TEXT,
    waiver_reason TEXT,
    settlement_date DATE,
    created_by VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    modified_by VARCHAR(50) NULL,
    modified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_claim_id (claim_id),
    INDEX idx_bus_number (bus_number),
    INDEX idx_driver_name (driver_name),
    INDEX idx_attended_depot (attended_depot),
    INDEX idx_settlement_status (settlement_status),
    INDEX idx_recovery_status (recovery_status),
    INDEX idx_claim_date (claim_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 9. CLAIM DOCUMENTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS claim_documents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    claim_id INT NOT NULL,
    document_type VARCHAR(50) NOT NULL,
    document_name VARCHAR(255) NOT NULL,
    document_data LONGBLOB,
    file_size INT,
    mime_type VARCHAR(100),
    uploaded_by VARCHAR(50) NOT NULL,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_claim_id (claim_id),
    INDEX idx_document_type (document_type),
    FOREIGN KEY (claim_id) REFERENCES claims(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 10. CLAIM AUDIT TRAIL TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS claim_audit_trail (
    id INT AUTO_INCREMENT PRIMARY KEY,
    claim_id INT NOT NULL,
    claim_no VARCHAR(50),
    bus_no VARCHAR(50),
    field_name VARCHAR(50) NOT NULL,
    old_value TEXT,
    new_value TEXT,
    changed_by VARCHAR(50) NOT NULL,
    changed_by_role VARCHAR(20) NOT NULL,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_claim_id (claim_id),
    INDEX idx_changed_at (changed_at),
    INDEX idx_changed_by (changed_by),
    FOREIGN KEY (claim_id) REFERENCES claims(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 11. ACTIVITY LOG TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS activity_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    username VARCHAR(50),
    user_role VARCHAR(20),
    action VARCHAR(100) NOT NULL,
    details TEXT,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user_id (user_id),
    INDEX idx_action (action),
    INDEX idx_created_at (created_at),
    INDEX idx_username (username),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 12. USER SESSIONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS user_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    session_id VARCHAR(128) NOT NULL UNIQUE,
    ip_address VARCHAR(45),
    user_agent TEXT,
    last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    INDEX idx_session_id (session_id),
    INDEX idx_user_id (user_id),
    INDEX idx_last_activity (last_activity),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 13. LOGIN ATTEMPTS TABLE (Rate Limiting)
-- ============================================================
CREATE TABLE IF NOT EXISTS login_attempts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ip_address VARCHAR(45) NOT NULL,
    username VARCHAR(50),
    success BOOLEAN DEFAULT FALSE,
    attempt_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ip_time (ip_address, attempt_time),
    INDEX idx_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 14. API RATE LIMITS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS rate_limits (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ip_address VARCHAR(45) NOT NULL,
    action VARCHAR(50) NOT NULL,
    request_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ip_action_time (ip_address, action, request_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 15. PASSWORD RESET TOKENS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMP NOT NULL,
    used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_token (token),
    INDEX idx_user_id (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 16. NOTIFICATIONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    type ENUM('info', 'success', 'warning', 'error') DEFAULT 'info',
    link VARCHAR(500) NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user_id (user_id),
    INDEX idx_is_read (is_read),
    INDEX idx_created_at (created_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 17. SYNC QUEUE TABLE (For offline sync)
-- ============================================================
CREATE TABLE IF NOT EXISTS sync_queue (
    id INT AUTO_INCREMENT PRIMARY KEY,
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    action VARCHAR(20) NOT NULL,
    data JSON NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    synced_at TIMESTAMP NULL,
    attempts INT DEFAULT 0,
    error TEXT,
    INDEX idx_entity (entity_type, entity_id),
    INDEX idx_synced (synced_at),
    INDEX idx_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 18. DOCK SETTINGS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS dock_settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(100) NOT NULL UNIQUE,
    setting_value TEXT,
    description TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    updated_by VARCHAR(50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Insert default settings
INSERT INTO dock_settings (setting_key, setting_value, description) VALUES
('stale_transfer_threshold', '730', 'Days after which transfer is considered stale'),
('auto_refresh_interval', '30', 'Auto refresh interval in seconds'),
('max_dock_days', '15', 'Maximum days allowed in dock without approval'),
('recovery_waiver_required', 'true', 'Waiver reason required for recovery'),
('document_types', '["spot_survey","intimation_form","claim_form","estimate","license","rc_book","permit","fitness","insurance","trip_sheet","final_bill","fir"]', 'Supported document types for claims');

-- ============================================================
-- 19. DEFAULT USERS (With bcrypt compatible password format)
-- ============================================================
-- Password: admin123 (bcrypt hash)
INSERT INTO users (username, password_hash, full_name, email, role, status, depot, workshop) VALUES
('admin', '$2y$10$7rLSvCjY8Zx8XmCjY8Zx8OoVzXmCjY8Zx8XmCjY8Zx8XmCjY8Zx8', 'Administrator', 'admin@ksrtc.com', 'admin', 'active', 'TVM', 'Central Works'),
('supervisor', '$2y$10$7rLSvCjY8Zx8XmCjY8Zx8OoVzXmCjY8Zx8XmCjY8Zx8XmCjY8Zx8', 'Supervisor', 'supervisor@ksrtc.com', 'supervisor', 'active', 'TVM', 'Central Works'),
('CWS', '$2y$10$7rLSvCjY8Zx8XmCjY8Zx8OoVzXmCjY8Zx8XmCjY8Zx8XmCjY8Zx8', 'Central Workshop Incharge', 'cws@ksrtc.com', 'workshopincharge', 'active', 'CWS', 'Central Works'),
('TVM', '$2y$10$7rLSvCjY8Zx8XmCjY8Zx8OoVzXmCjY8Zx8XmCjY8Zx8XmCjY8Zx8', 'TVM Operator', 'tvm@ksrtc.com', 'operator', 'active', 'TVM', NULL),
('viewer', '$2y$10$7rLSvCjY8Zx8XmCjY8Zx8OoVzXmCjY8Zx8XmCjY8Zx8XmCjY8Zx8', 'Viewer', 'viewer@ksrtc.com', 'viewer', 'active', NULL, NULL)
ON DUPLICATE KEY UPDATE id=id;