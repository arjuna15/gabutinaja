const { getPool, getSessionUser, readJsonBody } = require('./_db');

module.exports = async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    const session = getSessionUser(req);
    if (!session) {
        return res.status(401).json({ error: 'Belum login.' });
    }

    const pool = getPool();

    try {
        const body = req.method === 'POST' ? await readJsonBody(req) : null;
        const profileId = Number(req.method === 'GET' ? req.query?.profileId : body?.profileId);
        if (!profileId) {
            return res.status(400).json({ error: 'profileId wajib diisi.' });
        }

        // Ensure profile belongs to logged-in user
        const [owned] = await pool.query(
            'SELECT id FROM profiles WHERE id = ? AND user_id = ?',
            [profileId, session.id]
        );
        if (owned.length === 0) {
            return res.status(403).json({ error: 'Akses profil ditolak.' });
        }

        if (req.method === 'GET') {
            const [rows] = await pool.query(
                'SELECT movie_json FROM watchlist WHERE profile_id = ? ORDER BY id DESC',
                [profileId]
            );
            const items = rows.map(r => {
                try { return JSON.parse(r.movie_json); } catch { return null; }
            }).filter(Boolean);
            return res.status(200).json({ watchlist: items });
        }

        if (req.method === 'POST') {
            const movie = body?.movie;
            if (!movie || !movie.id) {
                return res.status(400).json({ error: 'Data film tidak valid.' });
            }

            const movieId = String(movie.id);
            const [existing] = await pool.query(
                'SELECT id FROM watchlist WHERE profile_id = ? AND movie_id = ?',
                [profileId, movieId]
            );

            if (existing.length > 0) {
                await pool.query(
                    'DELETE FROM watchlist WHERE profile_id = ? AND movie_id = ?',
                    [profileId, movieId]
                );
            } else {
                await pool.query(
                    'INSERT INTO watchlist (profile_id, movie_id, movie_json) VALUES (?, ?, ?)',
                    [profileId, movieId, JSON.stringify(movie)]
                );
            }

            const [rows] = await pool.query(
                'SELECT movie_json FROM watchlist WHERE profile_id = ? ORDER BY id DESC',
                [profileId]
            );
            const items = rows.map(r => {
                try { return JSON.parse(r.movie_json); } catch { return null; }
            }).filter(Boolean);
            return res.status(200).json({ watchlist: items });
        }

        return res.status(405).json({ error: 'Method not allowed' });
    } catch (err) {
        console.error('[API /watchlist] Error:', err);
        return res.status(500).json({ error: 'Gagal sinkronisasi watchlist di TiDB.' });
    }
};
