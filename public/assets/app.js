const modalEquipo = new bootstrap.Modal(document.getElementById('modalEquipo'));
const modalHistorial = new bootstrap.Modal(document.getElementById('modalHistorial'));

let inventarioGlobal = [];
let carrito = [];

document.addEventListener('DOMContentLoaded', () => {
    cargarEquipos();
    renderizarCarrito();
});

async function cargarEquipos() {
    try {
        const res = await fetch('/api/equipos');
        if (!res.ok) throw new Error('No se pudo consultar el inventario.');

        inventarioGlobal = await res.json();
        renderizarTabla(inventarioGlobal);
        actualizarCarritoConInventario();
    } catch (error) {
        console.error('Error al cargar el inventario: ', error);
        document.getElementById('tablaEquipos').innerHTML =
            '<tr><td colspan="5" class="text-center text-danger">Error de conexiÃ³n con el servidor.</td></tr>';
    }
}

function renderizarTabla(arrayEquipos) {
    let html = '';

    arrayEquipos.forEach(eq => {
        const sinStock = parseInt(eq.stock, 10) <= 0;
        html += `
        <tr>
            <td class="fw-bold text-muted">${eq.sku}</td>
            <td>
                <span class="badge bg-secondary me-2">${eq.categoria}</span>
                ${eq.marca} ${eq.modelo}
            </td>
            <td class="fw-bold text-success">$${parseFloat(eq.precio_unitario).toFixed(2)}</td>
            <td>${eq.stock} unid.</td>
            <td class="text-center text-nowrap">
                <button class="btn btn-sm btn-success me-1" onclick="agregarAlCarrito(${eq.id})" title="Agregar al carrito" ${sinStock ? 'disabled' : ''}>
                    <i class="bi bi-cart-plus"></i>
                </button>
                <button class="btn btn-sm btn-outline-secondary me-1" onclick='editarEquipo(${JSON.stringify(eq)})' title="Editar">
                    <i class="bi bi-pencil-square"></i>
                </button>
                <button class="btn btn-sm btn-outline-danger" onclick="eliminarEquipo(${eq.id})" title="Eliminar">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        </tr>`;
    });

    if (arrayEquipos.length === 0) {
        html = '<tr><td colspan="5" class="text-center text-muted">No se encontraron equipos en el inventario.</td></tr>';
    }

    document.getElementById('tablaEquipos').innerHTML = html;
}

function filtrarTabla() {
    const textoBuscado = document.getElementById('buscador').value.trim().toLowerCase();
    const equiposFiltrados = inventarioGlobal.filter(eq => {
        const descripcion = `${eq.sku} ${eq.categoria} ${eq.marca} ${eq.modelo}`.toLowerCase();
        return descripcion.includes(textoBuscado);
    });
    renderizarTabla(equiposFiltrados);
}

function agregarAlCarrito(id) {
    const equipo = inventarioGlobal.find(eq => parseInt(eq.id, 10) === parseInt(id, 10));
    if (!equipo) {
        alert('No se encontrÃ³ el equipo seleccionado.');
        return;
    }

    const existente = carrito.find(item => parseInt(item.id, 10) === parseInt(id, 10));
    const cantidadActual = existente ? existente.cantidad : 0;

    if (cantidadActual + 1 > parseInt(equipo.stock, 10)) {
        alert('No hay suficiente stock disponible para agregar otra unidad.');
        return;
    }

    if (existente) {
        existente.cantidad++;
    } else {
        carrito.push({ id: parseInt(equipo.id, 10), cantidad: 1 });
    }

    renderizarCarrito();
}

