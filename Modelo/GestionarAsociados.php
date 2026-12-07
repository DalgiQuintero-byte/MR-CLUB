<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

header("Content-Type: application/json; charset=utf-8");
require_once __DIR__ . '/Asociados.php';
require_once __DIR__ . '/../Config/conexion.php';

try {
    $metodo = $_SERVER["REQUEST_METHOD"];

    if ($metodo === "GET") {
        $documentoSesion = $_SESSION['documento'] ?? '';
        $idAsociadoSesion = $_SESSION['idAsociado'] ?? null;

        if ($documentoSesion === '' && empty($idAsociadoSesion)) {
            http_response_code(401);
            echo json_encode([
                "success" => false,
                "mensaje" => "No hay una sesión activa de asociado."
            ]);
            exit;
        }

        $conexion = (new conexion())->conectar();

        if (!empty($idAsociadoSesion)) {
            $stmt = $conexion->prepare("SELECT * FROM asociados WHERE idAsociado = :id LIMIT 1");
            $stmt->execute([':id' => $idAsociadoSesion]);
        } else {
            $stmt = $conexion->prepare("SELECT * FROM asociados WHERE documento = :documento LIMIT 1");
            $stmt->execute([':documento' => $documentoSesion]);
        }

        $asociado = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$asociado) {
            http_response_code(404);
            echo json_encode([
                "success" => false,
                "mensaje" => "No se encontraron los datos del asociado en sesión."
            ]);
            exit;
        }

        unset($asociado['contrasena']);

        echo json_encode([
            "success" => true,
            "documentoSesion" => $documentoSesion,
            "asociado" => $asociado,
            "asociados" => [$asociado]
        ]);
        exit;
    }

    if ($metodo === "PUT") {
        $json = file_get_contents("php://input");
        $datos = json_decode($json, true);

        if (!is_array($datos) || json_last_error() !== JSON_ERROR_NONE) {
            http_response_code(400);
            throw new Exception("Datos inválidos");
        }

        $documento = trim((string)($datos['documento'] ?? $_SESSION['documento'] ?? ''));
        $nombres = trim((string)($datos['nombres'] ?? ''));
        $apellidos = trim((string)($datos['apellidos'] ?? ''));
        $fechaNacimiento = trim((string)($datos['fechaNacimiento'] ?? ''));
        $genero = trim((string)($datos['genero'] ?? ''));
        $ciudad = trim((string)($datos['ciudad'] ?? ''));
        $direccionResidencia = trim((string)($datos['direccionResidencia'] ?? ''));
        $telefono = trim((string)($datos['telefono'] ?? ''));
        $email = trim((string)($datos['email'] ?? ''));
        $idAsociado = isset($datos['idAsociado']) ? (int)$datos['idAsociado'] : 0;

        if ($documento === '' || $nombres === '' || $apellidos === '') {
            http_response_code(400);
            throw new Exception("Documento, nombres y apellidos son obligatorios.");
        }

        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            http_response_code(400);
            throw new Exception("Formato de email inválido");
        }

        $conexion = (new conexion())->conectar();

        if ($idAsociado > 0) {
            $sql = "UPDATE asociados SET
                        documento = :documento,
                        nombres = :nombres,
                        apellidos = :apellidos,
                        fechaNacimiento = :fechaNacimiento,
                        genero = :genero,
                        ciudad = :ciudad,
                        direccionResidencia = :direccionResidencia,
                        telefono = :telefono,
                        email = :email
                    WHERE idAsociado = :idAsociado";
            $stmt = $conexion->prepare($sql);
            $ok = $stmt->execute([
                ':documento' => $documento,
                ':nombres' => $nombres,
                ':apellidos' => $apellidos,
                ':fechaNacimiento' => $fechaNacimiento !== '' ? $fechaNacimiento : null,
                ':genero' => $genero,
                ':ciudad' => $ciudad,
                ':direccionResidencia' => $direccionResidencia,
                ':telefono' => $telefono,
                ':email' => $email,
                ':idAsociado' => $idAsociado
            ]);
        } else {
            $sql = "UPDATE asociados SET
                        nombres = :nombres,
                        apellidos = :apellidos,
                        fechaNacimiento = :fechaNacimiento,
                        genero = :genero,
                        ciudad = :ciudad,
                        direccionResidencia = :direccionResidencia,
                        telefono = :telefono,
                        email = :email
                    WHERE documento = :documento";
            $stmt = $conexion->prepare($sql);
            $ok = $stmt->execute([
                ':nombres' => $nombres,
                ':apellidos' => $apellidos,
                ':fechaNacimiento' => $fechaNacimiento !== '' ? $fechaNacimiento : null,
                ':genero' => $genero,
                ':ciudad' => $ciudad,
                ':direccionResidencia' => $direccionResidencia,
                ':telefono' => $telefono,
                ':email' => $email,
                ':documento' => $documento
            ]);
        }

        if ($ok) {
            $_SESSION['nombres'] = $nombres;
            $_SESSION['apellidos'] = $apellidos;
            $_SESSION['documento'] = $documento;
            echo json_encode([
                "success" => true,
                "mensaje" => "¡Datos actualizados correctamente en la base de datos!"
            ]);
        } else {
            http_response_code(500);
            echo json_encode([
                "success" => false,
                "mensaje" => "No se pudieron actualizar los datos."
            ]);
        }
        exit;
    }

    if ($metodo !== "POST") {
        http_response_code(405);
        throw new Exception("Método HTTP no permitido");
    }

    $json = file_get_contents("php://input");
    $datos = json_decode($json, true);

    if (!is_array($datos) || json_last_error() !== JSON_ERROR_NONE) {
        http_response_code(400);
        throw new Exception("Datos inválidos");
    }

    $campos = ['documento', 'nombres', 'apellidos', 'fechaNacimiento', 'direccionResidencia', 'ciudad', 'telefono', 'email', 'contrasena', 'genero'];

    foreach ($campos as $campo) {
        if (!isset($datos[$campo]) || trim((string)$datos[$campo]) === '') {
            http_response_code(400);
            throw new Exception("Falta el campo requerido: " . $campo);
        }
    }

    if (!filter_var($datos['email'], FILTER_VALIDATE_EMAIL)) {
        http_response_code(400);
        throw new Exception("Formato de email inválido");
    }

    $asociado = new Asociado($datos);
    $resultado = $asociado->guardar();

    if ($resultado) {
        http_response_code(201);
        echo json_encode(["success" => true, "mensaje" => "Asociado guardado correctamente"]);
    } else {
        http_response_code(500);
        echo json_encode(["success" => false, "mensaje" => "Error al guardar el asociado"]);
    }

} catch (PDOException $e) {
    if ($e->getCode() === '23000') {
        http_response_code(409);
        echo json_encode(["success" => false, "mensaje" => "El documento o correo ya está registrado"]);
    } else {
        http_response_code(500);
        echo json_encode(["success" => false, "mensaje" => "Error en la base de datos: " . $e->getMessage()]);
    }
} catch (Exception $e) {
    if (http_response_code() === 200) {
        http_response_code(400);
    }
    echo json_encode(["success" => false, "mensaje" => $e->getMessage()]);
}