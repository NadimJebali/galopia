/* Riders and horses: lists and profiles */
(() => {
  const { S, tr, t, L, fmt } = I18N;
  const { $, esc, ic, horse, weaveBand, plateBg, discTag, hrClass, hrFill, horseName, riderName, ini, followBtn, chartX, repaint, repaintKeepScroll } = UI;
  const goHorse = id => `href="#horse" data-act="go" data-to="horse" data-k="horse" data-v="${id}"`;
  const goRider = id => `href="#rider" data-act="go" data-to="rider" data-k="rider" data-v="${id}"`;
  const liveOf = id => G.live.find(r => r.horse === id || r.rider === id);

  /* ---- history: Rih El Janoub's is hand-written; others are generated, seeded by id so they stay stable ---- */
  const seed = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return () => ((h = (h * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const POOL = {
    end: [[['Kairouan Endurance', 'Endurance de Kairouan', 'تحمّل القيروان'], 'CEN · 80 km'], [['Douz Autumn Ride', 'Raid d’automne de Douz', 'سباق خريف دوز'], 'CEI 1* · 100 km'], [['Zaghouan Endurance', 'Endurance de Zaghouan', 'تحمّل زغوان'], 'CEN · 80 km'], [['Tozeur Spring Ride', 'Raid de printemps de Tozeur', 'سباق ربيع توزر'], 'CEI 2* · 120 km'], [['Gafsa Endurance', 'Endurance de Gafsa', 'تحمّل قفصة'], 'CEI 1* · 100 km'], [['Nefta Oasis Ride', 'Raid de l’oasis de Nefta', 'سباق واحة نفطة'], 'CEN · 80 km']],
    sj: [[['La Soukra Autumn Grand Prix', 'Grand Prix d’automne de La Soukra', 'الجائزة الكبرى للخريف بالسكرة'], 'CSN 3* · 1.40 m'], [['Sousse Spring Jumping', 'Jumping de printemps de Sousse', 'قفز ربيع سوسة'], 'CSN 2* · 1.30 m'], [['Carthage Classic', 'Classique de Carthage', 'كلاسيكية قرطاج'], 'CSN 3* · 1.35 m'], [['Monastir Indoor Jumping', 'Jumping indoor de Monastir', 'قفز المنستير داخل القاعة'], 'CSN 2* · 1.25 m'], [['Bizerte Summer Cup', 'Coupe d’été de Bizerte', 'كأس صيف بنزرت'], 'CSN 2* · 1.30 m']],
    race: [[['Prix d’Automne', 'Prix d’Automne', 'جائزة الخريف'], '2,000 m'], [['Prix de la Manouba', 'Prix de la Manouba', 'جائزة منوبة'], '1,600 m'], [['Prix des Pur-sang', 'Prix des Pur-sang', 'جائزة الخيول الأصيلة'], '1,800 m'], [['Prix de Ksar Saïd', 'Prix de Ksar Saïd', 'جائزة قصر السعيد'], '1,400 m']],
  };
  const FIX = { ghazal: { 0: 6 } }; /* Ghazal's Kairouan ride matches the seller's chat */
  const DATES = ['2026-11-15', '2026-10-18', '2026-09-20', '2026-05-09', '2026-04-11', '2026-03-14'];
  function historyOf(id) {
    const h = G.horses[id];
    if (id === 'rih') return G.record.history.map(x => ({ ...x, ev: x.ev === 'tozeur' ? L(G.events[0].name) : L(x.ev), live: x.res === 'live', out: x.res === 'ftq' }));
    const rnd = seed(id), pool = POOL[h.d], live = liveOf(id);
    const rows = DATES.map((date, i) => { const [evT, lvl] = pool[i % pool.length], ev = tr(...evT), r0 = rnd() < .12 && h.d !== 'race' ? 'ftq' : 1 + Math.floor(rnd() * (i < h.wins ? 2 : 7)), res = FIX[id]?.[i] ?? r0;
      return h.d === 'end' ? { date, ev, lvl, res, out: res === 'ftq', spd: res === 'ftq' ? null : +(16.6 + rnd() * 3).toFixed(1), hr: res === 'ftq' ? null : 48 + Math.floor(rnd() * 13) }
        : h.d === 'sj' ? { date, ev, lvl, res, out: res === 'ftq', faults: res === 'ftq' ? null : [0, 0, 4, 4, 8][Math.floor(rnd() * 5)], tm: +(72 + rnd() * 12).toFixed(2) }
        : { date, ev, lvl, res, tm: `${1 + (lvl.startsWith('2') ? 1 : 0)}:${String(36 + Math.floor(rnd() * 20)).padStart(2, '0')}.${Math.floor(rnd() * 10)}` }; });
    if (live) rows.unshift({ date: G.today, ev: L(G.events[0].name), lvl: 'CEI 2* · 120 km', res: 'live', live: true, spd: live.spd, hr: live.hr });
    return rows;
  }
  const resCell = x => x.live ? `<span class="chip live"><i></i>${t('live')}</span>` : x.out ? `<span class="res o">${tr('Failed to qualify', 'Éliminé', 'غير مؤهَّل')}</span>` : `<span class="res ${x.res === 1 ? 'w' : ''}">${fmt.ord(x.res)}</span>`;

  /* ================= HORSES LIST ================= */
  const AGE = () => [['', tr('Any age', 'Tout âge', 'كل الأعمار')], ['4-7', tr('4–7 years', '4 à 7 ans', '4–7 سنوات')], ['8-11', tr('8–11 years', '8 à 11 ans', '8–11 سنة')], ['12-99', tr('12 and over', '12 ans et plus', '12 سنة فأكثر')]];
  const inAge = (born, r) => { if (!r) return true; const [a, b] = r.split('-').map(Number), age = fmt.age(born); return age >= a && age <= b; };
  V.horses = {
    title: () => t('horses'),
    html: () => {
      const q = (S.horseQ || '').toLowerCase(), d = S.hDisc || 'all', g = S.hGov || '', a = S.hAge || '';
      const ids = Object.keys(G.horses).filter(id => { const h = G.horses[id]; return (d === 'all' || h.d === d) && (!g || h.gov === g) && inAge(h.born, a) && (!S.hSale || h.sale) && (!q || [h.name.en, h.name.ar].some(n => n.toLowerCase().includes(q))); });
      const govs = [...new Set(Object.values(G.horses).map(h => h.gov))];
      return `<div class="wrap">
      <div class="pagehead"><div><h1>${t('horses')}</h1><p>${tr('Every registered horse, with its full competition record.', 'Tous les chevaux enregistrés, avec leur palmarès complet.', 'كل الخيول المسجّلة، مع سجلّها الكامل في المسابقات.')}</p></div></div>
      <div class="listgrid">
        <aside class="panel rail" aria-label="${esc(tr('Filters', 'Filtres', 'عوامل التصفية'))}">
          <label class="field"><span>${t('name')}</span><span class="inp">${ic('search')}<input type="search" data-in="hq" value="${esc(S.horseQ || '')}" placeholder="${esc(tr('Horse name', 'Nom du cheval', 'اسم الحصان'))}"></span></label>
          <fieldset><legend>${t('discipline')}</legend><div class="filters">${['all', 'end', 'sj', 'race'].map(k => `<button class="fbtn" data-act="hf" data-k="hDisc" data-v="${k}" aria-pressed="${d === k}">${k === 'all' ? t('all') : `<span class="disc d-${k}"><i></i></span>${esc(L(G.disc[k]))}`}</button>`).join('')}</div></fieldset>
          <label class="field"><span>${t('age')}</span><span class="inp"><select data-in="hage">${AGE().map(([v, n]) => `<option value="${v}" ${a === v ? 'selected' : ''}>${n}</option>`).join('')}</select></span></label>
          <label class="field"><span>${t('region')}</span><span class="inp">${ic('pin')}<select data-in="hgov"><option value="">${tr('All of Tunisia', 'Toute la Tunisie', 'كامل تونس')}</option>${govs.map(k => `<option value="${k}" ${g === k ? 'selected' : ''}>${esc(L(G.gov[k]))}</option>`).join('')}</select></span></label>
          <button class="sw" role="switch" data-act="hsale" aria-checked="${!!S.hSale}"><i></i>${tr('For sale only', 'À vendre uniquement', 'المعروضة للبيع فقط')}</button>
          <button class="lnk" data-act="hclear">${ic('x')}${t('clear')}</button>
        </aside>
        <div>
          <p class="count" role="status">${tr(`${ids.length} horses`, `${ids.length} chevaux`, `${ids.length} حصانًا`)}${q ? ` · “${esc(S.horseQ)}”` : ''}</p>
          ${ids.length ? `<div class="cards">${ids.map(id => { const h = G.horses[id], lv = liveOf(id);
            return `<a class="card" ${goHorse(id)}><div class="plt" style="${plateBg(G.riders[h.rider].c)}">${horse(h.f, 7)}${weaveBand(12)}${lv && lv.horse === id ? `<span class="chip live"><i></i>${t('live')}</span>` : h.sale ? `<span class="chip sale">${t('forSale')}</span>` : ''}</div>
              <div class="bd">${discTag(h.d)}<h3>${esc(L(h.name))}</h3><p>${esc(L(G.breed[h.breed]))} · ${esc(L(G.sex[h.sex]))} · ${fmt.age(h.born)} ${t('years')}</p><p>${esc(L(G.gov[h.gov]))} · ${esc(riderName(h.rider))}</p></div>
              <div class="ft"><span>${t('starts')} <b>${h.starts}</b></span><span>${t('wins')} <b>${h.wins}</b></span></div></a>`; }).join('')}</div>`
          : `<div class="panel empty"><b>${tr('No horses match', 'Aucun cheval ne correspond', 'لا توجد خيول مطابقة')}</b>${tr('Check the spelling, or clear a filter.', 'Vérifiez l’orthographe ou retirez un filtre.', 'تحقّق من الكتابة أو أزل أحد عوامل التصفية.')}<button class="btn out sm" data-act="hclear">${t('clear')}</button></div>`}
        </div></div>
      <p class="foot">${t('sample')}</p></div>`;
    },
    act: {
      hf: (el, root) => { S[el.dataset.k] = el.dataset.v; repaintKeepScroll(root); },
      hsale: (el, root) => { S.hSale = !S.hSale; repaintKeepScroll(root); },
      hclear: (el, root) => { S.horseQ = ''; S.hDisc = 'all'; S.hGov = ''; S.hAge = ''; S.hSale = false; repaintKeepScroll(root); },
    },
    input: {
      hq: (el, root, e) => { S.horseQ = el.value; if (e.type === 'change' || !el.value || el.value.length > 1) { const pos = el.selectionStart; repaintKeepScroll(root); requestAnimationFrame(() => { const i = $('[data-in=hq]', root); if (i) { i.focus(); i.setSelectionRange(pos, pos); } }); } },
      hgov: (el, root) => { S.hGov = el.value; repaintKeepScroll(root); },
      hage: (el, root) => { S.hAge = el.value; repaintKeepScroll(root); },
    },
  };

  /* ================= HORSE PROFILE ================= */
  function charts(root, id) {
    const done = historyOf(id).filter(h => h.spd && !h.live).reverse(), short = h => fmt.date(h.date, { month: 'short' });
    const sp = $('[data-spd]', root); if (sp && sp.clientWidth && done.length > 1) {
      const W = sp.clientWidth, Hh = sp.clientHeight, { X, A } = chartX(W), l = 30, r = 10, tp = 20, b = 24, x = i => X(l + i * (W - l - r) / (done.length - 1)), y = v => tp + (21 - v) / 5 * (Hh - tp - b);
      let o = [16, 17, 18, 19, 20, 21].map(v => `<line x1="${X(l)}" x2="${X(W - r)}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--line-2)"/><text x="${X(l - 6)}" y="${y(v) + 4}" text-anchor="${A('end')}">${v}</text>`).join('');
      o += `<path d="${done.map((h, i) => `${i ? 'L' : 'M'}${x(i)} ${y(h.spd)}`).join('')}" fill="none" style="stroke:var(--indigo-t)" stroke-width="2"/>`;
      o += done.map((h, i) => `<rect x="${x(i) - 5}" y="${y(h.spd) - 5}" width="10" height="10" transform="rotate(45 ${x(i)} ${y(h.spd)})" style="fill:${h.res === 1 ? '#E2A72E' : 'var(--bg)'};stroke:${h.res === 1 ? '#E2A72E' : 'var(--indigo-t)'}" stroke-width="2"/><text class="lbl" x="${x(i)}" y="${y(h.spd) - 12}" text-anchor="middle">${fmt.n(h.spd, 1)}</text><text x="${x(i)}" y="${Hh - 4}" text-anchor="middle">${esc(short(h))}</text>`).join('');
      sp.innerHTML = o;
    }
    const hr = $('[data-hr]', root); if (hr && hr.clientWidth && done.length) {
      const W = hr.clientWidth, Hh = hr.clientHeight, { X, A } = chartX(W), l = 30, r = 10, tp = 20, b = 24, n = done.length, bw = Math.min(30, (W - l - r) / n * .5), x = i => X(l + (i + .5) * (W - l - r) / n), y = v => tp + (70 - v) / 30 * (Hh - tp - b);
      let o = [40, 50, 60, 70].map(v => `<line x1="${X(l)}" x2="${X(W - r)}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--line-2)"/><text x="${X(l - 6)}" y="${y(v) + 4}" text-anchor="${A('end')}">${v}</text>`).join('');
      o += done.map((h, i) => `<rect x="${x(i) - bw / 2}" y="${y(h.hr)}" width="${bw}" height="${y(40) - y(h.hr)}" style="fill:${hrFill(h.hr)}" rx="2"/><text class="lbl" x="${x(i)}" y="${y(h.hr) - 6}" text-anchor="middle">${h.hr}</text><text x="${x(i)}" y="${Hh - 4}" text-anchor="middle">${esc(short(h))}</text>`).join('');
      o += `<line x1="${X(l)}" x2="${X(W - r)}" y1="${y(64)}" y2="${y(64)}" style="stroke:var(--red-t)" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${X(W - r)}" y="${y(64) - 6}" text-anchor="${A('end')}" style="fill:var(--red-t);font-weight:600">${tr('64 bpm limit', 'limite 64 bpm', 'حدّ 64 نبضة')}</text>`;
      hr.innerHTML = o;
    }
  }
  V.horse = {
    title: () => horseName(S.horse),
    html: ctx => {
      const id = G.horses[S.horse] ? S.horse : 'rih', h = G.horses[id], hist = historyOf(id), lv = liveOf(id), live = lv && lv.horse === id;
      const done = hist.filter(x => !x.live), comp = done.filter(x => !x.out).length, isRih = id === 'rih', st = isRih ? G.record.stats : null;
      const best = h.d === 'end' ? Math.max(...done.filter(x => x.spd).map(x => x.spd)) : null;
      return `<div class="wrap">
      ${ctx.phone ? '' : `<div class="ehead" style="padding-bottom:0"><nav class="crumb" aria-label="${esc(tr('Breadcrumb', 'Fil d’Ariane', 'مسار التنقّل'))}"><a href="#horses">${t('horses')}</a><span aria-hidden="true">/</span><span>${esc(L(h.name))}</span></nav></div>`}
      <div class="htop" ${ctx.phone ? '' : 'style="padding-top:12px"'}>
        <div class="panel plate" ${isRih ? '' : `style="${plateBg(G.riders[h.rider].c)};border-color:transparent"`}><small>${h.id || `TUN-${h.d === 'end' ? 'E' : h.d === 'sj' ? 'S' : 'R'} ${10300 + h.born * 3 % 900 + h.f}`}</small>${horse(h.f, 2.6)}${weaveBand(26)}</div>
        <div class="panel hinfo">
          ${live ? `<span class="chip live"><i></i>${tr(`Riding now · ${L(G.gov.tozeur)} · ${fmt.ord(lv.pos)} at ${G.kmNow(lv).toFixed(0)} km`, `En course · ${L(G.gov.tozeur)} · ${fmt.ord(lv.pos)} au km ${G.kmNow(lv).toFixed(0)}`, `في السباق الآن · ${L(G.gov.tozeur)} · المركز ${lv.pos} عند ${G.kmNow(lv).toFixed(0)} كم`)}</span>` : h.sale ? `<span class="chip sale">${t('forSale')}</span>` : discTag(h.d)}
          <h1>${esc(L(h.name))}</h1>${h.mean ? `<p class="mean">${esc(L(h.mean))}</p>` : ''}
          <div class="fx">
            <div><small>${t('breed')}</small><span>${esc(L(G.breed[h.breed]))}</span></div><div><small>${tr('Sex · colour', 'Sexe · robe', 'الجنس · اللون')}</small><span>${esc(L(G.sex[h.sex]))} · ${esc(L(G.colour[h.colour]).toLowerCase())}</span></div><div><small>${tr('Foaled', 'Né en', 'سنة الولادة')}</small><span>${h.born} · ${fmt.age(h.born)} ${t('years')}</span></div>
            ${isRih ? `<div><small>${tr('Sire × dam', 'Père × mère', 'الأب × الأم')}</small><span>${esc(L(G.record.sire))} × ${esc(L(G.record.dam))}</span></div>` : `<div><small>${t('region')}</small><span>${esc(L(G.gov[h.gov]))}</span></div>`}<div><small>${t('owner')}</small><span>${esc(L(h.owner))}</span></div><div><small>${t('rider')}</small><span><a ${goRider(h.rider)}>${esc(riderName(h.rider))}</a></span></div>
          </div>
          <div class="cta" style="margin:0">${live ? `<a class="btn red" href="#event">${tr('Watch live', 'Suivre en direct', 'شاهد مباشرة')}${ic('arrow')}</a>` : ''}${h.sale ? `<a class="btn red" href="#listing" data-act="go" data-to="listing" data-k="listing" data-v="${h.sale}">${tr('See the listing', 'Voir l’annonce', 'اطّلع على العرض')}${ic('arrow')}</a>` : ''}${followBtn('follows', id, [t('followHorse'), t('following')])}</div>
        </div>
      </div>
      <div class="panel strip">
        <div><small>${t('starts')}</small><strong>${st ? st.starts : h.starts}</strong></div>
        <div><small>${h.d === 'race' ? t('podiums') : tr('Completed', 'Terminées', 'المُكتملة')}</small><strong>${st ? st.completed : h.d === 'race' ? Math.round(h.starts * .6) : Math.round(h.starts * comp / Math.max(1, done.length))}${h.d !== 'race' ? `<em>${Math.round((st ? st.completed / st.starts : comp / Math.max(1, done.length)) * 100)}%</em>` : ''}</strong></div>
        <div><small>${t('wins')}</small><strong class="s">${st ? st.wins : h.wins}</strong></div>
        <div><small>${h.d === 'end' ? tr('Best average speed', 'Meilleure moyenne', 'أفضل معدّل سرعة') : h.d === 'sj' ? tr('Clear rounds', 'Sans-faute', 'جولات دون أخطاء') : tr('Best rating', 'Meilleure valeur', 'أفضل تصنيف')}</small><strong>${h.d === 'end' ? `${fmt.n(st ? st.best : best, 1)}<em>${t('kmh')}</em>` : h.d === 'sj' ? Math.round(h.starts * .42) : 92}</strong></div>
        <div><small>${h.d === 'race' ? tr('Career earnings', 'Gains en carrière', 'مجموع الجوائز') : tr('Failed to qualify', 'Éliminations', 'عدم التأهّل')}</small><strong>${h.d === 'race' ? `${fmt.n(48)}k<em>TND</em>` : st ? st.ftq : done.filter(x => x.out).length}</strong></div>
      </div>
      ${h.d === 'end' ? `<div class="charts">
        <section class="panel"><div class="ph"><div><h2>${tr('Average speed per ride', 'Vitesse moyenne par course', 'معدّل السرعة في كل سباق')}</h2><p>${tr('Completed rides · km/h · wins in saffron', 'Courses terminées · km/h · victoires en safran', 'السباقات المكتملة · كم/س · الانتصارات بالزعفراني')}</p></div></div><div class="fig"><svg data-spd role="img" aria-label="${esc(tr('Average speed per completed ride', 'Vitesse moyenne par course terminée', 'معدّل السرعة لكل سباق مكتمل'))}"></svg></div></section>
        <section class="panel"><div class="ph"><div><h2>${tr('Heart rate at final inspection', 'Fréquence cardiaque au contrôle final', 'النبض عند الفحص النهائي')}</h2><p>${tr('bpm · must be 64 or lower', 'bpm · 64 au maximum', 'نبضة/د · يجب ألا يتجاوز 64')}</p></div></div><div class="fig"><svg data-hr role="img" aria-label="${esc(tr('Heart rate at the final inspection of each ride', 'Fréquence cardiaque au contrôle final de chaque course', 'النبض عند الفحص النهائي لكل سباق'))}"></svg></div>${UI.hrLegend(false)}</section></div>` : ''}
      <section class="panel guard tscroll" style="margin-top:18px"><div class="ph"><h2>${tr('Event history', 'Historique', 'سجلّ المشاركات')}</h2><p>${tr('Most recent first', 'Le plus récent d’abord', 'الأحدث أولًا')}</p></div>
        <table><thead><tr><th>${t('date')}</th><th>${t('event')}</th><th>${t('result')}</th>${h.d === 'end' ? `<th class="num">${tr('Avg speed', 'Vitesse moy.', 'معدّل السرعة')}</th><th class="num">${tr('Final HR', 'FC finale', 'النبض النهائي')}</th><th class="num hide-s">${tr('Ride time', 'Temps', 'زمن السباق')}</th>` : h.d === 'sj' ? `<th class="num">${tr('Faults', 'Points', 'الأخطاء')}</th><th class="num hide-s">${tr('Time', 'Temps', 'الزمن')}</th>` : `<th class="num">${tr('Time', 'Temps', 'الزمن')}</th>`}</tr></thead>
        <tbody>${hist.map(x => `<tr class="${x.live ? 'livr' : ''}"><td style="white-space:nowrap">${esc(fmt.date(x.date))}</td><td class="nm"><b>${esc(x.ev)}</b><span>${esc(x.lvl)}</span></td><td>${resCell(x)}</td>
          ${h.d === 'end' ? `<td class="num cond">${x.spd ? fmt.n(x.spd, 1) : '—'}</td><td class="num">${x.hr ? `<span class="hrc ${hrClass(x.hr)}">${x.hr}</span>` : '—'}</td><td class="num cond hide-s">${x.time || '—'}</td>` : h.d === 'sj' ? `<td class="num"><span class="flt ${x.faults === 0 ? 'z' : ''}">${x.faults ?? '—'}</span></td><td class="num cond hide-s">${x.faults != null ? fmt.n(x.tm, 2) : '—'}</td>` : `<td class="num cond">${x.tm}</td>`}</tr>`).join('')}</tbody></table></section>
      <p class="foot">${t('sample')}</p></div>`;
    },
    mount: root => charts(root, G.horses[S.horse] ? S.horse : 'rih'),
  };

  /* ================= RIDERS ================= */
  const avatar = (id, lg) => `<span class="avr ${lg ? 'lg' : ''}" style="background:${G.riders[id].c}" aria-hidden="true">${esc(ini(G.riders[id].name.en))}</span>`;
  V.riders = {
    title: () => t('riders'),
    html: () => {
      const d = S.rDisc || 'all', g = S.rGov || '', q = (S.riderQ || '').toLowerCase();
      const ids = Object.keys(G.riders).filter(id => { const r = G.riders[id]; return (d === 'all' || r.d.includes(d)) && (!g || r.gov === g) && (!q || [r.name.en, r.name.ar].some(n => n.toLowerCase().includes(q))); });
      const govs = [...new Set(Object.values(G.riders).map(r => r.gov))];
      return `<div class="wrap">
      <div class="pagehead"><div><h1>${t('riders')}</h1><p>${tr('Licensed riders and jockeys, with their horses and results.', 'Cavaliers et jockeys licenciés, avec leurs chevaux et résultats.', 'الفرسان والخيّالة المرخّصون، مع خيولهم ونتائجهم.')}</p></div></div>
      <div class="listgrid">
        <aside class="panel rail" aria-label="${esc(tr('Filters', 'Filtres', 'عوامل التصفية'))}">
          <label class="field"><span>${t('name')}</span><span class="inp">${ic('search')}<input type="search" data-in="rq" value="${esc(S.riderQ || '')}" placeholder="${esc(tr('Rider name', 'Nom du cavalier', 'اسم الفارس'))}"></span></label>
          <fieldset><legend>${t('discipline')}</legend><div class="filters">${['all', 'end', 'sj', 'race'].map(k => `<button class="fbtn" data-act="rf" data-k="rDisc" data-v="${k}" aria-pressed="${d === k}">${k === 'all' ? t('all') : `<span class="disc d-${k}"><i></i></span>${esc(L(G.disc[k]))}`}</button>`).join('')}</div></fieldset>
          <label class="field"><span>${t('region')}</span><span class="inp">${ic('pin')}<select data-in="rgov"><option value="">${tr('All of Tunisia', 'Toute la Tunisie', 'كامل تونس')}</option>${govs.map(k => `<option value="${k}" ${g === k ? 'selected' : ''}>${esc(L(G.gov[k]))}</option>`).join('')}</select></span></label>
          <button class="lnk" data-act="rclear">${ic('x')}${t('clear')}</button>
        </aside>
        <div>
          <p class="count" role="status">${tr(`${ids.length} riders`, `${ids.length} cavaliers`, `${ids.length} فارسًا`)}</p>
          ${ids.length ? `<div class="panel tscroll"><table><thead><tr><th>${t('rider')}</th><th class="hide-s">${t('discipline')}</th><th class="hide-s">${t('region')}</th><th class="num">${t('starts')}</th><th class="num">${t('wins')}</th><th><span class="vh">${t('follow')}</span></th></tr></thead>
            <tbody>${ids.map(id => { const r = G.riders[id], lv = liveOf(id); return `<tr><td><a class="prow" style="text-decoration:none" ${goRider(id)}>${avatar(id)}<span class="nm"><b>${esc(L(r.name))}${lv && lv.rider === id ? ` <span class="lvt" style="font-size:12.5px">· ${t('live')}</span>` : ''}</b><span>${esc(L(r.club))}</span></span></a></td><td class="hide-s">${r.d.map(discTag).join(' ')}</td><td class="hide-s">${esc(L(G.gov[r.gov]))}</td><td class="num cond">${r.starts}</td><td class="num cond">${r.wins}</td>
              <td class="num"><button class="fbtn" data-act="follow" data-set="followRiders" data-id="${id}" aria-pressed="${S.followRiders.has(id)}" data-on="${esc(t('following'))}" data-off="${esc(t('follow'))}"><span>${S.followRiders.has(id) ? t('following') : t('follow')}</span></button></td></tr>`; }).join('')}</tbody></table></div>`
          : `<div class="panel empty"><b>${tr('No riders match', 'Aucun cavalier ne correspond', 'لا يوجد فرسان مطابقون')}</b><button class="btn out sm" data-act="rclear">${t('clear')}</button></div>`}
        </div></div>
      <p class="foot">${t('sample')}</p></div>`;
    },
    act: {
      rf: (el, root) => { S[el.dataset.k] = el.dataset.v; repaintKeepScroll(root); },
      rclear: (el, root) => { S.riderQ = ''; S.rDisc = 'all'; S.rGov = ''; repaintKeepScroll(root); },
    },
    input: {
      rq: (el, root) => { S.riderQ = el.value; const pos = el.selectionStart; repaintKeepScroll(root); requestAnimationFrame(() => { const i = $('[data-in=rq]', root); if (i) { i.focus(); i.setSelectionRange(pos, pos); } }); },
      rgov: (el, root) => { S.rGov = el.value; repaintKeepScroll(root); },
    },
  };

  V.rider = {
    title: () => riderName(S.rider),
    html: () => {
      const id = G.riders[S.rider] ? S.rider : 'yassine', r = G.riders[id], lv = liveOf(id), live = lv && lv.rider === id;
      const rows = r.horses.flatMap(hid => historyOf(hid).slice(0, 4).map(x => ({ ...x, hid }))).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
      const next = G.events.filter(e => r.d.includes(e.disc) && e.status !== 'live').slice(0, 2);
      return `<div class="wrap">
      <div class="ehead" style="padding-bottom:12px"><nav class="crumb" aria-label="${esc(tr('Breadcrumb', 'Fil d’Ariane', 'مسار التنقّل'))}"><a href="#riders">${t('riders')}</a><span aria-hidden="true">/</span><span>${esc(L(r.name))}</span></nav></div>
      <section class="panel guard"><div class="ph" style="padding:8px 0 0;border:0"></div><div class="rtop">${avatar(id, true)}
        <div>${live ? `<span class="chip live"><i></i>${tr(`Riding now · ${fmt.ord(lv.pos)} at Tozeur`, `En course · ${fmt.ord(lv.pos)} à Tozeur`, `في السباق الآن · المركز ${lv.pos} في توزر`)}</span>` : r.d.map(discTag).join(' ')}
          <h1 style="margin-top:8px">${esc(L(r.name))}</h1>
          <div class="meta"><span>${esc(L(r.club))}</span><span>${esc(L(G.gov[r.gov]))}</span><span>${tr('Licence', 'Licence', 'الإجازة')} ${r.lic}</span><span>${tr(`Born ${r.born}`, `Né(e) en ${r.born}`, `مواليد ${r.born}`)}</span></div></div>
        <div class="cta" style="margin:0">${live ? `<a class="btn red" href="#event">${tr('Watch live', 'Suivre en direct', 'شاهد مباشرة')}${ic('arrow')}</a>` : ''}${followBtn('followRiders', id, [t('followRider'), t('following')])}</div></div></section>
      <div class="panel strip"><div><small>${t('starts')}</small><strong>${r.starts}</strong></div><div><small>${t('wins')}</small><strong class="s">${r.wins}</strong></div><div><small>${t('podiums')}</small><strong>${r.podiums}</strong></div><div><small>${tr('Win rate', 'Taux de victoire', 'نسبة الفوز')}</small><strong>${Math.round(r.wins / r.starts * 100)}<em>%</em></strong></div><div><small>${t('horses')}</small><strong>${r.horses.length}</strong></div></div>
      <div class="duo">
        <section class="panel guard tscroll"><div class="ph"><h2>${tr('Recent results', 'Résultats récents', 'النتائج الأخيرة')}</h2></div>
          <table><thead><tr><th>${t('date')}</th><th>${t('event')}</th><th class="hide-s">${tr('Horse', 'Cheval', 'الحصان')}</th><th>${t('result')}</th></tr></thead>
          <tbody>${rows.map(x => `<tr class="${x.live ? 'livr' : ''}"><td style="white-space:nowrap">${esc(fmt.date(x.date))}</td><td class="nm"><b>${esc(x.ev)}</b><span>${esc(x.lvl)}</span></td><td class="hide-s"><a ${goHorse(x.hid)}>${esc(horseName(x.hid))}</a></td><td>${resCell(x)}</td></tr>`).join('')}</tbody></table></section>
        <div class="stack">
          <section class="panel"><div class="ph"><h2>${t('horses')}</h2></div><div class="mini-list">${r.horses.map(hid => { const h = G.horses[hid]; return `<a ${goHorse(hid)}><span class="thumb" style="${plateBg(r.c)}">${horse(h.f, 9)}</span><div><b>${esc(L(h.name))}</b><span>${esc(L(G.breed[h.breed]))} · ${fmt.age(h.born)} ${t('years')}</span></div><span class="muted">${h.wins} ${t('wins').toLowerCase()}</span></a>`; }).join('')}</div></section>
          <section class="panel"><div class="ph"><h2>${tr('Entered next', 'Prochains engagements', 'المشاركات القادمة')}</h2></div><div class="mini-list">${next.map(e => `<a href="#${e.href}"><span class="dt" style="text-align:center;min-width:44px"><b class="cond" style="font-size:24px;display:block;line-height:1">${fmt.dnum(e.date)}</b><span>${esc(fmt.mon(e.date))}</span></span><div><b>${esc(L(e.name))}</b><span>${esc(L(e.level))} · ${esc(L(G.gov[e.gov]))}</span></div>${ic('chev')}</a>`).join('') || `<div class="empty">${tr('No entries yet', 'Aucun engagement', 'لا مشاركات بعد')}</div>`}</div></section>
        </div>
      </div>
      <p class="foot">${t('sample')}</p></div>`;
    },
  };
  UI.historyOf = historyOf; UI.avatar = avatar;
})();
