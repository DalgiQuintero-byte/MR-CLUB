async cargarAsociados() {
    const select = document.getElementById('Asociado');
    if (!select) return;

    select.innerHTML = '<option value="">Seleccione un asociado...</option>';

    try {
        const respuesta = await fetch('../Modelo/listarAsociados.php', {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });

        const texto = await respuesta.text();
        console.log('Respuesta listarAsociados.php:', texto);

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
            const msg = data.mensaje || 'No hay asociados registrados para mostrar.';
            if (typeof this.mostrarMensaje === 'function') {
                this.mostrarMensaje(msg, 'error');
            }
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
                select.appendChild(opcion);
            }
        });
    } catch (error) {
        console.error('Error al cargar asociados en el select:', error);
        if (typeof this.mostrarMensaje === 'function') {
            this.mostrarMensaje(error.message || 'Error al cargar los asociados.', 'error');
        }
    }
}