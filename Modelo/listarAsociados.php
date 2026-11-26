<?php
header("Content-Type: application/json; charset=utf-8");
require_once __DIR__ . '/../Config/conexion.php';

try {
    if ($_SERVER["REQUEST_METHOD"] !== "GET") {
        http_response_code(405);
        echo json_encode([
            "success" => false,
            "mensaje" => "Método HTTP no permitido"
        ]);
        exit;
    }

    $conexionDB = new conexion();
    $pdo = $conexionDB->conectar();

    // Si en tu tabla asociados la PK es idAsociado, la incluimos; si es id_asociado, cámbialo aquí
$sql = "SELECT idAsociado, documento, nombres, apellidos FROM asociados ORDER BY nombres ASC, apellidos ASC";    $stmt = $pdo->prepare($sql);
    $stmt->execute();
    $asociados = $stmt->fetchAll();

    echo json_encode([
        "success" => true,
        "asociados" => $asociados
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "mensaje" => "Error al consultar los asociados: " . $e->getMessage()
    ]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "mensaje" => "Error inesperado: " . $e->getMessage()
    ]);
}