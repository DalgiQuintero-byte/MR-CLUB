<?php

require_once __DIR__ . '/../Config/conexion.php';

class ParticipacionActividad
{
    private PDO $conexion;

    public function __construct()
    {
        $conexionDB = new Conexion();
        $this->conexion = $conexionDB->conectar();
    }

    public function resolverIdAsociado(string $documento, $idSesion = null): int
    {
        $idInt = filter_var($idSesion, FILTER_VALIDATE_INT, ["options" => ["min_range" => 1]]);
        if ($idInt !== false) {
            return (int) $idInt;
        }

        $sql = "SELECT idAsociado FROM asociados WHERE documento = :documento LIMIT 1";
        $stmt = $this->conexion->prepare($sql);
        $stmt->execute([':documento' => $documento]);
        $fila = $stmt->fetch();

        if ($fila && isset($fila['idAsociado'])) {
            return (int) $fila['idAsociado'];
        }

        throw new RuntimeException("No se encontró el asociado en la base de datos.", 404);
    }

    public function obtenerActividadesConEstado(int $idAsociado): array
    {
        $sql = "SELECT
                    a.idActividad,
                    a.nombreActividad,
                    a.fechaEvento,
                    a.municipio,
                    a.totalRecaudado,
                    aa.idParticipacion,
                    COALESCE(aa.estado, 'no_inscrito') AS estadoParticipacion,
                    aa.observacion,
                    aa.fechaSolicitud,
                    aa.fechaRespuesta
                FROM actividades a
                LEFT JOIN actividades_asociado aa
                    ON aa.idActividad = a.idActividad
                   AND aa.idAsociado = :idAsociado
                ORDER BY a.fechaEvento ASC, a.idActividad DESC";

        $stmt = $this->conexion->prepare($sql);
        $stmt->execute([':idAsociado' => $idAsociado]);
        return $stmt->fetchAll();
    }

    public function solicitarParticipacion(int $idActividad, int $idAsociado, ?string $observacion = null): array
    {
        $actividad = $this->buscarActividadPorId($idActividad);
        if (!$actividad) {
            throw new RuntimeException("La actividad seleccionada no existe.", 404);
        }

        $actual = $this->buscarParticipacion($idActividad, $idAsociado);

        if ($actual) {
            if ($actual['estado'] === 'pendiente') {
                throw new RuntimeException("Ya tienes una solicitud pendiente para esta actividad.", 409);
            }
            if ($actual['estado'] === 'aprobado') {
                throw new RuntimeException("Ya estás aprobado para participar en esta actividad.", 409);
            }

            $sqlUpdate = "UPDATE actividades_asociado
                          SET estado = 'pendiente',
                              observacion = :observacion,
                              fechaSolicitud = NOW(),
                              fechaRespuesta = NULL
                          WHERE idParticipacion = :idParticipacion";

            $stmtUpd = $this->conexion->prepare($sqlUpdate);
            $stmtUpd->execute([
                ':observacion' => $observacion,
                ':idParticipacion' => $actual['idParticipacion'],
            ]);

            return [
                'accion' => 'reenviada',
                'estado' => 'pendiente',
            ];
        }

        $sqlInsert = "INSERT INTO actividades_asociado
                        (idAsociado, idActividad, estado, observacion)
                      VALUES
                        (:idAsociado, :idActividad, 'pendiente', :observacion)";

        $stmtIns = $this->conexion->prepare($sqlInsert);
        $stmtIns->execute([
            ':idAsociado' => $idAsociado,
            ':idActividad' => $idActividad,
            ':observacion' => $observacion,
        ]);

        return [
            'accion' => 'creada',
            'estado' => 'pendiente',
            'idParticipacion' => (int) $this->conexion->lastInsertId(),
        ];
    }

