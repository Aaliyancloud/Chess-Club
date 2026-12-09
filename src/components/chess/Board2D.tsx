import React, { useMemo, useState } from 'react';
import { Chess, Square, PieceSymbol, Color } from 'chess.js';
import { ChessPieceSvg } from './ChessPieces';

export interface Board2DProps {
  fen: string;
  orientation?: 'w' | 'b';
  interactive?: boolean;
  allowedColor?: 'w' | 'b' | 'both';
  lastMove?: { from: string; to: string } | null;
  highlightSquares?: string[];
  boardTheme?: 'emerald' | 'walnut' | 'cobalt';
  onMove: (move: { from: string; to: string; promotion?: string }) => boolean | void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const THEMES = {
  cobalt: {
    light: 'bg-[#F0F4FA]',
    dark: 'bg-[#5B7CB3]',
    coordLight: 'text-[#5B7CB3]',
    coordDark: 'text-[#F0F4FA]',
  },
  emerald: {
    light: 'bg-[#EEEED2]',
    dark: 'bg-[#769656]',
    coordLight: 'text-[#769656]',
    coordDark: 'text-[#EEEED2]',
  },
  walnut: {
    light: 'bg-[#F3DEC0]',
    dark: 'bg-[#B58863]',
    coordLight: 'text-[#8C5E3C]',
    coordDark: 'text-[#F3DEC0]',
  },
};

export const Board2D: React.FC<Board2DProps> = ({
  fen,
  orientation = 'w',
  interactive = true,
  allowedColor = 'both',
  lastMove = null,
  highlightSquares = [],
  boardTheme = 'cobalt',
  onMove,
}) => {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const legalMovesForSelected = useMemo(() => {
    if (!selectedSquare) return new Map<Square, { isCapture: boolean; isPromo: boolean }>();
    const moves = chess.moves({ square: selectedSquare, verbose: true });
    const map = new Map<Square, { isCapture: boolean; isPromo: boolean }>();
    for (const m of moves) {
      map.set(m.to, {
        isCapture: Boolean(m.captured || m.flags.includes('e')),
        isPromo: Boolean(m.promotion),
      });
    }
    return map;
  }, [chess, selectedSquare]);

  // Compute captured pieces relative to starting material
  const capturedSummary = useMemo(() => {
    const start: Record<Color, Record<PieceSymbol, number>> = {
      w: { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 },
      b: { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 },
    };
    const current: Record<Color, Record<PieceSymbol, number>> = {
      w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
      b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    };
    const board = chess.board();
    for (const row of board) {
      for (const cell of row) {
        if (cell) {
          current[cell.color][cell.type] += 1;
        }
      }
    }
    const order: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p'];
    const capturedByWhite: PieceSymbol[] = [];
    const capturedByBlack: PieceSymbol[] = [];
    let whiteMat = 0;
    let blackMat = 0;
    for (const t of order) {
      whiteMat += current.w[t] * PIECE_VALUES[t];
      blackMat += current.b[t] * PIECE_VALUES[t];
      const lostB = Math.max(0, start.b[t] - current.b[t]);
      const lostW = Math.max(0, start.w[t] - current.w[t]);
      for (let i = 0; i < lostB; i++) capturedByWhite.push(t);
      for (let i = 0; i < lostW; i++) capturedByBlack.push(t);
    }
    return {
      capturedByWhite,
      capturedByBlack,
      whiteLead: whiteMat - blackMat,
    };
  }, [chess]);

  const orderedRanks = orientation === 'w' ? RANKS : [...RANKS].reverse();
  const orderedFiles = orientation === 'w' ? FILES : [...FILES].reverse();
  const palette = THEMES[boardTheme];

  const canControlPiece = (pieceColor: Color) => {
    if (!interactive) return false;
    if (chess.turn() !== pieceColor) return false;
    if (allowedColor === 'both') return true;
    return allowedColor === pieceColor;
  };

  const handleSquareClick = (sq: Square) => {
    if (!interactive || pendingPromo) return;
    const piece = chess.get(sq);

    if (selectedSquare && legalMovesForSelected.has(sq)) {
      const info = legalMovesForSelected.get(sq)!;
      if (info.isPromo) {
        setPendingPromo({ from: selectedSquare, to: sq });
        return;
      }
      onMove({ from: selectedSquare, to: sq });
      setSelectedSquare(null);
      return;
    }

    if (piece && canControlPiece(piece.color)) {
      setSelectedSquare(sq === selectedSquare ? null : sq);
    } else {
      setSelectedSquare(null);
    }
  };

  const handleDragStart = (e: React.DragEvent, sq: Square) => {
    const piece = chess.get(sq);
    if (!piece || !canControlPiece(piece.color)) {
      e.preventDefault();
      return;
    }
    setSelectedSquare(sq);
    e.dataTransfer.setData('text/plain', sq);
  };

  const handleDrop = (e: React.DragEvent, targetSq: Square) => {
    e.preventDefault();
    const fromSq = (e.dataTransfer.getData('text/plain') as Square) || selectedSquare;
    if (!fromSq || fromSq === targetSq) return;
    const moves = chess.moves({ square: fromSq, verbose: true });
    const match = moves.find((m) => m.to === targetSq);
    if (!match) {
      setSelectedSquare(null);
      return;
    }
    if (match.promotion) {
      setPendingPromo({ from: fromSq, to: targetSq });
      return;
    }
    onMove({ from: fromSq, to: targetSq });
    setSelectedSquare(null);
  };

  const inCheckTurn = chess.inCheck() ? chess.turn() : null;

  const topColor: Color = orientation === 'w' ? 'b' : 'w';
  const bottomColor: Color = orientation === 'w' ? 'w' : 'b';
  const topCaptured = topColor === 'w' ? capturedSummary.capturedByWhite : capturedSummary.capturedByBlack;
  const bottomCaptured = bottomColor === 'w' ? capturedSummary.capturedByWhite : capturedSummary.capturedByBlack;
  const topLead = topColor === 'w' ? capturedSummary.whiteLead : -capturedSummary.whiteLead;
  const bottomLead = bottomColor === 'w' ? capturedSummary.whiteLead : -capturedSummary.whiteLead;

  return (
    <div className="w-full max-w-[540px] mx-auto select-none">
      {/* Top Captured Tray */}
      <div className="flex items-center justify-between min-h-[28px] px-1 mb-1.5 text-xs text-slate-600">
        <div className="flex items-center gap-0.5 flex-wrap">
          {topCaptured.map((t, i) => (
            <div key={i} className="w-4 h-4">
              <ChessPieceSvg type={t} color={topColor === 'w' ? 'b' : 'w'} />
            </div>
          ))}
          {topLead > 0 && (
            <span className="ml-1.5 font-mono font-semibold text-slate-700 tabular-nums">+{topLead}</span>
          )}
        </div>
        {inCheckTurn === topColor && (
          <span className="font-semibold text-rose-600">Check</span>
        )}
      </div>

      {/* 8x8 Board */}
      <div className="relative aspect-square w-full rounded-2xl overflow-hidden shadow-md border-4 border-slate-800/90 bg-slate-800">
        <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
          {orderedRanks.map((rank, rIdx) =>
            orderedFiles.map((file, fIdx) => {
              const sq = `${file}${rank}` as Square;
              const fileNum = FILES.indexOf(file);
              const rankNum = parseInt(rank, 10);
              const isLight = (fileNum + rankNum) % 2 === 1;
              const piece = chess.get(sq);
              const isSelected = selectedSquare === sq;
              const isLast = lastMove?.from === sq || lastMove?.to === sq;
              const isCustomHighlight = highlightSquares.includes(sq);
              const isKingInCheck = inCheckTurn && piece?.type === 'k' && piece.color === inCheckTurn;
              const legalTarget = legalMovesForSelected.get(sq);

              return (
                <button
                  key={sq}
                  type="button"
                  onClick={() => handleSquareClick(sq)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleDrop(e, sq)}
                  aria-label={`Square ${sq}${piece ? ` ${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}` : ''}`}
                  className={`relative flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-colors duration-100 ${
                    isLight ? palette.light : palette.dark
                  }`}
                >
                  {/* Last move / Highlight overlays */}
                  {(isLast || isSelected) && (
                    <span
                      className={`absolute inset-0 pointer-events-none ${
                        isSelected ? 'bg-amber-400/55' : 'bg-amber-300/40'
                      }`}
                    />
                  )}
                  {isCustomHighlight && (
                    <span className="absolute inset-0 pointer-events-none ring-2 ring-inset ring-emerald-500 bg-emerald-400/20" />
                  )}
                  {isKingInCheck && (
                    <span className="absolute inset-0 pointer-events-none bg-rose-500/55" />
                  )}

                  {/* Coordinates */}
                  {fIdx === 0 && (
                    <span
                      className={`absolute top-0.5 left-1 text-[10px] font-mono font-bold leading-none pointer-events-none ${
                        isLight ? palette.coordLight : palette.coordDark
                      }`}
                    >
                      {rank}
                    </span>
                  )}
                  {rIdx === 7 && (
                    <span
                      className={`absolute bottom-0.5 right-1 text-[10px] font-mono font-bold leading-none pointer-events-none ${
                        isLight ? palette.coordLight : palette.coordDark
                      }`}
                    >
                      {file}
                    </span>
                  )}

                  {/* Piece */}
                  {piece && (
                    <div
                      draggable={canControlPiece(piece.color)}
                      onDragStart={(e) => handleDragStart(e, sq)}
                      className={`relative z-10 w-[84%] h-[84%] transition-transform duration-150 ${
                        canControlPiece(piece.color) ? 'cursor-grab active:cursor-grabbing hover:scale-105' : ''
                      }`}
                    >
                      <ChessPieceSvg type={piece.type} color={piece.color} />
                    </div>
                  )}

                  {/* Legal Move Indicator */}
                  {legalTarget && !legalTarget.isCapture && (
                    <span className="relative z-20 w-[28%] h-[28%] rounded-full bg-slate-900/25 pointer-events-none" />
                  )}
                  {legalTarget && legalTarget.isCapture && (
                    <span className="absolute inset-[6%] rounded-full border-[4px] border-slate-900/30 z-20 pointer-events-none" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Pawn Promotion Picker Modal */}
        {pendingPromo && (
          <div className="absolute inset-0 z-30 bg-slate-900/60 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl p-4 shadow-xl border border-slate-200 text-center">
              <p className="text-sm font-bold text-slate-900 mb-3">Promote Pawn To</p>
              <div className="flex items-center gap-2">
                {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((pType) => (
                  <button
                    key={pType}
                    type="button"
                    onClick={() => {
                      onMove({ from: pendingPromo.from, to: pendingPromo.to, promotion: pType });
                      setPendingPromo(null);
                      setSelectedSquare(null);
                    }}
                    className="w-14 h-14 p-2 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50 transition-colors"
                    aria-label={`Promote to ${pType}`}
                  >
                    <ChessPieceSvg type={pType} color={chess.turn()} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Captured Tray */}
      <div className="flex items-center justify-between min-h-[28px] px-1 mt-1.5 text-xs text-slate-600">
        <div className="flex items-center gap-0.5 flex-wrap">
          {bottomCaptured.map((t, i) => (
            <div key={i} className="w-4 h-4">
              <ChessPieceSvg type={t} color={bottomColor === 'w' ? 'b' : 'w'} />
            </div>
          ))}
          {bottomLead > 0 && (
            <span className="ml-1.5 font-mono font-semibold text-slate-700 tabular-nums">+{bottomLead}</span>
          )}
        </div>
        {inCheckTurn === bottomColor && (
          <span className="font-semibold text-rose-600">Check</span>
        )}
      </div>
    </div>
  );
};
