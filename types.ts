import { Vector3 } from 'three';

export enum Team {
  HOME = 'HOME',
  AWAY = 'AWAY'
}

export enum GameState {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  GOAL = 'GOAL',
  HALFTIME = 'HALFTIME',
  FREEKICK = 'FREEKICK',
  PENALTY = 'PENALTY',
  CORNER = 'CORNER',
  FOUL = 'FOUL',
  ANIMATION_SHOWCASE = 'ANIMATION_SHOWCASE'
}

export type Platform = 'UNKNOWN' | 'PC' | 'MOBILE';

export interface PlayerData {
  id: number;
  team: Team;
  position: Vector3;
  velocity: Vector3;
  role: 'GK' | 'DEF' | 'MID' | 'FWD';
  // AI specific
  decisionCooldown?: number;
}

export interface MatchStats {
  homeScore: number;
  awayScore: number;
  time: number; // in seconds
  commentary: string;
}

export const FIELD_WIDTH = 60;
export const FIELD_LENGTH = 100;