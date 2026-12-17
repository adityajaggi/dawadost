// DawaDost reader: turns a photo into a list of medicines.
// 1. shrink the photo, 2. read its text with Tesseract.js (runs in the browser,
// the photo is never uploaded), 3. match words against known medicine names,
// 4. read dose patterns like "1-0-1" or "BD" on the same line.

const DawaReader = (() => {
  // Pinned versions, all served from jsDelivr.
  const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/';
  const PATHS = {
    workerPath: TESS + 'worker.min.js',
    corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0',
    langPath: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int',
  };

  // Common Indian brands for long-term conditions, and the salt each contains.
  // Salt names are also matched directly, for strips that print the generic name.
  const BRANDS = {
    telma: 'Telmisartan', telmikind: 'Telmisartan', losar: 'Losartan',
    amlong: 'Amlodipine', stamlo: 'Amlodipine', amlodac: 'Amlodipine', cilacar: 'Cilnidipine',
    metolar: 'Metoprolol', concor: 'Bisoprolol',
    glycomet: 'Metformin', glyciphage: 'Metformin', gemer: 'Glimepiride + Metformin',
    amaryl: 'Glimepiride', zoryl: 'Glimepiride', janumet: 'Sitagliptin + Metformin',
    istamet: 'Sitagliptin + Metformin', januvia: 'Sitagliptin', galvus: 'Vildagliptin',
    ecosprin: 'Aspirin', clopilet: 'Clopidogrel',
    atorva: 'Atorvastatin', rosuvas: 'Rosuvastatin',
    thyronorm: 'Levothyroxine', eltroxin: 'Levothyroxine',
    pantocid: 'Pantoprazole', razo: 'Rabeprazole',
    shelcal: 'Calcium + Vitamin D3', dolo: 'Paracetamol', crocin: 'Paracetamol',
    montair: 'Montelukast', azithral: 'Azithromycin', augmentin: 'Amoxicillin + Clavulanic acid',
  };
  const SALTS = ['metformin', 'telmisartan', 'losartan', 'amlodipine', 'cilnidipine', 'metoprolol',
    'bisoprolol', 'glimepiride', 'sitagliptin', 'vildagliptin', 'aspirin', 'clopidogrel',
    'atorvastatin', 'rosuvastatin', 'levothyroxine', 'pantoprazole', 'rabeprazole',
    'paracetamol', 'montelukast', 'azithromycin', 'amoxicillin'];
  const cap = w => w[0].toUpperCase() + w.slice(1);
  const DICT = { ...BRANDS, ...Object.fromEntries(SALTS.map(s => [s, cap(s)])) };

  // Edit distance, so small reading mistakes ("Glycornet") still match.
  const distance = (a, b) => {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let prev = row[0]; row[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const tmp = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = tmp;
      }
    }
    return row[b.length];
  };
  // Short names must match exactly; longer ones may be off by one or two letters.
  const allowed = key => key.length >= 8 ? 2 : key.length >= 5 ? 1 : 0;
  const findName = word => {
    let best = null;
    for (const key in DICT) {
      if (Math.abs(key.length - word.length) > 2) continue;
      const d = distance(word, key);
      if (d <= allowed(key) && (!best || d < best.d)) best = { key, d };
    }
    return best?.key;
  };

  // Dose patterns used on Indian prescriptions.
  const SLOT_KEYS = ['morning', 'afternoon', 'night'];
  const readSlots = line => {
    const l = line.toLowerCase();
    const grid = l.match(/\b([01½])\s*[-–—x+]\s*([01½])\s*[-–—x+]\s*([01½])\b/);
    if (grid) return SLOT_KEYS.filter((_, i) => grid[i + 1] !== '0');
    if (/\b(tds|tid)\b|thrice|3 times/.test(l)) return [...SLOT_KEYS];
    if (/\b(bd|bid)\b|twice|2 times/.test(l)) return ['morning', 'night'];
    if (/\b(hs)\b|bedtime|at night|(after|before|with) dinner/.test(l)) return ['night'];
    if (/(after|before|with) lunch/.test(l)) return ['afternoon'];
    if (/\b(od)\b|once (a )?daily|in the morning|(after|before|with) breakfast|empty stomach/.test(l)) return ['morning'];
    return null;
  };

  // Turn the text Tesseract read into medicines.
  const match = text => {
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const found = new Map();
    lines.forEach((line, i) => {
      const onLine = []; // salts already covered by a brand on this line
      for (const raw of line.match(/[A-Za-z]{4,}/g) || []) {
        const key = findName(raw.toLowerCase());
        if (!key) continue;
        // "Gemer (Glimepiride + Metformin)": the salt names explain the brand, not extra medicines
        if (SALTS.includes(key) && onLine.some(salt => salt.toLowerCase().includes(key))) continue;
        onLine.push(DICT[key]);
        const strength = line.slice(line.indexOf(raw) + raw.length).match(/^\W{0,3}(\d+(?:\.\d+)?(?:\/\d+)?)\s*(mg|mcg)?/i);
        const name = cap(key) + (strength ? ' ' + strength[1] : '');
        if ([...found.values()].some(m => m.key === key)) continue; // same medicine twice
        // The dose is usually on the same line, or the line under it.
        const next = lines[i + 1] || '';
        const nextIsAnotherMed = (next.match(/[A-Za-z]{4,}/g) || []).some(w => findName(w.toLowerCase()));
        const slots = readSlots(line) || (nextIsAnotherMed ? null : readSlots(next));
        found.set(name, {
          key, name,
          salt: DICT[key] + (strength?.[2] ? ` ${strength[1]}${strength[2].toLowerCase()}` : ''),
          slots: slots || [],
          heard: raw,
        });
      }
    });
    return [...found.values()];
  };

  // Load Tesseract.js only when someone actually scans.
  let libReady;
  const loadLib = () => libReady ??= new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = TESS + 'tesseract.min.js';
    s.onload = ok;
    s.onerror = () => { libReady = null; fail(new Error('Could not load the reader')); };
    document.head.append(s);
  });

  // Big phone photos are slow to read; 1600px on the long side is plenty.
  const shrink = url => new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, c.width, c.height);
      // Grayscale and stretch the contrast, so faint ink on off-white paper stands out.
      const px = g.getImageData(0, 0, c.width, c.height), d = px.data;
      let lo = 255, hi = 0;
      for (let i = 0; i < d.length; i += 4) {
        const y = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
        d[i] = y; lo = Math.min(lo, y); hi = Math.max(hi, y);
      }
      const k2 = 255 / Math.max(1, hi - lo);
      for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = (d[i] - lo) * k2;
      g.putImageData(px, 0, 0);
      ok(c);
    };
    img.onerror = () => fail(new Error('Could not open that photo'));
    img.src = url;
  });

  let worker;
  // onStep(fraction 0–1, message) reports real progress.
  const read = async (photoUrl, onStep = () => {}) => {
    onStep(0.03, 'Getting the reader ready');
    await loadLib();
    const canvas = await shrink(photoUrl);
    if (!worker) {
      onStep(0.08, 'Downloading the reader (first time only)');
      worker = await Tesseract.createWorker('eng', 1, {
        ...PATHS,
        logger: m => {
          if (m.status === 'recognizing text') onStep(0.4 + m.progress * 0.55, 'Reading the text');
          else if (m.progress != null) onStep(0.08 + m.progress * 0.3, 'Downloading the reader (first time only)');
        },
      });
    }
    onStep(0.4, 'Reading the text');
    // rotateAuto straightens a tilted photo before reading it.
    const { data } = await worker.recognize(canvas, { rotateAuto: true });
    onStep(0.97, 'Matching medicine names');
    return { text: data.text, meds: match(data.text) };
  };

  return { read, match };
})();
