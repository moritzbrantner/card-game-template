export const unoPage = {
  title: 'UNO-artig',
  description:
    'Lege Karten passend zu Farbe oder Symbol ab. Wer zuerst keine Karten mehr hat, gewinnt.',
  localMatchLabel: 'Du gegen einen Bot',
  newDealAction: 'Neu geben',
  restartAction: 'Partie neu starten',
  recentMovesTitle: 'Letzte Züge',
  hintPlay:
    'Du bist dran. Lege eine Karte in {color}, eine Karte mit {symbol} oder eine Farbwahlkarte.',
  hintPlayColorOnly:
    'Du bist dran. Lege eine Karte in {color} oder eine Farbwahlkarte.',
  hintDraw: 'Keine deiner Karten passt. Ziehe eine Karte.',
  hintDrawnCard: 'Lege die gerade gezogene Karte oder passe.',
  hintChooseColor: 'Wähle die nächste Farbe.',
  refusedMatch:
    '{card} passt nicht. Du brauchst {color}, {symbol} oder eine Farbwahlkarte.',
  refusedColorOnly:
    '{card} passt nicht. Du brauchst {color} oder eine Farbwahlkarte.',
  refusedDrawFour:
    'Du darfst {card} nur legen, wenn du keine Karte in {color} hast.',
  refusedDrawnCard:
    'Nach dem Ziehen darfst du nur die gerade gezogene Karte legen.',
  resultWon: 'Du hast gewonnen!',
  resultLost: '{winner} hat gewonnen. Karten auf deiner Hand: {count}.',
  symbols: {
    drawTwo: 'Zieh 2',
    reverse: 'Richtungswechsel',
    skip: 'Aussetzen',
  },
  rulesTitle: 'So wird gespielt',
  rules: [
    'Lege pro Zug eine Karte. Sie muss die gleiche Farbe, Zahl oder das gleiche Symbol haben wie die oberste Karte des Ablagestapels.',
    'Passt keine Karte, ziehe eine. Wenn sie passt, darfst du sie sofort legen.',
    'Nach Aussetzen und Richtungswechsel bist du noch einmal dran, weil nur zwei Personen spielen.',
    'Bei Zieh 2 und Zieh 4 zieht der Bot Karten und verliert seinen Zug.',
    'Farbwahlkarten passen immer, und du bestimmst die nächste Farbe. Zieh 4 ist nur erlaubt, wenn du keine Karte in der aktuellen Farbe hast.',
    'UNO wird bei deiner vorletzten Karte automatisch gerufen.',
  ].join('\n'),
  turnLabel: 'Zug',
  activeColorLabel: 'Aktive Farbe',
  tableLabel: 'Spieltisch',
  drawPileLabel: 'Nachziehstapel',
  discardPileLabel: 'Ablagestapel',
  handTitle: 'Deine Hand',
  humanLabel: 'Mensch',
  botLabel: 'Bot',
  cardsLabel: 'Karten',
  colors: {
    blue: 'Blau',
    green: 'Grün',
    red: 'Rot',
    wild: 'Wild',
    yellow: 'Gelb',
  },
  waitingForPlayers: 'Warte auf einen zulaessigen Zug.',
  legalActionsTitle: 'Dein Zug',
  wildChoiceCancel: 'Abbrechen',
};
