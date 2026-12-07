const cuerpoTablaMisPagos = document.getElementById('cuerpoTablaMisPagos');
const mensajeMisPagos = document.getElementById('mensajeMisPagos');
const totalPrestadoEl = document.getElementById('totalPrestadoUsuario');
const totalAbonadoEl = document.getElementById('totalAbonadoUsuario');
const saldoPendienteEl = document.getElementById('saldoPendienteUsuario');
const badgeRolEl = document.getElementById('badgeRolUsuario');

function escaparHTML(valor) {
    return String(valor ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function formatearMoneda(valor) {
    const num = Number(valor);
    if (Number.isNaN(num)) return '$ 0';
    return num.toLocaleString('es-CO', {
        style: 'currency',
        currency: 'COP',
        maximumFractionDigits: 0
    });
}

function mostrarEstadoPagos(texto, tipo = 'info') {
    if (!mensajeMisPagos) return;
    mensajeMisPagos.textContent = texto;
    const colores = {
        exito: '#15803d',
        error: '#b91c1c',
        info: '#4c1d95'
    };
    mensajeMisPagos.style.color = colores[tipo] || colores.info;
}

function actualizarTarjetasResumen(pagos, prestamos, resumenApi) {
    const listaPagos = Array.isArray(pagos) ? pagos : [];
    const listaPrestamos = Array.isArray(prestamos) ? prestamos : [];

    let totalAbonado = listaPagos.reduce((acc, p) => {
        const monto = Number(p.valorCuota ?? p.valorAbono ?? p.monto ?? p.valor ?? 0);
        return acc + (Number.isNaN(monto) ? 0 : monto);
    }, 0);

    let totalPrestado = listaPrestamos.reduce((acc, pr) => {
        const monto = Number(pr.valorPrestamo ?? pr.monto ?? 0);
        return acc + (Number.isNaN(monto) ? 0 : monto);
    }, 0);

    let saldoPendiente = listaPrestamos.reduce((acc, pr) => {
        const saldo = Number(pr.saldoPendiente ?? pr.saldo ?? 0);
        return acc + (Number.isNaN(saldo) ? 0 : saldo);
    }, 0);

    if (resumenApi && typeof resumenApi === 'object') {
        if (resumenApi.totalPrestado !== undefined) totalPrestado = Number(resumenApi.totalPrestado) || 0;
        if (resumenApi.totalAbonado !== undefined) totalAbonado = Number(resumenApi.totalAbonado) || 0;
        if (resumenApi.saldoPendiente !== undefined) saldoPendiente = Number(resumenApi.saldoPendiente) || 0;
    }

    if (totalPrestado === 0 && totalAbonado === 0 && saldoPendiente === 0 && listaPagos.length > 0) {
        const ultimoSaldo = Number(listaPagos[0].saldoPendiente ?? listaPagos[0].saldo ?? 0);
        saldoPendiente = Number.isNaN(ultimoSaldo) ? 0 : ultimoSaldo;
        totalPrestado = totalAbonado + saldoPendiente;
    }

    if (totalPrestadoEl) totalPrestadoEl.textContent = formatearMoneda(totalPrestado);
    if (totalAbonadoEl) totalAbonadoEl.textContent = formatearMoneda(totalAbonado);
    if (saldoPendienteEl) saldoPendienteEl.textContent = formatearMoneda(saldoPendiente);
}

function renderizarAbonos(lista, prestamos = []) {
    if (!cuerpoTablaMisPagos) return;

    if (!Array.isArray(lista) || lista.length === 0) {
        cuerpoTablaMisPagos.innerHTML = '<tr><td colspan="6" class="fila-vacia">No tienes abonos registrados en préstamos.</td></tr>';
        return;
    }

    const saldosPorPrestamo = new Map();
    if (Array.isArray(prestamos)) {
        prestamos.forEach((pr) => {
            if (pr.idPrestamo !== undefined && pr.saldoPendiente !== undefined) {
                saldosPorPrestamo.set(String(pr.idPrestamo), pr.saldoPendiente);
            }
        });
    }

    cuerpoTablaMisPagos.innerHTML = lista.map((p) => {
        const idAbono = p.idPago ?? p.idAbono ?? p.id ?? '-';
        const prestamo = p.idPrestamo ?? p.prestamo ?? p.codigoPrestamo ?? '-';
        const fecha = p.fechaPago ?? p.fechaAbono ?? p.fecha ?? '-';
        const valorAbono = p.valorCuota ?? p.valorAbono ?? p.monto ?? p.valor ?? 0;
        const saldo = p.saldoPendiente ?? p.saldo ?? saldosPorPrestamo.get(String(prestamo)) ?? 0;
        const estado = p.estado ?? 'Registrado';

        return `
            <tr>
                <td>${escaparHTML(idAbono)}</td>
                <td>${escaparHTML(prestamo)}</td>
                <td>${escaparHTML(fecha)}</td>
                <td>${formatearMoneda(valorAbono)}</td>
                <td>${formatearMoneda(saldo)}</td>
                <td>${escaparHTML(estado)}</td>
            </tr>
        `;
    }).join('');
}

async function cargarMisPagos() {
    const endpoints = [
        '../Modelo/GestionarPagos.php',
        '../Modelo/GestionarAbonos.php'
    ];

    for (const url of endpoints) {
        try {
            const resp = await fetch(url, {
                method: 'GET',
                headers: { 'Accept': 'application/json' }
            });
            if (!resp.ok) continue;

            const texto = await resp.text();
            const data = JSON.parse(texto);

            if (badgeRolEl && data.rol) {
                badgeRolEl.textContent = data.rol === 'admin' ? 'Administrador' : 'Usuario';
            }

            const pagos = data.pagos || data.abonos || data.datos || (Array.isArray(data) ? data : null);
            const prestamos = data.prestamos || [];

            if (Array.isArray(pagos) || Array.isArray(prestamos)) {
                const listaPagos = Array.isArray(pagos) ? pagos : [];
                renderizarAbonos(listaPagos, prestamos);
                actualizarTarjetasResumen(listaPagos, prestamos, data.resumen || null);
                mostrarEstadoPagos('');
                return;
            }
        } catch (err) {
            // Continúa con el siguiente endpoint si existe
        }
    }

    actualizarTarjetasResumen([], [], null);
    renderizarAbonos([]);
    mostrarEstadoPagos('No fue posible cargar los abonos desde el servidor.', 'info');
}

document.addEventListener('DOMContentLoaded', cargarMisPagos);