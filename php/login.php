<?php
session_start();
include "db.php";

$data = json_decode(file_get_contents("php://input"), true);

$email = trim($data["email"] ?? "");
$password = $data["password"] ?? "";

if (!$email || !$password) {
    echo json_encode([
        "status" => "error",
        "message" => "Hiányzó adatok"
    ]);
    exit;
}

$stmt = $conn->prepare("SELECT id, name, email, password_hash, role FROM admins WHERE email = ?");
$stmt->bind_param("s", $email);
$stmt->execute();

$result = $stmt->get_result();
$admin = $result->fetch_assoc();

if (!$admin || !password_verify($password, $admin["password_hash"])) {
    echo json_encode([
        "status" => "error",
        "message" => "Hibás email vagy jelszó"
    ]);
    exit;
}

session_regenerate_id(true);

$_SESSION["admin"] = [
    "id" => $admin["id"],
    "name" => $admin["name"],
    "email" => $admin["email"],
    "role" => $admin["role"]
];

echo json_encode([
    "status" => "success",
    "message" => "Sikeres belépés",
    "admin" => $_SESSION["admin"]
]);
?>