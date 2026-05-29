-- =============================================
-- Base de datos: Proyecto Residuos
-- =============================================

CREATE DATABASE IF NOT EXISTS residuos_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE residuos_db;

-- Tabla principal de residuos
CREATE TABLE IF NOT EXISTS residuos (
  id_residuo     INT AUTO_INCREMENT PRIMARY KEY,
  nombre         VARCHAR(100)  NULL,          -- nombre del operador que registra
  departamento   VARCHAR(100)  NOT NULL,
  area           VARCHAR(100)  NOT NULL,
  tipo_residuo   VARCHAR(50)   NOT NULL,
  peso_kg        DECIMAL(8,2)  NOT NULL,
  fecha_registro DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Tabla de huéspedes (para reportes de kg por huésped)
CREATE TABLE IF NOT EXISTS huespedes (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  anio         INT          NOT NULL,
  mes          INT          NOT NULL,       -- 1-12
  temporada    VARCHAR(20)  NULL,           -- 'alta', 'media', 'baja'
  total_huespedes INT       NOT NULL DEFAULT 0,
  noches_promedio DECIMAL(5,2) NULL,
  UNIQUE KEY uq_anio_mes (anio, mes)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
