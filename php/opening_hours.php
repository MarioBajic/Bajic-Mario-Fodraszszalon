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
// HETI NYITVATARTÁS LISTÁZÁSA
// GET: opening_hours.php?action=list
// =====================================================

if ($action === "list") {
    $days = [
        1 => "Hétfő",
        2 => "Kedd",
        3 => "Szerda",
        4 => "Csütörtök",
        5 => "Péntek",
        6 => "Szombat",
        7 => "Vasárnap"
    ];

    $result = $conn->query("
        SELECT day_of_week, open_time, close_time, is_closed
        FROM opening_hours
        ORDER BY day_of_week ASC
    ");

    if (!$result) {
        respond([
            "status" => "error",
            "message" => $conn->error
        ]);
    }

    $opening_hours = [];

    while ($row = $result->fetch_assoc()) {
        $day = intval($row["day_of_week"]);

        $opening_hours[] = [
            "day_of_week" => $day,
            "day_name" => $days[$day] ?? "",
            "open_time" => $row["open_time"],
            "close_time" => $row["close_time"],
            "is_closed" => intval($row["is_closed"])
        ];
    }

    respond([
        "status" => "success",
        "data" => $opening_hours,
        "opening_hours" => $opening_hours
    ]);
}

// =====================================================
// HETI NYITVATARTÁS MÓDOSÍTÁSA
// POST: opening_hours.php?action=update
// =====================================================

if ($action === "update") {
    require_admin();

    $data = json_input();

    $day = intval($data["day_of_week"] ?? 0);
    $open = $data["open_time"] ?? null;
    $close = $data["close_time"] ?? null;
    $closed = intval($data["is_closed"] ?? 0);

    if ($day < 1 || $day > 7) {
        respond([
            "status" => "error",
            "message" => "Érvénytelen nap"
        ]);
    }

    if ($closed === 1) {
        $open = null;
        $close = null;
    }

    if ($closed === 0 && (!$open || !$close)) {
        respond([
            "status" => "error",
            "message" => "Nyitott napnál kötelező a nyitási és zárási idő."
        ]);
    }

    $stmt = $conn->prepare("
        UPDATE opening_hours
        SET open_time = ?, close_time = ?, is_closed = ?
        WHERE day_of_week = ?
    ");

    $stmt->bind_param("ssii", $open, $close, $closed, $day);

    respond(
        $stmt->execute()
            ? [
                "status" => "success",
                "message" => "Nyitvatartás mentve",
                "data" => [
                    "day_of_week" => $day
                ]
            ]
            : [
                "status" => "error",
                "message" => $conn->error
            ]
    );
}

// =====================================================
// KIVÉTELES NAPOK LISTÁZÁSA
// GET: opening_hours.php?action=special_days
// =====================================================

if ($action === "special_days") {
    $result = $conn->query("
        SELECT id, special_date, open_time, close_time, is_closed, note
        FROM special_opening_days
        ORDER BY special_date ASC
    ");

    if (!$result) {
        respond([
            "status" => "error",
            "message" => $conn->error
        ]);
    }

    $special_days = [];

    while ($row = $result->fetch_assoc()) {
        $special_days[] = [
            "id" => intval($row["id"]),
            "special_date" => $row["special_date"],
            "open_time" => $row["open_time"],
            "close_time" => $row["close_time"],
            "is_closed" => intval($row["is_closed"]),
            "note" => $row["note"]
        ];
    }

    respond([
        "status" => "success",
        "data" => $special_days,
        "special_days" => $special_days
    ]);
}

// =====================================================
// ÚJ KIVÉTELES NAP LÉTREHOZÁSA
// POST: opening_hours.php?action=add_special_day
// =====================================================

if ($action === "add_special_day") {
    require_admin();

    $data = json_input();

    $special_date = $data["special_date"] ?? "";
    $open_time = $data["open_time"] ?? null;
    $close_time = $data["close_time"] ?? null;
    $is_closed = intval($data["is_closed"] ?? 0);
    $note = trim($data["note"] ?? "");

    if (!$special_date) {
        respond([
            "status" => "error",
            "message" => "Hiányzó dátum"
        ]);
    }

    if ($is_closed === 1) {
        $open_time = null;
        $close_time = null;
    }

    if ($is_closed === 0 && (!$open_time || !$close_time)) {
        respond([
            "status" => "error",
            "message" => "Nyitott kivételes napnál kötelező a nyitási és zárási idő."
        ]);
    }

    $stmt = $conn->prepare("
        INSERT INTO special_opening_days
        (special_date, open_time, close_time, is_closed, note)
        VALUES (?, ?, ?, ?, ?)
    ");

    $stmt->bind_param(
        "sssis",
        $special_date,
        $open_time,
        $close_time,
        $is_closed,
        $note
    );

    respond(
        $stmt->execute()
            ? [
                "status" => "success",
                "message" => "Kivételes nap létrehozva",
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
// KIVÉTELES NAP SZERKESZTÉSE
// POST: opening_hours.php?action=update_special_day
// =====================================================

if ($action === "update_special_day") {
    require_admin();

    $data = json_input();

    $id = intval($data["id"] ?? 0);
    $special_date = $data["special_date"] ?? "";
    $open_time = $data["open_time"] ?? null;
    $close_time = $data["close_time"] ?? null;
    $is_closed = intval($data["is_closed"] ?? 0);
    $note = trim($data["note"] ?? "");

    if (!$id || !$special_date) {
        respond([
            "status" => "error",
            "message" => "Hiányzó adatok"
        ]);
    }

    if ($is_closed === 1) {
        $open_time = null;
        $close_time = null;
    }

    if ($is_closed === 0 && (!$open_time || !$close_time)) {
        respond([
            "status" => "error",
            "message" => "Nyitott kivételes napnál kötelező a nyitási és zárási idő."
        ]);
    }

    $stmt = $conn->prepare("
        UPDATE special_opening_days
        SET special_date = ?, open_time = ?, close_time = ?, is_closed = ?, note = ?
        WHERE id = ?
    ");

    $stmt->bind_param(
        "sssisi",
        $special_date,
        $open_time,
        $close_time,
        $is_closed,
        $note,
        $id
    );

    respond(
        $stmt->execute()
            ? [
                "status" => "success",
                "message" => "Kivételes nap módosítva",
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
// KIVÉTELES NAP TÖRLÉSE
// POST: opening_hours.php?action=delete_special_day
// =====================================================

if ($action === "delete_special_day") {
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
        DELETE FROM special_opening_days
        WHERE id = ?
    ");

    $stmt->bind_param("i", $id);

    respond(
        $stmt->execute()
            ? [
                "status" => "success",
                "message" => "Kivételes nap törölve",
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
?>