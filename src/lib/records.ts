export interface ArcadeRecords {
  connect4Wins: number;
  breakoutBestScore: number;
  minesweeperBestTimes: {
    easy: number | null;
    medium: number | null;
    hard: number | null;
  };
  puzzle2048BestScore: number;
  snakeBestScore: number;
  memoryBestMoves: {
    easy: number | null;
    medium: number | null;
    hard: number | null;
  };
  pacmanBestScore: number;
  kartBestRaceSec: number | null;
  kartWins: number;
  escapeBestMeters: number;
  escapeChaptersCleared: number;
}

const STORAGE_KEY = 'mesa_arcade_records_v1';

const DEFAULT_RECORDS: ArcadeRecords = {
  connect4Wins: 0,
  breakoutBestScore: 0,
  minesweeperBestTimes: {
    easy: null,
    medium: null,
    hard: null,
  },
  puzzle2048BestScore: 0,
  snakeBestScore: 0,
  memoryBestMoves: {
    easy: null,
    medium: null,
    hard: null,
  },
  pacmanBestScore: 0,
  kartBestRaceSec: null,
  kartWins: 0,
  escapeBestMeters: 0,
  escapeChaptersCleared: 0,
};

export function loadRecords(): ArcadeRecords {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RECORDS };
    const parsed = JSON.parse(raw);
    return {
      connect4Wins: Number(parsed?.connect4Wins) || 0,
      breakoutBestScore: Number(parsed?.breakoutBestScore) || 0,
      minesweeperBestTimes: {
        easy: parsed?.minesweeperBestTimes?.easy ?? null,
        medium: parsed?.minesweeperBestTimes?.medium ?? null,
        hard: parsed?.minesweeperBestTimes?.hard ?? null,
      },
      puzzle2048BestScore: Number(parsed?.puzzle2048BestScore) || 0,
      snakeBestScore: Number(parsed?.snakeBestScore) || 0,
      memoryBestMoves: {
        easy: parsed?.memoryBestMoves?.easy ?? null,
        medium: parsed?.memoryBestMoves?.medium ?? null,
        hard: parsed?.memoryBestMoves?.hard ?? null,
      },
      pacmanBestScore: Number(parsed?.pacmanBestScore) || 0,
      kartBestRaceSec: parsed?.kartBestRaceSec ?? null,
      kartWins: Number(parsed?.kartWins) || 0,
      escapeBestMeters: Number(parsed?.escapeBestMeters) || 0,
      escapeChaptersCleared: Number(parsed?.escapeChaptersCleared) || 0,
    };
  } catch {
    return { ...DEFAULT_RECORDS };
  }
}

export function saveRecords(next: ArcadeRecords): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}
