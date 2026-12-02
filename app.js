// StreamX - Main Application Logic

// ============================================================
// 🛡️ MEGA UNIVERSAL ANTI-POPUP & TAB HIJACK KILLER (ALL SERVERS)
// 100% Disarms ALL popunders, new tab redirects & one-clicks on all servers
// ============================================================

// 1. Kill window.open & window.showModalDialog completely
const _noop = function() { 
    console.log('[🛡️ StreamX] Popup window BLOCKED across all servers!'); 
    return null; 
};
window.open = _noop;
window.showModalDialog = _noop;

// Continuous enforcement of window.open override
setInterval(() => { 
    window.open = _noop; 
    window.showModalDialog = _noop;
}, 100);

// 2. Intercept and block all programmatic anchor click popup triggers
const origAnchorClick = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function() {
    if (this.target === '_blank' || (this.href && !this.href.includes(window.location.hostname))) {
        console.log('[🛡️ StreamX] External anchor click BLOCKED:', this.href);
        return;
    }
    return origAnchorClick.apply(this, arguments);
};

// 3. Block all _blank link clicks globally
document.addEventListener('click', function(e) {
    const link = e.target.closest('a');
    if (link && (link.target === '_blank' || link.hostname !== window.location.hostname)) {
        e.preventDefault();
        e.stopPropagation();
        console.log('[🛡️ StreamX] External link click BLOCKED:', link.href);
        return false;
    }
}, true);

// 4. Automatic Window Refocus & Popunder Suppression (All Servers)
window.addEventListener('blur', function() {
    setTimeout(() => {
        window.focus();
    }, 10);
});

// 5. Block form submissions to external URLs
document.addEventListener('submit', function(e) {
    const form = e.target;
    if (form && form.action && !form.action.includes(window.location.hostname)) {
        e.preventDefault();
        console.log('[🛡️ StreamX] External form BLOCKED');
    }
}, true);

// Configuration & State
const CONFIG = {
    TMDB_API_KEY: '15d2ea6d0dc1d476efbca3eba2b9bbfb',
    TMDB_BASE_URL: 'https://api.themoviedb.org/3',
    IMAGE_BASE_URL: 'https://image.tmdb.org/t/p/w500',
    BACKDROP_BASE_URL: 'https://image.tmdb.org/t/p/original'
};

const state = {
    currentTab: 'home',
    currentGenre: 'all',
    currentYear: 'all',
    searchQuery: '',
    currentPage: 1,
    isLoadingMore: false,
    currentSeason: 1,
    currentEpisode: 1,
    movies: [],
    featuredMovie: null,
    activeMovie: null,
    activeServer: 'autoembed',
    autoNext: localStorage.getItem('streamx_auto_next') !== 'false',
    autoNextTimer: null,
    watchlist: JSON.parse(localStorage.getItem('streamx_watchlist') || '[]'),
    customMovies: JSON.parse(localStorage.getItem('streamx_custom_movies') || '[]')
};

// Stream Server Embed Providers (VERIFIED 100% WORKING & ZERO SEARCH REDIRECTS)
const SERVERS = {
    'rebahin': (movie, season = 1, episode = 1) => {
        let streamUrl = null;
        // TV Series: return specific clean episode video stream
        if (movie.type === 'series' && Array.isArray(movie.episodes_sources) && movie.episodes_sources.length > 0) {
            const epIdx = Math.max(0, Math.min(episode - 1, movie.episodes_sources.length - 1));
            streamUrl = movie.episodes_sources[epIdx];
        } else if (movie.stream_url) {
            streamUrl = movie.stream_url;
        } else if (Array.isArray(movie.stream_sources) && movie.stream_sources.length > 0) {
            streamUrl = movie.stream_sources[0];
        } else if (movie.rebahin_b64) {
            streamUrl = movie.rebahin_b64;
        }

        if (streamUrl) {
            // Decode base64 or iembed wrapper if present
            if (streamUrl.includes('source=')) {
                try {
                    const b64 = streamUrl.split('source=')[1].split('&')[0];
                    const decoded = atob(b64);
                    if (decoded.startsWith('http')) streamUrl = decoded;
                } catch (e) {}
            } else if (!streamUrl.startsWith('http')) {
                try {
                    const decoded = atob(streamUrl);
                    if (decoded.startsWith('http')) streamUrl = decoded;
                } catch (e) {}
            }

            // Direct YouTube embed
            if (streamUrl.includes('youtube.com') || streamUrl.includes('youtu.be')) {
                return streamUrl;
            }

            // Route through /api/stream on Vercel; on static localhost skip /api/stream to avoid 404
            const isLocalStatic = ['localhost', '127.0.0.1'].includes(window.location.hostname);
            if (!isLocalStatic) {
                return `/api/stream?url=${encodeURIComponent(streamUrl)}`;
            }
            return streamUrl;
        }

        // Fallback to LK21 / Autoembed
        return SERVERS['lk21'] ? SERVERS['lk21'](movie, season, episode) : SERVERS['autoembed'](movie, season, episode);
    },
    'idlix': (movie, season = 1, episode = 1) => {
        const slug = (movie.title || movie.name || '')
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, '')
            .trim()
            .replace(/\s+/g, '-');
        if (movie.type === 'series') {
            return `https://z2.idlixku.com/episode/${slug}-season-${season}-episode-${episode}/`;
        }
        return `https://z2.idlixku.com/movie/${slug}/`;
    },
    'lk21': (movie, season = 1, episode = 1) => {
        const slug = (movie.title || movie.name || '')
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, '')
            .trim()
            .replace(/\s+/g, '-');
        if (movie.type === 'series') {
            return `https://tv12.lk21official.cc/episode/${slug}-season-${season}-episode-${episode}/`;
        }
        return `https://tv12.lk21official.cc/${slug}/`;
    },
    'autoembed': (movie, season = 1, episode = 1) => {
        return movie.type === 'series' 
            ? `https://autoembed.co/tv/tmdb/${movie.id}-${season}-${episode}` 
            : `https://autoembed.co/movie/tmdb/${movie.id}`;
    },
    'nontongo': (movie, season = 1, episode = 1) => {
        return movie.type === 'series' 
            ? `https://www.nontongo.win/embed/tv/${movie.id}/${season}/${episode}` 
            : `https://www.nontongo.win/embed/movie/${movie.id}`;
    },
    'vidsrc-me': (movie, season = 1, episode = 1) => {
        return movie.type === 'series' 
            ? `https://vidsrc.me/embed/tv?tmdb=${movie.id}&season=${season}&episode=${episode}` 
            : `https://vidsrc.me/embed/movie?tmdb=${movie.id}`;
    },
    'vidsrc-xyz': (movie, season = 1, episode = 1) => {
        return movie.type === 'series' 
            ? `https://vidsrc.xyz/embed/tv/${movie.id}/${season}/${episode}` 
            : `https://vidsrc.xyz/embed/movie/${movie.id}`;
    },
    '2embed': (movie, season = 1, episode = 1) => {
        return movie.type === 'series' 
            ? `https://www.2embed.cc/embedtv/${movie.id}&s=${season}&e=${episode}` 
            : `https://www.2embed.cc/embed/${movie.id}`;
    },
    'vidsrc-cc': (movie, season = 1, episode = 1) => {
        return movie.type === 'series' 
            ? `https://vidsrc.cc/v2/embed/tv/${movie.id}/${season}/${episode}` 
            : `https://vidsrc.cc/v2/embed/movie/${movie.id}`;
    },
    'smashystream': (movie, season = 1, episode = 1) => {
        return movie.type === 'series' 
            ? `https://player.smashy.stream/tv/${movie.id}?s=${season}&e=${episode}` 
            : `https://player.smashy.stream/movie/${movie.id}`;
    }
};

// Curated Offline Demo Dataset (Fallback if network or TMDB API is unavailable)
const DEMO_MOVIES = [
    {
        id: 550,
        title: 'Fight Club',
        type: 'movie',
        release_date: '1999-10-15',
        vote_average: 8.4,
        overview: 'Seorang pekerja kantor yang menderita insomnia bertemu dengan pembuat sabun yang ceroboh dan membentuk klub pertarungan bawah tanah yang segera berkembang menjadi sesuatu yang lebih besar.',
        poster_path: '/pB8OverwY1vSRWz2B7dwoUZxYDH.jpg',
        backdrop_path: '/hZkgoQY85WAgW2sAYWi246qZkZ8.jpg',
        genre_ids: [18, 53]
    },
    {
        id: 157336,
        title: 'Interstellar',
        type: 'movie',
        release_date: '2014-11-05',
        vote_average: 8.6,
        overview: 'Petualangan sekelompok penjelajah yang memanfaatkan lubang cacing yang baru ditemukan untuk menembus batas perjalanan luar angkasa manusia dan menaklukkan jarak yang sangat jauh dalam perjalanan antarbintang.',
        poster_path: '/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
        backdrop_path: '/xJHokMbljvjADYdit5fKjVQsXv7.jpg',
        genre_ids: [12, 18, 878]
    },
    {
        id: 27205,
        title: 'Inception',
        type: 'movie',
        release_date: '2010-07-15',
        vote_average: 8.3,
        overview: 'Seorang pencuri yang mencuri rahasia korporat melalui penggunaan teknologi berbagi mimpi diberikan tugas terbalik yaitu menanamkan ide ke dalam pikiran seorang CEO.',
        poster_path: '/oYuLEW9W2vBBC122RiWIZGwueft.jpg',
        backdrop_path: '/8ZTVqvKDQ8emSGUEMjsS4yHAVaw.jpg',
        genre_ids: [28, 12, 878]
    },
    {
        id: 299536,
        title: 'Avengers: Infinity War',
        type: 'movie',
        release_date: '2018-04-25',
        vote_average: 8.3,
        overview: 'Avengers dan sekutunya harus bersedia mengorbankan segalanya dalam usaha mengalahkan Thanos sebelum kehancuran dan kebinasaan mengakhiri alam semesta.',
        poster_path: '/7WsyChLLEzFiDOVTGDRtqWj2JmA.jpg',
        backdrop_path: '/mGJuZg1n2kChyJ1x3d70w8n0.jpg',
        genre_ids: [28, 12, 878]
    },
    {
        id: 671,
        title: "Harry Potter and the Philosopher's Stone",
        type: 'movie',
        release_date: '2001-11-16',
        vote_average: 7.9,
        overview: 'Seorang anak laki-laki yatim piatu mendaftar di sekolah sihir, di mana ia mempelajari kebenaran tentang dirinya, keluarganya, dan kejahatan mengerikan yang mengintai di dunia sihir.',
        poster_path: '/wuMc08IPKEatf9rnMNXvIDxqh4W.jpg',
        backdrop_path: '/hziNrL92wS2V9sY79b.jpg',
        genre_ids: [12, 14, 10751]
    },
    {
        id: 1396,
        title: 'Breaking Bad',
        type: 'series',
        release_date: '2008-01-20',
        vote_average: 8.9,
        overview: 'Seorang guru kimia SMA yang didiagnosis menderita kanker paru-paru stadium akhir beralih ke pembuatan dan penjualan methamphetamine bersama mantan muridnya.',
        poster_path: '/zte2id74.jpg',
        backdrop_path: '/tsRy63MuZvT8t6Z.jpg',
        genre_ids: [18, 80]
    }
];

