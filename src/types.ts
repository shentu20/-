/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum GameId {
  SCHULTE = 'schulte',
  STROOP = 'stroop',
  SPATIAL = 'spatial',
  REACTION = 'reaction',
}

export interface GameMetadata {
  id: GameId;
  title: string;
  subtitle: string;
  description: string;
  category: 'focus' | 'control' | 'memory';
  categoryLabel: string;
  iconName: string; // Refers to Lucide icon name
  scientificBasis: string;
  instructions: string[];
}

export interface GameRecord {
  id: string; // Unique record ID
  gameId: GameId;
  date: string; // ISO String
  score: number;
  timeTakenMs?: number; // for games focused on speed
  accuracy?: number; // percentage (0 - 100)
  levelReached?: number; // for progressive level games
}

export interface BrainStats {
  focusIndex: number; // calculated from Schulte records (0-100)
  controlIndex: number; // calculated from Stroop records (0-100)
  memoryIndex: number; // calculated from Spatial Grid records (0-100)
  reactionIndex: number; // calculated from Reaction records (0-100)
  overallIndex: number; // weighted average of all indices
  totalSessions: number;
  streakDays: number;
}
