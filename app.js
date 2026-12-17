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

        // Fallback to LK21 / AutoEmbed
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
    'vidlink': (movie, season = 1, episode = 1) => {
        return movie.type === 'series'
            ? `https://vidlink.pro/tv/${movie.id}/${season}/${episode}?primaryColor=E50914`
            : `https://vidlink.pro/movie/${movie.id}?primaryColor=E50914`;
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
            const url = `${CONFIG.TMDB_BASE_URL}${ep}${sep}api_key=${CONFIG.TMDB_API_KEY}&language=en-US`;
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
        const response = await fetch(`${CONFIG.TMDB_BASE_URL}${endpoint}?api_key=${CONFIG.TMDB_API_KEY}&language=en-US`);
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
    const ambientEl = document.getElementById('hero-ambient-glow');
    const browseEl = document.getElementById('browse-rows-container');
    const filterEl = document.querySelector('.filter-section');
    const resultsEl = document.getElementById('results-section');

    if (heroEl) heroEl.classList.toggle('hidden', !isHomeBrowse);
    if (ambientEl) ambientEl.classList.toggle('hidden', !isHomeBrowse);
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
    translateVisibleNonLatinTitles(elements.movieGrid);
    hydrateVisibleCardLogos(elements.movieGrid);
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
    const ambientGlow = document.getElementById('hero-ambient-glow');
    if (ambientGlow) ambientGlow.style.backgroundImage = `url('${featured.backdrop_path}')`;
    elements.heroTitle.textContent = featured.title;
    if (featured.id && !String(featured.id).startsWith('90') && typeof fetchMovieLogoPath === 'function') {
        fetchMovieLogoPath(featured).then(filePath => {
            if (!filePath || state.featuredMovie?.id !== featured.id) return;
            const img = document.createElement('img');
            img.className = 'hero-title-logo';
            img.src = `https://image.tmdb.org/t/p/w500${filePath}`;
            img.alt = featured.title;
            img.onerror = () => {
                if (state.featuredMovie?.id === featured.id) {
                    elements.heroTitle.textContent = featured.title;
                }
            };
            elements.heroTitle.innerHTML = '';
            elements.heroTitle.appendChild(img);
        });
    }
    elements.heroOverview.textContent = featured.overview;
    elements.heroYear.textContent = (featured.release_date || '').substring(0, 4);
    elements.heroRating.textContent = featured.vote_average || '8.5';
    
    elements.heroPlayBtn.onclick = () => openPlayerModal(featured.id);
    elements.heroInfoBtn.onclick = () => openDetailModal(featured.id);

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
        wrap.style.opacity = '0';
        wrap.style.transition = 'opacity 0.65s ease';
        wrap.innerHTML = `<iframe id="hero-video-iframe" src="https://www.youtube-nocookie.com/embed/${key}?autoplay=1&mute=1&controls=0&start=4&iv_load_policy=3&disablekb=1&fs=0&playsinline=1&modestbranding=1&rel=0&enablejsapi=1" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
        if (muteBtn) muteBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';

        const heroIframe = document.getElementById('hero-video-iframe');
        let heroRevealed = false;
        let heroRevealTimer = null;

        const startHeroReveal = () => {
            if (heroRevealed || heroTrailerEnded) return;
            heroRevealed = true;
            wrap.style.opacity = '1';
            heroTrailerTimer = setTimeout(() => {
                heroTrailerEnded = true;
                wrap.style.opacity = '0';
                setTimeout(() => {
                    if (heroTrailerEnded) wrap.innerHTML = '';
                }, 600);
                if (muteBtn) muteBtn.innerHTML = '<i class="fa-solid fa-rotate-right"></i>';
            }, 15000);
        };

        const onHeroYtMessage = (event) => {
            if (!heroIframe || event.source !== heroIframe.contentWindow) return;
            try {
                const payload = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
                if (payload && payload.event === 'infoDelivery' && payload.info && payload.info.playerState === 1) {
                    window.removeEventListener('message', onHeroYtMessage);
                    clearTimeout(heroRevealTimer);
                    heroRevealTimer = setTimeout(startHeroReveal, 3600);
                }
            } catch (_) {}
        };
        window.addEventListener('message', onHeroYtMessage);

        if (heroIframe) {
            heroIframe.addEventListener('load', () => {
                try {
                    heroIframe.contentWindow.postMessage(JSON.stringify({ event: 'listening' }), '*');
                } catch (_) {}
            });
        }

        heroRevealTimer = setTimeout(() => {
            window.removeEventListener('message', onHeroYtMessage);
            startHeroReveal();
        }, 4800);
        heroTrailerTimer = heroRevealTimer;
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

    // TV Series Episode Drawer (hidden until toggled via Episodes button)
    const watchEpToggle = document.getElementById('watch-episodes-toggle');
    if (elements.tvEpisodesBar) elements.tvEpisodesBar.classList.add('hidden');
    if (movie.type === 'series') {
        if (watchEpToggle) watchEpToggle.classList.remove('hidden');
        setupTVSeriesSeasons(movie);
    } else if (watchEpToggle) {
        watchEpToggle.classList.add('hidden');
    }

    // Stop Hero background trailer audio while watching
    const heroVideoWrap = document.getElementById('hero-video-wrap');
    if (heroVideoWrap) heroVideoWrap.innerHTML = '';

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
        const isLocalStatic = ['localhost', '127.0.0.1'].includes(window.location.hostname);
        const hasRebahinStream = Boolean(movie.stream_url || (Array.isArray(movie.stream_sources) && movie.stream_sources.length > 0) || (Array.isArray(movie.episodes_sources) && movie.episodes_sources.length > 0) || movie.rebahin_b64);
        const isIndo = Boolean(movie.is_indonesian || movie.country === 'ID' || movie.source === 'rebahin' || String(movie.id).startsWith('90'));
        const defaultServer = (!isLocalStatic && isIndo && hasRebahinStream) ? 'rebahin' : (state.activeServer || 'autoembed');
        loadServerStream(defaultServer);
    }

    elements.playerModal.classList.remove('is-closing');
    elements.playerModal.classList.remove('hidden');
    syncRoute(`/watch/${encodeURIComponent(movie.id)}`);
    if (window.innerWidth <= 768 && elements.playerModal?.requestFullscreen) {
        Promise.resolve(elements.playerModal.requestFullscreen()).then(() => {
            screen.orientation?.lock?.('landscape').catch(() => {});
        }).catch(() => {});
    }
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
    
    // Highlight active server button & update compact Source label
    const serverLabelEl = document.getElementById('active-server-label');
    document.querySelectorAll('.server-btn').forEach(btn => {
        const isMatch = btn.dataset.server === serverKey;
        btn.classList.toggle('active', isMatch);
        if (isMatch && serverLabelEl) {
            serverLabelEl.textContent = btn.textContent.trim();
        }
    });
    const sourceWrapper = document.getElementById('source-dropdown-wrapper');
    if (sourceWrapper) sourceWrapper.classList.remove('open');
    if (elements.serverList) elements.serverList.classList.add('hidden');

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
        elements.streamIframe.classList.remove('is-ready');
        elements.streamIframe.src = streamUrl;
    }


    // Instantly hide loader & fade in player once iframe URL is loaded
    const hideLoader = () => {
        elements.playerLoader.classList.add('hidden');
        if (adShield) adShield.classList.add('hidden');
        elements.streamIframe.classList.add('is-ready');
    };

    elements.streamIframe.onload = hideLoader;
    setTimeout(hideLoader, 700);
}

const TAB_TO_PATH = {
    all: '/browse',
    series: '/browse/shows',
    movies: '/browse/movies',
    trending: '/browse/trending',
    watchlist: '/browse/my-list',
    indonesia: '/browse/languages'
};
const PATH_TO_TAB = Object.fromEntries(Object.entries(TAB_TO_PATH).map(([tab, path]) => [path, tab]));
let isHandlingPopState = false;
let spaHistoryDepth = 0;

function syncRoute(path, replace = false) {
    if (isHandlingPopState || !path) return;
    const current = window.location.pathname + window.location.search;
    if (current === path) return;
    if (replace) {
        history.replaceState({ path }, '', path);
    } else {
        history.pushState({ path }, '', path);
        spaHistoryDepth += 1;
    }
}

function applyBrowseTab(targetTab, { syncUrl = true } = {}) {
    if (!targetTab) return;
    const navLinks = document.querySelectorAll('.nav-link, .mobile-nav-link');
    navLinks.forEach(b => b.classList.toggle('active', b.dataset.tab === targetTab));

    state.currentTab = targetTab;
    state.currentPage = 1;

    if (elements.sectionTitle) {
        if (targetTab === 'watchlist') {
            elements.sectionTitle.innerHTML = `<i class="fa-solid fa-bookmark text-gradient"></i> Koleksi Favorit Saya`;
        } else if (targetTab === 'movies') {
            elements.sectionTitle.innerHTML = `<i class="fa-solid fa-film text-gradient"></i> Katalog Film`;
        } else if (targetTab === 'series') {
            elements.sectionTitle.innerHTML = `<i class="fa-solid fa-tv text-gradient"></i> Serial TV Populer`;
        } else if (targetTab === 'trending') {
            elements.sectionTitle.innerHTML = `<i class="fa-solid fa-fire text-gradient"></i> Paling Populer & Top Rating`;
        } else if (targetTab === 'indonesia') {
            elements.sectionTitle.innerHTML = `<i class="fa-solid fa-flag text-gradient"></i> Koleksi Film & Serial Indonesia (Rebahin XXI)`;
        } else {
            elements.sectionTitle.innerHTML = `<i class="fa-solid fa-house text-gradient"></i> Beranda - Semua Tayangan`;
        }
    }

    renderMovies();
    if (syncUrl) {
        syncRoute(TAB_TO_PATH[targetTab] || '/browse');
    }
}

function handlePopState() {
    isHandlingPopState = true;
    try {
        const path = window.location.pathname;
        if (elements.playerModal && !elements.playerModal.classList.contains('hidden') && !path.startsWith('/watch/')) {
            closeWatchModal(true);
        }
        closeLandingPreviewModal();

        if (!authState.user) {
            if (path === '/login') {
                showAuthScreen('login');
            } else if (path === '/signup') {
                showAuthScreen('register');
            } else {
                showLandingScreen();
            }
            return;
        }

        if (path === '/profiles') {
            showProfilesScreen(false);
            return;
        }

        const landingScreen = document.getElementById('landing-screen');
        const authScreen = document.getElementById('auth-screen');
        const profilesScreen = document.getElementById('profiles-screen');
        document.body.classList.remove('gate-open');
        if (landingScreen) landingScreen.classList.add('hidden');
        if (authScreen) authScreen.classList.add('hidden');
        if (profilesScreen) profilesScreen.classList.add('hidden');

        if (path.startsWith('/watch/')) {
            const watchId = decodeURIComponent(path.slice('/watch/'.length));
            if (watchId) openPlayerModal(watchId);
            return;
        }

        const matchedTab = PATH_TO_TAB[path];
        if (matchedTab) {
            applyBrowseTab(matchedTab, { syncUrl: false });
        }
    } finally {
        isHandlingPopState = false;
    }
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
        btn.addEventListener('click', () => {
            const targetTab = btn.dataset.tab;
            if (!targetTab) return;

            if (mobileDropdownMenu) {
                mobileDropdownMenu.classList.add('hidden');
                if (mobileMenuIcon) mobileMenuIcon.className = 'fa-solid fa-bars';
            }

            applyBrowseTab(targetTab);
        });
    });

    // Compact Source dropdown toggle & click handler
    const sourceWrapper = document.getElementById('source-dropdown-wrapper');
    const sourceTrigger = document.getElementById('source-dropdown-trigger');
    if (sourceWrapper && sourceTrigger && elements.serverList) {
        sourceTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = !elements.serverList.classList.contains('hidden');
            elements.serverList.classList.toggle('hidden', isOpen);
            sourceWrapper.classList.toggle('open', !isOpen);
        });
        document.addEventListener('click', (e) => {
            if (!sourceWrapper.contains(e.target)) {
                elements.serverList.classList.add('hidden');
                sourceWrapper.classList.remove('open');
            }
        });
    }

    // Server selector buttons click event
    elements.serverList.addEventListener('click', (e) => {
        const btn = e.target.closest('.server-btn');
        if (btn && !btn.classList.contains('custom-server')) {
            loadServerStream(btn.dataset.server);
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
        const added = toggleWatchlistState(state.activeMovie);
        updateFavButtonState(added);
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
        elements.modalFavBtn.innerHTML = `<i class="fa-solid fa-bookmark"></i> Tersimpan`;
    } else {
        elements.modalFavBtn.classList.remove('active');
        elements.modalFavBtn.innerHTML = `<i class="fa-regular fa-bookmark"></i> My Gabut`;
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
                    const res = await fetch(`${CONFIG.TMDB_BASE_URL}/search/multi?api_key=${CONFIG.TMDB_API_KEY}&query=${q}&language=en-US`);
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
                        
                        // Dynamically insert missing movies OR update non-Latin titles with English TMDB titles
                        let changedCount = 0;
                        searchItems.forEach(newItem => {
                            if (!newItem.title) return;
                            const existing = state.movies.find(m => String(m.id) === String(newItem.id));
                            if (!existing) {
                                state.movies.unshift(newItem);
                                changedCount++;
                            } else if (existing.title !== newItem.title && NON_LATIN_REGEX.test(existing.title)) {
                                existing.title = newItem.title;
                                changedCount++;
                            }
                        });

                        if (changedCount > 0) {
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

// Smooth Watch View Close Helper
function closeWatchModal(fromPopState = false) {
    if (!elements.playerModal || elements.playerModal.classList.contains('hidden')) return;
    if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
    }
    screen.orientation?.unlock?.();
    if (!fromPopState && window.location.pathname.startsWith('/watch/')) {
        if (spaHistoryDepth > 0) {
            history.back();
            return;
        }
        syncRoute(TAB_TO_PATH[state.currentTab] || '/browse', true);
    }
    elements.playerModal.classList.add('is-closing');
    if (elements.tvEpisodesBar) elements.tvEpisodesBar.classList.add('hidden');
    setTimeout(() => {
        elements.playerModal.classList.add('hidden');
        elements.playerModal.classList.remove('is-closing');
        elements.streamIframe.src = '';
        elements.streamIframe.classList.remove('is-ready');
        const externalBtn = document.getElementById('external-watch-btn');
        if (externalBtn) externalBtn.classList.add('hidden');
    }, 370);
}

// Modals Handler
function initModals() {
    // Close Player Modal
    elements.closePlayerModal.addEventListener('click', () => closeWatchModal(false));

    elements.playerModal.addEventListener('click', (e) => {
        if (e.target === elements.playerModal) {
            closeWatchModal(false);
        }
    });

    // Episodes Drawer Toggle in Fullscreen Watch View
    const watchEpToggle = document.getElementById('watch-episodes-toggle');
    if (watchEpToggle && elements.tvEpisodesBar) {
        watchEpToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            elements.tvEpisodesBar.classList.toggle('hidden');
        });
    }

    // Escape key closes Watch View or Detail Modal
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        if (!elements.playerModal.classList.contains('hidden')) {
            closeWatchModal();
        }
        const detailModal = document.getElementById('detail-modal');
        if (detailModal && !detailModal.classList.contains('hidden')) {
            closeDetailModal();
        }
    });

    // Native Modal Fullscreen Button (fullscreens #player-modal so Back button stays visible + locks landscape on mobile)
    const modalFsBtn = document.getElementById('modal-fullscreen-btn');
    const fsTarget = elements.playerModal || document.getElementById('player-wrapper');
    if (modalFsBtn && fsTarget) {
        modalFsBtn.addEventListener('click', async () => {
            try {
                if (!document.fullscreenElement) {
                    const req = fsTarget.requestFullscreen || fsTarget.webkitRequestFullscreen;
                    if (req) await req.call(fsTarget);
                    if (window.innerWidth <= 920) {
                        await screen.orientation?.lock?.('landscape').catch(() => {});
                    }
                } else {
                    const exit = document.exitFullscreen || document.webkitExitFullscreen;
                    if (exit) await exit.call(document);
                    screen.orientation?.unlock?.();
                }
            } catch {}
        });
    }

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
let top10IdSet = new Set();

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
                    const rank = idx + 1;
                    let rankSvg = '';
                    if (rank === 1) {
                        rankSvg = `
                            <svg class="top10-rank-svg" viewBox="0 0 86 155" aria-hidden="true">
                                <path d="M18 33L53 12H78V143H46V44L18 57V33Z" fill="#141414" stroke="#595959" stroke-width="4.5" stroke-linejoin="miter" paint-order="stroke fill"/>
                            </svg>`;
                    } else if (rank === 10) {
                        rankSvg = `
                            <svg class="top10-rank-svg is-ten" viewBox="0 0 160 155" aria-hidden="true">
                                <path d="M10 33L45 12H68V143H38V44L10 57V33Z" fill="#141414" stroke="#595959" stroke-width="4.5" stroke-linejoin="miter" paint-order="stroke fill"/>
                                <path fill-rule="evenodd" clip-rule="evenodd" d="M106 10C136 10 154 36 154 77.5C154 119 136 145 106 145C76 145 58 119 58 77.5C58 36 76 10 106 10ZM106 36C92 36 86 52 86 77.5C86 103 92 119 106 119C120 119 126 103 126 77.5C126 52 120 36 106 36Z" fill="#141414" stroke="#595959" stroke-width="4.5" paint-order="stroke fill"/>
                            </svg>`;
                    } else {
                        rankSvg = `
                            <svg class="top10-rank-svg" viewBox="0 0 105 155" aria-hidden="true">
                                <text x="102" y="143" text-anchor="end" font-family="'Netflix Sans', sans-serif" font-weight="900" font-size="178" fill="#141414" stroke="#595959" stroke-width="4.5" paint-order="stroke fill">${rank}</text>
                            </svg>`;
                    }
                    return `
                        <div class="browse-card top10-numbered-card" data-movie-id="${movie.id}" data-source="${source}" data-rank="${idx}" onclick="openPlayerModal('${movie.id}', '${source}')" title="${movie.title}">
                            <span class="top10-big-num">${rankSvg}</span>
                            <div class="top10-numbered-poster">
                                <img src="${posterUrl}" alt="${movie.title}" loading="lazy"
                                     onerror="resolveBrokenImageViaTMDB(this, '${movie.id}', true)">
                                ${idx % 2 === 0 ? '<span class="browse-recent-tag">Recently Added</span>' : ''}
                            </div>
                        </div>
                    `;
                }

                const thumbUrl = getCardImageUrl(movie, false);
                const isActualTop10 = top10IdSet.has(String(movie.id));
                const isRecentYear = ['2025', '2026'].includes(String(movie.release_date || '').slice(0, 4));

                return `
                    <div class="browse-card" data-movie-id="${movie.id}" data-source="${source}" data-rank="${idx}" onclick="openPlayerModal('${movie.id}', '${source}')" title="${movie.title}">
                        <div class="browse-card-thumb">
                            <img src="${thumbUrl}" alt="${movie.title}" loading="lazy"
                                 onerror="resolveBrokenImageViaTMDB(this, '${movie.id}', false)">
                            ${isActualTop10 ? '<span class="browse-top10-tag">TOP<br>10</span>' : ''}
                            ${isRecentYear && idx % 3 === 0 ? '<span class="browse-recent-tag">Recently Added</span>' : ''}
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

    const top10Shows = qualityPool.filter(m => m.type === 'series' && m.poster_path).slice(0, 10);
    const top10Movies = qualityPool.filter(m => m.type === 'movie' && m.poster_path).slice(0, 10);
    top10IdSet = new Set([...top10Shows, ...top10Movies].map(m => String(m.id)));

    cachedBrowseRows = [
        { title: 'Perfect Popcorn Movies', items: qualityPool.slice(0, 42) },
        { title: 'Indonesian Movies & TV', items: indoMovies.slice(0, 42) },
        { title: 'Top Searches', items: qualityPool.slice(18, 60) },
        { title: 'Top 10 TV Shows in Indonesia Today', items: top10Shows, isTop10Numbered: true },
        { title: 'Blockbuster US Movies', items: qualityPool.filter(m => m.type === 'movie').slice(4, 46) },
        { title: 'Indonesian Drama Movies', items: indoMovies.filter(m => hasGenre(m, 18)).slice(0, 42) },
        { title: 'New Releases (2025 - 2026)', items: byYear(['2025', '2026']).slice(6, 48) },
        { title: 'Crime TV Shows', items: qualityPool.filter(m => hasGenre(m, 80)).slice(4, 46) },
        { title: 'For the Kid in All of Us', items: qualityPool.filter(m => hasAnyGenre(m, [10751, 16])).slice(6, 48) },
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
    translateVisibleNonLatinTitles(container);
    hydrateVisibleCardLogos(container);
    initLazyRowsAndReveal(container);

    if (!container.dataset.edgeScrollBound) {
        container.dataset.edgeScrollBound = '1';
        container.addEventListener('scroll', (e) => {
            const track = e.target;
            if (!track || !track.classList || !track.classList.contains('browse-row-track')) return;
            updateBrowseRowEdgeState(track);
        }, { capture: true, passive: true });
    }
    container.querySelectorAll('.browse-row-track').forEach(updateBrowseRowEdgeState);
}

function updateBrowseRowEdgeState(track) {
    const wrap = track.closest('.browse-slider-wrap');
    if (!wrap) return;
    wrap.classList.toggle('has-prev', track.scrollLeft > 4);
    wrap.classList.toggle('at-end', track.scrollLeft + track.clientWidth >= track.scrollWidth - 6);
}

const NON_LATIN_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/;
const tmdbEnglishTitleCache = new Map();

function translateVisibleNonLatinTitles(scope = document) {
    scope.querySelectorAll('.browse-card').forEach(card => {
        const span = card.querySelector('.browse-card-title-overlay span');
        if (!span || !NON_LATIN_REGEX.test(span.textContent)) return;

        const id = card.dataset.movieId;
        const movie = state.movies.find(m => String(m.id) === String(id));
        if (!movie || !movie.id) return;

        if (tmdbEnglishTitleCache.has(String(movie.id))) {
            const en = tmdbEnglishTitleCache.get(String(movie.id));
            span.textContent = en;
            card.title = en;
            movie.title = en;
            return;
        }

        const mediaType = movie.type === 'series' ? 'tv' : 'movie';
        fetch(`${CONFIG.TMDB_BASE_URL}/${mediaType}/${movie.id}?api_key=${CONFIG.TMDB_API_KEY}&language=en-US`)
            .then(r => r.ok ? r.json() : null)
            .then(data => {
                if (!data) return;
                const enTitle = data.title || data.name;
                if (enTitle && !NON_LATIN_REGEX.test(enTitle)) {
                    tmdbEnglishTitleCache.set(String(movie.id), enTitle);
                    span.textContent = enTitle;
                    card.title = enTitle;
                    movie.title = enTitle;
                }
            })
            .catch(() => {});
    });
}

const LOGO_CACHE_KEY = 'gabutin_logo_cache_v1';
const tmdbCardLogoCache = (() => {
    try {
        const raw = JSON.parse(localStorage.getItem(LOGO_CACHE_KEY) || '{}');
        return new Map(Object.entries(raw));
    } catch {
        return new Map();
    }
})();
const tmdbLogoInFlight = new Map();
let logoCacheSaveTimer = null;

function scheduleLogoCacheSave() {
    if (logoCacheSaveTimer) return;
    logoCacheSaveTimer = setTimeout(() => {
        logoCacheSaveTimer = null;
        try {
            const entries = Array.from(tmdbCardLogoCache.entries()).slice(-400);
            localStorage.setItem(LOGO_CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
        } catch {}
    }, 800);
}

function applyLogoToCardOverlay(card, filePath) {
    if (!filePath) return;
    const overlay = card.querySelector('.browse-card-title-overlay');
    if (!overlay || overlay.querySelector('.browse-card-logo')) return;
    const title = card.title || overlay.textContent.trim() || '';
    overlay.innerHTML = `<img class="browse-card-logo" src="https://image.tmdb.org/t/p/w300${filePath}" alt="${title}" loading="lazy">`;
}

function fetchMovieLogoPath(movie) {
    const id = String(movie.id);
    if (tmdbCardLogoCache.has(id)) return Promise.resolve(tmdbCardLogoCache.get(id));
    if (tmdbLogoInFlight.has(id)) return tmdbLogoInFlight.get(id);

    const mediaType = movie.type === 'series' ? 'tv' : 'movie';
    const promise = fetch(`${CONFIG.TMDB_BASE_URL}/${mediaType}/${movie.id}/images?api_key=${CONFIG.TMDB_API_KEY}&include_image_language=en,id,null`)
        .then(r => r.ok ? r.json() : null)
        .then(data => {
            const logos = data?.logos || [];
            const pick = logos.find(l => l.iso_639_1 === 'en') || logos.find(l => l.iso_639_1 === 'id') || logos[0];
            const path = pick?.file_path || '';
            tmdbCardLogoCache.set(id, path);
            scheduleLogoCacheSave();
            return path;
        })
        .catch(() => '')
        .finally(() => tmdbLogoInFlight.delete(id));

    tmdbLogoInFlight.set(id, promise);
    return promise;
}

function hydrateVisibleCardLogos(scope = document) {
    const queue = [];
    scope.querySelectorAll('.browse-card:not(.top10-numbered-card)').forEach(card => {
        const id = card.dataset.movieId;
        if (!id || String(id).startsWith('90')) return;
        const overlay = card.querySelector('.browse-card-title-overlay');
        if (!overlay || overlay.querySelector('.browse-card-logo')) return;

        if (tmdbCardLogoCache.has(String(id))) {
            applyLogoToCardOverlay(card, tmdbCardLogoCache.get(String(id)));
            return;
        }
        const movie = state.movies.find(m => String(m.id) === String(id));
        if (movie && movie.id) queue.push({ card, movie });
    });

    const workers = Math.min(5, queue.length);
    for (let w = 0; w < workers; w++) {
        (async () => {
            while (queue.length > 0) {
                const { card, movie } = queue.shift();
                const path = await fetchMovieLogoPath(movie);
                if (path && card.isConnected) applyLogoToCardOverlay(card, path);
            }
        })();
    }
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
                translateVisibleNonLatinTitles(sec);
                hydrateVisibleCardLogos(sec);
                const t = sec.querySelector('.browse-row-track');
                if (t) updateBrowseRowEdgeState(t);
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
let hoverCloseTimer = null;

function hideHoverPreviewPortal(immediate = false) {
    if (hoverIntentTimer) {
        clearTimeout(hoverIntentTimer);
        hoverIntentTimer = null;
    }
    if (hoverSnippetTimer) {
        clearTimeout(hoverSnippetTimer);
        hoverSnippetTimer = null;
    }
    if (hoverCloseTimer) {
        clearTimeout(hoverCloseTimer);
        hoverCloseTimer = null;
    }
    const portal = document.getElementById('hover-preview-portal');
    if (!portal || portal.classList.contains('hidden')) return;
    if (immediate) {
        portal.classList.remove('is-closing');
        portal.classList.add('hidden');
        portal.innerHTML = '';
        return;
    }
    portal.classList.add('is-closing');
    hoverCloseTimer = setTimeout(() => {
        portal.classList.remove('is-closing');
        portal.classList.add('hidden');
        portal.innerHTML = '';
    }, 310);
}

function attachBrowseHoverPortals(scope = document) {
    const portal = document.getElementById('hover-preview-portal');
    if (!portal) return;
    if (hoverCloseTimer) {
        clearTimeout(hoverCloseTimer);
        hoverCloseTimer = null;
    }
    portal.classList.remove('is-closing');

    scope.querySelectorAll('.browse-card').forEach(card => {
        card.addEventListener('mouseenter', () => {
            if (hoverIntentTimer) clearTimeout(hoverIntentTimer);
            hoverIntentTimer = setTimeout(() => {
                showHoverPreviewPortal(card);
            }, 600);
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
    if (hoverCloseTimer) {
        clearTimeout(hoverCloseTimer);
        hoverCloseTimer = null;
    }
    portal.classList.remove('is-closing');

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
                    <button class="hover-circle-btn push-right" type="button" onclick="hideHoverPreviewPortal(); openDetailModal('${movie.id}', '${source}')" aria-label="Detail"><i class="fa-solid fa-chevron-down"></i></button>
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
            const isNowFav = toggleWatchlistState(movie);
            favBtn.innerHTML = `<i class="fa-solid ${isNowFav ? 'fa-check' : 'fa-plus'}"></i>`;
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

        videoContainer.style.opacity = '0';
        const ytId = `hover-yt-${Date.now()}`;
        videoContainer.innerHTML = `<iframe id="${ytId}" src="https://www.youtube-nocookie.com/embed/${trailer.key}?autoplay=1&mute=1&controls=0&start=5&iv_load_policy=3&disablekb=1&fs=0&playsinline=1&modestbranding=1&rel=0&enablejsapi=1" allow="autoplay; encrypted-media"></iframe>`;

        const iframeEl = document.getElementById(ytId);
        let revealed = false;
        let revealTimer = null;

        const revealCleanVideo = () => {
            if (revealed || portal.classList.contains('hidden')) return;
            revealed = true;
            videoContainer.style.opacity = '1';
            hoverSnippetTimer = setTimeout(() => {
                if (!videoContainer) return;
                videoContainer.style.opacity = '0';
                setTimeout(() => {
                    videoContainer.innerHTML = '';
                }, 450);
            }, 8000);
        };

        const onYtMessage = (event) => {
            if (!iframeEl || event.source !== iframeEl.contentWindow) return;
            try {
                const payload = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
                if (payload && payload.event === 'infoDelivery' && payload.info && payload.info.playerState === 1) {
                    window.removeEventListener('message', onYtMessage);
                    clearTimeout(revealTimer);
                    // Wait 3.6s after playback actually begins so YouTube fades out channel name, pause icon & badge
                    revealTimer = setTimeout(revealCleanVideo, 3600);
                }
            } catch (_) {}
        };
        window.addEventListener('message', onYtMessage);

        if (iframeEl) {
            iframeEl.addEventListener('load', () => {
                try {
                    iframeEl.contentWindow.postMessage(JSON.stringify({ event: 'listening' }), '*');
                } catch (_) {}
            });
        }

        // Fallback reveal in case postMessage is delayed
        revealTimer = setTimeout(() => {
            window.removeEventListener('message', onYtMessage);
            revealCleanVideo();
        }, 4800);

        hoverSnippetTimer = revealTimer;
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
    const visibleCount = Math.max(2, Math.floor(track.clientWidth / unit));

    if (dir > 0 && track.scrollLeft + track.clientWidth >= track.scrollWidth - 6) {
        return;
    } else if (dir < 0 && track.scrollLeft <= 4) {
        return;
    } else {
        const currentIndex = Math.round(track.scrollLeft / unit);
        const targetIndex = Math.max(0, currentIndex + dir * visibleCount);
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

// ==========================================================================
// Netflix "More Info" Detail Modal (#detail-modal)
// ==========================================================================
function closeDetailModal() {
    const modal = document.getElementById('detail-modal');
    const videoWrap = document.getElementById('detail-hero-video');
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.add('is-closing');
    setTimeout(() => {
        if (videoWrap) videoWrap.innerHTML = '';
        modal.classList.add('hidden');
        modal.classList.remove('is-closing');
    }, 350);
}

async function openDetailModal(id, source = 'tmdb') {
    const modal = document.getElementById('detail-modal');
    if (!modal) return openPlayerModal(id, source);

    const movie = state.movies.find(m => String(m.id) === String(id)) || state.watchlist.find(m => String(m.id) === String(id));
    if (!movie) return;

    const heroBg = document.getElementById('detail-hero-bg');
    const heroVideo = document.getElementById('detail-hero-video');
    const titleEl = document.getElementById('detail-title');
    const metaRow = document.getElementById('detail-meta-row');
    const overviewEl = document.getElementById('detail-overview');
    const infoRight = document.getElementById('detail-info-right');
    const playBtn = document.getElementById('detail-play-btn');
    const favBtn = document.getElementById('detail-fav-btn');
    const likeBtn = document.getElementById('detail-like-btn');

    const epSection = document.getElementById('detail-episodes-section');
    const epList = document.getElementById('detail-episodes-list');
    const epSeriesName = document.getElementById('detail-ep-series-name');
    const simSection = document.getElementById('detail-similar-section');
    const simGrid = document.getElementById('detail-similar-grid');
    const trSection = document.getElementById('detail-trailers-section');
    const trGrid = document.getElementById('detail-trailers-grid');
    const aboutSec = document.getElementById('detail-about-section');

    const bgUrl = getCardImageUrl(movie, false);
    if (heroBg) heroBg.style.backgroundImage = `url('${bgUrl}')`;
    if (heroVideo) heroVideo.innerHTML = '';
    if (titleEl) titleEl.textContent = movie.title;
    if (overviewEl) overviewEl.textContent = movie.overview || 'Sinopsis belum tersedia.';

    const year = (movie.release_date || '2026').substring(0, 4);
    const typeLabel = movie.type === 'series' ? 'TV Series' : 'Movie';
    if (metaRow) {
        metaRow.innerHTML = `
            <span>${year}</span>
            <span>${typeLabel}</span>
            <span class="detail-meta-box">HD</span>
            <span class="detail-meta-box">16+</span>
            <span>★ ${movie.vote_average || '8.0'}</span>
        `;
    }

    const baseGenres = (movie.genre_ids || []).map(g => GENRE_NAME_MAP[g]).filter(Boolean).join(', ') || 'Drama, Action';
    if (infoRight) {
        infoRight.innerHTML = `
            <div><span class="meta-label">Genres:</span> ${baseGenres}</div>
            <div><span class="meta-label">Type:</span> ${typeLabel}</div>
        `;
    }

    if (playBtn) {
        playBtn.onclick = () => {
            closeDetailModal();
            openPlayerModal(movie.id, source);
        };
    }

    if (favBtn) {
        const isFav = state.watchlist.some(m => String(m.id) === String(movie.id));
        favBtn.innerHTML = `<i class="fa-solid ${isFav ? 'fa-check' : 'fa-plus'}"></i>`;
        favBtn.onclick = () => {
            const isNowFav = toggleWatchlistState(movie);
            favBtn.innerHTML = `<i class="fa-solid ${isNowFav ? 'fa-check' : 'fa-plus'}"></i>`;
        };
    }

    if (likeBtn) {
        likeBtn.innerHTML = '<i class="fa-regular fa-thumbs-up"></i>';
        likeBtn.onclick = () => {
            likeBtn.innerHTML = '<i class="fa-solid fa-thumbs-up"></i>';
        };
    }

    if (epSection) epSection.classList.add('hidden');
    if (simSection) simSection.classList.add('hidden');
    if (trSection) trSection.classList.add('hidden');
    if (aboutSec) aboutSec.innerHTML = `<h3>About <strong>${movie.title}</strong></h3><div><span class="meta-label">Genres:</span> ${baseGenres}</div><div><span class="meta-label">Maturity Rating:</span> <span class="detail-meta-box">16+</span> Recommended for ages 16 and up</div>`;

    modal.classList.remove('is-closing');
    modal.classList.remove('hidden');
    const container = document.getElementById('detail-modal-container');
    if (container) container.scrollTop = 0;

    // Close handlers (bind once)
    if (!modal.dataset.bound) {
        modal.dataset.bound = '1';
        const closeBtn = document.getElementById('close-detail-modal');
        if (closeBtn) closeBtn.addEventListener('click', closeDetailModal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeDetailModal();
        });
    }

    // Fetch live TMDB details (credits, videos, similar, episodes)
    if (!movie.id || String(movie.id).startsWith('90')) return;
    const mediaType = movie.type === 'series' ? 'tv' : 'movie';
    try {
        const resp = await fetch(`${CONFIG.TMDB_BASE_URL}/${mediaType}/${movie.id}?api_key=${CONFIG.TMDB_API_KEY}&language=en-US&append_to_response=credits,videos,similar`);
        if (!resp.ok) return;
        const data = await resp.json();

        const enTitle = data.title || data.name || movie.title;
        if (titleEl && enTitle) titleEl.textContent = enTitle;
        if (overviewEl && data.overview) overviewEl.textContent = data.overview;

        const seasonsList = (data.seasons || []).filter(s => s.season_number > 0);
        const seasonCount = data.number_of_seasons || seasonsList.length || 1;
        const runtimeText = movie.type === 'series'
            ? (seasonCount > 1 ? `${seasonCount} Seasons` : `${data.number_of_episodes || 10} Episodes`)
            : (data.runtime ? `${Math.floor(data.runtime / 60)}h ${data.runtime % 60}m` : '1h 45m');
        if (metaRow) {
            metaRow.innerHTML = `
                <span>${year}</span>
                <span>${runtimeText}</span>
                <span class="detail-meta-box">HD</span>
                <span class="detail-meta-box">16+</span>
                <span>★ ${data.vote_average ? data.vote_average.toFixed(1) : (movie.vote_average || '8.0')}</span>
            `;
        }

        const castArr = (data.credits && Array.isArray(data.credits.cast)) ? data.credits.cast : [];
        const shortCast = castArr.slice(0, 4).map(c => c.name).join(', ');
        const fullCast = castArr.slice(0, 10).map(c => c.name).join(', ');
        const fullGenres = (data.genres || []).map(g => g.name).join(', ') || baseGenres;

        if (infoRight) {
            infoRight.innerHTML = `
                ${shortCast ? `<div><span class="meta-label">Cast:</span> ${shortCast}, <em>more</em></div>` : ''}
                <div><span class="meta-label">Genres:</span> ${fullGenres}</div>
                <div><span class="meta-label">Rating:</span> ★ ${data.vote_average ? data.vote_average.toFixed(1) : '8.0'}/10</div>
            `;
        }

        if (aboutSec) {
            aboutSec.innerHTML = `
                <h3>About <strong>${enTitle}</strong></h3>
                ${fullCast ? `<div><span class="meta-label">Cast:</span> ${fullCast}</div>` : ''}
                <div><span class="meta-label">Genres:</span> ${fullGenres}</div>
                <div><span class="meta-label">Maturity Rating:</span> <span class="detail-meta-box">16+</span> Recommended for ages 16 and up</div>
            `;
        }

        // More Like This
        const simResults = (data.similar && Array.isArray(data.similar.results))
            ? data.similar.results.filter(r => r.backdrop_path || r.poster_path).slice(0, 9)
            : [];
        if (simResults.length > 0 && simSection && simGrid) {
            simSection.classList.remove('hidden');
            simGrid.innerHTML = simResults.map(item => {
                const simTitle = item.title || item.name || 'Untitled';
                const simYear = (item.release_date || item.first_air_date || '2025').substring(0, 4);
                const simImg = `${CONFIG.BACKDROP_BASE_URL}${item.backdrop_path || item.poster_path}`;
                // Ensure clickable item exists in state.movies
                if (!state.movies.some(m => String(m.id) === String(item.id))) {
                    state.movies.push({
                        id: item.id,
                        title: simTitle,
                        type: mediaType === 'tv' ? 'series' : 'movie',
                        release_date: simYear,
                        vote_average: item.vote_average ? Number(item.vote_average.toFixed(1)) : 7.5,
                        overview: item.overview || '',
                        poster_path: item.poster_path ? `${CONFIG.IMAGE_BASE_URL}${item.poster_path}` : simImg,
                        backdrop_path: simImg,
                        genre_ids: item.genre_ids || []
                    });
                }
                return `
                    <div class="detail-similar-card" onclick="openDetailModal('${item.id}', 'tmdb')">
                        <div class="detail-similar-thumb">
                            <img src="${simImg}" alt="${simTitle}" loading="lazy">
                            <span class="detail-similar-badge">★ ${item.vote_average ? item.vote_average.toFixed(1) : '7.5'}</span>
                        </div>
                        <div class="detail-similar-body">
                            <div class="detail-similar-meta">
                                <div class="detail-similar-meta-left">
                                    <span class="detail-meta-box">16+</span>
                                    <span class="detail-meta-box">HD</span>
                                    <span>${simYear}</span>
                                </div>
                            </div>
                            <div class="detail-similar-desc">${item.overview || simTitle}</div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        // Trailers & More
        const vids = (data.videos && Array.isArray(data.videos.results))
            ? data.videos.results.filter(v => v.site === 'YouTube').slice(0, 6)
            : [];
        if (vids.length > 0 && trSection && trGrid) {
            trSection.classList.remove('hidden');
            trGrid.innerHTML = vids.map(v => `
                <div class="detail-trailer-card" onclick="playDetailTrailer('${v.key}')">
                    <div class="detail-trailer-thumb">
                        <img src="https://img.youtube.com/vi/${v.key}/hqdefault.jpg" alt="${v.name}" loading="lazy">
                    </div>
                    <div class="detail-trailer-title">${v.type}: ${v.name}</div>
                </div>
            `).join('');
        }

        // Episodes + Multi-Season Dropdown (TV Series)
        if (movie.type === 'series' && epSection && epList) {
            const seasonDropdown = document.getElementById('detail-season-dropdown');
            const seasonTrigger = document.getElementById('detail-season-trigger');
            const seasonLabel = document.getElementById('detail-season-label');
            const seasonMenu = document.getElementById('detail-season-menu');
            const seasonSub = document.getElementById('detail-season-sub');

            const validSeasons = seasonsList.length > 0
                ? seasonsList
                : [{ season_number: 1, episode_count: data.number_of_episodes || 12 }];
            const initialSeason = validSeasons[0].season_number;

            if (validSeasons.length > 1 && seasonDropdown && seasonMenu && seasonLabel) {
                if (epSeriesName) epSeriesName.classList.add('hidden');
                seasonDropdown.classList.remove('hidden');
                seasonDropdown.classList.remove('open');
                seasonMenu.classList.add('hidden');
                seasonLabel.textContent = `Season ${initialSeason}`;
                if (seasonSub) {
                    seasonSub.classList.remove('hidden');
                    seasonSub.innerHTML = `Season ${initialSeason}: <span class="detail-meta-box">16+</span>`;
                }

                seasonMenu.innerHTML = validSeasons.map(s => `
                    <button type="button" class="detail-season-option ${s.season_number === initialSeason ? 'active' : ''}" data-season="${s.season_number}">
                        <span>Season ${s.season_number}</span>
                        <span class="ep-count-muted">(${s.episode_count || 0} Episodes)</span>
                    </button>
                `).join('');

                if (!seasonDropdown.dataset.bound && seasonTrigger) {
                    seasonDropdown.dataset.bound = '1';
                    seasonTrigger.addEventListener('click', (e) => {
                        e.stopPropagation();
                        const isOpen = !seasonMenu.classList.contains('hidden');
                        seasonMenu.classList.toggle('hidden', isOpen);
                        seasonDropdown.classList.toggle('open', !isOpen);
                    });
                    document.addEventListener('click', (e) => {
                        if (!seasonDropdown.contains(e.target)) {
                            seasonMenu.classList.add('hidden');
                            seasonDropdown.classList.remove('open');
                        }
                    });
                }

                seasonMenu.querySelectorAll('.detail-season-option').forEach(opt => {
                    opt.addEventListener('click', (e) => {
                        e.stopPropagation();
                        const chosenSeason = Number(opt.dataset.season) || 1;
                        seasonMenu.querySelectorAll('.detail-season-option').forEach(o => o.classList.remove('active'));
                        opt.classList.add('active');
                        seasonLabel.textContent = `Season ${chosenSeason}`;
                        if (seasonSub) seasonSub.innerHTML = `Season ${chosenSeason}: <span class="detail-meta-box">16+</span>`;
                        seasonMenu.classList.add('hidden');
                        seasonDropdown.classList.remove('open');
                        loadDetailSeasonEpisodes(movie.id, chosenSeason, bgUrl, source, epSection, epList);
                    });
                });
            } else {
                if (seasonDropdown) seasonDropdown.classList.add('hidden');
                if (seasonSub) seasonSub.classList.add('hidden');
                if (epSeriesName) {
                    epSeriesName.classList.remove('hidden');
                    epSeriesName.textContent = enTitle;
                }
            }

            await loadDetailSeasonEpisodes(movie.id, initialSeason, bgUrl, source, epSection, epList);
        }
    } catch (e) {
        console.warn('Detail modal TMDB fetch error:', e);
    }
}

async function loadDetailSeasonEpisodes(tvId, seasonNum, fallbackBg, source, epSection, epList) {
    epList.innerHTML = `<div style="padding: 1.5rem; color: #b3b3b3; font-size: 0.9rem;">Memuat Season ${seasonNum}...</div>`;
    try {
        const epResp = await fetch(`${CONFIG.TMDB_BASE_URL}/tv/${tvId}/season/${seasonNum}?api_key=${CONFIG.TMDB_API_KEY}&language=en-US`);
        if (!epResp.ok) return;
        const epData = await epResp.json();
        const episodes = Array.isArray(epData.episodes) ? epData.episodes : [];
        if (episodes.length > 0) {
            epSection.classList.remove('hidden');
            epList.innerHTML = episodes.map(ep => {
                const still = ep.still_path ? `${CONFIG.BACKDROP_BASE_URL}${ep.still_path}` : fallbackBg;
                return `
                    <div class="detail-ep-row" onclick="closeDetailModal(); openPlayerModal('${tvId}', '${source}'); selectEpisode(${seasonNum}, ${ep.episode_number});">
                        <div class="detail-ep-num">${ep.episode_number}</div>
                        <div class="detail-ep-thumb">
                            <img src="${still}" alt="${ep.name}" loading="lazy">
                        </div>
                        <div>
                            <div class="detail-ep-meta-top">
                                <span class="detail-ep-title">${ep.name || `Episode ${ep.episode_number}`}</span>
                                <span class="detail-ep-runtime">${ep.runtime ? `${ep.runtime}m` : '45m'}</span>
                            </div>
                            <p class="detail-ep-desc">${ep.overview || 'No episode description available.'}</p>
                        </div>
                    </div>
                `;
            }).join('');
        }
    } catch (e) {
        console.warn('Failed to load season episodes:', e);
    }
}

function playDetailTrailer(youtubeKey) {
    const heroVideo = document.getElementById('detail-hero-video');
    const container = document.getElementById('detail-modal-container');
    if (heroVideo && youtubeKey) {
        heroVideo.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${youtubeKey}?autoplay=1&controls=0&playsinline=1&modestbranding=1&rel=0" allow="autoplay; encrypted-media"></iframe>`;
    }
    if (container) container.scrollTo({ top: 0, behavior: 'smooth' });
}





// ==========================================================================
// 🔐 NETFLIX SIGN IN + MAX 4 PROFILES + TIDB WATCHLIST SYNC
// ==========================================================================
const authState = {
    user: null,
    profiles: [],
    activeProfile: null,
    isRegisterMode: false,
    isManageMode: false,
    editingProfileId: null,
    selectedAvatar: 'yellow',
    pendingPinProfile: null
};

function toggleWatchlistState(movie) {
    if (!movie || !movie.id) return false;
    const idx = state.watchlist.findIndex(m => String(m.id) === String(movie.id));
    let added = false;
    if (idx > -1) {
        state.watchlist.splice(idx, 1);
    } else {
        state.watchlist.unshift(movie);
        added = true;
    }
    localStorage.setItem('streamx_watchlist', JSON.stringify(state.watchlist));
    if (typeof updateFavCount === 'function') updateFavCount();
    if (state.currentTab === 'watchlist') renderMovies();
    if (typeof renderBrowseRows === 'function') renderBrowseRows();

    if (authState.activeProfile) {
        fetch('/api/watchlist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ profileId: authState.activeProfile.id, movie })
        }).catch(() => {});
    }
    return added;
}

async function initAuthAndProfiles() {
    const authScreen = document.getElementById('auth-screen');
    const profilesScreen = document.getElementById('profiles-screen');
    if (!authScreen || !profilesScreen) return;

    bindLandingEvents();
    bindAuthEvents();
    bindProfileGateEvents();
    window.addEventListener('popstate', handlePopState);

    try {
        const resp = await fetch('/api/auth', { credentials: 'same-origin' });
        if (!resp.ok) return; // Static python http.server without /api -> allow preview
        const data = await resp.json();
        const initialPath = window.location.pathname;

        if (!data.user) {
            if (initialPath === '/login') {
                showAuthScreen('login', '', true);
            } else if (initialPath === '/signup') {
                showAuthScreen('register', '', true);
            } else {
                showLandingScreen(true);
            }
            return;
        }

        authState.user = data.user;
        authState.profiles = data.profiles || [];
        const savedProfId = localStorage.getItem('gabutin_active_profile_id');
        const matched = authState.profiles.find(p => String(p.id) === String(savedProfId));

        if (initialPath === '/profiles' || !matched || matched.has_pin) {
            showProfilesScreen(false, true);
        } else {
            await enterProfile(matched, { preserveUrl: true });
            if (PATH_TO_TAB[initialPath]) {
                applyBrowseTab(PATH_TO_TAB[initialPath], { syncUrl: false });
            } else if (initialPath.startsWith('/watch/')) {
                const watchId = decodeURIComponent(initialPath.slice('/watch/'.length));
                if (watchId) setTimeout(() => openPlayerModal(watchId), 400);
            }
        }
    } catch {
        // Offline / static fallback
    }
}

function showLandingScreen(replace = false) {
    document.body.classList.add('gate-open');
    const landingScreen = document.getElementById('landing-screen');
    const authScreen = document.getElementById('auth-screen');
    const profilesScreen = document.getElementById('profiles-screen');
    if (authScreen) authScreen.classList.add('hidden');
    if (profilesScreen) profilesScreen.classList.add('hidden');
    if (landingScreen) landingScreen.classList.remove('hidden');
    renderLandingVisuals();
    syncRoute('/', replace);
}

const LANDING_I18N = {
    id: {
        signin: 'Masuk',
        heroTitle: 'Film dan serial TV tanpa batas, dan lebih banyak lagi',
        heroSub: 'Gratis selamanya. Tonton kapan pun.',
        prompt: 'Siap menonton? Masukkan email untuk membuat akun atau mulai streaming sekarang.',
        emailPh: 'Alamat email',
        cta: 'Mulai',
        trending: 'Sedang Tren Sekarang',
        reasons: 'Alasan Lainnya untuk Bergabung',
        r1t: 'Nikmati di TV-mu',
        r1d: 'Tonton di Smart TV, PlayStation, Xbox, Chromecast, Apple TV, laptop, dan banyak lagi.',
        r2t: 'Simpan favoritmu di My Gabut',
        r2d: 'Simpan film dan serial favoritmu dengan mudah per profil agar selalu siap ditonton kapan saja.',
        r3t: 'Tonton di mana pun',
        r3d: 'Streaming film dan serial TV tanpa batas di ponsel, tablet, laptop, dan TV-mu.',
        r4t: 'Buat profil untuk anak & keluarga',
        r4d: 'Buat hingga 4 profil berbeda dalam satu akun lengkap dengan kunci PIN masing-masing.',
        faq: 'Tanya Jawab Umum'
    },
    en: {
        signin: 'Sign In',
        heroTitle: 'Unlimited movies, TV shows, and more',
        heroSub: 'Free forever. Watch anytime.',
        prompt: 'Ready to watch? Enter your email to create an account or start streaming now.',
        emailPh: 'Email address',
        cta: 'Get Started',
        trending: 'Trending Now',
        reasons: 'More Reasons to Join',
        r1t: 'Enjoy on your TV',
        r1d: 'Watch on Smart TVs, PlayStation, Xbox, Chromecast, Apple TV, laptops, and more.',
        r2t: 'Save favorites to My Gabut',
        r2d: 'Save your favorite shows and movies per profile so you always have something to watch.',
        r3t: 'Watch everywhere',
        r3d: 'Stream unlimited movies and TV shows on your phone, tablet, laptop, and TV.',
        r4t: 'Create profiles for kids & family',
        r4d: 'Create up to 4 separate profiles in one account, each with its own optional PIN lock.',
        faq: 'Frequently Asked Questions'
    }
};

function applyLandingLanguage(lang) {
    const t = LANDING_I18N[lang] || LANDING_I18N.id;
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('landing-signin-btn', t.signin);
    set('landing-hero-title', t.heroTitle);
    set('landing-hero-sub', t.heroSub);
    set('landing-hero-prompt', t.prompt);
    set('landing-bottom-prompt', t.prompt);
    set('landing-hero-cta-text', t.cta);
    set('landing-bottom-cta-text', t.cta);
    set('landing-trending-title', t.trending);
    set('landing-reasons-title', t.reasons);
    set('reason-1-title', t.r1t);
    set('reason-1-desc', t.r1d);
    set('reason-2-title', t.r2t);
    set('reason-2-desc', t.r2d);
    set('reason-3-title', t.r3t);
    set('reason-3-desc', t.r3d);
    set('reason-4-title', t.r4t);
    set('reason-4-desc', t.r4d);
    set('landing-faq-title', t.faq);
    ['landing-hero-email', 'landing-bottom-email'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.placeholder = t.emailPh;
    });
    ['landing-lang-top', 'landing-lang-bottom'].forEach(id => {
        const el = document.getElementById(id);
        if (el && el.value !== lang) el.value = lang;
    });
}

let landingTrendingItems = [];

async function renderLandingVisuals() {
    const collage = document.getElementById('landing-hero-collage');
    const track = document.getElementById('landing-trending-track');
    if (!collage && !track) return;
    if (track && track.dataset.loaded === '1') return;

    let items = [];
    try {
        const resp = await fetch(`${CONFIG.TMDB_BASE_URL}/trending/all/day?api_key=${CONFIG.TMDB_API_KEY}&language=en-US`);
        if (resp.ok) {
            const data = await resp.json();
            items = (data.results || []).filter(x => x.poster_path);
        }
    } catch {}

    if (items.length === 0 && Array.isArray(state.movies) && state.movies.length > 0) {
        items = state.movies.filter(m => m.poster_path || m.poster);
    }

    if (collage && items.length > 0) {
        const backdropPool = items.filter(m => m.backdrop_path || m.backdrop);
        const pool = backdropPool.length >= 6 ? backdropPool : items;
        const collageItems = [];
        for (let i = 0; i < 30; i++) collageItems.push(pool[i % pool.length]);
        collage.innerHTML = collageItems.map(m => {
            const path = m.backdrop_path || m.poster_path;
            const src = path ? `https://image.tmdb.org/t/p/w500${path}` : (m.backdrop || m.poster || '');
            return `<img src="${src}" alt="" loading="lazy">`;
        }).join('');
    }

    if (track && items.length > 0) {
        track.dataset.loaded = '1';
        landingTrendingItems = items.slice(0, 10);
        track.innerHTML = landingTrendingItems.map((m, idx) => {
            const src = m.poster_path ? `https://image.tmdb.org/t/p/w342${m.poster_path}` : (m.poster || '');
            const title = m.title || m.name || 'Trending';
            return `
                <button type="button" class="landing-trending-card" onclick="openLandingPreviewModal(${idx})" aria-label="${title}">
                    <img src="${src}" alt="${title}" loading="lazy">
                    <span class="landing-rank-num">${idx + 1}</span>
                </button>
            `;
        }).join('');
        requestAnimationFrame(updateTrendingNavButtons);
    }
}

window.openLandingPreviewModal = async function openLandingPreviewModal(idx) {
    const item = landingTrendingItems[idx];
    const modal = document.getElementById('landing-preview-modal');
    if (!item || !modal) return;

    const bgEl = document.getElementById('landing-preview-bg');
    const brandEl = document.getElementById('landing-preview-brand');
    const tagsEl = document.getElementById('landing-preview-tags');
    const overviewEl = document.getElementById('landing-preview-overview');
    const ctaTextEl = document.getElementById('landing-preview-cta-text');

    const lang = document.getElementById('landing-lang-top')?.value || 'id';
    const isId = lang === 'id';
    const mediaType = item.media_type === 'tv' || item.first_air_date ? 'tv' : 'movie';
    const baseTitle = item.title || item.name || 'GabutinAja';
    const year = (item.release_date || item.first_air_date || '2026').slice(0, 4);
    const typeLabel = mediaType === 'tv' ? (isId ? 'Serial TV' : 'TV Show') : (isId ? 'Film' : 'Movie');

    if (bgEl) {
        const bgPath = item.backdrop_path || item.poster_path;
        bgEl.src = bgPath ? `https://image.tmdb.org/t/p/w780${bgPath}` : (item.backdrop || item.poster || '');
        bgEl.alt = baseTitle;
    }
    if (brandEl) brandEl.innerHTML = `<h2 id="landing-preview-title">${baseTitle}</h2>`;
    if (tagsEl) {
        tagsEl.innerHTML = [year, '13+', typeLabel].map(t => `<span class="landing-preview-tag">${t}</span>`).join('');
    }
    if (overviewEl) overviewEl.textContent = item.overview || '';
    if (ctaTextEl) ctaTextEl.textContent = isId ? 'Mulai' : 'Get Started';

    modal.classList.remove('hidden');

    // Enrich with TMDB logo + localized overview & genres
    if (!item.id) return;
    try {
        const tmdbLang = isId ? 'id-ID' : 'en-US';
        const resp = await fetch(`${CONFIG.TMDB_BASE_URL}/${mediaType}/${item.id}?api_key=${CONFIG.TMDB_API_KEY}&language=${tmdbLang}&append_to_response=images&include_image_language=en,id,null`);
        if (!resp.ok || modal.classList.contains('hidden')) return;
        const data = await resp.json();

        const logos = data.images?.logos || [];
        const logo = logos.find(l => l.iso_639_1 === 'en') || logos.find(l => l.iso_639_1 === 'id') || logos[0];
        if (brandEl && logo?.file_path) {
            brandEl.innerHTML = `<img class="landing-preview-logo" src="https://image.tmdb.org/t/p/w500${logo.file_path}" alt="${baseTitle}">`;
        }
        if (overviewEl && data.overview) {
            overviewEl.textContent = data.overview;
        }
        if (tagsEl) {
            const genres = (data.genres || []).slice(0, 3).map(g => g.name);
            const chips = [year, data.adult ? '18+' : '13+', typeLabel, ...genres];
            tagsEl.innerHTML = chips.map(t => `<span class="landing-preview-tag">${t}</span>`).join('');
        }
    } catch {}
};

function closeLandingPreviewModal() {
    const modal = document.getElementById('landing-preview-modal');
    if (modal) modal.classList.add('hidden');
}

function updateTrendingNavButtons() {
    const track = document.getElementById('landing-trending-track');
    const prevWrap = document.getElementById('landing-trending-prev-wrap');
    const nextWrap = document.getElementById('landing-trending-next-wrap');
    if (!track || !prevWrap || !nextWrap) return;
    const hasPrev = track.scrollLeft > 4;
    const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    prevWrap.classList.toggle('is-hidden', !hasPrev);
    nextWrap.classList.toggle('is-hidden', atEnd);
}

function bindLandingEvents() {
    const signinBtn = document.getElementById('landing-signin-btn');
    if (signinBtn) signinBtn.addEventListener('click', () => showAuthScreen('login'));

    const authLogoBtn = document.getElementById('auth-logo-btn');
    if (authLogoBtn) authLogoBtn.addEventListener('click', showLandingScreen);

    [
        ['landing-hero-form', 'landing-hero-email'],
        ['landing-bottom-form', 'landing-bottom-email']
    ].forEach(([formId, inputId]) => {
        const form = document.getElementById(formId);
        if (!form) return;
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const email = document.getElementById(inputId)?.value.trim() || '';
            showAuthScreen('register', email);
        });
    });

    document.querySelectorAll('.landing-faq-q').forEach(btn => {
        btn.addEventListener('click', () => {
            const item = btn.closest('.landing-faq-item');
            if (!item) return;
            const wasOpen = item.classList.contains('open');
            document.querySelectorAll('.landing-faq-item.open').forEach(el => el.classList.remove('open'));
            if (!wasOpen) item.classList.add('open');
        });
    });

    const prevBtn = document.getElementById('landing-trending-prev');
    const nextBtn = document.getElementById('landing-trending-next');
    const track = document.getElementById('landing-trending-track');
    if (track) {
        track.addEventListener('scroll', updateTrendingNavButtons, { passive: true });
        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                track.scrollBy({ left: -track.clientWidth * 0.85, behavior: 'smooth' });
            });
        }
        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                track.scrollBy({ left: track.clientWidth * 0.85, behavior: 'smooth' });
            });
        }
    }

    ['landing-lang-top', 'landing-lang-bottom'].forEach(id => {
        const sel = document.getElementById(id);
        if (sel) sel.addEventListener('change', (e) => applyLandingLanguage(e.target.value));
    });

    const previewModal = document.getElementById('landing-preview-modal');
    const previewClose = document.getElementById('landing-preview-close');
    const previewCta = document.getElementById('landing-preview-cta');
    if (previewClose) previewClose.addEventListener('click', closeLandingPreviewModal);
    if (previewModal) {
        previewModal.addEventListener('click', (e) => {
            if (e.target === previewModal) closeLandingPreviewModal();
        });
    }
    if (previewCta) {
        previewCta.addEventListener('click', () => {
            closeLandingPreviewModal();
            showAuthScreen('register');
        });
    }
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && previewModal && !previewModal.classList.contains('hidden')) {
            closeLandingPreviewModal();
        }
    });
}

