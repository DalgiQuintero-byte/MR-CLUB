<?php
require_once __DIR__ . '/../Config/conexion.php';

class Asociado {
    private $idAsociado;
    private $documento;
    private $nombres;
    private $apellidos;
    private $fechaNacimiento;
    private $direccionResidencia;
    private $ciudad;
    private $telefono;
    private $email;
    private $contrasena;
    private $genero;
    private $conexion;

    public function __construct($datos = []) {
        $conexionDB = new conexion();
        $this->conexion = $conexionDB->conectar();

        if (!empty($datos)) {
            $this->idAsociado          = $datos['idAsociado'] ?? null;
            $this->documento           = trim($datos['documento'] ?? '');
            $this->nombres             = trim($datos['nombres'] ?? '');
            $this->apellidos           = trim($datos['apellidos'] ?? '');
            $this->fechaNacimiento     = trim($datos['fechaNacimiento'] ?? '');
            $this->direccionResidencia = trim($datos['direccionResidencia'] ?? '');
            $this->ciudad              = trim($datos['ciudad'] ?? '');
            $this->telefono            = trim($datos['telefono'] ?? '');
            $this->email               = trim($datos['email'] ?? '');
            $this->genero              = trim($datos['genero'] ?? '');

            $clavePlana = $datos['contrasena'] ?? ($datos['contraseña'] ?? '');
            if ($clavePlana !== '') {
                $this->contrasena = password_hash($clavePlana, PASSWORD_DEFAULT);
            }
        }
    }

    public function guardar() {
        $sql = "INSERT INTO asociados 
                (documento, nombres, apellidos, fechaNacimiento, direccionResidencia, ciudad, telefono, email, contrasena, genero) 
                VALUES 
                (:documento, :nombres, :apellidos, :fechaNacimiento, :direccionResidencia, :ciudad, :telefono, :email, :contrasena, :genero)";

        $consulta = $this->conexion->prepare($sql);

        return $consulta->execute([
            ':documento'           => $this->documento,
            ':nombres'             => $this->nombres,
            ':apellidos'           => $this->apellidos,
            ':fechaNacimiento'     => $this->fechaNacimiento,
            ':direccionResidencia' => $this->direccionResidencia,
            ':ciudad'              => $this->ciudad,
            ':telefono'            => $this->telefono,
            ':email'               => $this->email,
            ':contrasena'          => $this->contrasena,
            ':genero'              => $this->genero
        ]);
    }

    public function listarTodos() {
        $sql = "SELECT idAsociado, documento, nombres, apellidos, fechaNacimiento, genero, ciudad, direccionResidencia, telefono, email
                FROM asociados
                ORDER BY nombres ASC, apellidos ASC";

        $consulta = $this->conexion->prepare($sql);
        $consulta->execute();
        return $consulta->fetchAll();
    }

    public function actualizar() {
        $sql = "UPDATE asociados
                SET documento = :documento,
                    nombres = :nombres,
                    apellidos = :apellidos,
                    fechaNacimiento = :fechaNacimiento,
                    genero = :genero,
                    ciudad = :ciudad,
                    direccionResidencia = :direccionResidencia,
                    telefono = :telefono,
                    email = :email
                WHERE idAsociado = :idAsociado";

        $consulta = $this->conexion->prepare($sql);

        return $consulta->execute([
            ':idAsociado'          => $this->idAsociado,
            ':documento'           => $this->documento,
            ':nombres'             => $this->nombres,
            ':apellidos'           => $this->apellidos,
            ':fechaNacimiento'     => $this->fechaNacimiento,
            ':genero'              => $this->genero,
            ':ciudad'              => $this->ciudad,
            ':direccionResidencia' => $this->direccionResidencia,
            ':telefono'            => $this->telefono,
            ':email'               => $this->email
        ]);
    }

    public function eliminar($idAsociado) {
        $sql = "DELETE FROM asociados WHERE idAsociado = :idAsociado";
        $consulta = $this->conexion->prepare($sql);
        return $consulta->execute([':idAsociado' => $idAsociado]);
    }
}