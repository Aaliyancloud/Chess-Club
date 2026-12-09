import { spawn, ChildProcessWithoutNullStreams } from 'child_process';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import { Chess } from 'chess.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_PATH = path.resolve(__dirname, '../public/stockfish/stockfish-19-lite-single.js');

export interface EngineLine {
  multipv: number;
  depth: number;
  scoreType: 'cp' | 'mate';
  scoreValue: number; // from side-to-move perspective
  whiteCentipawns: number | null; // normalized from White's perspective
  mateIn: number | null; // positive = side to move mates, negative = gets mated
  bestMoveUci: string;
  bestMoveSan: string;
  pvUci: string[];
  pvSan: string[];
}

export interface StockfishAnalysisResult {
  fen: string;
  turn: 'w' | 'b';
  depth: number;
  lines: EngineLine[];
  bestMoveUci: string;
  bestMoveSan: string;
  evaluationLabel: string;
  isCheck: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
}

class StockfishService {
  private queue: Promise<void> = Promise.resolve();

  private convertPvToSan(fen: string, uciMoves: string[]): string[] {
    const chess = new Chess(fen);
    const sanList: string[] = [];
    for (const uci of uciMoves.slice(0, 8)) {
      if (!uci || uci.length < 4) break;
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.length > 4 ? uci[4] : undefined;
      try {
        const move = chess.move({ from, to, promotion });
        if (!move) break;
        sanList.push(move.san);
      } catch {
        break;
      }
    }
    return sanList;
  }

  public analyzePosition(fen: string, depth = 13): Promise<StockfishAnalysisResult> {
    const run = async (): Promise<StockfishAnalysisResult> => {
      const chess = new Chess(fen);
      const turn = chess.turn();

      if (chess.isGameOver()) {
        return {
          fen,
          turn,
          depth: 0,
          lines: [],
          bestMoveUci: '',
          bestMoveSan: '',
          evaluationLabel: chess.isCheckmate()
            ? turn === 'w'
              ? 'Black wins by checkmate'
              : 'White wins by checkmate'
            : 'Draw (game over)',
          isCheck: chess.inCheck(),
          isCheckmate: chess.isCheckmate(),
          isStalemate: chess.isStalemate(),
        };
      }

      return new Promise<StockfishAnalysisResult>((resolve, reject) => {
        const child: ChildProcessWithoutNullStreams = spawn(process.execPath, [ENGINE_PATH], {
          stdio: ['pipe', 'pipe', 'pipe'],
        });

        const rl = readline.createInterface({ input: child.stdout });
        const latestByPv = new Map<number, EngineLine>();
        let settled = false;

        const finish = (err?: Error) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          rl.close();
          try {
            child.kill();
          } catch {
            // ignore
          }
          if (err) {
            reject(err);
            return;
          }

          const lines = Array.from(latestByPv.values()).sort((a, b) => a.multipv - b.multipv);
          const top = lines[0];
          let evalLabel = '0.00 (Equal)';
          if (top) {
            if (top.scoreType === 'mate' && top.mateIn !== null) {
              const whiteMate = turn === 'w' ? top.mateIn : -top.mateIn;
              evalLabel = whiteMate > 0 ? `White mates in ${Math.abs(whiteMate)}` : `Black mates in ${Math.abs(whiteMate)}`;
            } else if (top.whiteCentipawns !== null) {
              const pawns = (top.whiteCentipawns / 100).toFixed(2);
              const prefix = top.whiteCentipawns > 0 ? '+' : '';
              evalLabel = `${prefix}${pawns}`;
            }
          }

          resolve({
            fen,
            turn,
            depth: top?.depth ?? depth,
            lines,
            bestMoveUci: top?.bestMoveUci ?? '',
            bestMoveSan: top?.bestMoveSan ?? '',
            evaluationLabel: evalLabel,
            isCheck: chess.inCheck(),
            isCheckmate: false,
            isStalemate: false,
          });
        };

        const timer = setTimeout(() => {
          finish();
        }, 7500);

        rl.on('line', (line: string) => {
          if (line.startsWith('info ') && line.includes(' pv ') && line.includes(' score ')) {
            const depthMatch = line.match(/\bdepth (\d+)/);
            const multipvMatch = line.match(/\bmultipv (\d+)/);
            const cpMatch = line.match(/\bscore cp (-?\d+)/);
            const mateMatch = line.match(/\bscore mate (-?\d+)/);
            const pvMatch = line.match(/\bpv (.+)$/);

            if (!pvMatch) return;
            const d = depthMatch ? parseInt(depthMatch[1], 10) : 1;
            const mpv = multipvMatch ? parseInt(multipvMatch[1], 10) : 1;
            const pvUci = pvMatch[1].trim().split(/\s+/);
            const pvSan = this.convertPvToSan(fen, pvUci);
            if (pvSan.length === 0) return;

            let scoreType: 'cp' | 'mate' = 'cp';
            let scoreValue = 0;
            let whiteCentipawns: number | null = null;
            let mateIn: number | null = null;

            if (mateMatch) {
              scoreType = 'mate';
              scoreValue = parseInt(mateMatch[1], 10);
              mateIn = scoreValue;
            } else if (cpMatch) {
              scoreType = 'cp';
              scoreValue = parseInt(cpMatch[1], 10);
              whiteCentipawns = turn === 'w' ? scoreValue : -scoreValue;
            }

            latestByPv.set(mpv, {
              multipv: mpv,
              depth: d,
              scoreType,
              scoreValue,
              whiteCentipawns,
              mateIn,
              bestMoveUci: pvUci[0],
              bestMoveSan: pvSan[0],
              pvUci: pvUci.slice(0, 8),
              pvSan,
            });
          } else if (line.startsWith('bestmove ')) {
            finish();
          }
        });

        child.on('error', (err) => finish(err));

        child.stdin.write('uci\n');
        child.stdin.write('setoption name MultiPV value 3\n');
        child.stdin.write('isready\n');
        child.stdin.write(`position fen ${fen}\n`);
        child.stdin.write(`go depth ${Math.min(Math.max(depth, 6), 16)}\n`);
      });
    };

    const next = this.queue.then(run, run);
    this.queue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }
}

export const stockfishService = new StockfishService();