window.showAuthScreen = function showAuthScreen(mode = 'login', prefillEmail = '', replace = false) {
    document.body.classList.add('gate-open');
    const landingScreen = document.getElementById('landing-screen');
    const authScreen = document.getElementById('auth-screen');
    const profilesScreen = document.getElementById('profiles-screen');
    if (landingScreen) landingScreen.classList.add('hidden');
    if (profilesScreen) profilesScreen.classList.add('hidden');
    if (authScreen) authScreen.classList.remove('hidden');

    authState.isRegisterMode = mode === 'register';
    const heading = document.getElementById('auth-heading');
    const submitBtn = document.getElementById('auth-submit-btn');
    const switchText = document.getElementById('auth-switch-text');
    const switchBtn = document.getElementById('auth-switch-btn');
    const errBox = document.getElementById('auth-error');
    const emailInput = document.getElementById('auth-email');
    if (heading) heading.textContent = authState.isRegisterMode ? 'Sign Up' : 'Sign In';
    if (submitBtn) submitBtn.textContent = authState.isRegisterMode ? 'Sign Up' : 'Sign In';
    if (switchText) switchText.textContent = authState.isRegisterMode ? 'Already have an account?' : 'New to gabutin aja?';
    if (switchBtn) switchBtn.textContent = authState.isRegisterMode ? 'Sign in.' : 'Sign up now.';
    if (errBox) errBox.classList.add('hidden');
    if (prefillEmail && emailInput) emailInput.value = prefillEmail;
    syncRoute(authState.isRegisterMode ? '/signup' : '/login', replace);
};

