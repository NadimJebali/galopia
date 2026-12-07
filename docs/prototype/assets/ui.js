/* Galopia UI core: helpers, icons, logos, carpet track, header, router, splash. Views register in V. */
window.V = {};
window.UI = (() => {
  const { S, store, tr, t, L, fmt } = I18N;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rtl = () => S.lang === 'ar';
  const toast = m => { const el = $('#toast'); el.textContent = m; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), 2400); };

  /* ---- persisted follows ---- */
  const jget = (k, d) => { try { return JSON.parse(store.get(k, '')) || d; } catch { return d; } };
  S.follows = new Set(jget('follows', G.me.follows));
  S.followRiders = new Set(jget('followRiders', G.me.riders));
  S.followEvents = new Set(jget('followEvents', []));
  S.saved = new Set(jget('saved', []));
  const persist = () => ['follows', 'followRiders', 'followEvents', 'saved'].forEach(k => store.set(k, JSON.stringify([...S[k]])));
  /* per-visit selection state */
  Object.assign(S, { sel: 14, horse: 'rih', rider: 'yassine', listing: 'ghazal', chat: 'c1', sjSel: 3, raceTab: 'card', sent: {}, read: new Set() });

  /* ---- icons (24px stroke set; "fl" flips in right-to-left) ---- */
  const P = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', back: '<path d="M19 12H5M11 6l-6 6 6 6"/>', chev: '<path d="m9 6 6 6-6 6"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>',
    bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15Z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    chat: '<path d="M4 5h16v11H9l-5 4Z"/>', send: '<path d="M4 12 20 4l-6 16-3-7Z"/><path d="m11 13 9-9"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path d="m3 3 18 18"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    check: '<path d="m5 12 5 5 9-10"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 8"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    shield: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6Z"/><path d="m9 12 2 2 4-4"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
    logout: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M14 16l4-4-4-4M18 12H9"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
    home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4Z"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8Z"/><circle cx="7.5" cy="8.5" r="1.5"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z"/>',
    filter: '<path d="M4 5h16l-6 8v6l-4-2v-4Z"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
    map: '<path d="m9 4-6 2v14l6-2 6 2 6-2V4l-6 2Z"/><path d="M9 4v14M15 6v14"/>',
  };
  const FLIP = new Set(['arrow', 'back', 'chev', 'send', 'logout']);
  const ic = (n, cls = '') => `<svg class="i ${FLIP.has(n) ? 'fl' : ''} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
  const tri = up => `<svg viewBox="0 0 10 10" aria-hidden="true"><path d="${up ? 'M5 1 9.5 9h-9Z' : 'M5 9 .5 1h9Z'}" fill="currentColor"/></svg>`;
  const google = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A12 12 0 0 0 12 24Z"/><path fill="#FBBC05" d="M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29a12 12 0 0 0 0 10.76l3.98-3.09Z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75Z"/></svg>';
  const apple = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.15 6.9c-.95 0-2.42-1.08-3.96-1.04-2.04.03-3.91 1.18-4.96 3.01-2.12 3.68-.55 9.1 1.52 12.09 1.01 1.45 2.2 3.09 3.79 3.04 1.52-.07 2.09-.99 3.94-.99 1.83 0 2.35.99 3.96.95 1.64-.03 2.68-1.48 3.68-2.95 1.16-1.69 1.64-3.33 1.66-3.42-.04-.01-3.18-1.22-3.22-4.86-.03-3.04 2.48-4.49 2.6-4.56-1.43-2.09-3.62-2.32-4.39-2.38-2-.16-3.68 1.09-4.61 1.09Zm3.38-3.07c.84-1.01 1.4-2.43 1.25-3.83-1.21.05-2.66.8-3.53 1.82-.78.9-1.46 2.34-1.27 3.71 1.34.1 2.71-.69 3.55-1.7Z"/></svg>';

  /* ---- horse outline (frames traced from Muybridge, corrected by hand) ---- */
  const horse = (f = 2, sw = 2.6, cls = '') => `<svg class="h ${cls}" viewBox="-10 -10 457 299" aria-hidden="true"><path class="hline" d="${GALOP.frames[f % GALOP.frames.length]}" stroke-width="${sw}"/></svg>`;
  const weaveBand = (h = 22) => `<svg class="band" aria-hidden="true" preserveAspectRatio="none"><rect width="${(100 * 30 / h).toFixed(1)}%" height="30" fill="url(#weave)" transform="scale(${(h / 30).toFixed(3)})"/></svg>`;
  /* plate colour for a horse: a deep shade of its stable colour */
  const plateBg = c => `background:linear-gradient(0deg,#0006,#0006),${c}`;

  /* ---- logos: three options in the Kairouan style ---- */
  const medal = (s = 1) => `<svg class="medal-s" viewBox="-13 -13 26 26" width="${26 * s}" height="${26 * s}" aria-hidden="true"><rect x="-9" y="-9" width="18" height="18" fill="none" stroke-width="2"/><rect x="-9" y="-9" width="18" height="18" fill="none" stroke-width="2" transform="rotate(45)"/><circle r="3"/></svg>`;
  /* logo frame: Muybridge frame 1, the one where all four legs read separately, even at icon size */
  const LOGO_F = 1;
  /* horseshoe O for the condensed wordmark; nail holes are cut with a mask so they show any ground */
  let shoeN = 0;
  const shoe = (h = 20) => { const id = `shoe${++shoeN}`; return `<svg class="shoe" viewBox="0 0 20 22" width="${(h * 20 / 22).toFixed(1)}" height="${h}" aria-hidden="true"><mask id="${id}"><rect width="20" height="22" fill="#fff"/><circle cx="3.14" cy="14.77" r=".85"/><circle cx="3.05" cy="9.47" r=".85"/><circle cx="6.3" cy="5.59" r=".85"/><circle cx="13.7" cy="5.59" r=".85"/><circle cx="16.95" cy="9.47" r=".85"/><circle cx="16.86" cy="14.77" r=".85"/></mask><g mask="url(#${id})"><path d="M6.53 18.53A7.4 7.4 0 1 1 13.47 18.53" fill="none" stroke-width="4.6"/><path d="M3.33 19.13h4.6v3h-4.6Z M12.07 19.13h4.6v3h-4.6Z" stroke="none"/></g></svg>`; };
  /* square-grid G, built cell by cell like geometric Kufic lettering */
  const KUFIC = ['#######', '#......', '#......', '#..####', '#.....#', '#.....#', '#######'];
  const kuficCells = (x0, y0, c, fill) => KUFIC.flatMap((row, r) => [...row].map((ch, i) => ch === '#' ? `<rect x="${x0 + i * c}" y="${y0 + r * c}" width="${c + .02}" height="${c + .02}"/>` : '')).join('').replace(/^/, `<g fill="${fill}">`) + '</g>';
  const AR_NAME = 'غالوبيا';
  const MARK = {
    horse: (sz = 40) => `<svg class="mark-h" viewBox="0 0 437 279" width="${sz * 1.57}" height="${sz}" aria-hidden="true"><path d="${GALOP.frames[LOGO_F]}" stroke-width="${Math.max(8, 520 / sz)}"/></svg>`,
    weave: (sz = 40) => `<svg viewBox="0 0 40 40" width="${sz}" height="${sz}" aria-hidden="true"><path d="M20 .5 39.5 20 20 39.5.5 20Z" fill="#C8372D"/><path d="M20 3.5 23 6.5 20 9.5 17 6.5Z M20 30.5 23 33.5 20 36.5 17 33.5Z M3.5 20 6.5 17 9.5 20 6.5 23Z M30.5 20 33.5 17 36.5 20 33.5 23Z" fill="#F0E6D3"/><path d="M20 9.5 30.5 20 20 30.5 9.5 20Z" fill="#F0E6D3"/><path d="M20 12.5 27.5 20 20 27.5 12.5 20Z" fill="#2B3780"/><path d="M23.6 17.2A4.4 4.4 0 1 0 24.4 20.4H20.6" fill="none" stroke="#E2A72E" stroke-width="2" stroke-linecap="square"/></svg>`,
    word: (sz = 40) => `<svg viewBox="0 0 40 40" width="${sz}" height="${sz}" aria-hidden="true"><rect width="40" height="40" rx="8" fill="#C8372D"/><g transform="translate(10 9) scale(1)" fill="#F0E6D3" stroke="#F0E6D3">${shoe(26).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></svg>`,
    kufic: (sz = 40) => `<svg viewBox="0 0 40 40" width="${sz}" height="${sz}" aria-hidden="true"><rect width="40" height="40" rx="6" fill="#2B3780"/>${kuficCells(6.2, 6.2, 3.94, '#F0E6D3')}</svg>`,
    bi: (sz = 40) => `<svg viewBox="0 0 40 40" width="${sz}" height="${sz}" aria-hidden="true"><rect width="40" height="40" rx="8" fill="#C8372D"/><text x="20" y="27" text-anchor="middle" direction="rtl" font-family="Noto Kufi Arabic" font-weight="800" font-size="22" fill="#F0E6D3">غ</text></svg>`,
  };
  const LOGO_KINDS = Object.keys(MARK);
  /* lockup = mark + wordmark; size = cap height of the word in px */
  const lockup = (kind = S.logo, size = 28) => {
    if (!MARK[kind]) kind = 'word';
    if (kind === 'word') return `<span class="lockup" style="font-size:${size}px"><span class="lk-ic">${MARK.word(32)}</span><span class="wm caps">Gal${`<span class="shoe-o">${shoe(Math.round(size * .72))}</span>`}pia</span></span>`;
    if (kind === 'bi') return `<span class="lockup bi" style="--lg:${Math.round(size * .36)}px">${MARK.bi(size * 1.15)}<span class="wm" style="font-size:${size}px">Galopia</span><i class="bi-rule" style="height:${Math.round(size * .9)}px"></i><span class="wm ar" lang="ar" style="font-size:${Math.round(size * .78)}px">${AR_NAME}</span></span>`;
    return `<span class="lockup" style="--lg:${Math.round(size * .36)}px">${MARK[kind](kind === 'horse' ? size * .95 : size * 1.15)}<span class="wm" style="font-size:${size}px">Galopia</span></span>`;
  };
  const appIcon = (kind, px, dark = true) => {
    const bg = dark ? '#0D0E18' : '#F5F0E6', r = px * .22;
    const inner = kind === 'horse'
      ? `<rect width="100" height="100" fill="${bg}"/><path d="${GALOP.frames[LOGO_F]}" transform="translate(12 22) scale(.174)" fill="none" stroke="${dark ? '#E2A72E' : '#C8372D'}" stroke-width="${px < 40 ? 32 : px < 80 ? 22 : 17}" stroke-linejoin="round"/><rect y="86" width="100" height="14" fill="url(#weave)"/>`
      : kind === 'weave'
        ? `<rect width="100" height="100" fill="${bg}"/><g transform="translate(14 14) scale(1.8)">${MARK.weave(40).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`
        : kind === 'kufic'
          ? `<rect width="100" height="100" fill="#2B3780"/>${kuficCells(22, 22, 8, '#F0E6D3')}`
          : kind === 'bi'
            ? `<rect width="100" height="100" fill="#C8372D"/><text x="50" y="68" text-anchor="middle" direction="rtl" font-family="Noto Kufi Arabic" font-weight="800" font-size="56" fill="#F0E6D3">غ</text>`
            : `<rect width="100" height="100" fill="#C8372D"/><g transform="translate(${px < 40 ? 22 : 25} 23) scale(${px < 40 ? 2.8 : 2.5})" fill="#F0E6D3" stroke="#F0E6D3">${shoe(26).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`;
    return `<svg viewBox="0 0 100 100" width="${px}" height="${px}" style="border-radius:${r}px;display:block;${dark ? '' : 'box-shadow:0 0 0 1px #DCD2BF'}" aria-hidden="true"><clipPath id="ac-${kind}-${px}-${+dark}"><rect width="100" height="100" rx="${22}"/></clipPath><g clip-path="url(#ac-${kind}-${px}-${+dark})">${inner}</g></svg>`;
  };

  /* ---- shared bits ---- */
  const discTag = k => `<span class="disc d-${k}"><i></i>${esc(L(G.disc[k]))}</span>`;
  const hrClass = v => v <= 56 ? 'hr-a' : v <= 60 ? 'hr-b' : 'hr-c';
  const hrFill = v => v <= 56 ? 'var(--ok)' : v <= 60 ? 'var(--mid)' : 'var(--red-t)';
  const hrLegend = full => `<div class="legend"><span><i style="background:var(--ok)"></i>${full ? tr('Presented at 56 bpm or less', 'Présenté à 56 bpm ou moins', 'قُدِّم بنبض 56 أو أقل') : tr('56 or less', '56 ou moins', '56 أو أقل')}</span><span><i style="background:var(--mid)"></i>57–60</span><span><i style="background:var(--red-t)"></i>${full ? tr('61–64, close to the limit', '61–64, proche de la limite', '61–64، قريب من الحدّ') : '61–64'}</span>${full ? `<span>${tr('Time under each value is recovery', 'Le temps sous chaque valeur est la récupération', 'الوقت تحت كل قيمة هو مدة التعافي')}</span>` : ''}</div>`;
  const horseName = id => L(G.horses[id]?.name);
  const riderName = id => L(G.riders[id]?.name);
  const ini = n => n.split(/\s+/).filter(w => w.length > 2 || /^[A-Z]/.test(w)).map(w => w[0]).slice(0, 2).join('');
  const followBtn = (set, id, labels, cls = 'out') => { const on = S[set].has(id); return `<button class="btn ${cls}" data-act="follow" data-set="${set}" data-id="${id}" aria-pressed="${on}" data-on="${esc(labels[1])}" data-off="${esc(labels[0])}">${ic('heart', 'heart')}<span>${esc(on ? labels[1] : labels[0])}</span></button>`; };
  const ago = s => s ? `${s} ${t('sAgo')}` : t('justNow');
  const eventById = id => G.events.find(e => e.id === id) || G.results.find(e => e.id === id);

  /* ---- carpet: the course as a woven border; fills in as the leader advances; mirrors in Arabic ---- */
  function carpet(s) {
    const W = s.clientWidth || 900, narrow = W < 600, H = +s.getAttribute('height'), bandY = H - 62, bh = 30, L0 = 4, R0 = W - 4, R = rtl();
    const x = km => R ? R0 - km / 120 * (R0 - L0) : L0 + km / 120 * (R0 - L0);
    const lead = G.kmNow(G.live[0]), lx = x(lead);
    let o = `<rect x="${L0}" y="${bandY}" width="${R0 - L0}" height="${bh}" fill="url(#weaveDim)" rx="2"/><rect x="${R ? lx : L0}" y="${bandY}" width="${Math.abs(lx - (R ? R0 : L0))}" height="${bh}" fill="url(#weave)" rx="2"/>`;
    for (let k = 0; k <= 120; k += 10) { const big = k % 20 === 0; o += `<line x1="${x(k)}" x2="${x(k)}" y1="${bandY + bh + 3}" y2="${bandY + bh + (big ? 10 : 6)}" style="stroke:var(--tick)"/>`; if (big && !narrow && ![40, 100, 120].includes(k)) o += `<text class="t3" x="${x(k)}" y="${bandY + bh + 24}" text-anchor="middle" style="font:12px var(--ui)">${k}</text>`; }
    G.course.gates.forEach(g => {
      const gx = x(g.km), end = g.km === 120;
      o += `<g transform="translate(${gx} ${bandY + bh / 2})"><rect x="-12" y="-12" width="24" height="24" style="fill:var(--bg)" stroke="#E2A72E" stroke-width="2"/><rect x="-12" y="-12" width="24" height="24" fill="none" stroke="#E2A72E" stroke-width="2" transform="rotate(45)"/><circle r="3.5" fill="#E2A72E"/></g>
        <text class="t1" x="${gx}" y="${bandY + bh + 24}" text-anchor="${end ? (R ? 'start' : 'end') : 'middle'}" style="font:600 12.5px var(--cond)">${narrow ? (end ? '120' : g.id) : `${g.id === 'FIN' ? t('finish') : g.id} · ${g.km} ${t('km')}`}</text>`;
    });
    const placed = []; let stems = '', tags = '';
    G.live.filter(r => r.state !== 'out').sort((a, b) => G.kmNow(b) - G.kmNow(a)).forEach(r => {
      const px = x(G.kmNow(r)); let row = 0, tx = px;
      if (narrow) { /* at phone width, fan tags sideways over three rows so no rider is dropped */
        find: for (row = 0; row < 3; row++) for (const d of [0, 34, -34, 68, -68, 102, -102, 136, -136]) { const cx = Math.max(L0 + 15, Math.min(R0 - 15, px + d)); if (!placed.some(p => p.row === row && Math.abs(p.x - cx) < 32)) { tx = cx; break find; } }
      } else while (placed.some(p => p.row === row && Math.abs(p.x - px) < 34)) row++;
      placed.push({ x: tx, row });
      const ty = bandY - 34 - row * 30, sel = r.bib === S.sel;
      stems += `<line x1="${tx}" x2="${px}" y1="${ty + 22}" y2="${bandY - 2}" stroke="${r.stable}" stroke-width="1.5"/><path d="M${px} ${bandY - 2} l-4 -6 h8z" fill="${r.stable}"/>`;
      tags += `<g data-act="pick" data-bib="${r.bib}" style="cursor:pointer"><rect x="${tx - 15}" y="${ty}" width="30" height="22" rx="3" fill="${r.stable}" stroke="${sel ? '#E2A72E' : 'none'}" stroke-width="2.5"/>
        <text x="${tx}" y="${ty + 16}" text-anchor="middle" style="font:700 15px 'Saira Condensed';fill:#fff">${r.bib}</text><title>#${r.bib} ${esc(horseName(r.horse))}</title></g>`;
    });
    o += stems + tags;
    /* leader: the vet-gate medallion rides on the band; a broadcast lower-third names them */
    const l = G.live[0], bw = Math.min(narrow ? W - 8 : 300, W - 8), bx0 = R ? lx - 18 - bw : lx + 18, bx = Math.max(L0, Math.min(R0 - bw, bx0));
    o += `<g transform="translate(${lx} ${bandY + bh / 2})"><rect x="-9" y="-9" width="18" height="18" fill="#0D0E18" stroke="#E2A72E" stroke-width="2"/><rect x="-9" y="-9" width="18" height="18" fill="none" stroke="#E2A72E" stroke-width="2" transform="rotate(45)"/><circle r="3" fill="#E2A72E"/></g>`;
    const lt = `${tr('LEADER', 'LEADER', 'المتصدّر')}`, nm = `#${l.bib} ${esc(horseName(l.horse))}`.toUpperCase(), sub = `${fmt.n(lead, 1)} ${t('km')} · ${fmt.n(l.spd, 1)} ${t('kmh')} · ${t('gateHr')} ${l.hr}`;
    const tw = narrow ? 64 : 78;
    const [ax, bx2] = R ? [bx + bw - tw, bx] : [bx, bx + tw];
    o += `<g><rect x="${ax}" y="0" width="${tw}" height="44" fill="#E2A72E"/><text x="${ax + tw / 2}" y="28" text-anchor="middle" style="font:800 ${narrow ? 14 : 16}px var(--cond);fill:#0D0E18">${lt}</text>
      <rect x="${bx2}" y="0" width="${bw - tw}" height="44" fill="#0D0E18" stroke="#2A2E45"/><rect x="${bx2}" y="40" width="${bw - tw}" height="4" fill="#C8372D"/>
      <text x="${R ? bx2 + bw - tw - 12 : bx2 + 12}" y="19" text-anchor="${R ? 'end' : 'start'}" style="font:700 15px var(--cond);fill:#F0E6D3">${nm}</text>
      <text x="${R ? bx2 + bw - tw - 12 : bx2 + 12}" y="34" text-anchor="${R ? 'end' : 'start'}" style="font:12px var(--ui);fill:#CFC5B3">${sub}</text></g>`;
    s.innerHTML = o;
  }
  const carpets = (r = document) => $$('svg[data-carpet]', r).forEach(s => s.clientWidth && carpet(s));

  /* chart helper: x mirrors in Arabic so time reads in the language's direction */
  const chartX = (W, l, r) => { const R = rtl(); return { X: v => R ? W - v : v, A: a => !R ? a : a === 'end' ? 'start' : a === 'start' ? 'end' : a, l: R ? r : l, r: R ? l : r }; };

  /* ---- header + ticker ---- */
  const NAV = [['calendar', 'events', ['calendar', 'event', 'jumping', 'racing']], ['riders', 'riders', ['riders', 'rider']], ['horses', 'horses', ['horses', 'horse']], ['market', 'market', ['market', 'listing', 'sell', 'chat']]];
  function header(route) {
    const bare = route === 'signin';
    document.body.classList.toggle('bare', bare);
    const unread = G.chats.reduce((a, c) => a + (S.read.has(c.id) ? 0 : c.unread), 0);
    $('#top').innerHTML = `<div class="wrap">
      <a class="brand" href="#home" aria-label="Galopia · ${esc(t('home'))}">${lockup(S.logo, 28)}</a>
      ${bare ? '' : `<nav aria-label="${esc(tr('Main', 'Principal', 'الرئيسية'))}"><ul class="nav">${NAV.map(([h, k, set]) => `<li><a href="#${h}" ${set.includes(route) ? 'aria-current="page"' : ''}>${esc(t(k))}</a></li>`).join('')}</ul></nav>`}
      <div class="tools">
        ${bare ? '' : `<form class="search" role="search" data-act="search"><label class="vh" for="q">${esc(t('search'))}</label>${ic('search')}<input id="q" type="search" placeholder="${esc(t('search'))}" autocomplete="off"></form>`}
        <div class="lang" role="group" aria-label="${esc(t('language'))}">${[['en', 'EN', 'English'], ['fr', 'FR', 'Français'], ['ar', 'ع', 'العربية']].map(([k, lbl, full]) => `<button data-act="lang" data-lang="${k}" aria-pressed="${S.lang === k}" lang="${k}" aria-label="${full}">${lbl}</button>`).join('')}</div>
        <button class="ib" data-act="theme" aria-label="${esc(t(S.theme === 'dark' ? 'toLight' : 'toDark'))}" title="${esc(t(S.theme === 'dark' ? 'toLight' : 'toDark'))}">${ic(S.theme === 'dark' ? 'sun' : 'moon')}</button>
        ${bare ? '' : `<a class="ib" href="#chat" aria-label="${esc(tr(`Messages, ${unread} unread`, `Messages, ${unread} non lus`, `الرسائل، ${unread} غير مقروءة`))}">${ic('chat')}${unread ? '<span class="dot"></span>' : ''}</a>
        <a class="av" href="#profile" aria-label="${esc(t('profile'))}" ${route === 'profile' ? 'aria-current="page"' : ''}>${G.me.ini}</a>`}
        <div class="screens" id="screens"></div>
      </div></div>`;
    screensMenu(route);
  }
  function ticker() {
    const items = [`<span><b>${esc(L(G.gov.tozeur)).toUpperCase()}</b>CEI 2* 120 ${t('km')} · ${t('loop')} 3</span>`,
      ...G.live.slice(0, 6).map(r => `<span><b>${r.pos}</b>${esc(horseName(r.horse))} <em><bdi dir="ltr">#${r.bib}</bdi> · ${r.gap ? `<bdi dir="ltr">${r.gap}</bdi>` : t('leader')}</em></span>`),
      `<span><b>VG2</b><bdi dir="ltr">#25</bdi> ${esc(horseName('nasim'))} <em>${tr('failed to qualify, gait', 'éliminé, allures', 'غير مؤهَّل، مشية غير منتظمة')}</em></span>`,
      ...G.events.slice(1, 3).map(e => `<span><b>${tr('NEXT', 'À VENIR', 'القادم')}</b>${esc(L(e.name))} <em>${fmt.day(e.date)} ${fmt.date(e.date, { day: 'numeric', month: 'short' })} · ${e.time}</em></span>`)].join('');
    $('#tk').innerHTML = items + items;
    $('#tklv').innerHTML = `<i></i>${t('LIVE')}`;
    $('#ticker').setAttribute('aria-label', tr('Live ticker', 'Bandeau en direct', 'شريط مباشر'));
  }

  /* ---- views: render into any root; phone frames are roots too ---- */
  let painting = false; /* replacing a focused field fires blur/change mid-render: ignore re-entry */
  function paint(root, name, ctx = {}) {
    const v = V[name]; if (!v || painting) return;
    painting = true; try { root.innerHTML = `<div class="view" data-root="${name}"${ctx.phone ? ' data-phone' : ''}>${v.html(ctx)}</div>`;
    } finally { painting = false; }
    const el = root.firstElementChild; el._ctx = ctx;
    requestAnimationFrame(() => v.mount && v.mount(el, ctx));
  }
  /* timers may hold a view that has since been re-rendered: fall back to the live one of the same name */
  const repaint = el => { let root = el.closest('[data-root]'); if (!root) return; if (!root.isConnected) root = $(`[data-root="${root.dataset.root}"]${root._ctx && root._ctx.phone ? '[data-phone]' : ':not([data-phone])'}`); if (root) paint(root.parentElement, root.dataset.root, root._ctx); };
  const repaintAll = () => $$('[data-root]').forEach(r => paint(r.parentElement, r.dataset.root, r._ctx));

  /* ---- screens list (for review) ---- */
  const ROUTES = () => [
    [tr('Start', 'Démarrage', 'البداية'), [['splash', tr('Splash', 'Écran d’accueil animé', 'شاشة البداية')], ['signin', tr('Sign in / sign up', 'Connexion / inscription', 'الدخول / التسجيل')]]],
    [t('events'), [['home', t('home')], ['calendar', tr('Calendar', 'Calendrier', 'الرزنامة')], ['event', tr('Live endurance', 'Endurance en direct', 'القدرة والتحمّل مباشرة')], ['jumping', L(G.disc.sj)], ['racing', L(G.disc.race)]]],
    [tr('Riders and horses', 'Cavaliers et chevaux', 'الفرسان والخيول'), [['riders', t('riders')], ['rider', tr('Rider profile', 'Fiche cavalier', 'ملف الفارس')], ['horses', t('horses')], ['horse', tr('Horse profile', 'Fiche cheval', 'ملف الحصان')]]],
    [t('market'), [['market', tr('Listings', 'Annonces', 'العروض')], ['listing', tr('Listing', 'Annonce', 'العرض')], ['sell', tr('Sell a horse', 'Vendre un cheval', 'بيع حصان')], ['chat', tr('Chat', 'Messages', 'المحادثات')]]],
    [tr('You', 'Vous', 'أنت'), [['profile', tr('Profile and settings', 'Profil et réglages', 'الملف والإعدادات')]]],
    [tr('Design', 'Design', 'التصميم'), [['brand', tr('Logo options', 'Pistes de logo', 'خيارات الشعار')], ['mobile', tr('Mobile views', 'Vues mobiles', 'واجهات الهاتف')]]],
  ];
  function screensMenu(route) {
    const box = $('#screens'); if (!box) return;
    const flat = ROUTES().flatMap(g => g[1]), i = flat.findIndex(r => r[0] === route);
    box.innerHTML = `<button class="ib" data-act="menu" aria-expanded="false" aria-controls="smenu" aria-label="${esc(t('screens'))} ${i + 1} / ${flat.length}" title="${esc(t('screens'))}">${ic('grid')}<span>${t('screens')} <em>${i + 1}/${flat.length}</em></span></button>
      <div class="menu" id="smenu">${ROUTES().map(([g, rs]) => `<small>${esc(g)}</small>${rs.map(([h, n]) => `<a href="#${h}" ${h === route ? 'aria-current="page"' : ''}>${esc(n)}</a>`).join('')}`).join('')}</div>`;
  }

  /* ---- splash: the horse draws itself, then gallops (the one authored motion moment) ---- */
  let spI, spTimer, spT;
  function splash(auto) {
    const sp = $('#splash'), st = $('#spStage'), p = $('#spHorse'), svg = $('#spSvg'), wv = $('#spWeave');
    $('#spName').innerHTML = lockup('word', 72);
    $('#spTag').textContent = tr('Tunisia’s equestrian events, live', 'Les sports équestres tunisiens, en direct', 'الفروسية التونسية، مباشرة');
    $('#spSkip').textContent = tr('Skip intro', 'Passer l’intro', 'تخطَّ المقدّمة');
    sp.classList.add('on'); st.classList.remove('sp-run');
    svg.setAttribute('viewBox', `-10 -10 ${GALOP.w + 20} ${GALOP.h + 14}`);
    p.setAttribute('d', GALOP.frames[0]);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, len = p.getTotalLength();
    clearInterval(spI); clearTimeout(spTimer); clearTimeout(spT);
    p.style.transition = 'none'; p.style.strokeDasharray = len; p.style.strokeDashoffset = reduce ? 0 : len; p.getBoundingClientRect();
    if (!reduce) { p.style.transition = 'stroke-dashoffset 1.5s cubic-bezier(.33,1,.68,1)'; p.style.strokeDashoffset = 0; }
    /* timers + a CSS transition, not rAF, so the intro finishes even when frames are throttled */
    spT = setTimeout(() => {
      p.style.transition = 'none'; p.style.strokeDasharray = 'none'; st.classList.add('sp-run'); const t1 = performance.now();
      if (!reduce) spI = setInterval(() => { const e = performance.now() - t1; p.setAttribute('d', GALOP.frames[Math.floor(e / 62) % GALOP.frames.length]); wv.setAttribute('x', (rtl() ? 1 : -1) * (e * .22 % 32)); }, 62);
    }, reduce ? 0 : 1500);
    if (auto) spTimer = setTimeout(() => leave('home'), 4200);
    $('#spSkip').focus({ preventScroll: true });
  }
  function leave(to) { clearInterval(spI); clearTimeout(spTimer); clearTimeout(spT); $('#splash').classList.remove('on'); if (to) location.hash = to; }

  /* ---- router ---- */
  let current = '';
  function route() {
    const h = location.hash.slice(1) || 'home', name = V[h] || h === 'splash' ? h : 'home';
    $('#screens')?.classList.remove('open');
    if (name === 'splash') { screensMenu('splash'); splash(false); return; }
    leave();
    current = name;
    document.title = `Galopia · ${V[name].title()}`;
    header(name);
    paint($('#main'), name, {});
    scrollTo(0, 0);
  }
  function applyLang() {
    const de = document.documentElement;
    de.lang = S.lang; de.dir = rtl() ? 'rtl' : 'ltr';
    ticker(); header(current); repaintAll();
    if (current) document.title = `Galopia · ${V[current].title()}`;
  }
  function applyTheme() { document.documentElement.dataset.theme = S.theme; $('meta[name=theme-color]').content = S.theme === 'dark' ? '#0D0E18' : '#F5F0E6'; }

  /* ---- delegated actions ---- */
  const A = {
    lang: el => { S.lang = el.dataset.lang; store.set('lang', S.lang); applyLang(); toast(tr('Language: English', 'Langue : français', 'اللغة: العربية')); },
    theme: el => { S.theme = el.dataset.to || (S.theme === 'dark' ? 'light' : 'dark'); store.set('theme', S.theme); applyTheme(); header(current); requestAnimationFrame(() => { $$('[data-root]').forEach(r => V[r.dataset.root].mount?.(r, r._ctx)); }); if (current === 'profile') repaintAll(); },
    menu: () => { const m = $('#screens'); if (!m) return; m.classList.toggle('open'); $('[data-act=menu]', m).setAttribute('aria-expanded', m.classList.contains('open')); },
    follow: el => {
      const set = S[el.dataset.set], id = el.dataset.id, on = !set.has(id); on ? set.add(id) : set.delete(id); persist();
      $$(`[data-act=follow][data-set="${el.dataset.set}"][data-id="${id}"]`).forEach(b => { b.setAttribute('aria-pressed', on); const sp = $('span', b); if (sp) sp.textContent = on ? b.dataset.on : b.dataset.off; });
    },
    pick: el => { S.sel = +el.dataset.bib; $$('[data-root=event]').forEach(repaintKeepScroll); $$('[data-root=home]').forEach(r => carpets(r)); },
    go: el => { const k = el.dataset.k, v = el.dataset.v; S[k] = v; if (location.hash === '#' + el.dataset.to) route(); else location.hash = el.dataset.to; },
  };
  function repaintKeepScroll(r) { const sc = r.closest('.scr') || document.scrollingElement, y = sc.scrollTop; repaint(r); requestAnimationFrame(() => requestAnimationFrame(() => { sc.scrollTop = y; })); }
  const viewAct = (el, e) => { const root = el.closest('[data-root]'); const v = root && V[root.dataset.root]; const f = v && v.act && v.act[el.dataset.act]; if (f) { if (el.tagName === 'A') e.preventDefault(); f(el, root, e); return true; } return false; };
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    const sm = $('#screens'); if (sm && !sm.contains(e.target)) sm.classList.remove('open');
    if (!el || el.tagName === 'FORM') return;
    if (el.dataset.act === 'go') { e.preventDefault(); A.go(el); return; }
    if (viewAct(el, e)) return;
    if (A[el.dataset.act]) { if (el.tagName === 'A' && el.dataset.act !== 'go') e.preventDefault(); A[el.dataset.act](el, e); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { $('#screens')?.classList.remove('open'); if ($('#splash').classList.contains('on')) leave('home'); }
    if (e.key === 'Enter' && e.target.matches('tr[data-act],[data-act][tabindex]')) e.target.click();
  });
  document.addEventListener('submit', e => {
    const f = e.target; e.preventDefault();
    if (f.dataset.act === 'search') { const q = $('input', f).value.trim(); S.q = q; S.horseQ = q; if (location.hash === '#horses') route(); else location.hash = 'horses'; return; }
    viewAct(f, e);
  });
  ['input', 'change'].forEach(ev => document.addEventListener(ev, e => {
    const el = e.target.closest('[data-in]'); if (!el || !el.isConnected || painting || (el.tagName === 'SELECT' && e.type === 'input')) return; const root = el.closest('[data-root]'); const v = root && V[root.dataset.root];
    v && v.input && v.input[el.dataset.in] && v.input[el.dataset.in](el, root, e);
  }));

  /* ---- live tick: clock every second; positions every 10 s ---- */
  let since = 3;
  setInterval(() => {
    $$('[data-clock]').forEach(c => c.textContent = G.clock());
    since = since >= 9 ? 0 : since + 1; $$('[data-ago]').forEach(a => a.textContent = ago(since));
    if (!since) { $$('[data-km]').forEach(td => { const r = G.live.find(x => x.bib === +td.dataset.km); td.textContent = fmt.n(G.kmNow(r), 1); }); carpets(); $$('[data-root]').forEach(r => V[r.dataset.root].tick?.(r)); }
  }, 1000);
  let rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => $$('[data-root]').forEach(r => V[r.dataset.root].mount?.(r, r._ctx)), 60); }).observe(document.body);

  function boot() {
    applyTheme();
    const de = document.documentElement; de.lang = S.lang; de.dir = rtl() ? 'rtl' : 'ltr';
    $('#spSkip').addEventListener('click', () => leave('home'));
    ticker();
    addEventListener('hashchange', route);
    if (!location.hash) { route(); splash(true); } else route();
  }

  return { $, $$, esc, rtl, toast, ic, tri, google, apple, horse, weaveBand, plateBg, medal, MARK, LOGO_KINDS, lockup, appIcon, discTag, hrClass, hrFill, hrLegend, horseName, riderName, ini, followBtn, ago, eventById, carpet, carpets, chartX, paint, repaint, repaintKeepScroll, persist, boot, refreshHeader: () => header(current), get since() { return since; }, route };
})();
