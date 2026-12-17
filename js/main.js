// DawaDost: shared script for all three pages.
// Each block checks that its elements exist, so the same file is safe on every page.

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const rupees = n => '₹' + Math.round(n).toLocaleString('en-IN');

/* Mobile menu */
const menuBtn = $('.menu');
const nav = $('#nav');
if (menuBtn && nav) {
  menuBtn.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });
}

/* Savings calculator (home page) */
const spend = $('#spend');
if (spend) {
  const update = () => {
    const monthly = Number(spend.value);
    $('#spendOut').textContent = rupees(monthly);
    // A generic is typically 50–70% cheaper, so you pay 30–50% of the brand price.
    $('#pay').textContent = `${rupees(monthly * 0.3)}–${rupees(monthly * 0.5)}`;
    $('#year').textContent = `${rupees(monthly * 0.5 * 12)}–${rupees(monthly * 0.7 * 12)}`;
  };
  spend.addEventListener('input', update);
  update();
}

/* Build plan bars (how-it-works page): month columns come from data attributes */
$$('.plan .ln i').forEach(bar => {
  bar.style.gridColumn = `${+bar.dataset.from + 1} / ${+bar.dataset.to + 1}`;
});

/* Team list (about page) */
const team = [
  ['Aditya Jaggi', '2025/601'],
  ['Prachi Jain', '2025/603'],
  ['Akshat Varshney', '2025/604'],
  ['Ria Malhotra', '2025/606'],
  ['Gunjan Kumari', '2025/619'],
  ['Ankit Singh', '2025/624'],
];
const teamBox = $('#team');
if (teamBox) {
  teamBox.innerHTML = team.map(([name, roll]) => {
    const initials = name.split(' ').map(w => w[0]).join('');
    return `<div><span class="av">${initials}</span><span><b>${name}</b><small>${roll}</small></span></div>`;
  }).join('');
}

/* Scroll reveal + price bars that grow when they come into view */
const fills = $$('.fill[data-w]');
const growBars = () => fills.forEach(f => { f.style.width = f.dataset.w + '%'; });

const targets = $$('section h2, .probs li, .people > div, .step, .stats > div, .team > div, .calc');
if ('IntersectionObserver' in window) {
  targets.forEach(el => el.classList.add('reveal'));
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      io.unobserve(e.target);
    });
  }, { threshold: 0.15 });
  targets.forEach(el => io.observe(el));

  const bars = $('.bars');
  if (bars) {
    const barIo = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { growBars(); barIo.disconnect(); }
    }, { threshold: 0.4 });
    barIo.observe(bars);
  }
} else {
  growBars();
}

