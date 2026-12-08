
const { clearSession } = require('../lib/auth');

module.exports = function handler(req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    if (req.method !== 'POST' && req.method !== 'GET') {
        res.setHeader('Allow', 'GET, POST');
        return res.status(405).json({
            estado: 'error',
            mensaje: 'Método no permitido'
        });
    }

    clearSession(res);

    if (req.method === 'GET') {
        return res.redirect(302, '/');
    }

    return res.status(200).json({
        estado: 'exito'
    });
};

