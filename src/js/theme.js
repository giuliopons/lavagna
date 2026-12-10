// Lavagna nera: vale per il foglio corrente e si salva nel file (campo dark).
// Il nero dell'inchiostro si vede bianco (inkColor in state.js), l'evidenziatore passa da multiply a un velo trasparente.
// La gomma non cambia: buca i tasselli e lascia vedere il fondo.

import { $ } from './dom.js';
import { repaintAll } from './layers.js';
import { S } from './state.js';
import { syncTool } from './tray.js';

// Accende o spegne il fondo nero. Non è un'azione da annullare: chi chiama segna la modifica, se serve
export function setDark(on) {
  on = !!on;
  $('darkBoard').checked = on;
  if (on === S.dark) return;
  S.dark = on;
  document.body.classList.toggle('dark', on);
  syncTool();
  repaintAll();
}
