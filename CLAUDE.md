# Lavagna a mano libera

Lavagna web per scrivere con la penna, pensata per tavolette Wacom: tratto fluido, evidenziatore in multiply, gomma, testo, immagini incollate, selezione, copia e incolla, zoom, salvataggio su file.

Prima di lavorare leggi `HANDOFF.md`: contiene lo stato del progetto e le prossime attività.

## Comandi

```
npm install
npm run dev        # sviluppo con Vite
npm run build      # genera dist
npm run lint
npm test           # build e test Playwright
npm run bench      # misura i tempi di disegno su tests/fixtures/foglio-reale.json
```

Se il browser di Playwright è già installato altrove: `PW_CHROMIUM=/percorso/chrome npm test`. Altrimenti `npx playwright install chromium`.

## Cosa genera la build

La build scrive in `dist`, che è nel repository. `public/api/share.php` finisce in `dist/api/`: il service worker lo esclude dalla cache e non lo intercetta. dopo ogni modifica al codice rilancia `npm run build` e includi `dist` nel commit. Contiene la lavagna da caricare sul sito: `index.html`, `assets/` (JS, CSS e font separati), icone, manifest e `sw.js`. La versione del service worker si calcola dai file.

La stessa cartella si apre anche dal disco con doppio clic: per questo lo script è classico (`defer`, formato `iife`) e i tag non hanno `crossorigin`. Da disco i moduli ES e le richieste CORS sono bloccati. Da disco il service worker non parte e il salvataggio automatico è separato da quello del sito.

La versione nel pannello delle impostazioni viene da `version` in `package.json` (costante `__VERSION__`), senza gli zeri finali: `1.0.0` diventa `v.1`, `1.2.0` diventa `v.1.2`.

`npm run dev` ha il tasto D del registro eventi; `npm run bench` usa una build a file unico in `dist/bench`, cancellata alla fine.

## Struttura di `src/js`

