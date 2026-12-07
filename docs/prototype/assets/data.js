/* Galopia sample data: synthetic. Venues and governorates are real Tunisian places;
   every rider, horse, owner, time, price and result is invented for the design prototype.
   Text that differs by language is an object {en, fr, ar}; names keep one Latin spelling for en/fr. */
window.G = (() => {
  const L = (en, fr, ar) => ({ en, fr: fr || en, ar: ar || en });
  const N = (en, ar) => ({ en, fr: en, ar });

  const gov = {
    tunis: L('Tunis', 'Tunis', 'تونس'), ariana: L('Ariana', 'Ariana', 'أريانة'), nabeul: L('Nabeul', 'Nabeul', 'نابل'),
    sousse: L('Sousse', 'Sousse', 'سوسة'), monastir: L('Monastir', 'Monastir', 'المنستير'), sfax: L('Sfax', 'Sfax', 'صفاقس'),
    kairouan: L('Kairouan', 'Kairouan', 'القيروان'), kef: L('Le Kef', 'Le Kef', 'الكاف'), gafsa: L('Gafsa', 'Gafsa', 'قفصة'),
    tozeur: L('Tozeur', 'Tozeur', 'توزر'), kebili: L('Kebili', 'Kébili', 'قبلي'), bizerte: L('Bizerte', 'Bizerte', 'بنزرت'),
    manouba: L('Manouba', 'Manouba', 'منوبة'), zaghouan: L('Zaghouan', 'Zaghouan', 'زغوان'), medenine: L('Medenine', 'Médenine', 'مدنين'),
  };
  const disc = { end: L('Endurance', 'Endurance', 'القدرة والتحمّل'), sj: L('Show jumping', 'Saut d’obstacles', 'قفز الحواجز'), race: L('Racing', 'Courses', 'السباق') };
  const breed = {
    pa: L('Purebred Arabian', 'Pur-sang arabe', 'عربي أصيل'), aa: L('Anglo-Arab', 'Anglo-arabe', 'أنجلو عربي'),
    ab: L('Arab-Barb', 'Arabe-barbe', 'عربي بربري'), barb: L('Barb', 'Barbe', 'بربري'),
    sf: L('Selle Français', 'Selle français', 'سرج فرنسي'), kwpn: L('KWPN', 'KWPN', 'هولندي KWPN'),
  };
  const sex = { g: L('Gelding', 'Hongre', 'مخصي'), m: L('Mare', 'Jument', 'فرس'), s: L('Stallion', 'Étalon', 'فحل') };
  const colour = { grey: L('Grey', 'Gris', 'أشهب'), bay: L('Bay', 'Bai', 'كميت'), chestnut: L('Chestnut', 'Alezan', 'أشقر'), black: L('Black', 'Noir', 'أدهم'), dbay: L('Dark bay', 'Bai brun', 'كميت داكن') };

  /* ---- federation calendar (entered by hand) ---- */
  const events = [
    { id: 'tozeur', name: L('Tozeur Desert Endurance', 'Endurance du désert de Tozeur', 'تحمّل صحراء توزر'), disc: 'end', level: 'CEI 2*', detail: L('120 km · 4 loops', '120 km · 4 boucles', '120 كم · 4 حلقات'), venue: L('Chott el Djerid course', 'Parcours du Chott el-Djérid', 'مسلك شط الجريد'), gov: 'tozeur', date: '2026-12-07', time: '07:00', status: 'live', entries: 24, href: 'event' },
    { id: 'hammamet', name: L('Hammamet Show Jumping Classic', 'Classique de saut d’obstacles de Hammamet', 'كلاسيكية الحمامات لقفز الحواجز'), disc: 'sj', level: 'CSN 3*', detail: L('1.35 m Grand Prix', 'Grand Prix 1,35 m', 'الجائزة الكبرى 1.35 م'), venue: L('Hammamet equestrian centre', 'Centre équestre de Hammamet', 'مركز الفروسية بالحمامات'), gov: 'nabeul', date: '2026-12-12', time: '14:30', status: 'open', entries: 41, href: 'jumping' },
    { id: 'carthage', name: L('Prix de Carthage', 'Prix de Carthage', 'جائزة قرطاج'), disc: 'race', level: L('Flat · Purebred Arabians', 'Plat · Pur-sang arabes', 'مسطّح · خيول عربية أصيلة'), detail: L('1,600 m · 4-year-olds', '1 600 m · 4 ans', '1600 م · 4 سنوات'), venue: L('Ksar Saïd racecourse', 'Hippodrome de Ksar Saïd', 'ميدان السباق بقصر السعيد'), gov: 'manouba', date: '2026-12-13', time: '15:10', status: 'open', entries: 10, href: 'racing' },
    { id: 'sousse', name: L('Sousse Winter Jumping Cup', 'Coupe d’hiver de saut de Sousse', 'كأس الشتاء للقفز بسوسة'), disc: 'sj', level: 'CSN 2*', detail: L('1.20 m · 1.30 m', '1,20 m · 1,30 m', '1.20 م · 1.30 م'), venue: L('Sousse riding club', 'Club hippique de Sousse', 'نادي الفروسية بسوسة'), gov: 'sousse', date: '2026-12-19', time: '10:00', status: 'open', entries: 36, href: 'jumping' },
    { id: 'ksar-gp', name: L('Ksar Saïd Grand Prix', 'Grand Prix de Ksar Saïd', 'الجائزة الكبرى لقصر السعيد'), disc: 'race', level: L('Flat · Group race', 'Plat · Groupe', 'مسطّح · سباق مجموعة'), detail: L('2,000 m · Purebred Arabians', '2 000 m · Pur-sang arabes', '2000 م · خيول عربية أصيلة'), venue: L('Ksar Saïd racecourse', 'Hippodrome de Ksar Saïd', 'ميدان السباق بقصر السعيد'), gov: 'manouba', date: '2026-12-20', time: '15:40', status: 'open', entries: 14, href: 'racing' },
    { id: 'douz', name: L('Douz Sahara Endurance', 'Endurance du Sahara de Douz', 'تحمّل صحراء دوز'), disc: 'end', level: 'CEI 3*', detail: L('160 km · 6 loops', '160 km · 6 boucles', '160 كم · 6 حلقات'), venue: L('Douz dunes course', 'Parcours des dunes de Douz', 'مسلك كثبان دوز'), gov: 'kebili', date: '2026-12-26', time: '06:00', status: 'entries', entries: 31, href: 'event' },
    { id: 'kairouan', name: L('Kairouan Endurance', 'Endurance de Kairouan', 'تحمّل القيروان'), disc: 'end', level: 'CEN', detail: L('80 km · 3 loops', '80 km · 3 boucles', '80 كم · 3 حلقات'), venue: L('Kairouan plain course', 'Parcours de la plaine de Kairouan', 'مسلك سهل القيروان'), gov: 'kairouan', date: '2027-01-09', time: '07:30', status: 'entries', entries: 18, href: 'event' },
    { id: 'monastir', name: L('Monastir Indoor Jumping', 'Jumping indoor de Monastir', 'قفز الحواجز داخل القاعة بالمنستير'), disc: 'sj', level: 'CSN 2*', detail: L('1.25 m · 1.35 m', '1,25 m · 1,35 m', '1.25 م · 1.35 م'), venue: L('Monastir equestrian arena', 'Manège de Monastir', 'قاعة الفروسية بالمنستير'), gov: 'monastir', date: '2027-01-16', time: '13:00', status: 'entries', entries: 28, href: 'jumping' },
    { id: 'hiver', name: L('Prix d’Hiver', 'Prix d’Hiver', 'جائزة الشتاء'), disc: 'race', level: L('Flat · Purebred Arabians', 'Plat · Pur-sang arabes', 'مسطّح · خيول عربية أصيلة'), detail: L('1,800 m · 3-year-olds', '1 800 m · 3 ans', '1800 م · 3 سنوات'), venue: L('Ksar Saïd racecourse', 'Hippodrome de Ksar Saïd', 'ميدان السباق بقصر السعيد'), gov: 'manouba', date: '2027-01-24', time: '14:50', status: 'entries', entries: 12, href: 'racing' },
  ];
  const results = [
    { id: 'automne', name: L('Prix d’Automne', 'Prix d’Automne', 'جائزة الخريف'), disc: 'race', level: L('Flat · 2,000 m', 'Plat · 2 000 m', 'مسطّح · 2000 م'), venue: L('Ksar Saïd racecourse', 'Hippodrome de Ksar Saïd', 'ميدان السباق بقصر السعيد'), gov: 'manouba', date: '2026-11-29', winner: N('Antar', 'عنتر'), href: 'racing' },
    { id: 'soukra', name: L('La Soukra Autumn Grand Prix', 'Grand Prix d’automne de La Soukra', 'الجائزة الكبرى للخريف بالسكرة'), disc: 'sj', level: 'CSN 3* · 1.40 m', venue: L('La Soukra riding club', 'Club hippique de La Soukra', 'نادي الفروسية بالسكرة'), gov: 'ariana', date: '2026-11-28', winner: N('Zitouna', 'زيتونة'), href: 'jumping' },
    { id: 'kairouan-nov', name: L('Kairouan Endurance', 'Endurance de Kairouan', 'تحمّل القيروان'), disc: 'end', level: 'CEN · 80 km', venue: L('Kairouan plain course', 'Parcours de la plaine de Kairouan', 'مسلك سهل القيروان'), gov: 'kairouan', date: '2026-11-15', winner: N('Rih El Janoub', 'ريح الجنوب'), href: 'horse' },
  ];

  /* ---- live endurance ride: Tozeur, 120 km. Vet gates at 40, 70, 100; finish 120 ---- */
  const course = { total: 120, loops: [40, 30, 30, 20], gates: [
    { id: 'VG1', km: 40, hold: 40 }, { id: 'VG2', km: 70, hold: 40 }, { id: 'VG3', km: 100, hold: 30 }, { id: 'FIN', km: 120, hold: 0 } ], limit: 64, start: '07:00' };
  const live = [
    { pos: 1, was: 1, bib: 14, rider: 'yassine', horse: 'rih', km: 78.2, hr: 52, rec: '1:48', spd: 18.9, gap: '', state: 'riding', stable: '#0d5c46', hrs: [[64, 56, '1:52'], [61, 52, '1:48']] },
    { pos: 2, was: 3, bib: 7, rider: 'mariem', horse: 'zahra', km: 77.6, hr: 56, rec: '2:10', spd: 18.8, gap: '+1:52', state: 'riding', stable: '#b33a2e', hrs: [[66, 58, '2:31'], [63, 56, '2:10']] },
    { pos: 3, was: 2, bib: 22, rider: 'hichem', horse: 'barq', km: 76.9, hr: 54, rec: '2:41', spd: 18.6, gap: '+4:05', state: 'riding', stable: '#2f4fa3', hrs: [[70, 55, '3:02'], [65, 54, '2:41']] },
    { pos: 4, was: 4, bib: 3, rider: 'salma', horse: 'layla', km: 75.4, hr: 58, rec: '3:05', spd: 18.3, gap: '+8:44', state: 'riding', stable: '#5C6B0F', hrs: [[68, 60, '3:40'], [67, 58, '3:05']] },
    { pos: 5, was: 6, bib: 18, rider: 'anis', horse: 'sultan', km: 74.8, hr: 61, rec: '4:12', spd: 18.1, gap: '+10:40', state: 'riding', stable: '#6b3f8f', hrs: [[72, 59, '4:01'], [71, 61, '4:12']] },
    { pos: 6, was: 5, bib: 11, rider: 'rania', horse: 'ghazal', km: 73.1, hr: 55, rec: '2:20', spd: 17.7, gap: '+16:05', state: 'riding', stable: '#1f7f8a', hrs: [[65, 57, '2:44'], [62, 55, '2:20']] },
    { pos: 7, was: 7, bib: 9, rider: 'oussama', horse: 'faris', km: 70, hr: 59, rec: '5:30', spd: 17.4, gap: 'hold', state: 'hold', note: 'hold', stable: '#8a5a2b', hrs: [[69, 60, '3:58'], [74, 59, '5:30']] },
    { pos: '—', was: 8, bib: 25, rider: 'nour', horse: 'nasim', km: 70, hr: null, rec: '', spd: 17.9, gap: 'ftq', state: 'out', note: 'ftq', stable: '#555b66', hrs: [[66, 58, '2:58']] },
  ];
  const field = { started: 24, riding: 19, hold: 1, out: 4 };

  /* ---- people ---- */
  const riders = {
    yassine: { name: N('Yassine Ben Ammar', 'ياسين بن عمار'), gov: 'tozeur', d: ['end'], club: L('Écurie Ben Ammar', 'Écurie Ben Ammar', 'إسطبل بن عمار'), born: 1991, lic: 'FTSE-04417', starts: 41, wins: 11, podiums: 22, horses: ['rih', 'barq2'], c: '#0d5c46' },
    mariem: { name: N('Mariem Trabelsi', 'مريم الطرابلسي'), gov: 'tozeur', d: ['end'], club: L('Haras du Jérid', 'Haras du Jérid', 'مربط الجريد'), born: 1996, lic: 'FTSE-05120', starts: 27, wins: 6, podiums: 13, horses: ['zahra'], c: '#b33a2e' },
    hichem: { name: N('Hichem Jaziri', 'هشام الجزيري'), gov: 'kebili', d: ['end'], club: L('Écurie de Douz', 'Écurie de Douz', 'إسطبل دوز'), born: 1987, lic: 'FTSE-02981', starts: 52, wins: 9, podiums: 24, horses: ['barq'], c: '#2f4fa3' },
    salma: { name: N('Salma Gharbi', 'سلمى الغربي'), gov: 'tozeur', d: ['end', 'sj'], club: L('Club équestre de Tozeur', 'Club équestre de Tozeur', 'نادي الفروسية بتوزر'), born: 1999, lic: 'FTSE-06033', starts: 19, wins: 3, podiums: 8, horses: ['layla'], c: '#5C6B0F' },
    anis: { name: N('Anis Belhaj', 'أنيس بالحاج'), gov: 'kef', d: ['end'], club: L('Écurie El Kef', 'Écurie El Kef', 'إسطبل الكاف'), born: 1985, lic: 'FTSE-01876', starts: 60, wins: 8, podiums: 21, horses: ['sultan'], c: '#6b3f8f' },
    rania: { name: N('Rania Mejri', 'رانية المجري'), gov: 'gafsa', d: ['end'], club: L('Écurie Mejri', 'Écurie Mejri', 'إسطبل المجري'), born: 1994, lic: 'FTSE-04952', starts: 33, wins: 5, podiums: 14, horses: ['ghazal'], c: '#1f7f8a' },
    oussama: { name: N('Oussama Dridi', 'أسامة الدريدي'), gov: 'tozeur', d: ['end'], club: L('Écurie de Nefta', 'Écurie de Nefta', 'إسطبل نفطة'), born: 1998, lic: 'FTSE-06210', starts: 14, wins: 1, podiums: 4, horses: ['faris'], c: '#8a5a2b' },
    nour: { name: N('Nour Chaabane', 'نور شعبان'), gov: 'kebili', d: ['end'], club: L('Écurie de Douz', 'Écurie de Douz', 'إسطبل دوز'), born: 2001, lic: 'FTSE-06688', starts: 9, wins: 0, podiums: 2, horses: ['nasim'], c: '#555b66' },
    karim: { name: N('Karim Haddad', 'كريم الحداد'), gov: 'ariana', d: ['sj'], club: L('Club hippique de La Soukra', 'Club hippique de La Soukra', 'نادي الفروسية بالسكرة'), born: 1990, lic: 'FTSE-03390', starts: 88, wins: 17, podiums: 39, horses: ['zitouna', 'hannibal'], c: '#7a2e4d' },
    ines: { name: N('Ines Ben Salem', 'إيناس بن سالم'), gov: 'tunis', d: ['sj'], club: L('Étrier de Tunis', 'Étrier de Tunis', 'ركاب تونس'), born: 1997, lic: 'FTSE-05561', starts: 64, wins: 12, podiums: 27, horses: ['elissa'], c: '#3d5a80' },
    mehdi: { name: N('Mehdi Kammoun', 'مهدي القمّون'), gov: 'sfax', d: ['sj'], club: L('Sfax riding club', 'Club hippique de Sfax', 'نادي الفروسية بصفاقس'), born: 1993, lic: 'FTSE-04102', starts: 71, wins: 9, podiums: 30, horses: ['jugurtha'], c: '#2b6e4f' },
    leila: { name: N('Leila Bouaziz', 'ليلى بوعزيز'), gov: 'sousse', d: ['sj'], club: L('Sousse riding club', 'Club hippique de Sousse', 'نادي الفروسية بسوسة'), born: 2000, lic: 'FTSE-06402', starts: 38, wins: 6, podiums: 15, horses: ['nejma'], c: '#9c4a1a' },
    walid: { name: N('Walid Sassi', 'وليد السّاسي'), gov: 'nabeul', d: ['sj'], club: L('Hammamet equestrian centre', 'Centre équestre de Hammamet', 'مركز الفروسية بالحمامات'), born: 1988, lic: 'FTSE-02744', starts: 95, wins: 14, podiums: 41, horses: ['kahena'], c: '#45507a' },
    amira: { name: N('Amira Chebbi', 'أميرة الشابي'), gov: 'monastir', d: ['sj'], club: L('Monastir equestrian arena', 'Manège de Monastir', 'قاعة الفروسية بالمنستير'), born: 2002, lic: 'FTSE-07015', starts: 22, wins: 2, podiums: 7, horses: ['sahbi'], c: '#6d5a1f' },
    fares: { name: N('Fares Hamdi', 'فارس الحامدي'), gov: 'manouba', d: ['race'], club: L('Jockey · Ksar Saïd', 'Jockey · Ksar Saïd', 'خيّال · قصر السعيد'), born: 1995, lic: 'FTSE-J0912', starts: 210, wins: 38, podiums: 91, horses: ['antar'], c: '#b8302a' },
    bilel: { name: N('Bilel Arfaoui', 'بلال العرفاوي'), gov: 'manouba', d: ['race'], club: L('Jockey · Ksar Saïd', 'Jockey · Ksar Saïd', 'خيّال · قصر السعيد'), born: 1999, lic: 'FTSE-J1104', starts: 142, wins: 21, podiums: 55, horses: ['saqr'], c: '#1d5f8c' },
    moez: { name: N('Moez Jlassi', 'معز الجلاصي'), gov: 'tunis', d: ['race'], club: L('Jockey · Ksar Saïd', 'Jockey · Ksar Saïd', 'خيّال · قصر السعيد'), born: 1990, lic: 'FTSE-J0688', starts: 305, wins: 47, podiums: 120, horses: ['shams'], c: '#2d6b3b' },
  };
  const horses = {
    rih: { name: N('Rih El Janoub', 'ريح الجنوب'), mean: L('“South wind”', '« Vent du sud »', '«ريح الجنوب»'), breed: 'pa', sex: 'g', colour: 'grey', born: 2015, gov: 'tozeur', d: 'end', owner: L('Écurie Ben Ammar', 'Écurie Ben Ammar', 'إسطبل بن عمار'), rider: 'yassine', starts: 23, wins: 6, f: 0, id: 'TUN-E 10472' },
    zahra: { name: N('Zahrat El Jerid', 'زهرة الجريد'), breed: 'pa', sex: 'm', colour: 'bay', born: 2016, gov: 'tozeur', d: 'end', owner: L('Haras du Jérid', 'Haras du Jérid', 'مربط الجريد'), rider: 'mariem', starts: 18, wins: 4, f: 4 },
    barq: { name: N('Barq', 'برق'), breed: 'pa', sex: 'g', colour: 'chestnut', born: 2014, gov: 'kebili', d: 'end', owner: L('Écurie de Douz', 'Écurie de Douz', 'إسطبل دوز'), rider: 'hichem', starts: 29, wins: 5, f: 8 },
    layla: { name: N('Layla Tozeur', 'ليلى توزر'), breed: 'aa', sex: 'm', colour: 'grey', born: 2017, gov: 'tozeur', d: 'end', owner: L('Club équestre de Tozeur', 'Club équestre de Tozeur', 'نادي الفروسية بتوزر'), rider: 'salma', starts: 11, wins: 2, f: 2 },
    sultan: { name: N('Sultan El Kef', 'سلطان الكاف'), breed: 'ab', sex: 'g', colour: 'bay', born: 2013, gov: 'kef', d: 'end', owner: L('Écurie El Kef', 'Écurie El Kef', 'إسطبل الكاف'), rider: 'anis', starts: 34, wins: 4, f: 6, sale: 'sultan' },
    ghazal: { name: N('Ghazal', 'غزال'), breed: 'pa', sex: 'm', colour: 'chestnut', born: 2017, gov: 'gafsa', d: 'end', owner: L('Écurie Mejri', 'Écurie Mejri', 'إسطبل المجري'), rider: 'rania', starts: 16, wins: 3, f: 9, sale: 'ghazal' },
    faris: { name: N('Faris Nefta', 'فارس نفطة'), breed: 'pa', sex: 's', colour: 'black', born: 2016, gov: 'tozeur', d: 'end', owner: L('Écurie de Nefta', 'Écurie de Nefta', 'إسطبل نفطة'), rider: 'oussama', starts: 12, wins: 1, f: 3 },
    nasim: { name: N('Nasim Douz', 'نسيم دوز'), breed: 'ab', sex: 'g', colour: 'grey', born: 2018, gov: 'kebili', d: 'end', owner: L('Écurie de Douz', 'Écurie de Douz', 'إسطبل دوز'), rider: 'nour', starts: 7, wins: 0, f: 10 },
    zitouna: { name: N('Zitouna', 'زيتونة'), breed: 'sf', sex: 'm', colour: 'dbay', born: 2014, gov: 'ariana', d: 'sj', owner: L('Haras de Sidi Thabet', 'Haras de Sidi Thabet', 'مربط سيدي ثابت'), rider: 'karim', starts: 47, wins: 9, f: 5 },
    elissa: { name: N('Elissa', 'عليسة'), breed: 'kwpn', sex: 'm', colour: 'bay', born: 2015, gov: 'tunis', d: 'sj', owner: L('Étrier de Tunis', 'Étrier de Tunis', 'ركاب تونس'), rider: 'ines', starts: 39, wins: 7, f: 1 },
    jugurtha: { name: N('Jugurtha', 'يوغرطة'), breed: 'sf', sex: 'g', colour: 'chestnut', born: 2013, gov: 'sfax', d: 'sj', owner: L('Écurie Kammoun', 'Écurie Kammoun', 'إسطبل القمّون'), rider: 'mehdi', starts: 52, wins: 6, f: 7 },
    nejma: { name: N('Nejma', 'نجمة'), breed: 'aa', sex: 'm', colour: 'grey', born: 2016, gov: 'sousse', d: 'sj', owner: L('Sousse riding club', 'Club hippique de Sousse', 'نادي الفروسية بسوسة'), rider: 'leila', starts: 25, wins: 4, f: 2 },
    kahena: { name: N('Kahena', 'الكاهنة'), breed: 'kwpn', sex: 'm', colour: 'black', born: 2012, gov: 'nabeul', d: 'sj', owner: L('Écurie Sassi', 'Écurie Sassi', 'إسطبل السّاسي'), rider: 'walid', starts: 61, wins: 10, f: 6, sale: 'kahena' },
    hannibal: { name: N('Hannibal', 'حنبعل'), breed: 'sf', sex: 's', colour: 'bay', born: 2017, gov: 'ariana', d: 'sj', owner: L('Haras de Sidi Thabet', 'Haras de Sidi Thabet', 'مربط سيدي ثابت'), rider: 'karim', starts: 14, wins: 2, f: 8 },
    sahbi: { name: N('Sahbi', 'صاحبي'), breed: 'barb', sex: 'g', colour: 'grey', born: 2015, gov: 'monastir', d: 'sj', owner: L('Monastir equestrian arena', 'Manège de Monastir', 'قاعة الفروسية بالمنستير'), rider: 'amira', starts: 20, wins: 1, f: 4 },
    antar: { name: N('Antar', 'عنتر'), breed: 'pa', sex: 's', colour: 'chestnut', born: 2022, gov: 'manouba', d: 'race', owner: L('Haras El Bey', 'Haras El Bey', 'مربط الباي'), rider: 'fares', starts: 6, wins: 3, f: 9 },
    saqr: { name: N('Saqr', 'صقر'), breed: 'pa', sex: 's', colour: 'grey', born: 2022, gov: 'bizerte', d: 'race', owner: L('Écurie Ben Romdhane', 'Écurie Ben Romdhane', 'إسطبل بن رمضان'), rider: 'bilel', starts: 5, wins: 2, f: 0 },
    shams: { name: N('Shams', 'شمس'), breed: 'pa', sex: 'm', colour: 'bay', born: 2022, gov: 'tunis', d: 'race', owner: L('Haras de Sidi Thabet', 'Haras de Sidi Thabet', 'مربط سيدي ثابت'), rider: 'moez', starts: 6, wins: 1, f: 3 },
    barq2: { name: N('Sahm', 'سهم'), breed: 'pa', sex: 'g', colour: 'grey', born: 2018, gov: 'tozeur', d: 'end', owner: L('Écurie Ben Ammar', 'Écurie Ben Ammar', 'إسطبل بن عمار'), rider: 'yassine', starts: 8, wins: 2, f: 1 },
  };

  /* ---- horse record (Rih El Janoub) ---- */
  const record = {
    sire: N('Nour El Sahel', 'نور الساحل'), dam: N('Bahja', 'بهجة'), bred: 'sousse',
    stats: { starts: 23, completed: 17, wins: 6, best: 20.4, ftq: 2 },
    history: [
      { date: '2026-12-07', ev: 'tozeur', lvl: 'CEI 2* · 120 km', res: 'live', spd: 18.9, hr: 52 },
      { date: '2026-11-15', ev: L('Kairouan Endurance', 'Endurance de Kairouan', 'تحمّل القيروان'), lvl: 'CEN · 80 km', res: 1, spd: 19.6, hr: 50, time: '4:04:52' },
      { date: '2026-10-18', ev: L('Douz Autumn Ride', 'Raid d’automne de Douz', 'سباق خريف دوز'), lvl: 'CEI 1* · 100 km', res: 3, spd: 18.4, hr: 54, time: '5:26:10' },
      { date: '2026-09-20', ev: L('Zaghouan Endurance', 'Endurance de Zaghouan', 'تحمّل زغوان'), lvl: 'CEN · 80 km', res: 2, spd: 18.9, hr: 52, time: '4:13:58' },
      { date: '2026-05-09', ev: L('Tozeur Spring Ride', 'Raid de printemps de Tozeur', 'سباق ربيع توزر'), lvl: 'CEI 2* · 120 km', res: 'ftq', spd: null, hr: null },
      { date: '2026-04-11', ev: L('Gafsa Endurance', 'Endurance de Gafsa', 'تحمّل قفصة'), lvl: 'CEI 1* · 100 km', res: 1, spd: 19.1, hr: 51, time: '5:14:08' },
      { date: '2026-03-14', ev: L('Nefta Oasis Ride', 'Raid de l’oasis de Nefta', 'سباق واحة نفطة'), lvl: 'CEN · 80 km', res: 4, spd: 17.8, hr: 57, time: '4:29:39' },
      { date: '2026-02-07', ev: L('Douz Sahara Endurance', 'Endurance du Sahara de Douz', 'تحمّل صحراء دوز'), lvl: 'CEI 3* · 160 km', res: 5, spd: 16.9, hr: 56, time: '9:28:01' },
    ],
  };

  /* ---- show jumping: La Soukra Autumn Grand Prix, 1.40 m, arena 80 × 60 m ---- */
  const sj = {
    event: 'soukra', ta: 82, taJo: 50, height: '1.40 m', fences: [
      { n: '1', x: 12, y: 50, a: 0, t: 'v' }, { n: '2', x: 28, y: 48, a: 20, t: 'o' }, { n: '3', x: 44, y: 52, a: -10, t: 'v' }, { n: '4', x: 66, y: 46, a: 60, t: 'o' },
      { n: '5', x: 70, y: 26, a: 100, t: 'w' }, { n: '6', x: 56, y: 12, a: 180, t: 'v' }, { n: '7', x: 36, y: 10, a: 170, t: 't' }, { n: '8', x: 16, y: 18, a: 230, t: 'o' },
      { n: '9a', x: 22, y: 34, a: 0, t: 'v' }, { n: '9b', x: 30, y: 34, a: 0, t: 'o' }, { n: '10', x: 50, y: 30, a: -30, t: 'o' }, { n: '11', x: 60, y: 38, a: 70, t: 'v' }, { n: '12', x: 40, y: 42, a: 180, t: 'o' } ],
    path: 'M6 56 C10 54 10 51 12 50 S24 48 28 48 S40 53 44 52 S62 50 66 46 S72 32 70 26 S62 13 56 12 S42 9 36 10 S20 14 16 18 S16 32 22 34 S28 34 30 34 S46 32 50 30 S60 34 60 38 S48 43 40 42 S30 40 26 44',
    starters: [
      { o: 1, r: 'karim', h: 'zitouna', f1: 0, t1: 78.42, fj: 0, tj: 39.87, k: [] },
      { o: 2, r: 'ines', h: 'elissa', f1: 0, t1: 79.10, fj: 0, tj: 41.02, k: [] },
      { o: 3, r: 'walid', h: 'kahena', f1: 0, t1: 80.55, fj: 4, tj: 38.66, k: ['j5'] },
      { o: 4, r: 'mehdi', h: 'jugurtha', f1: 0, t1: 81.02, fj: 4, tj: 42.31, k: ['j3'] },
      { o: 5, r: 'leila', h: 'nejma', f1: 4, t1: 77.80, fj: null, k: ['9b'] },
      { o: 6, r: 'karim', h: 'hannibal', f1: 4, t1: 80.13, fj: null, k: ['4'] },
      { o: 7, r: 'amira', h: 'sahbi', f1: 5, t1: 83.40, fj: null, k: ['11'], tf: 1 },
      { o: 8, r: 'salma', h: 'layla', f1: 8, t1: 79.96, fj: null, k: ['7', '12'] },
    ],
  };

  /* ---- racing: Prix de Carthage race card + Prix d'Automne result ---- */
  const race = {
    event: 'carthage', dist: 1600, purse: 40000, going: L('Good to firm', 'Bon à ferme', 'جيدة إلى صلبة'),
    runners: [
      { no: 1, draw: 6, h: 'antar', jockey: 'fares', trainer: N('Mounir Bey', 'منير الباي'), wt: 58, rating: 92, form: '1-2-1-3', silk: ['#B8302A', '#F0E6D3', 'hoop'] },
      { no: 2, draw: 2, h: 'saqr', jockey: 'bilel', trainer: N('Hatem Ben Romdhane', 'حاتم بن رمضان'), wt: 57, rating: 89, form: '2-1-4-1', silk: ['#1D5F8C', '#E2A72E', 'sash'] },
      { no: 3, draw: 9, h: 'shams', jockey: 'moez', trainer: N('Sonia Ferchichi', 'سنية الفرشيشي'), wt: 56, rating: 85, form: '3-3-1-6', silk: ['#2D6B3B', '#F0E6D3', 'quarter'] },
      { no: 4, draw: 1, name: N('Mabrouk', 'مبروك'), jockey: N('Aymen Toumi', 'أيمن التومي'), trainer: N('Lassaad Gharbi', 'لسعد الغربي'), wt: 56, rating: 84, form: '4-2-2-5', silk: ['#E2A72E', '#0D0E18', 'stripe'] },
      { no: 5, draw: 4, name: N('Dhahab', 'ذهب'), jockey: N('Slim Baccouche', 'سليم بكّوش'), trainer: N('Mounir Bey', 'منير الباي'), wt: 55, rating: 82, form: '5-1-3-2', silk: ['#B8302A', '#F0E6D3', 'hoop'] },
      { no: 6, draw: 8, name: N('Fajr', 'فجر'), jockey: N('Nizar Ayari', 'نزار العياري'), trainer: N('Riadh Mansour', 'رياض منصور'), wt: 55, rating: 80, form: '6-4-2-1', silk: ['#6B3F8F', '#F0E6D3', 'sash'] },
      { no: 7, draw: 3, name: N('Wassim', 'وسيم'), jockey: N('Hamza Ouni', 'حمزة العوني'), trainer: N('Hatem Ben Romdhane', 'حاتم بن رمضان'), wt: 54, rating: 78, form: '2-5-7-3', silk: ['#1D5F8C', '#E2A72E', 'sash'] },
      { no: 8, draw: 10, name: N('Najm Carthage', 'نجم قرطاج'), jockey: N('Chokri Mansouri', 'شكري المنصوري'), trainer: N('Sonia Ferchichi', 'سنية الفرشيشي'), wt: 54, rating: 77, form: '8-3-4-4', silk: ['#2D6B3B', '#F0E6D3', 'quarter'] },
      { no: 9, draw: 5, name: N('Bahi', 'بهي'), jockey: N('Zied Gharbi', 'زياد الغربي'), trainer: N('Lassaad Gharbi', 'لسعد الغربي'), wt: 53, rating: 74, form: '7-6-5-9', silk: ['#E2A72E', '#0D0E18', 'stripe'] },
      { no: 10, draw: 7, name: N('Rami', 'رامي'), jockey: N('Lotfi Saidi', 'لطفي السعيدي'), trainer: N('Riadh Mansour', 'رياض منصور'), wt: 53, rating: 71, form: '9-8-6-7', silk: ['#6B3F8F', '#F0E6D3', 'sash'] },
    ],
    last: { event: 'automne', dist: 2000, time: '2:14.6', finish: [
      { p: 1, h: N('Antar', 'عنتر'), j: N('Fares Hamdi', 'فارس الحامدي'), m: '', t: '2:14.6' }, { p: 2, h: N('Saqr', 'صقر'), j: N('Bilel Arfaoui', 'بلال العرفاوي'), m: '¾', t: '2:14.7' },
      { p: 3, h: N('Shams', 'شمس'), j: N('Moez Jlassi', 'معز الجلاصي'), m: '2', t: '2:14.9' }, { p: 4, h: N('Mabrouk', 'مبروك'), j: N('Aymen Toumi', 'أيمن التومي'), m: '1½', t: '2:15.2' },
      { p: 5, h: N('Fajr', 'فجر'), j: N('Nizar Ayari', 'نزار العياري'), m: 'nk', t: '2:15.3' }, { p: 6, h: N('Dhahab', 'ذهب'), j: N('Slim Baccouche', 'سليم بكّوش'), m: '3', t: '2:15.8' } ] },
  };

  /* ---- marketplace ---- */
  const listings = [
    { id: 'ghazal', h: 'ghazal', price: 38000, seller: 'rania', kind: 'rider', days: 2, photos: 6, note: L('Sound, sensible mare. Completed 12 of 16 rides. Vet check welcome at our stable in Gafsa.', 'Jument saine et sage. 12 courses terminées sur 16. Visite vétérinaire bienvenue à l’écurie, à Gafsa.', 'فرس سليمة وهادئة. أكملت 12 سباقًا من 16. الفحص البيطري مرحَّب به في إسطبلنا بقفصة.') },
    { id: 'sultan', h: 'sultan', price: 26500, seller: 'anis', kind: 'rider', days: 5, photos: 4 },
    { id: 'kahena', h: 'kahena', price: 72000, seller: 'walid', kind: 'stable', days: 1, photos: 9 },
    { id: 'm4', name: N('Nour El Ain', 'نور العين'), breed: 'pa', sex: 'm', colour: 'grey', born: 2020, gov: 'sousse', d: 'end', starts: 3, wins: 0, price: 18000, seller: N('Haras du Sahel', 'مربط الساحل'), kind: 'stable', days: 3, photos: 5, f: 5 },
    { id: 'm5', name: N('Lazhar', 'الأزهر'), breed: 'ab', sex: 'g', colour: 'bay', born: 2016, gov: 'kairouan', d: 'end', starts: 21, wins: 2, price: 21000, seller: N('Sofiene Khelifi', 'سفيان الخليفي'), kind: 'owner', days: 9, photos: 3, f: 7 },
    { id: 'm6', name: N('Quartz du Cap Bon', 'كوارتز الوطن القبلي'), breed: 'sf', sex: 'g', colour: 'chestnut', born: 2015, gov: 'nabeul', d: 'sj', starts: 44, wins: 5, price: 55000, seller: N('Écurie Cap Bon', 'إسطبل الوطن القبلي'), kind: 'stable', days: 12, photos: 8, f: 3 },
    { id: 'm7', name: N('Yasmine', 'ياسمين'), breed: 'barb', sex: 'm', colour: 'grey', born: 2019, gov: 'medenine', d: 'end', starts: 0, wins: 0, price: 9500, seller: N('Ali Ben Youssef', 'علي بن يوسف'), kind: 'owner', days: 4, photos: 4, f: 10 },
    { id: 'm8', name: N('Bey El Kef', 'باي الكاف'), breed: 'pa', sex: 's', colour: 'dbay', born: 2021, gov: 'kef', d: 'race', starts: 4, wins: 1, price: 64000, seller: N('Écurie El Kef', 'إسطبل الكاف'), kind: 'stable', days: 6, photos: 7, f: 9 },
    { id: 'm9', name: N('Tamr', 'تمر'), breed: 'aa', sex: 'g', colour: 'black', born: 2014, gov: 'tozeur', d: 'sj', starts: 30, wins: 3, price: 31000, seller: N('Club équestre de Tozeur', 'نادي الفروسية بتوزر'), kind: 'stable', days: 15, photos: 6, f: 1 },
  ];
  const chats = [
    { id: 'c1', with: 'rania', listing: 'ghazal', unread: 2, time: '12:18', msgs: [
      { me: true, t: '11:52', x: L('Hello Rania, is Ghazal still for sale? I saw her ride at Kairouan in November.', 'Bonjour Rania, Ghazal est-elle toujours à vendre ? Je l’ai vue courir à Kairouan en novembre.', 'مرحبًا رانية، هل غزال ما زالت للبيع؟ شاهدتها في سباق القيروان في نوفمبر.') },
      { me: false, t: '12:04', x: L('Yes, she is. She finished 6th there with a good recovery. You can see every vet gate in her record.', 'Oui, toujours. Elle a fini 6e là-bas avec une bonne récupération. Tous ses contrôles vétérinaires sont dans sa fiche.', 'نعم، ما زالت للبيع. أنهت السباق هناك في المرتبة السادسة مع تعافٍ جيّد. كل نتائج الفحص البيطري موجودة في سجلّها.') },
      { me: false, rec: 'ghazal', t: '12:05' },
      { me: true, t: '12:11', x: L('Great. Could I come to Gafsa on Saturday for a vet check?', 'Parfait. Est-ce que je peux venir à Gafsa samedi pour une visite vétérinaire ?', 'ممتاز. هل يمكنني القدوم إلى قفصة يوم السبت لإجراء فحص بيطري؟') },
      { me: false, t: '12:18', x: L('Saturday morning works. Our vet can be there at 10:00.', 'Samedi matin, c’est possible. Notre vétérinaire peut être là à 10 h.', 'صباح السبت مناسب. طبيبنا البيطري يمكنه الحضور على الساعة العاشرة.') },
    ] },
    { id: 'c2', with: 'anis', listing: 'sultan', unread: 0, time: L('Yesterday', 'Hier', 'أمس'), last: L('I can send his last three vet gate cards.', 'Je peux envoyer ses trois dernières fiches de contrôle.', 'يمكنني إرسال بطاقات آخر ثلاثة فحوص بيطرية.') },
    { id: 'c3', with: 'walid', listing: 'kahena', unread: 0, time: L('Thu', 'jeu.', 'الخميس'), last: L('She jumps 1.40 m clear most weekends.', 'Elle passe 1,40 m sans faute presque chaque week-end.', 'تقفز 1.40 م دون أخطاء في أغلب نهايات الأسبوع.') },
  ];

  const me = { name: N('Sami Bouzid', 'سامي بوزيد'), ini: 'SB', gov: 'tunis', since: '2026-03', follows: ['rih', 'zahra', 'barq'], riders: ['yassine', 'karim'] };

  /* ---- live clock: starts 12:31:05; riders move at their speed, 20× accelerated so movement shows ---- */
  const t0 = Date.now(), base = 12 * 3600 + 31 * 60 + 5;
  const clock = () => { const s = base + Math.floor((Date.now() - t0) / 1000); return [s / 3600, s % 3600 / 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':'); };
  const kmNow = r => r.state !== 'riding' ? r.km : +(r.km + r.spd * ((Date.now() - t0) / 1000) * 20 / 3600).toFixed(1);

  return { gov, disc, breed, sex, colour, events, results, course, live, field, riders, horses, record, sj, race, listings, chats, me, clock, kmNow, today: '2026-12-07' };
})();
