<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}
header("Content-Type: application/json; charset=utf-8");
require_once __DIR__ . '/../Config/conexion.php';

function resolverTablaPagosPrestamos(PDO $pdo): ?string
{
    $candidatas = ['pagos', 'pagos_prestamos', 'pago', 'cuotas', 'pagos_cuotas', 'detalle_pagos'];
    foreach ($candidatas as $nombre) {
        $stmt = $pdo->prepare("SHOW TABLES LIKE :tabla");
        $stmt->execute([':tabla' => $nombre]);
        if ($stmt->fetch()) {
            return $nombre;
        }
    }

    $sql = "SELECT TABLE_NAME
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE()
              AND COLUMN_NAME IN ('valorCuota', 'fechaPago', 'idPrestamo')
            GROUP BY TABLE_NAME
            HAVING COUNT(DISTINCT COLUMN_NAME) = 3
            LIMIT 1";
    $stmtCol = $pdo->query($sql);
    $fila = $stmtCol ? $stmtCol->fetch(PDO::FETCH_ASSOC) : false;
    if ($fila && !empty($fila['TABLE_NAME'])) {
        return (string)$fila['TABLE_NAME'];
    }

    return null;
}

try {
    $conexionDB = new conexion();
    $pdo = $conexionDB->conectar();

    $metodo = $_SERVER["REQUEST_METHOD"];
    $tablaPagos = resolverTablaPagosPrestamos($pdo);

    // LISTAR PRÉSTAMOS Y SOLICITUDES
    if ($metodo === "GET") {
        if ($tablaPagos !== null) {
            $sql = "SELECT
                        p.idPrestamo,
                        p.idAsociado,
                        a.documento,
                        CONCAT(a.nombres, ' ', a.apellidos) AS nombreAsociado,
                        p.valorPrestamo,
                        p.tasaInteres,
                        p.numeroCuotas,
                        p.fechaPrestamo,
                        COALESCE((
                            SELECT SUM(pg.valorCuota)
                            FROM `{$tablaPagos}` pg
                            WHERE pg.idPrestamo = p.idPrestamo
                        ), 0) AS totalAbonado
                    FROM prestamos p
                    INNER JOIN asociados a ON p.idAsociado = a.idAsociado
                    ORDER BY p.idPrestamo DESC";
        } else {
            $sql = "SELECT
                        p.idPrestamo,
                        p.idAsociado,
                        a.documento,
                        CONCAT(a.nombres, ' ', a.apellidos) AS nombreAsociado,
                        p.valorPrestamo,
                        p.tasaInteres,
                        p.numeroCuotas,
                        p.fechaPrestamo,
                        0 AS totalAbonado
                    FROM prestamos p
                    INNER JOIN asociados a ON p.idAsociado = a.idAsociado
                    ORDER BY p.idPrestamo DESC";
        }

        $stmt = $pdo->prepare($sql);
        $stmt->execute();
        $prestamos = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($prestamos as &$pr) {
            $monto = (float)($pr['valorPrestamo'] ?? 0);
            $cuotas = max(1, (int)($pr['numeroCuotas'] ?? 1));
            $tasa = (float)($pr['tasaInteres'] ?? 0);
            $abonado = (float)($pr['totalAbonado'] ?? 0);

            $totalPagar = round($monto + ($monto * ($tasa / 100) * $cuotas));
            $saldoPendiente = max(0.0, $totalPagar - $abonado);

            $pr['totalAbonado'] = $abonado;
            $pr['totalPagar'] = $totalPagar;
            $pr['saldoPendiente'] = $saldoPendiente;
            $pr['estadoPrestamo'] = $saldoPendiente <= 0 ? 'Pagado' : 'Activo';
        }
        unset($pr);

        $solicitudes = [];
        try {
            $sqlSol = "SELECT
                            s.idSolicitud,
                            s.idAsociado,
                            s.fechaSolicitud,
                            s.fechaRespuesta,
                            s.valorSolicitado,
                            s.numeroCuotas,
                            s.tasaInteres,
                            s.estado,
                            CONCAT(a.nombres, ' ', a.apellidos) AS nombreAsociado
                        FROM solicitudes_prestamo s
                        INNER JOIN asociados a ON s.idAsociado = a.idAsociado
                        ORDER BY s.idSolicitud DESC";
            $stmtSol = $pdo->prepare($sqlSol);
            $stmtSol->execute();
            $solicitudes = $stmtSol->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $eSol) {
            $solicitudes = [];
        }

        echo json_encode([
            "success" => true,
            "prestamos" => $prestamos,
            "solicitudes" => $solicitudes
        ]);
        exit;
    }

    // GUARDAR PRÉSTAMO DIRECTO DEL ADMIN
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
        $resumen = $stmtResumen->fetch(PDO::FETCH_ASSOC);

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
        $decision = strtolower(trim($datos['decision'] ?? ''));

        if ($idSolicitud <= 0 || !in_array($decision, ['aprobar', 'rechazar', 'aprobado', 'rechazado'], true)) {
            http_response_code(400);
            echo json_encode(["success" => false, "mensaje" => "Datos de solicitud inválidos"]);
            exit;
        }

        $nuevoEstado = in_array($decision, ['aprobar', 'aprobado'], true) ? 'aprobado' : 'rechazado';

        $pdo->beginTransaction();

        $stmtSol = $pdo->prepare("SELECT * FROM solicitudes_prestamo WHERE idSolicitud = :id FOR UPDATE");
        $stmtSol->execute([':id' => $idSolicitud]);
        $solicitud = $stmtSol->fetch(PDO::FETCH_ASSOC);

        if (!$solicitud) {
            $pdo->rollBack();
            http_response_code(404);
            echo json_encode(["success" => false, "mensaje" => "La solicitud no existe"]);
            exit;
        }

        $estadoActual = strtolower((string)($solicitud['estado'] ?? 'pendiente'));
        if ($estadoActual !== '' && $estadoActual !== 'pendiente') {
            $pdo->rollBack();
            http_response_code(409);
            echo json_encode(["success" => false, "mensaje" => "Esta solicitud ya fue procesada ({$estadoActual})"]);
            exit;
        }

        $stmtUpd = $pdo->prepare("UPDATE solicitudes_prestamo
                                SET estado = :estado, fechaRespuesta = NOW()
                                WHERE idSolicitud = :id");
        $stmtUpd->execute([':estado' => $nuevoEstado, ':id' => $idSolicitud]);

        if ($nuevoEstado === 'aprobado') {
            $sqlInsPrestamo = "INSERT INTO prestamos
                                (valorPrestamo, tasaInteres, numeroCuotas, fechaPrestamo, idAsociado)
                                VALUES
                                (:valorPrestamo, :tasaInteres, :numeroCuotas, CURDATE(), :idAsociado)";
            $stmtInsPrestamo = $pdo->prepare($sqlInsPrestamo);
            $stmtInsPrestamo->execute([
                ':valorPrestamo' => $solicitud['valorSolicitado'],
                ':tasaInteres'   => $solicitud['tasaInteres'],
                ':numeroCuotas'  => $solicitud['numeroCuotas'],
                ':idAsociado'    => $solicitud['idAsociado']
            ]);
        }

        $pdo->commit();

        echo json_encode([
            "success" => true,
            "mensaje" => $nuevoEstado === 'aprobado'
                ? "Solicitud aprobada y préstamo registrado correctamente."
                : "Solicitud rechazada."
        ]);
        exit;
    }

    http_response_code(405);
    echo json_encode(["success" => false, "mensaje" => "Método HTTP no permitido"]);

} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    echo json_encode(["success" => false, "mensaje" => "Error de base de datos: " . $e->getMessage()]);
} catch (Exception $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    echo json_encode(["success" => false, "mensaje" => "Error: " . $e->getMessage()]);
}