
const { pool } = require('../lib/db');
const { requireAuth } = require('../lib/auth');

module.exports = async function handler(req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    const usuario = requireAuth(req, res);
    if (!usuario) return;

    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({
            estado: 'error',
            mensaje: 'Método no permitido.'
        });
    }

    const datos = typeof req.body === 'string'
        ? JSON.parse(req.body)
        : req.body;

    const cliente = String(datos?.cliente || '').trim();
    const carrito = datos?.carrito;

    if (!cliente) {
        return res.status(400).json({
            estado: 'error',
            mensaje: 'Debe ingresar el nombre del cliente.'
        });
    }

    if (cliente.length > 150) {
        return res.status(400).json({
            estado: 'error',
            mensaje: 'El nombre del cliente no puede superar 150 caracteres.'
        });
    }

    if (!Array.isArray(carrito) || carrito.length === 0) {
        return res.status(400).json({
            estado: 'error',
            mensaje: 'El carrito está vacío.'
        });
    }

    if (carrito.length > 100) {
        return res.status(400).json({
            estado: 'error',
            mensaje: 'El carrito supera el límite de productos permitido.'
        });
    }

    const idsProcesados = new Set();
    const productos = [];

    for (const item of carrito) {
        const id = Number(item?.id);
        const cantidad = Number(item?.cantidad);

        if (
            !Number.isSafeInteger(id) || id <= 0 ||
            !Number.isSafeInteger(cantidad) || cantidad < 1
        ) {
            return res.status(400).json({
                estado: 'error',
                mensaje: 'Hay un producto con identificador o cantidad no válida.'
            });
        }

        if (idsProcesados.has(id)) {
            return res.status(400).json({
                estado: 'error',
                mensaje: 'El carrito contiene productos duplicados.'
            });
        }

        idsProcesados.add(id);
        productos.push({ id, cantidad });
    }

    const client = await pool.connect();
    let transaccionIniciada = false;

    try {
        await client.query('BEGIN');
        transaccionIniciada = true;

        const validados = [];
        let total = 0;

        for (const producto of productos) {
            const resultado = await client.query(
                `SELECT id, marca, modelo, precio_unitario, stock
                 FROM equipos
                 WHERE id = $1
                 FOR UPDATE`,
                [producto.id]
            );

            const equipo = resultado.rows[0];

            if (!equipo) {
                throw new Error(
                    'Uno de los equipos seleccionados ya no existe en el inventario.'
                );
            }

            if (producto.cantidad > equipo.stock) {
                throw new Error(
                    `Stock insuficiente para ${equipo.marca} ${equipo.modelo}. Disponible: ${equipo.stock}.`
                );
            }

            const subtotal = Number(
                (Number(equipo.precio_unitario) * producto.cantidad).toFixed(2)
            );

            total = Number((total + subtotal).toFixed(2));

            validados.push({
                id: equipo.id,
                cantidad: producto.cantidad,
                subtotal
            });
        }

        const cotizacion = await client.query(
            `INSERT INTO cotizaciones (nombre_cliente, total)
             VALUES ($1, $2)
             RETURNING id`,
            [cliente, total]
        );

        const cotizacionId = cotizacion.rows[0].id;

        for (const producto of validados) {
            const actualizacion = await client.query(
                `UPDATE equipos
                 SET stock = stock - $1
                 WHERE id = $2 AND stock >= $1`,
                [producto.cantidad, producto.id]
            );

            if (actualizacion.rowCount !== 1) {
                throw new Error(
                    'El inventario cambió durante la cotización. Inténtelo nuevamente.'
                );
            }

            await client.query(
                `INSERT INTO detalles_cotizacion
                 (cotizacion_id, equipo_id, cantidad, precio_linea)
                 VALUES ($1, $2, $3, $4)`,
                [
                    cotizacionId,
                    producto.id,
                    producto.cantidad,
                    producto.subtotal
                ]
            );
        }

        await client.query('COMMIT');
        transaccionIniciada = false;

        return res.status(201).json({
            estado: 'exito',
            id: cotizacionId,
            total,
            mensaje: 'Cotización generada correctamente.'
        });

    } catch (error) {
        if (transaccionIniciada) {
            await client.query('ROLLBACK');
        }

        console.error('Error al generar cotización:', error);

        return res.status(400).json({
            estado: 'error',
            mensaje: error.message || 'No se pudo generar la cotización.'
        });

    } finally {
        client.release();
    }
};
