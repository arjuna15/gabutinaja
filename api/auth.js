const {
    getPool,
    hashSecret,
    verifySecret,
    getSessionUser,
    setSessionCookie,
    clearSessionCookie,
    readJsonBody,
    formatProfileRow
} = require('./_db');

module.exports = async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    const pool = getPool();

    try {
        if (req.method === 'GET') {
            const session = getSessionUser(req);
            if (!session) {
                return res.status(200).json({ user: null, profiles: [] });
            }
            const [rows] = await pool.query(
                'SELECT id, name, avatar, pin_hash FROM profiles WHERE user_id = ? ORDER BY id ASC LIMIT 4',
                [session.id]
            );
            return res.status(200).json({
                user: { id: session.id, email: session.email },
                profiles: rows.map(formatProfileRow)
            });
        }

        if (req.method === 'POST') {
            const body = await readJsonBody(req);
            const action = body.action || 'login';

            if (action === 'logout') {
                clearSessionCookie(res);
                return res.status(200).json({ ok: true });
            }

            const email = String(body.email || '').trim().toLowerCase();
            const password = String(body.password || '');

            if (!email || !email.includes('@') || password.length < 6) {
                return res.status(400).json({
                    error: 'Email harus valid dan password minimal 6 karakter.'
                });
            }

            if (action === 'register') {
                const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
                if (existing.length > 0) {
                    return res.status(409).json({ error: 'Email sudah terdaftar. Silakan Sign In.' });
                }

                const pwHash = hashSecret(password);
                const [result] = await pool.query(
                    'INSERT INTO users (email, password_hash) VALUES (?, ?)',
                    [email, pwHash]
                );
                const userId = result.insertId;
                const defaultName = email.split('@')[0].slice(0, 20) || 'User';

                const [profRes] = await pool.query(
                    'INSERT INTO profiles (user_id, name, avatar) VALUES (?, ?, ?)',
                    [userId, defaultName, 'yellow']
                );

                const user = { id: userId, email };
                setSessionCookie(res, user);
                return res.status(201).json({
                    user,
                    profiles: [{ id: profRes.insertId, name: defaultName, avatar: 'yellow', has_pin: false }]
                });
            }

            if (action === 'login') {
                const [users] = await pool.query(
                    'SELECT id, email, password_hash FROM users WHERE email = ?',
                    [email]
                );
                if (users.length === 0 || !verifySecret(password, users[0].password_hash)) {
                    return res.status(401).json({ error: 'Email atau password salah.' });
                }

                const user = { id: users[0].id, email: users[0].email };
                const [profRows] = await pool.query(
                    'SELECT id, name, avatar, pin_hash FROM profiles WHERE user_id = ? ORDER BY id ASC LIMIT 4',
                    [user.id]
                );

                setSessionCookie(res, user);
                return res.status(200).json({
                    user,
                    profiles: profRows.map(formatProfileRow)
                });
            }

            return res.status(400).json({ error: 'Action tidak dikenali.' });
        }

        return res.status(405).json({ error: 'Method not allowed' });
    } catch (err) {
        console.error('[API /auth] Error:', err);
        return res.status(500).json({ error: 'Terjadi kesalahan server TiDB.' });
    }
};
