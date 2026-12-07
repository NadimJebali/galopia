/* Sign in / sign up, profile and settings, logo options, mobile phone frames */
(() => {
  const { S, store, tr, t, L, fmt } = I18N;
  const { $, $$, esc, ic, horse, weaveBand, plateBg, toast, repaint, repaintKeepScroll, lockup, appIcon, MARK, horseName, riderName } = UI;

  /* ================= SIGN IN / SIGN UP ================= */
  const A = () => S.auth || (S.auth = { mode: 'in', via: 'phone', step: 'start', phone: '', email: '', pass: '', name: '', role: 'fan', show: false, err: '', busy: false });
  V.signin = {
    title: () => t('signIn'),
    html: () => {
      const a = A(), up = a.mode === 'up';
      const errBox = a.err ? `<div class="alert" role="alert">${ic('alert')}<span>${esc(a.err)}</span></div>` : '';
      const body = a.step === 'code' ? `
        <h1>${tr('Enter the code', 'Saisissez le code', 'أدخل الرمز')}</h1>
        <p class="small" style="margin:0">${tr(`We sent a 6-digit code by SMS to +216 ${a.phone}.`, `Nous avons envoyé un code à 6 chiffres par SMS au +216 ${a.phone}.`, `أرسلنا رمزًا من 6 أرقام برسالة قصيرة إلى ‎+216 ${a.phone}.`)} <button class="lnk" data-act="authback">${tr('Change number', 'Changer de numéro', 'غيّر الرقم')}</button></p>
        ${errBox}
        <form data-act="authcode" class="stack" novalidate><div class="otp" dir="ltr" role="group" aria-label="${esc(tr('6-digit code', 'Code à 6 chiffres', 'رمز من 6 أرقام'))}">${[...Array(6)].map((_, i) => `<input inputmode="numeric" maxlength="1" data-in="otp" data-i="${i}" aria-label="${esc(tr(`Digit ${i + 1}`, `Chiffre ${i + 1}`, `الرقم ${i + 1}`))}" ${i === 0 ? 'autocomplete="one-time-code"' : ''}>`).join('')}</div>
          <button class="btn red wide" ${a.busy ? 'aria-busy="true"' : ''}>${tr('Verify', 'Vérifier', 'تحقّق')}</button></form>
        <p class="small" style="margin:0">${tr('Didn’t get it?', 'Rien reçu ?', 'لم يصلك؟')} <button class="lnk" data-act="resend">${tr('Send again', 'Renvoyer', 'أعد الإرسال')}</button> · ${tr('Hint for this prototype: any code except 000000 works.', 'Astuce pour ce prototype : tout code sauf 000000 fonctionne.', 'تلميح لهذا النموذج: يعمل أيّ رمز عدا 000000.')}</p>`
      : `
        <div class="seg" role="group" aria-label="${esc(tr('Sign in or create an account', 'Se connecter ou créer un compte', 'الدخول أو إنشاء حساب'))}"><button data-act="authmode" data-v="in" aria-pressed="${!up}">${t('signIn')}</button><button data-act="authmode" data-v="up" aria-pressed="${up}">${tr('Create account', 'Créer un compte', 'إنشاء حساب')}</button></div>
        <h1>${up ? tr('Join Galopia', 'Rejoindre Galopia', 'انضمّ إلى Galopia') : tr('Welcome back', 'Bon retour', 'مرحبًا بعودتك')}</h1>
        <div class="social">
          <button class="btn" data-act="social" data-v="Google">${UI.google}${tr('Continue with Google', 'Continuer avec Google', 'المتابعة عبر Google')}</button>
          <button class="btn" data-act="social" data-v="Apple">${UI.apple}${tr('Continue with Apple', 'Continuer avec Apple', 'المتابعة عبر Apple')}</button>
        </div>
        <div class="or">${tr('or', 'ou', 'أو')}</div>
        <div class="seg" role="group" aria-label="${esc(tr('Use phone or email', 'Téléphone ou e-mail', 'الهاتف أو البريد الإلكتروني'))}"><button data-act="authvia" data-v="phone" aria-pressed="${a.via === 'phone'}">${ic('phone')}${tr('Phone number', 'Téléphone', 'رقم الهاتف')}</button><button data-act="authvia" data-v="email" aria-pressed="${a.via === 'email'}">${ic('mail')}${tr('Email', 'E-mail', 'البريد الإلكتروني')}</button></div>
        ${errBox}
        <form data-act="authsubmit" class="stack" style="gap:14px" novalidate>
          ${up ? `<label class="field"><span>${tr('Full name', 'Nom complet', 'الاسم الكامل')}</span><span class="inp">${ic('user')}<input data-in="af" data-k="name" value="${esc(a.name)}" autocomplete="name"></span></label>` : ''}
          ${a.via === 'phone' ? `<label class="field"><span>${tr('Mobile number', 'Numéro de mobile', 'رقم الجوال')}</span><span class="inp" dir="ltr"><span class="pre">+216</span><input data-in="af" data-k="phone" inputmode="tel" value="${esc(a.phone)}" placeholder="20 123 456" autocomplete="tel-national"></span><small>${tr('We’ll text you a code. No password needed.', 'Nous vous enverrons un code par SMS. Pas de mot de passe.', 'سنرسل لك رمزًا برسالة قصيرة، دون حاجة إلى كلمة سرّ.')}</small></label>`
          : `<label class="field"><span>${tr('Email', 'E-mail', 'البريد الإلكتروني')}</span><span class="inp">${ic('mail')}<input type="email" data-in="af" data-k="email" value="${esc(a.email)}" autocomplete="email" dir="ltr"></span></label>
            <label class="field"><span>${tr('Password', 'Mot de passe', 'كلمة السرّ')}</span><span class="inp">${ic('lock')}<input type="${a.show ? 'text' : 'password'}" data-in="af" data-k="pass" value="${esc(a.pass)}" autocomplete="${up ? 'new-password' : 'current-password'}" dir="ltr"><button type="button" class="ghost" data-act="showpass" aria-label="${esc(a.show ? tr('Hide password', 'Masquer', 'إخفاء كلمة السرّ') : tr('Show password', 'Afficher', 'إظهار كلمة السرّ'))}">${ic(a.show ? 'eyeoff' : 'eye')}</button></span>${up ? `<small>${tr('At least 8 characters', 'Au moins 8 caractères', '8 أحرف على الأقل')}</small>` : `<button type="button" class="lnk" data-act="forgot" style="justify-self:end">${tr('Forgot password?', 'Mot de passe oublié ?', 'نسيت كلمة السرّ؟')}</button>`}</label>`}
          ${up ? `<fieldset style="border:0;padding:0;margin:0"><legend class="small" style="margin-bottom:8px">${tr('I’m mainly a…', 'Je suis surtout…', 'أنا أساسًا…')}</legend><div class="roles">${[['fan', tr('Fan', 'Passionné', 'مشجّع')], ['rider', tr('Rider', 'Cavalier', 'فارس')], ['owner', tr('Owner or breeder', 'Propriétaire ou éleveur', 'مالك أو مربٍّ')]].map(([k, n]) => `<button type="button" class="fbtn" data-act="role" data-v="${k}" aria-pressed="${a.role === k}">${n}</button>`).join('')}</div></fieldset>
            <label class="check"><input type="checkbox" data-in="af" data-k="terms" ${a.terms ? 'checked' : ''}>${tr('I accept the terms and the privacy policy', 'J’accepte les conditions et la politique de confidentialité', 'أوافق على الشروط وسياسة الخصوصية')}</label>` : ''}
          <button class="btn red wide" ${a.busy ? 'aria-busy="true"' : ''}>${a.via === 'phone' ? tr('Send code', 'Envoyer le code', 'أرسل الرمز') : up ? tr('Create account', 'Créer le compte', 'إنشاء الحساب') : t('signIn')}</button>
        </form>`;
      return `<div class="wrap"><div class="auth">
        <div class="panel plate"><h2>${tr('Every ride, live.', 'Chaque course, en direct.', 'كل سباق، مباشرة.')}</h2><p>${tr('Follow horses and riders across Tunisia: vet-gate heart rates, positions on the course, results, and horses for sale.', 'Suivez chevaux et cavaliers dans toute la Tunisie : fréquences cardiaques aux contrôles, positions, résultats et chevaux à vendre.', 'تابع الخيول والفرسان في كامل تونس: النبض عند البوابات البيطرية، المواقع على المسلك، النتائج، والخيول المعروضة للبيع.')}</p>${horse(3, 2.4)}${weaveBand(26)}</div>
        <div class="panel authcard">${body}</div>
      </div></div>`;
    },
    act: {
      authmode: (el, root) => { Object.assign(A(), { mode: el.dataset.v, err: '' }); repaint(root); },
      authvia: (el, root) => { Object.assign(A(), { via: el.dataset.v, err: '' }); repaint(root); },
      role: (el, root) => { A().role = el.dataset.v; repaintKeepScroll(root); },
      showpass: (el, root) => { A().show = !A().show; repaint(root); requestAnimationFrame(() => $('[data-k=pass]', root)?.focus()); },
      forgot: () => toast(tr('We’ve sent a reset link if that email has an account.', 'Si un compte existe, un lien de réinitialisation a été envoyé.', 'إن وُجد حساب بهذا البريد، فقد أرسلنا رابط إعادة التعيين.')),
      social: el => { toast(tr(`Opening ${el.dataset.v}…`, `Ouverture de ${el.dataset.v}…`, `جارٍ فتح ${el.dataset.v}…`)); setTimeout(() => { location.hash = 'home'; }, 900); },
      authback: (el, root) => { Object.assign(A(), { step: 'start', err: '' }); repaint(root); },
      resend: () => toast(tr('New code sent', 'Nouveau code envoyé', 'أُرسل رمز جديد')),
      authsubmit: (el, root) => {
        const a = A(), up = a.mode === 'up'; a.err = '';
        if (up && !a.name.trim()) a.err = tr('Enter your name.', 'Indiquez votre nom.', 'أدخل اسمك.');
        else if (a.via === 'phone' && a.phone.replace(/\D/g, '').length !== 8) a.err = tr('Tunisian mobile numbers have 8 digits, for example 20 123 456.', 'Les numéros mobiles tunisiens ont 8 chiffres, par exemple 20 123 456.', 'أرقام الجوال التونسية من 8 أرقام، مثل 20 123 456.');
        else if (a.via === 'email' && !/^\S+@\S+\.\S+$/.test(a.email)) a.err = tr('Enter an email address like name@example.com.', 'Saisissez une adresse comme nom@exemple.com.', 'أدخل بريدًا إلكترونيًا مثل name@example.com.');
        else if (a.via === 'email' && a.pass.length < (up ? 8 : 1)) a.err = up ? tr('Use at least 8 characters for your password.', 'Utilisez au moins 8 caractères.', 'استخدم 8 أحرف على الأقل لكلمة السرّ.') : tr('Enter your password.', 'Saisissez votre mot de passe.', 'أدخل كلمة السرّ.');
        else if (up && !a.terms) a.err = tr('Accept the terms to create your account.', 'Acceptez les conditions pour créer votre compte.', 'وافق على الشروط لإنشاء حسابك.');
        if (a.err) { repaint(root); return; }
        a.busy = true; repaint(root);
        setTimeout(() => { a.busy = false; if (a.via === 'phone') { a.step = 'code'; repaint(root); requestAnimationFrame(() => $('[data-in=otp]')?.focus()); } else { S.auth = null; toast(tr('Signed in', 'Connecté', 'تمّ تسجيل الدخول')); location.hash = 'home'; } }, 900);
      },
      authcode: (el, root) => {
        const a = A(), code = $$('[data-in=otp]', root).map(i => i.value).join('');
        if (code.length < 6) { a.err = tr('Enter all 6 digits.', 'Saisissez les 6 chiffres.', 'أدخل الأرقام الستة.'); repaint(root); return; }
        if (code === '000000') { a.err = tr('That code doesn’t match. Check the SMS or send a new code.', 'Ce code ne correspond pas. Vérifiez le SMS ou demandez un nouveau code.', 'الرمز غير مطابق. تحقّق من الرسالة أو اطلب رمزًا جديدًا.'); repaint(root); return; }
        a.busy = true; repaint(root); setTimeout(() => { S.auth = null; toast(tr('Signed in', 'Connecté', 'تمّ تسجيل الدخول')); location.hash = 'home'; }, 800);
      },
    },
    input: {
      af: el => { const a = A(); a[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; },
      otp: (el, root, e) => { if (e.type !== 'input') return; el.value = el.value.replace(/\D/g, '').slice(-1); if (el.value) $(`[data-in=otp][data-i="${+el.dataset.i + 1}"]`, root)?.focus(); },
    },
  };
  document.addEventListener('keydown', e => { if (e.key === 'Backspace' && e.target.matches('[data-in=otp]') && !e.target.value) { const p = e.target.closest('.otp').querySelector(`[data-i="${+e.target.dataset.i - 1}"]`); p?.focus(); } });
  document.addEventListener('paste', e => { const el = e.target.closest?.('[data-in=otp]'); if (!el) return; const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (!d) return; e.preventDefault(); const ins = $$('[data-in=otp]', el.closest('.otp')); d.split('').forEach((c, i) => { if (ins[i]) ins[i].value = c; }); ins[Math.min(5, d.length)]?.focus(); });

  /* ================= PROFILE + SETTINGS ================= */
  const NOTI = () => [['start', tr('A followed event starts', 'Une épreuve suivie commence', 'بداية تظاهرة تتابعها'), tr('Push and email', 'Push et e-mail', 'إشعار وبريد إلكتروني')], ['gate', tr('Vet-gate results for followed horses', 'Résultats des contrôles des chevaux suivis', 'نتائج البوابات البيطرية للخيول التي تتابعها'), tr('Push, as they happen', 'Push, en direct', 'إشعار، فور حدوثها')], ['result', tr('Final results', 'Résultats finaux', 'النتائج النهائية'), tr('Push', 'Push', 'إشعار')], ['msg', tr('Marketplace messages', 'Messages du marché', 'رسائل السوق'), tr('Push and SMS', 'Push et SMS', 'إشعار ورسالة قصيرة')], ['price', tr('Price drops on saved horses', 'Baisses de prix des chevaux enregistrés', 'تخفيض أسعار الخيول المحفوظة'), tr('Email, weekly', 'E-mail, hebdomadaire', 'بريد إلكتروني، أسبوعيًا')]];
  V.profile = {
    title: () => tr('Profile and settings', 'Profil et réglages', 'الملف والإعدادات'),
    html: () => {
      const n = S.noti || (S.noti = { start: true, gate: true, result: true, msg: true, price: false });
      const fh = [...S.follows].filter(id => G.horses[id]), fr = [...S.followRiders].filter(id => G.riders[id]);
      return `<div class="wrap">
      <div class="pagehead"><div class="prow" style="grid-template-columns:auto minmax(0,1fr)"><span class="avr lg" style="background:var(--indigo)" aria-hidden="true">${G.me.ini}</span><div><h1>${esc(L(G.me.name))}</h1><p>${tr(`Fan · ${L(G.gov[G.me.gov])} · member since March 2026`, `Passionné · ${L(G.gov[G.me.gov])} · membre depuis mars 2026`, `مشجّع · ${L(G.gov[G.me.gov])} · عضو منذ مارس 2026`)}</p></div></div></div>
      <div class="setgrid">
        <nav class="panel setnav" aria-label="${esc(tr('Settings sections', 'Sections', 'أقسام الإعدادات'))}">${[['s-follow', t('following')], ['s-display', tr('Language and display', 'Langue et affichage', 'اللغة والعرض')], ['s-noti', t('notifications')], ['s-account', tr('Account and sign-in', 'Compte et connexion', 'الحساب وتسجيل الدخول')]].map(([k, v]) => `<a href="#profile" data-act="jump" data-v="${k}">${v}</a>`).join('')}</nav>
        <div class="stack">
          <section class="panel" id="s-follow"><div class="ph"><h2>${tr('Followed horses', 'Chevaux suivis', 'الخيول التي تتابعها')}</h2><a class="lnk" href="#horses">${tr('Find horses', 'Trouver des chevaux', 'ابحث عن خيول')}${ic('arrow')}</a></div>
            ${fh.length ? `<div>${fh.map(id => { const h = G.horses[id], lv = G.live.find(r => r.horse === id); return `<div class="setrow"><a class="prow" style="grid-template-columns:64px minmax(0,1fr);text-decoration:none" href="#horse" data-act="go" data-to="horse" data-k="horse" data-v="${id}"><span class="thumb" style="${plateBg(G.riders[h.rider].c)}">${horse(h.f, 9)}</span><span><b>${esc(L(h.name))}</b><span>${lv ? `<span class="lvt">${t('live')}</span> · ${fmt.ord(lv.pos)}` : `${esc(L(G.disc[h.d]))} · ${esc(riderName(h.rider))}`}</span></span></a><button class="btn out sm" data-act="unfollow" data-set="follows" data-v="${id}">${tr('Unfollow', 'Ne plus suivre', 'إلغاء المتابعة')}</button></div>`; }).join('')}</div>`
              : `<div class="empty"><b>${tr('No followed horses', 'Aucun cheval suivi', 'لا تتابع أي حصان')}</b>${tr('Follow horses to get their vet-gate results and finishes.', 'Suivez des chevaux pour recevoir leurs contrôles et résultats.', 'تابع الخيول لتصلك نتائج بواباتها البيطرية ونتائجها.')}</div>`}
            <div class="ph" style="border-top:1px solid var(--line)"><h2>${tr('Followed riders', 'Cavaliers suivis', 'الفرسان الذين تتابعهم')}</h2></div>
            ${fr.length ? fr.map(id => `<div class="setrow"><a class="prow" style="grid-template-columns:44px minmax(0,1fr);text-decoration:none" href="#rider" data-act="go" data-to="rider" data-k="rider" data-v="${id}">${UI.avatar(id)}<span><b>${esc(riderName(id))}</b><span>${esc(L(G.riders[id].club))}</span></span></a><button class="btn out sm" data-act="unfollow" data-set="followRiders" data-v="${id}">${tr('Unfollow', 'Ne plus suivre', 'إلغاء المتابعة')}</button></div>`).join('') : `<div class="empty">${tr('No followed riders', 'Aucun cavalier suivi', 'لا تتابع أي فارس')}</div>`}
          </section>
          <section class="panel" id="s-display"><div class="ph"><h2>${tr('Language and display', 'Langue et affichage', 'اللغة والعرض')}</h2></div>
            <div class="setrow"><div><b>${t('language')}</b><span>${tr('Arabic switches the whole layout to right to left', 'L’arabe passe toute l’interface de droite à gauche', 'العربية تقلب الواجهة كاملة من اليمين إلى اليسار')}</span></div><div class="seg" role="group" aria-label="${esc(t('language'))}">${[['en', 'English'], ['fr', 'Français'], ['ar', 'العربية']].map(([k, v]) => `<button data-act="lang" data-lang="${k}" aria-pressed="${S.lang === k}" lang="${k}">${v}</button>`).join('')}</div></div>
            <div class="setrow"><div><b>${tr('Theme', 'Thème', 'المظهر')}</b><span>${tr('Remembered on this device', 'Mémorisé sur cet appareil', 'يُحفظ على هذا الجهاز')}</span></div><div class="seg" role="group" aria-label="${esc(tr('Theme', 'Thème', 'المظهر'))}">${[['dark', 'moon', t('dark')], ['light', 'sun', t('light')]].map(([k, i, v]) => `<button data-act="theme" data-to="${k}" aria-pressed="${S.theme === k}">${ic(i)}${v}</button>`).join('')}</div></div>
          </section>
          <section class="panel" id="s-noti"><div class="ph"><h2>${t('notifications')}</h2></div>
            ${NOTI().map(([k, a, b]) => `<div class="setrow"><div><b>${a}</b><span>${b}</span></div><button class="sw" role="switch" data-act="noti" data-v="${k}" aria-checked="${n[k]}"><i></i><span class="vh">${a}</span></button></div>`).join('')}
          </section>
          <section class="panel" id="s-account"><div class="ph"><h2>${tr('Account and sign-in', 'Compte et connexion', 'الحساب وتسجيل الدخول')}</h2></div>
            <div class="setrow"><div><b>${tr('Phone', 'Téléphone', 'الهاتف')}</b><span dir="ltr">+216 •• ••• 456</span></div><span class="linked">${ic('check')}${tr('Verified', 'Vérifié', 'موثّق')}</span></div>
            <div class="setrow"><div><b>Google</b><span>${tr('Sign in with your Google account', 'Connexion avec votre compte Google', 'الدخول بحساب Google')}</span></div><span class="linked">${ic('check')}${tr('Connected', 'Connecté', 'متّصل')}</span></div>
            <div class="setrow"><div><b>Apple</b><span>${tr('Sign in with Apple', 'Connexion avec Apple', 'الدخول عبر Apple')}</span></div><button class="btn out sm" data-act="link">${tr('Connect', 'Associer', 'ربط')}</button></div>
            <div class="setrow"><div><b>${tr('Email and password', 'E-mail et mot de passe', 'البريد وكلمة السرّ')}</b><span>${tr('Not set', 'Non défini', 'غير محدّد')}</span></div><button class="btn out sm" data-act="link">${tr('Add', 'Ajouter', 'إضافة')}</button></div>
            <div class="setrow"><a class="btn out" href="#signin">${ic('logout')}${tr('Sign out', 'Se déconnecter', 'تسجيل الخروج')}</a></div>
          </section>
        </div>
      </div></div>`;
    },
    act: {
      unfollow: (el, root) => { S[el.dataset.set].delete(el.dataset.v); UI.persist(); repaintKeepScroll(root); toast(tr('Unfollowed', 'Vous ne suivez plus', 'أُلغيت المتابعة')); },
      noti: el => { const k = el.dataset.v; S.noti[k] = !S.noti[k]; el.setAttribute('aria-checked', S.noti[k]); },
      jump: (el, root) => $('#' + el.dataset.v, root)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      link: () => toast(tr('Opens the provider’s sign-in in the real app', 'Ouvre la connexion du fournisseur dans l’application', 'يفتح صفحة الدخول لدى المزوّد في التطبيق الفعلي')),
    },
  };

  /* ================= LOGO OPTIONS ================= */
  const LOGOS = () => [
    ['horse', tr('A · Horse mark', 'A · Le cheval', 'أ · الحصان'), tr('The splash outline in saffron, frozen at the moment all four legs are spread apart, so it reads as a horse at full gallop even at icon size.', 'Le contour de l’écran d’accueil, en safran, figé au moment où les quatre jambes sont écartées : on lit un cheval au galop, même en icône.', 'خطوط شاشة البداية باللون الزعفراني، مجمَّدة في اللحظة التي تتباعد فيها القوائم الأربع، فيُقرأ حصانًا في كامل عدوه حتى بحجم الأيقونة.')],
    ['weave', tr('B · Woven lozenge', 'B · Le losange tissé', 'ب · المعيّن المنسوج'), tr('A G set inside the Kairouan carpet lozenge, the same medallion that marks vet gates on the course. Most distinctive; strongest as an app icon.', 'Un G dans le losange du tapis de Kairouan, le médaillon qui marque les contrôles sur le parcours. Le plus distinctif ; idéal en icône.', 'حرف G داخل معيّن زربية القيروان، وهو نفس الوسام الذي يُعلِّم البوابات البيطرية على المسلك. الأكثر تميّزًا، والأقوى كأيقونة تطبيق.')],
    ['word', tr('C · Condensed wordmark', 'C · Le logotype condensé', 'ج · الشعار الكتابي المكثّف'), tr('GALOPIA set in capitals, with a horseshoe as the O. Plain and broadcast-ready; the horseshoe alone becomes the app icon.', 'GALOPIA en capitales, un fer à cheval en guise de O. Sobre et prêt pour l’antenne ; le fer seul devient l’icône.', 'GALOPIA بأحرف كبيرة، وحدوة حصان مكان حرف O. بسيط وجاهز للبث؛ والحدوة وحدها تصبح أيقونة التطبيق.')],
    ['kufic', tr('D · Kufic monogram', 'D · Le monogramme coufique', 'د · المونوغرام الكوفي'), tr('A G built cell by cell on a square grid, in the spirit of geometric Kufic lettering, in cream on carpet indigo. Calm and architectural; works as a stamp, a badge or an icon.', 'Un G construit case par case sur une grille carrée, dans l’esprit du coufique géométrique, crème sur indigo. Calme et architectural ; fonctionne en tampon, en badge ou en icône.', 'حرف G مبنيّ خانةً خانة على شبكة مربّعة، بروح الخط الكوفي الهندسي، بلون كريمي على نيلي الزربية. هادئ ومعماري؛ يصلح ختمًا أو شارة أو أيقونة.')],
    ['bi', tr('E · Bilingual wordmark', 'E · Le logotype bilingue', 'هـ · الشعار الثنائي اللغة'), tr('Galopia and غالوبيا side by side, Latin in Saira Condensed and Arabic in Noto Kufi, with the letter غ as the icon. Says Tunisian at first glance and works in all three languages.', 'Galopia et غالوبيا côte à côte, le latin en Saira Condensed et l’arabe en Noto Kufi, la lettre غ pour l’icône. Tunisien au premier regard, et valable dans les trois langues.', 'Galopia وغالوبيا جنبًا إلى جنب، اللاتيني بخط Saira Condensed والعربي بخط Noto Kufi، وحرف الغين أيقونةً. تونسي من النظرة الأولى، ويصلح في اللغات الثلاث.')],
  ];
  V.brand = {
    title: () => tr('Logo options', 'Pistes de logo', 'خيارات الشعار'),
    html: () => `<div class="wrap">
      <div class="pagehead"><div><h1>${tr('Logo options', 'Pistes de logo', 'خيارات الشعار')}</h1><p>${tr('C, the condensed wordmark, is the chosen logo. The other four stay here for reference, and you can still try any of them in the header.', 'C, le logotype condensé, est le logo retenu. Les quatre autres restent ici pour mémoire, et vous pouvez toujours les essayer dans l’en-tête.', 'الخيار ج، الشعار الكتابي المكثّف، هو الشعار المعتمد. تبقى الخيارات الأربعة الأخرى هنا للرجوع إليها، ويمكنك تجربة أيّ منها في الشريط العلوي.')}</p></div></div>
      <div class="logos">${LOGOS().map(([k, name, about]) => `<section class="panel logo-opt" aria-label="${esc(name)}">
        <div class="tile dk"><small>${t('dark')}</small>${lockup(k, 54)}</div>
        <div class="tile lt"><small>${t('light')}</small>${lockup(k, 54)}</div>
        <div class="info"><h2>${name}${k === 'word' ? `<span class="chip gold chosen">${tr('Chosen', 'Retenu', 'المعتمد')}</span>` : ''}</h2><p>${about}</p>
          <div class="icons">${[[96, true], [60, true], [60, false], [32, true]].map(([px, dk]) => `<figure>${appIcon(k, px, dk)}<figcaption>${px === 32 ? tr('32 px', '32 px', '32 بكسل') : px === 96 ? tr('App icon', 'Icône', 'أيقونة التطبيق') : dk ? t('dark') : t('light')}</figcaption></figure>`).join('')}</div>
          <button class="btn ${S.logo === k ? 'ink' : 'out'} sm" data-act="trylogo" data-v="${k}" aria-pressed="${S.logo === k}">${S.logo === k ? `${ic('check')}${tr('In the header', 'Dans l’en-tête', 'في الشريط العلوي')}` : tr('Try in header', 'Essayer dans l’en-tête', 'جرّبه في الشريط العلوي')}</button></div>
      </section>`).join('')}</div>
      <p class="foot">${tr('Wordmarks use Saira Condensed ExtraBold; the final files will be outlined.', 'Les logotypes utilisent Saira Condensed ExtraBold ; les fichiers finaux seront vectorisés.', 'الشعارات الكتابية بخط Saira Condensed ExtraBold؛ وستُحوَّل الملفات النهائية إلى مسارات.')}</p></div>`,
    act: { trylogo: (el, root) => { S.logo = el.dataset.v; store.set('brand', S.logo); UI.refreshHeader(); repaintKeepScroll(root); toast(tr('Logo updated in the header', 'Logo mis à jour dans l’en-tête', 'حُدِّث الشعار في الشريط العلوي')); } },
  };

  /* ================= MOBILE: phone frames rendering the real views ================= */
  const TABS = () => [['home', 'home', t('home')], ['cal', 'cal', t('events')], ['horse', null, t('horses')], ['tag', 'tag', t('market')], ['user', 'user', t('profile')]];
  const phone = (view, title, on, cap) => `<figure class="phone"><div class="frame"><div class="screen">
      <div class="island" aria-hidden="true"></div>
      <div class="sbar" dir="ltr" aria-hidden="true"><span>12:31</span><span class="ico"><i style="width:3px;height:6px"></i><i style="width:3px;height:8px"></i><i style="width:3px;height:10px"></i><i style="width:20px;height:10px;border-radius:3px;margin-left:4px"></i></span></div>
      <div class="abar">${MARK[S.logo](S.logo === 'horse' ? 18 : 24)}<b>${esc(title)}</b>${view === 'event' ? `<span class="chip live"><i></i>${t('live')}</span>` : ic('more')}</div>
      <div class="scr" data-phone-view="${view}" tabindex="0" aria-label="${esc(cap)}"></div>
      <nav class="tbar" aria-hidden="true">${TABS().map(([k, i, n], j) => `<span class="${j === on ? 'on' : ''}">${i ? ic(i) : `<svg class="i" viewBox="0 0 437 279"><path d="${GALOP.frames[2]}" fill="none" stroke="currentColor" stroke-width="30" stroke-linejoin="round"/></svg>`}${n}</span>`).join('')}</nav>
    </div></div><figcaption>${esc(cap)}</figcaption></figure>`;
  V.mobile = {
    title: () => tr('Mobile views', 'Vues mobiles', 'واجهات الهاتف'),
    html: () => `<div class="wrap">
      <div class="pagehead"><div><h1>${tr('Mobile views', 'Vues mobiles', 'واجهات الهاتف')}</h1><p>${tr('The same screens at phone width: each frame runs the real view, so it follows the language and theme you pick.', 'Les mêmes écrans en largeur mobile : chaque cadre exécute la vraie vue et suit la langue et le thème choisis.', 'الشاشات نفسها بعرض الهاتف: كل إطار يشغّل الواجهة الفعلية، فيتبع اللغة والمظهر اللذين تختارهما.')}</p></div></div>
      <div class="phones">
        ${phone('event', tr('Tozeur', 'Tozeur', 'توزر'), 1, tr('Live endurance event', 'Endurance en direct', 'القدرة والتحمّل مباشرة'))}
        ${phone('horse', horseName('rih'), 2, tr('Horse profile', 'Fiche cheval', 'ملف الحصان'))}
        ${phone('chat', riderName('rania'), 3, tr('Marketplace chat', 'Messages du marché', 'محادثة السوق'))}
      </div></div>`,
    mount: root => {
      $$('[data-phone-view]', root).forEach(scr => {
        if (scr.firstElementChild) return;
        const v = scr.dataset.phoneView;
        if (v === 'horse') S.horse = 'rih';
        if (v === 'chat') { S.chat = S.chat || 'c1'; S.chatList = false; }
        UI.paint(scr, v, { phone: true });
      });
    },
  };
})();
