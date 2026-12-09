export interface OpeningVariation {
  name: string;
  moves: string[];
  summary: string;
}

export interface ChessOpening {
  id: string;
  name: string;
  eco: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  side: 'White' | 'Black' | 'Both';
  tagline: string;
  introduction: string;
  moves: string[];
  moveExplanations: string[];
  variations: OpeningVariation[];
  strategicIdeas: string[];
  commonMistakes: string[];
  practiceFen: string;
  practicePrompt: string;
  practiceBestUci: string;
}

export const CHESS_OPENINGS: ChessOpening[] = [
  {
    id: 'italian-game',
    name: 'Italian Game',
    eco: 'C50',
    difficulty: 'Beginner',
    side: 'White',
    tagline: 'Rapid development targeting the vulnerable f7 square.',
    introduction:
      'One of the oldest and clearest classical openings. White develops the King’s Knight and Bishop quickly to control the center and eye Black’s f7 pawn, which is guarded only by the Black King.',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'],
    moveExplanations: [
      'White claims central space and opens lines for the Queen and Bishop.',
      'Black mirrors the central claim and fights for d4.',
      'Develops a Knight with tempo by attacking the e5 pawn.',
      'Black develops the Queen’s Knight and defends e5 cleanly.',
      'The hallmark Italian Bishop move: eyes f7 and prepares castling.',
      'Giuoco Piano ("Quiet Game"): Black develops symmetrically and contests d4.',
    ],
    variations: [
      {
        name: 'Giuoco Piano (c3 & d4)',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4'],
        summary: 'White builds a strong two-pawn center with c3 followed by d4.',
      },
      {
        name: 'Two Knights Defence',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Bc5'],
        summary: 'Black develops the Kingside Knight immediately, inviting sharp play.',
      },
    ],
    strategicIdeas: [
      'Castle early (O-O) to tuck the White King safely away.',
      'Support a central d4 pawn break using c3.',
      'Watch tactical motifs on f7 when Black leaves the King uncastled.',
    ],
    commonMistakes: [
      'Playing premature Qh5 attacks against experienced defenders.',
      'Forgetting to defend e4 before pushing d4.',
    ],
    practiceFen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    practicePrompt: 'You are playing White in the Italian Game. Play the standard solid move that prepares d4 or tuck your King to safety (O-O).',
    practiceBestUci: 'e1g1',
  },
  {
    id: 'sicilian-defence',
    name: 'Sicilian Defence',
    eco: 'B20',
    difficulty: 'Intermediate',
    side: 'Black',
    tagline: 'Black’s most combative asymmetrical response to 1. e4.',
    introduction:
      'Instead of mirroring White with 1...e5, Black immediately fights for the d4 square with a wing pawn. This creates rich, unbalanced battles where both sides play for a win.',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3'],
    moveExplanations: [
      'White opens with the King’s pawn.',
      'The Sicilian! Black fights for d4 asymmetrically and opens the c-file.',
      'White prepares the central d4 advance.',
      'Controls e5 and prepares to develop the c8 Bishop.',
      'White opens the center immediately (Open Sicilian).',
      'Black trades a flank c-pawn for White’s central d-pawn.',
      'White recaptures actively in the center.',
      'Black develops and attacks the e4 pawn.',
      'White defends e4 and develops naturally.',
    ],
    variations: [
      {
        name: 'Najdorf Setup',
        moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
        summary: 'Black prevents Bb5+ and Nb5 while preparing queenside expansion with ...b5.',
      },
      {
        name: 'Alapin Variation',
        moves: ['e4', 'c5', 'c3', 'd5', 'exd5', 'Qxd5'],
        summary: 'White prepares d4 with c3 for a solid positional game.',
      },
    ],
    strategicIdeas: [
      'Use the half-open c-file with your Rook (...Rc8).',
      'Black enjoys a 2-to-1 central pawn majority (d-pawn and e-pawn vs e-pawn).',
      'Watch out for White’s kingside attacks if you delay castling.',
    ],
    commonMistakes: [
      'Ignoring White’s piece activity while grabbing pawns on the queenside.',
      'Allowing Nd5 or Bb5+ tactical checks without preparation.',
    ],
    practiceFen: 'rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2',
    practicePrompt: 'Black to move in the Sicilian Defence. Play the solid Classical/Najdorf move 2...d6 to guard e5 and open your light-squared Bishop.',
    practiceBestUci: 'd7d6',
  },
  {
    id: 'ruy-lopez',
    name: 'Ruy Lopez (Spanish Game)',
    eco: 'C60',
    difficulty: 'Intermediate',
    side: 'White',
    tagline: 'Classical long-term pressure on Black’s center and queenside.',
    introduction:
      'Named after 16th-century Spanish priest Ruy López de Segura, 3. Bb5 puts indirect pressure on Black’s e5 pawn by challenging its defender on c6.',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O'],
    moveExplanations: [
      'Claims the center.',
      'Black stakes an equal claim in the center.',
      'Develops and attacks e5.',
      'Defends e5.',
      'The Ruy Lopez: pins/pressures the defender of e5.',
      'Morphy Defence: asks the Bishop its intentions immediately.',
      'Maintains pressure along the a4-e8 diagonal.',
      'Develops the Kingside Knight and attacks e4.',
      'White castles early; e4 is tactically safe because of Re1 pins!',
    ],
    variations: [
      {
        name: 'Morphy Defence Closed',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'],
        summary: 'The rock-solid main line leading to rich maneuvering battles.',
      },
      {
        name: 'Berlin Defence',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'],
        summary: 'Black counterattacks e4 immediately for a deeply solid endgame.',
      },
    ],
    strategicIdeas: [
      'Route the b1 Knight via d2-f1-g3 toward the kingside.',
      'Prepare c3 and d4 to build a strong pawn center.',
      'Preserve your Spanish light-squared Bishop on the c2-h7 diagonal.',
    ],
    commonMistakes: [
      'Automatically taking Bxc6 on move 4 without reason (helpful only in specific structures).',
      'Falling for the Noah’s Ark Trap where the a4 Bishop gets trapped by ...b5 and ...c4.',
    ],
    practiceFen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
    practicePrompt: 'Play the signature third move of the Ruy Lopez (Spanish Game).',
    practiceBestUci: 'f1b5',
  },
  {
    id: 'queens-gambit',
    name: "Queen's Gambit",
    eco: 'D06',
    difficulty: 'Beginner',
    side: 'White',
    tagline: 'Offer a wing pawn to seize total central control.',
    introduction:
      'One of chess’s great foundational openings. White plays 2. c4 to challenge Black’s d5 pawn from the flank. If Black takes on c4, White easily regains the pawn while dominating the center.',
    moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5'],
    moveExplanations: [
      'Occupies the center and opens the c1 Bishop.',
      'Black firmly stakes out the d5 square.',
      'The Queen’s Gambit: challenges d5 to lure it away from the center.',
      'Queen’s Gambit Declined: Black reinforces d5 solidly.',
      'Increases pressure on d5 and controls e4.',
      'Develops and guards d5.',
      'Pins the f6 Knight, further pressuring the d5 anchor.',
    ],
    variations: [
      {
        name: "Queen's Gambit Declined",
        moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6'],
        summary: 'Black holds the central d5 pawn solidly with e6.',
      },
      {
        name: 'Slav Defence',
        moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6'],
        summary: 'Black supports d5 with c6 while keeping the c8 Bishop free.',
      },
    ],
    strategicIdeas: [
      'Control the c-file and central e4/d5 squares.',
      'Create a minority attack on the queenside with b4-b5 in Carlsbad structures.',
      'Avoid blocking your own c-pawn behind Nc3 before playing c4.',
    ],
    commonMistakes: [
      'If playing Black in Queen’s Gambit Accepted, trying to cling to the c4 pawn with ...b5 (White punishes this with a4!).',
      'Trapping your c8 Bishop inside the pawn chain prematurely.',
    ],
    practiceFen: 'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2',
    practicePrompt: "Play the Queen's Gambit offer as White!",
    practiceBestUci: 'c2c4',
  },
  {
    id: 'kings-indian',
    name: "King's Indian Defence",
    eco: 'E60',
    difficulty: 'Advanced',
    side: 'Black',
    tagline: 'Hypermodern counterattack with a fianchettoed Bishop and kingside storm.',
    introduction:
      'Black allows White to build a broad pawn center early, intending to undermine it later with ...e5 or ...c5 and launch a fierce kingside pawn storm.',
    moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O'],
    moveExplanations: [
      'White claims central space.',
      'Prevents immediate e4 while staying flexible.',
      'White expands on the queenside and center.',
      'Prepares the fianchetto of the dark-squared Bishop.',
      'White prepares e4.',
      'The monster g7 Bishop eyes the entire a1-h8 diagonal.',
      'White builds a classic broad pawn center.',
      'Stops e5 and prepares ...e5.',
      'Develops smoothly.',
      'Black tucks the King away before striking in the center.',
    ],
    variations: [
      {
        name: 'Classical Mar del Plata',
        moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O', 'Be2', 'e5'],
        summary: 'Leads to opposite-wing attacks: White pushes queenside, Black storms kingside with ...f5!',
      },
    ],
    strategicIdeas: [
      'Lock the center with ...e5 and attack on the kingside with ...f5, ...g5, and ...Rf7-g7.',
      'Protect your dark-squared g7 Bishop—it is your star attacking piece.',
    ],
    commonMistakes: [
      'Opening the center before completing kingside development.',
      'Forgetting White’s c4-c5 break on the queenside.',
    ],
    practiceFen: 'rnbqkb1r/pppppp1p/5np1/8/2PP4/2N5/PP2PPPP/R1BQKBNR b KQkq - 1 3',
    practicePrompt: "Complete the fianchetto of Black's dark-squared King's Indian Bishop.",
    practiceBestUci: 'f8g7',
  },
  {
    id: 'french-defence',
    name: 'French Defence',
    eco: 'C00',
    difficulty: 'Intermediate',
    side: 'Black',
    tagline: 'Resilient pawn chains and sharp counterattacks against White’s d4.',
    introduction:
      'After 1. e4 e6 2. d4 d5, Black creates a rock-solid central structure and immediately challenges White’s e4 pawn.',
    moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Bb4'],
    moveExplanations: [
      'White takes central space.',
      'Prepares ...d5 with solid pawn support.',
      'White builds the classic two-pawn center.',
      'Strikes at e4 immediately.',
      'Defends e4 and develops a piece.',
      'Winawer Variation: pins the c3 Knight and puts pressure on e4.',
    ],
    variations: [
      {
        name: 'Advance Variation',
        moves: ['e4', 'e6', 'd4', 'd5', 'e5', 'c5'],
        summary: 'Black immediately attacks the base of White’s pawn chain with ...c5!',
      },
      {
        name: 'Classical Variation',
        moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6'],
        summary: 'Black develops the Knight and keeps tension in the center.',
      },
    ],
    strategicIdeas: [
      'Always attack the base of White’s pawn chain (d4) with ...c5 and ...Nc6.',
      'Seek a good trade or activation for the light-squared c8 Bishop.',
    ],
    commonMistakes: [
      'Leaving the c8 Bishop locked forever behind e6.',
      'Neglecting ...c5 counterplay in the Advance Variation.',
    ],
    practiceFen: 'rnbqkbnr/pppp1ppp/4p3/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2',
    practicePrompt: 'Strike the White center immediately with the hallmark 2nd move of the French Defence.',
    practiceBestUci: 'd7d5',
  },
  {
    id: 'caro-kann',
    name: 'Caro-Kann Defence',
    eco: 'B10',
    difficulty: 'Beginner',
    side: 'Black',
    tagline: 'Solid like the French, but keeps your light-squared Bishop free!',
    introduction:
      'Black plays 1...c6 to support 2...d5 without blocking the c8 Bishop. Favored by positional masters and beginners alike for its sturdy pawn structure.',
    moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5'],
    moveExplanations: [
      'White opens in the center.',
      'Supports ...d5 while leaving the c8-h3 diagonal open.',
      'White claims the d4 square.',
      'Challenges e4 directly.',
      'Defends e4.',
      'Clarifies the center.',
      'White centralizes the Knight.',
      'The Caro-Kann hallmark: Black develops the c8 Bishop OUTSIDE the pawn chain before playing ...e6!',
    ],
    variations: [
      {
        name: 'Advance Variation',
        moves: ['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5'],
        summary: 'Black develops the Bishop to f5 cleanly before closing with ...e6.',
      },
    ],
    strategicIdeas: [
      'Bring your c8 Bishop to f5 or g4 before playing ...e6.',
      'Enjoy a rock-solid endgame pawn structure with very few weaknesses.',
    ],
    commonMistakes: [
      'Playing ...e6 before developing the c8 Bishop (turning into a cramped position).',
      'Forgetting to challenge White’s space advantage with ...c5 later.',
    ],
    practiceFen: 'rnbqkbnr/pp1ppppp/2p5/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2',
    practicePrompt: 'Follow up 1...c6 with the central challenge in the Caro-Kann.',
    practiceBestUci: 'd7d5',
  },
];
