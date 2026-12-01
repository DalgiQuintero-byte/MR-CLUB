class AsociadoServicio {
    constructor(baseUrl = '../Modelo') {
        this.urlListar = `${baseUrl}/listarAsociados.php`;
        this.urlGuardar = `${baseUrl}/GuardarAsociado.php`;
        this.urlGestionar = `${baseUrl}/GestionarAsociados.php`;
    }

    async obtenerTodos() {
        const respuesta = await fetch(this.urlListar, { method: 'GET' });
        const data = await respuesta.json();
        if (!respuesta.ok || !data.success) {
            throw new Error(data.mensaje || 'No se pudieron cargar los asociados.');
        }
        return data.asociados || [];
    }

    async guardar(datosAsociado, endpoint = this.urlGuardar) {
        const respuesta = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(datosAsociado)
        });
        const data = await respuesta.json();
        if (!respuesta.ok || !data.success) {
            throw new Error(data.mensaje || 'No se pudo guardar el asociado.');
        }
        return data;
    }

    async actualizar(datosAsociado) {
        const respuesta = await fetch(this.urlGestionar, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(datosAsociado)
        });
        const data = await respuesta.json();
        if (!respuesta.ok || !data.success) {
            throw new Error(data.mensaje || 'No se pudo actualizar el asociado.');
        }
        return data;
    }

    async eliminar(idAsociado) {
        const respuesta = await fetch(`${this.urlGestionar}?idAsociado=${encodeURIComponent(idAsociado)}`, {
            method: 'DELETE'
        });
        const data = await respuesta.json();
        if (!respuesta.ok || !data.success) {
            throw new Error(data.mensaje || 'No se pudo eliminar el asociado.');
        }
        return data;
    }
}

class AsociadoControlador {
    constructor(servicio) {
        this.servicio = servicio;
        this.asociadosCache = [];

        // Formularios y paneles
        this.formRegistro = document.getElementById('FormularioRegistro');
        this.panelEdicion = document.getElementById('panelEdicionAsociado');
        this.formEdicion = document.getElementById('formEditarAsociado');

        // Tabla y buscador
        this.tbody = document.getElementById('cuerpoTablaAsociados');
        this.inputFiltro = document.getElementById('filtroAsociados');
        this.btnLimpiarFiltro = document.getElementById('btnLimpiarFiltro');
        this.btnCancelarEdicion = document.getElementById('btnCancelarEdicion');

        // Mensajes
        this.msgRegistro = document.getElementById('MensajeRegistro');
        this.msgTabla = document.getElementById('MensajeEstadoAsociados');

        this.registrarEventos();
        this.cargarAsociados();
    }

    registrarEventos() {
        if (this.formRegistro) {
            this.formRegistro.addEventListener('submit', (e) => this.manejarRegistro(e));
        }

        if (this.formEdicion) {
            this.formEdicion.addEventListener('submit', (e) => this.manejarActualizacion(e));
        }

        if (this.btnCancelarEdicion) {
            this.btnCancelarEdicion.addEventListener('click', () => this.ocultarEdicion());
        }

        if (this.inputFiltro) {
            this.inputFiltro.addEventListener('input', () => this.filtrarTabla());
        }

        if (this.btnLimpiarFiltro) {
            this.btnLimpiarFiltro.addEventListener('click', () => {
                this.inputFiltro.value = '';
                this.renderizarTabla(this.asociadosCache);
                this.inputFiltro.focus();
            });
        }

        if (this.tbody) {
            this.tbody.addEventListener('click', (e) => {
                const btnEditar = e.target.closest('.btn-editar-fila');
                const btnEliminar = e.target.closest('.btn-eliminar-fila');

                if (btnEditar) {
                    const id = btnEditar.dataset.id;
                    const asociado = this.asociadosCache.find(item => String(item.idAsociado) === String(id));
                    if (asociado) this.abrirEdicion(asociado);
                }

                if (btnEliminar) {
                    const id = btnEliminar.dataset.id;
                    const nombre = btnEliminar.dataset.nombre || '';
                    this.manejarEliminacion(id, nombre);
                }
            });
        }
    }

    mostrarMensaje(elemento, texto, tipo = 'exito') {
        if (!elemento) return;
        elemento.textContent = texto;
        elemento.className = `mensaje-estado ${tipo === 'error' ? 'mensaje-error' : 'mensaje-exito'}`;
    }

