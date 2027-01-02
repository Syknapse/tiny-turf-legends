/* What every button and slider in the menus does. */
import {
  VERSION,
  QKEY,
  lsGet,
  lsSet,
  S,
  useCareer,
  addCareer,
  deleteCareer,
  Q,
  SET,
  saveSet,
  save,
  migrate,
  restoreData,
} from '../store.js';
import { $, esc, toast, plural } from '../util.js';
import { COMFORT, RULES, ruleSet } from '../rules.js';
import { sDefs, sGet, sSet, fmtV, draft, setDraft, findItem } from '../settings.js';
import { startCup, curCup, ev } from '../career.js';
import { backupData, markBackup, shareBackup } from '../backup.js';
import { app, ui, go, render, modal, ask } from './core.js';
import { readDraft } from './home.js';
import { playerModal, rivalModal, matchModal } from './profiles.js';
import { startCareerMatch, startQuick, playSaved } from '../match/start.js';

app.addEventListener('input', (e) => {
  const r = e.target.closest('[data-rng]');
  if (!r) return;
  const sc = r.dataset.sc,
    it = findItem(sc, r.dataset.rng),
    b = document.getElementById(`rv_${sc}_${it.k}`);
  if (b) b.textContent = fmtV(it, +r.value);
});
app.addEventListener('change', (e) => {
  const r = e.target.closest('[data-rng]');
  if (!r) return;
  const sc = r.dataset.sc,
    it = findItem(sc, r.dataset.rng);
  if (ui.scr === 'newcareer') readDraft();
  const d = it.step < 1 ? (String(it.step).split('.')[1] || '').length : 0;
  sSet(sc, it.k, +(+r.value).toFixed(d));
  render();
});
app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  const a = el.dataset.a;
  switch (a) {
    case 'home':
      go('home');
      break;
    case 'hub':
      go('hub');
      break;
    case 'open':
      useCareer(el.dataset.k);
      go('hub');
      break;
    case 'quick':
      go('quick');
      break;
    case 'settings':
      go('settings');
      break;
    case 'newcareer':
      setDraft(null);
      go('newcareer');
      break;
    case 'col':
      readDraft();
      draft.color = el.dataset.c;
      render();
      break;
    case 'found': {
      readDraft();
      const name = draft.name.trim();
      if (!name) {
        toast('Give your club a name');
        return;
      }
      const used = new Set();
      for (const p of draft.pl) {
        p.name = String(p.name).trim().slice(0, 14);
        let n = parseInt(p.num, 10);
        if (!(n >= 0 && n <= 99)) {
          toast('Numbers must be 0–99');
          return;
        }
        if (!p.name) {
          toast('Every player needs a name');
          return;
        }
        if (used.has(n)) {
          toast('Shirt numbers must be different');
          return;
        }
        used.add(n);
        p.num = n;
      }
      const words = name
        .replace(/[^A-Za-z0-9 ]/g, '')
        .split(/\s+/)
        .filter(Boolean);
      const short = (
        words.length >= 2
          ? words
              .slice(0, 3)
              .map((w) => w[0])
              .join('')
          : (words[0] || 'FC').slice(0, 3)
      ).toUpperCase();
      const NS = migrate({
        v: VERSION,
        rules: ruleSet(draft.rules),
        ...(draft.mode === 'skill' && { skill: { target: sGet('dk', 'target'), plays: sGet('dk', 'plays') } }),
        created: Date.now(),
        club: { name, short, color: draft.color, players: draft.pl.map((p) => ({ name: p.name, num: p.num })) },
        cups: [],
        matches: [],
        teams: {},
        events: [],
        nem: null,
      });
      addCareer(NS);
      startCup();
      ev(`⭐ ${name} founded. ${draft.pl.map((p) => p.name).join(', ')} sign up for Cup 1.`, 'ms');
      S.events[S.events.length - 1].mid = 0;
      save();
      setDraft(null);
      ui.tab = 'story';
      go('hub');
      break;
    }
    case 'tab':
      ui.tab = el.dataset.t;
      render();
      break;
    case 'page':
      if (ui.scr === 'newcareer') readDraft();
      go('page', { p: el.dataset.p });
      break;
    case 'sv':
      if (ui.scr === 'newcareer') readDraft();
      sSet(el.dataset.sc, el.dataset.k, JSON.parse(el.dataset.v));
      render();
      break;
    case 'sr': {
      if (ui.scr === 'newcareer') readDraft();
      const sc = el.dataset.sc;
      sSet(sc, el.dataset.k, sDefs(sc)[el.dataset.k]);
      render();
      break;
    }
    case 'ss': {
      const sc = el.dataset.sc,
        sec = (sc === 'c' ? COMFORT : RULES).find((x) => x.id === el.dataset.sec);
      for (const it of sec.items) if (!it.disabled) sSet(sc, it.k, it.def);
      render();
      break;
    }
    case 'backnc':
      go('newcareer');
      break;
    case 'rall': {
      const sc = el.dataset.sc;
      ask('Reset all rules?', 'Every rule goes back to its default.', 'Reset all', () => {
        if (sc === 'q') {
          Q.rules = {};
          lsSet(QKEY, Q);
        } else if (sc === 'd') draft.rules = {};
        render();
      });
      break;
    }
    case 'sall':
      ask(
        'Reset comfort settings?',
        'Sound, vibration, screen, replay, control and camera settings all go back to their defaults.',
        'Reset all',
        () => {
          SET.c = {};
          saveSet();
          render();
          toast('Comfort settings reset');
        },
      );
      break;
    case 'play':
      startCareerMatch();
      break;
    case 'newcup':
      startCup();
      go('hub');
      toast(`Cup ${curCup().no} begins!`);
      break;
    case 'qmode':
      Q.mode = el.dataset.m;
      lsSet(QKEY, Q);
      render();
      break;
    case 'dmode':
      readDraft();
      draft.mode = el.dataset.m;
      render();
      break;
    case 'qplay':
      startQuick(+el.dataset.d);
      break;
    case 'player':
      playerModal(+el.dataset.p);
      break;
    case 'rival':
      rivalModal(el.dataset.r);
      break;
    case 'match':
      matchModal(+el.dataset.m);
      break;
    case 'replay':
      playSaved(+el.dataset.m, +el.dataset.g);
      break;
    case 'vtest': {
      if (!navigator.vibrate) {
        toast('This browser has no vibration support', 4000);
        break;
      }
      let ok = false;
      try {
        ok = navigator.vibrate([200, 100, 200]);
      } catch (e) {}
      toast(
        ok
          ? 'Vibration sent. Felt nothing? Then the phone is muting it (see vibration / haptics settings)'
          : 'The browser refused the vibration',
        5000,
      );
      break;
    }
    case 'share':
      shareBackup();
      break;
    case 'del': {
      const k = el.dataset.k,
        c = lsGet(k);
      if (!c) return;
      ask(
        `Delete ${c.club.name}?`,
        'This deletes this career and all of its stats. It cannot be undone.',
        'Delete career',
        () => {
          deleteCareer(k);
          toast('Career deleted');
          render();
        },
      );
      break;
    }
    case 'code': {
      const code = JSON.stringify(backupData());
      modal(`<h3>Backup code</h3><div class="muted small">The same backup as text. Copy it somewhere safe, or paste a code here and tap Restore. Restoring adds careers; a career that is already here is updated.</div>
      <textarea id="bcode" style="width:100%;height:160px;font-size:11px;border-radius:10px;border:2px solid var(--line);margin:10px 0;user-select:text;-webkit-user-select:text">${esc(code)}</textarea>
      <button class="btn sm ghost" id="bcopy">Copy</button><button class="btn sm pri" id="brest">Restore from this code</button>`);
      $('#bcopy').onclick = () => {
        const t = $('#bcode');
        t.select();
        try {
          navigator.clipboard.writeText(t.value).then(
            () => {
              markBackup();
              toast('Copied');
            },
            () => {
              document.execCommand('copy');
              toast('Copied');
            },
          );
        } catch (e) {
          document.execCommand('copy');
          toast('Copied');
        }
      };
      $('#brest').onclick = () => {
        try {
          const d = JSON.parse($('#bcode').value);
          const n = restoreData(d);
          document.querySelectorAll('.modal').forEach((x) => x.remove());
          toast(`Restored ${plural(n, 'career')}`);
          go('home');
        } catch (e) {
          toast('That is not a valid backup code');
        }
      };
      break;
    }
    case 'import': {
      const f = $('#impf');
      f.value = '';
      f.onchange = () => {
        const file = f.files[0];
        if (!file) return;
        const r = new FileReader();
        r.onload = () => {
          try {
            const n = restoreData(JSON.parse(r.result));
            toast(`Restored ${plural(n, 'career')}`);
            go('home');
          } catch (e) {
            toast('That file is not a Tiny Turf Legends backup');
          }
        };
        r.readAsText(file);
      };
      f.click();
      break;
    }
  }
});