function renderizarCarrito() {
    const tabla = document.getElementById('tablaCarrito');
    if (!tabla) return;

    let html = '';
    let total = 0;
    let unidades = 0;

    carrito.forEach(item => {
        const equipo = inventarioGlobal.find(eq => parseInt(eq.id, 10) === parseInt(item.id, 10));
        if (!equipo) return;

        const precio = parseFloat(equipo.precio_unitario);
        const subtotal = precio * item.cantidad;
        total += subtotal;
        unidades += item.cantidad;

        html += `
        <tr>
            <td class="fw-bold">${equipo.sku}</td>
            <td>${equipo.marca} ${equipo.modelo}</td>
            <td>
                <input type="number" class="form-control form-control-sm" min="1"
                       max="${equipo.stock}" value="${item.cantidad}"
                       onchange="cambiarCantidad(${item.id}, this.value)">
            </td>
            <td>$${precio.toFixed(2)}</td>
            <td class="fw-bold">$${subtotal.toFixed(2)}</td>
            <td class="text-center">
                <button class="btn btn-sm btn-outline-danger" onclick="eliminarDelCarrito(${item.id})" title="Quitar">
                    <i class="bi bi-x-lg"></i>
                </button>
            </td>
        </tr>`;
    });

    if (html === '') {
        html = '<tr><td colspan="6" class="text-center text-muted py-4">El carrito estÃ¡ vacÃ­o. Agregue equipos desde el inventario.</td></tr>';
    }

    tabla.innerHTML = html;
    document.getElementById('totalCarrito').textContent = `$${total.toFixed(2)}`;
    document.getElementById('contadorCarrito').textContent = `${unidades} ${unidades === 1 ? 'producto' : 'productos'}`;
}

function cambiarCantidad(id, valor) {
    const cantidad = parseInt(valor, 10);
    const item = carrito.find(p => parseInt(p.id, 10) === parseInt(id, 10));
    const equipo = inventarioGlobal.find(eq => parseInt(eq.id, 10) === parseInt(id, 10));

    if (!item || !equipo) return;

    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > parseInt(equipo.stock, 10)) {
        alert(`Ingrese una cantidad entre 1 y ${equipo.stock}.`);
        renderizarCarrito();
        return;
    }

    item.cantidad = cantidad;
    renderizarCarrito();
}

function eliminarDelCarrito(id) {
    carrito = carrito.filter(item => parseInt(item.id, 10) !== parseInt(id, 10));
    renderizarCarrito();
}

function limpiarCarrito() {
    if (carrito.length === 0) return;
    if (!confirm('Â¿Desea quitar todos los productos del carrito?')) return;
    carrito = [];
    renderizarCarrito();
}

function actualizarCarritoConInventario() {
    carrito = carrito.filter(item => {
        const equipo = inventarioGlobal.find(eq => parseInt(eq.id, 10) === parseInt(item.id, 10));
        if (!equipo) return false;
        item.cantidad = Math.min(item.cantidad, parseInt(equipo.stock, 10));
        return item.cantidad > 0;
    });
    renderizarCarrito();
}

async function generarCotizacion() {
    if (carrito.length === 0) {
        alert('Agregue al menos un equipo al carrito.');
        return;
    }

    const cliente = document.getElementById('nombreCliente').value.trim();
    if (!cliente) {
        alert('Ingrese el nombre del cliente.');
        document.getElementById('nombreCliente').focus();
        return;
    }

    const boton = document.getElementById('btnGenerarCotizacion');
    const ventanaPDF = window.open('about:blank', '_blank');
    boton.disabled = true;
    boton.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Generando...';

    try {
        const res = await fetch('/api/cotizar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                cliente: cliente,
                carrito: carrito.map(item => ({ id: item.id, cantidad: item.cantidad }))
            })
        });

        const resultado = await res.json();
        if (!res.ok || resultado.estado !== 'exito') {
            throw new Error(resultado.mensaje || 'No se pudo generar la cotizaciÃ³n.');
        }

        if (ventanaPDF) {
            ventanaPDF.location.href = `/api/pdf?id=${resultado.id}`;
        } else {
            alert('El navegador bloqueÃ³ la ventana del PDF. Puede abrirlo desde el historial.');
        }
        alert(`Factura interna N.Âº ${resultado.id} generada correctamente.`);

        carrito = [];
        document.getElementById('nombreCliente').value = '';
        renderizarCarrito();
        await cargarEquipos();
    } catch (error) {
        if (ventanaPDF && !ventanaPDF.closed) ventanaPDF.close();
        console.error(error);
        alert(error.message || 'OcurriÃ³ un error al generar la cotizaciÃ³n.');
    } finally {
        boton.disabled = false;
        boton.innerHTML = '<i class="bi bi-file-earmark-pdf me-1"></i>Generar factura interna PDF';
    }
}