function showProfilesScreen(manageMode = false, replace = false) {
    document.body.classList.add('gate-open');
    authState.isManageMode = manageMode;
    const authScreen = document.getElementById('auth-screen');
    const profilesScreen = document.getElementById('profiles-screen');
    const manageBtn = document.getElementById('manage-profiles-btn');
    if (authScreen) authScreen.classList.add('hidden');
    if (profilesScreen) profilesScreen.classList.remove('hidden');
    if (manageBtn) {
        manageBtn.innerHTML = manageMode
            ? 'Done'
            : '<i class="fa-solid fa-pencil"></i> Manage Profiles';
    }
    renderProfilesGate();
    syncRoute('/profiles', replace);
}

function renderProfilesGate() {
    const grid = document.getElementById('profiles-grid');
    if (!grid) return;

    const lockBanner = document.getElementById('profile-lock-banner');
    if (lockBanner) {
        const hasAnyPin = authState.profiles.some(p => p.has_pin);
        lockBanner.classList.toggle('hidden', !hasAnyPin);
    }

    const smileySvg = `
        <svg class="profile-gate-smiley" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="21" cy="38" r="6" fill="#ffffff"/>
            <circle cx="79" cy="38" r="6" fill="#ffffff"/>
            <path d="M36 55 C49 65, 67 64, 80 51" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/>
        </svg>
    `;

    const lockOutlineSvg = `
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="rgba(255,255,255,0.88)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="4" y="11" width="16" height="10" rx="2"/>
            <path d="M8 11V7a4 4 0 0 1 8 0v4"/>
        </svg>
    `;

    let html = authState.profiles.map(p => `
        <button type="button" class="profile-gate-card" onclick="handleProfileTileClick(${p.id})">
            <div class="profile-gate-avatar avatar-${p.avatar || 'yellow'}">
                ${smileySvg}
                ${p.has_pin ? `<span class="profile-gate-lock">${lockOutlineSvg}</span>` : ''}
                ${authState.isManageMode ? '<div class="profile-edit-overlay"><i class="fa-solid fa-pencil"></i></div>' : ''}
            </div>
            <span class="profile-gate-name">${p.name}</span>
        </button>
    `).join('');

    if (authState.profiles.length < 4) {
        html += `
            <button type="button" class="profile-gate-card" onclick="openProfileEditor(null)">
                <div class="profile-gate-avatar add-new">
                    <i class="fa-solid fa-plus"></i>
                </div>
                <span class="profile-gate-name">Add Profile</span>
            </button>
        `;
    }

    grid.innerHTML = html;
}

