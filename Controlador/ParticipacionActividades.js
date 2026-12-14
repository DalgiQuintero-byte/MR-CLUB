class VistaParticipacionActividades {
    constructor(endpoint) {
        this.endpoint = endpoint;
        this.actividades = [];
        this.tbody = document.getElementById("cuerpoParticipacion");
        this.filtroInput = document.getElementById("filtroActividad");
        this.formInscripcion = document.getElementById("formInscripcion");
        this.modalEl = document.getElementById("modalInscripcion");
        this.modal = this.modalEl ? new bootstrap.Modal(this.modalEl) : null;

        this.registrarEventos();
    }

    registrarEventos() {
        if (this.filtroInput) {
            this.filtroInput.addEventListener("input", () => this.renderizarTabla());
        }

        if (this.formInscripcion) {
            this.formInscripcion.addEventListener("submit", (e) => this.enviarSolicitud(e));
        }
    }

    async peticion(metodo, datos = null, urlExtra = "") {
        const opciones = {
            method: metodo,
            headers: { "Content-Type": "application/json" },
        };

        if (datos !== null) {
            opciones.body = JSON.stringify(datos);
        }

        const respuesta = await fetch(`${this.endpoint}${urlExtra}`, opciones);
        const resultado = await respuesta.json();

        if (respuesta.status === 401) {
            window.location.href = "Login.html";
            return null;
        }

        if (!respuesta.ok || !resultado.success) {
            throw new Error(resultado.mensaje || "No se pudo completar la operación.");
        }

        return resultado;
    }

    async cargarDatos() {
        try {
            const data = await this.peticion("GET");
            if (!data) return;

            this.actividades = Array.isArray(data.actividades) ? data.actividades : [];
            this.actualizarResumen();
            this.renderizarTabla();
        } catch (error) {
            if (this.tbody) {
                this.tbody.innerHTML = `
                    <tr>
                        <td colspan="5" class="text-center py-4 text-danger">
                            ${this.escaparTexto(error.message)}
                        </td>
                    </tr>
                `;
            }
        }
    }

    actualizarResumen() {
        let pendientes = 0;
        let aprobadas = 0;
        let rechazadas = 0;

        this.actividades.forEach((act) => {
            const estado = act.estadoParticipacion || "no_inscrito";
            if (estado === "pendiente") pendientes += 1;
            if (estado === "aprobado") aprobadas += 1;
            if (estado === "rechazado") rechazadas += 1;
        });

        const setTexto = (id, valor) => {
            const el = document.getElementById(id);
            if (el) el.textContent = valor;
        };

        setTexto("resumenDisponibles", this.actividades.length);
        setTexto("resumenPendientes", pendientes);
        setTexto("resumenAprobadas", aprobadas);
        setTexto("resumenRechazadas", rechazadas);
    }

    obtenerActividadesFiltradas() {
        const termino = (this.filtroInput?.value || "").trim().toLowerCase();
        if (!termino) return this.actividades;

        return this.actividades.filter((act) => {
            const nombre = String(act.nombreActividad || "").toLowerCase();
            const municipio = String(act.municipio || "").toLowerCase();
            return nombre.includes(termino) || municipio.includes(termino);
        });
    }

    formatearEstado(estado) {
        const mapa = {
            no_inscrito: { texto: "Sin inscribir", clase: "estado-no_inscrito", icono: "bi-dash-circle" },
            pendiente: { texto: "Pendiente", clase: "estado-pendiente", icono: "bi-hourglass-split" },
            aprobado: { texto: "Aprobado", clase: "estado-aprobado", icono: "bi-check-circle-fill" },
            rechazado: { texto: "Rechazado", clase: "estado-rechazado", icono: "bi-x-circle-fill" },
        };
        return mapa[estado] || mapa.no_inscrito;
    }

    renderizarTabla() {
        if (!this.tbody) return;

        const lista = this.obtenerActividadesFiltradas();
        this.tbody.replaceChildren();

        if (lista.length === 0) {
            const tr = document.createElement("tr");
            const td = document.createElement("td");
            td.colSpan = 5;
            td.className = "text-center py-4 text-muted";
            td.textContent = "No hay actividades registradas para mostrar.";
            tr.append(td);
            this.tbody.append(tr);
            return;
        }

        lista.forEach((actividad) => {
            const tr = document.createElement("tr");
            const estado = actividad.estadoParticipacion || "no_inscrito";
            const infoEstado = this.formatearEstado(estado);

            const tdNombre = this.crearCelda(actividad.nombreActividad);
            tdNombre.classList.add("fw-semibold");

            const tdFecha = this.crearCelda(actividad.fechaEvento);
            const tdMunicipio = this.crearCelda(actividad.municipio);

            const tdEstado = document.createElement("td");
            const badge = document.createElement("span");
            badge.className = `badge-estado ${infoEstado.clase}`;
            badge.innerHTML = `<i class="bi ${infoEstado.icono}"></i> ${infoEstado.texto}`;
            tdEstado.append(badge);

            const tdAccion = document.createElement("td");
            tdAccion.className = "text-center text-nowrap";
            tdAccion.append(...this.crearBotonesAccion(actividad, estado));

            tr.append(tdNombre, tdFecha, tdMunicipio, tdEstado, tdAccion);
            this.tbody.append(tr);
        });
    }

    crearBotonesAccion(actividad, estado) {
        const botones = [];

        if (estado === "no_inscrito" || estado === "rechazado") {
            const btnInscribir = document.createElement("button");
            btnInscribir.type = "button";
            btnInscribir.className = "btn btn-sm btn-inscribirse";
            btnInscribir.innerHTML = `<i class="bi bi-person-plus me-1"></i> ${
                estado === "rechazado" ? "Volver a solicitar" : "Inscribirme"
            }`;
            btnInscribir.addEventListener("click", () => this.abrirModalInscripcion(actividad));
            botones.push(btnInscribir);
        } else if (estado === "pendiente") {
            const btnCancelar = document.createElement("button");
            btnCancelar.type = "button";
            btnCancelar.className = "btn btn-sm btn-cancelar-solicitud";
            btnCancelar.innerHTML = `<i class="bi bi-x-lg me-1"></i> Cancelar solicitud`;
            btnCancelar.addEventListener("click", () =>
                this.cancelarSolicitud(actividad.idParticipacion, actividad.nombreActividad)
            );
            botones.push(btnCancelar);
        } else if (estado === "aprobado") {
            const spanConfirmado = document.createElement("span");
            spanConfirmado.className = "text-success fw-semibold small";
            spanConfirmado.innerHTML = `<i class="bi bi-patch-check-fill me-1"></i> Participación confirmada`;
            botones.push(spanConfirmado);
        }

        return botones;
    }

    abrirModalInscripcion(actividad) {
        document.getElementById("inscripcionIdActividad").value = actividad.idActividad;
        document.getElementById("detalleActividadModal").textContent =
            `${actividad.nombreActividad} — ${actividad.municipio} (${actividad.fechaEvento})`;
        document.getElementById("observacionParticipacion").value = actividad.observacion || "";
        this.modal?.show();
    }

    async enviarSolicitud(evento) {
        evento.preventDefault();

        const idActividad = Number(document.getElementById("inscripcionIdActividad").value);
        const observacion = document.getElementById("observacionParticipacion").value.trim();

        try {
            const resultado = await this.peticion("POST", {
                idActividad,
                observacion: observacion || null,
            });
            if (!resultado) return;

            this.modal?.hide();
            alert(resultado.mensaje || "Solicitud enviada correctamente.");
            await this.cargarDatos();
        } catch (error) {
            alert(error.message);
        }
    }

    async cancelarSolicitud(idParticipacion, nombreActividad) {
        const confirmar = window.confirm(
            `¿Deseas cancelar tu solicitud de participación para "${nombreActividad}"?`
        );
        if (!confirmar) return;

        try {
            const resultado = await this.peticion(
                "POST",
                { idParticipacion },
                "?accion=cancelar"
            );
            if (!resultado) return;

            alert(resultado.mensaje || "Solicitud cancelada.");
            await this.cargarDatos();
        } catch (error) {
            alert(error.message);
        }
    }

    crearCelda(texto) {
        const td = document.createElement("td");
        td.textContent = texto ?? "";
        return td;
    }

    escaparTexto(texto) {
        const div = document.createElement("div");
        div.textContent = String(texto ?? "");
        return div.innerHTML;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const vista = new VistaParticipacionActividades("../Modelo/GestionarParticipaciones.php");
    vista.cargarDatos();
});