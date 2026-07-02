<?php
/**
 * Password Migration & Management Script
 * Version: 2.0.0
 * Purpose: Migrate MD5 passwords to bcrypt, manage user accounts, and enforce security policies
 * 
 * Usage: php migrate_passwords.php [options]
 * Options: 
 *   --force         Force migration even if already migrated
 *   --dry-run       Show what would be changed without making changes
 *   --reset-all     Reset all passwords to defaults (use with caution!)
 *   --check-only    Only check password strength without making changes
 *   --add-user      Add a new user (requires --username, --password, --role)
 *   --delete-user   Delete a user (requires --username)
 *   --list-users    List all users with their status
 */

// Security: Only allow CLI execution
if (php_sapi_name() !== 'cli') {
    die("This script can only be run from the command line.\n");
}

// Parse command line arguments
$options = getopt('', ['force', 'dry-run', 'reset-all', 'check-only', 'add-user', 'delete-user', 'list-users', 'username:', 'password:', 'role:', 'help']);
$dryRun = isset($options['dry-run']);
$force = isset($options['force']);
$resetAll = isset($options['reset-all']);
$checkOnly = isset($options['check-only']);
$listUsers = isset($options['list-users']);
$addUser = isset($options['add-user']);
$deleteUser = isset($options['delete-user']);
$help = isset($options['help']);

// Display help
if ($help) {
    showHelp();
    exit(0);
}

// Show help if no arguments provided
if ($argc === 1) {
    showHelp();
    echo "\n⚠ Running in default mode (migrate passwords if needed)...\n\n";
}

require_once 'db.php';

// Color codes for CLI output
class Colors {
    const RED = "\033[31m";
    const GREEN = "\033[32m";
    const YELLOW = "\033[33m";
    const BLUE = "\033[34m";
    const MAGENTA = "\033[35m";
    const CYAN = "\033[36m";
    const WHITE = "\033[37m";
    const RESET = "\033[0m";
    const BOLD = "\033[1m";
}

/**
 * Display help information
 */
function showHelp() {
    echo "\n" . Colors::CYAN . "═══════════════════════════════════════════════════════════════════════" . Colors::RESET . "\n";
    echo Colors::BOLD . "Password Migration & Management Script v2.0" . Colors::RESET . "\n";
    echo Colors::CYAN . "═══════════════════════════════════════════════════════════════════════" . Colors::RESET . "\n\n";
    
    echo "Usage: php " . basename(__FILE__) . " [options]\n\n";
    echo "Options:\n";
    echo "  --force          Force migration even if already migrated\n";
    echo "  --dry-run        Show what would be changed without making changes\n";
    echo "  --reset-all      Reset all passwords to defaults (use with caution!)\n";
    echo "  --check-only     Only check password strength without making changes\n";
    echo "  --list-users     List all users with their status\n";
    echo "  --add-user       Add a new user (requires --username, --password, --role)\n";
    echo "  --delete-user    Delete a user (requires --username)\n";
    echo "  --username USER  Specify username\n";
    echo "  --password PASS  Specify password\n";
    echo "  --role ROLE      Specify role (admin/supervisor/operator/viewer)\n";
    echo "  --help           Show this help message\n\n";
    echo "Examples:\n";
    echo "  php " . basename(__FILE__) . "                     # Normal migration\n";
    echo "  php " . basename(__FILE__) . " --dry-run           # Preview changes\n";
    echo "  php " . basename(__FILE__) . " --list-users        # List all users\n";
    echo "  php " . basename(__FILE__) . " --add-user --username john --password pass123 --role operator\n";
    echo "  php " . basename(__FILE__) . " --reset-all --force # Reset all passwords (dangerous!)\n";
    echo "\n";
}

/**
 * Log message with color
 */
function logMessage($message, $color = Colors::GREEN) {
    echo $color . $message . Colors::RESET . "\n";
}

/**
 * Validate password strength
 */
