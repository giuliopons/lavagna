Quando Microsoft ha deciso di chiudere il tool Whiteboard ci sono rimasto molto male, come tanti avevo scritto i miei appunti lì dentro per anni: riunioni, progetti veri, idee, spiegazioni di scuola per i miei studenti... La dipendenza da un software quando si manifesta in questo modo è davvero pericolosa. 

**Chiuso.**

<img width="50%" alt="image" src="https://github.com/user-attachments/assets/c9f8b128-7574-481a-8152-76190c2b8d74" />

Dopo aver provato diversi tool per usare una Whiteboard per appunti, sketch, lezioni, ho seguito la strada autarchica: faccio il mio tool, tagliato su misura per quello che mi serve.

Eccolo qui. E' uno strumento "lavagna" che funziona nel browser, sia da locale perché la cartella 'dist' può essere anche usata in modo statico direttamente dal PC, sia su un server (non occorre Node). Oppure puoi usarlo dal mio sito https://www.barattalo.it/lavagna

Se hai esportato i tuoi lavori dalla lavagna di Microsoft in formato PDF puoi anche reimportarli qui e continuare a lavorarci.

# FUNZIONI

- **Penna** sensibile alla pressione, pensata per le tavolette Wacom, con tratto fluido e bassa latenza.
- **Righe dritte** agganciate alla griglia di puntini, tenendo premuto Maiusc; con Ctrl il tratto a mano libera passa da un puntino all'altro.
- **Evidenziatore** trasparente, che non copre la scrittura sotto.
- **Linea tratteggiata**, ferma oppure animata con il tasto ▶: i trattini scorrono nel verso in cui hai disegnato.
- **Gomma**, anche con la punta gomma della penna.
- **Testo** scritto da tastiera, da spostare e modificare.
- **Immagini** incollate dagli appunti o aperte da file.
- **Selezione** di uno o più oggetti, da spostare, ingrandire o rimpicciolire, ruotare, portare davanti o dietro, copiare, tagliare ed eliminare.
- **Lavagna nera** per il foglio che scegli tu: il nero diventa bianco, l'evidenziatore resta leggibile, e il file si riapre nero.
- **Annulla e ripeti** di ogni modifica, anche dopo aver pulito il foglio.
- **Foglio infinito** con zoom (anche con due dita su telefono e tablet), schermo intero e vista pulita per gli screenshot.
- **Salvataggio automatico** nel browser e **salvataggio su file** `.json`, con il nome che scegli tu.
- **I miei disegni:** colleghi una cartella del tuo computer e la lavagna salva lì e mostra tutti i fogli con l'anteprima, con rinomina, duplica e cestino. I file restano sul tuo PC, non su un server.
- **Condividi con un link** temporaneo (1 ora, 1 giorno o 7 giorni): chi lo apre riceve una copia del disegno. Il disegno sta sul tuo server, grazie a un piccolo file PHP che si installa da solo.
- **Import dei PDF** esportati dalla lavagna Microsoft: tratti, testi e immagini tornano modificabili.
- **Pannello delle impostazioni** con nome del file, bassa latenza, griglia di puntini, lavagna nera, condivisione e statistiche del foglio.
- Funziona **senza internet**, anche aperta dal PC, e si può installare come app (PWA).

<img width="1421" height="860" alt="{D4760024-4943-4711-A12C-68664CF80165}" src="https://github.com/user-attachments/assets/490471a8-c550-41e4-beaa-96f9a9d64386" />

<img width="1421" height="857" alt="{D6308BC7-F83A-4196-939F-408209CA3D4B}" src="https://github.com/user-attachments/assets/393eec7e-586a-46fc-a5ec-862c6b6f4c5e" />

# ISTRUZIONI

### Avvio

- **Dal sito:** apri https://www.barattalo.it/lavagna. Dal menu del browser puoi installarla come app.
- **Dal PC:** scarica il repository (Code → Download ZIP), estrai la cartella `dist` e apri `index.html` con un doppio clic. Non serve installare nulla.

### Strumenti