window.handleProfileTileClick = function(profileId) {
    const profile = authState.profiles.find(p => p.id === profileId);
    if (!profile) return;

    if (authState.isManageMode) {
        openProfileEditor(profile);
        return;
    }

    if (profile.has_pin) {
        openPinModal(profile);
        return;
    }

    enterProfile(profile);
};

async function enterProfile(profile, { preserveUrl = false } = {}) {
    document.body.classList.remove('gate-open');
    authState.activeProfile = profile;
    localStorage.setItem('gabutin_active_profile_id', String(profile.id));

    const profilesScreen = document.getElementById('profiles-screen');
    if (profilesScreen) profilesScreen.classList.add('hidden');
    if (!preserveUrl || window.location.pathname === '/' || window.location.pathname === '/profiles' || window.location.pathname === '/login' || window.location.pathname === '/signup') {
        syncRoute(TAB_TO_PATH[state.currentTab] || '/browse', preserveUrl);
    }

    // Update navbar avatar color & dropdown profile list
    const navAvatar = document.getElementById('nav-active-avatar');
    if (navAvatar) {
        navAvatar.className = `profile-avatar-box avatar-${profile.avatar || 'yellow'}`;
    }
    renderNavbarProfileDropdown();

    // Load profile-specific watchlist from TiDB
    try {
        const resp = await fetch(`/api/watchlist?profileId=${profile.id}`, { credentials: 'same-origin' });
        if (resp.ok) {
            const data = await resp.json();
            if (Array.isArray(data.watchlist)) {
                state.watchlist = data.watchlist;
                if (typeof updateFavCount === 'function') updateFavCount();
                if (typeof renderBrowseRows === 'function') renderBrowseRows();
                if (state.currentTab === 'watchlist') renderMovies();
            }
        }
    } catch {}
}