function validatePasswordStrength($password) {
    $errors = [];
    
    if (strlen($password) < 6) {
        $errors[] = "Password must be at least 6 characters long";
    }
    if (!preg_match('/[A-Z]/', $password)) {
        $errors[] = "Password should contain at least one uppercase letter";
    }
    if (!preg_match('/[a-z]/', $password)) {
        $errors[] = "Password should contain at least one lowercase letter";
    }
    if (!preg_match('/[0-9]/', $password)) {
        $errors[] = "Password should contain at least one number";
    }
    if (preg_match('/\s/', $password)) {
        $errors[] = "Password should not contain spaces";
    }
    
    return $errors;
}

/**
 * Check if password is hashed with MD5
 */
function isMd5Hash($password) {
    return preg_match('/^[a-f0-9]{32}$/', $password) && strlen($password) === 32;
}

/**
 * Check if password is properly hashed with bcrypt
 */
function isBcryptHash($hash) {
    return preg_match('/^\$2[ayb]\$.{56}$/', $hash);
}

/**
 * Get password hash algorithm info
 */
function getHashInfo($hash) {
    if (isMd5Hash($hash)) {
        return "MD5 (Insecure)";
    } elseif (isBcryptHash($hash)) {
        return "bcrypt (Secure)";
    } elseif (strlen($hash) === 60 && substr($hash, 0, 7) === '$2y$10$') {
        return "bcrypt (Standard)";
    } else {
        return "Unknown";
    }
}

/**
 * Display user table
 */
function displayUserTable($users) {
    echo "\n" . str_repeat("─", 110) . "\n";
    printf("%-5s | %-20s | %-25s | %-12s | %-10s | %-15s\n", 
        "ID", "Username", "Full Name", "Role", "Status", "Password Type");
    echo str_repeat("─", 110) . "\n";
    
    foreach ($users as $user) {
        $passwordType = getHashInfo($user['password']);
        $statusColor = $user['status'] === 'active' ? Colors::GREEN : Colors::RED;
        
        printf("%-5d | %-20s | %-25s | %-12s | %s%-10s%s | %-15s\n",
            $user['id'],
            substr($user['username'], 0, 20),
            substr($user['full_name'], 0, 25),
            $user['role'],
            $statusColor,
            $user['status'],
            Colors::RESET,
            $passwordType
        );
    }
    echo str_repeat("─", 110) . "\n";
}

/**
 * Create audit log entry
 */
