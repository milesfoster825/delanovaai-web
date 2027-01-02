const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const search = $('#search');
if (search) {
  const chips = all('.filters button');
  const groups = all('.layout .group');
  function filter(category = 0) {
    const words = search.value.toLowerCase().trim().split(/\s+/);
    let count = 0;
    chips.forEach((chip,i) => chip.setAttribute('aria-pressed', i === category));
    groups.forEach((group,i) => {
      for (const card of group.querySelectorAll('.card')) {
        const description = (group.querySelector('h2').textContent + ' ' + card.querySelector('b').textContent + ' ' + card.querySelector('small').textContent).toLowerCase();
        card.hidden = !words.every(word => description.includes(word));
      }
      const matches = group.querySelectorAll('.card:not([hidden])').length;
      group.hidden = !matches || (category !== 0 && category !== i + 1);
      if (!group.hidden) count += matches;
    });
    $('#status').textContent = count ? '' : 'No tools found. Try “grade” or “kg”.';
  }
  chips.forEach((chip,i) => chip.onclick = () => { search.value = ''; filter(i); });
  search.oninput = () => filter();
  search.onkeydown = event => {
    if (event.key === 'Enter') $('.group:not([hidden]) .card:not([hidden])')?.click();
  };
  if (location.hash === '#search') search.focus();

  const tabs = all('[role=tab]');
  tabs.forEach((tab,i) => {
    tab.onclick = () => tabs.forEach(other => {
      other.setAttribute('aria-selected',other === tab);
      other.tabIndex = other === tab ? 0 : -1;
      document.getElementById(other.getAttribute('aria-controls')).hidden = other !== tab;
    });
    tab.onkeydown = event => {
      if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
      event.preventDefault();
      const next = tabs[({Home:0,End:2,ArrowLeft:(i+2)%3,ArrowRight:(i+1)%3})[event.key]];
      next.click();
      next.focus();
    };
  });
  tabs[0].click();
  all('details').forEach(item => item.ontoggle = () => {
    if (item.open) all('details').forEach(other => { if (other !== item) other.open = false; });
  });

  let entry = '0', previous = 0, op = '', waiting = false;
  const actions = {'+':(a,b)=>a+b,'−':(a,b)=>a-b,'×':(a,b)=>a*b,'÷':(a,b)=>a/b};
  const compact = n => Number.isFinite(n) ? String(Number(n.toPrecision(12))) : 'Error';
  function press(key) {
    if (key === 'AC' || entry === 'Error') {
      entry = '0'; previous = 0; op = ''; waiting = false;
    }
    if (/^[0-9.]$/.test(key)) {
      if (waiting) entry = '0';
      waiting = false;
      if (key === '.' && !entry.includes('.')) entry += '.';
      else if (key !== '.' && entry.length < 13 && !entry.includes('e')) entry = entry === '0' ? key : entry + key;
    } else if (key === 'B' && !waiting) {
      entry = entry.slice(0,-1);
      if (!entry || !Number.isFinite(Number(entry))) entry = '0';
    } else if (key === '%') {
      entry = compact(Number(entry) / 100);
      waiting = false;
    } else if (key in actions || key === '=') {
      if (op && !waiting) entry = compact(actions[op](previous,Number(entry)));
      previous = Number(entry);
      op = key === '=' || entry === 'Error' ? '' : key;
      waiting = true;
    }
    $('.display small').textContent = op ? compact(previous) + ' ' + op : '';
    $('.display output').value = entry;
    $('.display output').style.fontSize = entry.length > 13 ? '21px' : '30px';
  }
  all('[data-key]').forEach(button => button.onclick = () => press(button.dataset.key));
  document.addEventListener('keydown',event => {
    if (event.target === search || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === '/' && !op && entry === '0') {
      event.preventDefault(); search.focus(); return;
    }
    if (event.key === 'Enter' && event.target.closest('button,a,summary')) return;
    const key = ({'*':'×','/':'÷','-':'−',Enter:'=',Escape:'AC',Backspace:'B'})[event.key] || event.key;
    if (/^[0-9.+%=×÷−]$/.test(key) || ['AC','B'].includes(key)) {
      event.preventDefault(); press(key);
    }
  });
}