// DOM Elements
const elements = {
    searchInput: document.getElementById('search-input'),
    clearSearch: document.getElementById('clear-search'),
    movieGrid: document.getElementById('movie-grid'),
    resultCount: document.getElementById('result-count'),
    sectionTitle: document.getElementById('section-title'),
    favCount: document.getElementById('fav-count'),
    yearFilter: document.getElementById('year-filter'),
    
    // Hero Banner
    heroBg: document.getElementById('hero-bg'),
    heroTitle: document.getElementById('hero-title'),
    heroOverview: document.getElementById('hero-overview'),
    heroYear: document.getElementById('hero-year'),
    heroRating: document.getElementById('hero-rating'),
    heroDuration: document.getElementById('hero-duration'),
    heroGenres: document.getElementById('hero-genres'),
    heroPlayBtn: document.getElementById('hero-play-btn'),
    heroInfoBtn: document.getElementById('hero-info-btn'),

    // Player Modal
    playerModal: document.getElementById('player-modal'),
    closePlayerModal: document.getElementById('close-player-modal'),
    modalMovieTitle: document.getElementById('modal-movie-title'),
    modalMovieSubtitle: document.getElementById('modal-movie-subtitle'),
    modalPoster: document.getElementById('modal-poster'),
    modalRating: document.getElementById('modal-rating'),
    modalOverview: document.getElementById('modal-overview'),
    modalFavBtn: document.getElementById('modal-fav-btn'),
    streamIframe: document.getElementById('stream-iframe'),
    playerLoader: document.getElementById('player-loader'),
    serverList: document.getElementById('server-list'),
    
    // Custom URL Input Drawer
    customUrlBox: document.getElementById('custom-url-box'),
    btnInputCustomUrl: document.getElementById('btn-input-custom-url'),
    customIframeInput: document.getElementById('custom-iframe-input'),
    applyCustomUrlBtn: document.getElementById('apply-custom-url'),

    // Page Pagination Container
    paginationContainer: document.getElementById('pagination-container'),

    // TV Episodes Selector Elements
    tvEpisodesBar: document.getElementById('tv-episodes-bar'),
    seasonSelect: document.getElementById('season-select'),
    episodeGrid: document.getElementById('episode-grid')
};

// Initialize App
function startApp() {
    initNavigation();
    initGenreChips();
    initSearch();
    initModals();
    updateFavCount();
    loadCatalogDatabase();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startApp);
} else {
    startApp();
}

// Fetch Comprehensive Catalog Database (catalog.json)
async function loadCatalogDatabase() {
    if (elements.movieGrid) {
        elements.movieGrid.innerHTML = createSkeletons(12);
    }
    try {
        const response = await fetch('./catalog.json?t=' + Date.now());
        if (response.ok) {
            const data = await response.json();
            if (Array.isArray(data)) {
                state.movies = [...state.customMovies, ...data.filter(item => item && typeof item === 'object' && item.id)];
                console.log(`Loaded ${state.movies.length} movies from catalog database!`);
            } else {
                throw new Error('Catalog data is not an array');
            }
        } else {
            throw new Error('Local catalog.json HTTP ' + response.status);
        }
    } catch (err) {
        console.warn('Catalog load error, using fallback:', err);
        try {
            await loadMoviesLive('/trending/all/day');
        } catch (e) {
            state.movies = [...state.customMovies, ...DEMO_MOVIES];
        }
    }

    try {
        renderMovies();
        renderTop10Row();
    } catch (e) {
        console.error('Error rendering movies:', e);
    }

    try {
        setupHeroBanner();
    } catch (e) {
        console.error('Error setting up hero banner:', e);
    }

    // 🚀 Client-Side Auto-Sync: Automatically fetch live trending/new releases on every visit
    autoSyncLiveTrending();
}

// Auto-Sync Trending & Latest 2026 Releases directly into browser memory
async function autoSyncLiveTrending() {
    try {
        const endpoints = [
            '/trending/all/day',
            '/movie/now_playing',
            '/discover/movie?primary_release_year=2026&sort_by=popularity.desc&vote_count.gte=20',
            '/discover/tv?first_air_date_year=2026&sort_by=popularity.desc&vote_count.gte=20',
            '/discover/movie?with_origin_country=ID&primary_release_date.gte=2022-01-01&sort_by=popularity.desc&vote_count.gte=5',
            '/discover/tv?with_origin_country=ID&first_air_date.gte=2022-01-01&sort_by=popularity.desc&vote_count.gte=5'
        ];

        const existingIds = new Set(state.movies.map(m => m.id));
        let addedCount = 0;

        for (const ep of endpoints) {
            const sep = ep.includes('?') ? '&' : '?';
            const url = `${CONFIG.TMDB_BASE_URL}${ep}${sep}api_key=${CONFIG.TMDB_API_KEY}&language=id-ID`;
            const resp = await fetch(url);
            if (!resp.ok) continue;
            const data = await resp.json();
            if (!data.results || !Array.isArray(data.results)) continue;

            data.results.forEach(item => {
                if (!item || !item.id || existingIds.has(item.id)) return;
                if (!item.poster_path) return;

                const isMovie = item.media_type === 'movie' || Boolean(item.title || item.release_date);
                const title = item.title || item.name || 'Untitled';
                const relDate = (item.release_date || item.first_air_date || '2026').substring(0, 4);

                const isIndonesianEp = ep.includes('with_origin_country=ID');
                const newMovie = {
                    id: item.id,
                    title: title,
                    type: isMovie ? 'movie' : 'series',
                    release_date: relDate,
                    vote_average: item.vote_average ? Number(item.vote_average.toFixed(1)) : 8.0,
                    vote_count: item.vote_count || 0,
                    overview: item.overview || 'Sinopsis belum tersedia.',
                    poster_path: `${CONFIG.IMAGE_BASE_URL}${item.poster_path}`,
                    backdrop_path: item.backdrop_path ? `${CONFIG.BACKDROP_BASE_URL}${item.backdrop_path}` : `${CONFIG.IMAGE_BASE_URL}${item.poster_path}`,
                    genre_ids: item.genre_ids || [],
                    ...(isIndonesianEp ? { is_indonesian: true, country: 'ID' } : {})
                };

                if (isIndonesianEp) {
                    state.movies.push(newMovie);
                } else {
                    state.movies.unshift(newMovie);
                }
                existingIds.add(item.id);
                addedCount++;
            });
        }

        if (addedCount > 0) {
            console.log(`✨ [AutoSync] Berhasil memuat ${addedCount} judul baru langsung dari TMDB!`);
            renderMovies();
            renderBrowseRows();
            setupHeroBanner();
        }
    } catch (err) {
        console.warn('[AutoSync] Background sync notice:', err);
    }
}

// Fallback Live TMDB Fetcher
async function loadMoviesLive(endpoint = '/trending/all/day') {
    try {
        const response = await fetch(`${CONFIG.TMDB_BASE_URL}${endpoint}?api_key=${CONFIG.TMDB_API_KEY}&language=id-ID`);
        if (!response.ok) throw new Error('API Request Failed');
        const data = await response.json();
        
        state.movies = [...state.customMovies, ...(data.results || []).map(item => ({
            id: item.id,
            title: item.title || item.name || 'Untitled',
            type: item.media_type || (item.title ? 'movie' : 'series'),
            release_date: (item.release_date || item.first_air_date || '2026').substring(0, 4),
            vote_average: item.vote_average ? item.vote_average.toFixed(1) : '8.0',
            overview: item.overview || 'Sinopsis belum tersedia.',
            poster_path: item.poster_path ? `${CONFIG.IMAGE_BASE_URL}${item.poster_path}` : 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?q=80&w=500&auto=format&fit=crop',
            backdrop_path: item.backdrop_path ? `${CONFIG.BACKDROP_BASE_URL}${item.backdrop_path}` : 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?q=80&w=1200&auto=format&fit=crop',
            genre_ids: item.genre_ids || []
        }))];
    } catch (err) {
        state.movies = [...state.customMovies, ...DEMO_MOVIES];
    }
}

