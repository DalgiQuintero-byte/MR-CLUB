document.addEventListener('DOMContentLoaded', () => {
    const logueado = localStorage.getItem('logueado');

    if (logueado !== 'true') {
        window.location.href = '../vista/Login.html';
        return;
    }

    const nombre = localStorage.getItem('nombre');
    const rol = String(localStorage.getItem('rol') || '').trim().toLowerCase();

    const nombreUsuarioEl = document.getElementById('nombreUsuario');
    if (nombreUsuarioEl) {
        nombreUsuarioEl.textContent = nombre || 'Usuario';
    }

    const administrador = document.getElementById('tarjetasadministrador');
    const asociado = document.getElementById('Tarjetasasociado');

    if (rol === 'admin') {
        administrador?.classList.remove('d-none');
        asociado?.classList.add('d-none');
    } else {
        administrador?.classList.add('d-none');
        asociado?.classList.remove('d-none');
    }
});

async function cerrarSesion() {
    try {
        const respuesta = await fetch('../Modelo/cerrarSesion.php', { method: 'POST' });

        if (!respuesta.ok) {
            throw new Error('Error al cerrar sesión');
        }

        localStorage.clear();
        window.location.href = 'Login.html';
    } catch (error) {
        console.error('Error al cerrar sesión', error);
    }
}