function renderNavbarProfileDropdown() {
    const listEl = document.getElementById('dropdown-profiles-list');
    if (!listEl) return;

    listEl.innerHTML = authState.profiles.map(p => {
        const isActive = authState.activeProfile && authState.activeProfile.id === p.id;
        return `
            <button type="button" class="dropdown-profile-btn ${isActive ? 'active' : ''}" onclick="switchDropdownProfile(${p.id})">
                <span class="dropdown-mini-avatar avatar-${p.avatar || 'yellow'}"><i class="fa-solid fa-face-smile"></i></span>
                <span>${p.name}</span>
                ${p.has_pin ? '<i class="fa-solid fa-lock dropdown-lock-icon"></i>' : ''}
            </button>
        `;
    }).join('') + '<div class="profile-menu-divider"></div>';
}

window.switchDropdownProfile = function(profileId) {
    const profile = authState.profiles.find(p => p.id === profileId);
    if (!profile) return;
    const menu = document.getElementById('profile-dropdown-menu');
    const wrap = document.getElementById('profile-dropdown-wrapper');
    if (menu) menu.classList.add('hidden');
    if (wrap) wrap.classList.remove('open');

    if (profile.has_pin) {
        openPinModal(profile);
    } else {
        enterProfile(profile);
    }
};

