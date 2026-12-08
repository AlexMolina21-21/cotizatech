
const { query } = require('../lib/db');
const { requireAuth } = require('../lib/auth');

module.exports = async function handler(req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    const usuario = requireAuth(req, res);
    if (!usuario) return;

    try {
        if (req.method === 'GET') {
            const resultado = await query(
                'SELECT * FROM equipos ORDER BY id DESC'
            );

            return res.status(200).json(resultado.rows);
        }

        if (req.method === 'POST' || req.method === 'PUT') {
            const datos = typeof req.body === 'string'
                ? JSON.parse(req.body)
                : req.body;

            const sku = String(datos?.sku || '').trim();
            const categoria = String(datos?.categoria || '').trim();
            const marca = String(datos?.marca || '').trim();
            const modelo = String(datos?.modelo || '').trim();
            const precio = Number(datos?.precio_unitario);
            const stock = Number(datos?.stock);

            if (
                !sku || !categoria || !marca || !modelo ||
                !Number.isFinite(precio) || precio < 0 ||
                !Number.isInteger(stock) || stock < 0
            ) {
                return res.status(400).json({
                    estado: 'error',
                    mensaje: 'Complete correctamente todos los campos.'
                });
            }

            if (
                sku.length > 50 ||
                categoria.length > 100 ||
                marca.length > 100 ||
                modelo.length > 150
            ) {
                return res.status(400).json({
                    estado: 'error',
                    mensaje: 'Uno de los campos supera la longitud permitida.'
                });
            }

            if (req.method === 'POST') {
                await query(
                    `INSERT INTO equipos
                    (sku, categoria, marca, modelo, precio_unitario, stock)
                    VALUES ($1, $2, $3, $4, $5, $6)`,
                    [sku, categoria, marca, modelo, precio, stock]
                );

                return res.status(201).json({
                    estado: 'exito',
                    mensaje: 'Equipo registrado correctamente.'
                });
            }

            const id = Number(datos?.id);

            if (!Number.isSafeInteger(id) || id <= 0) {
                return res.status(400).json({
                    estado: 'error',
                    mensaje: 'Identificador de equipo no válido.'
                });
            }

            const resultado = await query(
                `UPDATE equipos
                 SET sku = $1, categoria = $2, marca = $3,
                     modelo = $4, precio_unitario = $5, stock = $6
                 WHERE id = $7`,
                [sku, categoria, marca, modelo, precio, stock, id]
            );

            if (resultado.rowCount === 0) {
                return res.status(404).json({
                    estado: 'error',
                    mensaje: 'El equipo no existe.'
                });
            }

            return res.status(200).json({
                estado: 'exito',
                mensaje: 'Equipo actualizado correctamente.'
            });
        }

        if (req.method === 'DELETE') {
            const id = Number(req.query?.id);

            if (!Number.isSafeInteger(id) || id <= 0) {
                return res.status(400).json({
                    estado: 'error',
                    mensaje: 'Falta un identificador válido.'
                });
            }

            const resultado = await query(
                'DELETE FROM equipos WHERE id = $1',
                [id]
            );

            return res.status(200).json({
                estado: 'exito',
                eliminados: resultado.rowCount
            });
        }

        res.setHeader('Allow', 'GET, POST, PUT, DELETE');

        return res.status(405).json({
            estado: 'error',
            mensaje: 'Método no permitido.'
        });

    } catch (error) {
        console.error('Error en equipos:', error);

        if (error.code === '23505') {
            return res.status(409).json({
                estado: 'error',
                mensaje: 'Ya existe un equipo con ese SKU.'
            });
        }

        if (error.code === '23503') {
            return res.status(409).json({
                estado: 'error',
                mensaje: 'No se puede eliminar el equipo porque tiene cotizaciones asociadas.'
            });
        }

        return res.status(500).json({
            estado: 'error',
            mensaje: 'No se pudo procesar la operación del inventario.'
        });
    }
};