| Modulo | Compito |
|---|---|
| `main.js` | Avvio: chiama gli `init*` e prepara la prima schermata |
| `dom.js` | Elementi della pagina. Non importa nulla |
| `state.js` | Costanti, strumenti, preferenze e `S`, lo stato condiviso |
| `layers.js` | Tasselli e strati, `paint`, `refresh`, disegno a piccole dosi con `ensureStep` |
| `stroke.js` | Geometria del tratto |
| `text-render.js` | Misura e disegno del testo |
| `live.js` | Tele del tratto in corso, con bassa latenza |
| `dash-anim.js` | Linee tratteggiate in movimento: tasto ▶ (o A), slider della velocità (`S.dashSpeed`, in `lavagna-prefs`), tela sopra il foglio ridisegnata a ogni fotogramma |
| `view.js` | Spostamento e zoom |
| `input.js` | Gesti di penna, mouse e dita, anello della gomma |
| `text-editor.js` | Editor di testo e trascinamento dei testi |
| `images.js` | Immagini incollate |
| `objects.js` | Spostamento, scala e rotazione degli oggetti (`shiftOp`, `scaleOp`, `rotateOp`), aggancio della gomma |
| `selection.js` | Strumento selezione: riquadro, trascinamento, maniglia per scalare, anello per ruotare, ordine (davanti e dietro) |
| `clipboard.js` | Copia, taglia, incolla |
| `history.js` | Annulla e ripeti |
| `file.js` | Salva e Apri su file. Apri accetta anche PDF (importati) e immagini (da posizionare) |
| `pdf-read.js` | Lettore PDF minimo: oggetti, flussi FlateDecode, pagine |
| `pdf-import.js` | Import dei PDF della lavagna Microsoft: forme `sh`, testi, immagini |
| `storage.js` | Salvataggio automatico in IndexedDB; `idbGet`/`idbPut`/`idbDel` per le altre chiavi dello stesso archivio |
| `folder.js` | Cartella dei disegni (File System Access): permessi, elenco, scrittura, rinomina, duplica, cestino `Eliminati`, anteprime dai primi KB |
| `gallery.js` | Schermata "I miei disegni" e voce "Cartella dei disegni" nel pannello |
| `preview.js` | Anteprima del foglio (360×225, WebP) per la galleria |
| `share.js` | Condividi: manda il foglio all'endpoint (`S.shareUrl` o `api/share.php` accanto alla pagina) con la durata `S.shareTtl`, mostra il link; `openShared` apre un link `?s=<id>` dopo `restore` |
| `dialog.js` | Finestra di domanda (`ask`) con pulsanti e campo di testo |
| `tray.js` | Vassoio: strumenti, colori, spessore; interruttore della bassa latenza |
| `view-modes.js` | Schermo intero e vista pulita |
| `theme.js` | Lavagna nera del foglio corrente: `setDark` (classe `body.dark`, tavolozza, ridisegno) |
| `sheet-info.js` | Pannello delle impostazioni (ingranaggio o tasto I): nome del file, titolo della pagina, bassa latenza, griglia di puntini (`S.showDots`, in `lavagna-prefs`), lavagna nera (`S.dark`, nel file), condivisione, statistiche in un blocco a scomparsa (`#statsBox`, chiuso all'apertura) |
| `keyboard.js` | Scorciatoie |
| `toast.js` | Messaggi brevi |
| `debug.js` | Registro eventi sul tasto D, solo con `npm run dev` |

## Regole del codice

- **Stato condiviso:** una variabile usata da più moduli sta in `S`, in `state.js`. Le variabili private restano nel loro modulo.
- **Nessun effetto all'importazione:** i moduli si importano a vicenda. I listener vanno in una funzione `init*`, chiamata da `main.js`. Le costanti di modulo non devono dipendere da costanti di altri moduli, salvo `dom.js` e `state.js`.
- **Coordinate:** schermo = foglio × `S.zoom` + `pan`. Gli oggetti stanno in coordinate del foglio. I delta dei gesti vanno divisi per `S.zoom`, salvo lo spostamento del foglio.
- **Un solo disegno:** `paint` serve sia al ridisegno sia alla tela del gruppo trascinato. Il tratto dal vivo e quello ridisegnato usano le stesse funzioni di `stroke.js`.
- **Tasselli:** `L.known` indica quelli aggiornati. Modificando `S.ops` chiama `refresh` sulla zona toccata o `repaintAll`. Quelli fuori schermo si disegnano quando servono. Quando cambiano più oggetti insieme (selezione, annulla, incolla) usa `refreshMany(bbs)`, che ridisegna ogni tassello una volta sola: un `refresh` per oggetto ridisegna gli stessi tasselli N volte e con un foglio intero blocca la pagina per secondi.
- **Gomma:** è una maschera dentro `op.masks`, non un oggetto. I file vecchi con `k: 'er'` passano da `normalizeOps`.
- **Forme importate (`k: 'sh'`):** contorni esatti dai PDF. `p` resta a terne, ma la terza cifra è un segno (1 inizio sottopercorso, 2 chiusura), non uno spessore. Si disegnano con `drawShape` (`stroke.js`); un file che ne contiene ha `version: 2`.
- **Linee tratteggiate (`k: 'da'`):** terne come la penna, spessore costante. Si disegnano con `drawDashed` (`stroke.js`) come un solo percorso, così il tratteggio è continuo: dal vivo il tratto in corso si ridisegna intero (`liveDashed` in `input.js`). Con `S.dashPlay` acceso `paint` le salta nei tasselli veri (`t.sheet`) e le disegna `dash-anim.js`; le tele finte (anteprima, gruppo trascinato) le disegnano ferme. Un file che ne contiene ha `version: 2`.
- **Rotazione:** tratti, gomme e forme ruotano nei punti. Testi e immagini hanno il campo `r` (radianti), con perno nell'angolo in alto a sinistra `x, y`: il loro `bb` si calcola con `boxBB` (`stroke.js`) e il clic con `inBox` (`objects.js`). Un file con `r` ha `version: 2`.
- **Righe sulla griglia:** con Maiusc e `S.showDots` il tratto di penna o evidenziatore diventa una riga tra due puntini (`lineMove` in `input.js`); con Ctrl va da un puntino all'altro seguendo la mano (`gridMove` in `input.js`: ogni puntino è scritto due volte, così gli angoli restano netti). Il passo e l'aggancio vengono da `gridStep` e `snapGrid` in `view.js`. I puntini stanno a (k + 0,5) × `gridStep()`; il controllo sta nel gestore del movimento, non in `addPoint`. Anche la selezione trascinata con Ctrl si aggancia (`selDrag` in `selection.js`): la x e la y più piccole dei suoi punti (`snapRef`) cadono su un puntino.
- **Fluidità del tratto:** nessun calcolo in più nel percorso di `addPoint`. Usa `getCoalescedEvents` e disegna solo il pezzo nuovo.
- **Cartella dei disegni:** il riferimento alla cartella sta in IndexedDB, archivio `doc`, chiave `folder`; le anteprime in cache sotto `pv:<nome>`. Il database resta alla versione 1. `docBlob` scrive il campo `preview` per primo, così la galleria legge solo l'inizio del file; è facoltativo e non cambia `version`. `S.folderFile` è il file della cartella aperto, `S.dirty` si accende in `record` e `afterChange` e si spegne al salvataggio nella cartella. Con la galleria (`S.gallery`) o una domanda (`S.modal`) aperte le scorciatoie del foglio tacciono.
- **Condivisione (`public/api/share.php`):** un solo file PHP, senza database. Si installa da solo in `api/data/` (con `.htaccess` che la chiude); la scadenza di un disegno è la data di modifica del suo file. Il server accetta un solo JSON della lavagna, lo controlla campo per campo (chiavi brevi, valori semplici, immagini vere) e lo riscrive: un nuovo campo di un oggetto con valori annidati va ammesso in `cleanOp`, altrimenti la condivisione lo rifiuta. Le impostazioni del server stanno in `api/share.config.php`. Il link porta solo `?s=<id>`: la lavagna scarica sempre dal proprio endpoint. `npm test` prova anche il PHP vero se `php` è nel PATH.
- **Lavagna nera (`S.dark`):** vale per il foglio, non per le preferenze: campo `dark: true` nel file, nel salvataggio automatico e in `share.php`, facoltativo e senza cambiare `version`. Nuovo foglio la spegne, Pulisci no, e non entra in Annulla. Il colore salvato non cambia: chi disegna o mostra un colore passa da `inkColor` (`state.js`), che sul nero mostra i neri (`INK[0]`, `#000000`) in `PAPER_INK`. L'evidenziatore e le forme con `mul` usano `hlBlend()`: multiply sul bianco; sul nero l'evidenziatore è un velo normale con opacità `HL_DARK_ALPHA` (in `paint` e come `opacity` di `#liveHl`), perché screen schiariva fino al bianco l'inchiostro sotto. La gomma non cambia: buca i tasselli e si vede il fondo. Il colore del fondo è `--paper` in `body.dark` e `DARK_PAPER` (anteprima).
- **Formato file e dati salvati:** i file `.json` già salvati devono continuare ad aprirsi. Non cambiare `app`, `lavagna-prefs` o il database IndexedDB `lavagna` senza una conversione.
- **Lingua:** interfaccia, messaggi e commenti in italiano.

## Limiti da ricordare

- Il multiply funziona solo su carta bianca: sulla lavagna nera l'evidenziatore è un velo trasparente. Le forme importate con riempimento bianco e le immagini incollate non si invertono.
- I gesti del mouse di Vivaldi intercettano il tasto destro. La pagina non può impedirlo: si risolve nelle impostazioni del browser o con la barra spaziatrice.
- La rotella e lo scorrimento della penna Wacom (funzione "panoramica/scorrimento", che manda eventi `wheel`) fanno lo zoom attorno al puntatore (`wheelZoom` in `view.js`). Era stata tolta perché lenta: gli eventi arrivano a raffiche e ogni pausa faceva ripartire il ridisegno nitido. Ora il ridisegno parte 350 ms dopo l'ultimo evento e costa meno (foglio d'appoggio ridotto). Se torna lenta, alzare quell'attesa prima di toglierla.

## Prima di dire che una cosa funziona

Esegui `npm run lint` e `npm test`. Per le prestazioni confronta `npm run bench` prima e dopo, sulla stessa macchina. I test usano il mouse simulato in Chromium: penna reale, Vivaldi, Windows e installazione PWA da HTTPS vanno provati a mano, e va detto quando non è stato fatto.
