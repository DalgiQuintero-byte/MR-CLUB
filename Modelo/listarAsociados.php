<?php
header("Content-Type: application/json; charset=utf-8");
require_once __DIR__ . '/Asociados.php';

try {
    if ($_SERVER["REQUEST_METHOD"] !== "GET") {
        http_response_code(405);
        echo json_encode([
            "success" => false,
            "mensaje" => "Método HTTP no permitido"
        ]);
        exit;
    }

    $modeloAsociado = new Asociado();
    $asociados = $modeloAsociado->listarTodos();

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