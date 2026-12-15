class GestorMisPagos {
    constructor() {
        this.urlApi = '../Modelo/GestionarPagos.php';
        this.prestamos = [];
        this.pagos = [];

        this.cuerpoTabla = document.getElementById('cuerpoTablaMisPagos');
        this.mensajeEl = document.getElementById('mensajeMisPagos');
        this.totalPrestadoEl = document.getElementById('totalPrestadoUsuario');
        this.totalAbonadoEl = document.getElementById('totalAbonadoUsuario');
        this.saldoPendienteEl = document.getElementById('saldoPendienteUsuario');
        this.totalCuotasEl = document.getElementById('totalCuotasUsuario');
        this.badgeRolEl = document.getElementById('badgeRolUsuario');

        this.formAbono = document.getElementById('formRegistrarAbono');
        this.selectPrestamo = document.getElementById('selectPrestamoAbono');
        this.inputValor = document.getElementById('valorAbono');
        this.inputFecha = document.getElementById('fechaAbono');
        this.btnPagarTodo = document.getElementById('btnPagarTotalRestante');
        this.infoSaldoEl = document.getElementById('infoSaldoPrestamo');
    }

    escaparHTML(valor) {
        return String(valor ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    formatearMoneda(valor) {
        const num = Number(valor);
        if (Number.isNaN(num)) return '$ 0';
        return num.toLocaleString('es-CO', {
            style: 'currency',
            currency: 'COP',
            maximumFractionDigits: 0
        });
    }

    mostrarEstado(texto, tipo = 'info') {
        if (!this.mensajeEl) return;
        this.mensajeEl.textContent = texto;
        const colores = {
            exito: '#15803d',
            error: '#b91c1c',
            info: '#4c1d95'
        };
        this.mensajeEl.style.color = colores[tipo] || colores.info;
    }

    obtenerPrestamoSeleccionado() {
        const id = Number(this.selectPrestamo?.value || 0);
        if (!id) return null;
        return this.prestamos.find((p) => Number(p.idPrestamo) === id) || null;
    }

    actualizarInfoPrestamoSeleccionado() {
        if (!this.infoSaldoEl) return;
        const prestamo = this.obtenerPrestamoSeleccionado();

        if (!prestamo) {
            this.infoSaldoEl.textContent = this.prestamos.length > 0
                ? 'Selecciona un préstamo para ver su saldo disponible.'
                : 'No tienes préstamos activos con saldo pendiente.';
            return;
        }

        const totalPrestado = Number(prestamo.valorPrestamo || 0);
        const saldo = Number(prestamo.saldoPendiente ?? totalPrestado);
        const abonado = Math.max(0, totalPrestado - saldo);
        const cuotas = Number(prestamo.numeroCuotas || 0);

        this.infoSaldoEl.textContent =
            `Préstamo #${prestamo.idPrestamo} (${cuotas} cuotas) — Total: ${this.formatearMoneda(totalPrestado)} | ` +
            `Abonado: ${this.formatearMoneda(abonado)} | ` +
            `Resta por pagar: ${this.formatearMoneda(saldo)}`;
    }

    establecerFechaHoySiVacia() {
        if (!this.inputFecha || this.inputFecha.value) return;
        const hoy = new Date();
        const yyyy = hoy.getFullYear();
        const mm = String(hoy.getMonth() + 1).padStart(2, '0');
        const dd = String(hoy.getDate()).padStart(2, '0');
        this.inputFecha.value = `${yyyy}-${mm}-${dd}`;
    }

    registrarEventos() {
        this.selectPrestamo?.addEventListener('change', () => {
            this.actualizarInfoPrestamoSeleccionado();
        });

        this.btnPagarTodo?.addEventListener('click', () => {
            const prestamo = this.obtenerPrestamoSeleccionado();
            if (!prestamo) {
                this.mostrarEstado('Primero selecciona un préstamo con saldo pendiente.', 'error');
                return;
            }
            const saldo = Math.round(Number(prestamo.saldoPendiente || 0));
            if (saldo <= 0) {
                this.mostrarEstado('Este préstamo ya está al día (saldo $ 0).', 'info');
                return;
            }
            if (this.inputValor) {
                this.inputValor.value = String(saldo);
            }
            this.mostrarEstado(`Monto ajustado al saldo restante (${this.formatearMoneda(saldo)}).`, 'info');
        });

        this.formAbono?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.registrarAbono();
        });
    }

    poblarSelectPrestamos() {
        if (!this.selectPrestamo) return;

        const pendientes = this.prestamos.filter((p) => Number(p.saldoPendiente ?? p.valorPrestamo ?? 0) > 0);

        if (pendientes.length === 0) {
            this.selectPrestamo.innerHTML = '<option value="">Sin préstamos pendientes por pagar</option>';
            this.selectPrestamo.disabled = true;
            if (this.inputValor) this.inputValor.disabled = true;
            this.actualizarInfoPrestamoSeleccionado();
            return;
        }

        this.selectPrestamo.disabled = false;
        if (this.inputValor) this.inputValor.disabled = false;

        this.selectPrestamo.innerHTML =
            '<option value="">Seleccione un préstamo...</option>' +
            pendientes.map((p) => {
                const saldo = Number(p.saldoPendiente ?? p.valorPrestamo ?? 0);
                const cuotas = Number(p.numeroCuotas ?? 0);
                return `<option value="${this.escaparHTML(p.idPrestamo)}">Préstamo #${this.escaparHTML(p.idPrestamo)} (${cuotas} cuotas) — Resta: ${this.formatearMoneda(saldo)}</option>`;
            }).join('');

        if (pendientes.length === 1) {
            this.selectPrestamo.value = String(pendientes[0].idPrestamo);
        }

        this.actualizarInfoPrestamoSeleccionado();
    }

    actualizarResumen(resumenApi) {
        let totalPrestado = this.prestamos.reduce((acc, pr) => acc + (Number(pr.valorPrestamo) || 0), 0);
        let saldoPendiente = this.prestamos.reduce((acc, pr) => acc + (Number(pr.saldoPendiente) || 0), 0);
        let totalAbonado = this.pagos.reduce((acc, pg) => acc + (Number(pg.valorCuota ?? pg.valorAbono ?? 0) || 0), 0);
        let totalCuotas = this.prestamos.reduce((acc, pr) => acc + (Number(pr.numeroCuotas) || 0), 0);

        if (resumenApi && typeof resumenApi === 'object') {
            if (resumenApi.totalPrestado !== undefined) totalPrestado = Number(resumenApi.totalPrestado) || 0;
            if (resumenApi.totalAbonado !== undefined) totalAbonado = Number(resumenApi.totalAbonado) || 0;
            if (resumenApi.saldoPendiente !== undefined) saldoPendiente = Number(resumenApi.saldoPendiente) || 0;
            if (resumenApi.totalCuotas !== undefined) totalCuotas = Number(resumenApi.totalCuotas) || totalCuotas;
        }

        if (this.totalPrestadoEl) this.totalPrestadoEl.textContent = this.formatearMoneda(totalPrestado);
        if (this.totalAbonadoEl) this.totalAbonadoEl.textContent = this.formatearMoneda(totalAbonado);
        if (this.saldoPendienteEl) this.saldoPendienteEl.textContent = this.formatearMoneda(saldoPendiente);
        if (this.totalCuotasEl) this.totalCuotasEl.textContent = String(totalCuotas);
    }

    renderizarTabla() {
        if (!this.cuerpoTabla) return;

        if (!Array.isArray(this.pagos) || this.pagos.length === 0) {
            this.cuerpoTabla.innerHTML = '<tr><td colspan="6" class="fila-vacia">No tienes abonos registrados en préstamos.</td></tr>';
            return;
        }

        const saldosPorPrestamo = new Map();
        this.prestamos.forEach((pr) => {
            saldosPorPrestamo.set(String(pr.idPrestamo), Number(pr.saldoPendiente ?? 0));
        });

        this.cuerpoTabla.innerHTML = this.pagos.map((p) => {
            const idAbono = p.idPago ?? p.idAbono ?? p.id ?? '-';
            const idPrestamo = p.idPrestamo ?? p.prestamo ?? '-';
            const fecha = p.fechaPago ?? p.fechaAbono ?? p.fecha ?? '-';
            const valorAbono = Number(p.valorCuota ?? p.valorAbono ?? p.monto ?? 0);
            const saldoActualPrestamo = saldosPorPrestamo.get(String(idPrestamo));
            const saldoMostrar = p.saldoPendiente ?? saldoActualPrestamo ?? 0;
            const estado = Number(saldoMostrar) <= 0 ? 'Pagado' : (p.estado ?? 'Abonado');

            return `
                <tr>
                    <td>${this.escaparHTML(idAbono)}</td>
                    <td>Préstamo #${this.escaparHTML(idPrestamo)}</td>
                    <td>${this.escaparHTML(fecha)}</td>
                    <td>${this.formatearMoneda(valorAbono)}</td>
                    <td>${this.formatearMoneda(saldoMostrar)}</td>
                    <td>${this.escaparHTML(estado)}</td>
                </tr>
            `;
        }).join('');
    }

    async cargarDatos() {
        try {
            const resp = await fetch(this.urlApi, {
                method: 'GET',
                headers: { 'Accept': 'application/json' }
            });
            const data = await resp.json();

            if (!resp.ok || !data.success) {
                throw new Error(data.mensaje || 'No fue posible cargar tus pagos.');
            }

            if (this.badgeRolEl && data.rol) {
                this.badgeRolEl.textContent = data.rol === 'admin' ? 'Administrador' : 'Usuario';
            }

            this.prestamos = Array.isArray(data.prestamos) ? data.prestamos : [];
            this.pagos = Array.isArray(data.pagos) ? data.pagos : [];

            this.poblarSelectPrestamos();
            this.renderizarTabla();
            this.actualizarResumen(data.resumen || null);
            this.mostrarEstado('');
        } catch (error) {
            console.error('Error al cargar Mis Pagos:', error);
            this.prestamos = [];
            this.pagos = [];
            this.poblarSelectPrestamos();
            this.renderizarTabla();
            this.actualizarResumen(null);
            this.mostrarEstado(error.message || 'No fue posible cargar los abonos desde el servidor.', 'error');
        }
    }

    async registrarAbono() {
        const idPrestamo = Number(this.selectPrestamo?.value || 0);
        const valorCuota = Number(this.inputValor?.value || 0);
        const fechaPago = (this.inputFecha?.value || '').trim();

        if (idPrestamo <= 0) {
            this.mostrarEstado('Selecciona un préstamo para realizar el abono.', 'error');
            return;
        }
        if (!Number.isFinite(valorCuota) || valorCuota <= 0) {
            this.mostrarEstado('Ingresa un valor de abono mayor a $ 0.', 'error');
            return;
        }
        if (!fechaPago) {
            this.mostrarEstado('Selecciona la fecha del pago.', 'error');
            return;
        }

        const prestamo = this.obtenerPrestamoSeleccionado();
        const saldoDisp = Number(prestamo?.saldoPendiente ?? 0);
        if (prestamo && valorCuota > saldoDisp + 0.01) {
            this.mostrarEstado(`El abono no puede superar el saldo pendiente (${this.formatearMoneda(saldoDisp)}).`, 'error');
            return;
        }

        try {
            const resp = await fetch(this.urlApi, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idPrestamo, valorCuota, fechaPago })
            });
            const data = await resp.json();

            if (!resp.ok || !data.success) {
                throw new Error(data.mensaje || 'No se pudo registrar el abono.');
            }

            this.mostrarEstado(data.mensaje || '¡Abono registrado correctamente!', 'exito');
            if (this.inputValor) this.inputValor.value = '';
            await this.cargarDatos();
        } catch (error) {
            console.error('Error al registrar abono:', error);
            this.mostrarEstado(error.message || 'Error al registrar el abono.', 'error');
        }
    }

    iniciar() {
        this.establecerFechaHoySiVacia();
        this.registrarEventos();
        this.cargarDatos();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const gestorMisPagos = new GestorMisPagos();
    window.gestorMisPagos = gestorMisPagos;
    gestorMisPagos.iniciar();
});