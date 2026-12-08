
const { query } = require('../lib/db');
const bcrypt = require('bcryptjs');
const { setSession } = require('../lib/auth');

module.exports = async function handler(req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({
            estado: 'error',
            mensaje: 'Método no permitido'
        });
    }

    try {
        const datos = typeof req.body === 'string'
            ? JSON.parse(req.body)
            : req.body;

        const email = String(datos?.email || '').trim().toLowerCase();
        const password = String(datos?.password || '');

        if (!email || !password) {
            return res.status(400).json({
                estado: 'error',
                mensaje: 'Ingrese el correo y la contraseña.'
            });
        }

        const resultado = await query(
            'SELECT id, email, password FROM usuarios WHERE LOWER(email) = $1',
            [email]
        );

        const usuario = resultado.rows[0];

        if (!usuario || !(await bcrypt.compare(password, usuario.password))) {
            return res.status(401).json({
                estado: 'error',
                mensaje: 'Credenciales inválidas'
            });
        }

        setSession(res, Number(usuario.id));

        return res.status(200).json({
            estado: 'exito'
        });

    } catch (error) {
        console.error('Error en inicio de sesión:', error);

        return res.status(500).json({
            estado: 'error',
            mensaje: 'Error interno al iniciar sesiÃ³n.'
        });
    }
};

