import assert from 'node:assert/strict';
import {
  HOME_STRETCH_COORDS,
  OUTER_TRACK_COORDS,
  SAFE_TRACK_INDICES,
  TOKEN_COLORS,
  TOKEN_SHAPES,
  BOARD_THEMES,
  EMOJI_REACTIONS,
  DEFAULT_AVATARS,
} from './constants';
import {
  applyMove,
  applyRoll,
  chooseSmartBotToken,
  createInitialGameState,
  getOuterTrackIndex,
} from './ludoEngine';

// Verify asset catalogs meet exact specification counts
assert.equal(TOKEN_COLORS.length, 17, 'Expected 17 token colors (12 standard + 4 neon + 1 rainbow)');
assert.equal(TOKEN_SHAPES.length, 5, 'Expected 5 token shapes');
assert.equal(BOARD_THEMES.length, 5, 'Expected 5 board themes');
assert.equal(EMOJI_REACTIONS.length, 5, 'Expected 5 emoji reactions');
assert.ok(DEFAULT_AVATARS.length >= 10, 'Expected at least 10 default avatars');
assert.equal(OUTER_TRACK_COORDS.length, 52, 'Outer track must have 52 tiles');
assert.equal(HOME_STRETCH_COORDS[0].length, 5, 'Home stretch must have 5 tiles');

// Verify seat start / home stretch geometry
assert.equal(getOuterTrackIndex(0, 50), 50); // (14,7)
assert.equal(getOuterTrackIndex(1, 50), 11); // (7,0)
assert.equal(getOuterTrackIndex(2, 50), 24); // (0,7)
assert.equal(getOuterTrackIndex(3, 50), 37); // (7,14)

// Test 1: Roll 6 exits yard + grants bonus turn
const state = createInitialGameState('offline', 'royal-classic', [
  { id: 'p1', username: 'A', avatar: 'avatar-1', isBot: false, seat: 0, color: 'red', shape: 'crown' },
  { id: 'p2', username: 'B', avatar: 'avatar-2', isBot: true, seat: 2, color: 'neon-blue', shape: 'gem' },
]);

const r1 = applyRoll(state, 'p1', 3);
assert.equal(r1.autoPassed, true, 'Rolling 3 with all tokens in yard auto-passes');
assert.equal(state.currentTurnSeat, 2);

const r2 = applyRoll(state, 'p2', 6);
assert.equal(r2.autoPassed, false);
assert.deepEqual(r2.legalTokenIds, [0, 1, 2, 3]);
const m2 = applyMove(state, 'p2', 0);
assert.equal(m2.toProgress, 0);
assert.equal(m2.bonusTurn, true, 'Rolling 6 grants bonus turn');
assert.equal(state.currentTurnSeat, 2);

// Test 2: Three consecutive 6s forfeit turn
applyRoll(state, 'p2', 6);
applyMove(state, 'p2', 1); // 2nd 6
const r3 = applyRoll(state, 'p2', 6); // 3rd 6 -> forfeit!
assert.equal(r3.forfeitedThreeSixes, true);
assert.equal(state.currentTurnSeat, 0);

// Test 3: Capture opponent on non-safe tile + bonus turn, and protect on safe star tile
const capState = createInitialGameState('online', 'neon-cyber', [
  { id: 'p1', username: 'Attacker', avatar: 'avatar-1', isBot: false, seat: 0, color: 'rainbow', shape: 'crown' },
  { id: 'p2', username: 'Victim', avatar: 'avatar-2', isBot: false, seat: 2, color: 'neon-pink', shape: 'star' },
]);
// Put p1 at progress 1 (track 1), p2 at track 3 (for p2 seat 2 start=26, progress=29 -> 55%52=3)
capState.players[0].tokens[0].progress = 1;
capState.players[1].tokens[0].progress = 29; // track 3 (non-safe)
// Put p2 token 1 on star track 8 (seat 2 start 26, progress 34 -> 60%52=8)
capState.players[1].tokens[1].progress = 34;

applyRoll(capState, 'p1', 2);
const cutMove = applyMove(capState, 'p1', 0); // lands on progress 3 = track 3
assert.equal(cutMove.captured.length, 1);
assert.equal(cutMove.captured[0].victimPlayerId, 'p2');
assert.equal(capState.players[1].tokens[0].progress, -1, 'Cut token returns to yard');
assert.equal(cutMove.bonusTurn, true, 'Capture grants bonus roll');

// Test safe star square protection
assert.ok(SAFE_TRACK_INDICES.has(8));
applyRoll(capState, 'p1', 5); // progress 3 -> 8 (star tile)
const safeMove = applyMove(capState, 'p1', 0);
assert.equal(safeMove.landedSafe, true);
assert.equal(safeMove.captured.length, 0, 'Safe star square prevents capture');
assert.equal(capState.players[1].tokens[1].progress, 34);

// Test 4: Exact roll to finish (56) and winner ranking
const winState = createInitialGameState('offline', 'royal-classic', [
  { id: 'p1', username: 'Queen', avatar: 'avatar-1', isBot: false, seat: 0, color: 'red', shape: 'crown' },
  { id: 'p2', username: 'Bot', avatar: 'avatar-2', isBot: true, seat: 2, color: 'blue', shape: 'pawn' },
]);
winState.players[0].tokens.forEach((t, i) => {
  t.progress = i < 3 ? 56 : 54;
});
applyRoll(winState, 'p1', 5); // cannot overshoot 56 -> auto-pass
assert.equal(winState.currentTurnSeat, 2);
const botRoll = applyRoll(winState, 'p2', 6);
assert.equal(botRoll.legalTokenIds.length, 4);
const chosen = chooseSmartBotToken(winState, 'p2');
assert.ok(botRoll.legalTokenIds.includes(chosen));
applyMove(winState, 'p2', chosen);
applyRoll(winState, 'p2', 2);
applyMove(winState, 'p2', chosen);

// Now p1 rolls exact 2
applyRoll(winState, 'p1', 2);
const winMove = applyMove(winState, 'p1', 3);
assert.equal(winMove.reachedHome, true);
assert.equal(winMove.gameOver, true);
assert.deepEqual(winState.finishedOrder, ['p1', 'p2']);

console.log('All Ludo engine assertions passed!');
