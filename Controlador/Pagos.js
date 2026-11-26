const formularioPago = document.getElementById('FormularioPago');
const selectPrestamo = document.getElementById('Prestamo');
const inputAsociado = document.getElementById('AsociadoPago');
const inputSaldo = document.getElementById('SaldoPendiente');
const inputFecha = document.getElementById('FechaPago');
const inputValor = document.getElementById('ValorPago');
const selectMetodo = document.getElementById('MetodoPago');
const inputObservacion = document.getElementById('ObservacionPago');
const mensajePago = document.getElementById('mensajePago');
const tablaPagos = document.getElementById('tablaPagos');

let prestamosCache = [];

function mostrarMensaje(texto, color = '#242038') {
    if (!mensajePago) return;
    mensajePago.textContent = texto;
    mensajePago.style.color = color;
}

function escaparHTML(valor) {
    return String(valor ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function formatoCOP(valor) {
    return '$' + Number(valor || 0).toLocaleString('es-CO');
}

function actualizarInfoPrestamo() {
    const idSel = Number(selectPrestamo?.value || 0);
    const encontrado = prestamosCache.find((p) => Number(p.idPrestamo) === idSel);

    if (!encontrado) {
        if (inputAsociado) inputAsociado.value = '';
        if (inputSaldo) inputSaldo.value = '$0';
        return;
    }

    if (inputAsociado) {
        inputAsociado.value = `${encontrado.nombreAsociado} (${encontrado.documento})`;
    }
    if (inputSaldo) {
        const saldo = Math.max(0, Number(encontrado.saldoPendiente ?? encontrado.valorPrestamo ?? 0));
        inputSaldo.value = formatoCOP(saldo);
    }
}

function poblarSelectPrestamos(prestamos) {
    if (!selectPrestamo) return;
    const valorPrevio = selectPrestamo.value;
    selectPrestamo.innerHTML = '<option value="">Seleccione un préstamo</option>';

    prestamos.forEach((p) => {
        const opt = document.createElement('option');
        opt.value = String(p.idPrestamo);
        opt.textContent = `Préstamo #${p.idPrestamo} - ${p.nombreAsociado} (${formatoCOP(p.valorPrestamo)})`;
        selectPrestamo.appendChild(opt);
    });

    if (valorPrevio) {
        selectPrestamo.value = valorPrevio;
    }
}

function renderizarTablaPagos(pagos) {
    if (!tablaPagos) return;
    tablaPagos.innerHTML = '';

    if (!pagos.length) {
        tablaPagos.innerHTML = '<tr><td colspan="6">No hay pagos registrados aún.</td></tr>';
        return;
    }

    pagos.forEach((pg) => {
        const metodoTexto = selectMetodo?.value || 'Registrado';
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${escaparHTML(pg.idPago)}</td>
            <td>${escaparHTML(pg.nombreAsociado)}</td>
            <td>#${escaparHTML(pg.idPrestamo)}</td>
            <td>${escaparHTML(pg.fechaPago)}</td>
            <td>${escaparHTML(formatoCOP(pg.valorCuota ?? 0))}</td>
            <td>${escaparHTML(metodoTexto)}</td>
        `;
        tablaPagos.appendChild(tr);
    });
}

async function cargarPagosYPrestamos() {
    try {
        const res = await fetch('../Modelo/GestionarPagos.php', {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });

        const texto = await res.text();
        let data;
        try {
            data = JSON.parse(texto);
        } catch (err) {
            console.error('Respuesta no JSON:', texto);
            mostrarMensaje('Error en la respuesta del servidor al cargar pagos.', '#9b1c31');
            return;
        }

        if (!res.ok || !data.success) {
            mostrarMensaje(data.mensaje || 'No se pudieron cargar los datos.', '#9b1c31');
            return;
        }

        prestamosCache = Array.isArray(data.prestamos) ? data.prestamos : [];
        poblarSelectPrestamos(prestamosCache);
        renderizarTablaPagos(Array.isArray(data.pagos) ? data.pagos : []);
        actualizarInfoPrestamo();
    } catch (error) {
        console.error('Error al cargar pagos:', error);
        mostrarMensaje('Error de conexión con el servidor.', '#9b1c31');
    }
}

if (selectPrestamo) {
    selectPrestamo.addEventListener('change', actualizarInfoPrestamo);
}

if (formularioPago) {
    formularioPago.addEventListener('submit', async (e) => {
        e.preventDefault();

        const payload = {
            idPrestamo: Number(selectPrestamo?.value || 0),
            fechaPago: inputFecha?.value || '',
            valorCuota: Number(inputValor?.value || 0),
            metodoPago: selectMetodo?.value || '',
            observacion: inputObservacion?.value.trim() || ''
        };

        if (!payload.idPrestamo || !payload.fechaPago || payload.valorCuota <= 0) {
            mostrarMensaje('Selecciona un préstamo, fecha y valor mayor a 0.', '#9b1c31');
            return;
        }

        try {
            const res = await fetch('../Modelo/GestionarPagos.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();

            if (!res.ok || !data.success) {
                mostrarMensaje(data.mensaje || 'No se pudo registrar el pago.', '#9b1c31');
                return;
            }

            mostrarMensaje(data.mensaje || '¡Pago registrado correctamente!', '#1b6b43');
            const idGuardado = selectPrestamo.value;
            formularioPago.reset();
            await cargarPagosYPrestamos();
            if (selectPrestamo && idGuardado) {
                selectPrestamo.value = idGuardado;
                actualizarInfoPrestamo();
            }
        } catch (error) {
            console.error('Error al guardar pago:', error);
            mostrarMensaje('Error de conexión al guardar el pago.', '#9b1c31');
        }
    });

    formularioPago.addEventListener('reset', () => {
        setTimeout(() => {
            actualizarInfoPrestamo();
            mostrarMensaje('');
        }, 0);
    });
}

document.addEventListener('DOMContentLoaded', cargarPagosYPrestamos);