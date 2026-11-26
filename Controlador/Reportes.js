const formularioReporte = document.getElementById('FormularioReporte');
const tipoConsulta = document.getElementById('TipoConsulta');
const campoCedula = document.getElementById('campoCedula');
const campoIdPrestamo = document.getElementById('campoIdPrestamo');
const campoNombreActividad = document.getElementById('campoNombreActividad');
const filaFechas = document.getElementById('filaFechas');

const filtroCedula = document.getElementById('FiltroCedula');
const filtroIdPrestamo = document.getElementById('FiltroIdPrestamo');
const filtroNombreActividad = document.getElementById('FiltroNombreActividad');
const fechaInicio = document.getElementById('FechaInicio');
const fechaFin = document.getElementById('FechaFin');

const btnLimpiarFiltros = document.getElementById('btnLimpiarFiltros');
const tituloResultados = document.getElementById('tituloResultados');
const theadReporte = document.getElementById('theadReporte');
const tbodyReporte = document.getElementById('tbodyReporte');
const mensajeReporte = document.getElementById('mensajeReporte');

function mostrarMensaje(texto, tipo = 'info') {
    if (!mensajeReporte) return;
    mensajeReporte.textContent = texto;
    const colores = {
        exito: '#1b6b43',
        error: '#9b1c31',
        info: '#63587a'
    };
    mensajeReporte.style.color = colores[tipo] || colores.info;
}

function escaparHTML(valor) {
    return String(valor ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function formatearCelda(columna, valor) {
    if (valor === null || valor === undefined) return '';
    const columnasMoneda = [
        'valorPrestamo',
        'monto_total_prestado',
        'valorCuota',
        'total_pagado',
        'total_recaudado'
    ];
    if (columnasMoneda.includes(columna)) {
        return '$' + Number(valor || 0).toLocaleString('es-CO');
    }
    return String(valor);
}

function actualizarVisibilidadFiltros() {
    const tipo = tipoConsulta?.value || '1_asociados_todos';

    const usaCedula = ['7_prestamos_cedula', '8_pagado_cedula', '11_participacion_cedula'].includes(tipo);
    const usaIdPrestamo = tipo === '12_cuotas_prestamo';
    const usaNombreAct = tipo === '14_participantes_actividad';
    const usaFechas = tipo === '5_prestamos_rango';

    campoCedula?.classList.toggle('oculto', !usaCedula);
    campoIdPrestamo?.classList.toggle('oculto', !usaIdPrestamo);
    campoNombreActividad?.classList.toggle('oculto', !usaNombreAct);
    filaFechas?.classList.toggle('oculto', !usaFechas);
}

function renderizarResultados(filas) {
    if (!theadReporte || !tbodyReporte) return;

    if (!Array.isArray(filas) || filas.length === 0) {
        theadReporte.innerHTML = '<tr><th>Resultado</th></tr>';
        tbodyReporte.innerHTML = '<tr><td class="fila-vacia">No se encontraron registros para esta consulta.</td></tr>';
        return;
    }

    const columnas = Object.keys(filas[0]);
    theadReporte.innerHTML = `<tr>${columnas.map((col) => `<th>${escaparHTML(col)}</th>`).join('')}</tr>`;

    tbodyReporte.innerHTML = filas
        .map((fila) => {
            const celdas = columnas
                .map((col) => `<td>${escaparHTML(formatearCelda(col, fila[col]))}</td>`)
                .join('');
            return `<tr>${celdas}</tr>`;
        })
        .join('');
}

async function ejecutarConsulta(e) {
    if (e) e.preventDefault();

    const tipo = tipoConsulta?.value || '1_asociados_todos';
    const textoConsulta = tipoConsulta?.options[tipoConsulta.selectedIndex]?.text || 'Consulta';

    const params = new URLSearchParams({
        tipo,
        cedula: filtroCedula?.value.trim() || '',
        idPrestamo: filtroIdPrestamo?.value.trim() || '',
        fechaInicio: fechaInicio?.value || '',
        fechaFin: fechaFin?.value || '',
        nombreActividad: filtroNombreActividad?.value.trim() || ''
    });

    try {
        const res = await fetch(`../Modelo/GestionarReportes.php?${params.toString()}`, {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });

        const texto = await res.text();
        let data;
        try {
            data = JSON.parse(texto);
        } catch (err) {
            console.error('Respuesta no JSON de GestionarReportes.php:', texto);
            mostrarMensaje('Error en la respuesta del servidor.', 'error');
            return;
        }

        if (!res.ok || !data.success) {
            mostrarMensaje(data.mensaje || 'No se pudo ejecutar la consulta.', 'error');
            return;
        }

        const filas = Array.isArray(data.resultados) ? data.resultados : [];
        if (tituloResultados) {
            tituloResultados.textContent = `📊 ${textoConsulta}`;
        }
        renderizarResultados(filas);
        mostrarMensaje(`Consulta ejecutada correctamente (${filas.length} registro(s)).`, 'exito');
    } catch (error) {
        console.error('Error al ejecutar consulta:', error);
        mostrarMensaje('Error de conexión con el servidor.', 'error');
    }
}

if (tipoConsulta) {
    tipoConsulta.addEventListener('change', () => {
        actualizarVisibilidadFiltros();
        mostrarMensaje('');
    });
}

if (formularioReporte) {
    formularioReporte.addEventListener('submit', ejecutarConsulta);
}

if (btnLimpiarFiltros) {
    btnLimpiarFiltros.addEventListener('click', () => {
        setTimeout(() => {
            actualizarVisibilidadFiltros();
            mostrarMensaje('');
        }, 0);
    });
}

document.addEventListener('DOMContentLoaded', () => {
    actualizarVisibilidadFiltros();
});