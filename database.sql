-- ============================================================
-- Cơ sở dữ liệu: Nông Trại Thú Ảo 3D (ProjectWeb-group11)
-- Hệ quản trị: MySQL 8+ / MariaDB 10.4+ (XAMPP)
-- ============================================================

SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS pet_game_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE pet_game_db;

-- 1. Tài khoản người chơi
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  display_name VARCHAR(20) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  active_pet_type ENUM('cow', 'dog', 'cat') NULL,
  ui_theme ENUM('light', 'dark') NOT NULL DEFAULT 'light',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_users_name CHECK (CHAR_LENGTH(display_name) >= 2)
) ENGINE=InnoDB;

-- 2. Tiến trình chăm sóc từng thú cưng của người chơi
CREATE TABLE IF NOT EXISTS user_pets (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  pet_type ENUM('cow', 'dog', 'cat') NOT NULL,
  level INT UNSIGNED NOT NULL DEFAULT 1,
  xp INT UNSIGNED NOT NULL DEFAULT 120,
  xp_to_next INT UNSIGNED NOT NULL DEFAULT 500,
  health TINYINT UNSIGNED NOT NULL DEFAULT 100,
  hunger TINYINT UNSIGNED NOT NULL DEFAULT 95,
  mood TINYINT UNSIGNED NOT NULL DEFAULT 100,
  coins INT UNSIGNED NOT NULL DEFAULT 100,
  diamonds INT UNSIGNED NOT NULL DEFAULT 5,
  last_feed_at BIGINT UNSIGNED NOT NULL DEFAULT 0,
  game_day INT UNSIGNED NOT NULL DEFAULT 1,
  game_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 480,
  time_mode ENUM('auto', 'day', 'sunset', 'night') NOT NULL DEFAULT 'auto',
  sky_by_time TINYINT(1) NOT NULL DEFAULT 1,
  landscape ENUM('meadow', 'garden', 'snowfield', 'barn', 'airport', 'seaside', 'sakura', 'autumn', 'treehouse') NOT NULL DEFAULT 'meadow',
  equipped_skin VARCHAR(40) NULL DEFAULT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_pet (user_id, pet_type),
  CONSTRAINT fk_user_pets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT chk_pet_level CHECK (level >= 1),
  CONSTRAINT chk_pet_xp_next CHECK (xp_to_next >= 1),
  CONSTRAINT chk_pet_health CHECK (health <= 100),
  CONSTRAINT chk_pet_hunger CHECK (hunger <= 100),
  CONSTRAINT chk_pet_mood CHECK (mood <= 100),
  CONSTRAINT chk_pet_day CHECK (game_day >= 1),
  CONSTRAINT chk_pet_minutes CHECK (game_minutes <= 1439)
) ENGINE=InnoDB;

