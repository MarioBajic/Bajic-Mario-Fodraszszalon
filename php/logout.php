<?php
session_start();
header("Content-Type: application/json; charset=UTF-8");

if (!isset($_SESSION["admin"])) {
    echo json_encode([
        "status" => "error",
        "isAdmin" => false
    ]);
    exit;
}

echo json_encode([
    "status" => "success",
    "isAdmin" => true,
    "admin" => $_SESSION["admin"]
]);
?>