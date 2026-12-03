-- ASTRA | Vision-Based Surgical Simulator
-- Migration 002: User Personalized Calibration Profiles & Preferences

CREATE TABLE IF NOT EXISTS user_calibration_profiles (
  user_id BIGINT UNSIGNED PRIMARY KEY,
  filter_algorithm VARCHAR(24) NOT NULL DEFAULT 'one_euro',
  sensitivity DECIMAL(4,2) NOT NULL DEFAULT 1.00,
  depth_sensitivity DECIMAL(4,2) NOT NULL DEFAULT 1.00,
  profile_json LONGTEXT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_cal_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
