-- Dock Position Management Tables

-- Main Dock Entries Table
CREATE TABLE IF NOT EXISTS dock_entries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bus_no VARCHAR(50) NOT NULL,
    bus_make_type VARCHAR(100),
    bus_class VARCHAR(100),
    bus_depot VARCHAR(100),
    bus_workshop VARCHAR(100),
    reason_for_dock VARCHAR(100) NOT NULL,
    date_of_dock DATE NOT NULL,
    proposed_release_date DATE NOT NULL,
    actual_release_date DATE NULL,
    status ENUM('Docked', 'Released', 'Pending Approval', 'Rejected') DEFAULT 'Pending Approval',
    remarks TEXT,
    created_by VARCHAR(50) NOT NULL,
    created_by_role VARCHAR(20) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by VARCHAR(50) NULL,
    updated_at TIMESTAMP NULL ON UPDATE CURRENT_TIMESTAMP,
    approved_by VARCHAR(50) NULL,
    approved_at TIMESTAMP NULL,
    released_by VARCHAR(50) NULL,
    released_at TIMESTAMP NULL,
    INDEX idx_bus_no (bus_no),
    INDEX idx_status (status),
    INDEX idx_date_of_dock (date_of_dock),
    INDEX idx_proposed_release_date (proposed_release_date),
    FOREIGN KEY (bus_no) REFERENCES fleet_data(bus_no) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dock Approval History Table
