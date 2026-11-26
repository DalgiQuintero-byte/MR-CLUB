<?php
header("Content-Type: application/json; charset=utf-8");
require_once __DIR__ . '/../Config/conexion.php';

function existeTabla(PDO $pdo, string $nombre): bool
{
    $stmt = $pdo->prepare("SHOW TABLES LIKE :tabla");
    $stmt->execute([':tabla' => $nombre]);
    return (bool)$stmt->fetch();
}

function resolverTablaPagos(PDO $pdo): ?string
{
    $candidatas = ['pagos', 'pagos_prestamos', 'pago', 'cuotas', 'pagos_cuotas', 'detalle_pagos'];
    foreach ($candidatas as $nombre) {
        if (existeTabla($pdo, $nombre)) {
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
    $stmt = $pdo->query($sql);
    $fila = $stmt ? $stmt->fetch() : false;
    return ($fila && !empty($fila['TABLE_NAME'])) ? (string)$fila['TABLE_NAME'] : null;
}

function resolverTablaActividades(PDO $pdo): ?string
{
    $candidatas = ['actividades', 'actividad', 'eventos', 'evento'];
    foreach ($candidatas as $nombre) {
        if (existeTabla($pdo, $nombre)) {
            return $nombre;
        }
    }
    return null;
}

function obtenerColumnas(PDO $pdo, string $tabla): array
{
    $stmt = $pdo->query("SHOW COLUMNS FROM `{$tabla}`");
    return $stmt ? array_column($stmt->fetchAll(), 'Field') : [];
}

function resolverTablaParticipacion(PDO $pdo): ?string
{
    $candidatas = [
        'asociado_actividad',
        'asociados_actividades',
        'participacion_actividades',
        'participacion_actividad',
        'actividad_asociado',
        'actividades_asociados',
        'asistentes_actividad',
        'participantes'
    ];
    foreach ($candidatas as $nombre) {
        if (existeTabla($pdo, $nombre)) {
            return $nombre;
        }
    }
    return null;
}

try {
    if ($_SERVER["REQUEST_METHOD"] !== "GET") {
        http_response_code(405);
        echo json_encode(["success" => false, "mensaje" => "Método HTTP no permitido."]);
        exit;
    }

    $conexionDB = new conexion();
    $pdo = $conexionDB->conectar();

    $tipo = trim($_GET['tipo'] ?? '1_asociados_todos');
    $cedula = trim($_GET['cedula'] ?? '');
    $idPrestamo = isset($_GET['idPrestamo']) ? (int)$_GET['idPrestamo'] : 0;
    $fechaInicio = trim($_GET['fechaInicio'] ?? '');
    $fechaFin = trim($_GET['fechaFin'] ?? '');
    $nombreActividad = trim($_GET['nombreActividad'] ?? '');

    $tablaPagos = resolverTablaPagos($pdo);
    $tablaActividades = resolverTablaActividades($pdo);
    $tablaParticipacion = resolverTablaParticipacion($pdo);

    $filas = [];

    switch ($tipo) {
        // 1. Listar todos los datos de los asociados pertenecientes al Club.
        case '1_asociados_todos':
            $stmt = $pdo->query("SELECT * FROM asociados ORDER BY idAsociado ASC");
            $filas = $stmt->fetchAll();
            break;

        // 2. Listar los datos de las Mujeres pertenecientes al Club.
        case '2_mujeres':
            $colsAsociados = obtenerColumnas($pdo, 'asociados');
            if (in_array('genero', $colsAsociados, true)) {
                $stmt = $pdo->query("SELECT * FROM asociados WHERE LOWER(TRIM(genero)) IN ('femenino', 'f', 'mujer', 'mujeres') ORDER BY idAsociado ASC");
                $filas = $stmt->fetchAll();
            } else {
                $filas = [];
            }
            break;

        // 3. Imprimir la Cantidad de préstamos realizados.
        case '3_cantidad_prestamos':
            $stmt = $pdo->query("SELECT COUNT(*) AS cantidad_prestamos, COALESCE(SUM(valorPrestamo), 0) AS monto_total_prestado FROM prestamos");
            $filas = $stmt->fetchAll();
            break;

        // 4. Listar fecha de préstamo, valor de préstamo y Nombres y apellidos del asociado de todos los préstamos.
        case '4_prestamos_todos':
            $stmt = $pdo->query("
                SELECT p.idPrestamo, p.fechaPrestamo, p.valorPrestamo, a.nombres, a.apellidos
                FROM prestamos p
                INNER JOIN asociados a ON p.idAsociado = a.idAsociado
                ORDER BY p.fechaPrestamo DESC, p.idPrestamo DESC
            ");
            $filas = $stmt->fetchAll();
            break;

        // 5. Listar fecha de préstamo, valor de préstamo y Nombres y apellidos del asociado en un rango de fechas.
        case '5_prestamos_rango':
            if ($fechaInicio === '' || $fechaFin === '') {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "Ingresa fecha de inicio y fecha de fin."]);
                exit;
            }
            $stmt = $pdo->prepare("
                SELECT p.idPrestamo, p.fechaPrestamo, p.valorPrestamo, a.nombres, a.apellidos
                FROM prestamos p
                INNER JOIN asociados a ON p.idAsociado = a.idAsociado
                WHERE p.fechaPrestamo BETWEEN :inicio AND :fin
                ORDER BY p.fechaPrestamo ASC, p.idPrestamo ASC
            ");
            $stmt->execute([':inicio' => $fechaInicio, ':fin' => $fechaFin]);
            $filas = $stmt->fetchAll();
            break;

        // 6. Listado de los asociados que tienen residencia en la ciudad de Sogamoso.
        case '6_asociados_sogamoso':
            $stmt = $pdo->prepare("SELECT * FROM asociados WHERE LOWER(TRIM(ciudad)) = 'sogamoso' ORDER BY nombres ASC, apellidos ASC");
            $stmt->execute();
            $filas = $stmt->fetchAll();
            break;

        // 7. Listado de préstamos realizados a un asociado específico buscado por número de cédula.
        case '7_prestamos_cedula':
            if ($cedula === '') {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "Ingresa el número de cédula del asociado."]);
                exit;
            }
            $stmt = $pdo->prepare("
                SELECT p.idPrestamo, p.fechaPrestamo, p.valorPrestamo, p.tasaInteres, p.numeroCuotas, a.documento, a.nombres, a.apellidos
                FROM prestamos p
                INNER JOIN asociados a ON p.idAsociado = a.idAsociado
                WHERE a.documento = :cedula
                ORDER BY p.fechaPrestamo DESC, p.idPrestamo DESC
            ");
            $stmt->execute([':cedula' => $cedula]);
            $filas = $stmt->fetchAll();
            break;

        // 8. Total de dinero que ha pagado un asociado específico buscado por número de cédula.
        case '8_pagado_cedula':
            if ($cedula === '') {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "Ingresa el número de cédula del asociado."]);
                exit;
            }
            if ($tablaPagos === null) {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "No se encontró la tabla de pagos en la base de datos."]);
                exit;
            }
            $stmt = $pdo->prepare("
                SELECT a.documento, a.nombres, a.apellidos, COALESCE(SUM(pg.valorCuota), 0) AS total_pagado
                FROM asociados a
                LEFT JOIN prestamos p ON a.idAsociado = p.idAsociado
                LEFT JOIN `{$tablaPagos}` pg ON p.idPrestamo = pg.idPrestamo
                WHERE a.documento = :cedula
                GROUP BY a.idAsociado, a.documento, a.nombres, a.apellidos
            ");
            $stmt->execute([':cedula' => $cedula]);
            $filas = $stmt->fetchAll();
            break;

        // 9. Cantidad de actividades organizadas por el club en el 2018.
        case '9_actividades_2018':
            if ($tablaActividades === null) {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "No se encontró la tabla de actividades en la base de datos."]);
                exit;
            }
            $colsAct = obtenerColumnas($pdo, $tablaActividades);
            $colFecha = in_array('fechaActividad', $colsAct, true)
                ? 'fechaActividad'
                : (in_array('fechaEvento', $colsAct, true) ? 'fechaEvento' : (in_array('fecha', $colsAct, true) ? 'fecha' : null));
            if ($colFecha === null) {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "No se encontró columna de fecha en `{$tablaActividades}`."]);
                exit;
            }
            $stmt = $pdo->query("SELECT COUNT(*) AS cantidad_actividades_2018 FROM `{$tablaActividades}` WHERE YEAR(`{$colFecha}`) = 2018");
            $filas = $stmt->fetchAll();
            break;

        // 10. Listar Fecha de evento, Nombre de la actividad y total recaudado de todas las actividades.
        case '10_actividades_todas':
            if ($tablaActividades === null) {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "No se encontró la tabla de actividades en la base de datos."]);
                exit;
            }
            $colsAct = obtenerColumnas($pdo, $tablaActividades);
            $colFecha = in_array('fechaActividad', $colsAct, true)
                ? 'fechaActividad'
                : (in_array('fechaEvento', $colsAct, true) ? 'fechaEvento' : 'fecha');
            $colNombre = in_array('nombreActividad', $colsAct, true)
                ? 'nombreActividad'
                : (in_array('nombre', $colsAct, true) ? 'nombre' : 'titulo');
            $colRecaudo = in_array('totalRecaudado', $colsAct, true)
                ? 'totalRecaudado'
                : (in_array('recaudoTotal', $colsAct, true) ? 'recaudoTotal' : (in_array('valorRecaudado', $colsAct, true) ? 'valorRecaudado' : 'recaudo'));

            $stmt = $pdo->query("
                SELECT `{$colFecha}` AS fecha_evento,
                       `{$colNombre}` AS nombre_actividad,
                       `{$colRecaudo}` AS total_recaudado
                FROM `{$tablaActividades}`
                ORDER BY `{$colFecha}` DESC
            ");
            $filas = $stmt->fetchAll();
            break;

        // 11. Número de actividades en las que ha participado un asociado específico buscado por cédula.
        case '11_participacion_cedula':
            if ($cedula === '') {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "Ingresa el número de cédula del asociado."]);
                exit;
            }
            if ($tablaParticipacion === null) {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "No se encontró la tabla de participación en actividades en la base de datos."]);
                exit;
            }
            $colsPart = obtenerColumnas($pdo, $tablaParticipacion);
            $colIdAsoc = in_array('idAsociado', $colsPart, true) ? 'idAsociado' : null;
            $colIdAct = in_array('idActividad', $colsPart, true)
                ? 'idActividad'
                : (in_array('idEvento', $colsPart, true) ? 'idEvento' : null);

            if ($colIdAsoc === null) {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "La tabla `{$tablaParticipacion}` no tiene columna `idAsociado`."]);
                exit;
            }
            $expresionConteo = $colIdAct ? "COUNT(DISTINCT part.`{$colIdAct}`)" : "COUNT(*)";
            $stmt = $pdo->prepare("
                SELECT a.documento, a.nombres, a.apellidos, {$expresionConteo} AS numero_actividades
                FROM asociados a
                LEFT JOIN `{$tablaParticipacion}` part ON a.idAsociado = part.`{$colIdAsoc}`
                WHERE a.documento = :cedula
                GROUP BY a.idAsociado, a.documento, a.nombres, a.apellidos
            ");
            $stmt->execute([':cedula' => $cedula]);
            $filas = $stmt->fetchAll();
            break;

        // 12. Valor de las cuotas y fechas en las que fueron pagadas de un préstamo específico por código.
        case '12_cuotas_prestamo':
            if ($idPrestamo <= 0) {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "Ingresa un código / número de préstamo válido."]);
                exit;
            }
            if ($tablaPagos === null) {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "No se encontró la tabla de pagos en la base de datos."]);
                exit;
            }
            $stmt = $pdo->prepare("
                SELECT idPago, idPrestamo, valorCuota, fechaPago
                FROM `{$tablaPagos}`
                WHERE idPrestamo = :idPrestamo
                ORDER BY fechaPago ASC, idPago ASC
            ");
            $stmt->execute([':idPrestamo' => $idPrestamo]);
            $filas = $stmt->fetchAll();
            break;

        // 13. Listar datos de las actividades realizadas en el municipio de Paipa.
        case '13_actividades_paipa':
            if ($tablaActividades === null) {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "No se encontró la tabla de actividades en la base de datos."]);
                exit;
            }
            $colsAct = obtenerColumnas($pdo, $tablaActividades);
            $colLugar = in_array('municipio', $colsAct, true)
                ? 'municipio'
                : (in_array('ciudad', $colsAct, true) ? 'ciudad' : (in_array('lugar', $colsAct, true) ? 'lugar' : null));
            if ($colLugar === null) {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "No se encontró columna de municipio/ciudad/lugar en `{$tablaActividades}`."]);
                exit;
            }
            $stmt = $pdo->prepare("SELECT * FROM `{$tablaActividades}` WHERE LOWER(TRIM(`{$colLugar}`)) = 'paipa'");
            $stmt->execute();
            $filas = $stmt->fetchAll();
            break;

        // 14. Buscar una actividad por Nombre y listar los datos de los asociados que participaron en esta.
        case '14_participantes_actividad':
            if ($nombreActividad === '') {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "Ingresa el nombre de la actividad."]);
                exit;
            }
            if ($tablaActividades === null || $tablaParticipacion === null) {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "Faltan las tablas de actividades o participación en la base de datos."]);
                exit;
            }
            $colsAct = obtenerColumnas($pdo, $tablaActividades);
            $colsPart = obtenerColumnas($pdo, $tablaParticipacion);

            $pkAct = in_array('idActividad', $colsAct, true)
                ? 'idActividad'
                : (in_array('idEvento', $colsAct, true) ? 'idEvento' : (in_array('id', $colsAct, true) ? 'id' : null));
            $colNombreAct = in_array('nombreActividad', $colsAct, true)
                ? 'nombreActividad'
                : (in_array('nombre', $colsAct, true) ? 'nombre' : 'titulo');
            $fkActEnPart = in_array('idActividad', $colsPart, true)
                ? 'idActividad'
                : (in_array('idEvento', $colsPart, true) ? 'idEvento' : null);
            $fkAsocEnPart = in_array('idAsociado', $colsPart, true) ? 'idAsociado' : null;

            if ($pkAct === null || $fkActEnPart === null || $fkAsocEnPart === null) {
                http_response_code(400);
                echo json_encode(["success" => false, "mensaje" => "No se pudieron relacionar las columnas de actividad, participación y asociados."]);
                exit;
            }

            $stmt = $pdo->prepare("
                SELECT DISTINCT act.`{$colNombreAct}` AS actividad, a.*
                FROM `{$tablaParticipacion}` part
                INNER JOIN `{$tablaActividades}` act ON part.`{$fkActEnPart}` = act.`{$pkAct}`
                INNER JOIN asociados a ON part.`{$fkAsocEnPart}` = a.idAsociado
                WHERE LOWER(act.`{$colNombreAct}`) LIKE LOWER(:nombre)
                ORDER BY a.nombres ASC, a.apellidos ASC
            ");
            $stmt->execute([':nombre' => '%' . $nombreActividad . '%']);
            $filas = $stmt->fetchAll();
            break;

        default:
            http_response_code(400);
            echo json_encode(["success" => false, "mensaje" => "Consulta no reconocida."]);
            exit;
    }

    echo json_encode([
        "success" => true,
        "resultados" => $filas
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["success" => false, "mensaje" => "Error de base de datos: " . $e->getMessage()]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["success" => false, "mensaje" => "Error: " . $e->getMessage()]);
}