| Tasto | Strumento |
|---|---|
| P | Penna |
| E | Evidenziatore |
| L | Linea tratteggiata |
| G | Gomma. Con la penna puoi anche girarla e usare la punta gomma |
| T | Testo: clic sul foglio e scrivi. Clic su un testo per modificarlo, trascinalo per spostarlo |
| V | Selezione |

Colore e spessore si scelgono nel vassoio in basso.

**Linee tratteggiate animate:** quando sul foglio c'è almeno una linea tratteggiata, nel vassoio compare il tasto ▶ (oppure premi A, anche in vista pulita). Fa scorrere i trattini di tutte le linee tratteggiate del foglio, nel verso in cui le hai disegnate; premendolo di nuovo si fermano. Mentre scorrono, accanto al tasto c'è uno slider per la velocità, da un quarto a quattro volte la normale: la lavagna se la ricorda. Per invertire il verso, ridisegna la linea al contrario.

**Righe sulla griglia:** con la penna, l'evidenziatore o la linea tratteggiata, tieni premuto Maiusc mentre disegni: il tratto diventa una riga dritta da un puntino della griglia a un altro. Con Ctrl invece il tratto segue la mano ma si aggancia sempre ai puntini: va da un puntino all'altro, anche in diagonale e con gli angoli. Funziona solo con la griglia di puntini accesa.

### Selezione

Con lo strumento selezione (V) trascina un riquadro attorno agli oggetti oppure clicca su un oggetto.

- **Spostare:** trascina dentro il riquadro.
- **Ingrandire o rimpicciolire:** trascina il tondo nell'angolo in basso a destra.
- **Ruotare:** premi appena attorno al tondo, dove il cursore diventa una freccia curva, e gira. Con Maiusc ruota a scatti di 15°.
- **Davanti o dietro:** usa i pulsanti con la freccia in su e in giù sopra il riquadro, oppure PagSu e PagGiù.
- **Eliminare:** il cestino sopra il riquadro, accanto a davanti e dietro, oppure Canc. Il cestino funziona anche da telefono e tablet, dove non c'è la tastiera.

### Muoversi sul foglio

- **Spostare il foglio:** trascina con il tasto destro, con il tasto centrale, con il tasto laterale della penna o tenendo premuta la barra spaziatrice. Su touch, trascina con due dita.
- **Zoom:** con la rotella del mouse o con lo scorrimento della penna Wacom (zoom attorno al puntatore), con lo slider, oppure Ctrl++ e Ctrl+-. Ctrl+0 torna al 100%. Su telefono e tablet allarga o stringi due dita: il punto tra le dita resta fermo, e intanto puoi anche spostare il foglio.

### File

- **Cartella dei disegni** (Chrome, Edge, Vivaldi): nel pannello delle impostazioni scegli una cartella del computer. Da quel momento Ctrl+S salva lì senza finestre, e Apri mostra **I miei disegni**: tutti i fogli con l'anteprima, dal più recente, con ricerca, rinomina, duplica e cestino (sottocartella `Eliminati`, da cui si può ripristinare). Se un altro disegno ha già lo stesso nome, la lavagna chiede prima di sovrascriverlo; se il foglio ha modifiche non salvate, chiede prima di aprirne un altro.
- **Salvare:** Ctrl+S salva su file (o nella cartella dei disegni), Ctrl+Maiusc+S salva con un altro nome.
- **Nome del file:** si cambia nel pannello delle impostazioni (tasto I o ingranaggio). Se lo lasci vuoto diventa "Disegno" con data e ora.
- **Aprire:** Ctrl+O apre un foglio salvato. Apri accetta anche un PDF della lavagna Microsoft, che si aggiunge al foglio, e le immagini PNG o JPG.
- **Pulire il foglio:** il cestino cancella tutto e riporta il nome automatico, così non sovrascrivi per sbaglio il file di prima. Ctrl+Z lo riporta indietro.
- **Salvataggio automatico:** il lavoro si salva da solo nel browser, quindi chiudendo e riaprendo la pagina lo ritrovi.
- **Condividere:** il pulsante con i tre punti collegati manda il foglio al servizio di condivisione e mostra il link, già copiato negli appunti. Chi apre il link riceve una copia modificabile; se ha già qualcosa sul foglio, la lavagna chiede prima di sostituirlo. Dopo il tempo scelto il link non funziona più e il disegno viene cancellato dal server.