-- 3. Đồ trang trí đang đặt trên sân của thú cưng
CREATE TABLE IF NOT EXISTS pet_decors (
  pet_id INT UNSIGNED NOT NULL,
  decor_code ENUM('flowers', 'lantern', 'windmill', 'mushroom', 'birdhouse') NOT NULL,
  PRIMARY KEY (pet_id, decor_code),
  CONSTRAINT fk_pet_decors_pet FOREIGN KEY (pet_id) REFERENCES user_pets(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. Danh mục vật phẩm trong Shop
CREATE TABLE IF NOT EXISTS shop_items (
  item_code VARCHAR(30) PRIMARY KEY,
  name VARCHAR(60) NOT NULL,
  cost_coins INT UNSIGNED NOT NULL,
  hunger_delta SMALLINT NOT NULL DEFAULT 0,
  health_delta SMALLINT NOT NULL DEFAULT 0,
  mood_delta SMALLINT NOT NULL DEFAULT 0,
  xp_gain INT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT chk_item_cost CHECK (cost_coins > 0)
) ENGINE=InnoDB;

-- 5. Lịch sử mua hàng trong Shop
CREATE TABLE IF NOT EXISTS shop_transactions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pet_id INT UNSIGNED NOT NULL,
  item_code VARCHAR(30) NOT NULL,
  cost_coins INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tx_pet FOREIGN KEY (pet_id) REFERENCES user_pets(id) ON DELETE CASCADE,
  CONSTRAINT fk_tx_item FOREIGN KEY (item_code) REFERENCES shop_items(item_code) ON DELETE RESTRICT,
  CONSTRAINT chk_tx_cost CHECK (cost_coins > 0),
  INDEX idx_tx_pet_date (pet_id, created_at DESC)
) ENGINE=InnoDB;

-- 6. Kỷ lục 4 Mini-game
CREATE TABLE IF NOT EXISTS minigame_records (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pet_id INT UNSIGNED NOT NULL,
  game_code ENUM('runner', 'catcher', 'memory', 'flappy') NOT NULL,
  best_score INT UNSIGNED NOT NULL DEFAULT 0,
  best_time_sec SMALLINT UNSIGNED NULL,
  play_count INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_pet_game (pet_id, game_code),
  CONSTRAINT fk_records_pet FOREIGN KEY (pet_id) REFERENCES user_pets(id) ON DELETE CASCADE,
  CONSTRAINT chk_memory_time CHECK (best_time_sec IS NULL OR best_time_sec BETWEEN 1 AND 60),
  INDEX idx_leaderboard (game_code, best_score DESC, best_time_sec ASC)
) ENGINE=InnoDB;

-- 7. Phong cảnh, đồ trang trí & trang phục (skin) user đã mở khóa
CREATE TABLE IF NOT EXISTS user_unlocks (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  item_type ENUM('landscape', 'decor', 'skin') NOT NULL,
  item_code VARCHAR(40) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_unlock (user_id, item_type, item_code),
  CONSTRAINT fk_unlocks_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. Túi đồ (vật phẩm tiêu thụ) của từng thú cưng
CREATE TABLE IF NOT EXISTS pet_inventory (
  pet_id INT UNSIGNED NOT NULL,
  item_code VARCHAR(30) NOT NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (pet_id, item_code),
  CONSTRAINT fk_inv_pet FOREIGN KEY (pet_id) REFERENCES user_pets(id) ON DELETE CASCADE,
  CONSTRAINT fk_inv_item FOREIGN KEY (item_code) REFERENCES shop_items(item_code) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 9. Trạng thái điểm danh 7 ngày sự kiện & điểm danh tháng (30 ngày)
CREATE TABLE IF NOT EXISTS user_checkins (
  user_id INT UNSIGNED PRIMARY KEY,
  event_streak TINYINT UNSIGNED NOT NULL DEFAULT 0,
  event_last_date DATE NULL,
  month_key CHAR(7) NOT NULL DEFAULT '2026-01',
  month_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  month_last_date DATE NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_checkins_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT chk_checkin_event CHECK (event_streak <= 7),
  CONSTRAINT chk_checkin_month CHECK (month_count <= 30)
) ENGINE=InnoDB;

-- Tài khoản Admin mặc định (Email: admin@farm.vn / Mật khẩu: admin123)
INSERT INTO users (display_name, email, password_hash, role, active_pet_type)
VALUES (
  'Admin',
  'admin@farm.vn',
  '$2y$12$rpjM9TaXQAwfvUzza9YYq.X0BYMmqdTJsgBZdFOBWcB3GzM.5oxwm',
  'admin',
  'cow'
)
ON DUPLICATE KEY UPDATE
  role = 'admin';

-- Dữ liệu mặc định cho bảng shop_items (khớp với gameState.js)
INSERT INTO shop_items (item_code, name, cost_coins, hunger_delta, health_delta, mood_delta, xp_gain)
VALUES
  ('food',    'Thức ăn hạt',      10, 15,  5,  0, 15),
  ('grass',   'Cỏ tươi',          20, 25,  5,  0, 30),
  ('vitamin', 'Thuốc bổ Vitamin', 35,  0, 30,  5, 40),
  ('ball',    'Bóng đồ chơi',     30, -5,  0, 30, 50)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  cost_coins = VALUES(cost_coins),
  hunger_delta = VALUES(hunger_delta),
  health_delta = VALUES(health_delta),
  mood_delta = VALUES(mood_delta),
  xp_gain = VALUES(xp_gain);