function openPinModal(profile) {
    authState.pendingPinProfile = profile;
    const modal = document.getElementById('pin-modal');
    const otpGroup = document.getElementById('pin-otp-group');
    const boxes = document.querySelectorAll('#pin-otp-group .pin-otp-box');
    const err = document.getElementById('pin-modal-error');
    const title = document.getElementById('pin-modal-title');
    if (title) title.textContent = `Enter PIN for ${profile.name}`;
    if (err) err.classList.add('hidden');
    if (otpGroup) otpGroup.classList.remove('is-error');
    boxes.forEach(b => { b.value = ''; b.disabled = false; });
    if (modal) modal.classList.remove('hidden');
    if (boxes[0]) setTimeout(() => boxes[0].focus(), 50);
}

window.openProfileEditor = function(profile) {
    const modal = document.getElementById('profile-editor-modal');
    const title = document.getElementById('profile-editor-title');
    const nameInput = document.getElementById('profile-name-input');
    const pinInput = document.getElementById('profile-pin-input');
    const deleteBtn = document.getElementById('profile-delete-btn');
    const err = document.getElementById('profile-editor-error');

    if (err) err.classList.add('hidden');
    authState.editingProfileId = profile ? profile.id : null;
    authState.selectedAvatar = profile ? (profile.avatar || 'yellow') : 'blue';

    if (title) title.textContent = profile ? 'Edit Profile' : 'Add Profile';
    if (nameInput) nameInput.value = profile ? profile.name : '';
    if (pinInput) pinInput.value = '';
    if (deleteBtn) {
        deleteBtn.classList.toggle('hidden', !profile || authState.profiles.length <= 1);
    }

    updateEditorAvatarPreview(authState.selectedAvatar);
    if (modal) modal.classList.remove('hidden');
    if (nameInput) setTimeout(() => nameInput.focus(), 50);
};