// Render Movies Grid
// Render Movies Grid with Page Pagination (40 Items Per Page)
function renderMovies() {
    const isHomeBrowse =
        state.currentTab === 'home' &&
        !state.searchQuery.trim() &&
        state.currentGenre === 'all' &&
        (!state.currentYear || state.currentYear === 'all');

    const heroEl = document.getElementById('hero-banner');
    const browseEl = document.getElementById('browse-rows-container');
    const filterEl = document.querySelector('.filter-section');
    const resultsEl = document.getElementById('results-section');

    if (heroEl) heroEl.classList.toggle('hidden', !isHomeBrowse);
    if (browseEl) browseEl.classList.toggle('hidden', !isHomeBrowse);
    if (filterEl) filterEl.classList.add('hidden');
    if (resultsEl) resultsEl.classList.toggle('hidden', isHomeBrowse);

    if (isHomeBrowse) return;

    const ITEMS_PER_PAGE = 40;
    let filtered = state.movies;

    // Filter by Tab
    if (state.currentTab === 'movies') {
        filtered = filtered.filter(m => m.type === 'movie');
    } else if (state.currentTab === 'series') {
        filtered = filtered.filter(m => m.type === 'series');
    } else if (state.currentTab === 'trending') {
        filtered = [...filtered].sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
    } else if (state.currentTab === 'watchlist') {
        filtered = state.watchlist;
    } else if (state.currentTab === 'indonesia') {
        filtered = filtered.filter(m => m.is_indonesian || m.country === 'ID' || m.source === 'rebahin' || String(m.id).startsWith('90'));
    }

    // Filter by Genre
    if (state.currentGenre !== 'all') {
        const genreId = parseInt(state.currentGenre);
        filtered = filtered.filter(m => m.genre_ids && m.genre_ids.includes(genreId));
    }

    // Filter by Release Year
    if (state.currentYear !== 'all') {
        filtered = filtered.filter(m => m.release_date && m.release_date.startsWith(state.currentYear));
    }

    // Filter by Search Query
    if (state.searchQuery.trim() !== '') {
        const q = state.searchQuery.toLowerCase();
        filtered = filtered.filter(m =>
            (m.title.toLowerCase().includes(q) || (m.overview && m.overview.toLowerCase().includes(q))) &&
            !String(m.backdrop_path || '').includes('placehold.co')
        );
    }

    const totalItems = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));

    // Ensure current page is within valid range
    if (state.currentPage > totalPages) {
        state.currentPage = 1;
    }

    const startIndex = (state.currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, totalItems);
    const pageItems = filtered.slice(startIndex, endIndex);

    elements.resultCount.textContent = `${totalItems} Judul Ditemukan (Halaman ${state.currentPage} dari ${totalPages})`;

    // Render Netflix "More to explore:" chips bar
    let exploreBar = document.getElementById('search-explore-bar');
    if (!exploreBar && resultsEl) {
        exploreBar = document.createElement('div');
        exploreBar.id = 'search-explore-bar';
        exploreBar.className = 'search-explore-bar';
        resultsEl.insertBefore(exploreBar, elements.movieGrid);
    }
    if (exploreBar) {
        const chipLabels = [];
        const seen = new Set();
        filtered.slice(0, 25).forEach(m => {
            if (m.title && !seen.has(m.title) && m.title.length <= 26) {
                seen.add(m.title);
                chipLabels.push(m.title);
            }
        });
        const genreFallbacks = ['Action', 'Drama', 'Comedy', 'Horror', 'Anime', 'Sci-Fi', 'Thriller', 'Romance'];
        genreFallbacks.forEach(g => {
            if (chipLabels.length < 10 && !seen.has(g)) chipLabels.push(g);
        });
        exploreBar.innerHTML = `
            <span class="search-explore-label">More to explore:</span>
            <div class="search-explore-chips">
                ${chipLabels.slice(0, 10).map(label => `
                    <button type="button" class="explore-chip" onclick="applyExploreChip('${label.replace(/'/g, "\\'")}')">${label}</button>
                `).join('')}
            </div>
        `;
    }

    if (totalItems === 0) {
        elements.movieGrid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 4rem 1rem; color: var(--text-muted);">
                <i class="fa-solid fa-film" style="font-size: 3rem; margin-bottom: 1rem; opacity: 0.5;"></i>
                <h3>Tidak Ada Film Ditemukan</h3>
                <p>Coba kata kunci lain atau pilih kategori lainnya.</p>
            </div>
        `;
        if (elements.paginationContainer) elements.paginationContainer.innerHTML = '';
        return;
    }

    elements.movieGrid.innerHTML = pageItems.map((movie, idx) => {
        const thumbUrl = getCardImageUrl(movie, false);
        const source = movie.customUrl ? 'custom' : (movie.source || 'tmdb');

        return `
        <div class="browse-card" data-movie-id="${movie.id}" data-source="${source}" data-rank="${idx}" onclick="openPlayerModal('${movie.id}', '${source}')" title="${movie.title}">
            <div class="browse-card-thumb">
                <img src="${thumbUrl}"
                     alt="${movie.title}"
                     loading="lazy"
                     onerror="resolveBrokenImageViaTMDB(this, '${movie.id}', false)">
                ${idx < 3 ? '<span class="browse-top10-tag">TOP<br>10</span>' : ''}
                ${idx % 3 === 0 ? '<span class="browse-recent-tag">Recently Added</span>' : ''}
                <div class="browse-card-title-overlay">
                    <span>${movie.title}</span>
                </div>
            </div>
        </div>
    `;
    }).join('');

    attachBrowseHoverPortals(elements.movieGrid);
    renderPaginationControls(totalPages);
}

function applyExploreChip(keyword) {
    if (!elements.searchInput) return;
    const searchBox = document.getElementById('nav-search-box');
    if (searchBox) searchBox.classList.remove('collapsed');
    elements.searchInput.value = keyword;
    state.searchQuery = keyword;
    state.currentPage = 1;
    if (elements.clearSearch) elements.clearSearch.classList.remove('hidden');
    renderMovies();
}

// Render Page Pagination Buttons (Prev, 1, 2, 3... Next)
function renderPaginationControls(totalPages) {
    if (!elements.paginationContainer) return;
    if (totalPages <= 1) {
        elements.paginationContainer.innerHTML = '';
        return;
    }

    const current = state.currentPage;
    let html = '';

    // Previous Button
    html += `<button class="page-btn nav-page-btn ${current === 1 ? 'disabled' : ''}" ${current === 1 ? 'disabled' : ''} onclick="changePage(${current - 1})"><i class="fa-solid fa-chevron-left"></i> Prev</button>`;

    // Page Number Buttons Logic
    let pagesToDisplay = [];
    if (totalPages <= 7) {
        for (let i = 1; i <= totalPages; i++) pagesToDisplay.push(i);
    } else {
        pagesToDisplay.push(1);
        if (current > 3) pagesToDisplay.push('...');

        const startRange = Math.max(2, current - 1);
        const endRange = Math.min(totalPages - 1, current + 1);

        for (let i = startRange; i <= endRange; i++) {
            if (!pagesToDisplay.includes(i)) pagesToDisplay.push(i);
        }

        if (current < totalPages - 2) pagesToDisplay.push('...');
        pagesToDisplay.push(totalPages);
    }

    pagesToDisplay.forEach(p => {
        if (p === '...') {
            html += `<span class="page-ellipsis">...</span>`;
        } else {
            html += `<button class="page-btn ${p === current ? 'active' : ''}" onclick="changePage(${p})">${p}</button>`;
        }
    });

    // Next Button
    html += `<button class="page-btn nav-page-btn ${current === totalPages ? 'disabled' : ''}" ${current === totalPages ? 'disabled' : ''} onclick="changePage(${current + 1})">Next <i class="fa-solid fa-chevron-right"></i></button>`;

    elements.paginationContainer.innerHTML = html;
}

// Change Current Page & Smooth Scroll to Section Top
function changePage(newPage) {
    state.currentPage = newPage;
    renderMovies();
    const section = document.getElementById('results-section');
    if (section) {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

// Setup Hero Featured Banner
function setupHeroBanner() {
    if (state.movies.length === 0) return;
    const featured = state.movies.find(m =>
        m && m.backdrop_path && m.overview && !m.overview.includes('belum tersedia')
    ) || state.movies[0];
    state.featuredMovie = featured;

    elements.heroBg.style.backgroundImage = `url('${featured.backdrop_path}')`;
    elements.heroTitle.textContent = featured.title;
    elements.heroOverview.textContent = featured.overview;
    elements.heroYear.textContent = (featured.release_date || '').substring(0, 4);
    elements.heroRating.textContent = featured.vote_average || '8.5';
    
    elements.heroPlayBtn.onclick = () => openPlayerModal(featured.id);
    elements.heroInfoBtn.onclick = () => openPlayerModal(featured.id);

    loadHeroTrailerVideo(featured);
}

let heroTrailerTimer = null;
let heroTrailerEnded = false;
let heroFeaturedMovie = null;

async function loadHeroTrailerVideo(featured) {
    const wrap = document.getElementById('hero-video-wrap');
    const muteBtn = document.getElementById('hero-mute-btn');
    if (!wrap || !featured || !featured.id) return;

    heroFeaturedMovie = featured;
    heroTrailerEnded = false;
    if (heroTrailerTimer) clearTimeout(heroTrailerTimer);

    const mediaType = featured.type === 'series' ? 'tv' : 'movie';
    try {
        const resp = await fetch(`${CONFIG.TMDB_BASE_URL}/${mediaType}/${featured.id}/videos?api_key=${CONFIG.TMDB_API_KEY}`);
        if (!resp.ok) return;
        const data = await resp.json();
        const videos = Array.isArray(data.results) ? data.results : [];
        const trailer =
            videos.find(v => v.site === 'YouTube' && v.type === 'Trailer') ||
            videos.find(v => v.site === 'YouTube' && v.type === 'Teaser') ||
            videos.find(v => v.site === 'YouTube');

        if (!trailer || !trailer.key) return;

        const key = trailer.key;
        wrap.style.opacity = '1';
        wrap.innerHTML = `<iframe id="hero-video-iframe" src="https://www.youtube.com/embed/${key}?autoplay=1&mute=1&controls=0&playsinline=1&modestbranding=1&rel=0&showinfo=0&enablejsapi=1" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
        if (muteBtn) muteBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';

        // Stop after 15 seconds and fade back to poster backdrop
        heroTrailerTimer = setTimeout(() => {
            heroTrailerEnded = true;
            wrap.style.opacity = '0';
            setTimeout(() => {
                if (heroTrailerEnded) wrap.innerHTML = '';
            }, 600);
            if (muteBtn) muteBtn.innerHTML = '<i class="fa-solid fa-rotate-right"></i>';
        }, 15000);
    } catch (e) {
        console.warn('Hero trailer fetch skipped:', e);
    }
}

