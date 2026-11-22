const formAsociado = document.getElementById("FormularioRegistro");

    formAsociado.addEventListener('submit', async function (event) {
        alert("Formulario enviado"); //Muestra un alert cuando se envia el formulario

// Evita recargar la pagina al enviar el formulario       
event.preventDefault();


        const botonGuardar = formAsociado.querySelector('button[type="submit"]'); 
        /*Lee los datos del formulario y los convierte en un objeto*/
        const asociado = Object.fromEntries(new FormData(formAsociado).entries());
        alert(JSON.stringify(asociado));//Muestra los datos del formulario en un alert para depuración

        if(asociado.contraseña !== asociado.ConfirmarContraseña){
            document.getElementById('MensajeRegistro').textContent = "Las contraseñas no coinciden.";
            return;
        }

        delete asociado.ConfirmarContraseña; /*Elimina el campo de  confirmarContraseña antes de enviarlo al servidor*/

        botonGuardar.disabled = true; /*Desabilitar el botón miestras se procesa la solicitud*/
         
        try{
            
            document.getElementById("MensajeRegistro").textContent = "Guardando...";
            document.getElementById("MensajeRegistro").dataset.tipo= '';
            
            
            const respuesta = await fetch(formAsociado.getAttribute('action'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(asociado)
            });

            //pasar la respuesta a json a un objeto de js 
            const resultado = await respuesta.json();

            document.getElementById('MensajeRegistro').textContent = resultado.mensaje;

            if(respuesta.ok && resultado.success){
                formAsociado.reset(); /*Limpia el formulario si la solicitud fue exitosa*/
            }
          
        }catch(error){
            console.error('Error al enviar el formulario:', error);
            document.getElementById("MensajeRegistro").textContent = "Ocurrio un error al enviar el formulario. Por favor, inténtelo de nuevo más tarde.";
        }finally {
            botonGuardar.disabled = false; /*habilitar el boton después de procesar la solicitud.*/
        }
     });