CREATE TABLE IF NOT EXISTS dock_approval_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dock_entry_id INT NOT NULL,
    action VARCHAR(50) NOT NULL,
    previous_value VARCHAR(255),
    new_value VARCHAR(255),
    changed_by VARCHAR(50) NOT NULL,
    changed_by_role VARCHAR(20) NOT NULL,
    reason TEXT,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_dock_entry_id (dock_entry_id),
    FOREIGN KEY (dock_entry_id) REFERENCES dock_entries(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Insert sample reason codes if needed (optional)
INSERT INTO dock_reasons (reason_code, reason_name, category) VALUES
('ACCIDENT', 'ACCIDENT', 'Emergency'),
('AIR_SYSTEM', 'AIR SYSTEM/DOOR RELATED', 'Mechanical'),
('ALTERATION', 'ALTERATION', 'Modification'),
('BODY_GLASS', 'BODY GLASS RELATED', 'Body'),
('BODY_REPAIRS', 'BODY REPAIRS', 'Body'),
('BRAKE', 'BRAKE RELATED', 'Mechanical'),
('BTC', 'BTC/REFURBISHMENT', 'Refurbishment'),
('CF', 'CF', 'Other'),
('CLASS_CONVERSION', 'CLASS CONVERSION', 'Modification'),
('CLUTCH', 'CLUTCH', 'Mechanical'),
('CROWN', 'CROWN', 'Mechanical'),
('DDU', 'DDU/QRV/RG2 VALVE', 'Electrical'),
('ELECTRICAL', 'ELECTRICAL RELATED', 'Electrical'),
('ENGINE', 'ENGINE', 'Engine'),
('FIP', 'FIP', 'Engine'),
('FRONT_AXLE', 'FRONT AXLE/I BEAM', 'Mechanical'),
('FUEL_COOLING', 'FUEL AND COOLING SYSTEM RELATED', 'Engine'),
('GEARBOX', 'GEARBOX', 'Mechanical'),
('LOW_PULLING', 'LOW PULLING/OVERHEAT', 'Engine'),
('OIL_LEAK', 'OIL LEAK', 'Engine'),
('PREVENTIVE', 'PREVENTIVE MAINTENANCE', 'Maintenance'),
('PROPELLER_SHAFT', 'PROPELLER SHAFT', 'Mechanical'),
('RADIATOR', 'RADIATOR', 'Engine'),
('RELEASING', 'RELEASING WORK', 'Maintenance'),
('SCRAP', 'SCRAP/PARK', 'Decommission'),
('STARTING', 'STARTING TROUBLE', 'Electrical'),
('STEERING', 'STEERING SYSTEM', 'Mechanical'),
('STORE_SPARES', 'STORE SPARE PARTS', 'Inventory'),
('SUSPENSION', 'SUSPENSION RELATED', 'Mechanical'),
('TYRE', 'TYRE ONLY', 'Maintenance');
-- Drop existing tables if needed (be careful with existing data)
-- DROP TABLE IF EXISTS dock_entries;
-- DROP TABLE IF EXISTS dock_categories;
-- DROP TABLE IF EXISTS dock_requirements_master;

-- Dock Categories Table (for Type of Dock - Admin/Supervisor can add)
CREATE TABLE IF NOT EXISTS dock_categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category_name VARCHAR(100) NOT NULL UNIQUE,
    is_active TINYINT DEFAULT 1,
    created_by VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Insert default categories
INSERT INTO dock_categories (category_name, created_by) VALUES
('Preventive Maintenance', 'system'),
('Breakdown Repair', 'system'),
('Accident Repair', 'system'),
('Overhaul', 'system'),
('Warranty Service', 'system'),
('Modification', 'system'),
('Inspection', 'system'),
('Other', 'system')
ON DUPLICATE KEY UPDATE category_name = category_name;

-- Dock Location Master (for Docked At dropdown)
CREATE TABLE IF NOT EXISTS dock_locations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    location_name VARCHAR(100) NOT NULL UNIQUE,
    location_type ENUM('depot', 'workshop', 'police_custody', 'service_center') DEFAULT 'depot',
    is_active TINYINT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Insert default locations
INSERT INTO dock_locations (location_name, location_type) VALUES
('TVM Depot', 'depot'), ('KLM Depot', 'depot'), ('PTA Depot', 'depot'), ('ERP Depot', 'depot'), ('TSR Depot', 'depot'),
('TVM Workshop', 'workshop'), ('KLM Workshop', 'workshop'), ('PTA Workshop', 'workshop'),
('Police Custody', 'police_custody'), ('Authorized Service Center', 'service_center')
ON DUPLICATE KEY UPDATE location_name = location_name;

-- Requirements Master Table (for auto-suggestions)
CREATE TABLE IF NOT EXISTS dock_requirements_master (
    id INT AUTO_INCREMENT PRIMARY KEY,
    requirement_name VARCHAR(200) NOT NULL,
    category VARCHAR(100),
    is_active TINYINT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Insert default requirements
INSERT INTO dock_requirements_master (requirement_name, category) VALUES
('Engine Oil Change', 'Engine'), ('Oil Filter', 'Engine'), ('Air Filter', 'Engine'),
('Brake Pads', 'Brake'), ('Brake Shoe', 'Brake'), ('Brake Oil', 'Brake'),
('Clutch Plate', 'Clutch'), ('Clutch Cable', 'Clutch'),
('Tyre Replacement', 'Tyre'), ('Tyre Repair', 'Tyre'),
('Battery Replacement', 'Electrical'), ('Alternator Repair', 'Electrical'), ('Starter Motor', 'Electrical'),
('Headlight Assembly', 'Electrical'), ('Tail Light', 'Electrical'),
('Windshield Replacement', 'Body'), ('Side Glass', 'Body'), ('Door Repair', 'Body'),
('AC Gas Refill', 'AC'), ('AC Compressor', 'AC'), ('AC Filter', 'AC'),
('Gearbox Repair', 'Gearbox'), ('Gearbox Oil', 'Gearbox'),
('Radiator Repair', 'Cooling'), ('Coolant', 'Cooling'),
('Suspension Repair', 'Suspension'), ('Shock Absorber', 'Suspension'),
('Steering Repair', 'Steering'), ('Steering Rack', 'Steering'),
('Exhaust System', 'Exhaust'), ('Silencer', 'Exhaust'),
('Seat Repair', 'Interior'), ('Seat Cover', 'Interior'),
('Painting', 'Body'), ('Denting', 'Body'), ('Welding', 'Body');

-- Main Dock Entries Table (Updated)
CREATE TABLE IF NOT EXISTS dock_entries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bus_no VARCHAR(50) NOT NULL,
    bus_make_type VARCHAR(100),
    bus_class VARCHAR(100),
    home_depot VARCHAR(100),
    docked_at_location VARCHAR(100) NOT NULL,
    reason_for_dock VARCHAR(100) NOT NULL,
    type_of_dock VARCHAR(100) NOT NULL,
    requirements TEXT,
    workshop VARCHAR(100),
    date_of_dock DATE NOT NULL,
    proposed_release_date DATE NOT NULL,
    actual_release_date DATE NULL,
    docked_days INT DEFAULT 0,
    status ENUM('Docked', 'Released', 'Pending Approval', 'Rejected') DEFAULT 'Pending Approval',
    created_by VARCHAR(50) NOT NULL,
    created_by_role VARCHAR(20) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approved_by VARCHAR(50) NULL,
    approved_at TIMESTAMP NULL,
    released_by VARCHAR(50) NULL,
    released_at TIMESTAMP NULL,
    updated_by VARCHAR(50) NULL,
    updated_at TIMESTAMP NULL ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_bus_no (bus_no),
    INDEX idx_status (status),
    INDEX idx_home_depot (home_depot),
    INDEX idx_date_of_dock (date_of_dock),
    FOREIGN KEY (bus_no) REFERENCES fleet_data(bus_no) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Dock History Table (for bus-wise history tracking)
CREATE TABLE IF NOT EXISTS dock_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dock_entry_id INT NOT NULL,
    bus_no VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    previous_status VARCHAR(50),
    new_status VARCHAR(50),
    changed_by VARCHAR(50),
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    remarks TEXT,
    INDEX idx_bus_no (bus_no),
    INDEX idx_dock_entry_id (dock_entry_id),
    FOREIGN KEY (dock_entry_id) REFERENCES dock_entries(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;