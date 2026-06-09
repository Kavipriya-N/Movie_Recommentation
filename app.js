const MOVIES_URL = './data/movies.json';

const els = {
  skeletonOverlay: document.getElementById('skeletonOverlay'),
  trendingGrid: document.getElementById('trendingGrid'),
  resultsGrid: document.getElementById('resultsGrid'),
  watchlistGrid: document.getElementById('watchlistGrid'),
  resultsMeta: document.getElementById('resultsMeta'),
  searchForm: document.getElementById('searchForm'),
  searchInput: document.getElementById('searchInput'),
  toast: document.getElementById('toast'),

  btnWatchlist: document.getElementById('btnWatchlist'),
  btnRated: document.getElementById('btnRated'),
  watchlistCount: document.getElementById('watchlistCount'),
  ratedCount: document.getElementById('ratedCount'),

  modal: document.getElementById('modal'),
  modalTitle: document.getElementById('modalTitle'),
  modalPoster: document.getElementById('modalPoster'),
  modalYear: document.getElementById('modalYear'),
  modalGenre: document.getElementById('modalGenre'),
  modalDuration: document.getElementById('modalDuration'),
  modalOverview: document.getElementById('modalOverview'),
  modalYourRating: document.getElementById('modalYourRating'),
  modalWatchlistBtn: document.getElementById('modalWatchlistBtn'),
  modalCloseBtn: document.getElementById('modalCloseBtn'),
  starsWrap: document.getElementById('stars'),
};

const LS = {
  watchlist: 'mr_watchlist_v1',
  ratings: 'mr_ratings_v1'
};

function safeJsonParse(v, fallback) {
  try { return JSON.parse(v); } catch { return fallback; }
}

function loadWatchlist() {
  return safeJsonParse(localStorage.getItem(LS.watchlist), []);
}
function saveWatchlist(ids) {
  localStorage.setItem(LS.watchlist, JSON.stringify(ids));
}

function loadRatings() {
  return safeJsonParse(localStorage.getItem(LS.ratings), {});
}
function saveRatings(obj) {
  localStorage.setItem(LS.ratings, JSON.stringify(obj));
}

function toast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add('toast--show');
  window.clearTimeout(toast._t);
  toast._t = window.setTimeout(() => els.toast.classList.remove('toast--show'), 1400);
}

function setModalOpen(isOpen) {
  els.modal.classList.toggle('isOpen', isOpen);
  els.modal.setAttribute('aria-hidden', String(!isOpen));
}

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '<')
    .replaceAll('>', '>')
    .replaceAll('"', '"')
    .replaceAll("'", '&#039;');
}

function moviePoster(movie) {
  // If real poster image exists, use it (data.movie.poster).
  // Otherwise fall back to deterministic inline SVG (works offline).
  if (movie.poster) return movie.poster;

  const title = movie.title;
  const id = movie.id;
  const hue = (id * 47) % 360;
  const hue2 = (hue + 70) % 360;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="hsl(${hue}, 90%, 60%)" stop-opacity="0.95"/>
      <stop offset="1" stop-color="hsl(${hue2}, 90%, 55%)" stop-opacity="0.9"/>
    </linearGradient>
    <filter id="n" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0.45"/>
      <feComposite operator="in" in2="SourceGraphic"/>
    </filter>
  </defs>
  <rect width="800" height="500" rx="28" fill="url(#g)"/>
  <rect width="800" height="500" rx="28" filter="url(#n)" opacity="0.25"/>
  <g fill="rgba(255,255,255,0.9)">
    <text x="40" y="120" font-family="ui-sans-serif, system-ui, Segoe UI, Roboto" font-size="46" font-weight="850">${esc(title)}</text>
    <text x="40" y="175" font-family="ui-sans-serif, system-ui, Segoe UI, Roboto" font-size="18" opacity="0.9">${esc(movie.year)} • ${esc(movie.genre)} • ${esc(movie.duration)}</text>
  </g>
  <g opacity="0.18" fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="2">
    <path d="M50 430 C 200 310, 320 500, 480 370 S 700 340, 760 420"/>
    <path d="M80 390 C 210 290, 340 440, 510 330 S 720 300, 760 360"/>
  </g>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}


function cardTemplate(movie, { isInWatchlist = false, rating = null } = {}) {
  const poster = moviePoster(movie);
  const ratingText = rating == null ? 'Rate' : `${rating.toFixed(1)}`;
  const ratingChip = `
    <span class="chip chip--rating">⭐ ${esc(ratingText)}</span>
  `;
  const fav = isInWatchlist ? '★' : '☆';

  return `
  <article class="card" role="button" tabindex="0" data-id="${movie.id}" aria-label="Open details for ${esc(movie.title)}">
    <div class="card__thumb">
      <img class="poster" alt="${esc(movie.title)} poster" src="${poster}" loading="lazy" />
    </div>
    <div class="card__fav" aria-hidden="true">${fav}</div>
    <div class="card__content">
      <h3 class="card__title">${esc(movie.title)}</h3>
      <div class="card__row">
        <div class="card__chips">
          <span class="chip">${esc(movie.year)}</span>
          <span class="chip">${esc(movie.genre)}</span>
          ${ratingChip}
        </div>
      </div>
    </div>
  </article>`;
}

