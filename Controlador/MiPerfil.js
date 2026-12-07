const formMiPerfil = document.getElementById('formMiPerfil');
const perfilIdAsociado = document.getElementById('perfilIdAsociado');
const perfilDocumento = document.getElementById('perfilDocumento');
const perfilNombres = document.getElementById('perfilNombres');
const perfilApellidos = document.getElementById('perfilApellidos');
const perfilFechaNacimiento = document.getElementById('perfilFechaNacimiento');
const perfilGenero = document.getElementById('perfilGenero');
const perfilCiudad = document.getElementById('perfilCiudad');
const perfilDireccion = document.getElementById('perfilDireccion');
const perfilTelefono = document.getElementById('perfilTelefono');
const perfilEmail = document.getElementById('perfilEmail');

const btnEditarPerfil = document.getElementById('btnEditarPerfil');
const btnGuardarPerfil = document.getElementById('btnGuardarPerfil');
const btnCancelarPerfil = document.getElementById('btnCancelarPerfil');
const nombreUsuarioBarra = document.getElementById('nombreUsuarioBarra');
const mensajePerfil = document.getElementById('mensajePerfil');

let asociadoActual = null;

const camposEditables = [
    perfilNombres,
    perfilApellidos,
    perfilFechaNacimiento,
    perfilGenero,
    perfilCiudad,
    perfilDireccion,
    perfilTelefono,
    perfilEmail
];

function mostrarEstadoPerfil(texto, tipo = 'info') {
    if (!mensajePerfil) return;
    mensajePerfil.textContent = texto;
    const colores = {
        exito: '#15803d',
        error: '#b91c1c',
        info: '#4c1d95'
    };
    mensajePerfil.style.color = colores[tipo] || colores.info;
}

function actualizarNombreBarra(asoc, fallbackNombre = '') {
    if (!nombreUsuarioBarra) return;
    const nombreCompleto = `${asoc?.nombres ?? ''} ${asoc?.apellidos ?? ''}`.trim() || fallbackNombre.trim();
    if (nombreCompleto) {
        nombreUsuarioBarra.textContent = nombreCompleto;
    }
}

function rellenarCampos(asoc) {
    if (!asoc) return;
    if (perfilIdAsociado) perfilIdAsociado.value = asoc.idAsociado ?? '';
    if (perfilDocumento) perfilDocumento.value = asoc.documento ?? '';
    if (perfilNombres) perfilNombres.value = asoc.nombres ?? '';
    if (perfilApellidos) perfilApellidos.value = asoc.apellidos ?? '';
    if (perfilFechaNacimiento) perfilFechaNacimiento.value = asoc.fechaNacimiento ?? '';
    if (perfilGenero) perfilGenero.value = asoc.genero ?? '';
    if (perfilCiudad) perfilCiudad.value = asoc.ciudad ?? '';
    if (perfilDireccion) perfilDireccion.value = asoc.direccionResidencia ?? '';
    if (perfilTelefono) perfilTelefono.value = asoc.telefono ?? '';
    if (perfilEmail) perfilEmail.value = asoc.email ?? '';

    actualizarNombreBarra(asoc);
}

function activarEdicion(habilitar) {
    camposEditables.forEach((input) => {
        if (!input) return;
        input.readOnly = !habilitar;
        input.classList.toggle('campo-editable', habilitar);
    });

    if (btnEditarPerfil) btnEditarPerfil.classList.toggle('oculto', habilitar);
    if (btnGuardarPerfil) btnGuardarPerfil.classList.toggle('oculto', !habilitar);
    if (btnCancelarPerfil) btnCancelarPerfil.classList.toggle('oculto', !habilitar);
}

async function cargarMiPerfil() {
    const nombreGuardado = sessionStorage.getItem('nombres') || localStorage.getItem('nombres') || '';
    if (nombreGuardado && nombreUsuarioBarra) {
        nombreUsuarioBarra.textContent = nombreGuardado;
    }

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
            mostrarEstadoPerfil('No se pudo leer la información del perfil.', 'error');
            return;
        }

        const lista = Array.isArray(data.asociados)
            ? data.asociados
            : (data.asociado ? [data.asociado] : []);

        if (!resp.ok || !data.success || lista.length === 0) {
            mostrarEstadoPerfil(data.mensaje || 'No hay datos personales disponibles.', 'error');
            return;
        }

        const docSesion =
            data.documentoSesion ||
            sessionStorage.getItem('documento') ||
            localStorage.getItem('documento') ||
            '';

        asociadoActual = docSesion
            ? (lista.find((a) => String(a.documento) === String(docSesion)) || lista[0])
            : lista[0];

        rellenarCampos(asociadoActual);
        activarEdicion(false);
        mostrarEstadoPerfil('');
    } catch (error) {
        console.error('Error al cargar mi perfil:', error);
        mostrarEstadoPerfil('Error de conexión al consultar tus datos personales.', 'error');
    }
}

if (btnEditarPerfil) {
    btnEditarPerfil.addEventListener('click', () => {
        activarEdicion(true);
        mostrarEstadoPerfil('Puedes modificar tus datos y luego pulsar "Guardar Cambios".', 'info');
    });
}

if (btnCancelarPerfil) {
    btnCancelarPerfil.addEventListener('click', () => {
        rellenarCampos(asociadoActual);
        activarEdicion(false);
        mostrarEstadoPerfil('');
    });
}

if (formMiPerfil) {
    formMiPerfil.addEventListener('submit', async (event) => {
        event.preventDefault();

        const payload = {
            idAsociado: Number(perfilIdAsociado?.value || 0),
            documento: perfilDocumento?.value.trim() || '',
            nombres: perfilNombres?.value.trim() || '',
            apellidos: perfilApellidos?.value.trim() || '',
            fechaNacimiento: perfilFechaNacimiento?.value || '',
            genero: perfilGenero?.value.trim() || '',
            ciudad: perfilCiudad?.value.trim() || '',
            direccionResidencia: perfilDireccion?.value.trim() || '',
            telefono: perfilTelefono?.value.trim() || '',
            email: perfilEmail?.value.trim() || ''
        };

        if (!payload.idAsociado || !payload.documento || !payload.nombres || !payload.apellidos) {
            mostrarEstadoPerfil('Nombres y apellidos son obligatorios.', 'error');
            return;
        }

        if (btnGuardarPerfil) btnGuardarPerfil.disabled = true;
        mostrarEstadoPerfil('Guardando cambios en la base de datos...', 'info');

        try {
            const resp = await fetch('../Modelo/GestionarAsociados.php', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await resp.json();

            if (!resp.ok || !data.success) {
                mostrarEstadoPerfil(data.mensaje || 'No se pudieron guardar los cambios.', 'error');
                return;
            }

            asociadoActual = { ...asociadoActual, ...payload };
            rellenarCampos(asociadoActual);
            activarEdicion(false);
            mostrarEstadoPerfil(data.mensaje || '¡Datos actualizados correctamente en la base de datos!', 'exito');
        } catch (error) {
            console.error('Error al guardar perfil:', error);
            mostrarEstadoPerfil('Error de conexión al guardar los cambios.', 'error');
        } finally {
            if (btnGuardarPerfil) btnGuardarPerfil.disabled = false;
        }
    });
}

document.addEventListener('DOMContentLoaded', cargarMiPerfil);