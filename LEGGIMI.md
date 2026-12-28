# Solatìo e Bacìo — prototipo v1.5

Apri `index.html` (o fai doppio clic su `Apri il gioco.cmd`). Funziona senza connessione e salva la partita su questo computer.

## Cosa c'è
- Solitario e 2–4 giocatori a turni sullo stesso schermo.
- Catalogo dei mazzi Luce (54) e Ombra (24).
- Plancia 6×6 uguale per tutti, con Malga al centro e 8 borghi.
- Annulla, salvataggio automatico, punteggio provvisorio sempre visibile.

## Da dove vengono i dati
`data.js` è generato da `Solatìo e Bacìo - tessere Luce e Ombra v1.5.xlsx`. Se cambi il foglio, i dati dell'app non si aggiornano da soli.

## Regole implementate
- Partenza: plancia vuota, tutti a quota 5. Ogni tessera va su una casella libera del suo colore, dove si vuole.
- Display: 4 Luce e 3 Ombra. Pila Ombra, dall'alto: 4 tessere per giocatore, la tessera Inverno, il resto del mazzo.
- Luce sopra la quota, Ombra sotto. Slitte: un passo giù per slitta, massimo 5 slitte.
- Clicca una casella per provare la tessera, cliccala di nuovo per ruotarla (o tasto R), poi conferma.
- Fine: quando esce l'Inverno si mette da parte, si pesca la tessera dopo e si completa il giro. Il display Ombra resta sempre a 3.
- Punteggio: aree chiuse (1/3/6/10/15 per 1-5 caselle), Pascoli (tessere × mucche), Laghi (pesci × aree chiuse), sentieri verso i borghi (1 PV per tessera), obiettivi delle Vette, slitte avanzate.
- Ombra: Lupi (−1 mucca ciascuno), Frana (perdi N slitte, −2 PV per ognuna non pagata), Falco pescatore (−1 pesce ciascuno, mai sotto zero), Baita in rovina (−2N PV o ripari con N slitte), Nuvole (perdi 1/3/6/10/15 PV per 1/2/3/4/5 nuvole in tutto).

## Scelte provvisorie dell'app (da decidere al tavolo)
- Se un giocatore non può prendere nulla e non ha slitte utili, scarta la prima tessera della pila Ombra e torna a quota 1.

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

## Simulazione tra automi (v1.0)
Dal menu, «Simulazione tra automi»: scegli quanti giocatori e quante partite, e gli automi giocano tra loro. Risultati: PV medi per voce, PV fatti davvero da ogni tessera (per categoria e valore, contro il target del foglio Excel), andamento della partita e vittorie per posto. Due CSV da aprire in Excel: una riga per ogni tessera presa, una per ogni giocatore.

## Novità v1.1
- Lago: ogni tessera ha 0-2 pesci. A fine partita: pesci totali × aree chiuse della plancia. Bilanciato su 4 aree chiuse.
- Laghi e Paludi non hanno sentieri. Tutte le altre tessere hanno 2, 3 o 4 segmenti.
- I Laghi stanno sui valori 2-6 (prima 2-9); sui valori 7-9 al loro posto ci sono Pascoli e Vette. I totali per categoria non cambiano.
- Il Borgo Est-sud passa dalla riga 5 alla riga 6: prima stava su una casella Lago.
- Le partite salvate con la v1.0 non si possono riprendere.

## Novità v1.2
- Il mazzo Luce passa da 56 a 54 tessere: via i due Laghi da 2 (uno era senza pesci). Il Lago da 4 passa al valore 3.
- Le tessere non sono più 7 per ogni valore: 5 da 2, 8 da 3, 6 da 4, 7 per ogni valore da 5 a 9.
- Laghi: 1 pesce sul valore 3, 2 pesci sui valori 5 e 6.

## Novità v1.3
- Niente tessera di partenza: si parte da quota 5, prima tessera libera sul suo colore.
- La pila Ombra (4 per giocatore + 3 in vista) sostituisce il contatore dei tramonti.
- Mazzo Ombra da 16 a 24 tessere.
- La Palude diventa Falco pescatore, la Nebbia diventa Nuvole. Frana: −2 PV per slitta non pagata (prima −1).
- Le partite salvate con le versioni precedenti non si possono riprendere.

## Novità v1.4
- Tessera Inverno: sta nella pila Ombra sotto 4 tessere per giocatore. Quando esce si completa il giro. Sotto c'è il resto del mazzo, quindi le Ombre in vista sono sempre 3.
- Nuova plancia: la Malga ha 4 uscite su 4 territori diversi, nessuna su un Lago. Nessun Lago sotto un borgo o davanti al suo ingresso.
- «Scarica il PNP» nel menu: PDF da stampare, creato dall'app con i dati della versione in uso. Funziona anche senza internet (usa jspdf.umd.min.js, licenza MIT).

## Novità v1.5
- Niente più adiacenza: una tessera va su qualunque casella libera del suo colore.
