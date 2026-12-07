/* Marketplace: listings, listing, sell form, buyer–seller chat */
(() => {
  const { S, tr, t, L, fmt } = I18N;
  const { $, $$, esc, ic, horse, weaveBand, plateBg, discTag, horseName, riderName, ini, toast, repaint, repaintKeepScroll } = UI;
  const PAL = ['#1f7f8a', '#6b3f8f', '#45507a', '#2b6e4f', '#8a5a2b', '#7a2e4d', '#2f4fa3', '#9c4a1a', '#3d5a80'];
  const LH = l => l.h ? { ...G.horses[l.h], hid: l.h } : l;
  const sellerName = l => typeof l.seller === 'string' ? riderName(l.seller) : L(l.seller);
  const kindName = k => ({ rider: tr('Rider', 'Cavalier', 'فارس'), stable: tr('Stable', 'Écurie', 'إسطبل'), owner: tr('Private owner', 'Propriétaire privé', 'مالك خاص') }[k]);
  const plateOf = (l, i) => typeof l.seller === 'string' ? G.riders[l.seller].c : PAL[i % PAL.length];
  const daysAgo = n => tr(n === 1 ? 'Listed yesterday' : `Listed ${n} days ago`, n === 1 ? 'Publiée hier' : `Publiée il y a ${n} jours`, n === 1 ? 'نُشر أمس' : `نُشر منذ ${n} أيام`);
  const saveBtn = (id, cls = 'ghost') => { const on = S.saved.has(id); return `<button class="${cls}" data-act="follow" data-set="saved" data-id="${id}" aria-pressed="${on}" aria-label="${esc(on ? t('saved') : t('save'))}" data-on="${esc(t('saved'))}" data-off="${esc(t('save'))}" title="${esc(on ? t('saved') : t('save'))}">${ic('heart', 'heart')}${cls === 'ghost' ? '' : `<span>${on ? t('saved') : t('save')}</span>`}</button>`; };

  /* ================= LISTINGS ================= */
  const PRICE = () => [['', tr('Any price', 'Tout prix', 'كل الأسعار')], ['20000', tr('Up to 20,000 TND', 'Jusqu’à 20 000 TND', 'حتى 20,000 د.ت')], ['40000', tr('Up to 40,000 TND', 'Jusqu’à 40 000 TND', 'حتى 40,000 د.ت')], ['80000', tr('Up to 80,000 TND', 'Jusqu’à 80 000 TND', 'حتى 80,000 د.ت')]];
  const AGES = () => [['', tr('Any age', 'Tout âge', 'كل الأعمار')], ['3-6', tr('3–6 years', '3 à 6 ans', '3–6 سنوات')], ['7-10', tr('7–10 years', '7 à 10 ans', '7–10 سنوات')], ['11-99', tr('11 and over', '11 ans et plus', '11 سنة فأكثر')]];
  const STARTS = () => [['', tr('Any record', 'Tout palmarès', 'أيّ سجلّ')], ['1', tr('Has competed', 'A déjà couru', 'شارك من قبل')], ['10', tr('10 or more starts', '10 départs ou plus', '10 مشاركات فأكثر')], ['20', tr('20 or more starts', '20 départs ou plus', '20 مشاركة فأكثر')]];
  V.market = {
    title: () => t('market'),
    html: () => {
      const f = S.mk || (S.mk = { q: '', age: '', gov: '', colour: '', d: 'all', starts: '', price: '', sort: 'new' });
      let list = G.listings.map((l, i) => ({ l, h: LH(l), i })).filter(({ l, h }) => {
        const age = fmt.age(h.born), [a, b] = (f.age || '0-99').split('-').map(Number);
        return (!f.q || [h.name.en, h.name.ar].some(n => n.toLowerCase().includes(f.q.toLowerCase()))) && age >= a && age <= b && (!f.gov || h.gov === f.gov) && (!f.colour || h.colour === f.colour) && (f.d === 'all' || h.d === f.d) && (!f.starts || h.starts >= +f.starts) && (!f.price || l.price <= +f.price);
      });
      list.sort((x, y) => f.sort === 'low' ? x.l.price - y.l.price : f.sort === 'high' ? y.l.price - x.l.price : (x.l.days || 0) - (y.l.days || 0));
      const govs = [...new Set(G.listings.map(l => LH(l).gov))];
      return `<div class="wrap">
      <div class="pagehead"><div><h1>${t('market')}</h1><p>${tr('Horses for sale with their competition record attached. Talk to the seller in Galopia.', 'Des chevaux à vendre avec leur palmarès. Échangez avec le vendeur dans Galopia.', 'خيول للبيع مع سجلّها في المسابقات. تحدّث مع البائع داخل Galopia.')}</p></div>
        <div class="cta" style="margin:0"><a class="btn out" href="#chat">${ic('chat')}${tr('Messages', 'Messages', 'الرسائل')}</a><a class="btn red" href="#sell">${ic('plus')}${tr('Sell a horse', 'Vendre un cheval', 'بيع حصان')}</a></div></div>
      <div class="mkgrid">
        <aside class="panel rail" aria-label="${esc(tr('Filters', 'Filtres', 'عوامل التصفية'))}">
          <label class="field"><span>${t('name')}</span><span class="inp">${ic('search')}<input type="search" data-in="mq" value="${esc(f.q)}" placeholder="${esc(tr('Horse name', 'Nom du cheval', 'اسم الحصان'))}"></span></label>
          <label class="field"><span>${t('age')}</span><span class="inp"><select data-in="mf" data-k="age">${AGES().map(([v, n]) => `<option value="${v}" ${f.age === v ? 'selected' : ''}>${n}</option>`).join('')}</select></span></label>
          <label class="field"><span>${t('region')}</span><span class="inp">${ic('pin')}<select data-in="mf" data-k="gov"><option value="">${tr('All of Tunisia', 'Toute la Tunisie', 'كامل تونس')}</option>${govs.map(k => `<option value="${k}" ${f.gov === k ? 'selected' : ''}>${esc(L(G.gov[k]))}</option>`).join('')}</select></span></label>
          <fieldset><legend>${t('colour')}</legend><div class="filters">${['', ...Object.keys(G.colour)].map(k => `<button class="fbtn" data-act="mfb" data-k="colour" data-v="${k}" aria-pressed="${f.colour === k}">${k ? esc(L(G.colour[k])) : t('all')}</button>`).join('')}</div></fieldset>
          <fieldset><legend>${tr('Events entered', 'Épreuves courues', 'التظاهرات المشارَك فيها')}</legend><div class="filters">${['all', 'end', 'sj', 'race'].map(k => `<button class="fbtn" data-act="mfb" data-k="d" data-v="${k}" aria-pressed="${f.d === k}">${k === 'all' ? t('all') : `<span class="disc d-${k}"><i></i></span>${esc(L(G.disc[k]))}`}</button>`).join('')}</div>
            <span class="inp" style="margin-top:4px"><select data-in="mf" data-k="starts" aria-label="${esc(tr('Competition record', 'Palmarès', 'سجلّ المسابقات'))}">${STARTS().map(([v, n]) => `<option value="${v}" ${f.starts === v ? 'selected' : ''}>${n}</option>`).join('')}</select></span></fieldset>
          <label class="field"><span>${tr('Price', 'Prix', 'السعر')}</span><span class="inp"><select data-in="mf" data-k="price">${PRICE().map(([v, n]) => `<option value="${v}" ${f.price === v ? 'selected' : ''}>${n}</option>`).join('')}</select></span></label>
          <button class="lnk" data-act="mclear">${ic('x')}${t('clear')}</button>
        </aside>
        <div>
          <div class="toolbar"><p class="count" role="status" style="padding:0">${tr(`${list.length} horses for sale`, `${list.length} chevaux à vendre`, `${list.length} حصانًا للبيع`)}</p>
            <label class="inp" style="height:36px"><span class="vh">${tr('Sort', 'Trier', 'ترتيب')}</span><select data-in="mf" data-k="sort">${[['new', tr('Newest first', 'Plus récentes', 'الأحدث أولًا')], ['low', tr('Price, low to high', 'Prix croissant', 'السعر تصاعديًا')], ['high', tr('Price, high to low', 'Prix décroissant', 'السعر تنازليًا')]].map(([v, n]) => `<option value="${v}" ${f.sort === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
          ${list.length ? `<div class="cards">${list.map(({ l, h, i }) => `<article class="card" style="position:relative">
            <div class="plt" style="${plateBg(plateOf(l, i))}">${horse(h.f, 7)}${weaveBand(12)}${discTag(h.d).replace('class="disc', 'class="chip disc')}<span class="ph-n">${ic('image')}${l.photos} ${t('photos')}</span></div>
            <div class="bd"><h3><a class="stretch" href="#listing" data-act="go" data-to="listing" data-k="listing" data-v="${l.id}">${esc(L(h.name))}</a></h3><p>${esc(L(G.breed[h.breed]))} · ${esc(L(G.sex[h.sex]))} · ${fmt.age(h.born)} ${t('years')} · ${esc(L(G.colour[h.colour]).toLowerCase())}</p><p>${ic('pin', 'sm')} ${esc(L(G.gov[h.gov]))} · ${h.starts ? tr(`${h.starts} starts, ${h.wins} wins`, `${h.starts} départs, ${h.wins} victoires`, `${h.starts} مشاركة، ${h.wins} انتصارات`) : tr('Not yet raced', 'Pas encore couru', 'لم يشارك بعد')}</p></div>
            <div class="ft"><b class="price" style="font-size:20px">${fmt.tnd(l.price)}</b><span style="position:relative;z-index:1">${saveBtn(l.id)}</span></div></article>`).join('')}</div>`
          : `<div class="panel empty"><b>${tr('No horses match these filters', 'Aucun cheval ne correspond', 'لا توجد خيول تطابق عوامل التصفية')}</b>${tr('Widen the age or price range, or clear the filters.', 'Élargissez l’âge ou le prix, ou effacez les filtres.', 'وسّع نطاق العمر أو السعر، أو امسح عوامل التصفية.')}<button class="btn out sm" data-act="mclear">${t('clear')}</button></div>`}
        </div></div>
      <p class="foot">${t('sample')}</p></div>`;
    },
    act: {
      mfb: (el, root) => { S.mk[el.dataset.k] = el.dataset.v; repaintKeepScroll(root); },
      mclear: (el, root) => { S.mk = null; repaintKeepScroll(root); },
    },
    input: {
      mf: (el, root) => { S.mk[el.dataset.k] = el.value; repaintKeepScroll(root); },
      mq: (el, root) => { S.mk.q = el.value; const p = el.selectionStart; repaintKeepScroll(root); requestAnimationFrame(() => { const i = $('[data-in=mq]', root); if (i) { i.focus(); i.setSelectionRange(p, p); } }); },
    },
  };

  /* ================= LISTING ================= */
  V.listing = {
    title: () => { const l = G.listings.find(x => x.id === S.listing) || G.listings[0]; return L(LH(l).name); },
    html: () => {
      const i = Math.max(0, G.listings.findIndex(x => x.id === S.listing)), l = G.listings[i], h = LH(l), pic = S.pic || 0, frames = [h.f, (h.f + 3) % 11, (h.f + 6) % 11, (h.f + 8) % 11, (h.f + 1) % 11, (h.f + 5) % 11].slice(0, Math.min(6, l.photos));
      const hist = h.hid ? UI.historyOf(h.hid).filter(x => !x.live).slice(0, 5) : [], chat = G.chats.find(c => c.listing === l.id);
      const note = l.note ? L(l.note) : tr(`${L(h.name)} is ready to go to a new home. Ask the seller for videos, the passport and the vet history.`, `${L(h.name)} est prêt pour une nouvelle maison. Demandez au vendeur des vidéos, le passeport et l’historique vétérinaire.`, `${L(h.name)} جاهز لبيت جديد. اطلب من البائع مقاطع فيديو وجواز الحصان وسجلّه البيطري.`);
      return `<div class="wrap">
      <div class="ehead" style="padding-bottom:0"><nav class="crumb" aria-label="${esc(tr('Breadcrumb', 'Fil d’Ariane', 'مسار التنقّل'))}"><a href="#market">${t('market')}</a><span aria-hidden="true">/</span><span>${esc(L(h.name))}</span></nav></div>
      <div class="lst">
        <div class="stack">
          <div class="gallery"><div class="big" style="${plateBg(plateOf(l, i))}" role="img" aria-label="${esc(tr(`Photo ${pic + 1} of ${l.photos}`, `Photo ${pic + 1} sur ${l.photos}`, `الصورة ${pic + 1} من ${l.photos}`))}">${horse(frames[pic], 2.4)}${weaveBand(22)}</div>
            <div class="tn">${frames.map((f, k) => `<button data-act="pic" data-v="${k}" aria-pressed="${k === pic}" aria-label="${esc(tr(`Photo ${k + 1}`, `Photo ${k + 1}`, `الصورة ${k + 1}`))}" style="${plateBg(plateOf(l, i))}">${horse(f, 9)}</button>`).join('')}</div></div>
          <section class="panel"><div class="ph"><h2>${tr('From the seller', 'Le mot du vendeur', 'من البائع')}</h2><p>${esc(daysAgo(l.days))}</p></div><p style="margin:0;padding:16px 18px">${esc(note)}</p></section>
          <section class="panel guard tscroll"><div class="ph"><div><h2>${tr('Competition record', 'Palmarès', 'سجلّ المسابقات')}</h2><p>${tr('From federation results, not entered by the seller', 'Issu des résultats fédéraux, pas saisi par le vendeur', 'من نتائج الجامعة، وليس من إدخال البائع')}</p></div>${h.hid ? `<a class="lnk" href="#horse" data-act="go" data-to="horse" data-k="horse" data-v="${h.hid}">${tr('Full record', 'Fiche complète', 'السجلّ الكامل')}${ic('arrow')}</a>` : ''}</div>
            <div class="recgrid"><div><small>${t('starts')}</small><strong>${h.starts}</strong></div><div><small>${t('wins')}</small><strong>${h.wins}</strong></div><div><small>${t('discipline')}</small><strong style="font-size:20px">${esc(L(G.disc[h.d]))}</strong></div><div><small>${tr('Last start', 'Dernier départ', 'آخر مشاركة')}</small><strong style="font-size:20px">${hist[0] ? esc(fmt.date(hist[0].date, { month: 'short', year: 'numeric' })) : '—'}</strong></div></div>
            ${hist.length ? `<table><thead><tr><th>${t('date')}</th><th>${t('event')}</th><th>${t('result')}</th></tr></thead><tbody>${hist.map(x => `<tr><td style="white-space:nowrap">${esc(fmt.date(x.date))}</td><td class="nm"><b>${esc(x.ev)}</b><span>${esc(x.lvl)}</span></td><td>${x.out ? `<span class="res o">${tr('Failed to qualify', 'Éliminé', 'غير مؤهَّل')}</span>` : `<span class="res ${x.res === 1 ? 'w' : ''}">${fmt.ord(x.res)}</span>`}</td></tr>`).join('')}</tbody></table>`
              : `<div class="empty">${h.starts ? tr('Results before 2026 are being imported from the federation archive.', 'Les résultats antérieurs à 2026 sont en cours d’import depuis les archives fédérales.', 'يجري استيراد النتائج السابقة لسنة 2026 من أرشيف الجامعة.') : tr('This horse hasn’t competed yet.', 'Ce cheval n’a pas encore couru.', 'لم يشارك هذا الحصان في أي مسابقة بعد.')}</div>`}
          </section>
        </div>
        <aside class="panel buy">
          ${discTag(h.d)}<h1>${esc(L(h.name))}</h1>
          <div class="price">${fmt.tnd(l.price)}</div>
          <div class="fx" style="margin:0"><div><small>${t('breed')}</small><span>${esc(L(G.breed[h.breed]))}</span></div><div><small>${tr('Sex', 'Sexe', 'الجنس')}</small><span>${esc(L(G.sex[h.sex]))}</span></div><div><small>${t('age')}</small><span>${fmt.age(h.born)} ${t('years')}</span></div><div><small>${t('colour')}</small><span>${esc(L(G.colour[h.colour]))}</span></div><div><small>${t('region')}</small><span>${esc(L(G.gov[h.gov]))}</span></div><div><small>${tr('Photos', 'Photos', 'الصور')}</small><span>${l.photos}</span></div></div>
          ${h.starts ? `<p class="verified">${ic('shield')}${tr('Record verified against federation results', 'Palmarès vérifié avec les résultats fédéraux', 'السجلّ مُطابَق مع نتائج الجامعة')}</p>` : ''}
          <div class="cta" style="margin:0"><a class="btn red" style="flex:1" href="#chat" data-act="go" data-to="chat" data-k="chat" data-v="${chat ? chat.id : 'new:' + l.id}">${ic('chat')}${t('message')}</a>${saveBtn(l.id, 'btn out')}</div>
          <div class="seller">${typeof l.seller === 'string' ? UI.avatar(l.seller) : `<span class="avr" style="background:${plateOf(l, i)}" aria-hidden="true">${esc(ini(l.seller.en))}</span>`}<div><b>${esc(sellerName(l))}</b><span>${esc(kindName(l.kind))} · ${tr('usually replies within an hour', 'répond en général sous une heure', 'يردّ عادةً خلال ساعة')}</span></div></div>
          <div class="note" style="padding:12px 0 0">${ic('alert')}<span>${tr('Meet at the stable and book a vet check before you pay. Galopia never asks for payment in chat.', 'Rencontrez le vendeur à l’écurie et faites une visite vétérinaire avant de payer. Galopia ne demande jamais de paiement dans les messages.', 'التقِ بالبائع في الإسطبل واحجز فحصًا بيطريًا قبل الدفع. Galopia لا يطلب الدفع أبدًا عبر المحادثة.')}</span></div>
        </aside>
      </div>
      <p class="foot">${t('sample')}</p></div>`;
    },
    act: { pic: (el, root) => { S.pic = +el.dataset.v; repaintKeepScroll(root); } },
  };

  /* ================= SELL ================= */
  const OWN = ['barq2', 'nejma'];
  const draft = () => S.draft || (S.draft = { horse: 'barq2', manual: false, name: '', breed: 'pa', sex: 'g', colour: 'grey', born: '2018', price: '', nego: true, gov: 'tunis', note: '', files: [], errors: {}, state: '' });
  const previewOf = d => { const h = d.manual ? { name: { en: d.name || tr('Horse name', 'Nom du cheval', 'اسم الحصان') }, breed: d.breed, sex: d.sex, colour: d.colour, born: +d.born || 2018, d: 'end', f: 4, starts: 0, wins: 0 } : G.horses[d.horse]; return h; };
  function previewCard(d) {
    const h = previewOf(d);
    return `<article class="card"><div class="plt" style="${plateBg('#4656B0')}">${horse(h.f, 7)}${d.files.length ? `<span class="ph-n">${ic('image')}${d.files.length} ${t('photos')}</span>` : ''}</div>
      <div class="bd"><h3>${esc(L(h.name))}</h3><p>${esc(L(G.breed[h.breed]))} · ${esc(L(G.sex[h.sex]))} · ${fmt.age(h.born)} ${t('years')}</p><p>${ic('pin', 'sm')} ${esc(L(G.gov[d.gov]))}${h.starts ? ` · ${tr(`${h.starts} starts`, `${h.starts} départs`, `${h.starts} مشاركة`)}` : ''}</p></div>
      <div class="ft"><b class="price" style="font-size:20px">${d.price ? fmt.tnd(+d.price) : tr('Price', 'Prix', 'السعر')}</b>${d.nego ? `<span>${tr('Negotiable', 'Négociable', 'قابل للتفاوض')}</span>` : ''}</div></article>`;
  }
  const err = (d, k, m) => `<span class="err" id="e-${k}">${ic('alert', 'sm')}${d.errors[k] ? esc(m) : ''}</span>`;
  V.sell = {
    title: () => tr('Sell a horse', 'Vendre un cheval', 'بيع حصان'),
    html: () => {
      const d = draft();
      if (d.state === 'done') return `<div class="wrap"><div class="panel empty" style="margin-top:24px;padding:48px 20px">${ic('check')}<b style="font-size:24px;font-family:var(--cond)">${tr('Your listing is live', 'Votre annonce est en ligne', 'عرضك منشور الآن')}</b>${tr('Buyers can now see it and message you. We’ll notify you of each message.', 'Les acheteurs peuvent la voir et vous écrire. Vous serez notifié à chaque message.', 'يمكن للمشترين رؤيته ومراسلتك الآن. سنُعلمك بكل رسالة.')}<div class="cta" style="justify-content:center"><a class="btn red" href="#market">${tr('See the marketplace', 'Voir le marché', 'تصفّح السوق')}</a><button class="btn out" data-act="sellnew">${tr('Sell another horse', 'Vendre un autre cheval', 'بيع حصان آخر')}</button></div></div></div>`;
      return `<div class="wrap">
      <div class="pagehead"><div><nav class="crumb" aria-label="${esc(tr('Breadcrumb', 'Fil d’Ariane', 'مسار التنقّل'))}"><a href="#market">${t('market')}</a><span aria-hidden="true">/</span><span>${tr('Sell', 'Vendre', 'بيع')}</span></nav><h1>${tr('Sell a horse', 'Vendre un cheval', 'بيع حصان')}</h1><p>${tr('Registered horses bring their competition record with them. Buyers trust that more than any description.', 'Les chevaux enregistrés apportent leur palmarès. Les acheteurs s’y fient plus qu’à toute description.', 'الخيول المسجّلة تأتي بسجلّها في المسابقات، والمشترون يثقون به أكثر من أي وصف.')}</p></div></div>
      <div class="sellgrid">
        <form class="panel" data-act="publish" novalidate>
          ${Object.keys(d.errors).length ? `<div style="padding:16px 20px 0"><div class="alert" role="alert">${ic('alert')}<span>${tr('Check the highlighted fields before publishing.', 'Vérifiez les champs signalés avant de publier.', 'تحقّق من الحقول المُعلَّمة قبل النشر.')}</span></div></div>` : ''}
          <section class="form-sec"><h3>1 · ${tr('Which horse?', 'Quel cheval ?', 'أيّ حصان؟')}</h3>
            ${d.manual ? `<div class="two">
              <label class="field ${d.errors.name ? 'bad' : ''}"><span>${t('name')}</span><span class="inp"><input data-in="dv" data-k="name" value="${esc(d.name)}" aria-describedby="e-name" required></span>${err(d, 'name', tr('Enter the horse’s name', 'Indiquez le nom du cheval', 'أدخل اسم الحصان'))}</label>
              <label class="field"><span>${tr('Year foaled', 'Année de naissance', 'سنة الولادة')}</span><span class="inp"><input data-in="dv" data-k="born" inputmode="numeric" value="${esc(d.born)}"></span></label>
              <label class="field"><span>${t('breed')}</span><span class="inp"><select data-in="dv" data-k="breed">${Object.keys(G.breed).map(k => `<option value="${k}" ${d.breed === k ? 'selected' : ''}>${esc(L(G.breed[k]))}</option>`).join('')}</select></span></label>
              <label class="field"><span>${tr('Sex', 'Sexe', 'الجنس')}</span><span class="inp"><select data-in="dv" data-k="sex">${Object.keys(G.sex).map(k => `<option value="${k}" ${d.sex === k ? 'selected' : ''}>${esc(L(G.sex[k]))}</option>`).join('')}</select></span></label>
              <label class="field"><span>${t('colour')}</span><span class="inp"><select data-in="dv" data-k="colour">${Object.keys(G.colour).map(k => `<option value="${k}" ${d.colour === k ? 'selected' : ''}>${esc(L(G.colour[k]))}</option>`).join('')}</select></span></label></div>
              <button type="button" class="lnk" data-act="manual">${tr('Choose a registered horse instead', 'Choisir plutôt un cheval enregistré', 'اختر حصانًا مسجّلًا بدلًا من ذلك')}</button>`
            : `<p class="small" style="margin:0">${tr('Horses registered to you', 'Chevaux enregistrés à votre nom', 'الخيول المسجّلة باسمك')}</p>
              <div class="pick" role="radiogroup">${OWN.map(id => { const h = G.horses[id]; return `<button type="button" role="radio" data-act="pickh" data-v="${id}" aria-pressed="${d.horse === id}" aria-checked="${d.horse === id}"><span class="thumb" style="${plateBg(G.riders[h.rider].c)}">${horse(h.f, 10)}</span><span><b>${esc(L(h.name))}</b><span>${esc(L(G.breed[h.breed]))} · ${fmt.age(h.born)} ${t('years')} · ${tr(`${h.starts} starts`, `${h.starts} départs`, `${h.starts} مشاركة`)}</span></span></button>`; }).join('')}</div>
              <button type="button" class="lnk" data-act="manual">${tr('Not registered? Enter the details by hand', 'Non enregistré ? Saisissez les informations', 'غير مسجّل؟ أدخل البيانات يدويًا')}</button>`}
          </section>
          <section class="form-sec"><h3>2 · ${tr('Price and location', 'Prix et lieu', 'السعر والمكان')}</h3>
            <div class="two">
              <label class="field ${d.errors.price ? 'bad' : ''}"><span>${tr('Asking price', 'Prix demandé', 'السعر المطلوب')}</span><span class="inp"><span class="pre">TND</span><input data-in="dv" data-k="price" inputmode="numeric" value="${esc(d.price)}" placeholder="25000" aria-describedby="e-price" required></span>${err(d, 'price', tr('Enter a price of at least 500 TND, numbers only', 'Indiquez un prix d’au moins 500 TND, en chiffres', 'أدخل سعرًا لا يقلّ عن 500 د.ت، بالأرقام فقط'))}</label>
              <label class="field"><span>${tr('Where the horse is kept', 'Où se trouve le cheval', 'مكان إقامة الحصان')}</span><span class="inp">${ic('pin')}<select data-in="dv" data-k="gov">${Object.keys(G.gov).map(k => `<option value="${k}" ${d.gov === k ? 'selected' : ''}>${esc(L(G.gov[k]))}</option>`).join('')}</select></span></label>
            </div>
            <label class="check"><input type="checkbox" data-in="dv" data-k="nego" ${d.nego ? 'checked' : ''}>${tr('Open to offers', 'Ouvert aux offres', 'قابل للتفاوض')}</label>
          </section>
          <section class="form-sec"><h3>3 · ${tr('Photos', 'Photos', 'الصور')}</h3>
            <label class="drop ${d.errors.files ? 'bad' : ''}" data-drop>${ic('upload')}<b>${tr('Add photos', 'Ajouter des photos', 'أضف صورًا')}</b><span>${tr('Side-on in good light, the legs, and the horse moving. Up to 12.', 'De profil en bonne lumière, les membres, et le cheval en mouvement. Jusqu’à 12.', 'من الجانب في إضاءة جيّدة، والأرجل، والحصان أثناء الحركة. حتى 12 صورة.')}</span><input type="file" accept="image/*" multiple class="vh" data-in="files"></label>
            ${d.files.length ? `<div class="files">${d.files.map(n => `<span>${esc(n)}</span>`).join('')}</div>` : ''}
            ${d.errors.files ? `<span class="err" style="display:flex;color:var(--red-t);font-size:12.5px;font-weight:600;gap:6px">${ic('alert', 'sm')}${tr('Add at least one photo', 'Ajoutez au moins une photo', 'أضف صورة واحدة على الأقل')}</span>` : ''}
          </section>
          <section class="form-sec"><h3>4 · ${tr('Description', 'Description', 'الوصف')}</h3>
            <label class="field"><span class="vh">${tr('Description', 'Description', 'الوصف')}</span><span class="inp ta"><textarea data-in="dv" data-k="note" maxlength="600" placeholder="${esc(tr('Temperament, training, why you’re selling…', 'Caractère, dressage, raison de la vente…', 'الطباع، التدريب، سبب البيع…'))}">${esc(d.note)}</textarea></span><small data-count>${d.note.length} / 600</small></label>
          </section>
          <div class="formbar"><button type="button" class="btn out" data-act="sellsave">${tr('Save draft', 'Enregistrer le brouillon', 'حفظ المسودّة')}</button><button class="btn red" type="submit" ${d.state === 'busy' ? 'aria-busy="true"' : ''}>${d.state === 'busy' ? tr('Publishing', 'Publication', 'جارٍ النشر') : tr('Publish listing', 'Publier l’annonce', 'انشر العرض')}</button></div>
        </form>
        <aside class="stack" style="position:sticky;top:80px">
          <p class="small" style="margin:0">${tr('Preview', 'Aperçu', 'معاينة')}</p>
          <div data-preview>${previewCard(d)}</div>
          <div class="panel" style="padding:14px 16px;font-size:13.5px;color:var(--ink-3)">${ic('chat')} ${tr('Buyers message you in Galopia. Your phone number stays private unless you share it.', 'Les acheteurs vous écrivent dans Galopia. Votre numéro reste privé sauf si vous le partagez.', 'يراسلك المشترون داخل Galopia. يبقى رقم هاتفك خاصًا ما لم تشاركه.')}</div>
        </aside>
      </div></div>`;
    },
    act: {
      pickh: (el, root) => { draft().horse = el.dataset.v; repaintKeepScroll(root); },
      manual: (el, root) => { const d = draft(); d.manual = !d.manual; d.errors = {}; repaintKeepScroll(root); },
      sellsave: () => toast(tr('Draft saved', 'Brouillon enregistré', 'حُفظت المسودّة')),
      sellnew: (el, root) => { S.draft = null; repaint(root); },
      publish: (el, root) => {
        const d = draft(); d.errors = {};
        if (d.manual && !d.name.trim()) d.errors.name = 1;
        if (!/^\d+$/.test(String(d.price).replace(/[\s,.]/g, '')) || +String(d.price).replace(/[\s,.]/g, '') < 500) d.errors.price = 1;
        if (!d.files.length) d.errors.files = 1;
        if (Object.keys(d.errors).length) { repaintKeepScroll(root); requestAnimationFrame(() => $('.bad input, .bad', root)?.scrollIntoView({ block: 'center' })); return; }
        d.state = 'busy'; repaintKeepScroll(root); setTimeout(() => { d.state = 'done'; repaint(root); }, 1100);
      },
    },
    input: {
      dv: (el, root) => { const d = draft(); d[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; if (d.errors[el.dataset.k]) { delete d.errors[el.dataset.k]; el.closest('.field')?.classList.remove('bad'); }
        $('[data-preview]', root).innerHTML = previewCard(d); const c = $('[data-count]', root); if (c) c.textContent = `${d.note.length} / 600`; },
      files: (el, root) => { const d = draft(); d.files = [...el.files].slice(0, 12).map(f => f.name); delete d.errors.files; repaintKeepScroll(root); },
    },
  };

  /* ================= CHAT ================= */
  const convos = () => G.chats.concat(S.newChats || []);
  const thread = c => (c.msgs || []).concat(S.sent[c.id] || []);
  function recCard(id) {
    const h = G.horses[id], hist = UI.historyOf(id).filter(x => !x.live && !x.out);
    return `<a href="#horse" data-act="go" data-to="horse" data-k="horse" data-v="${id}"><span class="thumb" style="${plateBg(G.riders[h.rider].c)}">${horse(h.f, 9)}</span><span><b>${esc(L(h.name))}</b><span class="muted" style="font-size:12.5px;display:block">${tr('Competition record', 'Palmarès', 'سجلّ المسابقات')} · ${tr('verified', 'vérifié', 'موثّق')}</span></span></a>
      <div class="rs"><div><small>${t('starts')}</small><strong>${h.starts}</strong></div><div><small>${t('wins')}</small><strong>${h.wins}</strong></div><div><small>${tr('Best', 'Meilleure', 'الأفضل')}</small><strong>${hist.length ? fmt.n(Math.max(...hist.map(x => x.spd || 0)), 1) : '—'}</strong></div></div>`;
  }
  V.chat = {
    title: () => tr('Messages', 'Messages', 'الرسائل'),
    html: ctx => {
      let id = S.chat;
      if (id && id.startsWith('new:')) { const lid = id.slice(4); S.newChats = S.newChats || []; if (!S.newChats.find(c => c.id === id)) { const l = G.listings.find(x => x.id === lid); S.newChats.unshift({ id, with: l.seller, listing: lid, unread: 0, time: '', msgs: [], fresh: true }); } }
      const all = convos(), c = all.find(x => x.id === id) || all[0]; S.read.add(c.id);
      const l = G.listings.find(x => x.id === c.listing), h = LH(l), who = typeof c.with === 'string' ? riderName(c.with) : L(c.with), msgs = thread(c);
      const showList = ctx.phone ? S.chatList : false;
      return `${ctx.phone ? '' : `<div class="wrap"><div class="pagehead" style="padding-bottom:0"><div><h1>${tr('Messages', 'Messages', 'الرسائل')}</h1></div></div>`}
      <div class="panel chat ${showList ? 'list' : ''}" ${ctx.phone ? '' : ''}>
        <nav class="convos" aria-label="${esc(tr('Conversations', 'Conversations', 'المحادثات'))}"><div class="ph"><h2>${tr('Conversations', 'Conversations', 'المحادثات')}</h2></div>
          ${all.map(x => { const xl = G.listings.find(y => y.id === x.listing), xh = LH(xl), xw = typeof x.with === 'string' ? riderName(x.with) : L(x.with), last = thread(x).slice(-1)[0];
            return `<button class="convo" data-act="openc" data-v="${x.id}" aria-current="${x.id === c.id}">${typeof x.with === 'string' ? UI.avatar(x.with) : `<span class="avr" style="background:#45507a" aria-hidden="true">${esc(ini(x.with.en))}</span>`}<span><b>${esc(xw)}</b><span>${esc(L(xh.name))} · ${esc(last ? (last.rec ? tr('Shared a record', 'A partagé un palmarès', 'شارك سجلًّا') : L(last.x)) : x.last ? L(x.last) : tr('New conversation', 'Nouvelle conversation', 'محادثة جديدة'))}</span></span><span class="tm">${esc(last ? last.t : L(x.time))}${x.unread && !S.read.has(x.id) ? `<span class="unread">${x.unread}</span>` : ''}</span></button>`; }).join('')}
        </nav>
        <section class="thread" aria-label="${esc(who)}">
          <div class="thead"><button class="ghost back" data-act="chatlist" aria-label="${esc(t('back'))}">${ic('back')}</button>${typeof c.with === 'string' ? UI.avatar(c.with) : `<span class="avr" style="background:#45507a" aria-hidden="true">${esc(ini(c.with.en))}</span>`}<div><b>${esc(who)}</b><span>${esc(L(h.name))} · ${fmt.tnd(l.price)}</span></div><a class="lnk" href="#listing" data-act="go" data-to="listing" data-k="listing" data-v="${l.id}">${tr('Listing', 'Annonce', 'العرض')}${ic('arrow')}</a></div>
          <div class="msgs" data-msgs aria-live="polite">
            ${msgs.length ? `<span class="day">${tr('Today', 'Aujourd’hui', 'اليوم')}</span>${msgs.map(m => m.rec ? `<div class="msg rec">${recCard(m.rec)}<time>${m.t}</time></div>` : `<div class="msg ${m.me ? 'me' : ''} ${m.sending ? 'sending' : ''}">${esc(L(m.x))}<time>${m.t}${m.sending ? ` · ${tr('sending', 'envoi', 'جارٍ الإرسال')}` : ''}</time></div>`).join('')}${S.typing === c.id ? `<div class="typing" aria-label="${esc(tr('typing', 'écrit', 'يكتب'))}"><i></i><i></i><i></i></div>` : ''}`
              : `<div class="empty" style="margin:auto"><b>${tr(`Ask ${who} about ${L(h.name)}`, `Posez vos questions à ${who} sur ${L(h.name)}`, `اسأل ${who} عن ${L(h.name)}`)}</b>${tr('Good first questions: vet history, why they’re selling, and when you can visit.', 'Bonnes premières questions : historique vétérinaire, raison de la vente, date de visite.', 'أسئلة أولى جيّدة: السجلّ البيطري، سبب البيع، وموعد الزيارة.')}</div>`}
          </div>
          <form class="compose" data-act="send"><label class="inp"><span class="vh">${tr('Message', 'Message', 'رسالة')}</span><input data-compose placeholder="${esc(tr('Write a message', 'Écrire un message', 'اكتب رسالة'))}" autocomplete="off"></label><button class="btn red" style="width:42px;padding:0" aria-label="${esc(tr('Send', 'Envoyer', 'إرسال'))}">${ic('send')}</button></form>
        </section>
      </div>${ctx.phone ? '' : `<p class="foot">${t('sample')}</p></div>`}`;
    },
    mount: root => { const m = $('[data-msgs]', root); if (m) m.scrollTop = m.scrollHeight; UI.refreshHeader(); },
    act: {
      openc: (el, root) => { S.chat = el.dataset.v; S.chatList = false; repaint(root); },
      chatlist: (el, root) => { S.chatList = true; repaint(root); },
      send: (el, root) => {
        const inp = $('[data-compose]', root), x = inp.value.trim(); if (!x) { inp.focus(); return; }
        const c = convos().find(y => y.id === (S.chat || 'c1')) || convos()[0], now = G.clock().slice(0, 5), m = { me: true, t: now, x, sending: true };
        (S.sent[c.id] = S.sent[c.id] || []).push(m); repaint(root);
        setTimeout(() => { m.sending = false; $$('[data-root=chat]').forEach(r => repaint(r)); requestAnimationFrame(() => $('[data-root=chat] [data-compose]')?.focus()); }, 600);
        if (c.id === 'c1' && !S.replied) { S.replied = true; setTimeout(() => { S.typing = 'c1'; $$('[data-root=chat]').forEach(r => repaint(r)); }, 1200);
          setTimeout(() => { S.typing = null; S.sent.c1.push({ me: false, t: G.clock().slice(0, 5), x: { en: 'Perfect. See you Saturday at 10:00. I’ll send the stable location.', fr: 'Parfait. À samedi 10 h. Je vous envoie la localisation de l’écurie.', ar: 'ممتاز. نلتقي يوم السبت على الساعة العاشرة. سأرسل لك موقع الإسطبل.' } }); $$('[data-root=chat]').forEach(r => repaint(r)); }, 3200); }
      },
    },
  };
})();
