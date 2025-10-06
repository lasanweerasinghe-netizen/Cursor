-- Train Ticket Management System Database Schema
-- Customer Concern Management Module

CREATE DATABASE IF NOT EXISTS train_management;
USE train_management;

-- Users table for authentication
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    role ENUM('passenger', 'customer_service', 'admin') NOT NULL DEFAULT 'passenger',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Trains table
CREATE TABLE trains (
    id INT PRIMARY KEY AUTO_INCREMENT,
    train_number VARCHAR(20) UNIQUE NOT NULL,
    train_name VARCHAR(100) NOT NULL,
    source_station VARCHAR(100) NOT NULL,
    destination_station VARCHAR(100) NOT NULL,
    departure_time TIME NOT NULL,
    arrival_time TIME NOT NULL,
    journey_duration INT NOT NULL, -- in minutes
    total_seats INT NOT NULL,
    available_seats INT NOT NULL,
    ticket_price DECIMAL(10, 2) NOT NULL,
    status ENUM('active', 'cancelled', 'delayed', 'on_time') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Bookings table
CREATE TABLE bookings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    booking_reference VARCHAR(20) UNIQUE NOT NULL,
    user_id INT NOT NULL,
    train_id INT NOT NULL,
    passenger_name VARCHAR(100) NOT NULL,
    passenger_email VARCHAR(100),
    passenger_phone VARCHAR(20),
    seat_numbers TEXT, -- JSON array of seat numbers
    total_amount DECIMAL(10, 2) NOT NULL,
    booking_status ENUM('confirmed', 'cancelled', 'refunded', 'pending') DEFAULT 'confirmed',
    travel_date DATE NOT NULL,
    payment_status ENUM('paid', 'pending', 'refunded') DEFAULT 'paid',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (train_id) REFERENCES trains(id) ON DELETE RESTRICT
);

-- Customer Concerns table
CREATE TABLE customer_concerns (
    id INT PRIMARY KEY AUTO_INCREMENT,
    concern_id VARCHAR(20) UNIQUE NOT NULL,
    user_id INT NOT NULL,
    booking_id INT NULL, -- Can be null for general inquiries
    concern_type ENUM('booking_issue', 'refund_request', 'train_inquiry', 'complaint', 'feedback', 'other') NOT NULL,
    subject VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    priority ENUM('low', 'medium', 'high', 'urgent') DEFAULT 'medium',
    status ENUM('open', 'in_progress', 'resolved', 'closed', 'escalated') DEFAULT 'open',
    assigned_to INT NULL, -- Customer service executive ID
    resolution TEXT NULL,
    customer_rating INT NULL CHECK (customer_rating BETWEEN 1 AND 5),
    customer_feedback TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL,
    FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
);

