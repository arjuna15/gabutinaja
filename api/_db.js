const mysql = require('mysql2/promise');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

if (!process.env.TIDB_HOST) {
    try {
        const envFile = fs.readFileSync(path.join(process.cwd(), '.env.local'), 'utf8');
        for (const line of envFile.split('\n')) {
            const m = line.match(/^([^#=]+)=(.*)$/);
            if (m && !process.env[m[1].trim()]) {
                process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '');
            }
        }
    } catch {}
}

let pool;

function getPool() {
    if (!pool) {
        pool = mysql.createPool({
            host: process.env.TIDB_HOST,
            port: Number(process.env.TIDB_PORT || 4000),
            user: process.env.TIDB_USER,
            password: process.env.TIDB_PASSWORD,
            database: process.env.TIDB_DATABASE || 'gabutinaja',
            ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
            waitForConnections: true,
            connectionLimit: 5,
            enableKeepAlive: true
        });
    }
    return pool;
}

const AUTH_SECRET = process.env.AUTH_SECRET || 'gabutinaja-default-secret-change-me';
const SESSION_COOKIE = 'gabutin_session';

function hashSecret(plain) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(String(plain), salt, 64).toString('hex');
    return `${salt}:${derived}`;
}

function verifySecret(plain, stored) {
    if (!stored || !stored.includes(':')) return false;
    const [salt, keyHex] = stored.split(':');
    const derived = crypto.scryptSync(String(plain), salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
}

function signToken(payloadObj) {
    const data = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
    const sig = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
    return `${data}.${sig}`;
}

function verifyToken(token) {
    if (!token || !token.includes('.')) return null;
    const [data, sig] = token.split('.');
    const expected = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
    if (sig.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    try {
        const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
        if (parsed.exp && Date.now() > parsed.exp) return null;
        return parsed;
    } catch {
        return null;
    }
}

function parseCookies(req) {
    const header = req.headers.cookie || '';
    const out = {};
    header.split(';').forEach(part => {
        const idx = part.indexOf('=');
        if (idx > -1) {
            const k = part.slice(0, idx).trim();
            const v = part.slice(idx + 1).trim();
            out[k] = decodeURIComponent(v);
        }
    });
    return out;
}

function getSessionUser(req) {
    const cookies = parseCookies(req);
    return verifyToken(cookies[SESSION_COOKIE]);
}

function setSessionCookie(res, user) {
    const token = signToken({
        id: user.id,
        email: user.email,
        exp: Date.now() + 30 * 24 * 60 * 60 * 1000
    });
    const isProd = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
    const flags = [
        `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
        'Path=/',
        'HttpOnly',
        'SameSite=Lax',
        `Max-Age=${30 * 24 * 60 * 60}`
    ];
    if (isProd) flags.push('Secure');
    res.setHeader('Set-Cookie', flags.join('; '));
}

function clearSessionCookie(res) {
    res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function readJsonBody(req) {
    if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
    return new Promise((resolve) => {
        let raw = '';
        req.on('data', chunk => { raw += chunk; });
        req.on('end', () => {
            try {
                resolve(raw ? JSON.parse(raw) : {});
            } catch {
                resolve({});
            }
        });
    });
}

function formatProfileRow(row) {
    return {
        id: row.id,
        name: row.name,
        avatar: row.avatar,
        has_pin: Boolean(row.pin_hash)
    };
}

module.exports = {
    getPool,
    hashSecret,
    verifySecret,
    getSessionUser,
    setSessionCookie,
    clearSessionCookie,
    readJsonBody,
    formatProfileRow
};
