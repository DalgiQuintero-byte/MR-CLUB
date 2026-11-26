const panelEdicion = document.getElementById('panelEdicionAsociado');
const formEditar = document.getElementById('formEditarAsociado');
const btnActualizar = document.getElementById('btnActualizarAsociado');
const btnCancelar = document.getElementById('btnCancelarEdicion');

const inputId = document.getElementById('idAsociado');
const inputDocumento = document.getElementById('documento');
const inputNombres = document.getElementById('nombres');
const inputApellidos = document.getElementById('apellidos');
const inputFechaNacimiento = document.getElementById('fechaNacimiento');
const selectGenero = document.getElementById('genero');
const inputCiudad = document.getElementById('ciudad');
const inputDireccion = document.getElementById('direccionResidencia');
const inputTelefono = document.getElementById('telefono');
const inputEmail = document.getElementById('email');

const filtroInput = document.getElementById('filtroAsociados');
const btnLimpiarFiltro = document.getElementById('btnLimpiarFiltro');
const cuerpoTabla = document.getElementById('cuerpoTablaAsociados');
const mensajeEstado = document.getElementById('MensajeEstadoAsociados');

let listaAsociados = [];

function escaparHTML(valor) {
    return String(valor ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function mostrarMensaje(texto, tipo = 'info') {
    if (!mensajeEstado) return;
    mensajeEstado.textContent = texto;
    const colores = {
        exito: '#15803d',
        error: '#b91c1c',
        info: '#4c1d95'
    };
    mensajeEstado.style.color = colores[tipo] || colores.info;
}

function abrirFormularioEdicion(asoc) {
    if (!asoc || !panelEdicion) return;
    inputId.value = asoc.idAsociado ?? '';
    inputDocumento.value = asoc.documento ?? '';
    inputNombres.value = asoc.nombres ?? '';
    inputApellidos.value = asoc.apellidos ?? '';
    inputFechaNacimiento.value = asoc.fechaNacimiento ?? '';
    selectGenero.value = asoc.genero ?? '';
    inputCiudad.value = asoc.ciudad ?? '';
    inputDireccion.value = asoc.direccionResidencia ?? '';
    inputTelefono.value = asoc.telefono ?? '';
    inputEmail.value = asoc.email ?? '';

    panelEdicion.classList.remove('oculto');
    panelEdicion.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cerrarFormularioEdicion() {
    if (!panelEdicion || !formEditar) return;
    formEditar.reset();
    inputId.value = '';
    panelEdicion.classList.add('oculto');
}

function renderizarTabla(datos) {
    if (!cuerpoTabla) return;

    if (!Array.isArray(datos) || datos.length === 0) {
        cuerpoTabla.innerHTML = '<tr><td colspan="8" class="fila-vacia">No hay asociados registrados para mostrar.</td></tr>';
        return;
    }

    cuerpoTabla.innerHTML = datos.map((a) => {
        const nombreCompleto = `${a.nombres ?? ''} ${a.apellidos ?? ''}`.trim() || (a.nombreCompleto ?? '-');
        return `
            <tr>
                <td>${escaparHTML(a.documento)}</td>
                <td>${escaparHTML(nombreCompleto)}</td>
                <td>${escaparHTML(a.ciudad || '-')}</td>
                <td>${escaparHTML(a.direccionResidencia || '-')}</td>
                <td>${escaparHTML(a.telefono || '-')}</td>
                <td>${escaparHTML(a.email || '-')}</td>
                <td><span class="badge badge-success">Activo</span></td>
                <td>
                    <div class="acciones-celda">
                        <button type="button" class="btn-editar-fila" data-id="${escaparHTML(a.idAsociado)}">
                            <i class="fa-solid fa-pen"></i> Editar
                        </button>
                        <button type="button" class="btn-eliminar-fila" data-id="${escaparHTML(a.idAsociado)}">
                            <i class="fa-solid fa-trash"></i> Eliminar
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function filtrarTabla() {
    const q = (filtroInput?.value || '').trim().toLowerCase();
    if (!q) {
        renderizarTabla(listaAsociados);
        return;
    }

    const filtrados = listaAsociados.filter((a) => {
        const texto = [
            a.documento,
            a.nombres,
            a.apellidos,
            a.ciudad,
            a.direccionResidencia,
            a.telefono,
            a.email
        ].join(' ').toLowerCase();
        return texto.includes(q);
    });

    renderizarTabla(filtrados);
}

async function cargarAsociados() {
    try {
        const resp = await fetch('../Modelo/GestionarAsociados.php', {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });

        const texto = await resp.text();
        let data;
        try {
            data = JSON.parse(texto);
        } catch (err) {
            console.error('Respuesta inválida de GestionarAsociados.php:', texto);
            mostrarMensaje('Error en la respuesta del servidor al cargar asociados.', 'error');
            return;
        }

        if (!resp.ok || !data.success) {
            mostrarMensaje(data.mensaje || 'No se pudieron cargar los asociados.', 'error');
            return;
        }

        listaAsociados = Array.isArray(data.asociados) ? data.asociados : [];
        filtrarTabla();
    } catch (error) {
        console.error('Error al cargar asociados:', error);
        mostrarMensaje('Error de conexión con el servidor.', 'error');
    }
}

if (formEditar) {
    formEditar.addEventListener('submit', async (event) => {
        event.preventDefault();

        const payload = {
            idAsociado: Number(inputId?.value || 0),
            documento: inputDocumento?.value.trim() || '',
            nombres: inputNombres?.value.trim() || '',
            apellidos: inputApellidos?.value.trim() || '',
            fechaNacimiento: inputFechaNacimiento?.value || '',
            genero: selectGenero?.value || '',
            ciudad: inputCiudad?.value.trim() || '',
            direccionResidencia: inputDireccion?.value.trim() || '',
            telefono: inputTelefono?.value.trim() || '',
            email: inputEmail?.value.trim() || ''
        };

        if (!payload.idAsociado || !payload.documento || !payload.nombres || !payload.apellidos) {
            mostrarMensaje('Documento, nombres y apellidos son obligatorios.', 'error');
            return;
        }

        if (btnActualizar) btnActualizar.disabled = true;
        mostrarMensaje('Actualizando asociado...', 'info');

        try {
            const resp = await fetch('../Modelo/GestionarAsociados.php', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await resp.json();

            if (!resp.ok || !data.success) {
                mostrarMensaje(data.mensaje || 'No se pudo actualizar el asociado.', 'error');
                return;
            }

            mostrarMensaje(data.mensaje || '¡Asociado actualizado correctamente!', 'exito');
            cerrarFormularioEdicion();
            await cargarAsociados();
        } catch (error) {
            console.error('Error al actualizar:', error);
            mostrarMensaje('Error de conexión al actualizar el asociado.', 'error');
        } finally {
            if (btnActualizar) btnActualizar.disabled = false;
        }
    });
}

if (btnCancelar) {
    btnCancelar.addEventListener('click', () => {
        cerrarFormularioEdicion();
        mostrarMensaje('');
    });
}

if (filtroInput) {
    filtroInput.addEventListener('input', filtrarTabla);
}

if (btnLimpiarFiltro) {
    btnLimpiarFiltro.addEventListener('click', () => {
        if (filtroInput) filtroInput.value = '';
        filtrarTabla();
        mostrarMensaje('');
    });
}

if (cuerpoTabla) {
    cuerpoTabla.addEventListener('click', async (event) => {
        const btnEdit = event.target.closest('.btn-editar-fila');
        if (btnEdit) {
            const id = Number(btnEdit.getAttribute('data-id'));
            const asociado = listaAsociados.find((item) => Number(item.idAsociado) === id);
            if (asociado) {
                abrirFormularioEdicion(asociado);
            }
            return;
        }

        const btnDel = event.target.closest('.btn-eliminar-fila');
        if (btnDel) {
            const id = Number(btnDel.getAttribute('data-id'));
            if (!id) return;

            if (!confirm('¿Estás seguro de eliminar este asociado?')) return;

            try {
                const resp = await fetch(`../Modelo/GestionarAsociados.php'S?id=${encodeURIComponent(id)}`, {
                    method: 'DELETE',
                    headers: { 'Accept': 'application/json' }
                });
                const data = await resp.json();

                if (!resp.ok || !data.success) {
                    mostrarMensaje(data.mensaje || 'No se pudo eliminar el asociado.', 'error');
                    return;
                }

                if (Number(inputId?.value) === id) {
                    cerrarFormularioEdicion();
                }

                mostrarMensaje(data.mensaje || 'Asociado eliminado correctamente.', 'exito');
                await cargarAsociados();
            } catch (error) {
                console.error('Error al eliminar:', error);
                mostrarMensaje('Error de conexión al eliminar el asociado.', 'error');
            }
        }
    });
}

document.addEventListener('DOMContentLoaded', cargarAsociados);