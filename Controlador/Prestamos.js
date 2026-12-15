class GestorPrestamosAdmin {
    constructor() {
        this.urlApi = '../Modelo/GestionarPrestamos.php';
        this.cachePrestamos = [];
        this.cacheSolicitudes = [];

        this.selectAsociado = document.getElementById('Asociado');
        this.formPrestamo = document.getElementById('FormularioPrestamo');
        this.tbodySolicitudes = document.getElementById('tablaSolicitudes');
        this.tbodyPrestamos = document.getElementById('tablaPrestamos');
        this.inputFiltro = document.getElementById('filtroPrestamos');
        this.btnLimpiarFiltro = document.getElementById('btnLimpiarFiltro');
        this.mensajeEl = document.getElementById('mensajePrestamo');
    }

    escapar(valor) {
        const div = document.createElement('div');
        div.textContent = String(valor ?? '');
        return div.innerHTML;
    }

    formatoDinero(monto) {
        return '$ ' + Number(monto || 0).toLocaleString('es-CO', { maximumFractionDigits: 0 });
    }

    calcularTotalPagar(monto, cuotas, tasaMensual) {
        const m = Number(monto) || 0;
        const c = Math.max(1, Number(cuotas) || 1);
        const t = Number(tasaMensual) || 0;
        if (m <= 0) return 0;
        return Math.round(m + (m * (t / 100) * c));
    }

    calcularCuotaEstimada(monto, cuotas, tasaMensual) {
        const m = Number(monto) || 0;
        const c = Number(cuotas) || 1;
        if (m <= 0 || c <= 0) return 0;
        const total = this.calcularTotalPagar(m, c, tasaMensual);
        return Math.round(total / c);
    }

    calcularSaldoPendiente(prestamo) {
        if (prestamo && prestamo.saldoPendiente !== undefined && prestamo.saldoPendiente !== null) {
            return Math.max(0, Math.round(Number(prestamo.saldoPendiente) || 0));
        }
        const totalPagar = this.calcularTotalPagar(
            prestamo?.valorPrestamo,
            prestamo?.numeroCuotas,
            prestamo?.tasaInteres
        );
        const abonado = Number(prestamo?.totalAbonado ?? prestamo?.abonado ?? 0) || 0;
        return Math.max(0, Math.round(totalPagar - abonado));
    }

    mostrarMensaje(texto, tipo = 'info') {
        if (!this.mensajeEl) return;
        this.mensajeEl.textContent = texto;
        this.mensajeEl.className = `mensaje-feedback mensaje-${tipo}`;
    }

    async iniciar() {
        this.registrarEventos();
        this.actualizarEstimado();
        await this.cargarAsociados();
        await this.cargarDatos();
    }

    registrarEventos() {
        ['ValorPrestamo', 'Cuotas', 'Interes'].forEach((id) => {
            document.getElementById(id)?.addEventListener('input', () => this.actualizarEstimado());
        });

        this.formPrestamo?.addEventListener('submit', (e) => this.guardarPrestamo(e));
        this.formPrestamo?.addEventListener('reset', () => {
            setTimeout(() => this.actualizarEstimado(), 0);
        });

        this.tbodySolicitudes?.addEventListener('click', (e) => {
            const btnAprobar = e.target.closest('.btn-aprobar-solicitud');
            const btnRechazar = e.target.closest('.btn-rechazar-solicitud');

            if (btnAprobar) {
                const idSolicitud = Number(btnAprobar.dataset.id);
                if (idSolicitud > 0) {
                    this.decidirSolicitud(idSolicitud, 'aprobar');
                }
            } else if (btnRechazar) {
                const idSolicitud = Number(btnRechazar.dataset.id);
                if (idSolicitud > 0) {
                    this.decidirSolicitud(idSolicitud, 'rechazar');
                }
            }
        });

        this.inputFiltro?.addEventListener('input', (e) => {
            this.renderizarPrestamos(this.cachePrestamos, e.target.value);
        });

        this.btnLimpiarFiltro?.addEventListener('click', () => {
            if (!this.inputFiltro) return;
            this.inputFiltro.value = '';
            this.renderizarPrestamos(this.cachePrestamos, '');
        });
    }

    actualizarEstimado() {
        const monto = Number(document.getElementById('ValorPrestamo')?.value) || 0;
        const cuotas = Number(document.getElementById('Cuotas')?.value) || 0;
        const tasa = Number(document.getElementById('Interes')?.value) || 0;

        const elCuota = document.getElementById('cuotaEstimada');
        const elTotal = document.getElementById('totalEstimado');
        if (!elCuota || !elTotal) return;

        if (monto <= 0 || cuotas <= 0) {
            elCuota.textContent = '$ 0';
            elTotal.textContent = '$ 0';
            return;
        }

        const total = this.calcularTotalPagar(monto, cuotas, tasa);
        const cuota = Math.round(total / cuotas);
        elCuota.textContent = this.formatoDinero(cuota);
        elTotal.textContent = this.formatoDinero(total);
    }

    async cargarAsociados() {
        if (!this.selectAsociado) return;
        this.selectAsociado.innerHTML = '<option value="">Seleccione un asociado...</option>';

        try {
            const respuesta = await fetch('../Modelo/listarAsociados.php', {
                method: 'GET',
                headers: { 'Accept': 'application/json' }
            });

            const texto = await respuesta.text();
            let data;
            try {
                data = JSON.parse(texto);
            } catch (errJson) {
                throw new Error('listarAsociados.php no devolvió un JSON válido.');
            }

            const lista = Array.isArray(data)
                ? data
                : (Array.isArray(data.asociados) ? data.asociados : []);

            if (!respuesta.ok || lista.length === 0) {
                this.mostrarMensaje(data.mensaje || 'No hay asociados registrados para mostrar.', 'error');
                return;
            }

            lista.forEach((asoc) => {
                const valor = asoc.idAsociado ?? asoc.id_asociado ?? asoc.id ?? asoc.documento;
                const nombres = asoc.nombres ?? asoc.nombre ?? '';
                const apellidos = asoc.apellidos ?? asoc.apellido ?? '';
                const nombreCompleto = `${nombres} ${apellidos}`.trim() || 'Asociado sin nombre';
                const doc = asoc.documento ? ` - ${asoc.documento}` : '';

                if (valor !== undefined && valor !== null && String(valor).trim() !== '') {
                    const opcion = document.createElement('option');
                    opcion.value = String(valor);
                    opcion.textContent = `${nombreCompleto}${doc}`;
                    this.selectAsociado.appendChild(opcion);
                }
            });
        } catch (error) {
            console.error('Error al cargar asociados en el select:', error);
            this.mostrarMensaje(error.message || 'Error al cargar los asociados.', 'error');
        }
    }

    async cargarDatos() {
        try {
            const resp = await fetch(this.urlApi, {
                method: 'GET',
                headers: { 'Accept': 'application/json' }
            });

            const data = await resp.json();
            if (!resp.ok || !data.success) {
                throw new Error(data.mensaje || 'No se pudieron cargar los préstamos y solicitudes.');
            }

            this.cacheSolicitudes = Array.isArray(data.solicitudes) ? data.solicitudes : [];
            this.cachePrestamos = Array.isArray(data.prestamos) ? data.prestamos : [];

            this.renderizarSolicitudes(this.cacheSolicitudes);
            this.renderizarPrestamos(this.cachePrestamos, this.inputFiltro?.value || '');
        } catch (error) {
            console.error('Error al cargar datos de préstamos:', error);
            if (this.tbodySolicitudes) {
                this.tbodySolicitudes.innerHTML = `<tr><td colspan="8" class="fila-mensaje">${this.escapar(error.message)}</td></tr>`;
            }
            if (this.tbodyPrestamos) {
                this.tbodyPrestamos.innerHTML = `<tr><td colspan="8" class="fila-mensaje">${this.escapar(error.message)}</td></tr>`;
            }
        }
    }

    renderizarSolicitudes(solicitudes) {
        if (!this.tbodySolicitudes) return;

        if (!Array.isArray(solicitudes) || solicitudes.length === 0) {
            this.tbodySolicitudes.innerHTML = '<tr><td colspan="8" class="fila-mensaje">No hay solicitudes de préstamo.</td></tr>';
            return;
        }

        this.tbodySolicitudes.innerHTML = solicitudes.map((sol) => {
            const estado = (sol.estado || 'pendiente').toLowerCase();
            const cuotaEst = this.calcularCuotaEstimada(sol.valorSolicitado, sol.numeroCuotas, sol.tasaInteres);
            const esPendiente = estado === 'pendiente';

            return `
                <tr>
                    <td>${this.escapar(sol.fechaSolicitud || '-')}</td>
                    <td>${this.escapar(sol.nombreAsociado || '')}</td>
                    <td>${this.formatoDinero(sol.valorSolicitado)}</td>
                    <td>${this.escapar(sol.numeroCuotas)}</td>
                    <td>${this.escapar(sol.tasaInteres)}%</td>
                    <td>${this.formatoDinero(cuotaEst)}</td>
                    <td>${this.escapar(estado)}</td>
                    <td>
                        <button type="button" class="btn-aprobar-solicitud" data-id="${this.escapar(sol.idSolicitud)}" ${esPendiente ? '' : 'disabled'}>Aprobar</button>
                        <button type="button" class="btn-rechazar-solicitud" data-id="${this.escapar(sol.idSolicitud)}" ${esPendiente ? '' : 'disabled'}>Rechazar</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    renderizarPrestamos(prestamos, filtro = '') {
        if (!this.tbodyPrestamos) return;

        const termino = filtro.trim().toLowerCase();
        const lista = Array.isArray(prestamos)
            ? prestamos.filter((p) => {
                if (!termino) return true;
                const codigo = String(p.idPrestamo ?? '').toLowerCase();
                const nombre = String(p.nombreAsociado ?? '').toLowerCase();
                const doc = String(p.documento ?? '').toLowerCase();
                return codigo.includes(termino) || nombre.includes(termino) || doc.includes(termino);
            })
            : [];

        if (lista.length === 0) {
            this.tbodyPrestamos.innerHTML = '<tr><td colspan="8" class="fila-mensaje">No hay préstamos registrados.</td></tr>';
            return;
        }

        this.tbodyPrestamos.innerHTML = lista.map((p) => {
            const cuota = this.calcularCuotaEstimada(p.valorPrestamo, p.numeroCuotas, p.tasaInteres);
            const saldoPendiente = this.calcularSaldoPendiente(p);
            const estadoTexto = saldoPendiente <= 0 ? 'Pagado' : (p.estadoPrestamo || 'Activo');

            return `
                <tr>
                    <td>PR-${this.escapar(p.idPrestamo)}</td>
                    <td>${this.escapar(p.nombreAsociado || '')}</td>
                    <td>${this.formatoDinero(p.valorPrestamo)}</td>
                    <td>${this.formatoDinero(cuota)}</td>
                    <td>${this.formatoDinero(saldoPendiente)}</td>
                    <td>${this.escapar(p.numeroCuotas)}</td>
                    <td>${this.escapar(p.fechaPrestamo || '-')}</td>
                    <td>${this.escapar(estadoTexto)}</td>
                </tr>
            `;
        }).join('');
    }

    async guardarPrestamo(event) {
        event.preventDefault();

        const payload = {
            idAsociado: this.selectAsociado?.value,
            valorPrestamo: document.getElementById('ValorPrestamo')?.value,
            numeroCuotas: document.getElementById('Cuotas')?.value,
            tasaInteres: document.getElementById('Interes')?.value,
            fechaPrestamo: document.getElementById('FechaPrestamo')?.value,
            observaciones: document.getElementById('Observaciones')?.value || ''
        };

        try {
            const resp = await fetch(this.urlApi, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await resp.json();

            if (!resp.ok || !data.success) {
                throw new Error(data.mensaje || 'No se pudo guardar el préstamo.');
            }

            this.mostrarMensaje(data.mensaje, 'ok');
            this.formPrestamo.reset();
            this.actualizarEstimado();
            await this.cargarDatos();
        } catch (error) {
            console.error('Error al guardar préstamo:', error);
            this.mostrarMensaje(error.message || 'Error al guardar el préstamo.', 'error');
        }
    }

    async decidirSolicitud(idSolicitud, decision) {
        try {
            const resp = await fetch(this.urlApi, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idSolicitud, decision })
            });
            const data = await resp.json();

            if (!resp.ok || !data.success) {
                throw new Error(data.mensaje || 'No se pudo actualizar la solicitud.');
            }

            this.mostrarMensaje(data.mensaje, 'ok');
            await this.cargarDatos();
        } catch (error) {
            console.error('Error al actualizar solicitud:', error);
            this.mostrarMensaje(error.message || 'Error al actualizar la solicitud.', 'error');
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const gestorPrestamos = new GestorPrestamosAdmin();
    window.gestorPrestamosAdmin = gestorPrestamos;
    gestorPrestamos.iniciar();
});