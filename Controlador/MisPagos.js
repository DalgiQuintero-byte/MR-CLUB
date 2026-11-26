const cuerpoTablaMisPagos = document.getElementById('cuerpoTablaMisPagos');
const mensajeMisPagos = document.getElementById('mensajeMisPagos');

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
    if (Number.isNaN(num)) return escaparHTML(valor || '$0');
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

function renderizarAbonos(lista) {
    if (!cuerpoTablaMisPagos) return;

    if (!Array.isArray(lista) || lista.length === 0) {
        cuerpoTablaMisPagos.innerHTML = '<tr><td colspan="6" class="fila-vacia">No tienes abonos registrados en préstamos.</td></tr>';
        return;
    }

    cuerpoTablaMisPagos.innerHTML = lista.map((p) => {
        const idAbono = p.idAbono ?? p.idPago ?? p.id ?? '-';
        const prestamo = p.idPrestamo ?? p.prestamo ?? p.codigoPrestamo ?? '-';
        const fecha = p.fechaPago ?? p.fechaAbono ?? p.fecha ?? '-';
        const valorAbono = p.valorAbono ?? p.monto ?? p.valor ?? 0;
        const saldo = p.saldoPendiente ?? p.saldo ?? 0;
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
            const lista = data.abonos || data.pagos || data.datos || (Array.isArray(data) ? data : null);

            if (Array.isArray(lista)) {
                renderizarAbonos(lista);
                return;
            }
        } catch (err) {
            // Continúa con el siguiente endpoint si existe
        }
    }

    renderizarAbonos([]);
    mostrarEstadoPagos('Conecta aquí tu endpoint PHP de abonos de préstamos si tiene otro nombre.', 'info');
}

document.addEventListener('DOMContentLoaded', cargarMisPagos);