const formularioPrestamo = document.getElementById('FormularioPrestamo');
const selectAsociado = document.getElementById('Asociado');
const tablaPrestamos = document.getElementById('tablaPrestamos');
const mensajePrestamo = document.getElementById('mensajePrestamo');

let asociados = [];
let prestamos = [];

function obtenerNombreAsociado(asociado) {
    const nombres = asociado.nombres ?? asociado.nombre ?? '';
    const apellidos = asociado.apellidos ?? asociado.apellido ?? '';
    return `${nombres} ${apellidos}`.trim() || 'Asociado sin nombre';
}

// CARGAR ASOCIADOS DESDE MYSQL
async function cargarAsociados() {
    if (!selectAsociado) return;

    selectAsociado.innerHTML = '<option value="">Seleccione un asociado</option>';

    try {
        const respuesta = await fetch('../Modelo/listarAsociados.php', {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });

        const texto = await respuesta.text();
        console.log('Respuesta listarAsociados.php:', texto);

        const data = JSON.parse(texto);

        if (!respuesta.ok || !data.success) {
            mostrarMensaje(data.mensaje || 'No se pudieron cargar los asociados.', 'red');
            return;
        }

        asociados = Array.isArray(data.asociados) ? data.asociados : [];

        if (asociados.length === 0) {
            mostrarMensaje('No hay asociados registrados en la base de datos.', '#b45309');
            return;
        }

        asociados.forEach(asociado => {
            const idAsoc = asociado.idAsociado ?? asociado.id_asociado ?? asociado.documento;
            const opcion = document.createElement('option');
            opcion.value = String(idAsoc);
            opcion.textContent = `${obtenerNombreAsociado(asociado)} - ${asociado.documento}`;
            selectAsociado.appendChild(opcion);
        });
    } catch (error) {
        console.error('Error al cargar asociados:', error);
        mostrarMensaje('Error al cargar asociados. Revisa la consola (F12).', 'red');
    }
}

// CARGAR PRÉSTAMOS DESDE MYSQL
async function cargarPrestamos() {
    if (!tablaPrestamos) return;

    try {
        const respuesta = await fetch('../Modelo/GestionarPrestamos.php', {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });

        const data = await respuesta.json();
        if (respuesta.ok && data.success && Array.isArray(data.prestamos)) {
            prestamos = data.prestamos;
            mostrarPrestamos();
        }
    } catch (error) {
        console.error('Error al cargar préstamos:', error);
    }
}

// GUARDAR PRÉSTAMO EN MYSQL
if (formularioPrestamo) {
    formularioPrestamo.addEventListener('submit', async function (e) {
        e.preventDefault();

        const idAsociado = Number(selectAsociado.value);
        const valorPrestamo = Number(document.getElementById('ValorPrestamo').value);
        const fechaPrestamo = document.getElementById('FechaPrestamo').value;
        const tasaInteres = Number(document.getElementById('Interes').value);
        const numeroCuotas = Number(document.getElementById('Cuotas').value);

        if (!idAsociado) {
            mostrarMensaje('Debe seleccionar un asociado registrado.', 'red');
            return;
        }

        try {
            const respuesta = await fetch('../Modelo/GestionarPrestamos.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    idAsociado,
                    valorPrestamo,
                    fechaPrestamo,
                    tasaInteres,
                    numeroCuotas
                })
            });

            const texto = await respuesta.text();
            console.log('Respuesta al guardar:', texto);
            const data = JSON.parse(texto);

            if (!respuesta.ok || !data.success) {
                mostrarMensaje(data.mensaje || 'No se pudo registrar el préstamo.', 'red');
                return;
            }

            mostrarMensaje(data.mensaje || '¡Préstamo registrado correctamente!', 'green');
            formularioPrestamo.reset();
            await cargarPrestamos();
        } catch (error) {
            console.error('Error al guardar préstamo:', error);
            mostrarMensaje('Error de conexión al guardar el préstamo.', 'red');
        }
    });
}

// MOSTRAR PRÉSTAMOS EN LA TABLA
function mostrarPrestamos() {
    if (!tablaPrestamos) return;
    tablaPrestamos.innerHTML = '';

    prestamos.forEach(p => {
        const fila = document.createElement('tr');
        const datos = [
            p.idPrestamo,
            p.nombreAsociado ?? '',
            '$' + Number(p.valorPrestamo ?? 0).toLocaleString('es-CO'),
            p.fechaPrestamo ?? '',
            p.numeroCuotas ?? '',
            '$' + Number(p.valorPrestamo ?? 0).toLocaleString('es-CO'),
            'Activo'
        ];

        datos.forEach(dato => {
            const celda = document.createElement('td');
            celda.textContent = dato;
            fila.appendChild(celda);
        });

        tablaPrestamos.appendChild(fila);
    });
}

function mostrarMensaje(texto, color) {
    if (!mensajePrestamo) return;
    mensajePrestamo.textContent = texto;
    mensajePrestamo.style.color = color;
}

document.addEventListener('DOMContentLoaded', () => {
    cargarAsociados();
    cargarPrestamos();
});