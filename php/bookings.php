<?php
session_start();
header("Content-Type: application/json; charset=utf-8");
include "db.php";

// =====================================================
// ÁLTALÁNOS SEGÉDFÜGGVÉNYEK
// =====================================================

function respond($payload)
{
    echo json_encode($payload);
    exit;
}

function json_input()
{
    $data = json_decode(file_get_contents("php://input"), true);
    return is_array($data) ? $data : [];
}

function require_admin()
{
    if (!isset($_SESSION["admin"])) {
        respond([
            "status" => "error",
            "message" => "Admin jogosultság szükséges"
        ]);
    }
}

// =====================================================
// LEJÁRT FOGLALÁSOK ARCHIVÁLÁSA
// =====================================================

function archive_expired_bookings($conn)
{
    $columnResult = $conn->query("SHOW COLUMNS FROM bookings LIKE 'status'");

    if ($columnResult && $column = $columnResult->fetch_assoc()) {
        $type = $column["Type"] ?? "";

        if (stripos($type, "enum(") === 0 && strpos($type, "'archived'") === false) {
            $conn->query("
                ALTER TABLE bookings
                MODIFY status ENUM('pending','confirmed','cancelled','archived') 
                NOT NULL DEFAULT 'pending'
            ");
        }
    }

    $conn->query("
        UPDATE bookings b
        INNER JOIN services sv ON b.service_id = sv.id
        SET b.status = 'archived'
        WHERE b.status NOT IN ('cancelled', 'archived')
        AND DATE_ADD(
            TIMESTAMP(b.booking_date, b.booking_time),
            INTERVAL sv.duration_minutes MINUTE
        ) < NOW()
    ");
}

// =====================================================
// SZALON NYITVATARTÁS BETÖLTÉSE ADOTT NAPRA
// =====================================================

function load_salon_hours($conn, $date)
{
    $stmt = $conn->prepare("
        SELECT open_time, close_time, is_closed
        FROM special_opening_days
        WHERE special_date = ?
    ");
    $stmt->bind_param("s", $date);
    $stmt->execute();

    $specialDay = $stmt->get_result()->fetch_assoc();

    if ($specialDay) {
        return $specialDay;
    }

    $dayOfWeek = date("N", strtotime($date));

    $stmt = $conn->prepare("
        SELECT open_time, close_time, is_closed
        FROM opening_hours
        WHERE day_of_week = ?
    ");
    $stmt->bind_param("i", $dayOfWeek);
    $stmt->execute();

    return $stmt->get_result()->fetch_assoc();
}

// =====================================================
// TELEFONSZÁM VALIDÁLÁS
// =====================================================

function normalize_phone($phone)
{
    $phone = trim($phone);

    $phoneRegex = "/^(\\+36|06)?[\\s-]?(20|30|31|50|70)[\\s-]?\\d{3}[\\s-]?\\d{4}$/";

    if (!preg_match($phoneRegex, $phone)) {
        return false;
    }

    $normalized = preg_replace("/[^0-9]/", "", $phone);

    if (str_starts_with($normalized, "06")) {
        $normalized = "36" . substr($normalized, 2);
    }

    return $normalized;
}

// =====================================================
// ÚJ FOGLALÁS LÉTREHOZÁSA
// =====================================================

function create_booking($conn, $data)
{
    $stylist_id = intval($data["stylist_id"] ?? 0);
    $service_id = intval($data["service_id"] ?? 0);
    $guest_name = trim($data["guest_name"] ?? "");
    $guest_email = trim($data["guest_email"] ?? "");
    $guest_phone = trim($data["guest_phone"] ?? "");
    $booking_date = $data["booking_date"] ?? "";
    $booking_time = $data["booking_time"] ?? "";

    if (!$stylist_id || !$service_id || !$guest_name || !$booking_date || !$booking_time) {
        respond([
            "status" => "error",
            "message" => "Hiányzó adatok"
        ]);
    }

    if (!$guest_phone) {
        respond([
            "status" => "error",
            "message" => "Telefonszám megadása kötelező."
        ]);
    }

    $normalized_phone = normalize_phone($guest_phone);

    if (!$normalized_phone) {
        respond([
            "status" => "error",
            "message" => "Érvénytelen magyar telefonszám."
        ]);
    }

    $guest_phone = $normalized_phone;

    $stmt = $conn->prepare("
        SELECT COUNT(*) AS total
        FROM bookings
        WHERE guest_phone = ?
        AND status NOT IN ('cancelled', 'archived')
        AND booking_date >= CURDATE()
    ");
    $stmt->bind_param("s", $guest_phone);
    $stmt->execute();

    $count = $stmt->get_result()->fetch_assoc();

    if (intval($count["total"]) >= 2) {
        respond([
            "status" => "error",
            "message" => "Ehhez a telefonszámhoz már 2 jövőbeni foglalás tartozik."
        ]);
    }

    $stmt = $conn->prepare("
        SELECT id
        FROM bookings
        WHERE stylist_id = ?
        AND service_id = ?
        AND guest_phone = ?
        AND booking_date = ?
        AND booking_time = ?
        AND status NOT IN ('cancelled', 'archived')
        LIMIT 1
    ");
    $stmt->bind_param("iisss", $stylist_id, $service_id, $guest_phone, $booking_date, $booking_time);
    $stmt->execute();

    if ($stmt->get_result()->num_rows > 0) {
        respond([
            "status" => "error",
            "message" => "Már létezik ilyen foglalás."
        ]);
    }

    $stmt = $conn->prepare("
        SELECT stylist_id
        FROM stylist_services
        WHERE stylist_id = ? AND service_id = ?
    ");
    $stmt->bind_param("ii", $stylist_id, $service_id);
    $stmt->execute();

    if ($stmt->get_result()->num_rows === 0) {
        respond([
            "status" => "error",
            "message" => "Ez a fodrász nem vállalja ezt a szolgáltatást."
        ]);
    }

    $stmt = $conn->prepare("
        SELECT duration_minutes
        FROM services
        WHERE id = ?
    ");
    $stmt->bind_param("i", $service_id);
    $stmt->execute();

    $service = $stmt->get_result()->fetch_assoc();

    if (!$service) {
        respond([
            "status" => "error",
            "message" => "Szolgáltatás nem található"
        ]);
    }

    $newStart = strtotime($booking_date . " " . $booking_time);
    $newEnd = strtotime("+" . intval($service["duration_minutes"]) . " minutes", $newStart);

    $stmt = $conn->prepare("
        SELECT b.booking_time, sv.duration_minutes
        FROM bookings b
        INNER JOIN services sv ON b.service_id = sv.id
        WHERE b.stylist_id = ?
        AND b.booking_date = ?
        AND b.status NOT IN ('cancelled', 'archived')
    ");
    $stmt->bind_param("is", $stylist_id, $booking_date);
    $stmt->execute();

    $result = $stmt->get_result();

    while ($row = $result->fetch_assoc()) {
        $existingStart = strtotime($booking_date . " " . $row["booking_time"]);
        $existingEnd = strtotime("+" . intval($row["duration_minutes"]) . " minutes", $existingStart);

        if ($newStart < $existingEnd && $newEnd > $existingStart) {
            respond([
                "status" => "error",
                "message" => "Ez az időpont ütközik egy másik foglalással"
            ]);
        }
    }

    $stmt = $conn->prepare("
        INSERT INTO bookings
        (stylist_id, service_id, guest_name, guest_email, guest_phone, booking_date, booking_time, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'confirmed')
    ");

    $stmt->bind_param(
        "iisssss",
        $stylist_id,
        $service_id,
        $guest_name,
        $guest_email,
        $guest_phone,
        $booking_date,
        $booking_time
    );

    respond(
        $stmt->execute()
            ? [
                "status" => "success",
                "message" => "Sikeres foglalás",
                "data" => ["id" => $conn->insert_id]
            ]
            : [
                "status" => "error",
                "message" => "Mentési hiba"
            ]
    );
}

$action = $_GET["action"] ?? "";

// =====================================================
// FOGLALÁSOK LISTÁZÁSA ADMIN FELÜLETEN
// =====================================================

if ($action === "list") {
    require_admin();

    archive_expired_bookings($conn);

    $result = $conn->query("
        SELECT
            b.id,
            b.stylist_id,
            b.guest_name,
            b.guest_email AS email,
            b.guest_phone AS phone,
            b.booking_date,
            b.booking_time,
            b.status,
            s.name AS stylist_name,
            sv.name AS service_name,
            sv.price,
            sv.duration_minutes
        FROM bookings b
        INNER JOIN stylists s ON b.stylist_id = s.id
        INNER JOIN services sv ON b.service_id = sv.id
        ORDER BY b.booking_date ASC, b.booking_time ASC
    ");

    if (!$result) {
        respond([
            "status" => "error",
            "message" => $conn->error
        ]);
    }

    $bookings = [];

    while ($row = $result->fetch_assoc()) {
        $bookings[] = $row;
    }

    respond([
        "status" => "success",
        "data" => $bookings,
        "bookings" => $bookings
    ]);
}

// =====================================================
// ÚJ FOGLALÁS
// =====================================================

if ($action === "create") {
    create_booking($conn, json_input());
}

// =====================================================
// FOGLALÁS STÁTUSZ MÓDOSÍTÁSA
// =====================================================

if ($action === "update") {
    require_admin();

    $data = json_input();

    $id = intval($data["id"] ?? 0);
    $status = $data["status"] ?? "";

    $allowed = ["pending", "confirmed", "cancelled", "archived"];

    if (!$id || !in_array($status, $allowed, true)) {
        respond([
            "status" => "error",
            "message" => "Érvénytelen adatok"
        ]);
    }

    $stmt = $conn->prepare("
        UPDATE bookings
        SET status = ?
        WHERE id = ?
    ");
    $stmt->bind_param("si", $status, $id);

    respond(
        $stmt->execute()
            ? [
                "status" => "success",
                "message" => "Státusz frissítve",
                "data" => ["id" => $id]
            ]
            : [
                "status" => "error",
                "message" => "Frissítési hiba"
            ]
    );
}

// =====================================================
// FOGLALÁS TÖRLÉSE
// =====================================================

if ($action === "delete") {
    require_admin();

    $data = json_input();
    $id = intval($data["id"] ?? 0);

    if (!$id) {
        respond([
            "status" => "error",
            "message" => "Hiányzó ID"
        ]);
    }

    $stmt = $conn->prepare("
        DELETE FROM bookings
        WHERE id = ?
    ");
    $stmt->bind_param("i", $id);

    respond(
        $stmt->execute()
            ? [
                "status" => "success",
                "message" => "Foglalás törölve",
                "data" => ["id" => $id]
            ]
            : [
                "status" => "error",
                "message" => "Törlési hiba"
            ]
    );
}

// =====================================================
// SZABAD IDŐPONTOK LEKÉRDEZÉSE
// =====================================================

if ($action === "available_slots") {
    $stylist_id = intval($_GET["stylist_id"] ?? 0);
    $service_id = intval($_GET["service_id"] ?? 0);
    $date = $_GET["date"] ?? "";

    if (!$stylist_id || !$service_id || !$date) {
        respond([
            "status" => "error",
            "message" => "Hiányzó adatok"
        ]);
    }

    $salonHours = load_salon_hours($conn, $date);

    if (!$salonHours || intval($salonHours["is_closed"]) === 1) {
        respond([
            "status" => "success",
            "data" => [],
            "slots" => [],
            "message" => "Ezen a napon a szalon zárva tart."
        ]);
    }

    $stmt = $conn->prepare("
        SELECT work_start, work_end
        FROM stylists
        WHERE id = ?
    ");
    $stmt->bind_param("i", $stylist_id);
    $stmt->execute();

    $stylist = $stmt->get_result()->fetch_assoc();

    if (!$stylist) {
        respond([
            "status" => "error",
            "message" => "Fodrász nem található"
        ]);
    }

    $stmt = $conn->prepare("
        SELECT duration_minutes
        FROM services
        WHERE id = ?
    ");
    $stmt->bind_param("i", $service_id);
    $stmt->execute();

    $service = $stmt->get_result()->fetch_assoc();

    if (!$service) {
        respond([
            "status" => "error",
            "message" => "Szolgáltatás nem található"
        ]);
    }

    $duration = intval($service["duration_minutes"]);

    $stmt = $conn->prepare("
        SELECT b.booking_time, sv.duration_minutes
        FROM bookings b
        INNER JOIN services sv ON b.service_id = sv.id
        WHERE b.stylist_id = ?
        AND b.booking_date = ?
        AND b.status NOT IN ('cancelled', 'archived')
    ");
    $stmt->bind_param("is", $stylist_id, $date);
    $stmt->execute();

    $result = $stmt->get_result();

    $bookedIntervals = [];

    while ($row = $result->fetch_assoc()) {
        $start = strtotime($date . " " . $row["booking_time"]);
        $end = strtotime("+" . intval($row["duration_minutes"]) . " minutes", $start);

        $bookedIntervals[] = [
            "start" => $start,
            "end" => $end
        ];
    }

    $workStart = max(
        strtotime($date . " " . $stylist["work_start"]),
        strtotime($date . " " . $salonHours["open_time"])
    );

    $workEnd = min(
        strtotime($date . " " . $stylist["work_end"]),
        strtotime($date . " " . $salonHours["close_time"])
    );

    $today = date("Y-m-d");
    $now = time();

    $slots = [];
    $current = $workStart;


    while ($current + ($duration * 60) <= $workEnd) {
        $slotEnd = $current + ($duration * 60);
        $time = date("H:i", $current);

        $isPast = ($date === $today && $current <= $now);
        $isFree = true;

        foreach ($bookedIntervals as $booking) {
            if ($current < $booking["end"] && $slotEnd > $booking["start"]) {
                $isFree = false;
                break;
            }
        }

        if (!$isPast && $isFree) {
            $slots[] = $time;
        }

        $current = strtotime("+30 minutes", $current);
    }

    respond([
        "status" => "success",
        "data" => $slots,
        "slots" => $slots
    ]);
}

respond([
    "status" => "error",
    "message" => "Ismeretlen action"
]);
