const formularioactividad = document.getElementById("listaActividades");
let esAdministrador = false;
let actividades = [];
let accionesConfiguradas = false;
const formularioActividad = document.getElementById("formActividad");
const modalActividadEl = document.getElementById("modalActividad");
const modalActividad = modalActividadEl ? new bootstrap.Modal(modalActividadEl) : null;

document.getElementById("nuevaActividad")?.addEventListener("click", () => {
    formularioActividad?.reset();
    const inputId = document.getElementById("idActividad");
    const titulo = document.getElementById("tituloModalActividad");
    const btnGuardar = document.getElementById("btnGuardar");
    if (inputId) inputId.value = "";
    if (titulo) titulo.textContent = "Nueva actividad";
    if (btnGuardar) btnGuardar.textContent = "Guardar";
});

async function solicitarApi(metodo, datos) {
    const opciones = {
        method: metodo,
        headers: { "Content-Type": "application/json" },
    };

    if (datos) {
        opciones.body = JSON.stringify(datos);
    }

    const respuesta = await fetch("../Modelo/GestionarActividades.php", opciones);
    const resultado = await respuesta.json();

    if (respuesta.status === 401) {
        window.location.href = "Login.html";
        return null;
    }

    if (!respuesta.ok || !resultado.success) {
        throw new Error(resultado.mensaje || "Error en la solicitud");
    }

    return resultado;
}

