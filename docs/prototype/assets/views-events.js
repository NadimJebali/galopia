/* Event views: home, calendar, live endurance, show jumping, racing */
(() => {
  const { S, tr, t, L, fmt } = I18N;
  const { $, $$, esc, ic, tri, horse, discTag, hrClass, hrFill, hrLegend, horseName, riderName, followBtn, ago, carpets, chartX, rtl, toast, repaint, repaintKeepScroll } = UI;
  const LIVE = G.events[0];
  const evDate = e => `${fmt.day(e.date)} ${fmt.date(e.date, { day: 'numeric', month: 'short' })}`;
  const where = e => `${L(e.venue)}${tr(', ', ', ', '، ')}${L(G.gov[e.gov])}`;
  const mv = r => { if (typeof r.pos !== 'number' || r.was === r.pos) return ''; const up = r.was > r.pos, n = Math.abs(r.was - r.pos);
    return `<span class="mv ${up ? 'up' : 'dn'}" title="${esc(up ? tr(`Up ${n} since VG1`, `Gagne ${n} place depuis VG1`, `تقدّم ${n} منذ VG1`) : tr(`Down ${n} since VG1`, `Perd ${n} place depuis VG1`, `تراجع ${n} منذ VG1`))}">${tri(up)}${n}<span class="vh">${up ? tr('up', 'gagne', 'تقدّم') : tr('down', 'perd', 'تراجع')}</span></span>`; };
  const gapCell = r => r.state === 'hold' ? `<span class="flag hold">${t('hold')}</span>` : r.state === 'out' ? `<span class="flag out">${t('ftq')}</span>` : `<span class="gap">${r.gap ? `<bdi dir="ltr">${r.gap}</bdi>` : t('leader')}</span>`;
  const liveHead = (h1tag = 'h1') => `<div class="stage-h"><div><span class="chip live"><i></i>${t('live')}</span>
      <${h1tag}>${esc(L(LIVE.name))}</${h1tag}>
      <div class="meta"><span>${esc(L(G.disc.end))} · CEI 2*</span><span>${esc(L(LIVE.detail))}</span><span>${esc(where(LIVE))}</span><span>${tr('Start', 'Départ', 'الانطلاق')} 07:00</span></div></div>
    <div class="clk"><small>${t('timeOfDay')}</small><strong data-clock>${G.clock()}</strong></div></div>`;
  const carpetSvg = () => `<svg class="carpet" data-carpet height="236" role="img" aria-label="${esc(tr('Rider positions along the 120 km course; the woven band shows how far the leader has ridden', 'Positions des cavaliers sur le parcours de 120 km ; la bande tissée montre la progression du leader', 'مواقع الفرسان على مسلك 120 كم؛ يُظهر الشريط المنسوج المسافة التي قطعها المتصدّر'))}"></svg>`;

  /* ================= HOME ================= */
  const schedHtml = () => {
    const list = G.events.filter(e => !S.homeDisc || S.homeDisc === 'all' || e.disc === S.homeDisc).slice(0, 7);
    return list.length ? list.map(e => `<a class="ev ${e.status === 'live' ? 'live' : ''}" href="#${e.href}">
      <div class="d"><b>${fmt.dnum(e.date)}</b><span>${esc(fmt.day(e.date))} ${esc(fmt.mon(e.date))} · ${e.time}</span></div><h3>${esc(L(e.name))}</h3><p>${esc(L(e.level))} · ${esc(L(e.detail))}</p><p>${esc(where(e))}</p>
      <div class="k">${discTag(e.disc)}${e.status === 'live' ? `<span class="chip live"><i></i>${t('live')}</span>` : `<span class="muted">${e.entries} ${t('entered')}</span>`}</div></a>`).join('')
      : `<div class="empty">${tr('No events of this kind in the next weeks.', 'Aucune épreuve de ce type dans les prochaines semaines.', 'لا توجد تظاهرات من هذا النوع في الأسابيع القادمة.')}</div>`;
  };
  V.home = {
    title: () => t('home'),
    html: () => {
      const f = G.field, flw = [...S.follows].filter(id => G.horses[id]).slice(0, 3);
      return `<div class="wrap">
      <div class="wall">
        <section class="panel stage" aria-label="${esc(tr('Live now', 'En direct', 'مباشر الآن'))}">
          ${liveHead()}
          <div class="figs">
            <div><small>${t('leader')}</small><strong class="s"><bdi dir="ltr">#14</bdi> ${esc(horseName('rih'))}</strong></div>
            <div><small>${tr('Leader’s average', 'Moyenne du leader', 'معدّل المتصدّر')}</small><strong>${fmt.n(18.9, 1)} ${t('kmh')}</strong></div>
            <div><small>${tr('Riding · hold · out', 'En course · arrêt · éliminés', 'في السباق · توقّف · خارج')}</small><strong>${f.riding} · ${f.hold} · <span class="r">${f.out}</span></strong></div>
            <div><small>${tr('Next vet gate', 'Prochain contrôle', 'البوابة البيطرية التالية')}</small><strong>VG3 · 100 ${t('km')}</strong></div>
          </div>
          ${carpetSvg()}
          <div class="cta"><a class="btn red" href="#event">${tr('Open live timing', 'Ouvrir le chronométrage', 'افتح التوقيت المباشر')}${ic('arrow')}</a>${followBtn('followEvents', 'tozeur', [t('followEvent'), t('following')])}<p>${t('updated')} <b data-ago>${ago(UI.since)}</b> ${tr('from vet gates and checkpoints', 'depuis les contrôles et points de passage', 'من البوابات البيطرية ونقاط المراقبة')}</p></div>
        </section>
        <section class="panel guard" aria-label="${esc(tr('Timing', 'Chronométrage', 'التوقيت'))}">
          <div class="ph"><h2>${tr('Timing', 'Chronométrage', 'التوقيت')}</h2><a class="lnk" href="#event">${tr('Full table', 'Tableau complet', 'الجدول الكامل')}${ic('arrow')}</a></div>
          <table><caption class="vh">${tr('Live timing, top eight', 'Chronométrage, huit premiers', 'التوقيت المباشر، الثمانية الأوائل')}</caption><thead><tr><th>${t('pos')}</th><th>${t('horseRider')}</th><th class="num">${t('km')}</th><th class="num">${t('gateHr')}</th><th class="num">${t('gap')}</th></tr></thead>
          <tbody>${G.live.map(r => `<tr class="${r.pos === 1 ? 'lead' : ''} ${r.state === 'out' ? 'out' : ''}"><td class="p">${r.pos}${mv(r)}</td><td class="nm"><a href="#horse" data-act="go" data-to="horse" data-k="horse" data-v="${r.horse}"><b><span class="bib" style="background:${r.stable}">${r.bib}</span>${esc(horseName(r.horse))}</b></a></td><td class="num cond" data-km="${r.bib}">${fmt.n(G.kmNow(r), 1)}</td><td class="num">${r.hr ? `<span class="hrc ${hrClass(r.hr)}">${r.hr}</span>` : '—'}</td><td class="num">${gapCell(r)}</td></tr>`).join('')}</tbody></table>
          ${hrLegend(false)}
        </section>
      </div>
      <section class="sec"><div class="panel">
        <div class="ph"><div><h2>${tr('Coming up', 'À venir', 'قريبًا')}</h2><p>${tr('Federation calendar, next five weeks', 'Calendrier fédéral, cinq prochaines semaines', 'رزنامة الجامعة، الأسابيع الخمسة القادمة')}</p></div>
          <div class="filters" role="group" aria-label="${esc(t('discipline'))}">${['all', 'end', 'sj', 'race'].map(d => `<button class="fbtn" data-act="disc" data-d="${d}" aria-pressed="${(S.homeDisc || 'all') === d}">${d === 'all' ? t('all') : esc(L(G.disc[d]))}</button>`).join('')}<a class="fbtn" href="#calendar">${ic('cal')}${tr('Calendar', 'Calendrier', 'الرزنامة')}</a></div></div>
        <div class="sched" data-sched>${schedHtml()}</div>
      </div></section>
      <div class="duo">
        <section class="panel"><div class="ph"><h2>${t('following')}</h2><a class="lnk" href="#profile">${tr('Manage', 'Gérer', 'إدارة')}${ic('arrow')}</a></div>
          ${flw.length ? `<div class="flw">${flw.map(id => { const h = G.horses[id], r = G.live.find(x => x.horse === id);
            return `<a href="#horse" data-act="go" data-to="horse" data-k="horse" data-v="${id}">${horse(h.f, 9)}<div><b>${esc(L(h.name))}</b><span>${r ? `<span class="lvt">${t('live')}</span> · ${fmt.ord(r.pos)} · ${r.gap || t('leader')}` : `${tr('Next', 'Prochain', 'القادم')}: ${esc(L(G.events[5].name))}`}</span></div></a>`; }).join('')}</div>`
            : `<div class="empty"><b>${tr('You’re not following any horses yet', 'Vous ne suivez encore aucun cheval', 'لا تتابع أي حصان بعد')}</b>${tr('Follow a horse to see it here when it rides.', 'Suivez un cheval pour le voir ici quand il court.', 'تابع حصانًا لتراه هنا عندما يشارك.')}<a class="btn out sm" href="#horses">${t('horses')}</a></div>`}
        </section>
        <section class="panel"><div class="ph"><h2>${t('market')}</h2><a class="lnk" href="#market">${t('seeAll')}${ic('arrow')}</a></div>
          <div class="mini-list">${G.listings.slice(0, 3).map(l => { const h = l.h ? G.horses[l.h] : l;
            return `<a href="#listing" data-act="go" data-to="listing" data-k="listing" data-v="${l.id}"><span class="thumb" style="${UI.plateBg(G.riders[h.rider]?.c || '#4656B0')}">${horse(h.f, 9)}</span><div><b>${esc(L(h.name))}</b><span>${esc(L(G.breed[h.breed]))} · ${fmt.age(h.born)} ${t('years')} · ${esc(L(G.gov[h.gov]))}</span></div><span class="price">${fmt.tnd(l.price)}</span></a>`; }).join('')}</div>
        </section>
      </div>
      <section class="sec"><div class="panel"><div class="ph"><h2>${tr('Latest results', 'Derniers résultats', 'آخر النتائج')}</h2><a class="lnk" href="#calendar" data-act="go" data-to="calendar" data-k="calTab" data-v="res">${tr('All results', 'Tous les résultats', 'كل النتائج')}${ic('arrow')}</a></div>
        <div class="results-row">${G.results.map(e => `<a href="#${e.href}">${discTag(e.disc)}<h3>${esc(L(e.name))}</h3><p>${esc(L(e.level))} · ${esc(fmt.date(e.date))}</p><div class="win">${UI.medal(.7)}${esc(L(e.winner))}</div></a>`).join('')}</div>
      </div></section>
      <p class="foot">${t('sample')}</p></div>`;
    },
    mount: root => carpets(root),
    act: { disc: (el, root) => { S.homeDisc = el.dataset.d; $$('[data-act=disc]', root).forEach(b => b.setAttribute('aria-pressed', b === el)); $('[data-sched]', root).innerHTML = schedHtml(); } },
  };

  /* ================= LIVE ENDURANCE ================= */
  const breedOf = r => L(G.breed[G.horses[r.horse].breed]);
  function board() {
    return G.live.map(r => `<tr class="click ${r.pos === 1 ? 'lead' : ''} ${r.state === 'out' ? 'out' : ''} ${r.bib === S.sel ? 'sel' : ''}" data-act="pick" data-bib="${r.bib}" tabindex="0" aria-selected="${r.bib === S.sel}">
      <td class="p">${r.pos}${mv(r)}</td><td><span class="bib" style="background:${r.stable}">${r.bib}</span></td>
      <td class="nm"><b>${esc(horseName(r.horse))}</b><span>${esc(riderName(r.rider))}${r.note === 'hold' ? ` · ${tr('in hold at VG2, out 12:44', 'en arrêt à VG2, sortie 12:44', 'في التوقّف عند VG2، الخروج 12:44')}` : r.note === 'ftq' ? ` · ${tr('failed to qualify at VG2, irregular gait', 'éliminé à VG2, allures irrégulières', 'غير مؤهَّل عند VG2، مشية غير منتظمة')}` : ''}</span></td>
      ${[0, 1].map(i => { const d = r.hrs[i]; return d ? `<td class="num"><span class="hrc ${hrClass(d[1])}">${d[1]}</span><br><span class="muted" style="font-size:12.5px">${d[2]}</span></td>` : `<td class="num">${r.state === 'out' ? `<span class="flag out">${t('ftq')}</span>` : '—'}</td>`; }).join('')}
      <td class="num cond" data-km="${r.bib}">${fmt.n(G.kmNow(r), 1)}</td><td class="num cond hide-s">${fmt.n(r.spd, 1)}</td><td class="num">${gapCell(r)}</td></tr>`).join('');
  }
  function sidePanel() {
    const r = G.live.find(x => x.bib === S.sel);
    return `<h2>${esc(horseName(r.horse))}</h2><p class="sub"><bdi dir="ltr">#${r.bib}</bdi> · ${esc(riderName(r.rider))} · <a class="lnk" href="#horse" data-act="go" data-to="horse" data-k="horse" data-v="${r.horse}">${tr('Horse record', 'Fiche du cheval', 'سجلّ الحصان')}</a></p>
      <svg data-rpc role="img" aria-label="${esc(tr('Heart rate on arrival and at presentation, at each vet gate', 'Fréquence cardiaque à l’arrivée et à la présentation, à chaque contrôle', 'النبض عند الوصول وعند التقديم في كل بوابة بيطرية'))}"></svg>
      <div class="gl">${G.course.gates.slice(0, 3).map((g, i) => { const d = r.hrs[i]; return `<div><small>${g.id}</small><strong class="${d ? hrClass(d[1]) : ''}">${d ? d[1] : r.state === 'out' && i === r.hrs.length ? t('ftq') : '—'}</strong><em>${d ? `${tr('recovered', 'récupéré en', 'تعافى في')} ${d[2]}` : r.state === 'out' ? tr('not reached', 'non atteint', 'لم يصل') : `${tr('ETA', 'Arrivée prévue', 'الوصول المتوقّع')} 13:40`}</em></div>`; }).join('')}</div>`;
  }
  function rpChart(s) {
    const r = G.live.find(x => x.bib === S.sel), W = s.clientWidth || 300, Hh = 170, b = 22, tp = 14, { X, A, l } = chartX(W, 30, 0), lft = 30;
    const y = v => tp + (75 - v) / 35 * (Hh - tp - b), x = i => lft + (i + .5) * (W - lft) / 3;
    let o = [40, 50, 60, 70].map(v => `<line x1="${X(lft)}" x2="${X(W)}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--line-2)"/><text class="t3" x="${X(lft - 6)}" y="${y(v) + 4}" text-anchor="${A('end')}" style="font:11px var(--ui)">${v}</text>`).join('');
    o += `<line x1="${X(lft)}" x2="${X(W)}" y1="${y(64)}" y2="${y(64)}" style="stroke:var(--red-t)" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${X(W)}" y="${y(64) - 5}" text-anchor="${A('end')}" style="font:600 11px var(--ui);fill:var(--red-t)">${tr('64 limit', 'limite 64', 'الحدّ 64')}</text>`;
    G.course.gates.slice(0, 3).forEach((g, i) => { const d = r.hrs[i], cx = X(x(i));
      o += `<text class="t2" x="${cx}" y="${Hh - 4}" text-anchor="middle" style="font:600 12px var(--cond)">${g.id}</text>`;
      if (!d) return;
      o += `<line x1="${cx}" x2="${cx}" y1="${y(d[0])}" y2="${y(d[1])}" stroke="#4656B0" stroke-width="3"/><circle cx="${cx}" cy="${y(d[0])}" r="5" style="fill:var(--bg);stroke:var(--indigo-t)" stroke-width="2"/><circle cx="${cx}" cy="${y(d[1])}" r="6" style="fill:${hrFill(d[1])}"/>
        <text class="t3" x="${rtl() ? cx + 10 : cx - 10}" y="${y(d[0]) + 4}" text-anchor="${rtl() ? 'start' : 'end'}" style="font:12px var(--ui);paint-order:stroke;stroke:var(--panel);stroke-width:5px;stroke-linejoin:round">${tr('arrived', 'arrivée', 'عند الوصول')} ${d[0]}</text><text class="t1" x="${rtl() ? cx - 11 : cx + 11}" y="${y(d[1]) + 5}" text-anchor="${A('start')}" style="font:700 15px var(--cond)">${d[1]}</text>`;
    });
    void l; s.innerHTML = o;
  }
  /* course map: geography, so it never mirrors */
  const loops = ['M250 170 C180 120 90 90 70 140 C50 190 120 230 170 215 C210 205 235 190 250 170', 'M250 170 C280 200 300 260 260 300 C220 335 160 310 175 265 C185 235 225 200 250 170', 'M250 170 C300 140 380 150 420 200 C450 240 420 285 370 275 C320 265 290 210 250 170', 'M250 170 C270 130 320 100 350 115 C375 130 330 165 250 170'];
  const fan = (p, fs, rad) => { const Lt = p.getTotalLength(), placed = []; return fs.map(f => { const a = p.getPointAtLength(f * Lt), b2 = p.getPointAtLength(Math.min(Lt, f * Lt + 2)); let nx = -(b2.y - a.y), ny = b2.x - a.x; const n = Math.hypot(nx, ny) || 1; nx /= n; ny /= n; let k = 0, x = a.x, y = a.y; while (placed.some(q => Math.hypot(q.x - x, q.y - y) < rad * 2.1) && k < 12) { k++; const sh = Math.ceil(k / 2) * (k % 2 ? 1 : -1) * rad * 2.2; x = a.x + nx * sh; y = a.y + ny * sh; } placed.push({ x, y }); return { x, y, ax: a.x, ay: a.y }; }); };
  function gmap(box) {
    if (!box) return;
    box.innerHTML = `<svg viewBox="40 70 440 280" role="img" aria-label="${esc(tr('Course map with rider positions on loop 3', 'Carte du parcours avec les positions sur la boucle 3', 'خريطة المسلك مع مواقع الفرسان في الحلقة 3'))}" direction="ltr"><rect x="40" y="70" width="440" height="280" style="fill:var(--map)"/>
      <path d="M300 300 C380 270 520 262 600 280 L600 370 L285 370 C280 340 285 315 300 300Z" style="fill:var(--land)"/>
      <text x="380" y="330" style="font:600 12px var(--cond);fill:var(--ink-3);letter-spacing:.04em">${esc(tr('CHOTT EL DJERID', 'CHOTT EL-DJÉRID', 'شط الجريد'))}</text>
      ${loops.map((d, i) => `<path d="${d}" fill="none" style="stroke:${i === 2 ? '#E2A72E' : 'var(--indigo)'}" stroke-width="${i === 2 ? 3 : 1.6}" ${i === 3 ? 'stroke-dasharray="4 5"' : ''} ${i === 2 ? 'data-l3' : ''}/>`).join('')}
      <g transform="translate(250 170)"><rect x="-8" y="-8" width="16" height="16" style="fill:var(--bg)" stroke="#E2A72E" stroke-width="2" transform="rotate(45)"/></g>
      <text x="190" y="160" style="font:600 12px var(--ui);fill:var(--ink-2)">${esc(L(G.gov.tozeur))}</text><g data-gr></g></svg>`;
    const p = $('[data-l3]', box);
    const rs = G.live.filter(r => r.state === 'riding'), pos = fan(p, rs.map(r => { const km = S.gps !== false ? G.kmNow(r) : 70 + Math.floor((G.kmNow(r) - 70) / 5) * 5; return Math.min(1, (km - 70) / 30); }), 9.5);
    $('[data-gr]', box).innerHTML = rs.map((r, i) => { const pt = pos[i];
      return `<line x1="${pt.ax}" y1="${pt.ay}" x2="${pt.x}" y2="${pt.y}" stroke="#E2A72E" stroke-width="1" opacity=".7"/><g transform="translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})" data-act="pick" data-bib="${r.bib}" style="cursor:pointer"><circle r="9" fill="${r.stable}" stroke="${r.bib === S.sel ? '#E2A72E' : '#0D0E18'}" stroke-width="2"/><text text-anchor="middle" dominant-baseline="central" style="font:700 10px 'Saira Condensed';fill:#fff">${r.bib}</text></g>`; }).reverse().join('');
  }
  V.event = {
    title: () => L(LIVE.name),
    html: () => {
      const tab = S.evTab || 'live'; let cum = 0;
      return `<div class="wrap">
      <div class="ehead"><nav class="crumb" aria-label="${esc(tr('Breadcrumb', 'Fil d’Ariane', 'مسار التنقّل'))}"><a href="#calendar">${t('events')}</a><span aria-hidden="true">/</span><span>${esc(L(G.disc.end))}</span></nav>${liveHead()}</div>
      <div class="panel stage" style="margin-top:14px">${carpetSvg()}</div>
      <div class="tabs" role="tablist" aria-label="${esc(tr('Event sections', 'Sections de l’épreuve', 'أقسام التظاهرة'))}">
        ${[['live', tr('Live timing', 'Chronométrage', 'التوقيت المباشر')], ['entries', `${tr('Entries', 'Engagés', 'المشاركون')} · 24`], ['course', tr('Course', 'Parcours', 'المسلك')]].map(([k, n]) => `<button role="tab" data-act="tab" data-tab="${k}" aria-selected="${tab === k}">${n}</button>`).join('')}
        <span class="upd">${t('updated')} <b data-ago>${ago(UI.since)}</b></span>
      </div>
      <div class="egrid">
        <div>
          ${tab === 'live' ? `<div class="panel guard"><div class="ph"><h2>${tr('Live timing', 'Chronométrage', 'التوقيت المباشر')}</h2><p>${tr('Select a rider to see their vet gates', 'Choisissez un cavalier pour voir ses contrôles', 'اختر فارسًا لترى نتائج بواباته البيطرية')}</p></div><div class="tscroll"><table><caption class="vh">${tr('Live timing', 'Chronométrage', 'التوقيت المباشر')}</caption><thead><tr><th>${t('pos')}</th><th>${t('bib')}</th><th>${t('horseRider')}</th><th class="num">VG1 · 40</th><th class="num">VG2 · 70</th><th class="num">${t('km')}</th><th class="num hide-s">${t('avg')}</th><th class="num">${t('gap')}</th></tr></thead><tbody>${board()}</tbody></table></div>${hrLegend(true)}</div>` : ''}
          ${tab === 'entries' ? `<div class="panel tscroll"><table><thead><tr><th>${t('bib')}</th><th>${t('rider')}</th><th>${tr('Horse', 'Cheval', 'الحصان')}</th><th class="hide-s">${t('breed')}</th><th class="num">${t('age')}</th></tr></thead><tbody>${G.live.slice().sort((a, b) => a.bib - b.bib).map(r => `<tr><td><span class="bib" style="background:${r.stable}">${r.bib}</span></td><td>${esc(riderName(r.rider))}</td><td><a href="#horse" data-act="go" data-to="horse" data-k="horse" data-v="${r.horse}">${esc(horseName(r.horse))}</a></td><td class="hide-s">${esc(breedOf(r))}</td><td class="num">${fmt.age(G.horses[r.horse].born)}</td></tr>`).join('')}<tr><td colspan="5" class="muted">${tr('16 more entries', '16 autres engagés', '16 مشاركًا آخر')}</td></tr></tbody></table></div>` : ''}
          ${tab === 'course' ? `<div class="panel tscroll"><table><thead><tr><th>${t('loop')}</th><th class="num">${tr('Distance', 'Distance', 'المسافة')}</th><th class="num">${tr('Cumulative', 'Cumul', 'المجموع')}</th><th>${tr('Ends at', 'Se termine à', 'تنتهي عند')}</th><th class="num">${tr('Hold', 'Arrêt', 'التوقّف')}</th></tr></thead><tbody>${G.course.loops.map((d, i) => { cum += d; const g = G.course.gates[i]; return `<tr><td>${t('loop')} ${i + 1}</td><td class="num">${d} ${t('km')}</td><td class="num">${cum} ${t('km')}</td><td>${g.id === 'FIN' ? t('finish') : `${t('vetGate')} ${i + 1}`}</td><td class="num">${g.hold ? `${g.hold} ${tr('min', 'min', 'د')}` : '—'}</td></tr>`; }).join('')}</tbody></table><div class="legend"><span>${tr('Heart-rate limit 64 bpm, presented within 15 minutes of arrival', 'Limite de 64 bpm, présentation dans les 15 minutes après l’arrivée', 'حدّ النبض 64، والتقديم خلال 15 دقيقة من الوصول')}</span></div></div>` : ''}
        </div>
        <div class="side">
          <section class="panel rp" data-rp aria-live="polite">${sidePanel()}</section>
          <section class="panel gmap"><div class="ph"><h2>${tr('Map', 'Carte', 'الخريطة')}</h2><button class="sw" role="switch" data-act="gps" aria-checked="${S.gps !== false}"><i></i>${S.gps !== false ? tr('GPS live · 18 of 19', 'GPS en direct · 18 sur 19', 'GPS مباشر · 18 من 19') : tr('GPS off · last checkpoint', 'GPS coupé · dernier point', 'GPS متوقّف · آخر نقطة')}</button></div><div data-gmap></div></section>
        </div>
      </div>
      <p class="foot">${t('sample')}</p></div>`;
    },
    mount: root => { carpets(root); const s = $('[data-rpc]', root); if (s) rpChart(s); gmap($('[data-gmap]', root)); },
    tick: root => gmap($('[data-gmap]', root)),
    act: {
      tab: (el, root) => { S.evTab = el.dataset.tab; repaintKeepScroll(root); },
      gps: (el, root) => { S.gps = S.gps === false; repaintKeepScroll(root); toast(S.gps ? tr('Showing live GPS positions', 'Positions GPS en direct', 'عرض مواقع GPS المباشرة') : tr('GPS off: positions from the last checkpoint', 'GPS coupé : positions au dernier point de passage', 'GPS متوقّف: المواقع من آخر نقطة مراقبة')); },
    },
  };

  /* ================= CALENDAR ================= */
  const monthsOf = list => [...new Set(list.map(e => e.date.slice(0, 7)))];
  function monthGrid(ym, list) {
    const [y, m] = ym.split('-').map(Number), first = new Date(y, m - 1, 1), days = new Date(y, m, 0).getDate(), lead = (first.getDay() + 6) % 7;
    const wk = [...Array(7)].map((_, i) => new Intl.DateTimeFormat(I18N.locale(), { weekday: 'narrow' }).format(new Date(2026, 10, 30 + i)));
    let o = wk.map(w => `<span class="dn" aria-hidden="true">${w}</span>`).join('') + '<span></span>'.repeat(lead);
    for (let d = 1; d <= days; d++) { const ds = `${ym}-${String(d).padStart(2, '0')}`, es = list.filter(e => e.date === ds);
      o += `<span class="dc ${es.length ? 'has' : ''} ${ds === G.today ? 'today' : ''}" ${es.length ? `title="${esc(es.map(e => L(e.name)).join(', '))}"` : 'aria-hidden="true"'}>${d}${es.length ? `<span class="pips">${es.map(e => `<i class="d-${e.disc}"></i>`).join('')}</span>` : ''}</span>`; }
    return `<div class="days">${o}</div>`;
  }
  const evRow = e => `<div class="erow ${e.status === 'live' ? 'live' : ''}">
    <div class="dt"><b>${fmt.dnum(e.date)}</b><span>${esc(fmt.day(e.date))} ${esc(fmt.mon(e.date))}</span></div>
    <div>${discTag(e.disc)}<h3><a class="stretch" href="#${e.href}">${esc(L(e.name))}</a></h3><p>${esc(L(e.level))} · ${esc(L(e.detail))}</p><p>${ic('pin', 'sm')} ${esc(where(e))} · ${e.time}</p></div>
    <div class="k">${e.status === 'live' ? `<span class="chip live"><i></i>${t('live')}</span>` : e.status === 'open' ? `<span class="chip gold">${tr('Start lists out', 'Ordres de départ publiés', 'قوائم الانطلاق منشورة')}</span>` : `<span class="chip">${t('open')}</span>`}<span>${e.entries} ${t('entered')}</span>
      <button class="fbtn" data-act="follow" data-set="followEvents" data-id="${e.id}" aria-pressed="${S.followEvents.has(e.id)}" data-on="${esc(t('following'))}" data-off="${esc(t('follow'))}">${ic('bell')}<span>${S.followEvents.has(e.id) ? t('following') : t('follow')}</span></button></div></div>`;
  V.calendar = {
    title: () => tr('Calendar', 'Calendrier', 'الرزنامة'),
    html: () => {
      const tab = S.calTab || 'up', disc = S.calDisc || 'all', gov = S.calGov || '', st = S.calSt || 'all';
      const match = e => (disc === 'all' || e.disc === disc) && (!gov || e.gov === gov) && (st === 'all' || (st === 'live' ? e.status === 'live' : st === 'mine' ? S.followEvents.has(e.id) : e.status !== 'live'));
      const list = (tab === 'up' ? G.events : G.results).filter(match);
      const govs = [...new Set([...G.events, ...G.results].map(e => e.gov))];
      return `<div class="wrap">
        <div class="pagehead"><div><h1>${tr('Season 2026–27', 'Saison 2026-2027', 'موسم 2026–2027')}</h1><p>${tr('The federation calendar for endurance, show jumping and racing across Tunisia.', 'Le calendrier fédéral : endurance, saut d’obstacles et courses dans toute la Tunisie.', 'رزنامة الجامعة للقدرة والتحمّل وقفز الحواجز والسباق في كامل تونس.')}</p></div>
          <div class="seg" role="group" aria-label="${esc(tr('Upcoming or results', 'À venir ou résultats', 'القادمة أو النتائج'))}"><button data-act="caltab" data-v="up" aria-pressed="${tab === 'up'}">${tr('Upcoming', 'À venir', 'القادمة')}</button><button data-act="caltab" data-v="res" aria-pressed="${tab === 'res'}">${tr('Results', 'Résultats', 'النتائج')}</button></div></div>
        <div class="cal">
          <aside class="panel rail" aria-label="${esc(tr('Filters', 'Filtres', 'عوامل التصفية'))}">
            <h2>${tr('Filters', 'Filtres', 'عوامل التصفية')}</h2>
            <fieldset><legend>${t('discipline')}</legend><div class="filters">${['all', 'end', 'sj', 'race'].map(d => `<button class="fbtn" data-act="calf" data-k="calDisc" data-v="${d}" aria-pressed="${disc === d}">${d === 'all' ? t('all') : `<span class="disc d-${d}"><i></i></span>${esc(L(G.disc[d]))}`}</button>`).join('')}</div></fieldset>
            <label class="field"><span>${t('region')}</span><span class="inp">${ic('pin')}<select data-in="gov"><option value="">${tr('All of Tunisia', 'Toute la Tunisie', 'كامل تونس')}</option>${govs.map(g => `<option value="${g}" ${gov === g ? 'selected' : ''}>${esc(L(G.gov[g]))}</option>`).join('')}</select></span></label>
            ${tab === 'up' ? `<fieldset><legend>${t('status')}</legend><div class="filters">${[['all', t('all')], ['live', t('live')], ['open', t('open')], ['mine', t('following')]].map(([k, n]) => `<button class="fbtn" data-act="calf" data-k="calSt" data-v="${k}" aria-pressed="${st === k}">${n}</button>`).join('')}</div></fieldset>` : ''}
            <button class="lnk" data-act="calclear">${ic('x')}${t('clear')}</button>
          </aside>
          <div>
            <p class="count" role="status">${tab === 'up' ? (list.length === 1 ? tr('1 event', '1 épreuve', 'تظاهرة واحدة') : tr(`${list.length} events`, `${list.length} épreuves`, `${list.length} تظاهرات`)) : tr(`${list.length} results`, `${list.length} résultats`, `${list.length} نتائج`)}</p>
            ${!list.length ? `<div class="panel empty"><b>${tr('No events match these filters', 'Aucune épreuve ne correspond', 'لا توجد تظاهرات تطابق عوامل التصفية')}</b>${tr('Try another governorate or discipline.', 'Essayez un autre gouvernorat ou une autre discipline.', 'جرّب ولاية أو اختصاصًا آخر.')}<button class="btn out sm" data-act="calclear">${t('clear')}</button></div>` : ''}
            ${tab === 'up' ? monthsOf(list).map(ym => { const ms = list.filter(e => e.date.startsWith(ym));
              return `<section class="panel guard month"><div class="ph mhead"><h2>${esc(fmt.month(ym + '-01'))}</h2><p>${tr(`${ms.length} events`, `${ms.length} épreuves`, `${ms.length} تظاهرات`)}</p></div>${monthGrid(ym, ms)}${ms.map(evRow).join('')}</section>`; }).join('')
            : list.length ? `<section class="panel guard"><div class="ph"><h2>${tr('Recent results', 'Résultats récents', 'النتائج الأخيرة')}</h2></div>${list.map(e => `<div class="erow"><div class="dt"><b>${fmt.dnum(e.date)}</b><span>${esc(fmt.mon(e.date))}</span></div><div>${discTag(e.disc)}<h3><a class="stretch" href="#${e.href}">${esc(L(e.name))}</a></h3><p>${esc(L(e.level))} · ${esc(where(e))}</p></div><div class="k"><span class="win">${UI.medal(.7)}${esc(L(e.winner))}</span><span>${tr('Full result', 'Résultat complet', 'النتيجة الكاملة')}</span></div></div>`).join('')}</section>` : ''}
          </div>
        </div>
        <p class="foot">${t('sample')}</p></div>`;
    },
    act: {
      caltab: (el, root) => { S.calTab = el.dataset.v; repaint(root); },
      calf: (el, root) => { S[el.dataset.k] = el.dataset.v; repaintKeepScroll(root); },
      calclear: (el, root) => { S.calDisc = 'all'; S.calGov = ''; S.calSt = 'all'; repaintKeepScroll(root); },
    },
    input: { gov: (el, root) => { S.calGov = el.value; repaintKeepScroll(root); } },
  };

  /* ================= SHOW JUMPING ================= */
  const SJ = G.sj, sjEv = UI.eventById(SJ.event), JO = ['1', '3', '4', '5', '8', '10', '12'];
  const sjRank = () => { const s = SJ.starters.slice(); const key = x => x.fj != null ? [0, x.fj, x.tj] : [1, x.f1, x.t1]; return s.sort((a, b) => { const ka = key(a), kb = key(b); return ka[0] - kb[0] || ka[1] - kb[1] || ka[2] - kb[2]; }); };
  const prize = [6000, 4000, 2800, 2000, 1500, 1200, 900, 700];
  const flt = (f, tm) => f == null ? '<span class="muted">—</span>' : `<span class="flt ${f === 0 ? 'z' : ''}">${f}</span> <span class="muted">· ${fmt.n(tm, 2)}</span>`;
  function arena(sel) {
    const k1 = sel.k.filter(x => !x.startsWith('j')), kj = sel.k.filter(x => x.startsWith('j')).map(x => x.slice(1));
    const showJ = S.sjPhase === 'jo' && sel.fj != null, knocked = showJ ? kj : k1, onCourse = showJ ? JO : SJ.fences.map(f => f.n);
    const fence = f => { const k = knocked.includes(f.n), on = onCourse.includes(f.n), w = 7, r = f.a * Math.PI / 180, dx = Math.cos(r) * w / 2, dy = Math.sin(r) * w / 2, nx = -Math.sin(r) * 1.4, ny = Math.cos(r) * 1.4;
      const bars = f.t === 'o' ? [[-1], [1]] : f.t === 't' ? [[-1.6], [0], [1.6]] : [[0]];
      return `<g opacity="${on ? 1 : .28}">${f.t === 'w' ? `<rect x="${f.x - 4}" y="${f.y - 2.2}" width="8" height="4.4" rx="1" fill="#4656B0" opacity=".5" transform="rotate(${f.a} ${f.x} ${f.y})"/>` : ''}${bars.map(([m]) => `<line class="fence ${k ? 'k' : ''}" x1="${f.x - dx + nx * m}" y1="${f.y - dy + ny * m}" x2="${f.x + dx + nx * m}" y2="${f.y + dy + ny * m}"/>`).join('')}
        <circle class="fnum ${k ? 'k' : ''}" cx="${f.x + nx * 3.4}" cy="${f.y + ny * 3.4}" r="2" stroke-width=".3"/><text class="ftx ${k ? 'k' : ''}" x="${f.x + nx * 3.4}" y="${f.y + ny * 3.4 + .9}" text-anchor="middle">${f.n}</text></g>`; };
    return `<svg viewBox="0 0 80 62" role="img" aria-label="${esc(tr(`Course plan, ${showJ ? 'jump-off' : 'round 1'}; fences knocked by the selected rider in red`, `Plan du parcours, ${showJ ? 'barrage' : 'manche 1'} ; fautes du cavalier choisi en rouge`, `مخطّط المسلك، ${showJ ? 'الحاجز الفاصل' : 'الجولة 1'}؛ الحواجز التي أسقطها الفارس المختار بالأحمر`))}" direction="ltr">
      <rect x=".5" y=".5" width="79" height="61" rx="2" style="fill:var(--map);stroke:var(--line)"/>
      <path d="${SJ.path}" fill="none" stroke="#E2A72E" stroke-width=".5" stroke-dasharray="1.4 1.2" opacity="${showJ ? .25 : .8}"/>
      ${SJ.fences.map(fence).join('')}
      <line x1="4" y1="54" x2="4" y2="59" stroke="#C8372D" stroke-width=".8"/><text class="t3" x="5.5" y="58.6" style="font:2px var(--ui)">${tr('Start', 'Départ', 'انطلاق')}</text>
      <line x1="26" y1="41.5" x2="26" y2="46.5" stroke="#C8372D" stroke-width=".8"/><text class="t3" x="27.5" y="46" style="font:2px var(--ui)">${t('finish')}</text></svg>`;
  }
  V.jumping = {
    title: () => L(sjEv.name),
    html: () => {
      const rank = sjRank(), sel = SJ.starters.find(s => s.o === S.sjSel) || SJ.starters[0], tab = S.sjTab || 'res';
      return `<div class="wrap">
      <div class="ehead"><nav class="crumb" aria-label="${esc(tr('Breadcrumb', 'Fil d’Ariane', 'مسار التنقّل'))}"><a href="#calendar">${t('events')}</a><span aria-hidden="true">/</span><span>${esc(L(G.disc.sj))}</span></nav>
        <div class="stage-h"><div><h1>${esc(L(sjEv.name))}</h1>
          <div class="meta"><span>${tr('Final result', 'Résultat final', 'النتيجة النهائية')}</span><span>${esc(L(G.disc.sj))} · CSN 3* · ${SJ.height}</span><span>${tr('13 fences · time allowed 82 s', '13 obstacles · temps accordé 82 s', '13 حاجزًا · الوقت المسموح 82 ث')}</span><span>${tr('Jump-off: 7 fences, 50 s', 'Barrage : 7 obstacles, 50 s', 'الحاجز الفاصل: 7 حواجز، 50 ث')}</span><span>${esc(where(sjEv))}</span><span>${esc(fmt.date(sjEv.date))}</span></div></div>
          <div class="clk"><small>${tr('Clear in round 1', 'Sans faute en manche 1', 'دون أخطاء في الجولة 1')}</small><strong>4 / 8</strong></div></div></div>
      <div class="tabs" role="tablist">${[['res', tr('Results', 'Classement', 'الترتيب')], ['order', tr('Start order', 'Ordre de départ', 'ترتيب الانطلاق')]].map(([k, n]) => `<button role="tab" data-act="sjtab" data-v="${k}" aria-selected="${tab === k}">${n}</button>`).join('')}</div>
      <div class="sjgrid">
        <section class="panel guard tscroll">
          <div class="ph"><h2>${tab === 'res' ? tr('Final standings', 'Classement final', 'الترتيب النهائي') : tr('Start order, round 1', 'Ordre de départ, manche 1', 'ترتيب الانطلاق، الجولة 1')}</h2><p>${tr('Faults · time in seconds', 'Points · temps en secondes', 'الأخطاء · الوقت بالثواني')}</p></div>
          <table><thead><tr>${tab === 'res' ? `<th>${t('pos')}</th>` : `<th>#</th>`}<th>${t('horseRider')}</th><th class="num">${tr('Round 1', 'Manche 1', 'الجولة 1')}</th><th class="num">${tr('Jump-off', 'Barrage', 'الفاصل')}</th>${tab === 'res' ? `<th class="num hide-s">${tr('Prize', 'Gains', 'الجائزة')}</th>` : ''}</tr></thead>
          <tbody>${(tab === 'res' ? rank : SJ.starters).map((s, i) => `<tr class="click ${s.o === sel.o ? 'sel' : ''} ${tab === 'res' && i === 0 ? 'lead' : ''}" data-act="sjpick" data-o="${s.o}" tabindex="0" aria-selected="${s.o === sel.o}">
            <td class="p">${tab === 'res' ? i + 1 : s.o}</td><td class="nm"><b>${esc(horseName(s.h))}</b><span>${esc(riderName(s.r))}</span></td>
            <td class="num">${flt(s.f1, s.t1)}${s.tf ? `<br><span class="muted" style="font-size:12px">${tr('incl. 1 time fault', 'dont 1 pt de temps', 'منها خطأ وقت واحد')}</span>` : ''}</td><td class="num">${s.fj != null ? flt(s.fj, s.tj) : `<span class="muted" style="font-size:13px">${tr('not qualified', 'non qualifié', 'غير متأهّل')}</span>`}</td>
            ${tab === 'res' ? `<td class="num hide-s cond">${fmt.n(prize[i])}</td>` : ''}</tr>`).join('')}</tbody></table>
          <div class="legend"><span>${tr('Clear rounds go to the jump-off; fastest clear wins', 'Les sans-faute vont au barrage ; le plus rapide sans faute gagne', 'المتأهّلون دون أخطاء يخوضون الحاجز الفاصل؛ يفوز الأسرع دون أخطاء')}</span><span>${tr('Prize money in TND', 'Gains en TND', 'الجوائز بالدينار')}</span></div>
        </section>
        <section class="panel arena">
          <div class="ph"><div><h2>${esc(horseName(sel.h))}</h2><p>${esc(riderName(sel.r))}</p></div>
            <div class="seg" role="group" aria-label="${esc(tr('Round', 'Manche', 'الجولة'))}"><button data-act="sjphase" data-v="r1" aria-pressed="${S.sjPhase !== 'jo' || sel.fj == null}">${tr('Round 1', 'Manche 1', 'الجولة 1')}</button><button data-act="sjphase" data-v="jo" aria-pressed="${S.sjPhase === 'jo' && sel.fj != null}" ${sel.fj == null ? 'disabled' : ''}>${tr('Jump-off', 'Barrage', 'الفاصل')}</button></div></div>
          <div class="plan" style="padding:14px 18px 6px">${arena(sel)}</div>
          <div class="oncourse"><span class="phase">${tr('Fence by fence', 'Obstacle par obstacle', 'حاجزًا بحاجز')}</span><div class="fstrip" aria-label="${esc(tr('Fences, knocked in red', 'Obstacles, fautes en rouge', 'الحواجز، المُسقَطة بالأحمر'))}">${(S.sjPhase === 'jo' && sel.fj != null ? JO : SJ.fences.map(f => f.n)).map(n => { const k = (S.sjPhase === 'jo' && sel.fj != null ? sel.k.filter(x => x.startsWith('j')).map(x => x.slice(1)) : sel.k.filter(x => !x.startsWith('j'))).includes(n); return `<i class="${k ? 'k' : ''}" title="${k ? tr('knocked', 'faute', 'أُسقط') : tr('clear', 'sans faute', 'دون خطأ')}">${n}</i>`; }).join('')}</div></div>
          <div class="cta" style="padding:0 18px 16px;margin:0"><a class="btn out sm" href="#horse" data-act="go" data-to="horse" data-k="horse" data-v="${sel.h}">${tr('Horse record', 'Fiche du cheval', 'سجلّ الحصان')}${ic('arrow')}</a><a class="btn out sm" href="#rider" data-act="go" data-to="rider" data-k="rider" data-v="${sel.r}">${tr('Rider profile', 'Fiche cavalier', 'ملف الفارس')}</a></div>
        </section>
      </div>
      <section class="sec"><div class="panel"><div class="ph"><div><h2>${tr('Next in show jumping', 'Prochainement en saut d’obstacles', 'قريبًا في قفز الحواجز')}</h2><p>${tr('Start orders are published the evening before', 'Les ordres de départ sont publiés la veille au soir', 'تُنشر قوائم الانطلاق مساء اليوم السابق')}</p></div><a class="lnk" href="#calendar">${tr('Calendar', 'Calendrier', 'الرزنامة')}${ic('arrow')}</a></div>
        <div class="sched">${G.events.filter(e => e.disc === 'sj').map(e => `<a class="ev" href="#calendar"><div class="d"><b>${fmt.dnum(e.date)}</b><span>${esc(fmt.day(e.date))} ${esc(fmt.mon(e.date))} · ${e.time}</span></div><h3>${esc(L(e.name))}</h3><p>${esc(L(e.level))} · ${esc(L(e.detail))}</p><p>${esc(where(e))}</p><div class="k">${discTag('sj')}<span class="muted">${e.entries} ${t('entered')}</span></div></a>`).join('')}</div></div></section>
      <p class="foot">${t('sample')}</p></div>`;
    },
    act: {
      sjtab: (el, root) => { S.sjTab = el.dataset.v; repaintKeepScroll(root); },
      sjpick: (el, root) => { S.sjSel = +el.dataset.o; repaintKeepScroll(root); },
      sjphase: (el, root) => { S.sjPhase = el.dataset.v; repaintKeepScroll(root); },
    },
  };

  /* ================= RACING ================= */
  const RC = G.race, rcEv = UI.eventById(RC.event), lastEv = UI.eventById(RC.last.event);
  let silkN = 0;
  const silk = ([a, b, pat]) => { const id = 'sk' + (++silkN), body = 'M10 7 15 4.5Q17 7.5 19 4.5L24 7 31 13 27.5 17.5 25 15.5V31H9V15.5L6.5 17.5 3 13Z';
    const p = { hoop: `<rect x="0" y="15" width="34" height="6" fill="${b}"/>`, sash: `<path d="M8 6 L14 4 L30 30 L22 32Z" fill="${b}"/>`, quarter: `<rect x="17" y="0" width="17" height="17" fill="${b}"/><rect x="0" y="17" width="17" height="17" fill="${b}"/>`, stripe: `<rect x="10" y="0" width="4" height="34" fill="${b}"/><rect x="20" y="0" width="4" height="34" fill="${b}"/>` }[pat];
    return `<svg class="silk" viewBox="0 0 34 34" aria-hidden="true"><clipPath id="${id}"><path d="${body}"/></clipPath><g clip-path="url(#${id})"><rect width="34" height="34" fill="${a}"/>${p}</g><path d="${body}" fill="none" stroke="#0007" stroke-width=".8"/></svg>`; };
  const formHtml = f => `<span class="form">${f.split('-').map(x => x === '1' ? `<b>1</b>` : x).join('-')}</span>`;
  const rName = r => r.h ? horseName(r.h) : L(r.name), jName = r => typeof r.jockey === 'string' ? riderName(r.jockey) : L(r.jockey);
  const lengths = m => ({ '': 0, '¾': .75, '2': 2, '1½': 1.5, 'nk': .3, '3': 3 }[m] ?? 0);
  function ladder(s) {
    const W = s.clientWidth || 700, H = 150, R = rtl(), pad = 40, fin = RC.last.finish; let cum = 0; const pts = fin.map(f => (cum += lengths(f.m)));
    const span = pts[pts.length - 1] || 1, x = v => R ? pad + v / span * (W - 2 * pad) * .9 : W - pad - v / span * (W - 2 * pad) * .9;
    let o = `<line x1="${x(0)}" x2="${x(0)}" y1="10" y2="${H - 26}" stroke="#C8372D" stroke-width="2"/><text class="t3" x="${x(0)}" y="${H - 8}" text-anchor="middle" style="font:600 12px var(--ui)">${tr('Winning post', 'Poteau d’arrivée', 'خطّ الوصول')}</text>`;
    o += `<line x1="${pad / 2}" x2="${W - pad / 2}" y1="${H - 34}" y2="${H - 34}" style="stroke:var(--line)"/>`;
    fin.forEach((f, i) => { const px = x(pts[i]), py = 22 + (i % 3) * 30, r0 = RC.runners.find(r => L(r.h ? G.horses[r.h].name : r.name) === L(f.h));
      o += `<line x1="${px}" x2="${px}" y1="${py + 12}" y2="${H - 34}" style="stroke:var(--tick)" stroke-dasharray="2 3"/><circle cx="${px}" cy="${H - 34}" r="3.5" fill="${i === 0 ? '#E2A72E' : 'var(--ink-3)'}"/>
        <g transform="translate(${px - 12} ${py - 12})"><rect width="24" height="24" rx="4" fill="${r0 ? r0.silk[0] : '#555'}"/><text x="12" y="17" text-anchor="middle" style="font:700 14px 'Saira Condensed';fill:#fff">${f.p}</text></g>
        <text class="t1" x="${R ? px - 18 : px + 18}" y="${py + 5}" text-anchor="${R ? 'end' : 'start'}" style="font:700 14px var(--cond)">${esc(L(f.h))}</text>`; });
    s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.innerHTML = o;
  }
  V.racing = {
    title: () => L(rcEv.name),
    html: () => {
      const tab = S.raceTab;
      return `<div class="wrap">
      <div class="ehead"><nav class="crumb" aria-label="${esc(tr('Breadcrumb', 'Fil d’Ariane', 'مسار التنقّل'))}"><a href="#calendar">${t('events')}</a><span aria-hidden="true">/</span><span>${esc(L(G.disc.race))}</span></nav>
        <div class="stage-h"><div><h1>${esc(L(rcEv.name))}</h1>
          <div class="meta"><span>${esc(L(rcEv.level))}</span><span>${esc(L(rcEv.detail))}</span><span>${esc(where(rcEv))}</span><span>${esc(fmt.day(rcEv.date))} ${esc(fmt.date(rcEv.date))}</span></div></div>
          <div class="clk"><small>${tr('Off at', 'Départ à', 'الانطلاق على الساعة')}</small><strong>${rcEv.time}</strong></div></div></div>
      <div class="panel" style="margin-top:14px"><div class="racefacts" style="border-top:0">
        <div><small>${tr('Distance', 'Distance', 'المسافة')}</small><strong>${fmt.n(RC.dist)} ${tr('m', 'm', 'م')}</strong></div><div><small>${tr('Runners', 'Partants', 'المشاركون')}</small><strong>${RC.runners.length}</strong></div>
        <div><small>${tr('Prize fund', 'Allocation', 'قيمة الجوائز')}</small><strong>${fmt.tnd(RC.purse)}</strong></div><div><small>${tr('Going', 'Terrain', 'حالة الأرضية')}</small><strong>${esc(L(RC.going))}</strong></div></div>
        <div class="note">${ic('shield')}<span>${tr('Galopia shows racing for the record: entries, results and form. There are no odds and no betting.', 'Galopia présente les courses pour l’historique : partants, résultats et forme. Pas de cotes, pas de paris.', 'يعرض Galopia السباقات للتوثيق: المشاركون والنتائج والمستوى. لا توجد احتمالات ولا رهانات.')}</span></div></div>
      <div class="tabs" role="tablist">${[['card', tr('Race card', 'Programme', 'برنامج السباق')], ['result', `${tr('Last result', 'Dernier résultat', 'آخر نتيجة')} · ${esc(L(lastEv.name))}`]].map(([k, n]) => `<button role="tab" data-act="racetab" data-v="${k}" aria-selected="${tab === k}">${n}</button>`).join('')}</div>
      ${tab === 'card' ? `<section class="panel guard tscroll" style="margin-top:18px"><div class="ph"><h2>${tr('Runners', 'Partants', 'المشاركون')}</h2><p>${tr('Form: last four runs, most recent first', 'Forme : quatre dernières courses, la plus récente d’abord', 'المستوى: آخر أربعة سباقات، الأحدث أولًا')}</p></div>
        <table><thead><tr><th>${tr('No.', 'N°', 'الرقم')}</th><th>${tr('Silks', 'Casaque', 'الألوان')}</th><th>${tr('Horse / jockey', 'Cheval / jockey', 'الحصان / الخيّال')}</th><th class="hide-s">${tr('Trainer', 'Entraîneur', 'المدرّب')}</th><th class="num">${tr('Draw', 'Corde', 'موقع الانطلاق')}</th><th class="num hide-s">${tr('Weight', 'Poids', 'الوزن')}</th><th class="num">${tr('Rating', 'Valeur', 'التصنيف')}</th><th class="num">${tr('Form', 'Forme', 'المستوى')}</th></tr></thead>
        <tbody>${RC.runners.map(r => `<tr><td class="p">${r.no}</td><td>${silk(r.silk)}</td><td class="nm">${r.h ? `<a href="#horse" data-act="go" data-to="horse" data-k="horse" data-v="${r.h}"><b>${esc(rName(r))}</b></a>` : `<b>${esc(rName(r))}</b>`}<span>${esc(jName(r))}</span></td><td class="hide-s">${esc(L(r.trainer))}</td><td class="num cond">${r.draw}</td><td class="num cond hide-s">${r.wt} ${tr('kg', 'kg', 'كغ')}</td><td class="num cond">${r.rating}</td><td class="num">${formHtml(r.form)}</td></tr>`).join('')}</tbody></table></section>`
      : `<div class="sjgrid" style="grid-template-columns:minmax(0,1fr)"><section class="panel ladder"><div class="ph"><div><h2>${esc(L(lastEv.name))} · ${tr('finish', 'arrivée', 'الوصول')}</h2><p>${esc(L(lastEv.level))} · ${esc(fmt.date(lastEv.date))} · ${tr('winning time', 'temps du gagnant', 'زمن الفائز')} ${RC.last.time}</p></div></div><div style="padding:10px 18px 4px"><svg data-ladder role="img" aria-label="${esc(tr('Finishing order with distances between horses in lengths', 'Ordre d’arrivée avec les écarts en longueurs', 'ترتيب الوصول مع الفوارق بالأطوال'))}"></svg></div>
          <table><thead><tr><th>${t('pos')}</th><th>${tr('Horse / jockey', 'Cheval / jockey', 'الحصان / الخيّال')}</th><th class="num">${tr('Distance', 'Écart', 'الفارق')}</th><th class="num">${tr('Time', 'Temps', 'الزمن')}</th></tr></thead>
          <tbody>${RC.last.finish.map((f, i) => `<tr class="${i === 0 ? 'lead' : ''}"><td class="p">${f.p}</td><td class="nm"><b>${esc(L(f.h))}</b><span>${esc(L(f.j))}</span></td><td class="num cond">${f.m ? `${f.m === 'nk' ? tr('neck', 'encolure', 'رقبة') : `${f.m} ${tr('L', 'L', 'طول')}`}` : '—'}</td><td class="num cond">${f.t}</td></tr>`).join('')}</tbody></table></section></div>`}
      <p class="foot">${t('sample')}</p></div>`;
    },
    mount: root => { const s = $('[data-ladder]', root); if (s) ladder(s); },
    act: { racetab: (el, root) => { S.raceTab = el.dataset.v; repaintKeepScroll(root); } },
  };
})();
