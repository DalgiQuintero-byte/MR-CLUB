const formulario = document.getElementById('FormuLogin');
formulario.addEventListener('submit', async function (e) {
    e.preventDefault();

    const botton = formulario.querySelector('button[type="submit"]');
    const mensaje = document.querySelector("#mensajelogin");

    botton.disabled = true;

    try {
        const respuesta = await fetch(formulario.action, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(Object.fromEntries(new FormData(formulario).entries())),
        });

        const resultado = await respuesta.json();

        if (!resultado.success) {
            mensaje.textContent = "No fue posible iniciar sesion. Por favor, verificar tus credenciales";
            botton.disabled = false;
            return;
        }

        localStorage.setItem("logueado", "true");
        localStorage.setItem("rol", resultado.rol);
        localStorage.setItem("nombres", resultado.nombres);
        if (resultado.documento) {
            localStorage.setItem("documento", resultado.documento);
        }

        window.location.href = "dashboard.html";
    } catch (error) {
        console.error("Error al iniciar sesión", error);
        mensaje.textContent = "Ocurrio un error al intentar iniciar sesión. Por favor, inténtalo de nuevo más tarde.";
    } finally {
        botton.disabled = false;
    }
});