function obtenerFechaLocalISO() {
    const ahora = new Date();
    const yyyy = ahora.getFullYear();
    const mm = String(ahora.getMonth() + 1).padStart(2, "0");
    const dd = String(ahora.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

function obtenerMontoRecaudado(valor) {
    if (valor === null || valor === undefined || valor === "") return null;
    if (typeof valor === "string" && valor.trim().toLowerCase() === "pendiente") return null;
    const limpio = typeof valor === "string" ? valor.replace(/[^\d.-]/g, "") : valor;
    const numero = Number(limpio);
    return Number.isFinite(numero) ? numero : null;
}

function actualizarResumen() {
    const totalEl = document.getElementById("totalActividades");
    const proximasEl = document.getElementById("actividadesProximas");
    const recaudadoEl = document.getElementById("totalRecaudadoResumen");
    const conRecaudoEl = document.getElementById("actividadesConRecaudo");

    if (!totalEl || !proximasEl || !recaudadoEl || !conRecaudoEl) {
        return;
    }

    const hoy = obtenerFechaLocalISO();
    let proximas = 0;
    let sumaRecaudado = 0;
    let conRecaudo = 0;

    actividades.forEach((act) => {
        const fechaAct = String(act.fechaEvento || "").slice(0, 10);
        if (fechaAct && fechaAct >= hoy) {
            proximas += 1;
        }

        const monto = obtenerMontoRecaudado(act.totalRecaudado);
        if (monto !== null) {
            sumaRecaudado += monto;
            if (monto > 0) {
                conRecaudo += 1;
            }
        }
    });

    totalEl.textContent = String(actividades.length);
    proximasEl.textContent = String(proximas);
    recaudadoEl.textContent = sumaRecaudado.toLocaleString("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
    });
    conRecaudoEl.textContent = String(conRecaudo);
}

function crearCelda(texto) {
    const celda = document.createElement("td");
    celda.textContent = texto ?? "";
    return celda;
}

function mostrarActividades(listaFiltrada = null) {
    if (!formularioactividad) return;

    const lista = Array.isArray(listaFiltrada) ? listaFiltrada : actividades;
    formularioactividad.replaceChildren();

    if (lista.length === 0) {
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = esAdministrador ? 5 : 4;
        celda.className = "text-center py-4 text-muted";
        celda.textContent = "No hay actividades disponibles.";
        fila.append(celda);
        formularioactividad.append(fila);
        return;
    }

    lista.forEach((actividad) => {
        const fila = document.createElement("tr");
        const monto = obtenerMontoRecaudado(actividad.totalRecaudado);

        fila.append(
            crearCelda(actividad.nombreActividad),
            crearCelda(actividad.fechaEvento),
            crearCelda(actividad.municipio),
            crearCelda(
                monto === null
                    ? "pendiente"
                    : monto.toLocaleString("es-CO", {
                          style: "currency",
                          currency: "COP",
                          maximumFractionDigits: 0,
                      }),
            ),
        );

        if (esAdministrador) {
            const acciones = document.createElement("td");
            acciones.className = "text-nowrap text-center";

            const botonEditar = document.createElement("button");
            botonEditar.type = "button";
            botonEditar.className = "btn btn-sm btn-outline-primary btn-action me-2";
            botonEditar.title = "Editar";
            botonEditar.innerHTML = '<i class="bi bi-pencil-square"></i>';
            botonEditar.addEventListener("click", () => abrirEdicion(actividad));

            const botonEliminar = document.createElement("button");
            botonEliminar.type = "button";
            botonEliminar.className = "btn btn-sm btn-outline-danger btn-action me-2";
            botonEliminar.title = "Eliminar";
            botonEliminar.innerHTML = '<i class="bi bi-trash3-fill"></i>';
            botonEliminar.addEventListener("click", () => eliminarActividad(actividad));

            acciones.append(botonEditar, botonEliminar);

            if (window.gestorSolicitudesAdmin && typeof window.gestorSolicitudesAdmin.abrirParaActividad === "function") {
                const botonSolicitudes = document.createElement("button");
                botonSolicitudes.type = "button";
                botonSolicitudes.className = "btn btn-sm btn-outline-success btn-action";
                botonSolicitudes.title = "Solicitudes de participación";
                botonSolicitudes.innerHTML = '<i class="bi bi-people-fill"></i>';
                botonSolicitudes.addEventListener("click", () =>
                    window.gestorSolicitudesAdmin.abrirParaActividad(actividad),
                );
                acciones.append(botonSolicitudes);
            }

            fila.append(acciones);
        }

        formularioactividad.append(fila);
    });
}

function configurarFiltrosTarjetas() {
    const hoy = obtenerFechaLocalISO();

    document.getElementById("totalActividades")?.closest(".card, .tarjeta, .stat-card, div[class*='card']")?.addEventListener("click", () => {
        mostrarActividades(actividades);
    });

    document.getElementById("actividadesProximas")?.closest(".card, .tarjeta, .stat-card, div[class*='card']")?.addEventListener("click", () => {
        mostrarActividades(actividades.filter((a) => String(a.fechaEvento || "").slice(0, 10) >= hoy));
    });

    document.getElementById("actividadesConRecaudo")?.closest(".card, .tarjeta, .stat-card, div[class*='card']")?.addEventListener("click", () => {
        mostrarActividades(actividades.filter((a) => (obtenerMontoRecaudado(a.totalRecaudado) ?? 0) > 0));
    });
}

async function cargarActividades() {
    try {
        const resultado = await solicitarApi("GET");
        if (!resultado) return;

        const rolGuardado = String(localStorage.getItem("rol") || "").trim().toLowerCase();
        const rolNormalizado = String(resultado.rol || rolGuardado || "").trim().toLowerCase();
        esAdministrador = rolNormalizado === "admin" || rolNormalizado === "administrador";
        if (rolNormalizado) {
            localStorage.setItem("rol", rolNormalizado);
        }

        configurarAcciones();

        actividades = Array.isArray(resultado.actividades) ? resultado.actividades : [];
        actualizarResumen();
        mostrarActividades();
    } catch (error) {
        alert("Error al cargar las actividades: " + error.message);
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
        alert("Actividad eliminada correctamente");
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
        botonNueva?.classList.remove("d-none");
        encabezadoAcciones?.classList.remove("d-none");
        accionesConfiguradas = true;
    }
}

function abrirEdicion(actividad) {
    formularioActividad?.reset();
    document.getElementById("idActividad").value = actividad.idActividad;
    document.getElementById("nombreActividad").value = actividad.nombreActividad;
    document.getElementById("fecha").value = actividad.fechaEvento;
    document.getElementById("municipio").value = actividad.municipio;
    document.getElementById("totalRecaudado").value = actividad.totalRecaudado ?? "";

    document.getElementById("campoTotalRecaudado")?.classList.remove("d-none");
    document.getElementById("tituloModalActividad").textContent = "Editar actividad";
    document.getElementById("btnGuardar").textContent = "Guardar cambios";
    modalActividad?.show();
}

formularioActividad?.addEventListener("submit", async (evento) => {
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
        modalActividad?.hide();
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

document.addEventListener("DOMContentLoaded", () => {
    configurarFiltrosTarjetas();
    cargarActividades();
});