    async cargarAsociados() {
        try {
            this.asociadosCache = await this.servicio.obtenerTodos();
            this.filtrarTabla();
            this.mostrarMensaje(this.msgTabla, `Total de asociados registrados: ${this.asociadosCache.length}`, 'exito');
        } catch (error) {
            this.tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="fila-vacia">Error al cargar asociados: ${this.escaparHtml(error.message)}</td>
                </tr>`;
            this.mostrarMensaje(this.msgTabla, error.message, 'error');
        }
    }

    filtrarTabla() {
        const termino = (this.inputFiltro?.value || '').toLowerCase().trim();
        if (!termino) {
            this.renderizarTabla(this.asociadosCache);
            return;
        }

        const filtrados = this.asociadosCache.filter(item => {
            const nombreCompleto = `${item.nombres || ''} ${item.apellidos || ''}`.toLowerCase();
            return (
                String(item.documento || '').toLowerCase().includes(termino) ||
                nombreCompleto.includes(termino) ||
                String(item.ciudad || '').toLowerCase().includes(termino) ||
                String(item.email || '').toLowerCase().includes(termino)
            );
        });

        this.renderizarTabla(filtrados);
    }

    async manejarRegistro(evento) {
        evento.preventDefault();
        const botonGuardar = this.formRegistro.querySelector('button[type="submit"]');
        const datos = Object.fromEntries(new FormData(this.formRegistro).entries());

        if (datos.contrasena !== datos.confirmarContrasena) {
            this.mostrarMensaje(this.msgRegistro, 'Las contraseñas no coinciden.', 'error');
            return;
        }

        delete datos.confirmarContrasena;
        botonGuardar.disabled = true;
        this.mostrarMensaje(this.msgRegistro, 'Guardando asociado...', 'exito');

        try {
            const actionUrl = this.formRegistro.getAttribute('action') || '../Modelo/GuardarAsociado.php';
            const resultado = await this.servicio.guardar(datos, actionUrl);
            this.mostrarMensaje(this.msgRegistro, resultado.mensaje || 'Asociado guardado correctamente.', 'exito');
            this.formRegistro.reset();
            await this.cargarAsociados();
        } catch (error) {
            this.mostrarMensaje(this.msgRegistro, error.message, 'error');
        } finally {
            botonGuardar.disabled = false;
        }
    }

    abrirEdicion(asociado) {
        this.panelEdicion.classList.remove('oculto');
        document.getElementById('idAsociado').value = asociado.idAsociado ?? '';
        document.getElementById('documento').value = asociado.documento ?? '';
        document.getElementById('nombres').value = asociado.nombres ?? '';
        document.getElementById('apellidos').value = asociado.apellidos ?? '';
        document.getElementById('fechaNacimiento').value = asociado.fechaNacimiento ?? '';
        document.getElementById('genero').value = asociado.genero ?? '';
        document.getElementById('ciudad').value = asociado.ciudad ?? '';
        document.getElementById('direccionResidencia').value = asociado.direccionResidencia ?? '';
        document.getElementById('telefono').value = asociado.telefono ?? '';
        document.getElementById('email').value = asociado.email ?? '';
        this.panelEdicion.scrollIntoView({ behavior: 'smooth' });
    }

    ocultarEdicion() {
        this.formEdicion.reset();
        this.panelEdicion.classList.add('oculto');
    }

    async manejarActualizacion(evento) {
        evento.preventDefault();
        const boton = document.getElementById('btnActualizarAsociado');
        const datos = Object.fromEntries(new FormData(this.formEdicion).entries());

        boton.disabled = true;
        try {
            const res = await this.servicio.actualizar(datos);
            this.mostrarMensaje(this.msgTabla, res.mensaje || 'Asociado actualizado.', 'exito');
            this.ocultarEdicion();
            await this.cargarAsociados();
        } catch (error) {
            this.mostrarMensaje(this.msgTabla, error.message, 'error');
        } finally {
            boton.disabled = false;
        }
    }

    async manejarEliminacion(idAsociado, nombre) {
        const confirmar = confirm(`¿Deseas eliminar al asociado ${nombre || 'seleccionado'}?`);
        if (!confirm) return;

        try {
            const res = await this.servicio.eliminar(idAsociado);
            this.mostrarMensaje(this.msgTabla, res.mensaje || 'Asociado eliminado.', 'exito');
            await this.cargarAsociados();
        } catch (error) {
            this.mostrarMensaje(this.msgTabla, error.message, 'error');
        }
    }

    renderizarTabla(lista) {
        if (!Array.isArray(lista) || lista.length === 0) {
            this.tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="fila-vacia">No hay asociados registrados que coincidan.</td>
                </tr>`;
            return;
        }

        this.tbody.innerHTML = lista.map(item => {
            const nombreCompleto = `${item.nombres || ''} ${item.apellidos || ''}`.trim();
            const estadoTexto = item.estado || 'Activo';
            const claseEstado = estadoTexto.toLowerCase() === 'inactivo' ? 'badge-danger' : 'badge-success';

            return `
                <tr>
                    <td><strong>${this.escaparHtml(item.documento)}</strong></td>
                    <td>${this.escaparHtml(nombreCompleto)}</td>
                    <td>${this.escaparHtml(item.ciudad)}</td>
                    <td>${this.escaparHtml(item.direccionResidencia)}</td>
                    <td>${this.escaparHtml(item.telefono)}</td>
                    <td>${this.escaparHtml(item.email)}</td>
                    <td><span class="badge ${claseEstado}">${this.escaparHtml(estadoTexto)}</span></td>
                    <td>
                        <div class="acciones-celda">
                            <button type="button" class="btn-editar-fila" data-id="${this.escaparHtml(item.idAsociado)}">
                                <i class="fa-solid fa-pen"></i> Editar
                            </button>
                            <button type="button" class="btn-eliminar-fila" data-id="${this.escaparHtml(item.idAsociado)}" data-nombre="${this.escaparHtml(nombreCompleto)}">
                                <i class="fa-solid fa-trash"></i> Eliminar
                            </button>
                        </div>
                    </td>
                </tr>`;
        }).join('');
    }

    escaparHtml(valor) {
        return String(valor ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const servicio = new AsociadoServicio('../Modelo');
    new AsociadoControlador(servicio);
});