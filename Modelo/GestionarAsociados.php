<?php
header("Content-Type: application/json; charset=utf-8");
require_once __DIR__ . '/../Config/conexion.php';

function obtenerColumnas(PDO $pdo, string $tabla): array
{
    $stmt = $pdo->query("SHOW COLUMNS FROM `{$tabla}`");
    return $stmt ? array_column($stmt->fetchAll(), 'Field') : [];
}

try {
    $conexionDB = new conexion();
    $pdo = $conexionDB->conectar();
    $metodo = $_SERVER["REQUEST_METHOD"];
    $columnasDB = obtenerColumnas($pdo, 'asociados');

    if ($metodo === "GET") {
        $stmt = $pdo->query("SELECT * FROM asociados ORDER BY idAsociado DESC");
        echo json_encode([
            "success" => true,
            "asociados" => $stmt->fetchAll()
        ]);
        exit;
    }

    if ($metodo === "PUT") {
        $datos = json_decode(file_get_contents("php://input"), true);
        if (!is_array($datos) || json_last_error() !== JSON_ERROR_NONE) {
            http_response_code(400);
            echo json_encode(["success" => false, "mensaje" => "JSON inválido."]);
            exit;
        }

        $idAsociado = isset($datos['idAsociado']) ? (int)$datos['idAsociado'] : 0;
        $documento = trim($datos['documento'] ?? '');
        $nombres = trim($datos['nombres'] ?? '');
        $apellidos = trim($datos['apellidos'] ?? '');

        if ($idAsociado <= 0 || $documento === '' || $nombres === '' || $apellidos === '') {
            http_response_code(400);
            echo json_encode(["success" => false, "mensaje" => "ID, documento, nombres y apellidos son obligatorios."]);
            exit;
        }

        $mapaCampos = [
            'documento'           => $documento,
            'nombres'             => $nombres,
            'apellidos'           => $apellidos,
            'fechaNacimiento'     => trim($datos['fechaNacimiento'] ?? '') ?: null,
            'genero'              => trim($datos['genero'] ?? '') ?: null,
            'ciudad'              => trim($datos['ciudad'] ?? '') ?: null,
            'direccionResidencia' => trim($datos['direccionResidencia'] ?? '') ?: null,
            'telefono'            => trim($datos['telefono'] ?? '') ?: null,
            'email'               => trim($datos['email'] ?? '') ?: null
        ];

        $sets = [];
        $params = [':idAsociado' => $idAsociado];

        foreach ($mapaCampos as $col => $valor) {
            if (in_array($col, $columnasDB, true)) {
                $sets[] = "`{$col}` = :{$col}";
                $params[":{$col}"] = $valor;
            }
        }

        $sql = "UPDATE asociados SET " . implode(', ', $sets) . " WHERE idAsociado = :idAsociado";
        $stmt = $pdo->prepare($sql);
        $ok = $stmt->execute($params);

        http_response_code($ok ? 200 : 500);
        echo json_encode([
            "success" => $ok,
            "mensaje" => $ok ? "¡Asociado actualizado correctamente!" : "No se pudo actualizar el asociado."
        ]);
        exit;
    }

    if ($metodo === "DELETE") {
        $id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
        if ($id <= 0) {
            http_response_code(400);
            echo json_encode(["success" => false, "mensaje" => "ID de asociado inválido."]);
            exit;
        }

        $stmt = $pdo->prepare("DELETE FROM asociados WHERE idAsociado = :id");
        $ok = $stmt->execute([':id' => $id]);

        http_response_code($ok ? 200 : 500);
        echo json_encode([
            "success" => $ok,
            "mensaje" => $ok ? "Asociado eliminado correctamente." : "No se pudo eliminar el asociado."
        ]);
        exit;
    }

    http_response_code(405);
    echo json_encode(["success" => false, "mensaje" => "Método HTTP no permitido."]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["success" => false, "mensaje" => "Error de base de datos: " . $e->getMessage()]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["success" => false, "mensaje" => "Error: " . $e->getMessage()]);
}