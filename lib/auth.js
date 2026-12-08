
const crypto = require('crypto');

const COOKIE_NAME = 'cotizatech_session';
const SESSION_DURATION = 8 * 60 * 60;

function getSecret() {
    const secret = process.env.AUTH_SECRET;

    if (!secret || secret.length < 32) {
        throw new Error('AUTH_SECRET debe tener al menos 32 caracteres');
    }

    return secret;
}

function createSignature(payload) {
    return crypto
        .createHmac('sha256', getSecret())
        .update(payload)
        .digest('base64url');
}

function createSession(userId) {
    const data = {
        userId,
        expiresAt: Math.floor(Date.now() / 1000) + SESSION_DURATION
    };

    const payload = Buffer
        .from(JSON.stringify(data))
        .toString('base64url');

    return `${payload}.${createSignature(payload)}`;
}

function verifySession(token) {
    try {
        if (!token || typeof token !== 'string') return null;

        const parts = token.split('.');
        if (parts.length !== 2) return null;

        const [payload, signature] = parts;
        const expected = createSignature(payload);

        const receivedBuffer = Buffer.from(signature, 'base64url');
        const expectedBuffer = Buffer.from(expected, 'base64url');

        if (
            receivedBuffer.length !== expectedBuffer.length ||
            !crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
        ) {
            return null;
        }

        const data = JSON.parse(
            Buffer.from(payload, 'base64url').toString('utf8')
        );

        if (
            !Number.isInteger(data.userId) ||
            data.expiresAt <= Math.floor(Date.now() / 1000)
        ) {
            return null;
        }

        return data;
    } catch {
        return null;
    }
}

function getSession(req) {
    const cookieHeader = req.headers.cookie || '';

    const cookies = Object.fromEntries(
        cookieHeader.split(';').map(cookie => {
            const index = cookie.indexOf('=');

            if (index === -1) return ['', ''];

            return [
                cookie.slice(0, index).trim(),
                cookie.slice(index + 1).trim()
            ];
        }).filter(([name]) => name)
    );

    return verifySession(cookies[COOKIE_NAME]);
}

function setSession(res, userId) {
    const token = createSession(userId);
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';

    res.setHeader(
        'Set-Cookie',
        `${COOKIE_NAME}=${token}; HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=${SESSION_DURATION}`
    );
}

function clearSession(res) {
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';

    res.setHeader(
        'Set-Cookie',
        `${COOKIE_NAME}=; HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=0`
    );
}
function requireAuth(req, res) {
    const session = getSession(req);

    if (!session) {
        res.statusCode = 401;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({
            estado: 'error',
            mensaje: 'Sesión no válida. Inicie sesión nuevamente.'
        }));

        return null;
    }

    return session;
}

module.exports = {
    setSession,
    clearSession,
    getSession,
    requireAuth
};

