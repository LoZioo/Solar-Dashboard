# Solar-Dashboard

## Obiettivo

Realizzare una dashboard semplice per consultare i dati dell'impianto fotovoltaico su vecchi tablet. La dashboard dovrà comunicare con Home Assistant. Il metodo di integrazione e le entità da visualizzare sono ancora da definire.

## Sviluppo

- Il requisito minimo di compatibilità è il tablet **Miia MT-700A con Android 4.2.2**. Verifica il supporto di HTML, CSS e JavaScript nel browser usato sul tablet prima di adottare nuove funzionalità web.
- Usa HTML, CSS e JavaScript nativi, come indicato nel README. Mantieni l'app leggera e introduci dipendenze solo quando servono.
- Dai priorità alla leggibilità a colpo d'occhio, con valori e unità di misura ben visibili, buon contrasto e controlli adatti al tocco.
- Considera i limiti di memoria, CPU e browser dei tablet meno recenti. Preferisci funzionalità web ampiamente supportate e limita animazioni e aggiornamenti superflui.
- Per l'integrazione con Home Assistant, rendi configurabili l'indirizzo e gli identificativi delle entità. Tieni le credenziali fuori dal repository e dai file pubblici della dashboard.
- Distingui una lettura pari a zero da un dato assente o non aggiornato. Segnala la perdita di connessione e mostra l'ora dell'ultima lettura valida.

## Tablet di riferimento

Dati rilevati via USB sul Miia MT-700A con ADB. Il tablet esegue Android 4.2.2 (API 17) e la shell ADB dispone già dei permessi di root.

- Scheda Rockchip RK2928board, CPU ARMv7 a un core fino a 1,008 GHz, GPU Mali-400 MP e 392 MiB di RAM a disposizione del sistema, senza swap.
- Schermo touch da 800 × 480 pixel in orizzontale, densità logica di 160 dpi. Con la barra di sistema visibile, Android riserva alle app 800 × 432 pixel in orizzontale e 480 × 752 in verticale.
- Browser installati: Firefox 68.11.0 e browser Android 1.1.02-20121116-4.1. Usa Firefox come primo riferimento per le prove. Misura l'area della pagina nel browser in entrambi gli orientamenti prima di fissare le dimensioni del layout.
- Al momento del rilievo erano liberi 601 MiB in `/data` e 149,5 MiB in `/mnt/sdcard`.

## Verifica

Al momento la repo contiene solo la documentazione e la licenza. Non sono ancora definiti comandi di avvio, build o test. Quando sarà disponibile l'interfaccia, verifica sul Miia MT-700A il layout in verticale e in orizzontale e l'uso tramite tocco. Registra il nome e la versione del browser usato per la prova. Per le modifiche all'integrazione, verifica anche la disconnessione e il ripristino del collegamento.
