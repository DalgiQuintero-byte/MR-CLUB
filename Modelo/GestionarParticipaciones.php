<?php

session_start();

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/ParticipacionActividad.php";

class ControladorParticipaciones
{
    private ParticipacionActividad $modelo;

    public function __construct()
    {
        $this->modelo = new ParticipacionActividad();
    }

    public function manejarPeticion(): void
    {
        try {
            $this->verificarSesion();

            $metodo = $_SERVER["REQUEST_METHOD"] ?? "GET";
            $datos = $this->leerCuerpoJson($metodo);
            $accion = $_GET["accion"] ?? $datos["accion"] ?? null;

            switch ($metodo) {
                case "GET":
                    $this->manejarGet($accion);
                    break;

                case "POST":
                    $this->manejarPost($accion, $datos);
                    break;

                case "PUT":
                case "PATCH":
                    $this->manejarActualizacionEstado($datos);
                    break;

                case "DELETE":
                    $this->manejarCancelacion($datos);
                    break;

                default:
                    $this->responderError("Método HTTP no permitido.", 405);
            }
        } catch (InvalidArgumentException $e) {
            $this->responderError($e->getMessage(), 400);
        } catch (RuntimeException $e) {
            $codigo = $e->getCode();
            $httpCode = (is_int($codigo) && $codigo >= 400 && $codigo < 600) ? $codigo : 400;
            $this->responderError($e->getMessage(), $httpCode);
        } catch (PDOException $e) {
            $this->responderError("Error en base de datos: " . $e->getMessage(), 500);
        } catch (Throwable $e) {
            $this->responderError($e->getMessage(), 400);
        }
    }

    private function verificarSesion(): void
    {
        if (!isset($_SESSION["documento"], $_SESSION["rol"])) {
            throw new RuntimeException("Debes iniciar sesión para continuar.", 401);
        }
    }

    private function exigirAdmin(): void
    {
        $rol = strtolower((string) ($_SESSION["rol"] ?? ""));
        if ($rol !== "admin") {
            throw new RuntimeException("No tienes permisos de administrador para esta acción.", 403);
        }
    }

    private function leerCuerpoJson(string $metodo): array
    {
        if (!in_array($metodo, ["POST", "PUT", "PATCH", "DELETE"], true)) {
            return [];
        }

        $raw = file_get_contents("php://input");
        if ($raw === false || trim($raw) === "") {
            return [];
        }

        $decoded = json_decode($raw, true);
        if (json_last_error() !== JSON_ERROR_NONE || !is_array($decoded)) {
            throw new InvalidArgumentException("JSON inválido: " . json_last_error_msg());
        }

        return $decoded;
    }

    private function validarEnteroPositivo($valor, string $campo): int
    {
        $id = filter_var($valor, FILTER_VALIDATE_INT, ["options" => ["min_range" => 1]]);
        if ($id === false) {
            throw new InvalidArgumentException("El campo '{$campo}' no es válido.");
        }
        return (int) $id;
    }

    private function manejarGet(?string $accion): void
    {
        if ($accion === "solicitudes") {
            $this->exigirAdmin();
            $idActividad = null;
            if (isset($_GET["idActividad"]) && $_GET["idActividad"] !== "") {
                $idActividad = $this->validarEnteroPositivo($_GET["idActividad"], "idActividad");
            }

            $data = $this->modelo->obtenerSolicitudesAdmin($idActividad);
            $this->responderOk($data);
            return;
        }

        $idAsociado = $this->modelo->resolverIdAsociado(
            (string) $_SESSION["documento"],
            $_SESSION["idAsociado"] ?? null
        );
        $actividades = $this->modelo->obtenerActividadesConEstado($idAsociado);

        $this->responderOk([
            "rol" => strtolower((string) $_SESSION["rol"]),
            "idAsociado" => $idAsociado,
            "actividades" => $actividades,
        ]);
    }

    private function manejarPost(?string $accion, array $datos): void
    {
        if ($accion === "estado") {
            $this->manejarActualizacionEstado($datos);
            return;
        }

        if ($accion === "cancelar") {
            $this->manejarCancelacion($datos);
            return;
        }

        $idAsociado = $this->modelo->resolverIdAsociado(
            (string) $_SESSION["documento"],
            $_SESSION["idAsociado"] ?? null
        );
        $idActividad = $this->validarEnteroPositivo($datos["idActividad"] ?? null, "idActividad");

        $observacion = null;
        if (isset($datos["observacion"]) && is_string($datos["observacion"])) {
            $limpia = trim($datos["observacion"]);
            if (mb_strlen($limpia) > 255) {
                throw new InvalidArgumentException("La observación no puede superar 255 caracteres.");
            }
            $observacion = $limpia !== "" ? $limpia : null;
        }

        $resultado = $this->modelo->solicitarParticipacion($idActividad, $idAsociado, $observacion);
        $mensaje = $resultado["accion"] === "reenviada"
            ? "Solicitud reenviada. Queda en estado pendiente de aprobación."
            : "Solicitud de participación enviada correctamente.";

        $this->responderOk([
            "mensaje" => $mensaje,
            "participacion" => $resultado,
        ], 201);
    }

    private function manejarActualizacionEstado(array $datos): void
    {
        $this->exigirAdmin();

        $idParticipacion = $this->validarEnteroPositivo(
            $datos["idParticipacion"] ?? null,
            "idParticipacion"
        );
        $estado = strtolower(trim((string) ($datos["estado"] ?? "")));

        $resultado = $this->modelo->actualizarEstadoSolicitud($idParticipacion, $estado);
        $etiqueta = match ($estado) {
            "aprobado" => "aprobada",
            "rechazado" => "rechazada",
            default => "marcada como pendiente",
        };

        $this->responderOk([
            "mensaje" => "Solicitud {$etiqueta} correctamente.",
            "participacion" => $resultado,
        ]);
    }

    private function manejarCancelacion(array $datos): void
    {
        $idAsociado = $this->modelo->resolverIdAsociado(
            (string) $_SESSION["documento"],
            $_SESSION["idAsociado"] ?? null
        );
        $idParticipacion = $this->validarEnteroPositivo(
            $datos["idParticipacion"] ?? null,
            "idParticipacion"
        );

        $eliminada = $this->modelo->cancelarSolicitud($idParticipacion, $idAsociado);
        if (!$eliminada) {
            throw new RuntimeException("No se pudo cancelar la solicitud (solo se pueden cancelar solicitudes pendientes).", 404);
        }

        $this->responderOk([
            "mensaje" => "Solicitud cancelada correctamente.",
        ]);
    }

    private function responderOk(array $payload, int $codigo = 200): void
    {
        http_response_code($codigo);
        echo json_encode(array_merge(["success" => true], $payload));
        exit;
    }

    private function responderError(string $mensaje, int $codigo = 400): void
    {
        http_response_code($codigo);
        echo json_encode([
            "success" => false,
            "mensaje" => $mensaje,
        ]);
        exit;
    }
}

(new ControladorParticipaciones())->manejarPeticion();