function renderGrid(gridEl, movies, state) {
  gridEl.innerHTML = movies.map(m => cardTemplate(m, state?.(m) ?? {})).join('');
}

function updateCounts() {
  const watchlist = loadWatchlist();
  const ratings = loadRatings();
  els.watchlistCount.textContent = String(watchlist.length);
  const ratedCount = Object.keys(ratings).filter(k => typeof ratings[k] === 'number').length;
  els.ratedCount.textContent = String(ratedCount);
}

function normalizeQuery(q) {
  return String(q ?? '').trim().toLowerCase();
}

function matchMovie(movie, q) {
  if (!q) return true;
  const hay = `${movie.title} ${movie.genre} ${movie.year}`.toLowerCase();
  return hay.includes(q);
}

function getTrending(movies) {
  const ratings = loadRatings();
  // Trending: base popularity (id), plus rating bonus
  const withScore = movies.map(m => {
    const r = ratings[m.id];
    const ratingBonus = typeof r === 'number' ? r * 3 : 0;
    const pop = (m.id * 17) % 100;
    return { m, score: pop + ratingBonus };
  });
  withScore.sort((a,b) => b.score - a.score);
  return withScore.map(x => x.m).slice(0, 8);
}

function getMovieById(movies, id) {
  return movies.find(m => m.id === Number(id));
}

function getYourRating(movieId) {
  const ratings = loadRatings();
  const r = ratings[movieId];
  return typeof r === 'number' ? r : null;
}

function isInWatchlist(movieId) {
  const wl = loadWatchlist();
  return wl.includes(Number(movieId));
}

function toggleWatchlist(movieId) {
  const wl = loadWatchlist();
  const idx = wl.indexOf(Number(movieId));
  if (idx >= 0) {
    wl.splice(idx, 1);
    saveWatchlist(wl);
    toast('Removed from watchlist');
    return false;
  }
  wl.push(Number(movieId));
  saveWatchlist(wl);
  toast('Added to watchlist');
  return true;
}

function setRating(movieId, rating) {
  const ratings = loadRatings();
  ratings[String(movieId)] = rating;
  saveRatings(ratings);
}

function renderStars(selected) {
  const N = 5;
  const current = typeof selected === 'number' ? selected : 0;

  els.starsWrap.innerHTML = '';
  for (let i = 1; i <= N; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'starBtn';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(i === Math.round(current)));
    btn.dataset.value = String(i);

    const star = document.createElement('span');
    star.className = 'star ' + (i <= Math.round(current) ? 'star--on' : 'star--off');
    star.textContent = '★';

    btn.appendChild(star);

    btn.addEventListener('click', () => {
      const modalMovieId = els.modal.dataset.movieId;
      const val = i;
      setRating(modalMovieId, val);
      const r = getYourRating(modalMovieId);
      els.modalYourRating.textContent = typeof r === 'number' ? r.toFixed(1) : '—';
      renderStars(r);
      toast('Rating saved');
      // Also refresh cards in grids
      bootRender();
    });

    els.starsWrap.appendChild(btn);
  }
}

function openModal(movie, { from } = {}) {
  els.modal.dataset.movieId = String(movie.id);
  els.modalTitle.textContent = movie.title;
  els.modalYear.textContent = movie.year;
  els.modalGenre.textContent = movie.genre;
  els.modalDuration.textContent = movie.duration;
  els.modalPoster.src = moviePoster(movie);
  els.modalOverview.textContent = movie.overview;

  const r = getYourRating(movie.id);
  els.modalYourRating.textContent = typeof r === 'number' ? r.toFixed(1) : '—';
  renderStars(r);

  const inWL = isInWatchlist(movie.id);
  els.modalWatchlistBtn.textContent = inWL ? 'Remove from Watchlist' : 'Add to Watchlist';

  setModalOpen(true);
  els.modalWatchlistBtn.onclick = () => {
    const nowInWL = toggleWatchlist(movie.id);
    els.modalWatchlistBtn.textContent = nowInWL ? 'Remove from Watchlist' : 'Add to Watchlist';
    bootRender();
  };
}

function setupModalInteractions(movies) {
  const closeBtn = els.modalCloseBtn;
  const backdrop = els.modal.querySelector('.modal__backdrop');

  closeBtn?.addEventListener('click', () => setModalOpen(false));
  backdrop?.addEventListener('click', () => setModalOpen(false));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && els.modal.classList.contains('isOpen')) {
      setModalOpen(false);
    }
  });

  document.addEventListener('click', (e) => {
    const card = e.target.closest('.card');
    if (!card) return;
    const id = card.dataset.id;
    const movie = getMovieById(movies, id);
    if (movie) openModal(movie, { from: 'card' });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest('.card');
    if (!card) return;
    const id = card.dataset.id;
    const movie = getMovieById(movies, id);
    if (movie) openModal(movie, { from: 'card-keyboard' });
  });
}