function abrirModal() {
    document.getElementById('formEquipo').reset();
    document.getElementById('eq_id').value = '';
    document.getElementById('tituloModal').innerHTML = '<i class="bi bi-pc-display me-2"></i>Registrar Equipo';
    modalEquipo.show();
}

function editarEquipo(eq) {
    document.getElementById('eq_id').value = eq.id;
    document.getElementById('eq_sku').value = eq.sku;
    document.getElementById('eq_categoria').value = eq.categoria;
    document.getElementById('eq_marca').value = eq.marca;
    document.getElementById('eq_modelo').value = eq.modelo;
    document.getElementById('eq_precio').value = eq.precio_unitario;
    document.getElementById('eq_stock').value = eq.stock;

    document.getElementById('tituloModal').innerHTML = '<i class="bi bi-pencil-square me-2"></i>Editar Equipo';
    modalEquipo.show();
}

async function guardarEquipo() {
    const id = document.getElementById('eq_id').value;
    const datos = {
        id: id,
        sku: document.getElementById('eq_sku').value,
        categoria: document.getElementById('eq_categoria').value,
        marca: document.getElementById('eq_marca').value,
        modelo: document.getElementById('eq_modelo').value,
        precio_unitario: parseFloat(document.getElementById('eq_precio').value),
        stock: parseInt(document.getElementById('eq_stock').value, 10)
    };

    try {
        const respuesta = await fetch('/api/equipos', {
            method: id ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(datos)
        });
        const resultado = await respuesta.json();
        if (!respuesta.ok || resultado.estado === 'error') throw new Error(resultado.mensaje || 'No se pudo guardar el equipo.');

        modalEquipo.hide();
        document.getElementById('buscador').value = '';
        await cargarEquipos();
    } catch (error) {
        alert(error.message);
    }
}

async function eliminarEquipo(id) {
    if (!confirm('Â¿EstÃ¡s seguro de eliminar este equipo de forma permanente?')) return;

    try {
        const respuesta = await fetch(`/api/equipos?id=${id}`, { method: 'DELETE' });
        const resultado = await respuesta.json();
        if (!respuesta.ok || resultado.estado === 'error') throw new Error(resultado.mensaje || 'No se pudo eliminar el equipo.');
        carrito = carrito.filter(item => parseInt(item.id, 10) !== parseInt(id, 10));
        document.getElementById('buscador').value = '';
        await cargarEquipos();
    } catch (error) {
        alert(error.message);
    }
}

async function verHistorial() {
    try {
        const res = await fetch('/api/historial');
        if (!res.ok) throw new Error('No se pudo cargar el historial.');
        const cotizaciones = await res.json();
        let html = '';

        cotizaciones.forEach(c => {
            html += `
            <tr>
                <td class="fw-bold text-muted">${c.id}</td>
                <td>${c.nombre_cliente}</td>
                <td>${c.fecha}</td>
                <td class="fw-bold text-success">$${parseFloat(c.total).toFixed(2)}</td>
                <td class="text-center">
                    <a href="/api/pdf?id=${c.id}" target="_blank" class="btn btn-sm btn-outline-danger">
                        <i class="bi bi-file-earmark-pdf"></i> PDF
                    </a>
                </td>
            </tr>`;
        });

        if (cotizaciones.length === 0) {
            html = '<tr><td colspan="5" class="text-center text-muted">No hay cotizaciones registradas.</td></tr>';
        }

        document.getElementById('tablaHistorial').innerHTML = html;
        modalHistorial.show();
    } catch (error) {
        alert(error.message);
    }
}

