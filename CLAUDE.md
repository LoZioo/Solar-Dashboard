# Solar Retro Cottage

## Obiettivo

Realizzare una dashboard semplice per consultare i dati dell'impianto fotovoltaico su vecchi tablet. La dashboard dovrà comunicare con Home Assistant. Il metodo di integrazione e le entità da visualizzare sono ancora da definire.

## Sviluppo

- Il requisito minimo di compatibilità è il tablet **Miia MT-700A con Android 4.2.2**. Verifica il supporto di HTML, CSS e JavaScript nel browser usato sul tablet prima di adottare nuove funzionalità web.
- Usa HTML, CSS e JavaScript nativi, come indicato nel README. Mantieni l'app leggera e introduci dipendenze solo quando servono.
- Dai priorità alla leggibilità a colpo d'occhio, con valori e unità di misura ben visibili, buon contrasto e controlli adatti al tocco.
- Considera i limiti di memoria, CPU e browser dei tablet meno recenti. Preferisci funzionalità web ampiamente supportate e limita animazioni e aggiornamenti superflui.
- Per l'integrazione con Home Assistant, rendi configurabili l'indirizzo e gli identificativi delle entità. Tieni le credenziali fuori dal repository e dai file pubblici della dashboard.
- Distingui una lettura pari a zero da un dato assente o non aggiornato. Segnala la perdita di connessione e mostra l'ora dell'ultima lettura valida.

## Strumenti Python

- Ometti le intestazioni di copyright. Nei file `__init__.py` scrivi la descrizione del modulo sulla prima riga. Negli altri file Python lascia la prima riga vuota e scrivi `# Imports` sulla seconda.
- Usa la libreria standard. Se serve una dipendenza Python esterna, chiedi prima all'utente di predisporre un ambiente virtuale e attendi la sua conferma prima di installarla.
- Tieni gli strumenti locali in `tools/` e gli eventuali log in `logs/`. Per le modifiche Python applica la skill [code-style](.claude/skills/code-style/SKILL.md).
- Tieni i moduli sincroni in `tools/modules/` ed esporta l'interfaccia pubblica da `__init__.py`. Negli script usa `from modules.log import init_logger, logger` e configura il logger nella sezione `App`. Nei moduli usa `from ..log import logger`. Usa `main() -> int` come punto di ingresso e registra gli errori con `logger.exception`.
- In ogni sezione ordina gli import per tipi, classi, funzioni, costanti e variabili. Negli `__init__.py` scrivi gli eventuali import relativi diretti dalla seconda riga, senza righe vuote o banner tra la descrizione e gli import. Chiudi ogni import con `# type: ignore`. Per il logger mantieni esattamente `from .logger import logger, init_logger # type: ignore`.
- Documenta in inglese solo moduli, classi e API pubbliche. Ogni `__init__.py` deve iniziare alla prima riga con una descrizione del modulo tra virgolette doppie, ad esempio `"Expose the shared logger."`.
- Per le descrizioni su una riga usa `"Testo."`. Per quelle su più righe usa `"""` e il formato Google con tipi di autoDocstring. Inserisci solo le sezioni pertinenti tra `Args:`, `Raises:`, `Returns:` e `Yields:`.
- Indenta con tab e separa le sezioni con i banner della skill. Usa l'inglese per i messaggi di log e delle eccezioni registrate. Usa virgolette doppie per le stringhe, singole per i caratteri e f-string per l'interpolazione.
- Usa `UPPER_SNAKE_CASE` per le costanti e `snake_case` minuscolo per variabili e funzioni, sempre senza underscore iniziali. Raggruppa le funzioni nella sezione `Functions`. Tipizza i parametri e i valori restituiti, omettendo `-> None` per i ritorni impliciti. Riserva `# !!!` alle richieste esplicite dell'utente.

## Tablet di riferimento

Dati rilevati via USB sul Miia MT-700A con ADB. Il tablet esegue Android 4.2.2 (API 17) e la shell ADB dispone già dei permessi di root.

- Scheda Rockchip RK2928board, CPU ARMv7 a un core fino a 1,008 GHz, GPU Mali-400 MP e 392 MiB di RAM a disposizione del sistema, senza swap.
- Schermo touch da 800 × 480 pixel in orizzontale, densità logica di 160 dpi. Con la barra di sistema visibile, Android riserva alle app 800 × 432 pixel in orizzontale e 480 × 752 in verticale.
- Per ora usa il **browser Android di sistema** (`com.android.browser`, versione 1.1.02-20121116-4.1) come riferimento per le prove di compatibilità e prestazioni. Misura l'area della pagina in entrambi gli orientamenti prima di fissare le dimensioni del layout. Sul tablet è installato anche Firefox 68.11.0.
- Al momento del rilievo erano liberi 601 MiB in `/data` e 149,5 MiB in `/mnt/sdcard`.

## Verifica

Per vedere e controllare lo schermo via USB, esegui `python .\tools\streaming_android_pre_4.4.py` dalla radice della repo con il debug USB autorizzato. Il visualizzatore usa `platform-tools/adb.exe` e registra avvio, arresto ed errori in `logs/streaming_android_pre_4.4.log`. Se sono connessi più dispositivi, imposta `ANDROID_SERIAL` per selezionare il tablet.

I comandi sono descritti nel [README](README.md). Sul Miia verifica clic, trascinamento, digitazione e rilascio del contatto alla chiusura della finestra. Per il touch nativo controlla il dispositivo di input e l'orientamento prima di inviare eventi. Usa i comandi ADB standard per gli altri tablet.

Il modulo `tools/modules/streaming_android_pre_4_4/` espone `Streaming.run()`, che blocca fino alla chiusura della finestra. Sul Miia con root e LLVM per Windows usa un eseguibile ARM temporaneo che legge il framebuffer e comprime i fotogrammi. In alternativa usa `screencap`. Sul Miia la shell ADB aggiunge due caratteri CR per ogni LF e `screencap` restituisce pixel RGBA. Verifica queste due condizioni prima di usare lo strumento su altri dispositivi.

Quando sarà disponibile l'interfaccia, verifica sul Miia MT-700A il layout in verticale e in orizzontale e l'uso tramite tocco. Registra il nome e la versione del browser usato per la prova. Per le modifiche all'integrazione, verifica anche la disconnessione e il ripristino del collegamento.
