/* Screen switching and the pieces every screen uses. Each screen is a function in SCREENS that returns HTML.
   Buttons carry data-a="action", handled in events.js. */
import { $, esc, txtOn } from '../util.js';
import { TM } from '../clubs.js';
import { S } from '../store.js';
import { isNem, isRival } from '../career.js';

export function badge(id) {
  return isNem(id)
    ? ' <span class="pill n">😈 NEMESIS</span>'
    : isRival(id)
      ? ' <span class="pill r">RIVAL</span>'
      : '';
}

export const app = $('#app');
export let ui = { scr: 'home', tab: 'story' };
export function go(scr, extra) {
  ui = Object.assign({ scr, tab: ui.tab }, extra || {});
  render();
  window.scrollTo(0, 0);
}
export function crestT(t, cls) {
  return `<span class="crest ${cls || ''}" style="background:${t.color};color:${txtOn(t.color)}">${esc(t.short)}</span>`;
}
export function crest(id, cls) {
  return crestT(id === 'us' ? clubT() : TM(id), cls);
}
function clubT() {
  return { short: S.club.short, color: S.club.color, name: S.club.name };
}
export function pnum(p, c) {
  return `<div class="num" style="background:${c};color:${txtOn(c)}">${p.num}</div>`;
}
export const stars = (n) =>
  `<span style="color:#e0a800">${'★'.repeat(n)}</span><span style="color:#c9d1da">${'★'.repeat(5 - n)}</span>`;
export function render() {
  $('#cv').style.display = 'none';
  $('#mbtn').style.display = 'none';
  const bar = $('#rpbar');
  if (bar) bar.style.display = 'none';
  app.style.display = 'block';
  const f = SCREENS[ui.scr];
  app.innerHTML = f ? f() : '';
  app.dataset.screen = ui.scr; // updates.js waits for the home screen
}
export const SCREENS = {};

export function modal(html) {
  const d = document.createElement('div');
  d.className = 'modal';
  d.innerHTML = `<div class="sheet">${html}<button class="btn" data-a="close">Close</button></div>`;
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.dataset.a === 'close') d.remove();
  });
  document.body.appendChild(d);
}
export function ask(title, text, okLabel, ok) {
  const d = document.createElement('div');
  d.className = 'modal';
  d.style.alignItems = 'center';
  d.innerHTML = `<div class="sheet" style="border-radius:20px;margin:16px"><h3>${esc(title)}</h3><div class="muted small">${esc(text)}</div><button class="btn red" data-x="ok">${esc(okLabel)}</button><button class="btn" data-x="no">Cancel</button></div>`;
  d.addEventListener('click', (e) => {
    const x = e.target.dataset.x;
    if (x === 'ok') {
      d.remove();
      ok();
    } else if (x === 'no' || e.target === d) d.remove();
  });
  document.body.appendChild(d);
}
