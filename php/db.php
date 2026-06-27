<?php
header("Content-Type: application/json; charset=UTF-8");

$conn = new mysqli("localhost", "root", "", "luxhair");

if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode([
        "status" => "error",
        "message" => "Adatbázis kapcsolódási hiba"
    ]);
    exit;
}

$conn->set_charset("utf8mb4");
?>