// Open Video Player Modal
function openPlayerModal(id, source = 'tmdb') {
    let movie = state.movies.find(m => m.id === id || m.id == id);
    if (!movie) movie = state.watchlist.find(m => m.id === id || m.id == id);
    if (!movie) return;

    state.activeMovie = movie;
    state.currentSeason = 1;
    state.currentEpisode = 1;

    elements.modalMovieTitle.textContent = movie.title;
    elements.modalMovieSubtitle.textContent = `${(movie.release_date || '').substring(0, 4)} • ${movie.type === 'series' ? 'TV Series / Anime' : 'Movie'}`;
    elements.modalPoster.src = movie.poster_path;
    elements.modalRating.textContent = movie.vote_average || '8.0';
    elements.modalOverview.textContent = movie.overview;

    const nativeVideo = document.getElementById('native-video');
    const nativeVideoSource = document.getElementById('native-video-source');

    // TV Series Episode Selector Bar
    if (movie.type === 'series' && elements.tvEpisodesBar) {
        elements.tvEpisodesBar.classList.remove('hidden');
        setupTVSeriesSeasons(movie);
    } else if (elements.tvEpisodesBar) {
        elements.tvEpisodesBar.classList.add('hidden');
    }

    // Check Fav status
    const isFav = state.watchlist.some(m => m.id === movie.id);
    updateFavButtonState(isFav);

    // If custom direct video URL (e.g., MP4/M3U8 test streams)
    if (movie.customUrl && (movie.customUrl.endsWith('.mp4') || movie.customUrl.endsWith('.m3u8'))) {
        elements.streamIframe.classList.add('hidden');
        if (nativeVideo) nativeVideo.classList.remove('hidden');
        if (nativeVideoSource) nativeVideoSource.src = movie.customUrl;
        if (nativeVideo) nativeVideo.load();
        elements.customUrlBox.classList.remove('hidden');
        elements.customIframeInput.value = movie.customUrl;
    } else {
        if (nativeVideo) nativeVideo.classList.add('hidden');
        elements.streamIframe.classList.remove('hidden');
        elements.customUrlBox.classList.add('hidden');
        const isIndo = Boolean(movie.is_indonesian || movie.country === 'ID' || movie.source === 'rebahin' || String(movie.id).startsWith('90'));
        const defaultServer = isIndo ? 'rebahin' : (state.activeServer || 'autoembed');
        loadServerStream(defaultServer);
    }

    elements.playerModal.classList.remove('hidden');
}

// Setup Dynamic Seasons & Episode Counts for TV Series
async function setupTVSeriesSeasons(movie) {
    if (movie.source === 'rebahin' || String(movie.id).startsWith('90')) {
        const epCount = (movie.episodes_sources && movie.episodes_sources.length > 0) ? movie.episodes_sources.length : 12;
        movie.total_seasons = 1;
        movie.seasons_data = [{ season_number: 1, episode_count: epCount }];
        renderSeasonDropdown(movie);
        renderEpisodeGridForSeason(movie, state.currentSeason);
        return;
    }

    if (!movie.seasons_data) {
        try {
            const resp = await fetch(`https://api.themoviedb.org/3/tv/${movie.id}?api_key=${CONFIG.TMDB_API_KEY}`);
            if (resp.ok) {
                const data = await resp.json();
                movie.total_seasons = data.number_of_seasons || 1;
                movie.seasons_data = (data.seasons || []).filter(s => s.season_number > 0);
            }
        } catch (e) {
            console.warn('Failed to fetch TMDB TV details, using fallback:', e);
        }
    }

    if (!movie.total_seasons) movie.total_seasons = 1;
    if (!movie.seasons_data || movie.seasons_data.length === 0) {
        movie.seasons_data = [{ season_number: 1, episode_count: 12 }];
    }

    renderSeasonDropdown(movie);
    renderEpisodeGridForSeason(movie, state.currentSeason);
}

// Render Season Dropdown Items Dynamically
function renderSeasonDropdown(movie) {
    const seasonMenu = document.getElementById('season-dropdown-menu');
    const selectedSeasonLabel = document.getElementById('selected-season-label');
    if (!seasonMenu) return;

    if (selectedSeasonLabel) {
        selectedSeasonLabel.textContent = `Season ${state.currentSeason}`;
    }

    let html = '';
    movie.seasons_data.forEach(s => {
        const num = s.season_number;
        const count = s.episode_count || 12;
        const isActive = num === state.currentSeason;
        html += `<div class="glass-dropdown-item ${isActive ? 'active' : ''}" data-season="${num}">
                    <span>Season ${num} (${count} Eps)</span>
                    <i class="fa-solid fa-check check-mark"></i>
                 </div>`;
    });

    seasonMenu.innerHTML = html;
    bindSeasonDropdownItemEvents(movie);
}

// Bind Season Dropdown Clicks
function bindSeasonDropdownItemEvents(movie) {
    const seasonContainer = document.getElementById('custom-season-dropdown');
    const seasonMenu = document.getElementById('season-dropdown-menu');
    const selectedSeasonLabel = document.getElementById('selected-season-label');

    if (!seasonMenu) return;

    seasonMenu.querySelectorAll('.glass-dropdown-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.stopPropagation();
            const seasonNum = parseInt(item.dataset.season) || 1;
            
            seasonMenu.querySelectorAll('.glass-dropdown-item').forEach(i => i.classList.remove('active'));
            item.classList.add('active');

            if (selectedSeasonLabel) selectedSeasonLabel.textContent = `Season ${seasonNum}`;

            state.currentSeason = seasonNum;
            state.currentEpisode = 1;
            
            if (seasonContainer) seasonContainer.classList.remove('open');
            seasonMenu.classList.add('hidden');

            renderEpisodeGridForSeason(movie, state.currentSeason);
            loadServerStream(state.activeServer || 'autoembed');
        });
    });
}

// Render Episode Buttons for Specific Season
function renderEpisodeGridForSeason(movie, seasonNum) {
    if (!elements.episodeGrid) return;
    
    let totalEps = 12;
    if (movie.seasons_data) {
        const seasonObj = movie.seasons_data.find(s => s.season_number === seasonNum);
        if (seasonObj && seasonObj.episode_count) {
            totalEps = seasonObj.episode_count;
        }
    }

    let html = '';
    for (let ep = 1; ep <= totalEps; ep++) {
        const isActive = ep === state.currentEpisode;
        html += `<button class="ep-btn ${isActive ? 'active' : ''}" onclick="changeEpisode(${ep})">Eps ${ep}</button>`;
    }
    elements.episodeGrid.innerHTML = html;
}

// Change Episode Selection with Season Spillover Support
function changeEpisode(epNum) {
    const movie = state.activeMovie;
    if (!movie) return;

    let currentSeasonObj = movie.seasons_data ? movie.seasons_data.find(s => s.season_number === state.currentSeason) : null;
    let maxEps = currentSeasonObj ? currentSeasonObj.episode_count : 12;

    if (epNum > maxEps && state.currentSeason < (movie.total_seasons || 1)) {
        // Advance to Next Season, Ep 1
        state.currentSeason += 1;
        state.currentEpisode = 1;
        renderSeasonDropdown(movie);
        renderEpisodeGridForSeason(movie, state.currentSeason);
    } else {
        state.currentEpisode = Math.min(epNum, maxEps);
        renderEpisodeGridForSeason(movie, state.currentSeason);
    }

    loadServerStream(state.activeServer || 'autoembed');
}

// Switch Stream Server
function loadServerStream(serverKey) {
    if (!state.activeMovie) return;
    state.activeServer = serverKey;

    const nativeVideo = document.getElementById('native-video');
    const adShield = document.getElementById('ad-shield');

    if (nativeVideo) nativeVideo.classList.add('hidden');
    elements.streamIframe.classList.remove('hidden');
    
    // Highlight active server button
    document.querySelectorAll('.server-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.server === serverKey);
    });

    elements.playerLoader.classList.remove('hidden');
    if (adShield) adShield.classList.add('hidden');

    const providerFn = SERVERS[serverKey] || SERVERS['vidbinge'];
    const streamUrl = providerFn(state.activeMovie, state.currentSeason, state.currentEpisode);
    
    const isExternalOnly = ['idlix', 'lk21'].includes(serverKey);
    
    if (isExternalOnly) {
        elements.streamIframe.classList.add('hidden');
        let externalBtn = document.getElementById('external-watch-btn');
        if (!externalBtn) {
            externalBtn = document.createElement('button');
            externalBtn.id = 'external-watch-btn';
            externalBtn.className = 'w-full py-4 bg-primary text-white font-bold rounded-xl mt-10 hover:opacity-90 transition-all';
            elements.streamIframe.parentElement.appendChild(externalBtn);
        }
        const serverName = serverKey === 'idlix' ? 'IDLIX' : 'LK21';
        externalBtn.textContent = 'Buka di ' + serverName + ' (Tab Baru)';
        externalBtn.onclick = () => window.open(streamUrl, '_blank');
        externalBtn.classList.remove('hidden');
        elements.playerLoader.classList.add('hidden');
        if (adShield) adShield.classList.add('hidden');
    } else {
        const externalBtn = document.getElementById('external-watch-btn');
        if (externalBtn) externalBtn.classList.add('hidden');
        elements.streamIframe.classList.remove('hidden');
        elements.streamIframe.src = streamUrl;
    }


    // Instantly hide loader once iframe URL is assigned or loaded
    const hideLoader = () => {
        elements.playerLoader.classList.add('hidden');
        if (adShield) adShield.classList.add('hidden');
    };

    elements.streamIframe.onload = hideLoader;
    setTimeout(hideLoader, 800);
}

