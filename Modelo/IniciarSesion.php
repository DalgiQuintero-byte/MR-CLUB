<?php

session_start();

header("Content-Type: application/json; charset=utf-8");

try {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        http_response_code(405);
        throw new Exception("Método HTTP no permitido.");
    }

    /* Leer el contenido JSON del cuerpo de la solicitud */
    $datos = json_decode(file_get_contents('php://input'), true);

    if (!is_array($datos) || json_last_error() !== JSON_ERROR_NONE) {
        http_response_code(400);
        throw new Exception("Datos inválidos.");
    }

    $email = $datos['email'] ?? "";
    $contraseña = $datos['contrasena'] ?? $datos['contraseña'] ?? "";

    require_once __DIR__ . '/../Config/conexion.php';
    $conexion = (new conexion())->conectar();

    $consulta = $conexion->prepare("SELECT * FROM asociados WHERE email = :email");
    $consulta->execute([':email' => $email]);
    $asociado = $consulta->fetch();

    if (!$asociado || empty($asociado['contrasena']) || !password_verify($contraseña, $asociado['contrasena'])) {
        throw new Exception("Email o contraseña incorrectos.");
    }

    $_SESSION["rol"] = strtolower($asociado['rol']);
    $_SESSION["documento"] = $asociado['documento'];
    $_SESSION["nombres"] = $asociado['nombres'] ?? "";
    $_SESSION["apellidos"] = $asociado['apellidos'] ?? "";
    if (isset($asociado['idAsociado'])) {
        $_SESSION["idAsociado"] = $asociado['idAsociado'];
    }

    $nombreCompleto = trim(($asociado["nombres"] ?? "") . " " . ($asociado["apellidos"] ?? ""));

    echo json_encode([
        "success" => true,
        "rol" => $_SESSION["rol"],
        "documento" => $_SESSION["documento"],
        "nombres" => $nombreCompleto,
    ]);

} catch (PDOException $e) {
    $errorMenssage = "error:" . $e->getMessage();
    echo json_encode([
        "success" => false,
        "mensaje" => $errorMenssage
    ]);

} catch (Exception $e) {
    echo json_encode([
        "success" => false,
        "mensaje" => $e->getMessage()
    ]);
}