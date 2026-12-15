class GestorSolicitudesAdmin {
    constructor(endpoint) {
        this.endpoint = endpoint;
        this.solicitudes = [];
        this.tarjeta = document.getElementById("tarjetaGestionSolicitudes");
        this.contenedorTarjeta = document.getElementById("colTarjetaSolicitudes");
        this.contadorEl = document.getElementById("totalSolicitudesPendientes");
        this.modalEl = document.getElementById("modalSolicitudesActividad");
        this.modal = this.modalEl ? new bootstrap.Modal(this.modalEl) : null;
        this.tbody = document.getElementById("listaSolicitudesActividad");
        this.selectActividad = document.getElementById("filtroActividadSolicitudes");
        this.selectEstado = document.getElementById("filtroEstadoSolicitudes");

        this.registrarEventos();
    }

    registrarEventos() {
        if (this.tarjeta) {
            this.tarjeta.addEventListener("click", () => this.abrirModal(""));
            this.tarjeta.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    this.abrirModal("");
                }
            });
        }

        if (this.selectActividad) {
            this.selectActividad.addEventListener("change", () => this.renderizarTabla());
        }

        if (this.selectEstado) {
            this.selectEstado.addEventListener("change", () => this.renderizarTabla());
        }
    }

    async iniciar() {
        await this.cargarSolicitudes();
    }

    async abrirModal(idActividadFiltro = "") {
        await this.cargarSolicitudes();
        if (this.selectActividad) {
            this.selectActividad.value = idActividadFiltro ? String(idActividadFiltro) : "";
        }
        if (this.selectEstado) {
            this.selectEstado.value = "";
        }
        this.renderizarTabla();
        this.modal?.show();
    }

    async abrirParaActividad(actividad) {
        await this.abrirModal(actividad?.idActividad ?? "");
    }

    async cargarSolicitudes() {
        try {
            const resp = await fetch(`${this.endpoint}?accion=solicitudes`);
            if (resp.status === 403 || resp.status === 401) {
                if (this.contenedorTarjeta) {
                    this.contenedorTarjeta.classList.add("d-none");
                }
                return;
            }

            const data = await resp.json();
            if (!resp.ok || !data.success) {
                throw new Error(data.mensaje || "No se pudieron cargar las solicitudes.");
            }

            if (this.contenedorTarjeta) {
                this.contenedorTarjeta.classList.remove("d-none");
            }

            this.solicitudes = Array.isArray(data.solicitudes) ? data.solicitudes : [];

            if (this.contadorEl) {
                this.contadorEl.textContent = String(data.totalPendientes ?? 0);
            }

            this.poblarSelectorActividades();
            this.renderizarTabla();
        } catch (error) {
            if (this.tbody) {
                this.tbody.innerHTML = `
                    <tr>
                        <td colspan="7" class="text-center py-4 text-danger">
                            ${this.escapar(error.message)}
                        </td>
                    </tr>
                `;
            }
        }
    }

    poblarSelectorActividades() {
        if (!this.selectActividad) return;

        const valorPrevio = this.selectActividad.value;
        const mapaActividades = new Map();

        this.solicitudes.forEach((sol) => {
            if (sol.idActividad && !mapaActividades.has(String(sol.idActividad))) {
                mapaActividades.set(String(sol.idActividad), sol.nombreActividad);
            }
        });

        this.selectActividad.innerHTML = `<option value="">Todas las actividades</option>`;
        mapaActividades.forEach((nombre, id) => {
            const opt = document.createElement("option");
            opt.value = id;
            opt.textContent = nombre;
            this.selectActividad.append(opt);
        });

        if (mapaActividades.has(valorPrevio)) {
            this.selectActividad.value = valorPrevio;
        }
    }

    obtenerFiltradas() {
        const idAct = this.selectActividad?.value || "";
        const estado = this.selectEstado?.value || "";

        return this.solicitudes.filter((sol) => {
            const coincideAct = !idAct || String(sol.idActividad) === idAct;
            const coincideEst = !estado || sol.estado === estado;
            return coincideAct && coincideEst;
        });
    }

    renderizarTabla() {
        if (!this.tbody) return;

        const lista = this.obtenerFiltradas();
        this.tbody.replaceChildren();

        if (lista.length === 0) {
            const tr = document.createElement("tr");
            const td = document.createElement("td");
            td.colSpan = 7;
            td.className = "text-center py-4 text-muted";
            td.textContent = "No hay solicitudes que coincidan con el filtro seleccionado.";
            tr.append(td);
            this.tbody.append(tr);
            return;
        }

        lista.forEach((sol) => {
            const tr = document.createElement("tr");

            const tdNombre = this.crearCelda(sol.nombreAsociado);
            tdNombre.classList.add("fw-semibold");

            const tdDoc = this.crearCelda(sol.documentoAsociado || "-");
            const tdAct = this.crearCelda(sol.nombreActividad);
            const tdFecha = this.crearCelda(sol.fechaEvento);
            const tdObs = this.crearCelda(sol.observacion || "Sin observación");

            const tdEstado = document.createElement("td");
            const badge = document.createElement("span");
            badge.className = `badge-solicitud-${sol.estado}`;
            badge.textContent = this.capitalizar(sol.estado);
            tdEstado.append(badge);

            const tdAcciones = document.createElement("td");
            tdAcciones.className = "text-center text-nowrap";

            const btnAprobar = document.createElement("button");
            btnAprobar.type = "button";
            btnAprobar.className = "btn btn-sm btn-aprobar-pastel me-1";
            btnAprobar.innerHTML = `<i class="bi bi-check-lg me-1"></i> Aprobar`;
            btnAprobar.disabled = sol.estado === "aprobado";
            btnAprobar.addEventListener("click", () =>
                this.actualizarEstado(sol.idParticipacion, "aprobado")
            );

            const btnRechazar = document.createElement("button");
            btnRechazar.type = "button";
            btnRechazar.className = "btn btn-sm btn-rechazar-pastel";
            btnRechazar.innerHTML = `<i class="bi bi-x-lg me-1"></i> Rechazar`;
            btnRechazar.disabled = sol.estado === "rechazado";
            btnRechazar.addEventListener("click", () =>
                this.actualizarEstado(sol.idParticipacion, "rechazado")
            );

            tdAcciones.append(btnAprobar, btnRechazar);
            tr.append(tdNombre, tdDoc, tdAct, tdFecha, tdObs, tdEstado, tdAcciones);
            this.tbody.append(tr);
        });
    }

    async actualizarEstado(idParticipacion, estado) {
        try {
            const resp = await fetch(`${this.endpoint}?accion=estado`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ idParticipacion, estado }),
            });
            const data = await resp.json();

            if (!resp.ok || !data.success) {
                throw new Error(data.mensaje || "No se pudo actualizar la solicitud.");
            }

            alert(data.mensaje || "Estado actualizado.");
            await this.cargarSolicitudes();
        } catch (error) {
            alert(error.message);
        }
    }

    crearCelda(texto) {
        const td = document.createElement("td");
        td.textContent = texto ?? "";
        return td;
    }

    capitalizar(texto) {
        if (!texto) return "";
        return texto.charAt(0).toUpperCase() + texto.slice(1);
    }

    escapar(texto) {
        const div = document.createElement("div");
        div.textContent = String(texto ?? "");
        return div.innerHTML;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const gestor = new GestorSolicitudesAdmin("../Modelo/GestionarParticipaciones.php");
    window.gestorSolicitudesAdmin = gestor;
    gestor.iniciar();
});