-- Concern Messages table for conversation tracking
CREATE TABLE concern_messages (
    id INT PRIMARY KEY AUTO_INCREMENT,
    concern_id INT NOT NULL,
    sender_id INT NOT NULL,
    message TEXT NOT NULL,
    message_type ENUM('customer', 'support', 'system') NOT NULL,
    attachments TEXT NULL, -- JSON array of file paths
    is_internal BOOLEAN DEFAULT FALSE, -- For internal notes
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (concern_id) REFERENCES customer_concerns(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Refunds table
CREATE TABLE refunds (
    id INT PRIMARY KEY AUTO_INCREMENT,
    refund_id VARCHAR(20) UNIQUE NOT NULL,
    booking_id INT NOT NULL,
    concern_id INT NULL,
    requested_by INT NOT NULL,
    processed_by INT NULL,
    refund_amount DECIMAL(10, 2) NOT NULL,
    refund_reason TEXT NOT NULL,
    refund_status ENUM('requested', 'approved', 'rejected', 'processed', 'completed') DEFAULT 'requested',
    processing_fee DECIMAL(10, 2) DEFAULT 0.00,
    final_amount DECIMAL(10, 2) NOT NULL,
    bank_details TEXT NULL, -- JSON for bank information
    transaction_id VARCHAR(100) NULL,
    notes TEXT NULL,
    requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    processed_at TIMESTAMP NULL,
    completed_at TIMESTAMP NULL,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE RESTRICT,
    FOREIGN KEY (concern_id) REFERENCES customer_concerns(id) ON DELETE SET NULL,
    FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (processed_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Train Status Updates table
CREATE TABLE train_status_updates (
    id INT PRIMARY KEY AUTO_INCREMENT,
    train_id INT NOT NULL,
    status_type ENUM('departure', 'arrival', 'delay', 'cancellation', 'platform_change', 'general') NOT NULL,
    current_status VARCHAR(100) NOT NULL,
    delay_minutes INT DEFAULT 0,
    reason TEXT NULL,
    platform_number VARCHAR(10) NULL,
    estimated_time TIME NULL,
    created_by INT NOT NULL, -- Admin or system user
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (train_id) REFERENCES trains(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
);

-- Customer Reviews table
CREATE TABLE customer_reviews (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    booking_id INT NULL,
    train_id INT NOT NULL,
    rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    review_title VARCHAR(200),
    review_text TEXT,
    service_rating INT CHECK (service_rating BETWEEN 1 AND 5),
    cleanliness_rating INT CHECK (cleanliness_rating BETWEEN 1 AND 5),
    punctuality_rating INT CHECK (punctuality_rating BETWEEN 1 AND 5),
    is_verified BOOLEAN DEFAULT FALSE,
    is_published BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL,
    FOREIGN KEY (train_id) REFERENCES trains(id) ON DELETE CASCADE
);

-- Notifications table
CREATE TABLE notifications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    type ENUM('concern_update', 'refund_update', 'train_update', 'booking_update', 'general') NOT NULL,
    related_id INT NULL, -- ID of related record (concern, refund, etc.)
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Insert sample data
INSERT INTO users (username, email, password_hash, full_name, phone, role) VALUES
('admin', 'admin@trainsystem.com', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj6ukK8LFvPW', 'System Administrator', '+1234567890', 'admin'),
('customer_service1', 'cs1@trainsystem.com', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj6ukK8LFvPW', 'John Customer Service', '+1234567891', 'customer_service'),
('passenger1', 'passenger1@email.com', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj6ukK8LFvPW', 'Alice Johnson', '+1234567892', 'passenger'),
('passenger2', 'passenger2@email.com', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj6ukK8LFvPW', 'Bob Smith', '+1234567893', 'passenger');

INSERT INTO trains (train_number, train_name, source_station, destination_station, departure_time, arrival_time, journey_duration, total_seats, available_seats, ticket_price, status) VALUES
('T001', 'Express Line 1', 'Central Station', 'North Terminal', '08:00:00', '10:30:00', 150, 200, 150, 25.50, 'active'),
('T002', 'City Connector', 'South Station', 'East Junction', '09:15:00', '11:45:00', 150, 180, 120, 22.75, 'active'),
('T003', 'Mountain Express', 'Central Station', 'Mountain View', '14:30:00', '18:00:00', 210, 250, 200, 35.00, 'active'),
('T004', 'Coast Line', 'West Harbor', 'Coastal City', '16:45:00', '19:15:00', 150, 160, 100, 28.25, 'active');

INSERT INTO bookings (booking_reference, user_id, train_id, passenger_name, passenger_email, passenger_phone, seat_numbers, total_amount, booking_status, travel_date, payment_status) VALUES
('BK001234567', 3, 1, 'Alice Johnson', 'passenger1@email.com', '+1234567892', '["A12", "A13"]', 51.00, 'confirmed', '2024-01-15', 'paid'),
('BK001234568', 4, 2, 'Bob Smith', 'passenger2@email.com', '+1234567893', '["B05"]', 22.75, 'confirmed', '2024-01-16', 'paid'),
('BK001234569', 3, 3, 'Alice Johnson', 'passenger1@email.com', '+1234567892', '["C08"]', 35.00, 'confirmed', '2024-01-18', 'paid');