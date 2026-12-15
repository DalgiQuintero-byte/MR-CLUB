<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

header("Content-Type: application/json; charset=utf-8");
require_once __DIR__ . '/../Config/conexion.php';

function resolverTablaPagos(PDO $pdo): ?string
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

    $tablaPagos = resolverTablaPagos($pdo);

    if ($metodo === "GET") {
        $rol = $_SESSION['rol'] ?? 'usuario';
        $documentoSesion = $_SESSION['documento'] ?? null;
        $idAsociadoSesion = $_SESSION['idAsociado'] ?? null;

        $where = [];
        $params = [];

        if ($rol !== 'admin') {
            if (!empty($idAsociadoSesion)) {
                $where[] = "p.idAsociado = :idAsociado";
                $params[':idAsociado'] = $idAsociadoSesion;
            } elseif (!empty($documentoSesion)) {
                $where[] = "a.documento = :documento";
                $params[':documento'] = $documentoSesion;
            }
        }

        $sqlWhere = count($where) > 0 ? (" WHERE " . implode(" AND ", $where)) : "";

        if ($tablaPagos !== null) {
            $sqlPrestamos = "SELECT
                                p.idPrestamo,
                                p.valorPrestamo,
                                p.numeroCuotas,
                                p.fechaPrestamo,
                                a.documento,
                                CONCAT(a.nombres, ' ', a.apellidos) AS nombreAsociado,
                                GREATEST(
                                    p.valorPrestamo - COALESCE((
                                        SELECT SUM(pg.valorCuota)
                                        FROM `{$tablaPagos}` pg
                                        WHERE pg.idPrestamo = p.idPrestamo
                                    ), 0),
                                    0
                                ) AS saldoPendiente
                             FROM prestamos p
                             INNER JOIN asociados a ON p.idAsociado = a.idAsociado
                             {$sqlWhere}
                             ORDER BY p.idPrestamo DESC";
        } else {
            $sqlPrestamos = "SELECT
                                p.idPrestamo,
                                p.valorPrestamo,
                                p.numeroCuotas,
                                p.fechaPrestamo,
                                a.documento,
                                CONCAT(a.nombres, ' ', a.apellidos) AS nombreAsociado,
                                p.valorPrestamo AS saldoPendiente
                             FROM prestamos p
                             INNER JOIN asociados a ON p.idAsociado = a.idAsociado
                             {$sqlWhere}
                             ORDER BY p.idPrestamo DESC";
        }

        $stmtPrestamos = $pdo->prepare($sqlPrestamos);
        $stmtPrestamos->execute($params);
        $prestamos = $stmtPrestamos->fetchAll(PDO::FETCH_ASSOC);

        $pagos = [];
        if ($tablaPagos !== null) {
            $sqlPagos = "SELECT
                            pg.idPago,
                            pg.idPrestamo,
                            pg.valorCuota,
                            pg.fechaPago,
                            a.documento,
                            CONCAT(a.nombres, ' ', a.apellidos) AS nombreAsociado
                         FROM `{$tablaPagos}` pg
                         INNER JOIN prestamos p ON pg.idPrestamo = p.idPrestamo
                         INNER JOIN asociados a ON p.idAsociado = a.idAsociado
                         {$sqlWhere}
                         ORDER BY pg.idPago DESC";
            $stmtPagos = $pdo->prepare($sqlPagos);
            $stmtPagos->execute($params);
            $pagos = $stmtPagos->fetchAll(PDO::FETCH_ASSOC);
        }

        $totalPrestado = 0.0;
        $saldoPendienteTotal = 0.0;
        $totalCuotas = 0;
        foreach ($prestamos as $pr) {
            $totalPrestado += (float)($pr['valorPrestamo'] ?? 0);
            $saldoPendienteTotal += (float)($pr['saldoPendiente'] ?? 0);
            $totalCuotas += (int)($pr['numeroCuotas'] ?? 0);
        }

        $totalAbonado = 0.0;
        foreach ($pagos as $pg) {
            $totalAbonado += (float)($pg['valorCuota'] ?? 0);
        }

        echo json_encode([
            "success" => true,
            "rol" => $rol,
            "prestamos" => $prestamos,
            "pagos" => $pagos,
            "resumen" => [
                "totalPrestado" => $totalPrestado,
                "totalAbonado" => $totalAbonado,
                "saldoPendiente" => $saldoPendienteTotal,
                "totalCuotas" => $totalCuotas
            ]
        ]);
        exit;
    }

    if ($metodo === "POST") {
        if ($tablaPagos === null) {
            http_response_code(500);
            echo json_encode([
                "success" => false,
                "mensaje" => "No se encontró una tabla con las columnas idPago, valorCuota, fechaPago e idPrestamo en la base de datos."
            ]);
            exit;
        }

        $raw = file_get_contents("php://input");
        $datos = json_decode($raw, true);

        if (!is_array($datos) || json_last_error() !== JSON_ERROR_NONE) {
            http_response_code(400);
            echo json_encode(["success" => false, "mensaje" => "JSON inválido."]);
            exit;
        }

        $idPrestamo = isset($datos['idPrestamo']) ? (int)$datos['idPrestamo'] : 0;
        $valorCuota = isset($datos['valorCuota'])
            ? (float)$datos['valorCuota']
            : (isset($datos['valorPago']) ? (float)$datos['valorPago'] : 0);
        $fechaPago = trim($datos['fechaPago'] ?? '');

        if ($idPrestamo <= 0 || $valorCuota <= 0 || $fechaPago === '') {
            http_response_code(400);
            echo json_encode(["success" => false, "mensaje" => "Selecciona un préstamo, fecha y valor mayor a 0."]);
            exit;
        }

        $pdo->beginTransaction();

        $stmtCheck = $pdo->prepare("SELECT idPrestamo, valorPrestamo FROM prestamos WHERE idPrestamo = :id LIMIT 1");
        $stmtCheck->execute([':id' => $idPrestamo]);
        $prestamoActual = $stmtCheck->fetch(PDO::FETCH_ASSOC);

        if (!$prestamoActual) {
            $pdo->rollBack();
            http_response_code(404);
            echo json_encode(["success" => false, "mensaje" => "El préstamo seleccionado no existe."]);
            exit;
        }

        $stmtSuma = $pdo->prepare("SELECT COALESCE(SUM(valorCuota), 0) AS abonado FROM `{$tablaPagos}` WHERE idPrestamo = :id");
        $stmtSuma->execute([':id' => $idPrestamo]);
        $abonadoActual = (float)($stmtSuma->fetch(PDO::FETCH_ASSOC)['abonado'] ?? 0);
        $saldoRestante = max(0.0, (float)$prestamoActual['valorPrestamo'] - $abonadoActual);

        if ($saldoRestante <= 0) {
            $pdo->rollBack();
            http_response_code(400);
            echo json_encode(["success" => false, "mensaje" => "Este préstamo ya no tiene saldo pendiente."]);
            exit;
        }

        if ($valorCuota > $saldoRestante + 0.01) {
            $pdo->rollBack();
            http_response_code(400);
            echo json_encode([
                "success" => false,
                "mensaje" => "El valor del pago supera el saldo pendiente ($" . number_format($saldoRestante, 0, ',', '.') . ")."
            ]);
            exit;
        }

        $sqlInsert = "INSERT INTO `{$tablaPagos}` (idPrestamo, valorCuota, fechaPago)
                      VALUES (:idPrestamo, :valorCuota, :fechaPago)";
        $stmtInsert = $pdo->prepare($sqlInsert);
        $ok = $stmtInsert->execute([
            ':idPrestamo' => $idPrestamo,
            ':valorCuota' => $valorCuota,
            ':fechaPago'  => $fechaPago
        ]);

        if (!$ok) {
            $pdo->rollBack();
            http_response_code(500);
            echo json_encode(["success" => false, "mensaje" => "No se pudo registrar el pago."]);
            exit;
        }

        $pdo->commit();
        $nuevoSaldo = max(0.0, $saldoRestante - $valorCuota);

        http_response_code(201);
        echo json_encode([
            "success" => true,
            "mensaje" => "¡Abono registrado correctamente!",
            "saldoPendiente" => $nuevoSaldo
        ]);
        exit;
    }

    http_response_code(405);
    echo json_encode(["success" => false, "mensaje" => "Método HTTP no permitido."]);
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