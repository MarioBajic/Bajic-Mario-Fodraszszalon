<?php
header("Content-Type: application/json; charset=UTF-8");

$uploadDir = "../img/Stylist/";

if (!isset($_FILES["image"])) {
    echo json_encode([
        "status" => "error",
        "message" => "Nincs feltöltött kép"
    ]);
    exit;
}

$file = $_FILES["image"];
$allowed = ["image/jpeg", "image/png", "image/webp"];

if (!in_array($file["type"], $allowed)) {
    echo json_encode([
        "status" => "error",
        "message" => "Csak JPG, PNG vagy WEBP kép tölthető fel"
    ]);
    exit;
}

$extension = pathinfo($file["name"], PATHINFO_EXTENSION);
$fileName = uniqid("stylist_", true) . "." . $extension;
$targetPath = $uploadDir . $fileName;

if (!move_uploaded_file($file["tmp_name"], $targetPath)) {
    echo json_encode([
        "status" => "error",
        "message" => "Nem sikerült feltölteni a képet"
    ]);
    exit;
}

echo json_encode([
    "status" => "success",
    "path" => "img/Stylist/" . $fileName
]);
?>