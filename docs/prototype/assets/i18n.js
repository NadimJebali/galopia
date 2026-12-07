/* Galopia i18n: EN · FR · AR. Shared words live in DICT; one-off copy is written in place as tr(en, fr, ar).
   Digits stay Western (0–9) in every language: all Intl formatters use the "latn" numbering system. */
window.I18N = (() => {
  const store = {
    get(k, d) { try { const v = localStorage.getItem('galopia-' + k); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('galopia-' + k, v); } catch { /* storage blocked: choice lasts this visit */ } },
  };
  const S = { lang: store.get('lang', 'en'), theme: store.get('theme', 'dark'), logo: store.get('brand', 'word') };
  if (!['en', 'fr', 'ar'].includes(S.lang)) S.lang = 'en';
  if (!['dark', 'light'].includes(S.theme)) S.theme = 'dark';
  if (!['horse', 'weave', 'word', 'kufic', 'bi'].includes(S.logo)) S.logo = 'word';
  const idx = () => ({ en: 0, fr: 1, ar: 2 }[S.lang]);
  const tr = (en, fr, ar) => [en, fr ?? en, ar ?? en][idx()];
  /* a data value: plain string, or {en, fr, ar} */
  const L = v => v == null ? '' : typeof v === 'string' || typeof v === 'number' ? String(v) : (v[S.lang] ?? v.en);
  const locale = () => ({ en: 'en-GB', fr: 'fr-FR', ar: 'ar-TN' }[S.lang]) + '-u-nu-latn';
  const d = s => new Date(s + 'T12:00:00');
  const fmt = {
    date: (s, o = { day: 'numeric', month: 'short', year: 'numeric' }) => new Intl.DateTimeFormat(locale(), o).format(d(s)),
    day: s => new Intl.DateTimeFormat(locale(), { weekday: 'short' }).format(d(s)),
    mon: s => new Intl.DateTimeFormat(locale(), { month: 'short' }).format(d(s)),
    month: s => new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).format(d(s)),
    dnum: s => String(d(s).getDate()),
    n: (v, f = 0) => new Intl.NumberFormat(locale(), { minimumFractionDigits: f, maximumFractionDigits: f }).format(v),
    tnd: v => tr(`${fmt.n(v)} TND`, `${fmt.n(v)} TND`, `${fmt.n(v)} د.ت`),
    ord: n => tr(n + ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10 * (Math.floor(n % 100 / 10) !== 1)] || 'th'), n === 1 ? '1er' : n + 'e', `${n}`),
    age: born => 2026 - born,
  };

  const DICT = {
    home: ['Home', 'Accueil', 'الرئيسية'], events: ['Events', 'Événements', 'التظاهرات'], riders: ['Riders', 'Cavaliers', 'الفرسان'],
    horses: ['Horses', 'Chevaux', 'الخيول'], market: ['Marketplace', 'Marché', 'السوق'], profile: ['Profile', 'Profil', 'الملف'],
    live: ['Live', 'En direct', 'مباشر'], LIVE: ['LIVE', 'DIRECT', 'مباشر'], search: ['Horses, riders, events', 'Chevaux, cavaliers, épreuves', 'خيول، فرسان، تظاهرات'],
    all: ['All', 'Tous', 'الكل'], follow: ['Follow', 'Suivre', 'متابعة'], following: ['Following', 'Suivi', 'تتابعه'],
    followEvent: ['Follow event', 'Suivre l’épreuve', 'تابع التظاهرة'], followHorse: ['Follow horse', 'Suivre ce cheval', 'تابع الحصان'], followRider: ['Follow rider', 'Suivre ce cavalier', 'تابع الفارس'],
    km: ['km', 'km', 'كم'], kmh: ['km/h', 'km/h', 'كم/س'], bpm: ['bpm', 'bpm', 'ن/د'],
    pos: ['Pos', 'Pos.', 'المركز'], bib: ['Bib', 'Dossard', 'الرقم'], horseRider: ['Horse / rider', 'Cheval / cavalier', 'الحصان / الفارس'],
    gap: ['Gap', 'Écart', 'الفارق'], avg: ['Avg', 'Moy.', 'المعدّل'], gateHr: ['Gate HR', 'FC contrôle', 'النبض عند البوابة'],
    leader: ['Leader', 'Leader', 'المتصدّر'], hold: ['Hold', 'Arrêt', 'توقّف'], ftq: ['FTQ', 'Éliminé', 'غير مؤهَّل'],
    breed: ['Breed', 'Race', 'السلالة'], age: ['Age', 'Âge', 'العمر'], years: ['years', 'ans', 'سنوات'], colour: ['Colour', 'Robe', 'اللون'],
    region: ['Governorate', 'Gouvernorat', 'الولاية'], discipline: ['Discipline', 'Discipline', 'الاختصاص'], name: ['Name', 'Nom', 'الاسم'],
    starts: ['Starts', 'Départs', 'المشاركات'], wins: ['Wins', 'Victoires', 'الانتصارات'], podiums: ['Podiums', 'Podiums', 'منصّات التتويج'],
    owner: ['Owner', 'Propriétaire', 'المالك'], rider: ['Rider', 'Cavalier', 'الفارس'], club: ['Club / stable', 'Club / écurie', 'النادي / الإسطبل'],
    date: ['Date', 'Date', 'التاريخ'], event: ['Event', 'Épreuve', 'التظاهرة'], result: ['Result', 'Résultat', 'النتيجة'],
    seeAll: ['See all', 'Tout voir', 'عرض الكل'], clear: ['Clear filters', 'Effacer les filtres', 'مسح عوامل التصفية'],
    sample: ['Sample data: riders, horses, owners, times, prices and results are invented. Venues are real.', 'Données fictives : cavaliers, chevaux, propriétaires, temps, prix et résultats sont inventés. Les lieux sont réels.', 'بيانات تجريبية: الفرسان والخيول والمالكون والأوقات والأسعار والنتائج متخيَّلة. الأماكن حقيقية.'],
    updated: ['Updated', 'Mis à jour', 'آخر تحديث'], sAgo: ['s ago', 's', 'ث'], justNow: ['just now', 'à l’instant', 'الآن'],
    timeOfDay: ['Time of day', 'Heure', 'الساعة'], forSale: ['For sale', 'À vendre', 'للبيع'], message: ['Message seller', 'Écrire au vendeur', 'راسل البائع'],
    save: ['Save', 'Enregistrer', 'حفظ'], saved: ['Saved', 'Enregistré', 'محفوظ'], cancel: ['Cancel', 'Annuler', 'إلغاء'], back: ['Back', 'Retour', 'رجوع'],
    entries: ['entries', 'engagés', 'مشاركًا'], entered: ['entered', 'engagés', 'مسجّلًا'], open: ['Entries open', 'Engagements ouverts', 'التسجيل مفتوح'],
    status: ['Status', 'Statut', 'الحالة'], light: ['Light', 'Clair', 'فاتح'], dark: ['Dark', 'Sombre', 'داكن'],
    toLight: ['Switch to light mode', 'Passer en mode clair', 'التبديل إلى الوضع الفاتح'], toDark: ['Switch to dark mode', 'Passer en mode sombre', 'التبديل إلى الوضع الداكن'],
    language: ['Language', 'Langue', 'اللغة'], notifications: ['Notifications', 'Notifications', 'الإشعارات'], signIn: ['Sign in', 'Se connecter', 'تسجيل الدخول'],
    screens: ['Screens', 'Écrans', 'الشاشات'], vetGate: ['Vet gate', 'Contrôle vétérinaire', 'البوابة البيطرية'], finish: ['Finish', 'Arrivée', 'الوصول'],
    sold: ['Sold by', 'Vendu par', 'يبيعه'], photos: ['photos', 'photos', 'صور'], loop: ['Loop', 'Boucle', 'الحلقة'],
  };
  const t = k => { const v = DICT[k]; if (!v) { console.warn('i18n: missing', k); return k; } return v[idx()]; };

  return { S, store, tr, t, L, fmt, locale };
})();