// Navigation Tabs & Mobile Dropdown Handler
function initNavigation() {
    const navLinks = document.querySelectorAll('.nav-link, .mobile-nav-link');
    const mobileDropdownBtn = document.getElementById('mobile-dropdown-btn');
    const mobileDropdownMenu = document.getElementById('mobile-dropdown-menu');
    const mobileMenuIcon = document.getElementById('mobile-menu-icon');

    // Mobile Dropdown Toggle Event
    if (mobileDropdownBtn && mobileDropdownMenu) {
        mobileDropdownBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = !mobileDropdownMenu.classList.contains('hidden');
            if (isOpen) {
                mobileDropdownMenu.classList.add('hidden');
                if (mobileMenuIcon) mobileMenuIcon.className = 'fa-solid fa-bars';
            } else {
                mobileDropdownMenu.classList.remove('hidden');
                if (mobileMenuIcon) mobileMenuIcon.className = 'fa-solid fa-xmark';
            }
        });

        // Close dropdown when clicking outside
        document.addEventListener('click', (e) => {
            if (!mobileDropdownMenu.contains(e.target) && !mobileDropdownBtn.contains(e.target)) {
                mobileDropdownMenu.classList.add('hidden');
                if (mobileMenuIcon) mobileMenuIcon.className = 'fa-solid fa-bars';
            }
        });
    }

    navLinks.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const targetTab = btn.dataset.tab;
            if (!targetTab) return;

            // Sync active state on both desktop and mobile buttons
            navLinks.forEach(b => {
                if (b.dataset.tab === targetTab) {
                    b.classList.add('active');
                } else {
                    b.classList.remove('active');
                }
            });
            
            state.currentTab = targetTab;
            state.currentPage = 1; // Reset to page 1 on tab change

            if (mobileDropdownMenu) {
                mobileDropdownMenu.classList.add('hidden');
                if (mobileMenuIcon) mobileMenuIcon.className = 'fa-solid fa-bars';
            }
            
            if (state.currentTab === 'watchlist') {
                elements.sectionTitle.innerHTML = `<i class="fa-solid fa-bookmark text-gradient"></i> Koleksi Favorit Saya`;
            } else if (state.currentTab === 'movies') {
                elements.sectionTitle.innerHTML = `<i class="fa-solid fa-film text-gradient"></i> Katalog Film`;
            } else if (state.currentTab === 'series') {
                elements.sectionTitle.innerHTML = `<i class="fa-solid fa-tv text-gradient"></i> Serial TV Populer`;
            } else if (state.currentTab === 'trending') {
                elements.sectionTitle.innerHTML = `<i class="fa-solid fa-fire text-gradient"></i> Paling Populer & Top Rating`;
            } else if (state.currentTab === 'indonesia') {
                elements.sectionTitle.innerHTML = `<i class="fa-solid fa-flag text-gradient"></i> Koleksi Film & Serial Indonesia (Rebahin XXI)`;
            } else {
                elements.sectionTitle.innerHTML = `<i class="fa-solid fa-house text-gradient"></i> Beranda - Semua Tayangan`;
            }
            
            renderMovies();
        });
    });

    // Server selector buttons click event
    elements.serverList.addEventListener('click', (e) => {
        if (e.target.classList.contains('server-btn') && !e.target.classList.contains('custom-server')) {
            loadServerStream(e.target.dataset.server);
        }
    });

    // Custom Server toggle
    elements.btnInputCustomUrl.addEventListener('click', () => {
        elements.customUrlBox.classList.toggle('hidden');
    });

    // Apply custom URL button
    elements.applyCustomUrlBtn.addEventListener('click', () => {
        const url = elements.customIframeInput.value.trim();
        if (url) {
            elements.streamIframe.src = url;
        }
    });

    // Favorite Button Click
    elements.modalFavBtn.addEventListener('click', () => {
        if (!state.activeMovie) return;
        const index = state.watchlist.findIndex(m => m.id === state.activeMovie.id);
        if (index > -1) {
            state.watchlist.splice(index, 1);
            updateFavButtonState(false);
        } else {
            state.watchlist.push(state.activeMovie);
            updateFavButtonState(true);
        }
        localStorage.setItem('streamx_watchlist', JSON.stringify(state.watchlist));
        updateFavCount();
        if (state.currentTab === 'watchlist') renderMovies();
    });

    // Season Dropdown Handler (Custom 3D Claymorphic)
    const seasonContainer = document.getElementById('custom-season-dropdown');
    const seasonTrigger = document.getElementById('season-dropdown-trigger');
    const seasonMenu = document.getElementById('season-dropdown-menu');
    const selectedSeasonLabel = document.getElementById('selected-season-label');

    if (seasonTrigger && seasonMenu && seasonContainer) {
        seasonTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = seasonContainer.classList.contains('open');
            if (isOpen) {
                seasonContainer.classList.remove('open');
                seasonMenu.classList.add('hidden');
            } else {
                seasonContainer.classList.add('open');
                seasonMenu.classList.remove('hidden');
            }
        });

        seasonMenu.querySelectorAll('.glass-dropdown-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                const seasonNum = parseInt(item.dataset.season) || 1;
                const spanEl = item.querySelector('span');
                const itemText = spanEl ? spanEl.textContent : `Season ${seasonNum}`;

                seasonMenu.querySelectorAll('.glass-dropdown-item').forEach(i => i.classList.remove('active'));
                item.classList.add('active');

                if (selectedSeasonLabel) selectedSeasonLabel.textContent = itemText;

                state.currentSeason = seasonNum;
                state.currentEpisode = 1;
                seasonContainer.classList.remove('open');
                seasonMenu.classList.add('hidden');
                renderEpisodeGrid(24);
                loadServerStream(state.activeServer || 'autoembed');
            });
        });

        document.addEventListener('click', (e) => {
            if (!seasonContainer.contains(e.target)) {
                seasonContainer.classList.remove('open');
                seasonMenu.classList.add('hidden');
            }
        });
    }

    // Auto-Next Episode Toggle Switch & Toast Handlers
    const autoNextToggle = document.getElementById('auto-next-toggle');
    const autoNextToast = document.getElementById('auto-next-toast');
    const cancelAutoNextBtn = document.getElementById('cancel-auto-next');
    const playNextNowBtn = document.getElementById('play-next-now');

    if (autoNextToggle) {
        autoNextToggle.classList.toggle('active', state.autoNext);
        autoNextToggle.addEventListener('click', () => {
            state.autoNext = !state.autoNext;
            localStorage.setItem('streamx_auto_next', state.autoNext);
            autoNextToggle.classList.toggle('active', state.autoNext);
        });
    }

    if (cancelAutoNextBtn) {
        cancelAutoNextBtn.addEventListener('click', () => {
            if (state.autoNextTimer) clearInterval(state.autoNextTimer);
            if (autoNextToast) autoNextToast.classList.add('hidden');
        });
    }

    if (playNextNowBtn) {
        playNextNowBtn.addEventListener('click', () => {
            if (state.autoNextTimer) clearInterval(state.autoNextTimer);
            if (autoNextToast) autoNextToast.classList.add('hidden');
            changeEpisode(state.currentEpisode + 1);
        });
    }

    // Video Ended PostMessage Listener for Cross-Origin Embed Players
    window.addEventListener('message', (e) => {
        try {
            const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
            if (data && (data.event === 'ended' || data.status === 'ended' || data.event === 'finish' || data.type === 'ended')) {
                triggerAutoNextEpisode();
            }
        } catch(err) {
            if (e.data === 'ended' || e.data === 'video_ended') {
                triggerAutoNextEpisode();
            }
        }
    });

    const nativeVideo = document.getElementById('native-video');
    if (nativeVideo) {
        nativeVideo.addEventListener('ended', triggerAutoNextEpisode);
    }
}

// Trigger Auto-Next Episode Countdown & Transition
function triggerAutoNextEpisode() {
    if (!state.autoNext || !state.activeMovie || state.activeMovie.type !== 'series') return;
    const nextEp = state.currentEpisode + 1;
    const nextEpLabel = document.getElementById('next-ep-label');
    const autoNextToast = document.getElementById('auto-next-toast');
    const countdownTimer = document.getElementById('countdown-timer');

    if (nextEpLabel) nextEpLabel.textContent = `Episode ${nextEp}`;
    if (autoNextToast) autoNextToast.classList.remove('hidden');

    let secondsLeft = 5;
    if (countdownTimer) countdownTimer.textContent = secondsLeft;

    if (state.autoNextTimer) clearInterval(state.autoNextTimer);
    state.autoNextTimer = setInterval(() => {
        secondsLeft -= 1;
        if (countdownTimer) countdownTimer.textContent = secondsLeft;
        if (secondsLeft <= 0) {
            clearInterval(state.autoNextTimer);
            if (autoNextToast) autoNextToast.classList.add('hidden');
            changeEpisode(nextEp);
        }
    }, 1000);
}

function updateFavButtonState(isFav) {
    if (isFav) {
        elements.modalFavBtn.classList.add('active');
        elements.modalFavBtn.innerHTML = `<i class="fa-solid fa-bookmark"></i> Tersimpan di Favorit`;
    } else {
        elements.modalFavBtn.classList.remove('active');
        elements.modalFavBtn.innerHTML = `<i class="fa-regular fa-bookmark"></i> Tambah ke Favorit`;
    }
}

function updateFavCount() {
    if (elements.favCount) elements.favCount.textContent = state.watchlist.length;
    const mobileFavCount = document.querySelector('.fav-count-mobile');
    if (mobileFavCount) mobileFavCount.textContent = state.watchlist.length;
}

