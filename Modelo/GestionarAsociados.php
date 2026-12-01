<?php
header("Content-Type: application/json; charset=utf-8");
require_once __DIR__ . '/Asociados.php';

try {
    $metodo = $_SERVER["REQUEST_METHOD"];
    $modelo = new Asociado();

    if ($metodo === "PUT") {
        $datos = json_decode(file_get_contents("php://input"), true);
        if (!is_array($datos) || empty($datos['idAsociado'])) {
            http_response_code(400);
            throw new Exception("ID de asociado no válido para actualizar.");
        }

        $actualizado = new Asociado($datos);
        if ($actualizado->actualizar()) {
            echo json_encode(["success" => true, "mensaje" => "Asociado actualizado correctamente."]);
        } else {
            http_response_code(500);
            echo json_encode(["success" => false, "mensaje" => "No se pudo actualizar el asociado."]);
        }
        exit;
    }

    if ($metodo === "DELETE") {
        $id = $_GET['idAsociado'] ?? null;
        if (!$id) {
            http_response_code(400);
            throw new Exception("Falta el idAsociado para eliminar.");
        }

        if ($modelo->eliminar($id)) {
            echo json_encode(["success" => true, "mensaje" => "Asociado eliminado correctamente."]);
        } else {
            http_response_code(500);
            echo json_encode(["success" => false, "mensaje" => "No se pudo eliminar el asociado."]);
        }
        exit;
    }

    http_response_code(405);
    echo json_encode(["success" => false, "mensaje" => "Método HTTP no permitido."]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["success" => false, "mensaje" => "Error de base de datos: " . $e->getMessage()]);
} catch (Exception $e) {
    if (http_response_code() === 200) http_response_code(400);
    echo json_encode(["success" => false, "mensaje" => $e->getMessage()]);
}