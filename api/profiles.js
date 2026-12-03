const {
    getPool,
    hashSecret,
    verifySecret,
    getSessionUser,
    readJsonBody,
    formatProfileRow
} = require('./_db');

module.exports = async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    const session = getSessionUser(req);
    if (!session) {
        return res.status(401).json({ error: 'Belum login.' });
    }

    const pool = getPool();

    try {
        if (req.method === 'GET') {
            const [rows] = await pool.query(
                'SELECT id, name, avatar, pin_hash FROM profiles WHERE user_id = ? ORDER BY id ASC LIMIT 4',
                [session.id]
            );
            return res.status(200).json({ profiles: rows.map(formatProfileRow) });
        }

        if (req.method === 'POST') {
            const body = await readJsonBody(req);
            const action = body.action || 'create';

            if (action === 'create') {
                const name = String(body.name || '').trim().slice(0, 24);
                const avatar = String(body.avatar || 'blue').trim();
                const pin = String(body.pin || '').trim();

                if (!name) {
                    return res.status(400).json({ error: 'Nama profil wajib diisi.' });
                }
                if (pin && !/^\d{4}$/.test(pin)) {
                    return res.status(400).json({ error: 'PIN harus tepat 4 digit angka.' });
                }

                const [cntRows] = await pool.query(
                    'SELECT COUNT(*) AS cnt FROM profiles WHERE user_id = ?',
                    [session.id]
                );
                if (cntRows[0].cnt >= 4) {
                    return res.status(400).json({ error: 'Maksimal 4 profil per akun.' });
                }

                const pinHash = pin ? hashSecret(pin) : null;
                await pool.query(
                    'INSERT INTO profiles (user_id, name, avatar, pin_hash) VALUES (?, ?, ?, ?)',
                    [session.id, name, avatar, pinHash]
                );

                const [rows] = await pool.query(
                    'SELECT id, name, avatar, pin_hash FROM profiles WHERE user_id = ? ORDER BY id ASC LIMIT 4',
                    [session.id]
                );
                return res.status(201).json({ profiles: rows.map(formatProfileRow) });
            }

            if (action === 'update') {
                const profileId = Number(body.profileId);
                const name = String(body.name || '').trim().slice(0, 24);
                const avatar = String(body.avatar || 'yellow').trim();
                const pin = body.pin !== undefined ? String(body.pin || '').trim() : undefined;

                if (!profileId || !name) {
                    return res.status(400).json({ error: 'ID profil dan nama wajib diisi.' });
                }
                if (pin && !/^\d{4}$/.test(pin)) {
                    return res.status(400).json({ error: 'PIN harus tepat 4 digit angka.' });
                }

                if (pin === '') {
                    await pool.query(
                        'UPDATE profiles SET name = ?, avatar = ?, pin_hash = NULL WHERE id = ? AND user_id = ?',
                        [name, avatar, profileId, session.id]
                    );
                } else if (pin) {
                    await pool.query(
                        'UPDATE profiles SET name = ?, avatar = ?, pin_hash = ? WHERE id = ? AND user_id = ?',
                        [name, avatar, hashSecret(pin), profileId, session.id]
                    );
                } else {
                    await pool.query(
                        'UPDATE profiles SET name = ?, avatar = ? WHERE id = ? AND user_id = ?',
                        [name, avatar, profileId, session.id]
                    );
                }

                const [rows] = await pool.query(
                    'SELECT id, name, avatar, pin_hash FROM profiles WHERE user_id = ? ORDER BY id ASC LIMIT 4',
                    [session.id]
                );
                return res.status(200).json({ profiles: rows.map(formatProfileRow) });
            }

            if (action === 'delete') {
                const profileId = Number(body.profileId);
                if (!Number.isInteger(profileId) || profileId <= 0) {
                    return res.status(400).json({ error: 'ID profil tidak valid.' });
                }
                const [cntRows] = await pool.query(
                    'SELECT COUNT(*) AS cnt FROM profiles WHERE user_id = ?',
                    [session.id]
                );
                if (cntRows[0].cnt <= 1) {
                    return res.status(400).json({ error: 'Minimal harus ada 1 profil tersisa.' });
                }

                await pool.query('DELETE FROM watchlist WHERE profile_id = ?', [profileId]);
                await pool.query('DELETE FROM profiles WHERE id = ? AND user_id = ?', [profileId, session.id]);

                const [rows] = await pool.query(
                    'SELECT id, name, avatar, pin_hash FROM profiles WHERE user_id = ? ORDER BY id ASC LIMIT 4',
                    [session.id]
                );
                return res.status(200).json({ profiles: rows.map(formatProfileRow) });
            }

            if (action === 'verify_pin') {
                const profileId = Number(body.profileId);
                if (!Number.isInteger(profileId) || profileId <= 0) {
                    return res.status(400).json({ error: 'ID profil tidak valid.' });
                }
                const pin = String(body.pin || '').trim();
                const [rows] = await pool.query(
                    'SELECT pin_hash FROM profiles WHERE id = ? AND user_id = ?',
                    [profileId, session.id]
                );
                if (rows.length === 0) {
                    return res.status(404).json({ error: 'Profil tidak ditemukan.' });
                }
                if (!rows[0].pin_hash || verifySecret(pin, rows[0].pin_hash)) {
                    return res.status(200).json({ ok: true });
                }
                return res.status(401).json({ error: 'PIN salah.' });
            }

            return res.status(400).json({ error: 'Action tidak dikenali.' });
        }

        return res.status(405).json({ error: 'Method not allowed' });
    } catch (err) {
        console.error('[API /profiles] Error:', err);
        return res.status(500).json({ error: 'Gagal memproses profil di TiDB.' });
    }
};
