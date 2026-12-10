// Annulla e ripeti.

import { hint } from './dom.js';
import { forgetFile } from './file.js';
import { commitPlace } from './images.js';
import { dropTiles, refresh, refreshMany, repaintAll } from './layers.js';
import { clearSel } from './selection.js';
import { setName, updatePanelSoon } from './sheet-info.js';
import { S } from './state.js';
import { scheduleSave } from './storage.js';
import { commitEdit } from './text-editor.js';
import { setDark } from './theme.js';
import { toast } from './toast.js';
import { syncButtons } from './tray.js';

// ogni modifica annullabile passa da qui: il foglio ha modifiche non salvate nella cartella
export function record(h) { S.dirty = true; S.undoStack.push(h); S.redoStack.length = 0; if (S.undoStack.length > 500) S.undoStack.shift(); }

// un foglio aperto o nuovo ha una storia sua: Annulla non deve tornare al foglio di prima
export function resetHistory() { S.undoStack.length = 0; S.redoStack.length = 0; syncButtons(); }

function apply(h, undoing) {
  switch (h.t) {
    case 'add':
      if (undoing) S.ops.splice(S.ops.lastIndexOf(h.op), 1); else S.ops.push(h.op);
      refresh(h.op.bb);
      break;
    case 'del':
      if (undoing) S.ops.splice(h.i, 0, h.op); else S.ops.splice(h.i, 1);
      refresh(h.op.bb);
      break;
    case 'rep':
      S.ops[h.i] = undoing ? h.a : h.b;
      refresh(h.a.bb); refresh(h.b.bb);
      break;
    case 'mov':
      if (undoing) { S.ops.splice(S.ops.lastIndexOf(h.b), 1); S.ops.splice(h.i, 0, h.a); }
      else { S.ops.splice(h.i, 1); S.ops.push(h.b); }
      refresh(h.a.bb); refresh(h.b.bb);
      break;
    case 'order':
      S.ops = undoing ? h.a : h.b;
      refresh(h.bb);
      break;
    case 'addmany':
      if (undoing) S.ops.splice(S.ops.length - h.ops.length, h.ops.length);
      else S.ops.push(...h.ops);
      refreshMany(h.ops.map(o => o.bb));
      break;
    case 'erase':
      for (const o of h.targets) {
        if (undoing) o.masks.splice(o.masks.lastIndexOf(h.mask), 1);
        else (o.masks ||= []).push(h.mask);
      }
      refresh(h.mask.bb);
      break;
    case 'selmove':
      h.idx.forEach((i, k) => { S.ops[i] = undoing ? h.a[k] : h.b[k]; });
      refreshMany([...h.a, ...h.b].map(o => o.bb));
      break;
    case 'delsel':
      if (undoing) for (const it of h.items) S.ops.splice(it.i, 0, it.op);
      else for (let k = h.items.length - 1; k >= 0; k--) S.ops.splice(h.items[k].i, 1);
      refreshMany(h.items.map(it => it.op.bb));
      break;
    case 'clear':
      S.ops = undoing ? h.ops : [];
      setName(undoing ? h.name : '');
      repaintAll();
      break;
  }
}

export function undo() {
  commitEdit();
  commitPlace();
  clearSel();
  const h = S.undoStack.pop();
  if (!h) return;
  apply(h, true); S.redoStack.push(h);
  afterChange();
}

export function redo() {
  commitEdit();
  commitPlace();
  clearSel();
  const h = S.redoStack.pop();
  if (!h) return;
  apply(h, false); S.undoStack.push(h);
  afterChange();
}

export function clearBoard() {
  commitEdit();
  commitPlace();
  clearSel();
  if (!S.ops.length) return;
  record({ t: 'clear', ops: S.ops, name: S.name });
  S.ops = [];
  // foglio nuovo: nome automatico e nessun file collegato, per non sovrascrivere quello di prima
  setName('');
  forgetFile();
  dropTiles();
  afterChange();
  toast('Foglio pulito. Annulla per riprenderlo.');
}

// Nuovo foglio (dalla galleria): vuoto, nome automatico, nessun file collegato e storia nuova
export function newBoard() {
  commitEdit();
  commitPlace();
  clearSel();
  S.ops = [];
  setName('');
  forgetFile();
  setDark(false);
  dropTiles();
  resetHistory();
  afterChange();
}

export function afterChange() { S.dirty = true; updateHint(); syncButtons(); scheduleSave(); updatePanelSoon(); }

export function updateHint() { hint.hidden = S.ops.length > 0 || !!S.edit || !!S.gest || !!S.place; }