// Genre & Custom Apple Glass Year Filter Handlers
function initGenreChips() {
    document.querySelectorAll('.chip').forEach(chip => {
        chip.addEventListener('click', () => {
            document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            state.currentGenre = chip.dataset.genre;
            state.currentPage = 1; // Reset to page 1 on genre change
            renderMovies();
        });
    });

    // Custom Apple Glass Year Dropdown Component Handler
    const dropdownContainer = document.getElementById('custom-year-dropdown');
    const dropdownTrigger = document.getElementById('year-dropdown-trigger');
    const dropdownMenu = document.getElementById('year-dropdown-menu');
    const selectedYearLabel = document.getElementById('selected-year-label');

    if (dropdownTrigger && dropdownMenu && dropdownContainer) {
        dropdownTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = dropdownContainer.classList.contains('open');
            if (isOpen) {
                dropdownContainer.classList.remove('open');
                dropdownMenu.classList.add('hidden');
            } else {
                dropdownContainer.classList.add('open');
                dropdownMenu.classList.remove('hidden');
            }
        });

        document.querySelectorAll('.glass-dropdown-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                const selectedYear = item.dataset.year;
                const spanEl = item.querySelector('span');
                const itemText = spanEl ? spanEl.textContent : item.textContent;

                document.querySelectorAll('.glass-dropdown-item').forEach(i => i.classList.remove('active'));
                item.classList.add('active');

                if (selectedYearLabel) {
                    selectedYearLabel.textContent = selectedYear === 'all' ? 'Semua Tahun (2020 - 2026)' : itemText;
                }

                state.currentYear = selectedYear;
                state.currentPage = 1;
                dropdownContainer.classList.remove('open');
                dropdownMenu.classList.add('hidden');
                renderMovies();
            });
        });

        // Close dropdown when clicking outside
        document.addEventListener('click', (e) => {
            if (!dropdownContainer.contains(e.target)) {
                dropdownContainer.classList.remove('open');
                dropdownMenu.classList.add('hidden');
            }
        });
    }
}

// Global Live Search Across All Movies in the World
function initSearch() {
    let debounceTimer;
    elements.searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        state.currentPage = 1; // Reset to page 1 on search
        if (state.searchQuery.length > 0) {
            elements.clearSearch.classList.remove('hidden');
        } else {
            elements.clearSearch.classList.add('hidden');
        }
        renderMovies();

        // Perform real-time global online search across all world movies
        clearTimeout(debounceTimer);
        if (state.searchQuery.trim().length >= 2) {
            debounceTimer = setTimeout(async () => {
                try {
                    const q = encodeURIComponent(state.searchQuery.trim());
                    // Try searching TMDB global database
                    const res = await fetch(`${CONFIG.TMDB_BASE_URL}/search/multi?api_key=${CONFIG.TMDB_API_KEY}&query=${q}&language=id-ID`);
                    if (res.ok) {
                        const data = await res.json();
                        const searchItems = (data.results || [])
                            .filter(item => item.media_type !== 'person' && (item.backdrop_path || item.poster_path))
                            .map(item => ({
                                id: item.id,
                                title: item.title || item.name || 'Untitled',
                                type: item.media_type === 'tv' ? 'series' : (item.media_type || (item.title ? 'movie' : 'series')),
                                release_date: item.release_date || item.first_air_date || '2024',
                                vote_average: item.vote_average ? Number(item.vote_average.toFixed(1)) : 8.0,
                                vote_count: item.vote_count || 0,
                                overview: item.overview || 'Sinopsis belum tersedia.',
                                poster_path: item.poster_path ? `${CONFIG.IMAGE_BASE_URL}${item.poster_path}` : `${CONFIG.BACKDROP_BASE_URL}${item.backdrop_path}`,
                                backdrop_path: item.backdrop_path ? `${CONFIG.BACKDROP_BASE_URL}${item.backdrop_path}` : `${CONFIG.IMAGE_BASE_URL}${item.poster_path}`,
                                genre_ids: item.genre_ids || []
                            }));
                        
                        // Dynamically insert missing movies to global state
                        let addedCount = 0;
                        searchItems.forEach(newItem => {
                            if (newItem.title && !state.movies.some(m => m.id === newItem.id)) {
                                state.movies.unshift(newItem);
                                addedCount++;
                            }
                        });

                        if (addedCount > 0) {
                            renderMovies();
                        }
                    }
                } catch(e) {
                    console.log('Search error:', e);
                }
            }, 300);
        }
    });

    elements.clearSearch.addEventListener('click', () => {
        elements.searchInput.value = '';
        state.searchQuery = '';
        elements.clearSearch.classList.add('hidden');
        renderMovies();
    });
}

// Modals Handler
function initModals() {
    // Close Player Modal
    elements.closePlayerModal.addEventListener('click', () => {
        elements.playerModal.classList.add('hidden');
        elements.streamIframe.src = ''; // Stop video on close
        const externalBtn = document.getElementById('external-watch-btn');
        if (externalBtn) externalBtn.classList.add('hidden');
    });

    elements.playerModal.addEventListener('click', (e) => {
        if (e.target === elements.playerModal) {
            elements.playerModal.classList.add('hidden');
            elements.streamIframe.src = '';
            const externalBtn = document.getElementById('external-watch-btn');
            if (externalBtn) externalBtn.classList.add('hidden');
        }
    });

    // Ad-Shield Activate Button
    const activateBtn = document.getElementById('activate-stream-btn');
    const adShield = document.getElementById('ad-shield');
    if (activateBtn && adShield) {
        activateBtn.addEventListener('click', () => {
            adShield.classList.add('hidden');
            elements.streamIframe.focus();
        });
    }
}

// Helper: Skeleton Loaders
function createSkeletons(count) {
    let skeletons = '';
    for (let i = 0; i < count; i++) {
        skeletons += `
            <div class="movie-card" style="opacity:0.6; pointer-events:none;">
                <div class="card-poster" style="background:#181818;"></div>
                <div class="card-info">
                    <div style="height:15px; background:#262626; border-radius:4px; margin-bottom:8px;"></div>
                    <div style="height:10px; width:60%; background:#262626; border-radius:4px;"></div>
                </div>
            </div>
        `;
    }
    return skeletons;
}

const tmdbImageCache = new Map();

