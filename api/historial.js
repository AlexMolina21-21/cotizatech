
const { query } = require('../lib/db');
const { requireAuth } = require('../lib/auth');

module.exports = async function handler(req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    const usuario = requireAuth(req, res);
    if (!usuario) return;

    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        return res.status(405).json({
            estado: 'error',
            mensaje: 'Método no permitido.'
        });
    }

    try {
        const resultado = await query(
            `SELECT id, nombre_cliente, fecha, total
             FROM cotizaciones
             ORDER BY id DESC`
        );

        return res.status(200).json(resultado.rows);

    } catch (error) {
        console.error('Error al consultar historial:', error);

        return res.status(500).json({
            estado: 'error',
            mensaje: 'No se pudo consultar el historial.'
        });
    }
};