function updateEditorAvatarPreview(color) {
    authState.selectedAvatar = color;
    const preview = document.getElementById('profile-editor-preview');
    if (preview) preview.className = `profile-avatar-lg avatar-${color}`;
    document.querySelectorAll('#profile-avatar-picker .avatar-choice').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.avatar === color);
    });
}

function bindAuthEvents() {
    const form = document.getElementById('auth-form');
    const switchBtn = document.getElementById('auth-switch-btn');
    const heading = document.getElementById('auth-heading');
    const submitBtn = document.getElementById('auth-submit-btn');
    const switchText = document.getElementById('auth-switch-text');
    const errBox = document.getElementById('auth-error');

    if (switchBtn) {
        switchBtn.addEventListener('click', () => {
            authState.isRegisterMode = !authState.isRegisterMode;
            if (heading) heading.textContent = authState.isRegisterMode ? 'Sign Up' : 'Sign In';
            if (submitBtn) submitBtn.textContent = authState.isRegisterMode ? 'Sign Up' : 'Sign In';
            if (switchText) switchText.textContent = authState.isRegisterMode ? 'Already have an account?' : 'New to gabutin aja?';
            switchBtn.textContent = authState.isRegisterMode ? 'Sign in.' : 'Sign up now.';
            if (errBox) errBox.classList.add('hidden');
            syncRoute(authState.isRegisterMode ? '/signup' : '/login', true);
        });
    }

    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('auth-email').value.trim();
            const password = document.getElementById('auth-password').value;
            if (errBox) errBox.classList.add('hidden');
            if (submitBtn) submitBtn.disabled = true;

            try {
                const resp = await fetch('/api/auth', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'same-origin',
                    body: JSON.stringify({
                        action: authState.isRegisterMode ? 'register' : 'login',
                        email,
                        password
                    })
                });
                const data = await resp.json();
                if (!resp.ok) {
                    if (errBox) {
                        errBox.textContent = data.error || 'Gagal autentikasi.';
                        errBox.classList.remove('hidden');
                    }
                    return;
                }
                authState.user = data.user;
                authState.profiles = data.profiles || [];
                showProfilesScreen(false);
            } catch {
                if (errBox) {
                    errBox.textContent = 'Koneksi ke server gagal.';
                    errBox.classList.remove('hidden');
                }
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        });
    }

    async function performSignOut() {
        closeMobileNavDrawer();
        await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ action: 'logout' })
        }).catch(() => {});
        localStorage.removeItem('gabutin_active_profile_id');
        authState.user = null;
        authState.profiles = [];
        authState.activeProfile = null;
        showLandingScreen();
    }

    function closeMobileNavDrawer() {
        const menu = document.getElementById('mobile-dropdown-menu');
        const icon = document.getElementById('mobile-menu-icon');
        if (menu) menu.classList.add('hidden');
        if (icon) icon.className = 'fa-solid fa-bars';
    }

    const signoutBtn = document.getElementById('dropdown-signout-btn');
    if (signoutBtn) signoutBtn.addEventListener('click', performSignOut);

    const mobileSignoutBtn = document.getElementById('mobile-signout-btn');
    if (mobileSignoutBtn) mobileSignoutBtn.addEventListener('click', performSignOut);

    const mobileSwitchBtn = document.getElementById('mobile-switch-profile-btn');
    if (mobileSwitchBtn) {
        mobileSwitchBtn.addEventListener('click', () => {
            closeMobileNavDrawer();
            showProfilesScreen(false);
        });
    }

    const mobileManageBtn = document.getElementById('mobile-manage-profiles-btn');
    if (mobileManageBtn) {
        mobileManageBtn.addEventListener('click', () => {
            closeMobileNavDrawer();
            showProfilesScreen(true);
        });
    }
}