/* ------------------------------------------------------------------
   Scan demo (home page)
   A click-through of what happens after "Scan a prescription":
   camera → reading → confirm medicines → daily plan → reminders on.
   Medicines and prices are sample data for the demo.
------------------------------------------------------------------ */
const scanDlg = $('#scan');
if (scanDlg) {
  const SLOTS = {
    // mins = minutes after midnight, used to find the next dose from the current time
    morning:   { label: 'Morning',   when: 'after breakfast', time: '8:30 am', mins: 8 * 60 + 30 },
    afternoon: { label: 'Afternoon', when: 'after lunch',     time: '1:30 pm', mins: 13 * 60 + 30 },
    night:     { label: 'Night',     when: 'after dinner',    time: '8:30 pm', mins: 20 * 60 + 30 },
  };
  const SAMPLE = [
    { name: 'Telma 40',     salt: 'Telmisartan 40mg', slots: ['night'],            brand: 440, generic: 132 },
    { name: 'Glycomet 500', salt: 'Metformin 500mg',  slots: ['morning', 'night'], brand: 120, generic: 48 },
    { name: 'Ecosprin 75',  salt: 'Aspirin 75mg',     slots: ['afternoon'],        brand: 60,  generic: 24 },
  ];
  const READING = ['Finding medicine names', 'Reading the dosage', 'Matching each salt', 'Checking generic prices'];

  let st, timer;
  const fresh = () => ({
    step: 0, photo: null, who: 'Papa', via: 'WhatsApp',
    meds: SAMPLE.map(m => ({ ...m, on: true, slots: [...m.slots] })),
  });
  const chosen = () => st.meds.filter(m => m.on && m.slots.length);

  const slip = `<svg viewBox="0 0 200 250" class="sc-slip" aria-hidden="true"><rect width="200" height="250" rx="4" fill="#fffdf8"/>
    <text x="16" y="62" font-family="Kalam" font-weight="700" font-size="26" fill="#1f3a8a">Rx</text>
    <g fill="none" stroke="#1f3a8a" stroke-width="2" stroke-linecap="round">
    <path d="M56 56c8-8 12 5 18-1s9-6 13 0 10-5 16 1"/><path d="M24 104c8-6 13 3 21-2s10-5 15 1 10-3 15 0"/>
    <path d="M24 122c5-3 11 2 16-1"/><path d="M24 164c10-6 13 5 22-2s11-3 16 2"/><path d="M24 182c6-3 10 3 16 0"/>
    <path d="M110 220c8-11 14 8 21-3s11-2 15 5"/></g></svg>`;

  const screens = [
    // 0 · camera
    () => `
      <h2 id="scanTitle">Point at the prescription</h2>
      <p>Fit the whole slip or strip inside the frame. Good light helps.</p>
      <div class="sc-view">${st.photo ? `<img src="${st.photo}" alt="Your uploaded photo">` : slip}
        <i class="sc-line"></i><b class="c1"></b><b class="c2"></b><b class="c3"></b><b class="c4"></b></div>
      <div class="sc-acts">
        <label class="btn">Take photo<input type="file" accept="image/*" capture="environment" class="scFile" hidden></label>
        <label class="btn ghost">Upload from gallery<input type="file" accept="image/*" class="scFile" hidden></label>
        <button class="textlink" data-go="1" type="button">Use a sample prescription instead</button>
      </div>`,
    // 1 · reading
    () => `
      <h2 id="scanTitle">Reading your prescription…</h2>
      <div class="sc-view sc-dim">${st.photo ? `<img src="${st.photo}" alt="">` : slip}<i class="sc-line"></i></div>
      <div class="meter"><i id="scBar" style="width:0"></i></div>
      <p id="scStatus" class="sc-status">${READING[0]}</p>`,
    // 2 · confirm medicines
    () => `
      <h2 id="scanTitle">We found ${st.meds.length} medicines. Look right?</h2>
      ${st.photo ? `<div class="sc-thumb"><img src="${st.photo}" alt="The photo you scanned"><span>Your photo<small>Results below are sample medicines. Reading real prescriptions comes in the full app.</small></span></div>` : ''}
      <p>Untick anything that's wrong, and tap the times to fix them.</p>
      <ul class="sc-meds">${st.meds.map((m, i) => `
        <li class="${m.on ? '' : 'off'}">
          <label class="sc-chk"><input type="checkbox" data-med="${i}" ${m.on ? 'checked' : ''}>
            <span><b>${m.name}</b><small>${m.salt}</small></span></label>
          <div class="sc-slots">${Object.entries(SLOTS).map(([k, s]) => `
            <button type="button" class="${m.slots.includes(k) ? 'on' : ''}" data-slot="${i}:${k}" aria-pressed="${m.slots.includes(k)}">${s.label}</button>`).join('')}
          </div></li>`).join('')}
      </ul>
      <div class="sc-acts"><button class="btn" data-go="3" type="button" ${chosen().length ? '' : 'disabled'}>Confirm &amp; build plan</button></div>`,
    // 3 · daily plan
    () => `
      <h2 id="scanTitle">${st.who}'s daily plan</h2>
      <div class="sc-plan">${Object.entries(SLOTS).map(([k, s]) => {
        const list = chosen().filter(m => m.slots.includes(k));
        return list.length ? `<div><span class="sc-time">${s.time}<small>${s.when}</small></span>
          <span>${list.map(m => `<b>${m.name}</b> · 1 tablet`).join('<br>')}</span></div>` : '';
      }).join('')}</div>
      <p class="sc-q">Who takes these?</p>
      <div class="sc-pick" data-pick="who">${['Papa', 'Mummy', 'Dadi', 'Nana'].map(w =>
        `<button type="button" class="${st.who === w ? 'on' : ''}" aria-pressed="${st.who === w}">${w}</button>`).join('')}</div>
      <p class="sc-q">Remind them by</p>
      <div class="sc-pick" data-pick="via">${['WhatsApp', 'Phone call'].map(w =>
        `<button type="button" class="${st.via === w ? 'on' : ''}" aria-pressed="${st.via === w}">${w}</button>`).join('')}</div>
      <div class="sc-acts"><button class="btn" data-go="4" type="button">Turn on reminders</button></div>`,
    // 4 · done + savings
    () => {
      const meds = chosen();
      const brand = meds.reduce((a, m) => a + m.brand, 0);
      const gen = meds.reduce((a, m) => a + m.generic, 0);
      const next = nextDose(meds);
      return `
      <div class="sc-ok" aria-hidden="true">&#10003;</div>
      <h2 id="scanTitle">Reminders are on for ${st.who}</h2>
      <p>${st.who} gets a ${st.via === 'WhatsApp' ? 'WhatsApp message' : 'phone call'} at each dose time. The first one is at <b>${next.slot.time} ${next.day}</b>. You'll see when each dose is marked taken.</p>
      <div class="sc-save">
        <p class="ct">Switch to generics, same salts</p>
        <div class="row"><span>Branded, per month</span><span class="strike">${rupees(brand)}</span></div>
        <div class="row"><span>Generic, per month</span><span><b>${rupees(gen)}</b> <span class="pill">save ${rupees(brand - gen)}</span></span></div>
        <p class="fine">Sample prices. Check with your doctor or pharmacist before switching.</p>
      </div>
      <div class="sc-acts"><button class="btn" id="scDone" type="button">Done</button>
        <button class="btn ghost" data-go="0" data-reset type="button">Scan another</button></div>`;
    },
  ];

  // The next dose time from now, among slots that a chosen medicine uses.
  // If every dose today has passed, wrap around to the first one tomorrow.
  const nextDose = (meds, now = new Date()) => {
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const used = Object.entries(SLOTS)
      .filter(([key]) => meds.some(m => m.slots.includes(key)))
      .map(([, slot]) => slot)
      .sort((a, b) => a.mins - b.mins);
    const later = used.find(s => s.mins > nowMins);
    if (!later) return { slot: used[0], day: 'tomorrow' };
    return { slot: later, day: later.mins >= 17 * 60 ? 'tonight' : 'today' };
  };

  const startReading = () => {
    let pct = 0;
    clearInterval(timer);
    timer = setInterval(() => {
      pct = Math.min(100, pct + 4);
      const bar = $('#scBar'), status = $('#scStatus');
      if (!bar) return clearInterval(timer);
      bar.style.width = pct + '%';
      status.textContent = READING[Math.min(READING.length - 1, Math.floor(pct / 26))];
      if (pct === 100) { clearInterval(timer); setTimeout(() => go(2), 350); }
    }, 90);
  };

  const render = () => {
    $('#scBody').innerHTML = screens[st.step]();
    $('#scDots').innerHTML = screens.map((_, i) => `<i class="${i <= st.step ? 'on' : ''}"></i>`).join('');
    $('#scBack').style.visibility = [2, 3].includes(st.step) ? 'visible' : 'hidden';
    if (st.step === 1) startReading();
  };
  const go = n => { st.step = n; render(); };

  // Start the flow. With a photo we skip the camera screen and go straight to "Reading…".
  const open = (photo = null) => {
    if (st?.photo) URL.revokeObjectURL(st.photo); // free the previous photo's memory
    st = fresh();
    st.photo = photo;
    st.step = photo ? 1 : 0;
    render();
    if (!scanDlg.open) scanDlg.showModal();
  };
  const usePhoto = input => {
    const file = input.files[0];
    input.value = ''; // so picking the same photo again still fires "change"
    if (!file) return;
    if (!file.type.startsWith('image/')) return showNotAPhoto();
    open(URL.createObjectURL(file));
  };
  const showNotAPhoto = () => {
    open(); // back to the camera screen with a hint
    $('#scBody').insertAdjacentHTML('afterbegin', '<p class="sc-err">That file isn\'t a photo. Try a JPG or PNG.</p>');
  };
  const close = () => { clearInterval(timer); scanDlg.close(); };

  // Hero button: open the phone camera (or the file picker on a laptop) right away.
  const heroFile = $('#heroFile');
  $('#scanBtn').addEventListener('click', () => heroFile.click());
  heroFile.addEventListener('change', () => usePhoto(heroFile));
  $('#sampleBtn').addEventListener('click', () => open());
  $('#scClose').addEventListener('click', close);
  $('#scBack').addEventListener('click', () => go(st.step === 2 ? 0 : st.step - 1));
  scanDlg.addEventListener('close', () => clearInterval(timer));
  scanDlg.addEventListener('click', e => { if (e.target === scanDlg) close(); }); // click outside

  // One delegated listener handles every button inside the flow.
  $('#scBody').addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.id === 'scDone') return close();
    if (t.dataset.go) { if ('reset' in t.dataset) return open(); return go(+t.dataset.go); }
    if (t.dataset.slot) {
      const [i, k] = t.dataset.slot.split(':');
      const s = st.meds[i].slots;
      s.includes(k) ? s.splice(s.indexOf(k), 1) : s.push(k);
      return render();
    }
    const pick = t.closest('[data-pick]');
    if (pick) { st[pick.dataset.pick] = t.textContent; render(); }
  });
  $('#scBody').addEventListener('change', e => {
    if (e.target.dataset.med) { st.meds[e.target.dataset.med].on = e.target.checked; render(); }
    if (e.target.classList.contains('scFile')) usePhoto(e.target);
  });
}