### Impostazioni

Il pannello si apre con l'ingranaggio nel vassoio o con il tasto I, e si chiude con Esc. Contiene:

- il nome del file;
- l'interruttore della **bassa latenza**: il tratto segue la penna più da vicino; spegnila se vedi sfarfallii;
- l'interruttore della **griglia di puntini** sullo sfondo, che è solo a schermo e non finisce nei file;
- l'interruttore della **lavagna nera**: vale solo per il foglio aperto e si salva nel suo file (anche nei link condivisi). Il nero della tavolozza si vede bianco e l'evidenziatore diventa un velo trasparente; spegnendola i tratti tornano neri, quindi non si perde nulla. Le immagini incollate non cambiano colore;
- la durata dei **link condivisi** (1 ora, 1 giorno, 7 giorni) e l'indirizzo del **servizio di condivisione**: vuoto usa `api/share.php` accanto alla lavagna, o quello di barattalo.it se la lavagna è aperta dal disco;
- le statistiche del foglio: oggetti, peso, punti, area usata, tempo di ridisegno.

### Altre scorciatoie

| Tasto | Azione |
|---|---|
| Ctrl+Z / Ctrl+Y (o Ctrl+Maiusc+Z) | Annulla / Ripeti |
| Ctrl+C / Ctrl+X / Ctrl+V | Copia / Taglia / Incolla, anche le immagini |
| Canc | Elimina la selezione |
| Invio | Fissa l'immagine appena incollata (Esc o Canc la scartano) |
| A | Avvia o ferma lo scorrimento delle linee tratteggiate |
| PagSu / PagGiù | Porta la selezione davanti / dietro agli altri oggetti |
| Ctrl+A | Seleziona tutto, con lo strumento selezione |
| I | Impostazioni |
| F | Schermo intero |
| O | Vista pulita, Esc per uscire |
| Esc | Toglie la selezione o chiude il pannello |

# SVILUPPO

Il progetto usa Vite senza framework. Node serve solo per lavorarci, non per usare la lavagna.

```
npm install
npm run dev     # sviluppo
npm run build   # genera la cartella dist
npm test        # build e test Playwright
```

## Condivisione: l'endpoint PHP

`dist/api/share.php` è il servizio che conserva i disegni condivisi. È un solo file, senza database: basta caricare la cartella `dist` sul sito via FTP. Il server deve avere PHP (7.4 o più recente) e poter scrivere nella cartella `api`: alla prima chiamata il file crea `api/data/` con un `.htaccess` che la chiude al web. Per verificare che funzioni apri `https://il-tuo-sito/lavagna/api/share.php`: deve rispondere `{"ok":true}`.

- Ogni disegno è salvato compresso in `api/data/<id>.json.gz`; la scadenza è la data di modifica del file. I file scaduti si cancellano da soli.
- Il link è `https://il-tuo-sito/lavagna/?s=<id>-nome-del-disegno`.
- **Sicurezza:** il nome del file lo decide il server; il contenuto deve essere un solo JSON della lavagna, controllato campo per campo e riscritto dal server (le immagini devono essere vere PNG, JPEG, GIF o WebP); un file compresso che si gonfia oltre il limite viene rifiutato; al massimo 30 condivisioni all'ora per indirizzo IP e 500 MB in tutto.
- **Impostazioni:** si cambiano in `api/share.config.php`, che il caricamento di `dist` non sovrascrive. Per esempio:

  ```php
  <?php
  $CONFIG['MAX_BYTES'] = 10 * 1024 * 1024;  // peso massimo di un disegno
  $CONFIG['MAX_TOTAL'] = 200 * 1024 * 1024; // spazio massimo in tutto
  $CONFIG['RATE_LIMIT'] = 30;                // condivisioni all'ora per IP
  $CONFIG['APP_URL'] = 'https://www.esempio.it/lavagna/'; // se la lavagna non sta nella cartella sopra api
  ```
- Un disegno con molte immagini può superare `post_max_size` di PHP (spesso 8 MB): in quel caso va alzato nella configurazione del server.
- Con **nginx** il `.htaccess` non conta: aggiungi `location ^~ /lavagna/api/data/ { deny all; }`.