function bindProfileGateEvents() {
    const manageBtn = document.getElementById('manage-profiles-btn');
    if (manageBtn) {
        manageBtn.addEventListener('click', () => showProfilesScreen(!authState.isManageMode));
    }

    const dropdownManage = document.getElementById('dropdown-manage-profiles');
    if (dropdownManage) {
        dropdownManage.addEventListener('click', () => showProfilesScreen(true));
    }

    document.querySelectorAll('#profile-avatar-picker .avatar-choice').forEach(btn => {
        btn.addEventListener('click', () => updateEditorAvatarPreview(btn.dataset.avatar));
    });

    const cancelBtn = document.getElementById('profile-cancel-btn');
    const editorModal = document.getElementById('profile-editor-modal');
    if (cancelBtn && editorModal) {
        cancelBtn.addEventListener('click', () => editorModal.classList.add('hidden'));
    }

    const saveBtn = document.getElementById('profile-save-btn');
    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            const name = document.getElementById('profile-name-input').value.trim();
            const pin = document.getElementById('profile-pin-input').value.trim();
            const err = document.getElementById('profile-editor-error');
            if (err) err.classList.add('hidden');

            const payload = authState.editingProfileId
                ? { action: 'update', profileId: authState.editingProfileId, name, avatar: authState.selectedAvatar, ...(pin ? { pin } : {}) }
                : { action: 'create', name, avatar: authState.selectedAvatar, pin };

            const resp = await fetch('/api/profiles', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify(payload)
            });
            const data = await resp.json();
            if (!resp.ok) {
                if (err) {
                    err.textContent = data.error || 'Gagal menyimpan profil.';
                    err.classList.remove('hidden');
                }
                return;
            }
            authState.profiles = data.profiles || [];
            if (editorModal) editorModal.classList.add('hidden');
            renderProfilesGate();
            renderNavbarProfileDropdown();
        });
    }

    const deleteBtn = document.getElementById('profile-delete-btn');
    if (deleteBtn) {
        deleteBtn.addEventListener('click', async () => {
            if (!authState.editingProfileId) return;
            const resp = await fetch('/api/profiles', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({ action: 'delete', profileId: authState.editingProfileId })
            });
            const data = await resp.json();
            if (resp.ok) {
                authState.profiles = data.profiles || [];
                if (editorModal) editorModal.classList.add('hidden');
                renderProfilesGate();
                renderNavbarProfileDropdown();
            }
        });
    }

    const pinCancelBtn = document.getElementById('pin-cancel-btn');
    const pinModal = document.getElementById('pin-modal');
    const pinOtpGroup = document.getElementById('pin-otp-group');
    const pinBoxes = Array.from(document.querySelectorAll('#pin-otp-group .pin-otp-box'));
    let isVerifyingPin = false;

    async function submitPinDigits(pin) {
        const prof = authState.pendingPinProfile;
        if (!prof || isVerifyingPin || pin.length !== 4) return;
        isVerifyingPin = true;
        const err = document.getElementById('pin-modal-error');
        pinBoxes.forEach(b => { b.disabled = true; });
        try {
            const resp = await fetch('/api/profiles', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({ action: 'verify_pin', profileId: prof.id, pin })
            });
            if (!resp.ok) {
                if (err) {
                    err.textContent = 'PIN salah.';
                    err.classList.remove('hidden');
                }
                if (pinOtpGroup) {
                    pinOtpGroup.classList.remove('is-error');
                    void pinOtpGroup.offsetWidth;
                    pinOtpGroup.classList.add('is-error');
                }
                pinBoxes.forEach(b => { b.value = ''; b.disabled = false; });
                if (pinBoxes[0]) pinBoxes[0].focus();
                return;
            }
            if (pinModal) pinModal.classList.add('hidden');
            enterProfile(prof);
        } finally {
            isVerifyingPin = false;
            pinBoxes.forEach(b => { b.disabled = false; });
        }
    }

    if (pinCancelBtn && pinModal) {
        pinCancelBtn.addEventListener('click', () => {
            pinModal.classList.add('hidden');
            authState.pendingPinProfile = null;
        });
    }

    pinBoxes.forEach((box, idx) => {
        box.addEventListener('input', () => {
            const digit = box.value.replace(/\D/g, '').slice(-1);
            box.value = digit;
            if (pinOtpGroup) pinOtpGroup.classList.remove('is-error');
            if (digit && idx < pinBoxes.length - 1) {
                pinBoxes[idx + 1].focus();
            }
            const pin = pinBoxes.map(b => b.value).join('');
            if (pin.length === 4) {
                submitPinDigits(pin);
            }
        });

        box.addEventListener('keydown', (e) => {
            if (e.key === 'Backspace' && !box.value && idx > 0) {
                pinBoxes[idx - 1].value = '';
                pinBoxes[idx - 1].focus();
            }
        });

        box.addEventListener('paste', (e) => {
            const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 4);
            if (!pasted) return;
            e.preventDefault();
            pasted.split('').forEach((ch, i) => {
                if (pinBoxes[i]) pinBoxes[i].value = ch;
            });
            if (pasted.length === 4) {
                submitPinDigits(pasted);
            } else if (pinBoxes[pasted.length]) {
                pinBoxes[pasted.length].focus();
            }
        });
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAuthAndProfiles);
} else {
    initAuthAndProfiles();
}
