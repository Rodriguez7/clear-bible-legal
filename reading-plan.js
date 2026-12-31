/* A chapter-reference-only planner. No external API or personal data collected. */
(function() {
  'use strict';
  const books = typeof module !== 'undefined' ? require('./reading-plan-data.js') : BIBLE_BOOKS;
  const scopes = {
    all: { name: 'Whole Bible', start: 0, end: 66 },
    new: { name: 'New Testament', start: 39, end: 66 },
    gospels: { name: 'Four Gospels', start: 39, end: 43 },
    psalms: { name: 'Psalms', start: 18, end: 19 },
    john: { name: 'Gospel of John', start: 42, end: 43 }
  };
  const MS = 86400000;
  const formatDate = (date, options) => new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(date);
  function chapters(scope) {
    if (!Object.hasOwn(scopes, scope)) throw new Error('Choose a reading selection.');
    return books.slice(scopes[scope].start, scopes[scope].end).flatMap(([name,count]) => Array.from({length: count}, (_, i) => ({name, chapter: i + 1})));
  }
  function summarize(entries) {
    const ranges = [];
    for (const {name, chapter} of entries) {
      const current = ranges.at(-1);
      if (current && current.name === name && chapter === current.end + 1) current.end = chapter;
      else ranges.push({name, start: chapter, end: chapter});
    }
    return ranges.map(r => r.name + ' ' + r.start + (r.end === r.start ? '' : '–' + r.end)).join('; ');
  }
  function generatePlan(scope, days, dateText) {
    const items = chapters(scope);
    if (!Number.isInteger(days) || days < 1 || days > items.length) {
      throw new Error('Choose between 1 and ' + items.length.toLocaleString('en-US') + ' days for this selection.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText) || dateText < '1900-01-01' || dateText > '2099-12-31') throw new Error('Choose a valid start date between 1900 and 2099.');
    const first = new Date(dateText + 'T00:00:00Z');
    if (!Number.isFinite(first.getTime()) || first.toISOString().slice(0,10) !== dateText) throw new Error('Choose a valid start date.');
    const rows = Array.from({length: days}, (_,i) => {
      const reads = items.slice(Math.floor(i*items.length/days), Math.floor((i+1)*items.length/days));
      return {day:i+1,date:new Date(first.getTime()+i*MS),reading:summarize(reads), chapters:reads};
    });
    return {name:scopes[scope].name, count:items.length, days, rows, min:Math.floor(items.length/days), max:Math.ceil(items.length/days)};
  }
  const csvEscape = (value) => '"' + String(value).replace(/"/g,'""') + '"';
  function toCSV(plan, checked = []) {
    return ['Day,Date,Reading,Done',...plan.rows.map(r => [r.day,r.date.toISOString().slice(0,10),csvEscape(r.reading),checked.includes(r.day) ? 'Yes' : 'No'].join(','))].join('\r\n')+'\r\n';
  }
  if (typeof module !== 'undefined') { module.exports = {generatePlan, chapters, toCSV}; return; }

  const $ = id => document.getElementById(id);
  const scope = $('scope'), duration = $('duration'), custom = $('custom-days'), start = $('start');
  let activePlan;
  function setDurationOptions() {
    const count = chapters(scope.value).length;
    [...duration.options].forEach(o => { o.disabled = o.value !== 'custom' && Number(o.value) > count; });
    custom.max = String(count);
    if (Number(custom.value) > count) custom.value = String(count);
    if (duration.selectedOptions[0].disabled) {
      const recommended = {all:'365',new:'90',gospels:'30',psalms:'30',john:'21'}[scope.value];
      duration.value = recommended;
    }
    $('custom-wrap').hidden = duration.value !== 'custom';
    custom.required = duration.value === 'custom';
  }

  function render() {
    try {
      const next = generatePlan(scope.value, Number(duration.value === 'custom' ? custom.value : duration.value), start.value);
      activePlan = next;
      $('plan-title').textContent = next.name + ' in ' + (next.days === 365 ? 'one year' : next.days + (next.days === 1 ? ' day' : ' days'));
      $('plan-dates').textContent = formatDate(next.rows[0].date,{month:'long',day:'numeric',year:'numeric'}) + ' – ' + formatDate(next.rows.at(-1).date,{month:'long',day:'numeric',year:'numeric'});
      $('plan-days').textContent = next.days.toLocaleString('en-US');
      $('plan-count').textContent = next.count.toLocaleString('en-US');
      $('plan-pace').textContent = next.min === next.max ? next.min : next.min + '–' + next.max;
      const frag = document.createDocumentFragment();
      for (const r of next.rows) {
        const tr = document.createElement('tr');
        const done = tr.insertCell(), date = tr.insertCell(), reading = tr.insertCell();
        const box = document.createElement('input');
        box.type = 'checkbox'; box.dataset.day = r.day;
        box.setAttribute('aria-label', 'Mark day '+r.day+' complete');
        done.append(box);
        date.textContent = formatDate(r.date, {month:'short',day:'numeric'}) + ' · Day ' + r.day;
        reading.textContent = r.reading;
        frag.append(tr);
      }
      $('schedule').replaceChildren(frag);
      $('plan-status').textContent = 'Generated ' + next.days + ' reading days.';
      $('form-error').textContent = '';
      document.querySelector('.schedule-wrap').scrollTop = 0;
      $('print-plan').disabled = $('download-plan').disabled = false;
    } catch (e) {
      $('form-error').textContent = e.message;
    }
  }

  scope.addEventListener('change', () => {
    duration.value = {all:'365',new:'90',gospels:'30',psalms:'30',john:'21'}[scope.value];
    setDurationOptions();
  });
  duration.addEventListener('change', setDurationOptions);
  $('plan-form').addEventListener('submit', event => {event.preventDefault();render();});
  $('print-plan').addEventListener('click', () => {if(activePlan) window.print();});
  $('download-plan').addEventListener('click', () => {
    if (!activePlan) return;
    const checked = [...document.querySelectorAll('#schedule input:checked')].map(e=>Number(e.dataset.day));
    const blob = new Blob(['\ufeff',toCSV(activePlan, checked)],{type:'text/csv;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href=url; a.download='clear-bible-reading-plan-'+activePlan.rows[0].date.toISOString().slice(0,10)+'.csv';
    a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  const query = new URLSearchParams(location.search);
  const presetScope = query.get('scope');
  const presetDays = Number(query.get('days'));
  if (presetScope && Object.hasOwn(scopes,presetScope)) {
    scope.value = presetScope;
    const validDays = Number.isInteger(presetDays) && presetDays >= 1 && presetDays <= chapters(presetScope).length;
    if (validDays) {
      if ([...duration.options].some(o => Number(o.value) === presetDays)) duration.value=String(presetDays);
      else {duration.value='custom';custom.value=String(presetDays);}
    } else duration.value = {all:'365',new:'90',gospels:'30',psalms:'30',john:'21'}[presetScope];
  }
  setDurationOptions();render();
})();