const picker = $('.explore select');
if (picker) {
  const format = (n,money=false) => {
    if (!Number.isFinite(n)) throw new Error('Try smaller values or a different combination.');
    return n.toLocaleString('en-US',money ? {style:'currency',currency:'USD'} : {maximumFractionDigits:8});
  };
  const cash = n => format(n,true);
  function calculate(tool, values) {
    const [a,b,c] = values.map(Number);
    const invalid = 'Check the values and try again.';
    switch (tool) {
      case 'percent': return format(a*b/100);
      case 'average': {
        const list = values[0].split(',');
        if (list.some(x=>!x.trim() || !Number.isFinite(Number(x)))) return 'Separate numbers with commas.';
        const sorted = list.map(Number).sort((x,y)=>x-y);
        const mid = Math.floor(list.length/2);
        const median = list.length%2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
        return 'Mean ' + format(sorted.reduce((x,y)=>x+y)/list.length) + ' · Median ' + format(median) + ' · Range ' + format(sorted.at(-1)-sorted[0]);
      }
      case 'fraction': {
        if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || !b) return 'Use whole numbers and a nonzero denominator.';
        let x = Math.abs(a), y = Math.abs(b);
        while (y) [x,y] = [y,x%y];
        return String(a/x*Math.sign(b)) + (Math.abs(b) === x ? '' : ' / '+Math.abs(b)/x);
      }
      case 'power': return format(a**b);
      case 'grade': {
        if ([a,b,c].some(n=>n<0 || n>100) || !c) return 'Use 0–100% and a positive exam weight.';
        const score = (b*100-a*(100-c))/c;
        return format(Math.max(0,score)) + '% needed' + (score>100 ? ' (above full marks)' : '');
      }
      case 'loan': {
        if (a<0 || b<0 || c<1 || !Number.isSafeInteger(c)) return 'Use nonnegative amounts and whole months above zero.';
        const r = b/1200;
        const payment = r ? a*r/-Math.expm1(-c*Math.log1p(r)) : a/c;
        return cash(payment)+' per month · '+cash(Math.max(0,payment*c-a))+' interest';
      }
      case 'growth': return a<0 || b < -100 || c<0 || !Number.isInteger(c) ? invalid : cash(a*(1+b/100)**c);
      case 'discount': return a<0 || b<0 || b>100 ? invalid : cash(a*(1-b/100))+' · Save '+cash(a*b/100);
      case 'length': return format(a/2.54)+' in';
      case 'weight': return format(a/0.45359237)+' lb';
      case 'temp': return format(a*1.8+32)+' °F';
      case 'miles': return format(a/1.609344)+' mi';
    }
  }
  for (const panel of all('.panel')) {
    const form = panel.querySelector('form');
    function update() {
      const fields = [...form.querySelectorAll('input')].map(field=>field.value.trim());
      const output = form.querySelector('output');
      try { output.value = fields.includes('') ? 'Fill in each field.' : calculate(panel.dataset.tool,fields); }
      catch (error) { output.value = error.message; }
    }
    form.oninput = update;
    form.onreset = () => requestAnimationFrame(update);
    form.onsubmit = event => event.preventDefault();
    update();
  }
  function show() {
    picker.value = location.hash.slice(1);
    if (!picker.value) picker.selectedIndex = 0;
    all('.panel').forEach(panel=>panel.hidden = panel.dataset.tool !== picker.value);
    all('aside .card').forEach(card=>card.hidden = card.hash === '#'+picker.value);
    window.scrollTo(0,0);
  }
  picker.onchange = () => location.hash = picker.value;
  window.addEventListener('hashchange',show);
  show();
}
