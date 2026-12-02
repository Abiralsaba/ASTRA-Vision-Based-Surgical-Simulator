-- ASTRA | Vision-Based Surgical Simulator
-- Migration 001: Normalized Relational Schema (MySQL / MariaDB InnoDB)

CREATE TABLE IF NOT EXISTS roles (
  id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(32) NOT NULL UNIQUE,
  description VARCHAR(180) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role_id TINYINT UNSIGNED NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  institution VARCHAR(160) NULL,
  specialization VARCHAR(120) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS surgical_specialties (
  id VARCHAR(48) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  short_name VARCHAR(64) NOT NULL,
  description TEXT NOT NULL,
  accent_hex VARCHAR(16) NOT NULL,
  difficulty_range VARCHAR(64) NOT NULL,
  display_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS operations (
  id VARCHAR(64) PRIMARY KEY,
  specialty_id VARCHAR(48) NOT NULL,
  slug VARCHAR(96) NOT NULL UNIQUE,
  title VARCHAR(140) NOT NULL,
  subtitle VARCHAR(200) NOT NULL,
  status ENUM('available', 'in_development', 'planned') NOT NULL DEFAULT 'planned',
  difficulty ENUM('Beginner', 'Intermediate', 'Advanced', 'Expert') NOT NULL DEFAULT 'Beginner',
  estimated_minutes INT NOT NULL DEFAULT 5,
  description TEXT NOT NULL,
  scenario TEXT NOT NULL,
  CONSTRAINT fk_operations_specialty FOREIGN KEY (specialty_id) REFERENCES surgical_specialties(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS simulation_modules (
  id VARCHAR(64) PRIMARY KEY,
  operation_id VARCHAR(64) NOT NULL UNIQUE,
  physics_tier VARCHAR(48) NOT NULL,
  physics_disclosure TEXT NOT NULL,
  target_time_seconds INT NOT NULL DEFAULT 120,
  CONSTRAINT fk_modules_operation FOREIGN KEY (operation_id) REFERENCES operations(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS learning_objectives (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  module_id VARCHAR(64) NOT NULL,
  objective_order INT NOT NULL DEFAULT 1,
  objective_text VARCHAR(320) NOT NULL,
  CONSTRAINT fk_objectives_module FOREIGN KEY (module_id) REFERENCES simulation_modules(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS instruments (
  id VARCHAR(48) PRIMARY KEY,
  instrument_type VARCHAR(40) NOT NULL,
  name VARCHAR(120) NOT NULL,
  activation_gesture VARCHAR(180) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS module_instruments (
  module_id VARCHAR(64) NOT NULL,
  instrument_id VARCHAR(48) NOT NULL,
  role_description VARCHAR(200) NOT NULL,
  PRIMARY KEY (module_id, instrument_id),
  CONSTRAINT fk_modinst_module FOREIGN KEY (module_id) REFERENCES simulation_modules(id) ON DELETE CASCADE,
  CONSTRAINT fk_modinst_instrument FOREIGN KEY (instrument_id) REFERENCES instruments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assessment_criteria (
  module_id VARCHAR(64) PRIMARY KEY,
  weight_accuracy DECIMAL(4,2) NOT NULL DEFAULT 0.30,
  weight_time DECIMAL(4,2) NOT NULL DEFAULT 0.15,
  weight_stability DECIMAL(4,2) NOT NULL DEFAULT 0.20,
  weight_safety DECIMAL(4,2) NOT NULL DEFAULT 0.15,
  weight_completion DECIMAL(4,2) NOT NULL DEFAULT 0.20,
  passing_score DECIMAL(5,2) NOT NULL DEFAULT 70.00,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_criteria_module FOREIGN KEY (module_id) REFERENCES simulation_modules(id) ON DELETE CASCADE,
  CONSTRAINT fk_criteria_updater FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS training_sessions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  module_id VARCHAR(64) NOT NULL,
  mode ENUM('guided', 'practice', 'examination') NOT NULL DEFAULT 'guided',
  overall_score DECIMAL(5,2) NOT NULL,
  grade VARCHAR(4) NOT NULL,
  passed TINYINT(1) NOT NULL DEFAULT 0,
  sub_scores_json LONGTEXT NOT NULL,
  feedback_json LONGTEXT NOT NULL,
  replay_json LONGTEXT NOT NULL,
  completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sessions_user (user_id, completed_at),
  INDEX idx_sessions_module (module_id),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sessions_module FOREIGN KEY (module_id) REFERENCES simulation_modules(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS session_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id BIGINT UNSIGNED NOT NULL,
  timestamp_ms INT NOT NULL,
  event_type VARCHAR(48) NOT NULL,
  severity ENUM('info', 'warning', 'error', 'success') NOT NULL DEFAULT 'info',
  hand VARCHAR(16) NULL,
  target_id VARCHAR(64) NULL,
  message VARCHAR(280) NOT NULL,
  INDEX idx_events_session (session_id),
  CONSTRAINT fk_events_session FOREIGN KEY (session_id) REFERENCES training_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS performance_metrics (
  session_id BIGINT UNSIGNED PRIMARY KEY,
  completion_time_ms INT NOT NULL,
  target_accuracy_pct DECIMAL(5,2) NOT NULL,
  instrument_collisions INT NOT NULL DEFAULT 0,
  unintended_contacts INT NOT NULL DEFAULT 0,
  dropped_objects INT NOT NULL DEFAULT 0,
  mean_path_deviation_mm DECIMAL(6,2) NOT NULL DEFAULT 0,
  max_path_deviation_mm DECIMAL(6,2) NOT NULL DEFAULT 0,
  movement_smoothness_pct DECIMAL(5,2) NOT NULL DEFAULT 100,
  hand_stability_pct DECIMAL(5,2) NOT NULL DEFAULT 100,
  gesture_errors INT NOT NULL DEFAULT 0,
  economy_of_motion_pct DECIMAL(5,2) NOT NULL DEFAULT 100,
  task_completion_rate_pct DECIMAL(5,2) NOT NULL DEFAULT 0,
  total_path_length_m DECIMAL(7,3) NOT NULL DEFAULT 0,
  optimal_path_length_m DECIMAL(7,3) NOT NULL DEFAULT 1.0,
  CONSTRAINT fk_metrics_session FOREIGN KEY (session_id) REFERENCES training_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS achievements (
  code VARCHAR(48) PRIMARY KEY,
  title VARCHAR(120) NOT NULL,
  description VARCHAR(260) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_achievements (
  user_id BIGINT UNSIGNED NOT NULL,
  achievement_code VARCHAR(48) NOT NULL,
  earned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, achievement_code),
  CONSTRAINT fk_ua_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ua_code FOREIGN KEY (achievement_code) REFERENCES achievements(code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS instructor_assignments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  instructor_id BIGINT UNSIGNED NOT NULL,
  student_id BIGINT UNSIGNED NOT NULL,
  module_id VARCHAR(64) NOT NULL,
  target_score DECIMAL(5,2) NOT NULL DEFAULT 75.00,
  due_date DATE NULL,
  status ENUM('assigned', 'completed') NOT NULL DEFAULT 'assigned',
  notes VARCHAR(320) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_assign_student (student_id),
  CONSTRAINT fk_assign_inst FOREIGN KEY (instructor_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_assign_stud FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_assign_mod FOREIGN KEY (module_id) REFERENCES simulation_modules(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_progress (
  user_id BIGINT UNSIGNED NOT NULL,
  module_id VARCHAR(64) NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  best_score DECIMAL(5,2) NOT NULL DEFAULT 0,
  average_score DECIMAL(5,2) NOT NULL DEFAULT 0,
  completed TINYINT(1) NOT NULL DEFAULT 0,
  last_attempt_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, module_id),
  CONSTRAINT fk_prog_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_prog_mod FOREIGN KEY (module_id) REFERENCES simulation_modules(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
