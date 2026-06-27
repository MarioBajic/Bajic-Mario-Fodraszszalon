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

// =====================================================
// FODRÁSZHOZ TARTOZÓ SZOLGÁLTATÁSOK MENTÉSE
// =====================================================

function save_stylist_services(mysqli $conn, int $stylist_id, array $service_ids): bool
{
    $delete = $conn->prepare("
        DELETE FROM stylist_services
        WHERE stylist_id = ?
    ");

    $delete->bind_param("i", $stylist_id);

    if (!$delete->execute()) {
        return false;
    }

    if (empty($service_ids)) {
        return true;
    }

    $insert = $conn->prepare("
        INSERT INTO stylist_services (stylist_id, service_id)
        VALUES (?, ?)
    ");

    foreach ($service_ids as $service_id) {
        $service_id = intval($service_id);

        if ($service_id <= 0) {
            continue;
        }

        $insert->bind_param("ii", $stylist_id, $service_id);

        if (!$insert->execute()) {
            return false;
        }
    }

    return true;
}

$action = $_GET["action"] ?? "";

// =====================================================
// AKTÍV FODRÁSZOK LISTÁZÁSA
// GET: stylists.php?action=list
// =====================================================

if ($action === "list") {
    $result = $conn->query("
        SELECT 
            id,
            name,
            specialty,
            intro,
            image_url,
            work_start,
            work_end,
            is_active
        FROM stylists
        WHERE is_active = 1
        ORDER BY name ASC
    ");

    if (!$result) {
        respond([
            "status" => "error",
            "message" => $conn->error
        ]);
    }

    $stylists = [];

    while ($row = $result->fetch_assoc()) {
        $stylists[] = [
            "id" => intval($row["id"]),
            "name" => $row["name"],
            "specialty" => $row["specialty"],
            "intro" => $row["intro"],
            "image_url" => $row["image_url"],
            "work_start" => $row["work_start"],
            "work_end" => $row["work_end"],
            "is_active" => intval($row["is_active"])
        ];
    }

    respond([
        "status" => "success",
        "data" => $stylists,
        "stylists" => $stylists
    ]);
}

// =====================================================
// EGY FODRÁSZ LEKÉRÉSE ID ALAPJÁN
// GET: stylists.php?action=get&id=1
// =====================================================

if ($action === "get") {
    $id = intval($_GET["id"] ?? 0);

    if (!$id) {
        respond([
            "status" => "error",
            "message" => "Hiányzó ID"
        ]);
    }

    $stmt = $conn->prepare("
        SELECT 
            id,
            name,
            specialty,
            intro,
            image_url,
            work_start,
            work_end,
            is_active
        FROM stylists
        WHERE id = ? AND is_active = 1
    ");

    $stmt->bind_param("i", $id);
    $stmt->execute();

    $stylist = $stmt->get_result()->fetch_assoc();

    if (!$stylist) {
        respond([
            "status" => "error",
            "message" => "Fodrász nem található"
        ]);
    }

    $stylist["id"] = intval($stylist["id"]);
    $stylist["is_active"] = intval($stylist["is_active"]);

    respond([
        "status" => "success",
        "data" => $stylist,
        "stylist" => $stylist
    ]);
}

// =====================================================
// FODRÁSZ VÁLLALT SZOLGÁLTATÁSAINAK ID LISTÁJA
// GET: stylists.php?action=services&stylist_id=1
// =====================================================

if ($action === "services") {
    require_admin();

    $stylist_id = intval($_GET["stylist_id"] ?? 0);

    if (!$stylist_id) {
        respond([
            "status" => "error",
            "message" => "Hiányzó fodrász ID"
        ]);
    }

    $stmt = $conn->prepare("
        SELECT service_id
        FROM stylist_services
        WHERE stylist_id = ?
        ORDER BY service_id ASC
    ");

    $stmt->bind_param("i", $stylist_id);
    $stmt->execute();

    $result = $stmt->get_result();

    $service_ids = [];

    while ($row = $result->fetch_assoc()) {
        $service_ids[] = intval($row["service_id"]);
    }

    respond([
        "status" => "success",
        "data" => $service_ids,
        "service_ids" => $service_ids
    ]);
}

// =====================================================
// ÚJ FODRÁSZ LÉTREHOZÁSA
// POST: stylists.php?action=add
// =====================================================

if ($action === "add") {
    require_admin();

    $data = json_input();

    $name = trim($data["name"] ?? "");
    $specialty = trim($data["specialty"] ?? "");
    $intro = trim($data["intro"] ?? "");
    $image_url = trim($data["image_url"] ?? "");
    $work_start = $data["work_start"] ?? "";
    $work_end = $data["work_end"] ?? "";
    $service_ids = $data["service_ids"] ?? [];

    if (!$name || !$specialty || !$intro || !$work_start || !$work_end) {
        respond([
            "status" => "error",
            "message" => "Hiányzó adatok"
        ]);
    }

    if (!is_array($service_ids)) {
        $service_ids = [];
    }

    $conn->begin_transaction();

    $stmt = $conn->prepare("
        INSERT INTO stylists
        (name, specialty, intro, image_url, work_start, work_end, is_active)
        VALUES (?, ?, ?, ?, ?, ?, 1)
    ");

    $stmt->bind_param(
        "ssssss",
        $name,
        $specialty,
        $intro,
        $image_url,
        $work_start,
        $work_end
    );

    if (!$stmt->execute()) {
        $conn->rollback();

        respond([
            "status" => "error",
            "message" => $conn->error
        ]);
    }

    $stylist_id = $conn->insert_id;

    if (!save_stylist_services($conn, $stylist_id, $service_ids)) {
        $conn->rollback();

        respond([
            "status" => "error",
            "message" => $conn->error
        ]);
    }

    $conn->commit();

    respond([
        "status" => "success",
        "message" => "Fodrász létrehozva",
        "data" => [
            "id" => $stylist_id
        ]
    ]);
}

// =====================================================
// FODRÁSZ MÓDOSÍTÁSA
// POST: stylists.php?action=update
// =====================================================

if ($action === "update") {
    require_admin();

    $data = json_input();

    $id = intval($data["id"] ?? 0);
    $name = trim($data["name"] ?? "");
    $specialty = trim($data["specialty"] ?? "");
    $intro = trim($data["intro"] ?? "");
    $image_url = trim($data["image_url"] ?? "");
    $work_start = $data["work_start"] ?? "";
    $work_end = $data["work_end"] ?? "";
    $service_ids = $data["service_ids"] ?? [];

    if (!$id || !$name || !$specialty || !$intro || !$work_start || !$work_end) {
        respond([
            "status" => "error",
            "message" => "Hiányzó adatok"
        ]);
    }

    if (!is_array($service_ids)) {
        $service_ids = [];
    }

    $conn->begin_transaction();

    $stmt = $conn->prepare("
        UPDATE stylists
        SET 
            name = ?,
            specialty = ?,
            intro = ?,
            image_url = ?,
            work_start = ?,
            work_end = ?
        WHERE id = ?
    ");

    $stmt->bind_param(
        "ssssssi",
        $name,
        $specialty,
        $intro,
        $image_url,
        $work_start,
        $work_end,
        $id
    );

    if (!$stmt->execute()) {
        $conn->rollback();

        respond([
            "status" => "error",
            "message" => $conn->error
        ]);
    }

    if (!save_stylist_services($conn, $id, $service_ids)) {
        $conn->rollback();

        respond([
            "status" => "error",
            "message" => $conn->error
        ]);
    }

    $conn->commit();

    respond([
        "status" => "success",
        "message" => "Fodrász módosítva",
        "data" => [
            "id" => $id
        ]
    ]);
}

// =====================================================
// FODRÁSZ TÖRLÉSE / INAKTIVÁLÁSA
// POST: stylists.php?action=delete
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
        UPDATE stylists
        SET is_active = 0
        WHERE id = ?
    ");

    $stmt->bind_param("i", $id);

    respond(
        $stmt->execute()
            ? [
                "status" => "success",
                "message" => "Fodrász inaktiválva",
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
