# Gallo Trophy Show: documento di progetto

Titolo definitivo: "Gallo Trophy Show". Il gallo protagonista si chiama Giangallo (scelte dell'utente).

## Intento e perché
Un gioco da browser, per una sola persona, che rende omaggio con nostalgia al *The Lion Trophy Show* (TMC, 1994-2000), il gioco televisivo interattivo italiano a percorso con bivi. Al posto del leone c'è un gallo.
Obiettivo: far rivivere l'atmosfera e le meccaniche di quel tipo di gioco (avanzare lungo un percorso, scegliere i bivi, tre vite, punteggio da torneo, cattivo finale), con personaggi, nome, grafica, suoni e musica originali. Il perché detto dall'utente: un omaggio nostalgico, non un gioco con identità propria.

## Obiettivi
- Giocabile subito nel browser, su PC (frecce) e telefono (tasti touch), senza installare nulla.
- Una partita solo, un giocatore alla volta, con classifica salvata sul dispositivo.
- Sei livelli (dal 4 in poi con velocità di corsa maggiore, l'ultimo ambientato in un vulcano), ognuno con bivi e ostacoli diversi (scelta mia).
- **Vista 3D da dietro Giangallo**, con la strada che corre verso l'orizzonte e i bivi che si aprono davanti (richiesta dell'utente dopo la prima versione 2D di profilo). Grafica low-poly a facce piatte, tutta generata da codice.
- **Indizio ai bivi:** sulla strada sbagliata compare una volpe (richiesta dell'utente). Il tempo massimo per scegliere è 2 secondi nel livello 1, 1 nel 2 e 0,5 dal 3 in poi; il tempo scaduto vale come scelta sbagliata.
- **Nice to have, non vincolante** (precisazione dell'utente): la palette fornita dall'utente (azzurro #5f96c1, rosso-arancio #ff4628, giallo crema #f8e099, grigio chiaro #cac9c8, ocra #c9ae62, blu notte #34275d) e l'aspetto anni 90 (grafica lo-fi, morbida e un po' ruvida, non pixel art spinta; cornice "da gioco in tv"). Si possono seguire quando aiutano, ma non limitano le scelte grafiche, per esempio per i nuovi scenari.
- Punteggio in stile torneo.
- Gioco per uso privato: l'utente e i suoi amici, non pubblicato per il pubblico (risposta dell'utente).
- Tono leggero e un po' comico (scelta mia).

## Non obiettivi
- Niente multigiocatore, telefono come joypad, server, dirette.
- Niente app nativa per ora.
- Niente account o dati online.
- Niente conduttore o presentatore per ora (risposta dell'utente). Può tornare in una versione successiva.

## Anti-obiettivi (sarebbe un fallimento anche se funziona)
- Riprendere elementi protetti dall'originale: il leone, il nome "Lion", la sigla, la musica, la grafica, i personaggi (Malvagius, Leila) o il logo dello snack.
- Un gioco che sembra di un'altra epoca solo nella grafica e non nel ritmo: bivi rapidi, scelte con tempo limitato, tensione da diretta.

## Vincoli
- Three.js (libreria JavaScript per il 3D nel browser) come base tecnica, scelta dall'utente il 2026-12-02 al posto di Phaser. Phaser resta solo nella cronologia della prima versione 2D.
- Deve girare nei browser moderni, anche su telefoni non recentissimi.
- Pubblicazione come semplice pagina web statica, condivisa solo con amici tramite link. Resta comunque vietato riprendere elementi protetti dell'originale: anche in uso privato è la linea più sicura e semplice.

## Scelte del progettista (da controllare)
- Grafica disegnata da zero per il progetto, in stile lo-fi (forme semplici, palette limitata, leggera grana), così non ci sono problemi di diritti.
- Suoni e musica originali o con licenza libera (CC0).
- Partite brevi, circa 1 minuto per livello (320 metri, 5 bivi), da sala giochi.
- Un solo giocatore alla volta, classifica salvata sul dispositivo.

## Approcci considerati
- A. Phaser (2D): scelta iniziale, costruita e funzionante in versione di profilo, poi abbandonata perché l'utente voleva la vista 3D da dietro.
- **D. Three.js (3D low-poly): scelto dall'utente.** Telecamera dietro al gallo, due strade che si aprono ai bivi, modelli fatti di forme semplici. Si rifanno scena, grafica, menu e game over; restano invariati stato, livelli, bivi, boss, salto, classifica e suoni.
- E. Pseudo-3D in Phaser (strada in prospettiva finta): scartato, più laborioso da rendere credibile ai bivi e non vero 3D.
- B. JavaScript puro con canvas: più leggero ma molto più lavoro e più rischio di bug.
- C. Godot esportato per il web: più potente, ma export più pesante e problemi su telefoni vecchi.

## Come funziona il gioco (le parti già decise)
- Il gallo avanza da solo lungo un percorso. Il giocatore sceglie a ogni bivio e schiva gli ostacoli.
- Raccoglie chicchi di mais, che prendono il posto delle barrette.
- Vite: tre uova. Un bivio sbagliato o un ostacolo ne rompe una.
- Fine livello: un cattivo da battere. Proposta: una volpe che ha rapito la gallina.
- Punteggio in stile torneo, classifica salvata sul dispositivo.

## Da definire al costruttore

- Numero esatto e struttura dei livelli, difficoltà e tempo per decidere a ogni bivio.
- Come si "batte" il cattivo finale (scelta giusta, evitare un attacco o altro).
- Grafica: dettagli dello stile lo-fi (palette, tratto, effetti) entro le indicazioni sopra.
- Suoni, sigla e musica originali: come procurarli (creati o con licenza libera).
- Come mostrare la cornice "da gioco in tv" senza richiamare elementi protetti.