function skeletonShow() {
  // Some broken index.html edits may still include the skeleton overlay.
  // Guard to avoid hard crashes.
  if (!els.skeletonOverlay) return;
  els.skeletonOverlay.classList.remove('isHidden');
}
function skeletonHide() {
  if (!els.skeletonOverlay) return;
  els.skeletonOverlay.classList.add('isHidden');
}


async function loadMovies() {
  const res = await fetch(MOVIES_URL);
  if (!res.ok) throw new Error('Failed to load movies');
  return res.json();
}

let _moviesCache = [];
function bootRender() {
  const watchlist = loadWatchlist();
  const ratings = loadRatings();
  updateCounts();

  const trending = getTrending(_moviesCache);

  const stateFor = (m) => ({
    isInWatchlist: watchlist.includes(m.id),
    rating: typeof ratings[String(m.id)] === 'number' ? ratings[String(m.id)] : null
  });

  renderGrid(els.trendingGrid, trending, { state: stateFor });
}

function renderResults(movies) {
  const watchlist = loadWatchlist();
  const ratings = loadRatings();

  const stateFor = (m) => ({
    isInWatchlist: watchlist.includes(m.id),
    rating: typeof ratings[String(m.id)] === 'number' ? ratings[String(m.id)] : null
  });

  renderGrid(els.resultsGrid, movies, { state: stateFor });
  els.resultsMeta.textContent = movies.length ? `Showing ${movies.length} result(s)` : 'No movies found';
}

function renderWatchlist() {
  const watchlistIds = loadWatchlist();
  const ratings = loadRatings();

  const movies = _moviesCache.filter(m => watchlistIds.includes(m.id));

  const stateFor = (m) => ({
    isInWatchlist: true,
    rating: typeof ratings[String(m.id)] === 'number' ? ratings[String(m.id)] : null
  });

  renderGrid(els.watchlistGrid, movies, { state: stateFor });
}

function renderRated() {
  const ratings = loadRatings();
  const ratedIds = Object.keys(ratings).filter(k => typeof ratings[k] === 'number');
  const movies = _moviesCache.filter(m => ratedIds.includes(String(m.id)));

  if (els.resultsMeta) {
    els.resultsMeta.textContent = movies.length ? `Rated movies: ${movies.length}` : 'No ratings yet';
  }

  const stateFor = (m) => ({
    isInWatchlist: isInWatchlist(m.id),
    rating: ratings[String(m.id)]
  });

  renderGrid(els.resultsGrid, movies, { state: stateFor });
}

async function init() {
  try {
    skeletonShow();
    // skeleton is only for perceived performance; keep it minimal
    await new Promise(r => setTimeout(r, 0));





    _moviesCache = await loadMovies();

    els.modalWatchlistBtn.textContent = 'Add to Watchlist';

    setupModalInteractions(_moviesCache);

    // Initial render
    const trending = getTrending(_moviesCache);
    const watchlistIds = loadWatchlist();
    const ratings = loadRatings();
    const stateFor = (m) => ({
      isInWatchlist: watchlistIds.includes(m.id),
      rating: typeof ratings[String(m.id)] === 'number' ? ratings[String(m.id)] : null
    });

    renderGrid(els.trendingGrid, trending, { state: stateFor });
    renderResults(trending.slice(0, 6));
    renderWatchlist();
    updateCounts();

    // Search
    els.searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = normalizeQuery(els.searchInput.value);
      const matches = _moviesCache.filter(m => matchMovie(m, q));
      renderResults(matches.slice(0, 12));
    });

    // Live search (small)
    els.searchInput.addEventListener('input', () => {
      const q = normalizeQuery(els.searchInput.value);
      const matches = _moviesCache.filter(m => matchMovie(m, q));
      els.resultsMeta.textContent = q ? `Searching…` : 'Type to search';
      if (q.length >= 2) {
        renderResults(matches.slice(0, 12));
      }
    });

    // Watchlist button
    els.btnWatchlist.addEventListener('click', () => {
      renderWatchlist();
      els.resultsMeta.textContent = 'Your saved movies';
      renderRated();
      // keep results consistent: rated will overwrite, so remove
    });

    // Rated button: show rated list in Results
    els.btnRated.addEventListener('click', () => {
      renderRated();
    });

    // Fix watchlist button behavior: show watchlist in watchlist grid + results
    els.btnWatchlist.onclick = () => {
      const watchlistIds = loadWatchlist();
      const movies = _moviesCache.filter(m => watchlistIds.includes(m.id));
      const ratings2 = loadRatings();
      const stateFor = (m) => ({
        isInWatchlist: true,
        rating: typeof ratings2[String(m.id)] === 'number' ? ratings2[String(m.id)] : null
      });
      renderGrid(els.watchlistGrid, movies, { state: stateFor });
      els.resultsMeta.textContent = movies.length ? `Watchlist: ${movies.length}` : 'Watchlist is empty';
      renderGrid(els.resultsGrid, movies.slice(0, 12), { state: stateFor });
    };

    skeletonHide();
  } catch (err) {
    skeletonHide();
    console.error(err);
    toast('Failed to load movies');
  }
}

init();

