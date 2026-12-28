# Solatìo e Bacìo — prototipo v1.0

Apri `index.html` (o fai doppio clic su `Apri il gioco.cmd`). Funziona senza connessione e salva la partita su questo computer.

## Cosa c'è
- Solitario e 2–4 giocatori a turni sullo stesso schermo.
- Catalogo dei mazzi Luce (56) e Ombra (16).
- Plancia 6×6 uguale per tutti, con Malga al centro e 4 punti panoramici.
- Annulla, salvataggio automatico, punteggio provvisorio sempre visibile.

## Da dove vengono i dati
`data.js` è generato da `Solatìo e Bacìo - tessere Luce e Ombra v1.0.xlsx`. Se cambi il foglio, i dati dell'app non si aggiornano da soli.

## Regole implementate
- Partenza: ogni giocatore riceve una tessera Luce casuale, la piazza su una casella del suo colore (ovunque) e parte dalla sua quota. Una Baita di partenza non dà la tessera extra; un Bosco dà i suoi slitte.
- Display: 4 Luce e 3 Ombra, sempre riforniti dal mazzo intero. Segnatempo: 4 tramonti per giocatore; ogni Ombra presa ne consuma uno.
- Luce sopra la quota, Ombra sotto. Slitte: un passo giù per slitta, massimo 5 slitte.
- Piazzamento su casella del proprio colore, adiacente a una propria tessera o alla Malga. Clicca una casella per provare la tessera, cliccala di nuovo per ruotarla (o tasto R), poi conferma.
- Fine: quando i tramonti arrivano a zero si completa il giro.
- Punteggio: aree chiuse (1/3/6/10/15 per aree da 1-5 caselle), Pascoli (tessere × mucche, i lupi tolgono mucche), Laghi (N PV per area completa), sentieri continui tra due punti panoramici (1 PV per tessera), obiettivi del Borgo, slitte avanzate, Lamentele, Paludi, Baite in rovina (−2N se non riparate), debito da frana.

## Scelte provvisorie dell'app (da decidere al tavolo)
- Se un giocatore non può prendere nulla e non ha slitte utili, consuma comunque un tramonto e torna a quota 1.
- La Palude conta le aree incomplete della sua casella e delle quattro vicine.
- Le "aree" del Pascolo sono gruppi connessi di tessere Pascolo; le "aree" per Lago, obiettivi e Lamentele sono le aree stampate sulla plancia.
- Sentieri: la Malga è un crocevia ma non conta come tessera.

## Prove
`node test.cjs` gioca 800 partite casuali (1–4 giocatori) e verifica che finiscano tutte.

## Novità v0.5
- 4 tramonti per giocatore invece di 3.
- Il display Ombra resta sempre a 3: la pila dei tramonti è un segnatempo separato dal mazzo.
- Piazzamento in due passi con anteprima e rotazione sulla plancia.
- Limite: a 4 giocatori servono fino a 16 Ombra prese più 3 in display, ma il mazzo ne ha 16; verso la fine il display può restare con meno di 3 tessere.
- Aree chiuse: ogni area della plancia riempita vale 1/3/6/10/15 PV (da 1 a 5 caselle).

## Novità v0.8
- Borgo diventa Vetta (Colle 2-4, Cima 5-7, Vetta 8-9): «dalla vetta vedi…», obiettivi. Le Lamentele diventano Nebbia.
- I punti panoramici diventano 4 borghi sui bordi. Collegare un nuovo borgo alla Malga dà tante slitte quanti sono i borghi collegati (1, 2, 3, 4).
- Sentieri: a fine partita 1 PV per ogni tessera della rete collegata alla Malga che raggiunge almeno un borgo.

## Novità v0.8
- La teleferica diventa la Slitta: il Bosco e i borghi collegati danno slitte, ogni slitta fa scendere di 1 quota, a fine partita ogni slitta vale 1 PV (massimo 5).
- Il motore riconosce anche i sentieri da 0 segmenti (Nessuno) e da 4 (Incrocio), per le prossime prove.

## Novità v1.0
- 8 borghi, 2 per lato.
- Sentieri da 0, 2, 3 o 4 segmenti (circa 10/30/40/20%), distribuiti in modo da rifinire il bilanciamento delle tessere.

## Novità v1.0
- Nuovo menu: Solitario, Contro automi (1-3), Stesso schermo (2-4), Online con codice.
- Automi (bot.js): valutano ogni mossa possibile per i punti che porta, spingono un po' la rete di sentieri, scendono all'Ombra solo quando conviene.
- Online con codice, come in Forza Quattro Terre: collegamento diretto tra i browser con PeerJS, serve internet. Chi ospita apre il tavolo (2-4 posti, ognuno giocatore collegato o automa), ottiene un codice di 4 lettere e lo manda agli altri, che lo scrivono in «Online con codice». Chi ospita tiene la partita e gioca gli automi: deve tenere aperta la pagina. Se si scollega, dal menu «Riapri il tavolo» riapre lo stesso codice; chi entra di nuovo con lo stesso nome riprende il suo posto.
