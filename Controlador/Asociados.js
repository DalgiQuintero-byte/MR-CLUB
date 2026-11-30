const formulario = document.getElementById('FormularioRegistro');

formulario.addEventListener('submit', async function(event) {
    alert("Formulario enviado"); 
    event.preventDefault();


    const botonGuardar = formulario.querySelector('button[type="submit"]');
   
    const asociado = Object.fromEntries(new FormData(formulario).entries());
    alert(JSON.stringify(asociado)); 

    if(asociado.contrasena !== asociado.confirmarContrasena) {
        document.getElementById('MensajeRegistro').textContent = "Las contraseñas no coinciden.";
        return;
    }
    
    delete asociado.confirmarContrasena; 

    botonGuardar.disabled = true;

    try{
     
        document.getElementById('MensajeRegistro').textContent = "Guardando...";
        document.getElementById('MensajeRegistro').dataset.tipo = '';

        const respuesta = await fetch(formulario.getAttribute('action'), {
            method: 'POST', 
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(asociado)
        });
  
        const resultado = await respuesta.json();

        document.getElementById('MensajeRegistro').textContent = resultado.mensaje;

        if (respuesta.ok && resultado.success) {
            formulario.reset(); 
            if (typeof cargarAsociados === 'function') cargarAsociados(); 
        }
    } catch (error) {
        console.error('Error al enviar el formulario:',error);
        document.getElementById("MensajeRegistro").textContent ="Ocurrió un error al enviar el formulario. Por favor, inténtelo de nuevo más tarde.";
    } finally {
        botonGuardar.disabled = false; 
    }
});