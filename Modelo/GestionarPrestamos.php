<?php
header("Content-Type: application/json; charset=utf-8");
require_once __DIR__ . '/../Config/conexion.php';

try {
    $conexionDB = new conexion();
    $pdo = $conexionDB->conectar();

    $metodo = $_SERVER["REQUEST_METHOD"];

    // LISTAR PRÉSTAMOS Y SOLICITUDES
    if ($metodo === "GET") {
        $sql = "SELECT 
                    p.idPrestamo,
                    p.idAsociado,
                    a.documento,
                    CONCAT(a.nombres, ' ', a.apellidos) AS nombreAsociado,
                    p.valorPrestamo,
                    p.tasaInteres,
                    p.numeroCuotas,
                    p.fechaPrestamo
                FROM prestamos p
                INNER JOIN asociados a ON p.idAsociado = a.idAsociado
                ORDER BY p.idPrestamo DESC";

        $stmt = $pdo->prepare($sql);
        $stmt->execute();
        $prestamos = $stmt->fetchAll();

        $solicitudes = [];
        try {
            $sqlSol = "SELECT 
                            s.idSolicitud,
                            s.fechaSolicitud,
                            s.valorSolicitado,
                            s.numeroCuotas,
                            s.tasaInteres,
                            s.estado,
                            CONCAT(a.nombres, ' ', a.apellidos) AS nombreAsociado
                        FROM solicitudes_prestamo s
                        INNER JOIN asociados a ON s.idAsociado = a.idAsociado
                        ORDER BY s.fechaSolicitud DESC";
            $stmtSol = $pdo->prepare($sqlSol);
            $stmtSol->execute();
            $solicitudes = $stmtSol->fetchAll();
        } catch (PDOException $eSol) {
            // Si aún no existe la tabla solicitudes_prestamo, continúa sin bloquear préstamos
            $solicitudes = [];
        }

        echo json_encode([
            "success" => true,
            "prestamos" => $prestamos,
            "solicitudes" => $solicitudes
        ]);
        exit;
    }

    // GUARDAR PRÉSTAMO (Conserva tus reglas y validaciones)
    if ($metodo === "POST") {
        $json = file_get_contents("php://input");
        $datos = json_decode($json, true);

        if (!is_array($datos) || json_last_error() !== JSON_ERROR_NONE) {
            http_response_code(400);
            echo json_encode(["success" => false, "mensaje" => "Datos JSON inválidos"]);
            exit;
        }

        $idAsociado = isset($datos['idAsociado']) ? (int)$datos['idAsociado'] : 0;
        $valorPrestamo = isset($datos['valorPrestamo']) ? (float)$datos['valorPrestamo'] : 0;
        $fechaPrestamo = trim($datos['fechaPrestamo'] ?? '');
        $tasaInteres = isset($datos['tasaInteres']) ? (float)$datos['tasaInteres'] : -1;
        $numeroCuotas = isset($datos['numeroCuotas']) ? (int)$datos['numeroCuotas'] : 0;

        if ($idAsociado <= 0 || $valorPrestamo <= 0 || $fechaPrestamo === '' || $tasaInteres < 0 || $numeroCuotas < 1) {
            http_response_code(400);
            echo json_encode(["success" => false, "mensaje" => "Completa todos los campos obligatorios correctamente"]);
            exit;
        }

        if ($valorPrestamo > 80000000) {
            http_response_code(400);
            echo json_encode(["success" => false, "mensaje" => "El préstamo no puede superar $80.000.000"]);
            exit;
        }

        $stmtAsoc = $pdo->prepare("SELECT idAsociado FROM asociados WHERE idAsociado = :id LIMIT 1");
        $stmtAsoc->execute([':id' => $idAsociado]);
        if (!$stmtAsoc->fetch()) {
            http_response_code(404);
            echo json_encode(["success" => false, "mensaje" => "El asociado seleccionado no existe"]);
            exit;
        }

        $stmtResumen = $pdo->prepare("
            SELECT COUNT(*) AS totalPrestamos, COALESCE(SUM(valorPrestamo), 0) AS montoTotal
            FROM prestamos
            WHERE idAsociado = :id
        ");
        $stmtResumen->execute([':id' => $idAsociado]);
        $resumen = $stmtResumen->fetch();

        if ((int)$resumen['totalPrestamos'] >= 3) {
            http_response_code(400);
            echo json_encode(["success" => false, "mensaje" => "El asociado ya tiene el máximo de 3 préstamos"]);
            exit;
        }

        $montoActual = (float)$resumen['montoTotal'];
        if (($montoActual + $valorPrestamo) > 80000000) {
            http_response_code(400);
            echo json_encode([
                "success" => false,
                "mensaje" => "Supera el límite de $80.000.000. Monto actual: $" . number_format($montoActual, 0, ',', '.')
            ]);
            exit;
        }

        $sqlInsert = "INSERT INTO prestamos 
            (valorPrestamo, tasaInteres, numeroCuotas, fechaPrestamo, idAsociado)
            VALUES 
            (:valorPrestamo, :tasaInteres, :numeroCuotas, :fechaPrestamo, :idAsociado)";

        $stmtInsert = $pdo->prepare($sqlInsert);
        $ok = $stmtInsert->execute([
            ':valorPrestamo' => $valorPrestamo,
            ':tasaInteres'   => $tasaInteres,
            ':numeroCuotas'  => $numeroCuotas,
            ':fechaPrestamo' => $fechaPrestamo,
            ':idAsociado'    => $idAsociado
        ]);

        if ($ok) {
            http_response_code(201);
            echo json_encode([
                "success" => true,
                "mensaje" => "¡Préstamo registrado correctamente!",
                "idPrestamo" => $pdo->lastInsertId()
            ]);
        } else {
            http_response_code(500);
            echo json_encode(["success" => false, "mensaje" => "No se pudo guardar el préstamo"]);
        }
        exit;
    }

    // APROBAR O RECHAZAR SOLICITUD DE PRÉSTAMO
    if ($metodo === "PATCH") {
        $datos = json_decode(file_get_contents("php://input"), true);
        $idSolicitud = isset($datos['idSolicitud']) ? (int)$datos['idSolicitud'] : 0;
        $decision = $datos['decision'] ?? '';

        if ($idSolicitud <= 0 || !in_array($decision, ['Aprobado', 'Rechazado'], true)) {
            http_response_code(400);
            echo json_encode(["success" => false, "mensaje" => "Datos de solicitud inválidos"]);
            exit;
        }

        $stmtUpd = $pdo->prepare("UPDATE solicitudes_prestamo SET estado = :estado WHERE idSolicitud = :id");
        $stmtUpd->execute([':estado' => $decision, ':id' => $idSolicitud]);

        echo json_encode([
            "success" => true,
            "mensaje" => "Solicitud actualizada a estado: {$decision}"
        ]);
        exit;
    }

    http_response_code(405);
    echo json_encode(["success" => false, "mensaje" => "Método HTTP no permitido"]);

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["success" => false, "mensaje" => "Error de base de datos: " . $e->getMessage()]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["success" => false, "mensaje" => "Error: " . $e->getMessage()]);
}