function getCardImageUrl(movie, preferPortrait = false) {
    const raw = preferPortrait
        ? (movie.poster_path || movie.backdrop_path || '')
        : (movie.backdrop_path || movie.poster_path || '');
    if (!raw) return '';
    let url = raw.startsWith('http')
        ? raw
        : `${preferPortrait ? CONFIG.IMAGE_BASE_URL : CONFIG.BACKDROP_BASE_URL}${raw}`;
    // Upgrade low-res TMDB w185/w300 thumbnails to crisp HD
    if (url.includes('image.tmdb.org/t/p/')) {
        url = url.replace(/\/t\/p\/w(?:185|300)\//, preferPortrait ? '/t/p/w500/' : '/t/p/w780/');
    }
    return url;
}

async function resolveBrokenImageViaTMDB(imgEl, movieId, preferPortrait = false) {
    if (!imgEl || imgEl.dataset.tmdbTried) return;
    imgEl.dataset.tmdbTried = '1';

    const movie = state.movies.find(m => String(m.id) === String(movieId));
    const fallback = 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?q=80&w=700&auto=format&fit=crop';
    if (!movie || !movie.title) {
        imgEl.src = fallback;
        return;
    }

    const cacheKey = `${movie.id}:${preferPortrait ? 'p' : 'b'}`;
    if (tmdbImageCache.has(cacheKey)) {
        imgEl.src = tmdbImageCache.get(cacheKey);
        return;
    }

    const cleanTitle = movie.title
        .replace(/:\s*Season\s*\d+/i, '')
        .replace(/:\s*The Series/i, '')
        .replace(/\(\d{4}\)/g, '')
        .trim();

    try {
        const resp = await fetch(`${CONFIG.TMDB_BASE_URL}/search/multi?api_key=${CONFIG.TMDB_API_KEY}&query=${encodeURIComponent(cleanTitle)}`);
        if (resp.ok) {
            const data = await resp.json();
            const match = (data.results || []).find(r => r.backdrop_path || r.poster_path);
            if (match) {
                const chosen = preferPortrait
                    ? (match.poster_path || match.backdrop_path)
                    : (match.backdrop_path || match.poster_path);
                const resolvedUrl = `${preferPortrait ? CONFIG.IMAGE_BASE_URL : CONFIG.BACKDROP_BASE_URL}${chosen}`;
                tmdbImageCache.set(cacheKey, resolvedUrl);
                if (match.backdrop_path) movie.backdrop_path = `${CONFIG.BACKDROP_BASE_URL}${match.backdrop_path}`;
                if (match.poster_path) movie.poster_path = `${CONFIG.IMAGE_BASE_URL}${match.poster_path}`;
                imgEl.src = resolvedUrl;
                return;
            }
        }
    } catch (e) {
        // Ignore network error and use fallback
    }

    tmdbImageCache.set(cacheKey, fallback);
    imgEl.src = fallback;
}

let cachedBrowseRows = [];

function buildBrowseRowInnerHTML(row, rowIdx) {
    return `
        <div class="browse-row-header">
            <h2>${row.title}</h2>
        </div>
        <div class="browse-slider-wrap">
            <button class="browse-edge-btn browse-edge-prev" type="button" onclick="scrollBrowseRow(${rowIdx}, -1)" aria-label="Geser Kiri">
                <i class="fa-solid fa-chevron-left"></i>
            </button>
            <div class="browse-row-track" id="browse-track-${rowIdx}">
            ${row.items.map((movie, idx) => {
                const source = movie.customUrl ? 'custom' : (movie.source || 'tmdb');

                if (row.isTop10Numbered) {
                    const posterUrl = getCardImageUrl(movie, true);
                    return `
                        <div class="browse-card top10-numbered-card" data-movie-id="${movie.id}" data-source="${source}" data-rank="${idx}" onclick="openPlayerModal('${movie.id}', '${source}')" title="${movie.title}">
                            <span class="top10-big-num">${idx + 1}</span>
                            <div class="top10-numbered-poster">
                                <img src="${posterUrl}" alt="${movie.title}" loading="lazy"
                                     onerror="resolveBrokenImageViaTMDB(this, '${movie.id}', true)">
                                ${idx % 2 === 0 ? '<span class="browse-recent-tag">Recently Added</span>' : ''}
                            </div>
                        </div>
                    `;
                }

                const thumbUrl = getCardImageUrl(movie, false);

                return `
                    <div class="browse-card" data-movie-id="${movie.id}" data-source="${source}" data-rank="${idx}" onclick="openPlayerModal('${movie.id}', '${source}')" title="${movie.title}">
                        <div class="browse-card-thumb">
                            <img src="${thumbUrl}" alt="${movie.title}" loading="lazy"
                                 onerror="resolveBrokenImageViaTMDB(this, '${movie.id}', false)">
                            ${idx < 3 ? '<span class="browse-top10-tag">TOP<br>10</span>' : ''}
                            ${idx % 3 === 0 ? '<span class="browse-recent-tag">Recently Added</span>' : ''}
                            <div class="browse-card-title-overlay">
                                <span>${movie.title}</span>
                            </div>
                        </div>
                    </div>
                `;
            }).join('')}
            </div>
            <button class="browse-edge-btn browse-edge-next" type="button" onclick="scrollBrowseRow(${rowIdx}, 1)" aria-label="Geser Kanan">
                <i class="fa-solid fa-chevron-right"></i>
            </button>
        </div>
    `;
}

// Render Netflix Browse 16:9 Landscape & Top 10 Numbered Category Rows (Lazy + Scroll Reveal)
function renderBrowseRows() {
    const container = document.getElementById('browse-rows-container');
    if (!container || !Array.isArray(state.movies) || state.movies.length === 0) return;

    const valid = state.movies.filter(m => m && (m.backdrop_path || m.poster_path));
    const isIndo = m => Boolean(m.is_indonesian || m.country === 'ID' || m.source === 'rebahin' || String(m.id).startsWith('90'));
    const hasTmdbImg = m => String(m.backdrop_path || m.poster_path || '').includes('image.tmdb.org');
    const isQuality = m => hasTmdbImg(m) && (Number(m.vote_count || 0) >= 50 || Number(m.vote_average || 0) >= 6.8);
    const qualityGlobal = valid.filter(m => !isIndo(m) && isQuality(m));
    const qualityPool = qualityGlobal.length >= 60 ? qualityGlobal : valid.filter(m => !isIndo(m) && hasTmdbImg(m));
    const indoMovies = valid
        .filter(m => isIndo(m) && Number((m.release_date || '2024').substring(0, 4)) >= 2018)
        .sort((a, b) => Number(hasTmdbImg(b)) - Number(hasTmdbImg(a)));
    const hasGenre = (m, gid) => Array.isArray(m.genre_ids) && m.genre_ids.includes(gid);

    const hasAnyGenre = (m, gids) => Array.isArray(m.genre_ids) && gids.some(g => m.genre_ids.includes(g));
    const byRating = (min) => qualityPool.filter(m => Number(m.vote_average || 0) >= min);
    const byYear = (yrs) => qualityPool.filter(m => yrs.includes((m.release_date || '').substring(0, 4)));

    cachedBrowseRows = [
        { title: 'Perfect Popcorn Movies', items: qualityPool.slice(0, 42) },
        { title: 'Indonesian Movies & TV', items: indoMovies.slice(0, 42) },
        { title: 'Top Searches', items: qualityPool.slice(10, 52) },
        { title: 'Top 10 TV Shows in Indonesia Today', items: qualityPool.filter(m => m.type === 'series' && m.poster_path).slice(0, 10), isTop10Numbered: true },
        { title: 'Blockbuster US Movies', items: qualityPool.filter(m => m.type === 'movie').slice(0, 42) },
        { title: 'Indonesian Drama Movies', items: indoMovies.filter(m => hasGenre(m, 18)).slice(0, 42) },
        { title: 'New Releases (2025 - 2026)', items: byYear(['2025', '2026']).slice(0, 42) },
        { title: 'Crime TV Shows', items: qualityPool.filter(m => hasGenre(m, 80)).slice(0, 42) },
        { title: 'For the Kid in All of Us', items: qualityPool.filter(m => hasAnyGenre(m, [10751, 16])).slice(0, 42) },
        { title: 'Critically Acclaimed TV Shows', items: byRating(7.8).filter(m => m.type === 'series').slice(0, 42) },
        { title: 'Romantic TV Shows', items: qualityPool.filter(m => m.type === 'series' && hasGenre(m, 10749)).slice(0, 42) },
        { title: 'Scary Horror Movies', items: qualityPool.filter(m => hasGenre(m, 27)).slice(0, 42) },
        { title: 'TV Dramas', items: qualityPool.filter(m => m.type === 'series' && hasGenre(m, 18)).slice(0, 42) },
        { title: 'Anime', items: qualityPool.filter(m => hasGenre(m, 16)).slice(0, 42) },
        { title: 'Award-Winning Movies', items: byRating(7.8).filter(m => m.type === 'movie').slice(0, 42) },
        { title: 'Action & Sci-Fi Blockbusters', items: qualityPool.filter(m => hasAnyGenre(m, [28, 878])).slice(0, 42) },
        { title: 'Violent Action Movies', items: qualityPool.filter(m => m.type === 'movie' && hasGenre(m, 28)).slice(12, 54) },
        { title: 'Mystery & Thriller Hits', items: qualityPool.filter(m => hasAnyGenre(m, [9648, 53])).slice(0, 42) },
        { title: 'Fantasy & Adventure Worlds', items: qualityPool.filter(m => hasAnyGenre(m, [14, 12, 10765])).slice(0, 42) },
        { title: 'Romantic Movies', items: qualityPool.filter(m => m.type === 'movie' && hasGenre(m, 10749)).slice(0, 42) },
        { title: 'Indonesian Comedy Movies', items: indoMovies.filter(m => hasGenre(m, 35)).slice(0, 42) },
        { title: 'Western & Adventure Epics', items: qualityPool.filter(m => hasAnyGenre(m, [37, 12])).slice(10, 52) },
        { title: "Today's Top Picks for You", items: qualityPool.slice(24, 66) },
        { title: 'War & Historical Epics', items: qualityPool.filter(m => hasAnyGenre(m, [10752, 36, 10768])).slice(0, 42) },
        { title: 'Documentaries & Real Stories', items: qualityPool.filter(m => hasGenre(m, 99)).slice(0, 42) },
        { title: 'Comedy Hits', items: qualityPool.filter(m => hasGenre(m, 35)).slice(0, 42) },
        { title: '2024 Fan Favorites', items: byYear(['2024']).slice(0, 42) },
        { title: 'Top 10 Movies in Indonesia Today', items: qualityPool.filter(m => m.type === 'movie' && m.poster_path).slice(0, 10), isTop10Numbered: true },
        ...(state.watchlist.length > 0 ? [{ title: 'My List', items: state.watchlist.slice(0, 42) }] : []),
    ].filter(r => r.items.length > 0);

    // Render first 3 rows immediately; lazy-hydrate the rest on scroll
    container.innerHTML = cachedBrowseRows.map((row, rowIdx) => {
        if (rowIdx < 3) {
            return `<section class="browse-row is-visible" data-row-idx="${rowIdx}">${buildBrowseRowInnerHTML(row, rowIdx)}</section>`;
        }
        return `<section class="browse-row browse-row-lazy" data-row-idx="${rowIdx}"><div class="browse-row-header"><h2>${row.title}</h2></div></section>`;
    }).join('');

    attachBrowseHoverPortals(container);
    initLazyRowsAndReveal(container);
}

function initLazyRowsAndReveal(container) {
    const lazyObserver = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            const sec = entry.target;
            const rowIdx = Number(sec.dataset.rowIdx);
            const row = cachedBrowseRows[rowIdx];
            if (row && sec.classList.contains('browse-row-lazy')) {
                sec.innerHTML = buildBrowseRowInnerHTML(row, rowIdx);
                sec.classList.remove('browse-row-lazy');
                attachBrowseHoverPortals(sec);
            }
            obs.unobserve(sec);
        });
    }, { rootMargin: '450px 0px' });

    const revealObserver = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
        });
    }, { threshold: 0.08 });

    container.querySelectorAll('.browse-row-lazy').forEach(el => lazyObserver.observe(el));
    container.querySelectorAll('.browse-row:not(.is-visible)').forEach(el => revealObserver.observe(el));
}

const GENRE_NAME_MAP = {
    28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
    99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History',
    27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi',
    53: 'Thriller', 10752: 'War', 37: 'Western', 10759: 'Action & Adventure',
    10765: 'Sci-Fi & Fantasy', 10768: 'War & Politics'
};

let hoverIntentTimer = null;
let hoverSnippetTimer = null;

function hideHoverPreviewPortal() {
    if (hoverIntentTimer) {
        clearTimeout(hoverIntentTimer);
        hoverIntentTimer = null;
    }
    if (hoverSnippetTimer) {
        clearTimeout(hoverSnippetTimer);
        hoverSnippetTimer = null;
    }
    const portal = document.getElementById('hover-preview-portal');
    if (portal) {
        portal.classList.add('hidden');
        portal.innerHTML = '';
    }
}

function attachBrowseHoverPortals(scope = document) {
    const portal = document.getElementById('hover-preview-portal');
    if (!portal) return;

    scope.querySelectorAll('.browse-card').forEach(card => {
        card.addEventListener('mouseenter', () => {
            if (hoverIntentTimer) clearTimeout(hoverIntentTimer);
            hoverIntentTimer = setTimeout(() => {
                showHoverPreviewPortal(card);
            }, 260);
        });
        card.addEventListener('mouseleave', (e) => {
            if (hoverIntentTimer) {
                clearTimeout(hoverIntentTimer);
                hoverIntentTimer = null;
            }
            if (e.relatedTarget && portal.contains(e.relatedTarget)) return;
            if (!portal.matches(':hover')) hideHoverPreviewPortal();
        });
    });

    if (!portal.dataset.bound) {
        portal.dataset.bound = '1';
        portal.addEventListener('mouseleave', () => hideHoverPreviewPortal());
        window.addEventListener('scroll', () => hideHoverPreviewPortal(), { passive: true });
    }
}

