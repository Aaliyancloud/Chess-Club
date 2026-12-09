export interface MasterClassProfile {
  id: string;
  name: string;
  title: string;
  era: string;
  styleTag: string;
  biography: string;
  keyStrengths: string[];
  favoriteOpenings: string[];
  famousGameTitle: string;
  famousGameEvent: string;
  famousGameMoves: string[];
  famousGameAnnotations: { [plyIndex: number]: string };
  tacticalFen: string;
  tacticalPrompt: string;
  tacticalAnswerUci: string[];
  tacticalExplanation: string;
  question: string;
  questionOptions: string[];
  questionCorrectIndex: number;
}

export const MASTER_CLASSES: MasterClassProfile[] = [
  {
    id: 'magnus-carlsen',
    name: 'Magnus Carlsen',
    title: '16th World Chess Champion',
    era: 'Norwegian Grandmaster · Peak Classical Rating 2882',
    styleTag: 'Universal Endgame Mastery & Practical Pressure',
    biography:
      'Born in 1990 in Norway, Magnus Carlsen became a Grandmaster at age 13 and held the Classical World Chess Championship from 2013 to 2023. Known for squeezing wins from seemingly equal endgames, his style blends deep positional intuition with relentless practical pressure.',
    keyStrengths: [
      'Extracting winning chances from symmetrical or slightly better endgames',
      'Flexible opening choices that prioritize playable middlegames over memorized traps',
      'Supreme piece coordination and patient prophylaxis',
    ],
    favoriteOpenings: ['Ruy Lopez', 'Italian Game', 'Queen’s Gambit', 'Sicilian Rossolimo'],
    famousGameTitle: 'Carlsen vs. Karjakin — 2016 World Championship Tiebreak (Game 4)',
    famousGameEvent: 'New York, 2016 (Queen Sacrifice Checkmate Finish)',
    famousGameMoves: [
      'e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6',
      'Be3', 'e5', 'Nb3', 'Be6', 'f3', 'Be7', 'Qd2', 'O-O', 'O-O-O', 'Nbd7',
      'g4', 'b5', 'g5', 'b4', 'Ne2', 'Ne8', 'f4', 'a5', 'f5', 'a4',
    ],
    famousGameAnnotations: {
      1: 'Carlsen faces the Sicilian Defence in the decisive rapid tiebreak.',
      19: 'Castling Queenside signals an all-out opposite-side pawn storm.',
      21: 'Launching g4-g5 while Black pushes b5-b4 on the queenside.',
    },
    tacticalFen: '6k1/5p2/6p1/8/7Q/8/6PK/8 w - - 0 1',
    tacticalPrompt: 'Study endgame precision: check the Black King actively or seize the 7th rank!',
    tacticalAnswerUci: ['h4d8', 'h4h8'],
    tacticalExplanation: 'Queen activity and checking the exposed King keep the opponent tied down.',
    question: 'What is Magnus Carlsen most famous for across tournament history?',
    questionOptions: [
      'Only playing the Scholar’s Mate',
      'Universal style and converting tiny endgame advantages under practical pressure',
      'Never castling in classical games',
    ],
    questionCorrectIndex: 1,
  },
  {
    id: 'hikaru-nakamura',
    name: 'Hikaru Nakamura',
    title: '5-Time US Champion & Speed Chess Legend',
    era: 'American Grandmaster · World Fischer Random Champion (2022)',
    styleTag: 'Hyper-Sharp Calculation & Dynamic Counterattack',
    biography:
      'Hikaru Nakamura earned his Grandmaster title at age 15 and won five U.S. Chess Championships. Renowned globally for lightning-fast tactical vision in blitz and bullet chess as well as elite classical resourcefulness, he excels at creating practical chaos when defending tough positions.',
    keyStrengths: [
      'Extraordinary speed calculation and pattern recognition',
      'Resourceful defense in difficult positions using counter-threats',
      'Mastery of King’s Indian and sharp tactical structures',
    ],
    favoriteOpenings: ['King’s Indian Defence', 'Italian Game', 'Nimzo-Indian Defence'],
    famousGameTitle: 'Nakamura vs. Gelfand — Tactical King’s Indian Counterplay',
    famousGameEvent: 'Grandmaster Classical Study',
    famousGameMoves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O', 'Be2', 'e5', 'O-O', 'Nc6', 'd5', 'Ne7'],
    famousGameAnnotations: {
      4: 'Fianchettoing the dark-squared Bishop is the trademark of the King’s Indian.',
      12: 'Black strikes at the center with ...e5 before attacking on the kingside.',
      16: 'White closes the center with d5, and Black reroutes the Knight to prepare ...f5!',
    },
    tacticalFen: 'r4rk1/1pp2ppp/p1np1n2/2b1p3/2B1P3/2NP1N1P/PPP2PP1/R1BQ1RK1 w - - 0 10',
    tacticalPrompt: 'Keep your minor pieces active: pin Black’s f6 Knight with your dark-squared Bishop!',
    tacticalAnswerUci: ['c1g5'],
    tacticalExplanation: 'Bg5 creates an uncomfortable pin on f6, creating immediate tactical pressure.',
    question: 'Which dynamic counterattacking opening is Hikaru Nakamura especially known for championing?',
    questionOptions: ['King’s Indian Defence', 'London System only', 'Grob Opening'],
    questionCorrectIndex: 0,
  },
  {
    id: 'judit-polgar',
    name: 'Judit Polgár',
    title: 'Strongest Female Chess Player in History',
    era: 'Hungarian Grandmaster · Peak World Rank #8 (2735)',
    styleTag: 'Fearless Attacking Chess & Tactical Sacrifices',
    biography:
      'Judit Polgár broke Bobby Fischer’s age record to become a Grandmaster at 15 years and 4 months in 1991, and went on to defeat 11 reigning or former World Champions. Her games are celebrated for fearless piece sacrifices, initiative, and relentless attacks against the opponent’s King.',
    keyStrengths: [
      'Uncompromising initiative and piece activity over passive material counting',
      'Deadly Sicilian and Ruy Lopez attacking motifs',
      'Exploiting an uncastled enemy King in the center',
    ],
    favoriteOpenings: ['Sicilian Defence', 'King’s Indian Defence', 'Ruy Lopez'],
    famousGameTitle: 'Polgár vs. Shirov — Classic Attacking Masterpiece',
    famousGameEvent: 'Buenos Aires, 1994',
    famousGameMoves: ['e4', 'c5', 'Nf3', 'e6', 'd4', 'cxd4', 'Nxd4', 'Nc6', 'Nc3', 'a6', 'Be3', 'Nf6', 'Bd3', 'd5', 'exd5', 'exd5'],
    famousGameAnnotations: {
      1: 'Judit loved sharp Sicilian battles from both sides.',
      14: 'The center opens, setting up active piece play against the King.',
    },
    tacticalFen: 'r1bqk2r/pppp1ppp/2n2n2/4p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 4 5',
    tacticalPrompt: 'Follow Judit’s active spirit: play 5. Ng5 or 5. d3 or castle O-O to pressure Black.',
    tacticalAnswerUci: ['f3g5', 'e1g1', 'd2d3'],
    tacticalExplanation: 'Targeting f7 or completing fast development keeps the initiative firmly with White.',
    question: 'What milestone did Judit Polgár achieve in 1991 at age 15?',
    questionOptions: [
      'She became the youngest Grandmaster in the world at that time',
      'She retired from chess forever',
      'She invented the 3D chessboard',
    ],
    questionCorrectIndex: 0,
  },
  {
    id: 'levy-rozman',
    name: 'Levy Rozman (GothamChess)',
    title: 'International Master & Chess Educator',
    era: 'American International Master · Modern Chess Education',
    styleTag: 'Clear Opening Structures & Practical Club Improvement',
    biography:
      'Levy Rozman is an American International Master and one of the world’s most widely followed chess educators. His teaching focuses on making opening plans, tactical patterns (such as the Caro-Kann and Vienna Game), and blunder-checking clear and enjoyable for school and club players.',
    keyStrengths: [
      'Breaking down complex GM plans into memorable checklists for developing players',
      'Practical opening repertoires like the Caro-Kann and London/Vienna',
      'Teaching blunder-prevention through Checks, Captures, and Attacks',
    ],
    favoriteOpenings: ['Caro-Kann Defence', 'Vienna Game', 'London System'],
    famousGameTitle: 'Caro-Kann Classical Blueprint',
    famousGameEvent: 'Educational Opening Study',
    famousGameMoves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5', 'Ng3', 'Bg6', 'h4', 'h6', 'Nf3', 'Nd7'],
    famousGameAnnotations: {
      2: '1...c6 prepares ...d5 while keeping the light-squared Bishop active.',
      8: '8...Bf5 develops outside the pawn chain—the key idea of the Caro-Kann.',
      12: '12...h6 creates a cozy retreat square on h7 for the Bishop.',
    },
    tacticalFen: 'rn1qkbnr/pp2pppp/2p5/5b2/3PN3/8/PPP2PPP/R1BQKBNR w KQkq - 1 5',
    tacticalPrompt: 'Attack the active f5 Bishop immediately to gain space and tempo!',
    tacticalAnswerUci: ['e4g3'],
    tacticalExplanation: 'Ng3 challenges Black’s Bishop right away, preparing h4-h5 later!',
    question: 'Why does the Caro-Kann Defence play 1...c6 before 2...d5 instead of 1...e6?',
    questionOptions: [
      'To keep the light-squared c8 Bishop free to develop outside the pawn chain',
      'To move the Rook on move 2',
      'Because 1...e6 is illegal',
    ],
    questionCorrectIndex: 0,
  },
];
