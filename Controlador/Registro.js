const formulario = document.getElementById('FormularioRegistro');
const tabla = document.getElementById('tablaAsociados');
const mensaje = document.getElementById('MensajeRegistro') || document.getElementById('mensaje');

let asociados = JSON.parse(localStorage.getItem('asociados')) || [];

function mostrarMensaje(texto, esError = false) {
    if (!mensaje) return;
    mensaje.textContent = texto;
    mensaje.style.color = esError ? '#b91c1c' : '#15803d';
}

if (formulario) {
    formulario.addEventListener('submit', async function (e) {
        e.preventDefault();

        const contrasena = document.getElementById('contrasena').value;
        const confirmarContrasena = document.getElementById('confirmarContrasena').value;

        if (contrasena !== confirmarContrasena) {
            mostrarMensaje('Las contraseñas no coinciden.', true);
            return;
        }

        const generoSeleccionado = document.querySelector('input[name="genero"]:checked');

        const datosRegistro = {
            documento: document.getElementById('Documento').value.trim(),
            nombres: document.getElementById('Nombres').value.trim(),
            apellidos: document.getElementById('apellidos').value.trim(),
            fechaNacimiento: document.getElementById('FechaNacimiento').value,
            direccionResidencia: document.getElementById('DireccionResidencia').value.trim(),
            ciudad: document.getElementById('Ciudad').value,
            telefono: document.getElementById('Telefono').value.trim(),
            email: document.getElementById('Email').value.trim(),
            contrasena: contrasena,
            genero: generoSeleccionado ? generoSeleccionado.value : ''
        };

        try {
            const respuesta = await fetch('../Modelo/GuardarAsociado.php', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(datosRegistro)
            });

            const data = await respuesta.json();

            if (!respuesta.ok || !data.success) {
                mostrarMensaje(data.mensaje || 'No se pudo registrar el asociado.', true);
                return;
            }

            mostrarMensaje(data.mensaje || 'Asociado guardado correctamente', false);
            formulario.reset();

            asociados.push({
                documento: datosRegistro.documento,
                nombres: datosRegistro.nombres,
                apellidos: datosRegistro.apellidos,
                telefono: datosRegistro.telefono,
                ciudad: datosRegistro.ciudad
            });
            localStorage.setItem('asociados', JSON.stringify(asociados));
            mostrarAsociados();
        } catch (error) {
            mostrarMensaje('Error de conexión con el servidor.', true);
        }
    });

    formulario.addEventListener('reset', function () {
        mostrarMensaje('', false);
    });
}

function mostrarAsociados() {
    if (!tabla) return;
    tabla.innerHTML = '';

    asociados.forEach((asociado, indice) => {
        const fila = document.createElement('tr');

        [asociado.documento, asociado.nombres, asociado.apellidos, asociado.telefono, asociado.ciudad].forEach(dato => {
            const celda = document.createElement('td');
            celda.textContent = dato;
            fila.appendChild(celda);
        });

        const celdaAccion = document.createElement('td');
        const botonEliminar = document.createElement('button');
        botonEliminar.type = 'button';
        botonEliminar.textContent = 'Eliminar';
        botonEliminar.addEventListener('click', () => eliminarAsociado(indice));

        celdaAccion.appendChild(botonEliminar);
        fila.appendChild(celdaAccion);
        tabla.appendChild(fila);
    });
}

function eliminarAsociado(indice) {
    if (!confirm('¿Desea eliminar este asociado?')) return;
    asociados.splice(indice, 1);
    localStorage.setItem('asociados', JSON.stringify(asociados));
    mostrarAsociados();
    mostrarMensaje('Asociado eliminado correctamente.', false);
}

mostrarAsociados();