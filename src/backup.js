/* Backup of all careers to a file, through the share menu when the phone has one. */
import { VERSION, S, careerList, Q, SET, saveSet } from './store.js';
import { toast } from './util.js';
import { cs } from './settings.js';
import { render } from './ui/core.js';

export function backupData() {
  return { app: 'tiny-turf-legends', v: VERSION, t: Date.now(), careers: careerList().map((x) => x.c), quick: Q };
}
function backupName() {
  return 'tiny-turf-legends-backup-' + new Date().toISOString().slice(0, 10) + '.txt';
}
export function markBackup() {
  SET.lastBackup = Date.now();
  SET.backupCups = S ? S.cups.filter((c) => c.status !== 'live').length : 0;
  saveSet();
}
function downloadBackup() {
  const b = new Blob([JSON.stringify(backupData())], { type: 'text/plain' }),
    u = URL.createObjectURL(b),
    l = document.createElement('a');
  l.href = u;
  l.download = backupName();
  document.body.appendChild(l);
  l.click();
  l.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
  markBackup();
  toast('Backup saved to your downloads');
}
export async function shareBackup() {
  const file = new File([JSON.stringify(backupData())], backupName(), { type: 'text/plain' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Tiny Turf Legends backup' });
      markBackup();
      toast('Backup sent ✔');
      render();
    } catch (e) {
      if (e && e.name === 'AbortError') toast('Backup cancelled');
      else downloadBackup();
    }
  } else downloadBackup();
  render();
}
export function needBackup() {
  if (!S || !cs('bremind')) return false;
  const done = S.cups.filter((c) => c.status !== 'live').length;
  return done > 0 && (!SET.lastBackup || (SET.backupCups || 0) < done);
}
