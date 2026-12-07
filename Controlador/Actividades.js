const formularioactividad = document.getElementById("listaActividades");
let esAdministrador = false;
let actividades = [];
let accionesConfiguradas = false;
const formularioActividad = document.getElementById("formActividad");
const modalActividad = new bootstrap.Modal(
    document.getElementById("modalActividad"),
);

document.getElementById("nuevaActividad").addEventListener("click", () => {
    formularioActividad.reset();
    document.getElementById("idActividad").value = "";
    document.getElementById("tituloModalActividad").textContent = "Nueva actividad";
    document.getElementById("btnGuardar").textContent = "Guardar";
});

async function solicitarApi(metodo, datos) {
    const opciones = {
        method: metodo,
        headers: { "content-Type": "application/json" },
    };

    if (datos) {
        opciones.body = JSON.stringify(datos);
    }

    const respuesta = await fetch("../Modelo/GestionarActividades.php", opciones);
    const resultado = await respuesta.json();

    if (respuesta.status === 401) {
        window.location.href = "Login.html";
    }

    if (!respuesta.ok || !resultado.success) {
        throw new Error(resultado.mensaje || "Error en la solicitud");
    }

    return resultado;
}

function actualizarResumen() {
    const totalEl = document.getElementById("totalActividades");
    const proximasEl = document.getElementById("actividadesProximas");
    const recaudadoEl = document.getElementById("totalRecaudadoResumen");
    const conRecaudoEl = document.getElementById("actividadesConRecaudo");

    if (!totalEl || !proximasEl || !recaudadoEl || !conRecaudoEl) {
        return;
    }

    const hoy = new Date().toISOString().slice(0, 10);
    let proximas = 0;
    let sumaRecaudado = 0;
    let conRecaudo = 0;

    actividades.forEach((act) => {
        if (act.fechaEvento && act.fechaEvento >= hoy) {
            proximas += 1;
        }

        if (act.totalRecaudado !== null && act.totalRecaudado !== undefined && act.totalRecaudado !== "") {
            const monto = Number(act.totalRecaudado);
            if (!Number.isNaN(monto)) {
                sumaRecaudado += monto;
                conRecaudo += 1;
            }
        }
    });

    totalEl.textContent = actividades.length;
    proximasEl.textContent = proximas;
    recaudadoEl.textContent = sumaRecaudado.toLocaleString("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
    });
    conRecaudoEl.textContent = conRecaudo;
}

async function cargarActividades() {
    try {
        const resultado = await solicitarApi("GET");

        esAdministrador = resultado.rol === "admin";
        configurarAcciones();

        actividades = resultado.actividades || [];
        actualizarResumen();
        mostrarActividades();
    } catch (error) {
        alert("Error al cargar las actividades: " + error.message);
    }

    function mostrarActividades() {
        formularioactividad.replaceChildren();

        if (actividades.length === 0) {
            const fila = document.createElement("tr");
            const celda = document.createElement("td");
            celda.colSpan = esAdministrador ? 5 : 4;
            celda.className = "text-center py-4 text-muted";
            celda.textContent = "No hay actividades disponibles.";
            fila.append(celda);
            formularioactividad.append(fila);
            return;
        }

        actividades.forEach((actividad) => {
            const fila = document.createElement("tr");
            fila.append(
                crearCelda(actividad.nombreActividad),
                crearCelda(actividad.fechaEvento),
                crearCelda(actividad.municipio),
                crearCelda(
                    actividad.totalRecaudado === null || actividad.totalRecaudado === undefined
                        ? "pendiente"
                        : Number(actividad.totalRecaudado).toLocaleString("es-CO", {
                              style: "currency",
                              currency: "COP",
                          }),
                ),
            );

            if (esAdministrador) {
                const acciones = document.createElement("td");
                acciones.className = "text-nowrap";

                const botonEditar = document.createElement("button");
                botonEditar.type = "button";
                botonEditar.className = "btn btn-sm btn-outline-primary btn-action me-2";
                botonEditar.innerHTML = '<i class="bi bi-pencil-square"></i>';
                botonEditar.addEventListener("click", () => abrirEdicion(actividad));

                const botonEliminar = document.createElement("button");
                botonEliminar.type = "button";
                botonEliminar.className = "btn btn-sm btn-outline-danger btn-action";
                botonEliminar.innerHTML = '<i class="bi bi-trash3-fill"></i>';
                botonEliminar.addEventListener("click", () =>
                    eliminarActividad(actividad),
                );

                acciones.append(botonEditar, botonEliminar);
                fila.append(acciones);
            }

            formularioactividad.append(fila);
        });
    }

    function crearCelda(texto) {
        const celda = document.createElement("td");
        celda.textContent = texto;
        return celda;
    }
}

async function eliminarActividad(actividad) {
    const confirmar = window.confirm(
        `¿Deseas eliminar la actividad "${actividad.nombreActividad}"?`,
    );

    if (!confirmar) {
        return;
    }

    try {
        await solicitarApi("DELETE", { idActividad: actividad.idActividad });
        await cargarActividades();
        alert("actividad eliminada correctamente");
    } catch (error) {
        alert(error.message);
    }
}

function configurarAcciones() {
    if (accionesConfiguradas) {
        return;
    }
    const botonNueva = document.getElementById("nuevaActividad");
    const encabezadoAcciones = document.getElementById("encabezadoAcciones");

    if (esAdministrador) {
        botonNueva.classList.remove("d-none");
        encabezadoAcciones.classList.remove("d-none");
        accionesConfiguradas = true;
    }
}

function abrirEdicion(actividad) {
    formularioActividad.reset();
    document.getElementById("idActividad").value = actividad.idActividad;
    document.getElementById("nombreActividad").value = actividad.nombreActividad;
    document.getElementById("fecha").value = actividad.fechaEvento;
    document.getElementById("municipio").value = actividad.municipio;
    document.getElementById("totalRecaudado").value = actividad.totalRecaudado ?? "";

    document.getElementById("campoTotalRecaudado").classList.remove("d-none");
    document.getElementById("tituloModalActividad").textContent = "Editar actividad";
    document.getElementById("btnGuardar").textContent = "Guardar cambios";
    modalActividad.show();
}

formularioActividad.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const idActividad = document.getElementById("idActividad").value;

    const datos = {
        nombreActividad: document.getElementById("nombreActividad").value.trim(),
        fechaEvento: document.getElementById("fecha").value,
        municipio: document.getElementById("municipio").value.trim(),
    };

    if (idActividad) {
        datos.idActividad = Number(idActividad);
        const total = document.getElementById("totalRecaudado").value;
        datos.totalRecaudado = total === "" ? null : Number(total);
    }

    try {
        await solicitarApi(idActividad ? "PUT" : "POST", datos);
        modalActividad.hide();
        alert(
            idActividad
                ? "Actividad actualizada correctamente"
                : "Actividad creada correctamente",
        );
        cargarActividades();
    } catch (error) {
        alert(error.message);
    }
});

cargarActividades();