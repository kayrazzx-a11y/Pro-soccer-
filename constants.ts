
export const JOYSTICK_SIZE = 100;
export const PLAYER_SPEED = 10.0; 
export const SPRINT_MULTIPLIER = 1.4;
export const BALL_FRICTION = 0.97;
export const SHOOT_FORCE = 32;
export const PASS_FORCE = 22;
export const AI_SPEED = 7.5;
export const DRIBBLE_DISTANCE = 1.4; 
export const TACKLE_FORCE = 22; // Increased for impact
export const TACKLE_RANGE = 3.5; // Increased hit box

// --- NEW CONSTANTS ---
// AI Behavior
export const AI_PASS_DECISION_TIME = 1.2; // Seconds between decisions
export const AI_SHOOTING_RANGE = 35; // How far from goal AI considers shooting
export const AI_TACKLE_CHANCE = 0.008; // Chance per frame to attempt a tackle
export const AI_PASS_ACCURACY_CONE = Math.PI / 3; // 60 degree cone for passing

// Gameplay Mechanics
export const STEAL_RANGE = 2.0; // Range for the "Press" button to attempt a steal
export const STEAL_CHANCE = 0.4; // Chance to steal successfully when in range