    public function cancelarSolicitud(int $idParticipacion, int $idAsociado): bool
    {
        $sql = "DELETE FROM actividades_asociado
                WHERE idParticipacion = :idParticipacion
                  AND idAsociado = :idAsociado
                  AND estado = 'pendiente'";

        $stmt = $this->conexion->prepare($sql);
        $stmt->execute([
            ':idParticipacion' => $idParticipacion,
            ':idAsociado' => $idAsociado,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function obtenerSolicitudesAdmin(?int $idActividad = null): array
    {
        $sql = "SELECT
                    aa.idParticipacion,
                    aa.idActividad,
                    aa.idAsociado,
                    aa.estado,
                    aa.observacion,
                    aa.fechaSolicitud,
                    aa.fechaRespuesta,
                    act.nombreActividad,
                    act.fechaEvento,
                    act.municipio,
                    asoc.documento AS documentoAsociado,
                    COALESCE(
                        NULLIF(TRIM(CONCAT(COALESCE(asoc.nombres, ''), ' ', COALESCE(asoc.apellidos, ''))), ''),
                        CONCAT('Asociado #', aa.idAsociado)
                    ) AS nombreAsociado
                FROM actividades_asociado aa
                INNER JOIN actividades act
                    ON act.idActividad = aa.idActividad
                LEFT JOIN asociados asoc
                    ON asoc.idAsociado = aa.idAsociado";

        $params = [];
        if ($idActividad !== null) {
            $sql .= " WHERE aa.idActividad = :idActividad";
            $params[':idActividad'] = $idActividad;
        }

        $sql .= " ORDER BY
                    FIELD(aa.estado, 'pendiente', 'aprobado', 'rechazado'),
                    aa.fechaSolicitud ASC";

        $stmt = $this->conexion->prepare($sql);
        $stmt->execute($params);
        $solicitudes = $stmt->fetchAll();

        $pendientes = 0;
        foreach ($solicitudes as $sol) {
            if (($sol['estado'] ?? '') === 'pendiente') {
                $pendientes++;
            }
        }

        return [
            'solicitudes' => $solicitudes,
            'totalPendientes' => $pendientes,
            'totalSolicitudes' => count($solicitudes),
        ];
    }

    public function actualizarEstadoSolicitud(int $idParticipacion, string $nuevoEstado): array
    {
        $estadosPermitidos = ['aprobado', 'rechazado', 'pendiente'];
        if (!in_array($nuevoEstado, $estadosPermitidos, true)) {
            throw new InvalidArgumentException("Estado de participación no válido.", 400);
        }

        $sql = "UPDATE actividades_asociado
                SET estado = :estado,
                    fechaRespuesta = :fechaRespuesta
                WHERE idParticipacion = :idParticipacion";

        $stmt = $this->conexion->prepare($sql);
        $stmt->execute([
            ':estado' => $nuevoEstado,
            ':fechaRespuesta' => $nuevoEstado === 'pendiente' ? null : date('Y-m-d H:i:s'),
            ':idParticipacion' => $idParticipacion,
        ]);

        if ($stmt->rowCount() === 0) {
            $existe = $this->conexion->prepare(
                "SELECT 1 FROM actividades_asociado WHERE idParticipacion = :id"
            );
            $existe->execute([':id' => $idParticipacion]);
            if (!$existe->fetchColumn()) {
                throw new RuntimeException("La solicitud de participación no existe.", 404);
            }
        }

        return [
            'idParticipacion' => $idParticipacion,
            'estado' => $nuevoEstado,
        ];
    }

    private function buscarActividadPorId(int $idActividad): ?array
    {
        $stmt = $this->conexion->prepare("SELECT * FROM actividades WHERE idActividad = :id LIMIT 1");
        $stmt->execute([':id' => $idActividad]);
        $fila = $stmt->fetch();
        return $fila ?: null;
    }

    private function buscarParticipacion(int $idActividad, int $idAsociado): ?array
    {
        $stmt = $this->conexion->prepare(
            "SELECT * FROM actividades_asociado
             WHERE idActividad = :idActividad AND idAsociado = :idAsociado
             LIMIT 1"
        );
        $stmt->execute([
            ':idActividad' => $idActividad,
            ':idAsociado' => $idAsociado,
        ]);
        $fila = $stmt->fetch();
        return $fila ?: null;
    }
}