function createAuditLog($conn, $action, $details, $username = 'system') {
    try {
        $stmt = $conn->prepare("
            INSERT INTO activity_log (username, action, details, ip_address, user_agent, created_at) 
            VALUES (?, ?, ?, ?, ?, NOW())
        ");
        $stmt->execute([
            $username,
            $action,
            $details,
            '127.0.0.1',
            'CLI Migration Script'
        ]);
        return true;
    } catch (Exception $e) {
        return false;
    }
}

/**
 * Main execution
 */
try {
    logMessage("\n🔐 Password Migration & Management Tool", Colors::CYAN);
    logMessage(str_repeat("═", 60), Colors::CYAN);
    
    $db = Database::getInstance();
    $conn = $db->getConnection();
    
    // Check if users table exists
    try {
        $conn->query("SELECT 1 FROM users LIMIT 1");
    } catch (PDOException $e) {
        logMessage("❌ Users table does not exist. Please run setup_database.php first.", Colors::RED);
        exit(1);
    }
    
    // List users option
    if ($listUsers) {
        logMessage("\n📋 User List:", Colors::BLUE);
        $stmt = $conn->query("SELECT id, username, full_name, email, role, status, password, created_date, last_login FROM users ORDER BY id");
        $users = $stmt->fetchAll(PDO::FETCH_ASSOC);
        displayUserTable($users);
        
        echo "\n📊 Summary: " . count($users) . " total users\n";
        echo "   Active: " . count(array_filter($users, function($u) { return $u['status'] === 'active'; })) . "\n";
        echo "   Inactive: " . count(array_filter($users, function($u) { return $u['status'] === 'inactive'; })) . "\n";
        exit(0);
    }
    
    // Add user option
    if ($addUser) {
        $username = $options['username'] ?? null;
        $password = $options['password'] ?? null;
        $role = $options['role'] ?? 'viewer';
        
        if (!$username || !$password) {
            logMessage("❌ --username and --password are required for adding a user", Colors::RED);
            exit(1);
        }
        
        // Validate role
        $validRoles = ['admin', 'supervisor', 'operator', 'viewer'];
        if (!in_array($role, $validRoles)) {
            logMessage("❌ Invalid role. Must be one of: " . implode(', ', $validRoles), Colors::RED);
            exit(1);
        }
        
        // Validate password strength
        $passwordErrors = validatePasswordStrength($password);
        if (!empty($passwordErrors)) {
            logMessage("❌ Password validation failed:", Colors::RED);
            foreach ($passwordErrors as $error) {
                echo "   • $error\n";
            }
            exit(1);
        }
        
        if (!$dryRun) {
            $hashedPassword = password_hash($password, PASSWORD_DEFAULT);
            $stmt = $conn->prepare("INSERT INTO users (username, password, full_name, email, role, status, created_by) VALUES (?, ?, ?, ?, ?, 'active', 'CLI')");
            $stmt->execute([$username, $hashedPassword, $username, $username . '@example.com', $role]);
            
            createAuditLog($conn, 'USER_ADDED', "Added user: $username with role: $role");
            logMessage("✅ User '$username' created successfully!", Colors::GREEN);
        } else {
            logMessage("🔍 DRY RUN: Would create user '$username' with role '$role'", Colors::YELLOW);
        }
        exit(0);
    }
    
    // Delete user option
    if ($deleteUser) {
        $username = $options['username'] ?? null;
        
        if (!$username) {
            logMessage("❌ --username is required for deleting a user", Colors::RED);
            exit(1);
        }
        
        // Prevent deletion of the last admin
        $stmt = $conn->prepare("SELECT COUNT(*) FROM users WHERE role = 'admin' AND status = 'active'");
        $stmt->execute();
        $adminCount = $stmt->fetchColumn();
        
        $stmt = $conn->prepare("SELECT role FROM users WHERE username = ?");
        $stmt->execute([$username]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if ($user && $user['role'] === 'admin' && $adminCount <= 1) {
            logMessage("❌ Cannot delete the last admin user", Colors::RED);
            exit(1);
        }
        
        if (!$dryRun) {
            $stmt = $conn->prepare("UPDATE users SET status = 'inactive' WHERE username = ?");
            $stmt->execute([$username]);
            
            createAuditLog($conn, 'USER_DELETED', "Deactivated user: $username");
            logMessage("✅ User '$username' has been deactivated", Colors::GREEN);
        } else {
            logMessage("🔍 DRY RUN: Would deactivate user '$username'", Colors::YELLOW);
        }
        exit(0);
    }
    
    // Check only option
    if ($checkOnly) {
        logMessage("\n🔍 Checking password security status...", Colors::BLUE);
        
        $stmt = $conn->query("SELECT id, username, password, status FROM users WHERE status = 'active'");
        $users = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        $md5Count = 0;
        $bcryptCount = 0;
        $insecureUsers = [];
        
        foreach ($users as $user) {
            if (isMd5Hash($user['password'])) {
                $md5Count++;
                $insecureUsers[] = $user['username'];
            } elseif (isBcryptHash($user['password'])) {
                $bcryptCount++;
            }
        }
        
        echo "\n📊 Password Security Report:\n";
        echo "   • Total active users: " . count($users) . "\n";
        echo "   • Secure (bcrypt): " . $bcryptCount . "\n";
        echo "   • Insecure (MD5): " . $md5Count . "\n";
        
        if ($md5Count > 0) {
            echo "\n⚠ Insecure users found:\n";
            foreach ($insecureUsers as $username) {
                echo "   • $username\n";
            }
            echo "\n💡 Run without --check-only to migrate passwords\n";
        } else {
            logMessage("\n✅ All users have secure password hashes!", Colors::GREEN);
        }
        exit(0);
    }
    
    // Reset all passwords (dangerous!)
    if ($resetAll) {
        if (!$force) {
            logMessage("\n⚠  WARNING: This will reset ALL user passwords to defaults!", Colors::RED);
            logMessage("   Use --force to confirm this action", Colors::RED);
            exit(1);
        }
        
        logMessage("\n⚠  Resetting all passwords to defaults...", Colors::YELLOW);
        
        $defaultUsers = [
            ['username' => 'admin', 'password' => 'admin123', 'role' => 'admin'],
            ['username' => 'supervisor', 'password' => 'super123', 'role' => 'supervisor'],
            ['username' => 'operator', 'password' => 'oper123', 'role' => 'operator'],
            ['username' => 'viewer', 'password' => 'view123', 'role' => 'viewer']
        ];
        
        if (!$dryRun) {
            $updateStmt = $conn->prepare("UPDATE users SET password = ? WHERE username = ?");
            foreach ($defaultUsers as $user) {
                $hashedPassword = password_hash($user['password'], PASSWORD_DEFAULT);
                $updateStmt->execute([$hashedPassword, $user['username']]);
            }
            
            createAuditLog($conn, 'PASSWORDS_RESET', "All passwords reset to defaults");
            logMessage("✅ All passwords have been reset to defaults", Colors::GREEN);
        } else {
            logMessage("🔍 DRY RUN: Would reset all passwords to defaults", Colors::YELLOW);
        }
        exit(0);
    }
    
    // Normal migration mode
    logMessage("\n📊 Analyzing current password status...", Colors::BLUE);
    
    // Get all users with MD5 passwords or empty passwords
    $stmt = $conn->prepare("
        SELECT id, username, full_name, email, role, status, password 
        FROM users 
        WHERE LENGTH(password) = 32 
        OR password = '' 
        OR password IS NULL
        OR status = 'active'
    ");
    $stmt->execute();
    $usersToMigrate = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    if (empty($usersToMigrate)) {
        logMessage("\n✅ No users need migration. All passwords are already secure!", Colors::GREEN);
        
        // Still show status
        $stmt = $conn->query("SELECT COUNT(*) as total, 
            SUM(CASE WHEN LENGTH(password) = 32 THEN 1 ELSE 0 END) as md5_count,
            SUM(CASE WHEN LENGTH(password) != 32 AND password != '' THEN 1 ELSE 0 END) as secure_count
            FROM users");
        $stats = $stmt->fetch(PDO::FETCH_ASSOC);
        
        echo "\n📊 Current Status:\n";
        echo "   • Total users: {$stats['total']}\n";
        echo "   • Secure passwords: {$stats['secure_count']}\n";
        echo "   • MD5 passwords: {$stats['md5_count']}\n";
        exit(0);
    }
    
    // Display users to migrate
    echo "\n📋 Users requiring migration:\n";
    echo str_repeat("─", 80) . "\n";
    printf("%-5s | %-20s | %-15s | %-10s\n", "ID", "Username", "Role", "Status");
    echo str_repeat("─", 80) . "\n";
    
    foreach ($usersToMigrate as $user) {
        printf("%-5d | %-20s | %-15s | %-10s\n",
            $user['id'],
            substr($user['username'], 0, 20),
            $user['role'],
            $user['status']
        );
    }
    echo str_repeat("─", 80) . "\n";
    
    if ($dryRun) {
        logMessage("\n🔍 DRY RUN MODE - No changes will be made", Colors::YELLOW);
        echo "Would migrate " . count($usersToMigrate) . " user(s) to bcrypt hashes\n";
        exit(0);
    }
    
    // Perform migration
    logMessage("\n🔄 Starting password migration...", Colors::CYAN);
    
    $migrated = 0;
    $failed = 0;
    $errors = [];
    
    $updateStmt = $conn->prepare("UPDATE users SET password = ? WHERE id = ?");
    
    foreach ($usersToMigrate as $user) {
        try {
            // If password is MD5, we need to preserve the original password
            // Since we can't decrypt MD5, we'll set a temporary password
            // In production, users should reset their passwords
            if (isMd5Hash($user['password'])) {
                // Generate random temporary password
                $tempPassword = bin2hex(random_bytes(4));
                $hashedPassword = password_hash($tempPassword, PASSWORD_DEFAULT);
                
                $updateStmt->execute([$hashedPassword, $user['id']]);
                $migrated++;
                
                logMessage("   ✓ Migrated user: {$user['username']} (temporary password set)", Colors::GREEN);
                echo "     ⚠ User must reset password on next login\n";
            } else {
                // Empty or null password - set default
                $defaultPassword = 'changeme' . rand(100, 999);
                $hashedPassword = password_hash($defaultPassword, PASSWORD_DEFAULT);
                $updateStmt->execute([$hashedPassword, $user['id']]);
                $migrated++;
                
                logMessage("   ✓ Set password for: {$user['username']}", Colors::GREEN);
            }
        } catch (Exception $e) {
            $failed++;
            $errors[] = "Failed for {$user['username']}: " . $e->getMessage();
            logMessage("   ✗ Failed for: {$user['username']}", Colors::RED);
        }
    }
    
    // Create audit log
    createAuditLog($conn, 'PASSWORD_MIGRATION', "Migrated $migrated users to bcrypt, $failed failed");
    
    // Display results
    echo "\n" . str_repeat("═", 60) . "\n";
    logMessage("📊 Migration Results:", Colors::CYAN);
    echo "   • Users migrated: " . Colors::GREEN . "$migrated" . Colors::RESET . "\n";
    echo "   • Failed: " . ($failed > 0 ? Colors::RED . "$failed" . Colors::RESET : "$failed") . "\n";
    
    if (!empty($errors)) {
        echo "\n⚠ Errors encountered:\n";
        foreach ($errors as $error) {
            echo "   • $error\n";
        }
    }
    
    // Display final status
    $stmt = $conn->query("SELECT COUNT(*) as total, 
        SUM(CASE WHEN LENGTH(password) = 32 THEN 1 ELSE 0 END) as md5_count
        FROM users");
    $stats = $stmt->fetch(PDO::FETCH_ASSOC);
    
    echo "\n📊 Final Status:\n";
    echo "   • Remaining MD5 passwords: " . ($stats['md5_count'] > 0 ? Colors::RED . $stats['md5_count'] . Colors::RESET : $stats['md5_count']) . "\n";
    
    if ($stats['md5_count'] == 0) {
        logMessage("\n✅ All passwords have been successfully migrated to bcrypt!", Colors::GREEN);
    } else {
        logMessage("\n⚠ Some passwords could not be migrated. Please check the errors above.", Colors::YELLOW);
    }
    
    // Display default credentials for new installations
    echo "\n" . Colors::CYAN . "Default Credentials:" . Colors::RESET . "\n";
    echo "   admin      / admin123      (Administrator - Full Access)\n";
    echo "   supervisor / super123      (Supervisor - Transfer & View)\n";
    echo "   operator   / oper123       (Operator - Edit Fleet)\n";
    echo "   viewer     / view123       (Viewer - Read Only)\n";
    
    echo "\n💡 Security Recommendations:\n";
    echo "   1. Change default passwords immediately\n";
    echo "   2. Enable two-factor authentication (if available)\n";
    echo "   3. Regularly audit user accounts\n";
    echo "   4. Implement password expiration policy\n";
    echo "   5. Use strong passwords (min 8 chars, mix of cases, numbers, symbols)\n";
    
    logMessage("\n✅ Migration completed successfully!\n", Colors::GREEN);
    
} catch (PDOException $e) {
    logMessage("\n❌ Database Error: " . $e->getMessage(), Colors::RED);
    if (isset($e->errorInfo[2])) {
        echo "   Details: " . $e->errorInfo[2] . "\n";
    }
    exit(1);
} catch (Exception $e) {
    logMessage("\n❌ Error: " . $e->getMessage(), Colors::RED);
    exit(1);
}
?>