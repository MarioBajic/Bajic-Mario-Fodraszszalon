<?php
session_start();
header("Content-Type: application/json; charset=utf-8");
include "db.php";

// =====================================================
// SEGÉDFÜGGVÉNYEK
// =====================================================

function respond(array $payload): void
{
    echo json_encode($payload);
    exit;
}

function json_input(): array
{
    $data = json_decode(file_get_contents("php://input"), true);
    return is_array($data) ? $data : [];
}

function require_admin(): void
{
    if (!isset($_SESSION["admin"])) {
        respond([
            "status" => "error",
            "message" => "Admin jogosultság szükséges"
        ]);
    }
}

$action = $_GET["action"] ?? "";

// =====================================================
// SZOLGÁLTATÁSOK LISTÁZÁSA
// GET: services.php?action=list
// =====================================================

if ($action === "list") {
    $result = $conn->query("
        SELECT id, name, price, duration_minutes
        FROM services
        ORDER BY name ASC
    ");

    if (!$result) {
        respond([
            "status" => "error",
            "message" => $conn->error
        ]);
    }

    $services = [];

    while ($row = $result->fetch_assoc()) {
        $services[] = [
            "id" => intval($row["id"]),
            "name" => $row["name"],
            "price" => intval($row["price"]),
            "duration_minutes" => intval($row["duration_minutes"])
        ];
    }

    respond([
        "status" => "success",
        "data" => $services,
        "services" => $services
    ]);
}

// =====================================================
// FODRÁSZHOZ TARTOZÓ SZOLGÁLTATÁSOK LISTÁZÁSA
// GET: services.php?action=by_stylist&stylist_id=1
// =====================================================

if ($action === "by_stylist") {
    $stylist_id = intval($_GET["stylist_id"] ?? 0);

    if (!$stylist_id) {
        respond([
            "status" => "error",
            "message" => "Hiányzó fodrász ID"
        ]);
    }

    $stmt = $conn->prepare("
        SELECT 
            s.id,
            s.name,
            s.price,
            s.duration_minutes
        FROM services s
        INNER JOIN stylist_services ss ON ss.service_id = s.id
        WHERE ss.stylist_id = ?
        ORDER BY s.name ASC
    ");

    $stmt->bind_param("i", $stylist_id);
    $stmt->execute();

    $result = $stmt->get_result();

    $services = [];

    while ($row = $result->fetch_assoc()) {
        $services[] = [
            "id" => intval($row["id"]),
            "name" => $row["name"],
            "price" => intval($row["price"]),
            "duration_minutes" => intval($row["duration_minutes"])
        ];
    }

    respond([
        "status" => "success",
        "data" => $services,
        "services" => $services
    ]);
}

// =====================================================
// ÚJ SZOLGÁLTATÁS LÉTREHOZÁSA
// POST: services.php?action=add
// =====================================================

if ($action === "add") {
    require_admin();

    $data = json_input();

    $name = trim($data["name"] ?? "");
    $price = intval($data["price"] ?? 0);
    $duration = intval($data["duration_minutes"] ?? 0);

    if (!$name || $price <= 0 || $duration <= 0) {
        respond([
            "status" => "error",
            "message" => "Hiányzó vagy érvénytelen adatok"
        ]);
    }

    $stmt = $conn->prepare("
        INSERT INTO services (name, price, duration_minutes)
        VALUES (?, ?, ?)
    ");

    $stmt->bind_param("sii", $name, $price, $duration);

    respond(
        $stmt->execute()
            ? [
                "status" => "success",
                "message" => "Szolgáltatás létrehozva",
                "data" => [
                    "id" => $conn->insert_id
                ]
            ]
            : [
                "status" => "error",
                "message" => $conn->error
            ]
    );
}

// =====================================================
// SZOLGÁLTATÁS MÓDOSÍTÁSA
// POST: services.php?action=update
// =====================================================

if ($action === "update") {
    require_admin();

    $data = json_input();

    $id = intval($data["id"] ?? 0);
    $name = trim($data["name"] ?? "");
    $price = intval($data["price"] ?? 0);
    $duration = intval($data["duration_minutes"] ?? 0);

    if (!$id || !$name || $price <= 0 || $duration <= 0) {
        respond([
            "status" => "error",
            "message" => "Hiányzó vagy érvénytelen adatok"
        ]);
    }

    $stmt = $conn->prepare("
        UPDATE services
        SET name = ?, price = ?, duration_minutes = ?
        WHERE id = ?
    ");

    $stmt->bind_param("siii", $name, $price, $duration, $id);

    respond(
        $stmt->execute()
            ? [
                "status" => "success",
                "message" => "Szolgáltatás módosítva",
                "data" => [
                    "id" => $id
                ]
            ]
            : [
                "status" => "error",
                "message" => $conn->error
            ]
    );
}

// =====================================================
// SZOLGÁLTATÁS TÖRLÉSE
// POST: services.php?action=delete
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

    $check = $conn->prepare("
        SELECT id
        FROM bookings
        WHERE service_id = ?
        LIMIT 1
    ");

    $check->bind_param("i", $id);
    $check->execute();

    if ($check->get_result()->num_rows > 0) {
        respond([
            "status" => "error",
            "message" => "Ez a szolgáltatás már foglaláshoz tartozik, ezért nem törölhető."
        ]);
    }

    $deleteRelations = $conn->prepare("
        DELETE FROM stylist_services
        WHERE service_id = ?
    ");
    $deleteRelations->bind_param("i", $id);
    $deleteRelations->execute();

    $stmt = $conn->prepare("
        DELETE FROM services
        WHERE id = ?
    ");

    $stmt->bind_param("i", $id);

    respond(
        $stmt->execute()
            ? [
                "status" => "success",
                "message" => "Szolgáltatás törölve",
                "data" => [
                    "id" => $id
                ]
            ]
            : [
                "status" => "error",
                "message" => $conn->error
            ]
    );
}

respond([
    "status" => "error",
    "message" => "Ismeretlen action"
]);
