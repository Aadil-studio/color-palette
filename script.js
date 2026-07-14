(function(){
  "use strict";

  /* ---------- Color conversion helpers ---------- */
  function clamp(v,min,max){ return Math.min(max, Math.max(min, v)); }

  function hexToRgb(hex){
    hex = hex.replace('#','');
    if(hex.length===3) hex = hex.split('').map(c=>c+c).join('');
    const num = parseInt(hex,16);
    return { r:(num>>16)&255, g:(num>>8)&255, b:num&255 };
  }
  function rgbToHex(r,g,b){
    return '#' + [r,g,b].map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,'0')).join('');
  }
  function rgbToHsl(r,g,b){
    r/=255; g/=255; b/=255;
    const max=Math.max(r,g,b), min=Math.min(r,g,b);
    let h,s,l=(max+min)/2;
    if(max===min){ h=s=0; }
    else{
      const d = max-min;
      s = l>0.5 ? d/(2-max-min) : d/(max+min);
      switch(max){
        case r: h=(g-b)/d + (g<b?6:0); break;
        case g: h=(b-r)/d + 2; break;
        case b: h=(r-g)/d + 4; break;
      }
      h/=6;
    }
    return { h:Math.round(h*360), s:Math.round(s*100), l:Math.round(l*100) };
  }
  function hslToRgb(h,s,l){
    h/=360; s/=100; l/=100;
    let r,g,b;
    if(s===0){ r=g=b=l; }
    else{
      const hue2rgb=(p,q,t)=>{
        if(t<0) t+=1;
        if(t>1) t-=1;
        if(t<1/6) return p+(q-p)*6*t;
        if(t<1/2) return q;
        if(t<2/3) return p+(q-p)*(2/3-t)*6;
        return p;
      };
      const q = l<0.5 ? l*(1+s) : l+s-l*s;
      const p = 2*l-q;
      r = hue2rgb(p,q,h+1/3);
      g = hue2rgb(p,q,h);
      b = hue2rgb(p,q,h-1/3);
    }
    return { r:Math.round(r*255), g:Math.round(g*255), b:Math.round(b*255) };
  }

  function relLuminance(r,g,b){
    const a=[r,g,b].map(v=>{
      v/=255;
      return v<=0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4);
    });
    return a[0]*0.2126 + a[1]*0.7152 + a[2]*0.0722;
  }
  function contrastRatio(hex1, hex2){
    const c1=hexToRgb(hex1), c2=hexToRgb(hex2);
    const l1=relLuminance(c1.r,c1.g,c1.b)+0.05;
    const l2=relLuminance(c2.r,c2.g,c2.b)+0.05;
    return l1>l2 ? l1/l2 : l2/l1;
  }
  function idealTextColor(hex){
    const {r,g,b}=hexToRgb(hex);
    return relLuminance(r,g,b) > 0.35 ? '#18191c' : '#f4f3ee';
  }

  /* ---------- State ---------- */
  const PALETTE_SIZE = 5;
  let currentFormat = 'hex';
  let palette = []; // [{hex, locked}]
  let exportTab = 'css';

  function randomColorHex(){
    const h = Math.floor(Math.random()*360);
    const s = 55 + Math.floor(Math.random()*30); // 55-85
    const l = 40 + Math.floor(Math.random()*26); // 40-65
    const {r,g,b} = hslToRgb(h,s,l);
    return rgbToHex(r,g,b);
  }

  function initPalette(){
    palette = Array.from({length:PALETTE_SIZE}, () => ({ hex: randomColorHex(), locked:false }));
  }

  function generatePalette(){
    palette = palette.map(c => c.locked ? c : { hex: randomColorHex(), locked:false });
    renderDeck();
    updateExport();
  }

  function formatValue(hex, fmt){
    const {r,g,b} = hexToRgb(hex);
    if(fmt==='hex') return hex.toUpperCase();
    if(fmt==='rgb') return `rgb(${r}, ${g}, ${b})`;
    if(fmt==='hsl'){ const {h,s,l} = rgbToHsl(r,g,b); return `hsl(${h}, ${s}%, ${l}%)`; }
    return hex;
  }

  /* ---------- Deck rendering ---------- */
  const deckEl = document.getElementById('deck');

  function renderDeck(){
    deckEl.innerHTML = '';
    palette.forEach((c, i) => {
      const el = document.createElement('div');
      el.className = 'swatch';
      el.style.background = c.hex;
      el.style.color = idealTextColor(c.hex);

      const top = document.createElement('div');
      top.className = 'swatch-top';

      const idx = document.createElement('span');
      idx.className = 'swatch-index';
      idx.textContent = String(i+1).padStart(2,'0');
      idx.style.color = idealTextColor(c.hex);

      const lockBtn = document.createElement('button');
      lockBtn.className = 'lock-btn' + (c.locked ? ' locked' : '');
      lockBtn.title = c.locked ? 'Unlock this color' : 'Lock this color';
      lockBtn.innerHTML = c.locked ? '🔒' : '🔓';
      lockBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        c.locked = !c.locked;
        renderDeck();
      });

      top.appendChild(idx);
      top.appendChild(lockBtn);

      const bottom = document.createElement('div');
      bottom.className = 'swatch-bottom';

      const val = document.createElement('div');
      val.className = 'swatch-value';
      val.textContent = formatValue(c.hex, currentFormat);

      const hint = document.createElement('div');
      hint.className = 'swatch-hint';
      hint.textContent = 'click to copy';

      const actions = document.createElement('div');
      actions.className = 'swatch-actions';

      const picker = document.createElement('input');
      picker.type = 'color';
      picker.value = c.hex;
      picker.title = 'Pick a color';
      picker.addEventListener('click', e => e.stopPropagation());
      picker.addEventListener('input', e => {
        c.hex = e.target.value;
        el.style.background = c.hex;
        el.style.color = idealTextColor(c.hex);
        val.textContent = formatValue(c.hex, currentFormat);
        idx.style.color = idealTextColor(c.hex);
        updateExport();
      });

      actions.appendChild(picker);
      bottom.appendChild(val);
      bottom.appendChild(hint);
      bottom.appendChild(actions);

      el.appendChild(top);
      el.appendChild(bottom);

      el.addEventListener('click', () => {
        copyToClipboard(formatValue(c.hex, currentFormat));
        el.classList.remove('copied');
        void el.offsetWidth; // restart animation
        el.classList.add('copied');
      });

      deckEl.appendChild(el);
    });
  }

  /* ---------- Format switch ---------- */
  document.getElementById('formatSwitch').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-format]');
    if(!btn) return;
    currentFormat = btn.dataset.format;
    document.querySelectorAll('#formatSwitch button').forEach(b => b.classList.toggle('active', b===btn));
    renderDeck();
  });

  document.getElementById('generateBtn').addEventListener('click', generatePalette);

  /* ---------- Clipboard + toast ---------- */
  const toastEl = document.getElementById('toast');
  let toastTimer = null;
  function showToast(msg){
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }
  function copyToClipboard(text){
    const done = () => showToast(`Copied ${text}`);
    if(navigator.clipboard && window.isSecureContext){
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, cb){
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try{ document.execCommand('copy'); cb(); } catch(e){ showToast('Copy failed'); }
    document.body.removeChild(ta);
  }

  /* ---------- Contrast checker ---------- */
  const ciFg = document.getElementById('ciFg');
  const ciBg = document.getElementById('ciBg');
  const ciFgText = document.getElementById('ciFgText');
  const ciBgText = document.getElementById('ciBgText');
  const ciRatio = document.getElementById('ciRatio');
  const ciPreview = document.getElementById('ciPreview');

  function isValidHex(v){ return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim()); }

  function updateContrast(){
    const fg = ciFg.value, bg = ciBg.value;
    const ratio = contrastRatio(fg, bg);
    ciRatio.textContent = ratio.toFixed(2) + ':1';
    ciPreview.style.background = bg;
    ciPreview.style.color = fg;
    ciPreview.textContent = 'Sample text on background';

    const checks = [
      ['wcagAAnormal', ratio >= 4.5],
      ['wcagAAlarge', ratio >= 3],
      ['wcagAAAnormal', ratio >= 7],
      ['wcagAAAlarge', ratio >= 4.5],
    ];
    checks.forEach(([id, pass]) => {
      const el = document.getElementById(id);
      el.textContent = pass ? 'PASS' : 'FAIL';
      el.className = 'tag ' + (pass ? 'pass' : 'fail');
    });
  }

  ciFg.addEventListener('input', () => { ciFgText.value = ciFg.value; updateContrast(); });
  ciBg.addEventListener('input', () => { ciBgText.value = ciBg.value; updateContrast(); });
  ciFgText.addEventListener('input', () => { if(isValidHex(ciFgText.value)){ ciFg.value = ciFgText.value; updateContrast(); } });
  ciBgText.addEventListener('input', () => { if(isValidHex(ciBgText.value)){ ciBg.value = ciBgText.value; updateContrast(); } });

  /* ---------- Export ---------- */
  const exportBlock = document.getElementById('exportBlock');

  function buildCssExport(){
    const lines = [':root {'];
    palette.forEach((c,i) => lines.push(`  --palette-color-${i+1}: ${c.hex.toUpperCase()};`));
    lines.push('}');
    return lines.join('\n');
  }
  function buildJsonExport(){
    const data = palette.map((c,i) => {
      const {r,g,b} = hexToRgb(c.hex);
      const {h,s,l} = rgbToHsl(r,g,b);
      return { index: i+1, hex: c.hex.toUpperCase(), rgb:{r,g,b}, hsl:{h,s,l} };
    });
    return JSON.stringify(data, null, 2);
  }
  function updateExport(){
    exportBlock.textContent = exportTab === 'css' ? buildCssExport() : buildJsonExport();
  }
  document.querySelector('.export-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-tab]');
    if(!btn) return;
    exportTab = btn.dataset.tab;
    document.querySelectorAll('.export-tabs button').forEach(b => b.classList.toggle('active', b===btn));
    updateExport();
  });
  document.getElementById('copyExportBtn').addEventListener('click', () => {
    copyToClipboard(exportBlock.textContent);
  });
  document.getElementById('downloadExportBtn').addEventListener('click', () => {
    const isCss = exportTab === 'css';
    const blob = new Blob([exportBlock.textContent], { type: isCss ? 'text/css' : 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = isCss ? 'palette.css' : 'palette.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Downloaded ' + a.download);
  });

  /* ---------- Saved palettes (persistent storage) ---------- */
  const savedListEl = document.getElementById('savedList');
  const STORAGE_KEY = 'chroma-deck-saved-palettes';
  let savedPalettes = [];

  const storage = window.storage && typeof window.storage.get === 'function' && typeof window.storage.set === 'function'
    ? window.storage
    : {
        async get(key, fallback){
          try{
            const raw = localStorage.getItem(key);
            return raw === null ? { value: fallback } : { value: raw };
          } catch(e){
            return { value: fallback };
          }
        },
        async set(key, value, fallback){
          try{
            localStorage.setItem(key, value);
            return { value };
          } catch(e){
            return { value: fallback };
          }
        }
      };

  async function loadSaved(){
    try{
      const result = await storage.get(STORAGE_KEY, false);
      savedPalettes = result && result.value ? JSON.parse(result.value) : [];
    } catch(e){
      savedPalettes = [];
    }
    renderSaved();
  }
  async function persistSaved(){
    try{
      await storage.set(STORAGE_KEY, JSON.stringify(savedPalettes), false);
    } catch(e){
      showToast('Could not save — try again');
    }
  }
  function renderSaved(){
    savedListEl.innerHTML = '';
    if(savedPalettes.length === 0){
      savedListEl.innerHTML = '<p class="empty-note">No saved palettes yet — generate one and hit Save.</p>';
      return;
    }
    savedPalettes.slice().reverse().forEach((p) => {
      const item = document.createElement('div');
      item.className = 'saved-item';

      const strip = document.createElement('div');
      strip.className = 'saved-strip';
      p.colors.forEach(hex => {
        const s = document.createElement('span');
        s.style.background = hex;
        strip.appendChild(s);
      });

      const meta = document.createElement('div');
      meta.className = 'saved-meta';
      const name = document.createElement('div');
      name.className = 'saved-name';
      name.textContent = p.name;
      const date = document.createElement('div');
      date.className = 'saved-date';
      date.textContent = new Date(p.createdAt).toLocaleDateString();
      meta.appendChild(name);
      meta.appendChild(date);

      const delBtn = document.createElement('button');
      delBtn.className = 'saved-del';
      delBtn.innerHTML = '✕';
      delBtn.title = 'Delete palette';
      delBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        savedPalettes = savedPalettes.filter(sp => sp.id !== p.id);
        await persistSaved();
        renderSaved();
        showToast('Palette deleted');
      });

      item.appendChild(strip);
      item.appendChild(meta);
      item.appendChild(delBtn);

      item.addEventListener('click', () => {
        palette = p.colors.map(hex => ({ hex, locked:false }));
        renderDeck();
        updateExport();
        showToast(`Loaded "${p.name}"`);
      });

      savedListEl.appendChild(item);
    });
  }

  document.getElementById('savePaletteBtn').addEventListener('click', async () => {
    const nameInput = document.getElementById('paletteName');
    const name = nameInput.value.trim() || `Palette ${savedPalettes.length + 1}`;
    const entry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2,6),
      name,
      colors: palette.map(c => c.hex.toUpperCase()),
      createdAt: Date.now(),
    };
    savedPalettes.push(entry);
    await persistSaved();
    renderSaved();
    nameInput.value = '';
    showToast('Palette saved');
  });

  /* ---------- Init ---------- */
  initPalette();
  renderDeck();
  updateExport();
  updateContrast();
  loadSaved();

})();
