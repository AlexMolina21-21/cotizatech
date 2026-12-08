
const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
    throw new Error('Falta configurar la variable DATABASE_URL');
}

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ssl: process.env.NODE_ENV === 'production'
        ? { rejectUnauthorized: false }
        : undefined
});

async function query(text, params = []) {
    return pool.query(text, params);
}

module.exports = {
    pool,
    query
};
