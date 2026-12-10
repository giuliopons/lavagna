// Condividi: il foglio va all'endpoint PHP (api/share.php) che lo tiene per 1 ora, 1 giorno o 7 giorni
// e restituisce un link. Chi apre il link riceve una copia modificabile del disegno.

import { $ } from './dom.js';
import { ask } from './dialog.js';
import { docBlob, loadDoc } from './file.js';
import { commitPlace } from './images.js';
import { S } from './state.js';
import { commitEdit } from './text-editor.js';
import { hideToast, toast } from './toast.js';

export const SHARE_TTLS = { '1h': '1 ora', '1d': '1 giorno', '7d': '7 giorni' };

// La lavagna aperta dal disco non ha un server accanto: usa quello del sito
const FALLBACK_ENDPOINT = 'https://www.barattalo.it/lavagna/api/share.php';

// Senza indirizzo nelle impostazioni: l'endpoint accanto alla pagina, se la pagina viene da un sito
export function defaultEndpoint() {
  return /^https?:$/.test(location.protocol) ? new URL('api/share.php', location.href).href : FALLBACK_ENDPOINT;
}

export const shareEndpoint = () => S.shareUrl || defaultEndpoint();

const withParam = (url, k, v) => url + (url.includes('?') ? '&' : '?') + k + '=' + encodeURIComponent(v);

// Il messaggio d'errore dell'endpoint, se ha risposto in JSON
async function errorOf(r) {
  try { const j = await r.json(); if (j?.error) return j.error; } catch {}
  return `Il servizio di condivisione ha risposto con un errore (${r.status}). Controlla l'indirizzo nelle impostazioni.`;
}

async function gzip(blob) {
  if (!window.CompressionStream) return blob;
  return new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob();
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

let busy = false;

export async function doShare() {
  commitEdit();
  commitPlace();
  if (busy) return;
  if (!S.ops.length) { toast('Il foglio è vuoto: non c\'è niente da condividere.'); return; }
  busy = true;
  $('share').disabled = true;
  toast('Condivisione in corso…', 60000);
  let res;
  try {
    const body = await gzip(await docBlob());
    // text/plain: una richiesta "semplice", senza la domanda preliminare CORS
    const r = await fetch(withParam(shareEndpoint(), 'ttl', S.shareTtl), { method: 'POST', body, headers: { 'Content-Type': 'text/plain' } });
    if (!r.ok) { toast(await errorOf(r), 6000); return; }
    res = await r.json().catch(() => null);
    if (!res?.url) { toast('Il servizio di condivisione non ha risposto come previsto. Controlla l\'indirizzo nelle impostazioni.', 6000); return; }
  } catch {
    toast('Non riesco a raggiungere il servizio di condivisione. Controlla la connessione e l\'indirizzo nelle impostazioni.', 6000);
    return;
  } finally {
    busy = false;
    $('share').disabled = false;
  }
  hideToast();
  const copied = await copy(res.url);
  const until = new Date(res.expires);
  const when = isNaN(until) ? SHARE_TTLS[S.shareTtl] : 'fino a ' + until.toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });
  const r = await ask({
    title: 'Link pronto',
    text: `${copied ? 'Copiato negli appunti. ' : ''}Chi lo apre riceve una copia del disegno. Valido ${when}.`,
    input: res.url,
    buttons: [{ id: 'close', label: 'Chiudi' }, { id: 'copy', label: 'Copia', primary: true }],
  });
  if (r?.id === 'copy') toast(await copy(res.url) ? 'Link copiato.' : 'Non riesco a copiare: seleziona il link e copialo a mano.');
}

/* Un link condiviso (?s=<id>): si scarica il disegno e prende il posto del foglio.
   Va chiamata dopo restore, altrimenti il salvataggio automatico lo sovrascriverebbe */
export async function openShared() {
  const params = new URLSearchParams(location.search);
  const id = params.get('s');
  if (!id) return;
  // ricaricando la pagina il disegno non si riapre
  params.delete('s');
  const q = params.toString();
  history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
  if (!/^[a-f0-9]{16}(-[a-z0-9-]{0,60})?$/.test(id)) { toast('Il link condiviso non è valido.'); return; }
  let data;
  try {
    const r = await fetch(withParam(shareEndpoint(), 'id', id), { cache: 'no-store' });
    if (r.status === 404) { toast('Il link è scaduto o non esiste.', 5000); return; }
    if (!r.ok) { toast(await errorOf(r), 5000); return; }
    data = await r.json();
  } catch {
    toast('Non riesco a scaricare il disegno condiviso.', 5000);
    return;
  }
  if (S.ops.length) {
    const r = await ask({
      title: 'Aprire il disegno condiviso?',
      text: `"${data?.name || 'Disegno condiviso'}" prenderà il posto del foglio attuale. Se ti serve, annulla e salvalo prima: il link si può riaprire.`,
      buttons: [{ id: 'cancel', label: 'Annulla' }, { id: 'open', label: 'Sostituisci', primary: true }],
    });
    if (r !== 'open') return;
  }
  if (!await loadDoc(data, data?.name || 'Disegno condiviso')) toast('Il link non contiene un disegno valido.');
}

export function initShare() {
  $('share').addEventListener('click', doShare);
}
