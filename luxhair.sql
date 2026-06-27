-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Jun 18, 2026 at 11:59 AM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `luxhair`
--

-- --------------------------------------------------------

--
-- Table structure for table `admins`
--

CREATE TABLE `admins` (
  `id` int(11) NOT NULL,
  `name` varchar(100) NOT NULL,
  `email` varchar(150) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('admin','owner') DEFAULT 'admin',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `admins`
--

INSERT INTO `admins` (`id`, `name`, `email`, `password_hash`, `role`, `created_at`) VALUES
(1, 'Admin', 'admin@luxhair.hu', '$2y$10$VG1i/jHjnAaoTMDS2UdsqODw0wTXAg9.wlrL9WcgvDZ.mJ5PtL0ci', 'owner', '2026-05-18 09:57:25');

-- --------------------------------------------------------

--
-- Table structure for table `bookings`
--

CREATE TABLE `bookings` (
  `id` int(11) NOT NULL,
  `stylist_id` int(11) NOT NULL,
  `service_id` int(11) NOT NULL,
  `guest_name` varchar(120) NOT NULL,
  `guest_email` varchar(150) DEFAULT NULL,
  `guest_phone` varchar(50) DEFAULT NULL,
  `booking_date` date NOT NULL,
  `booking_time` time NOT NULL,
  `status` enum('pending','confirmed','cancelled','archived') DEFAULT 'confirmed',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_archived` tinyint(1) DEFAULT 0,
  `archived_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `bookings`
--

INSERT INTO `bookings` (`id`, `stylist_id`, `service_id`, `guest_name`, `guest_email`, `guest_phone`, `booking_date`, `booking_time`, `status`, `created_at`, `is_archived`, `archived_at`) VALUES
(2, 1, 1, 'Eszter Baranyi', '', '', '2026-05-20', '12:30:00', 'archived', '2026-05-20 10:18:20', 0, NULL),
(3, 1, 1, 'Márió Bajic', '', '', '2026-05-20', '14:00:00', 'archived', '2026-05-20 10:19:58', 0, NULL),
(4, 1, 3, 'Márió Bajic', '', '', '2026-05-20', '15:00:00', 'archived', '2026-05-20 10:20:28', 0, NULL),
(5, 1, 3, 'Márió Bajic', 'mariobajic011@gmail.com', '', '2026-05-21', '09:00:00', 'archived', '2026-05-20 10:57:09', 0, NULL),
(6, 1, 3, 'Márió Bajic', 'mariobajic011@gmail.com', '06204009345', '2026-06-01', '12:30:00', 'archived', '2026-06-01 10:10:01', 0, NULL),
(7, 1, 3, 'Márió Bajic', 'mariobajic011@gmail.com', '06204009345', '2026-06-03', '09:00:00', 'archived', '2026-06-02 17:16:05', 0, NULL),
(8, 5, 6, 'Márió Bajic', 'mariobajic011@gmail.com', '06204009345', '2026-06-15', '09:00:00', 'archived', '2026-06-14 09:39:47', 0, NULL),
(9, 1, 5, 'Márió Bajic', 'mariobajic011@gmail.com', '', '2026-06-15', '09:30:00', 'archived', '2026-06-14 10:31:58', 0, NULL),
(10, 5, 6, 'Márió Bajic', 'mariobajic011@gmail.com', '06204009345', '2026-06-16', '12:30:00', 'archived', '2026-06-16 10:00:58', 0, NULL),
(11, 1, 3, 'Márió Bajic', 'mariobajic011@gmail.com', '', '2026-06-17', '09:00:00', 'confirmed', '2026-06-16 15:47:12', 0, NULL);

-- --------------------------------------------------------

--
-- Table structure for table `opening_hours`
--

CREATE TABLE `opening_hours` (
  `id` int(11) NOT NULL,
  `day_of_week` tinyint(4) NOT NULL,
  `open_time` time DEFAULT NULL,
  `close_time` time DEFAULT NULL,
  `is_closed` tinyint(1) DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `opening_hours`
--

INSERT INTO `opening_hours` (`id`, `day_of_week`, `open_time`, `close_time`, `is_closed`) VALUES
(1, 1, '09:00:00', '18:00:00', 0),
(2, 2, '09:00:00', '18:00:00', 0),
(3, 3, '09:00:00', '18:00:00', 0),
(4, 4, '09:00:00', '18:00:00', 0),
(5, 5, '09:00:00', '18:00:00', 0),
(6, 6, '09:00:00', '14:00:00', 0),
(7, 7, NULL, NULL, 1);

-- --------------------------------------------------------

--
-- Table structure for table `services`
--

CREATE TABLE `services` (
  `id` int(11) NOT NULL,
  `name` varchar(100) NOT NULL,
  `price` int(11) NOT NULL,
  `duration_minutes` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `services`
--

INSERT INTO `services` (`id`, `name`, `price`, `duration_minutes`) VALUES
(1, 'Női Hajvágás', 5000, 45),
(2, 'Festés', 12000, 90),
(3, 'Balayage', 20000, 150),
(4, 'Szakáll igazítás', 4000, 30),
(5, 'Hajkezelés', 8000, 60),
(6, 'Férfi hajvágás', 5000, 30),
(7, 'Frufru vágás', 3000, 20),
(8, 'Melír', 20000, 120);

-- --------------------------------------------------------

--
-- Table structure for table `special_opening_days`
--

CREATE TABLE `special_opening_days` (
  `id` int(11) NOT NULL,
  `special_date` date NOT NULL,
  `open_time` time DEFAULT NULL,
  `close_time` time DEFAULT NULL,
  `is_closed` tinyint(1) DEFAULT 1,
  `note` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `special_opening_days`
--

INSERT INTO `special_opening_days` (`id`, `special_date`, `open_time`, `close_time`, `is_closed`, `note`) VALUES
(1, '2026-12-25', NULL, NULL, 1, 'Karácsony'),
(2, '2026-12-24', '09:00:00', '12:00:00', 0, 'Rövidített nyitvatartás'),
(3, '2026-08-20', NULL, NULL, 1, 'Munkaszüneti nap'),
(4, '2026-10-23', NULL, NULL, 1, 'Munkaszüneti nap'),
(5, '2026-12-26', NULL, NULL, 1, 'Munkaszüneti nap');

-- --------------------------------------------------------

--
-- Table structure for table `stylists`
--

CREATE TABLE `stylists` (
  `id` int(11) NOT NULL,
  `name` varchar(100) NOT NULL,
  `specialty` varchar(150) NOT NULL,
  `intro` text DEFAULT NULL,
  `image_url` varchar(255) DEFAULT NULL,
  `work_start` time NOT NULL DEFAULT '09:00:00',
  `work_end` time NOT NULL DEFAULT '17:00:00',
  `is_active` tinyint(1) DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `stylists`
--

INSERT INTO `stylists` (`id`, `name`, `specialty`, `intro`, `image_url`, `work_start`, `work_end`, `is_active`) VALUES
(1, 'Anna', 'Balayage', 'Festés specialista, modern hajszínek és balayage technikák szakértője.', 'img/Stylist/Anna.webp', '09:00:00', '18:00:00', 1),
(3, 'Laura', 'Esküvői frizura', 'Alkalmi frizurák, kontyok és elegáns styling szakértője.', 'img/Stylist/Laura.webp', '09:00:00', '18:00:00', 1),
(4, 'Kata', 'Styling', 'Rövid hajak, modern női vágások és friss trendek.', 'img/Stylist/Kata.webp', '09:00:00', '18:00:00', 1),
(5, 'Dániel', 'Borbély', 'Klasszikus borbély szolgáltatások, szakáll és férfi hajvágás.', 'img/Stylist/Daniel.webp', '09:00:00', '18:00:00', 1);

-- --------------------------------------------------------

--
-- Table structure for table `stylist_services`
--

CREATE TABLE `stylist_services` (
  `stylist_id` int(11) NOT NULL,
  `service_id` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `stylist_services`
--

INSERT INTO `stylist_services` (`stylist_id`, `service_id`) VALUES
(1, 1),
(1, 2),
(1, 3),
(1, 5),
(3, 1),
(3, 2),
(3, 5),
(3, 7),
(3, 8),
(4, 1),
(4, 2),
(4, 5),
(4, 7),
(4, 8),
(5, 4),
(5, 6);

--
-- Indexes for dumped tables
--

--
-- Indexes for table `admins`
--
ALTER TABLE `admins`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- Indexes for table `bookings`
--
ALTER TABLE `bookings`
  ADD PRIMARY KEY (`id`),
  ADD KEY `stylist_id` (`stylist_id`),
  ADD KEY `fk_bookings_services` (`service_id`);

--
-- Indexes for table `opening_hours`
--
ALTER TABLE `opening_hours`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `day_of_week` (`day_of_week`);

--
-- Indexes for table `services`
--
ALTER TABLE `services`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `special_opening_days`
--
ALTER TABLE `special_opening_days`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `special_date` (`special_date`);

--
-- Indexes for table `stylists`
--
ALTER TABLE `stylists`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `stylist_services`
--
ALTER TABLE `stylist_services`
  ADD PRIMARY KEY (`stylist_id`,`service_id`),
  ADD KEY `service_id` (`service_id`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `admins`
--
ALTER TABLE `admins`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `bookings`
--
ALTER TABLE `bookings`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12;

--
-- AUTO_INCREMENT for table `opening_hours`
--
ALTER TABLE `opening_hours`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT for table `services`
--
ALTER TABLE `services`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- AUTO_INCREMENT for table `special_opening_days`
--
ALTER TABLE `special_opening_days`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `stylists`
--
ALTER TABLE `stylists`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `bookings`
--
ALTER TABLE `bookings`
  ADD CONSTRAINT `bookings_ibfk_1` FOREIGN KEY (`stylist_id`) REFERENCES `stylists` (`id`),
  ADD CONSTRAINT `fk_bookings_services` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`);

--
-- Constraints for table `stylist_services`
--
ALTER TABLE `stylist_services`
  ADD CONSTRAINT `stylist_services_ibfk_1` FOREIGN KEY (`stylist_id`) REFERENCES `stylists` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `stylist_services_ibfk_2` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