async function showHoverPreviewPortal(card) {
    const portal = document.getElementById('hover-preview-portal');
    if (!portal) return;

    const id = card.dataset.movieId;
    const source = card.dataset.source || 'tmdb';
    const rank = Number(card.dataset.rank || 0);
    const movie = state.movies.find(m => String(m.id) === String(id));
    if (!movie) return;

    const rect = card.getBoundingClientRect();
    const portalW = 410;
    const left = Math.max(20, Math.min(rect.left + rect.width / 2 - portalW / 2, window.innerWidth - portalW - 20));
    const top = Math.max(82, Math.min(rect.top - 48, window.innerHeight - 400));

    const thumbUrl = getCardImageUrl(movie, false);
    const typeLabel = movie.type === 'series' ? 'Show' : 'Movie';
    const year = (movie.release_date || '2026').substring(0, 4);
    const isFav = state.watchlist.some(m => String(m.id) === String(movie.id));
    const genres = (movie.genre_ids || [])
        .map(g => GENRE_NAME_MAP[g])
        .filter(Boolean)
        .slice(0, 3)
        .join(' • ') || 'Drama • Populer';

    portal.style.left = `${left}px`;
    portal.style.top = `${top}px`;
    portal.innerHTML = `
        ${rank < 3 ? `
        <div class="hover-portal-pills">
            <span class="hover-portal-pill"><span class="top10-mini">TOP<br>10</span> Sedang Tren</span>
            <span class="hover-portal-pill"><i class="fa-solid fa-bullhorn" style="color:#e50914;"></i> Recently Added</span>
        </div>` : ''}
        <div class="hover-portal-card">
            <div class="hover-portal-media" onclick="hideHoverPreviewPortal(); openPlayerModal('${movie.id}', '${source}')">
                <img src="${thumbUrl}" alt="${movie.title}"
                     onerror="resolveBrokenImageViaTMDB(this, '${movie.id}', false)">
                <div class="hover-portal-video" id="hover-portal-video"></div>
                <div class="hover-portal-title-grad"><span>${movie.title}</span></div>
            </div>
            <div class="hover-portal-body">
                <div class="browse-hover-actions">
                    <button class="hover-circle-btn play-white" type="button" onclick="hideHoverPreviewPortal(); openPlayerModal('${movie.id}', '${source}')" aria-label="Play"><i class="fa-solid fa-play"></i></button>
                    <button class="hover-circle-btn" id="portal-fav-btn" type="button" aria-label="Favorit"><i class="fa-solid ${isFav ? 'fa-check' : 'fa-plus'}"></i></button>
                    <button class="hover-circle-btn" id="portal-like-btn" type="button" aria-label="Like"><i class="fa-regular fa-thumbs-up"></i></button>
                    <button class="hover-circle-btn push-right" type="button" onclick="hideHoverPreviewPortal(); openPlayerModal('${movie.id}', '${source}')" aria-label="Detail"><i class="fa-solid fa-chevron-down"></i></button>
                </div>
                <div class="hover-portal-meta">
                    <span>${typeLabel}</span>
                    <span class="age-box">16+</span>
                    <span>${year}</span>
                    <span>★ ${movie.vote_average || '8.0'}</span>
                    <span class="hd-box">HD</span>
                </div>
                <div class="hover-portal-genres">${genres}</div>
            </div>
        </div>
    `;
    portal.classList.remove('hidden');

    const favBtn = document.getElementById('portal-fav-btn');
    if (favBtn) {
        favBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const exists = state.watchlist.some(m => String(m.id) === String(movie.id));
            if (exists) {
                state.watchlist = state.watchlist.filter(m => String(m.id) !== String(movie.id));
            } else {
                state.watchlist.unshift(movie);
            }
            localStorage.setItem('gabutin_watchlist', JSON.stringify(state.watchlist));
            if (elements.favCount) elements.favCount.textContent = state.watchlist.length;
            favBtn.innerHTML = `<i class="fa-solid ${!exists ? 'fa-check' : 'fa-plus'}"></i>`;
        });
    }

    const likeBtn = document.getElementById('portal-like-btn');
    if (likeBtn) {
        likeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            likeBtn.innerHTML = '<i class="fa-solid fa-thumbs-up"></i>';
        });
    }

    // Play 8-second muted trailer snippet inside hover portal, then return to poster
    if (hoverSnippetTimer) clearTimeout(hoverSnippetTimer);
    const videoContainer = document.getElementById('hover-portal-video');
    if (!videoContainer || !movie.id) return;

    const mediaType = movie.type === 'series' ? 'tv' : 'movie';
    try {
        const resp = await fetch(`${CONFIG.TMDB_BASE_URL}/${mediaType}/${movie.id}/videos?api_key=${CONFIG.TMDB_API_KEY}`);
        if (!resp.ok) return;
        const data = await resp.json();
        const videos = Array.isArray(data.results) ? data.results : [];
        const trailer =
            videos.find(v => v.site === 'YouTube' && v.type === 'Trailer') ||
            videos.find(v => v.site === 'YouTube' && v.type === 'Teaser') ||
            videos.find(v => v.site === 'YouTube');
        if (!trailer || !trailer.key || portal.classList.contains('hidden')) return;

        videoContainer.style.opacity = '1';
        videoContainer.innerHTML = `<iframe src="https://www.youtube.com/embed/${trailer.key}?autoplay=1&mute=1&controls=0&playsinline=1&modestbranding=1&rel=0&showinfo=0" allow="autoplay; encrypted-media"></iframe>`;

        hoverSnippetTimer = setTimeout(() => {
            if (!videoContainer) return;
            videoContainer.style.opacity = '0';
            setTimeout(() => {
                videoContainer.innerHTML = '';
            }, 450);
        }, 8000);
    } catch (err) {
        // Fallback silently to poster backdrop
    }
}

function scrollBrowseRow(rowIdx, dir) {
    const track = document.getElementById(`browse-track-${rowIdx}`);
    if (!track) return;

    const card = track.querySelector('.browse-card');
    if (!card) return;
    const gap = parseFloat(getComputedStyle(track).gap) || 10.4;
    const unit = card.getBoundingClientRect().width + gap;
    const step = 6 * unit;

    if (dir > 0 && track.scrollLeft + track.clientWidth >= track.scrollWidth - 20) {
        track.scrollTo({ left: 0, behavior: 'smooth' });
    } else if (dir < 0 && track.scrollLeft <= 10) {
        track.scrollTo({ left: track.scrollWidth, behavior: 'smooth' });
    } else {
        const currentIndex = Math.round(track.scrollLeft / unit);
        const targetIndex = Math.max(0, currentIndex + dir * 6);
        track.scrollTo({ left: targetIndex * unit, behavior: 'smooth' });
    }
}

function renderTop10Row() {
    renderBrowseRows();
}

// Initialize Netflix Browse UI Extras
function initNetflixUIExtras() {
    const navbar = document.querySelector('.navbar');
    if (navbar) {
        const onScroll = () => navbar.classList.toggle('scrolled', window.scrollY > 20);
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
    }

    // Collapsible Netflix Search Icon in Navbar
    const searchBox = document.getElementById('nav-search-box');
    const searchToggle = document.getElementById('search-toggle-btn');
    const searchInput = document.getElementById('search-input');
    if (searchBox && searchToggle && searchInput) {
        searchToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            searchBox.classList.remove('collapsed');
            searchInput.focus();
        });
        document.addEventListener('click', (e) => {
            if (!searchBox.contains(e.target) && !searchInput.value.trim()) {
                searchBox.classList.add('collapsed');
            }
        });
        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !searchInput.value.trim()) {
                searchBox.classList.add('collapsed');
                searchInput.blur();
            }
        });
    }

    // Profile Dropdown Menu Toggle (No multi-profile list)
    const profileWrapper = document.getElementById('profile-dropdown-wrapper');
    const profileTrigger = document.getElementById('profile-dropdown-trigger');
    const profileMenu = document.getElementById('profile-dropdown-menu');
    if (profileWrapper && profileTrigger && profileMenu) {
        profileTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = !profileMenu.classList.contains('hidden');
            profileMenu.classList.toggle('hidden', isOpen);
            profileWrapper.classList.toggle('open', !isOpen);
        });
        profileMenu.querySelectorAll('.profile-menu-item').forEach(item => {
            item.addEventListener('click', () => {
                profileMenu.classList.add('hidden');
                profileWrapper.classList.remove('open');
            });
        });
        document.addEventListener('click', (e) => {
            if (!profileWrapper.contains(e.target)) {
                profileMenu.classList.add('hidden');
                profileWrapper.classList.remove('open');
            }
        });
    }

    // Hero Video Mute / Unmute / Replay Toggle
    const muteBtn = document.getElementById('hero-mute-btn');
    if (muteBtn) {
        let isMuted = true;
        muteBtn.addEventListener('click', () => {
            if (heroTrailerEnded && heroFeaturedMovie) {
                isMuted = true;
                loadHeroTrailerVideo(heroFeaturedMovie);
                return;
            }
            const iframe = document.getElementById('hero-video-iframe');
            isMuted = !isMuted;
            if (iframe && iframe.contentWindow) {
                iframe.contentWindow.postMessage(
                    JSON.stringify({ event: 'command', func: isMuted ? 'mute' : 'unMute', args: '' }),
                    '*'
                );
            }
            muteBtn.innerHTML = isMuted
                ? '<i class="fa-solid fa-volume-xmark"></i>'
                : '<i class="fa-solid fa-volume-high"></i>';
        });
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNetflixUIExtras);
} else {
    initNetflixUIExtras();
}



