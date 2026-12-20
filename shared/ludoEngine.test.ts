import assert from 'node:assert/strict';
import {
  BOARD_THEMES,
  CULLING_LAWS,
  CULLING_TASKS,
  CURSED_RUNE_TRACK_INDICES,
  DEFAULT_AVATARS,
  DEFAULT_QUICK_EMOJI_IDS,
  EMOJI_REACTIONS,
  GAME_MODES,
  HOME_STRETCH_COORDS,
  JJK_AVATARS,
  OUTER_TRACK_COORDS,
  SAFE_TRACK_INDICES,
  TOKEN_COLORS,
  TOKEN_SHAPES,
  isValidEmojiId,
  isValidTokenColorId,
  normalizeQuickEmojis,
  normalizeTokenColor,
} from './constants';
import {
  applyFreezeTarget,
  applyLawChoice,
  applyMove,
  applyRoll,
  chooseSmartBotFreezeTarget,
  chooseSmartBotLaw,
  chooseSmartBotToken,
  createInitialGameState,
  getControlledOwner,
  getOuterTrackIndex,
  getTokenOuterTrackIndex,
  isPlayerCarryingPartner,
} from './ludoEngine';
import {
  applyDeclareAndMove,
  placeChaosMine,
  resolveBluffCall,
  resolveBluffTimeout,
  resolveSnatch,
  sanitizeGameForRecipient,
  useRevengeCard,
  weightedRollDie,
} from './onlineModes';

// Verify asset catalogs meet exact specification counts
assert.equal(TOKEN_COLORS.length, 17, 'Expected 17 token colors (12 standard + 4 distinct accent + 1 rainbow)');
assert.equal(new Set(TOKEN_COLORS.map((c) => c.id)).size, 17, 'Expected all 17 token color IDs to be unique');
for (const removed of ['neon-red', 'neon-green', 'neon-pink', 'neon-blue']) {
  assert.ok(!TOKEN_COLORS.some((c) => c.id === removed), `Removed neon color ${removed} must not remain`);
  assert.equal(isValidTokenColorId(removed), false, `${removed} must be rejected as invalid`);
  assert.equal(normalizeTokenColor(removed), 'red', `${removed} must fall back safely to red`);
}
for (const added of ['chartreuse-lime', 'royal-maroon', 'arctic-mint', 'periwinkle-lavender']) {
  assert.ok(TOKEN_COLORS.some((c) => c.id === added), `New distinct color ${added} must be present`);
  assert.equal(isValidTokenColorId(added), true, `${added} must be valid`);
  assert.equal(normalizeTokenColor(added), added, `${added} must be preserved`);
}
assert.equal(normalizeTokenColor('__proto__'), 'red', 'Prototype keys must fall back safely');
assert.equal(normalizeTokenColor(undefined), 'red', 'Undefined color must fall back safely');
assert.equal(TOKEN_SHAPES.length, 5, 'Expected 5 token shapes');
assert.equal(BOARD_THEMES.length, 8, 'Expected 8 board themes (5 royal + 3 JJK)');
assert.ok(EMOJI_REACTIONS.length >= 85, `Expected 85+ emoji reactions, got ${EMOJI_REACTIONS.length}`);
assert.equal(new Set(EMOJI_REACTIONS.map((e) => e.id)).size, EMOJI_REACTIONS.length, 'Emoji IDs must be unique');
assert.equal(new Set(EMOJI_REACTIONS.map((e) => e.char)).size, EMOJI_REACTIONS.length, 'Emoji chars must be unique');
assert.deepEqual(DEFAULT_QUICK_EMOJI_IDS, ['laugh', 'cry', 'angry', 'revenge', 'heart']);
assert.equal(isValidEmojiId('skull'), true);
assert.equal(isValidEmojiId('fire'), true);
assert.equal(isValidEmojiId('__proto__'), false);
assert.deepEqual(normalizeQuickEmojis(['skull', 'skull', 'bogus']), ['skull', 'laugh', 'cry', 'angry', 'revenge']);
assert.ok(DEFAULT_AVATARS.length >= 10, 'Expected at least 10 default avatars');
assert.equal(JJK_AVATARS.length, 9, 'Expected 9 JJK character avatars');
assert.equal(GAME_MODES.length, 8, 'Expected 8 game modes registered');
assert.equal(CULLING_TASKS.length, 7, 'Expected 7 Culling tasks');
assert.equal(CULLING_LAWS.length, 12, 'Expected 12 Culling laws');
assert.equal(CURSED_RUNE_TRACK_INDICES.size, 4, 'Expected 4 symmetrical Cursed Rune tiles');
for (const idx of CURSED_RUNE_TRACK_INDICES) {
  assert.ok(!SAFE_TRACK_INDICES.has(idx), `Cursed Rune tile ${idx} must be non-safe`);
}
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
  { id: 'p2', username: 'B', avatar: 'avatar-2', isBot: true, seat: 2, color: 'arctic-mint', shape: 'gem' },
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
  { id: 'p2', username: 'Victim', avatar: 'avatar-2', isBot: false, seat: 2, color: 'periwinkle-lavender', shape: 'star' },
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

// ========================================================
// Reverse Cursed Ludo Tests
// ========================================================
const revState = createInitialGameState(
  'offline',
  'shibuya-incident',
  [
    { id: 'r1', username: 'Gojo', avatar: 'jjk-gojo', isBot: false, seat: 0, color: 'arctic-mint', shape: 'crown' },
    { id: 'r2', username: 'Sukuna', avatar: 'jjk-sukuna', isBot: true, seat: 2, color: 'royal-maroon', shape: 'star' },
  ],
  'reverse-cursed'
);

// Both -6 and +6 release from yard and grant bonus roll
const revR1 = applyRoll(revState, 'r1', -6);
assert.equal(revR1.dice, -6);
assert.equal(revR1.autoPassed, false);
const revM1 = applyMove(revState, 'r1', 0);
assert.equal(revM1.toProgress, 0);
assert.equal(revM1.bonusTurn, true, '-6 exits base and grants bonus roll');

// 3 consecutive ±6s forfeit turn
applyRoll(revState, 'r1', 6);
applyMove(revState, 'r1', 1);
const revForfeit = applyRoll(revState, 'r1', -6);
assert.equal(revForfeit.forfeitedThreeSixes, true, 'Three consecutive ±6s forfeit turn');
assert.equal(revState.currentTurnSeat, 2);

// Move Sukuna out onto track, then test Gojo rolling 0 -> WAIT_FREEZE & bot leader targeting
applyRoll(revState, 'r2', 6);
applyMove(revState, 'r2', 0); // Sukuna on track 26
applyRoll(revState, 'r2', 3); // move forward -> 29
applyMove(revState, 'r2', 0);

// Gojo rolls 0 -> WAIT_FREEZE
const revZero = applyRoll(revState, 'r1', 0);
assert.equal(revState.phase, 'WAIT_FREEZE');
assert.ok((revZero.freezeTargets?.length ?? 0) >= 1);
const freezeBotPick = chooseSmartBotFreezeTarget(revState, 'r1');
assert.ok(freezeBotPick !== null);
applyFreezeTarget(revState, 'r1', freezeBotPick!.playerId, freezeBotPick!.tokenId);
assert.equal(revState.players[1].tokens[0].frozenTurns, 1);
assert.equal(revState.currentTurnSeat, 2);

// Sukuna's frozen token cannot move on Sukuna's turn
const sukunaRoll = applyRoll(revState, 'r2', 4);
assert.equal(sukunaRoll.autoPassed, true, 'Only token on board is frozen -> auto-pass');
assert.equal(revState.players[1].tokens[0].frozenTurns, 0, 'Freeze clears after owner turn passes');

// Test Cursed Toll Shortcut: locked when cutCount === 0, unlocked when cutCount >= 1
revState.players[0].tokens[0].progress = 0;
revState.players[0].tokens[0].reversePos = 0;
revState.players[0].cutCount = 0;
applyRoll(revState, 'r1', -3); // -> -3 (hasShortcutBack = true, track 49)
applyMove(revState, 'r1', 0);
assert.equal(revState.players[0].tokens[0].hasShortcutBack, true);
assert.equal(getTokenOuterTrackIndex(0, revState.players[0].tokens[0]), 49);

revState.currentTurnSeat = 0;
revState.phase = 'WAIT_ROLL';
applyRoll(revState, 'r1', 3); // cutCount === 0 -> cannot shortcut! Walks -3 -> -2 -> -1 -> 0
const noTollMove = applyMove(revState, 'r1', 0);
assert.equal(noTollMove.usedShortcut, false);
assert.equal(revState.players[0].tokens[0].reversePos, 0);

// Now give Gojo a reverse cut on an opponent sitting at track 49 (seat 0 reversePos -3)!
revState.players[1].tokens[1].progress = 23; // seat 2 start 26 + 23 = 49
revState.players[1].tokens[1].reversePos = 23;
revState.currentTurnSeat = 0;
revState.phase = 'WAIT_ROLL';
applyRoll(revState, 'r1', -3); // moves 0 -> -3 (track 49), cuts Sukuna!
const revCutMove = applyMove(revState, 'r1', 0);
assert.equal(revCutMove.isReverseCut, true);
assert.equal(revCutMove.captured.length, 1);
assert.equal(revState.players[0].cutCount, 1);
assert.equal(revCutMove.bonusTurn, true);

// Now Gojo moves +3 from -3 with cutCount === 1 -> TAKES SHORTCUT into home lane (51 -> 52)!
applyRoll(revState, 'r1', 3);
const tollMove = applyMove(revState, 'r1', 0);
assert.equal(tollMove.usedShortcut, true);
assert.equal(revState.players[0].tokens[0].progress, 52);

// Moving backward out of home lane back onto outer track!
revState.currentTurnSeat = 0;
revState.phase = 'WAIT_ROLL';
applyRoll(revState, 'r1', -4); // 52 -> 51 -> 50 -> 49 -> 48
const backHomeOut = applyMove(revState, 'r1', 0);
assert.equal(backHomeOut.toProgress, 48);

// Cursed Rune tile sign flip! Seat 0 track 4 is a rune tile!
revState.players[0].tokens[1].progress = 1;
revState.players[0].tokens[1].reversePos = 1;
revState.currentTurnSeat = 0;
revState.phase = 'WAIT_ROLL';
applyRoll(revState, 'r1', 3); // 1 -> 4 (Cursed Rune!)
const runeMove = applyMove(revState, 'r1', 1);
assert.equal(runeMove.landedRune, true);
assert.equal(revState.players[0].nextRollSignFlip, true);
revState.currentTurnSeat = 0;
revState.phase = 'WAIT_ROLL';
const flippedRoll = applyRoll(revState, 'r1', -5);
assert.equal(flippedRoll.rawDice, -5);
assert.equal(flippedRoll.dice, 5, 'Cursed Rune flips -5 to +5');
assert.equal(revState.players[0].nextRollSignFlip, false);

// ========================================================
// 2v2 Tag-Team Tests
// ========================================================
const teamState = createInitialGameState(
  'online',
  'infinite-void',
  [
    { id: 't0', username: 'A1', avatar: 'jjk-gojo', isBot: false, seat: 0, color: 'red', shape: 'crown' },
    { id: 't1', username: 'B1', avatar: 'jjk-sukuna', isBot: false, seat: 1, color: 'green', shape: 'gem' },
    { id: 't2', username: 'A2', avatar: 'jjk-yuji', isBot: false, seat: 2, color: 'yellow', shape: 'star' },
    { id: 't3', username: 'B2', avatar: 'jjk-megumi', isBot: false, seat: 3, color: 'blue', shape: 'shield' },
  ],
  'tag-team-2v2'
);

// No friendly fire: Seat 0 lands on Seat 2 at track 10
teamState.players[0].tokens[0].progress = 8; // track 8
teamState.players[2].tokens[0].progress = 36; // (26 + 36) % 52 = 10
applyRoll(teamState, 't0', 2);
const ffMove = applyMove(teamState, 't0', 0);
assert.equal(ffMove.captured.length, 0, 'Teammates cannot cut each other');

// Team Blockade: 2 tokens from Team A (t0 + t2) on track 10 block Team B (t1) from passing!
teamState.players[1].tokens[0].progress = 47; // seat 1 start 13 + 47 = 60 % 52 = 8 (2 steps before track 10!)
teamState.currentTurnSeat = 1;
teamState.phase = 'WAIT_ROLL';
const blockedRoll = applyRoll(teamState, 't1', 4); // would pass through track 10!
assert.equal(blockedRoll.autoPassed, true, 'Enemy Team Blockade blocks passing through');

// Partner Carry & 8-home Team Win: finish all 4 of t0's tokens, leave t2 with 1 token at 54
teamState.players[0].tokens.forEach((t) => { t.progress = 56; });
teamState.players[2].tokens.forEach((t, i) => { t.progress = i < 3 ? 56 : 54; });
assert.equal(isPlayerCarryingPartner(teamState, 0), true);
assert.equal(getControlledOwner(teamState, 0)?.id, 't2');
teamState.currentTurnSeat = 0;
teamState.phase = 'WAIT_ROLL';
applyRoll(teamState, 't0', 2);
const carryWin = applyMove(teamState, 't0', 3); // moves teammate t2's token 54 -> 56!
assert.equal(carryWin.tokenOwnerPlayerId, 't2');
assert.equal(carryWin.gameOver, true);
assert.equal(carryWin.winningTeam, 0, 'Team A wins when all 8 combined tokens reach Home');

// ========================================================
// Culling Mode Tests
// ========================================================
const cullState = createInitialGameState(
  'offline',
  'malevolent-shrine',
  [
    { id: 'c1', username: 'Yuji', avatar: 'jjk-yuji', isBot: false, seat: 0, color: 'red', shape: 'pawn' },
    { id: 'c2', username: 'Kenjaku', avatar: 'jjk-kenjaku', isBot: true, seat: 2, color: 'purple', shape: 'shield' },
  ],
  'culling'
);

assert.ok(cullState.players[0].cullingTask, 'Each player starts with a public Culling Task');
assert.ok(cullState.players[1].cullingTask);

// Overdrive (1 -> 6) & Hat Trick task triggers WAIT_LAW_CHOICE
cullState.activeLaws = [
  { id: 'law-overdrive', ruleNumber: 1, enactedByPlayerId: 'c1', enactedByName: 'Yuji', enactedAtRound: 1 },
];
cullState.players[0].cullingTask = {
  id: 'hat-trick',
  title: 'Hat Trick',
  description: 'Roll two 6s',
  progress: 1,
  target: 2,
  completedIds: [],
};
const odRoll = applyRoll(cullState, 'c1', 1); // Overdrive turns 1 -> 6 -> completes Hat Trick!
assert.equal(odRoll.rawDice, 1);
assert.equal(odRoll.dice, 6);
assert.equal(odRoll.overdriveApplied, true);
assert.equal(odRoll.triggeredLawChoice, true);
assert.equal(cullState.phase, 'WAIT_LAW_CHOICE');
assert.ok(cullState.pendingLawChoice?.choices.length === 3);

// Pick a law via smart bot helper & verify it resumes seamlessly
const lawPick = chooseSmartBotLaw(cullState, 'c1');
const lawRes = applyLawChoice(cullState, 'c1', lawPick.lawId, lawPick.secondaryLawId);
assert.ok(lawRes.lawBanner, 'Enacting/repealing a law emits a dramatic banner');
assert.equal(cullState.phase, 'WAIT_MOVE', 'Resumes exact phase after Hat Trick decree');

// Conflict resolution: Ceasefire overrides Bloodshed & No Mercy!
cullState.activeLaws = [
  { id: 'law-bloodshed', ruleNumber: 1, enactedByPlayerId: 'c1', enactedByName: 'Yuji', enactedAtRound: 1 },
  { id: 'law-no-mercy', ruleNumber: 2, enactedByPlayerId: 'c1', enactedByName: 'Yuji', enactedAtRound: 1 },
  { id: 'law-ceasefire', ruleNumber: 3, enactedByPlayerId: 'c2', enactedByName: 'Kenjaku', enactedAtRound: 1, roundsRemaining: 3 },
];
cullState.players[0].tokens[0].progress = 1; // track 1
cullState.players[1].tokens[0].progress = 29; // seat 2 start 26 + 29 = 55 % 52 = 3
cullState.phase = 'WAIT_ROLL';
cullState.currentTurnSeat = 0;
applyRoll(cullState, 'c1', 2); // lands on track 3 where c2 stands
const ceaseMove = applyMove(cullState, 'c1', 0);
assert.equal(ceaseMove.captured.length, 0, 'Ceasefire prevents cuts and overrides Bloodshed');
assert.equal(ceaseMove.bonusRollsAwarded, 0);

// No Mercy disables Star safe tiles (without Ceasefire)
cullState.activeLaws = [
  { id: 'law-no-mercy', ruleNumber: 1, enactedByPlayerId: 'c1', enactedByName: 'Yuji', enactedAtRound: 1 },
  { id: 'law-bloodshed', ruleNumber: 2, enactedByPlayerId: 'c1', enactedByName: 'Yuji', enactedAtRound: 1 },
];
cullState.players[0].tokens[0].progress = 3; // track 3
cullState.players[1].tokens[0].progress = 34; // seat 2 star track 8
cullState.phase = 'WAIT_ROLL';
cullState.currentTurnSeat = 0;
applyRoll(cullState, 'c1', 5); // lands on star tile 8
const mercyCut = applyMove(cullState, 'c1', 0);
assert.equal(mercyCut.captured.length, 1, 'No Mercy allows cutting on Star squares');
assert.equal(mercyCut.bonusRollsAwarded, 2, 'Bloodshed grants 2 bonus rolls on cut');

// Double Pace: dice * 2 (exact roll required for Home)
cullState.activeLaws = [
  { id: 'law-double-pace', ruleNumber: 1, enactedByPlayerId: 'c1', enactedByName: 'Yuji', enactedAtRound: 1 },
];
cullState.players[0].tokens[0].progress = 10;
cullState.phase = 'WAIT_ROLL';
cullState.currentTurnSeat = 0;
applyRoll(cullState, 'c1', 3); // 3 * 2 = 6 steps -> progress 16
const dpMove = applyMove(cullState, 'c1', 0);
assert.equal(dpMove.toProgress, 16, 'Double Pace doubles step count');

// ========================================================
// 4 Online-Only Modes Tests (Revenge, Chaos, Liar's, Gamble)
// ========================================================
// Weighted roll sanity
const heavyRoll = weightedRollDie([0, 0, 0, 0, 0, 100]);
assert.equal(heavyRoll, 6);

// Revenge Mode: Nemesis Mark + Secret Card Privacy + Shield + Sweet Revenge + Snatch
const revg = createInitialGameState(
  'online',
  'malevolent-shrine',
  [
    { id: 'v1', username: 'Killer', avatar: 'jjk-sukuna', isBot: false, seat: 0, color: 'red', shape: 'crown' },
    { id: 'v2', username: 'Victim', avatar: 'jjk-toji', isBot: false, seat: 2, color: 'green', shape: 'shield' },
  ],
  'revenge'
);
revg.players[0].tokens[0].progress = 1; // track 1
revg.players[1].tokens[0].progress = 29; // track 3
applyRoll(revg, 'v1', 2);
applyMove(revg, 'v1', 0); // Killer cuts Victim at track 3!
assert.deepEqual(revg.players[0].tokens[0].revengeMarkFor, ['v2'], 'Killer token gets Nemesis Mark');
assert.equal(revg.players[1].revengeCards?.length, 1, 'Victim secretly draws 1 Revenge Card');
const v1View = sanitizeGameForRecipient(revg, 'v1');
assert.equal(v1View.players[1].revengeCards?.length, 0, 'Opponents cannot see Revenge Card type');
assert.equal(v1View.players[1].revengeCardCount, 1, 'Opponents can see Revenge Card count');

// Test Sweet Revenge cut clears mark, awards bonus roll, deploys 1 free token from base!
revg.players[1].tokens[0].progress = 27; // seat 2 start 26 + 27 = 53 % 52 = 1
revg.currentTurnSeat = 2;
revg.phase = 'WAIT_ROLL';
applyRoll(revg, 'v2', 2); // lands on track 3 where marked Killer token sits!
const sweetMove = applyMove(revg, 'v2', 0);
assert.equal(sweetMove.sweetRevenge, true, 'Cutting marked killer triggers SWEET REVENGE');
assert.equal(sweetMove.bonusTurn, true);
assert.ok(revg.players[1].tokens.some((t) => t.id !== 0 && t.progress === 0), 'Free base exit deployed');

// Test Shield blocks cut even off safe star tiles
revg.players[1].revengeCards = ['shield'];
revg.players[1].revengeCardCount = 1;
revg.currentTurnSeat = 2;
revg.phase = 'WAIT_ROLL';
useRevengeCard(revg, 'v2', 'shield', { ownTokenId: 0 });
assert.equal(revg.players[1].tokens[0].shieldRoundsLeft, 2);
revg.players[0].tokens[0].progress = 1;
revg.currentTurnSeat = 0;
revg.phase = 'WAIT_ROLL';
applyRoll(revg, 'v1', 2);
const shieldBlock = applyMove(revg, 'v1', 0);
assert.equal(shieldBlock.captured.length, 0, 'Shielded token cannot be cut');

// Test Snatch 3s interrupt window
revg.players[1].revengeCards = ['snatch'];
revg.players[1].revengeCardCount = 1;
revg.currentTurnSeat = 0;
revg.phase = 'WAIT_ROLL';
const snRoll = applyRoll(revg, 'v1', 6);
assert.equal(snRoll.snatchOpened, true);
assert.equal(revg.phase, 'WAIT_SNATCH');
const hiddenSnatchView = sanitizeGameForRecipient(revg, 'v1');
assert.equal(hiddenSnatchView.canSelfSnatch, false);
const ownerSnatchView = sanitizeGameForRecipient(revg, 'v2');
assert.equal(ownerSnatchView.canSelfSnatch, true);
const snRes = resolveSnatch(revg, 'v2');
assert.equal(snRes.dice, 6);
assert.equal(revg.currentTurnSeat, 2, 'Snatcher steals the roll');

// Board Chaos: Invisible mine privacy, explosion blast-back, Bounty Crown, Sudden Death
const chaos = createInitialGameState(
  'online',
  'infinite-void',
  [
    { id: 'h1', username: 'Setter', avatar: 'jjk-maki', isBot: false, seat: 0, color: 'periwinkle-lavender', shape: 'star' },
    { id: 'h2', username: 'Runner', avatar: 'jjk-nobara', isBot: false, seat: 2, color: 'chartreuse-lime', shape: 'gem' },
  ],
  'board-chaos'
);
chaos.players[0].tokens[0].progress = 3; // non-safe track 3
placeChaosMine(chaos, 'h1', 3);
assert.equal(chaos.players[0].minesRemaining, 1);
assert.equal(sanitizeGameForRecipient(chaos, 'h1').chaosMines?.length, 1, 'Owner sees own mine');
assert.equal(sanitizeGameForRecipient(chaos, 'h2').chaosMines?.length, 0, 'Opponent cannot see mine');
chaos.players[1].tokens[0].progress = 26; // seat 2 start 26 + 26 = 52 = track 0 (3 steps before track 3)
chaos.currentTurnSeat = 2;
chaos.phase = 'WAIT_ROLL';
applyRoll(chaos, 'h2', 3); // lands on track 3 (Setter's mine!)
const boomMove = applyMove(chaos, 'h2', 0);
assert.equal(boomMove.mineExplosion?.mineOwnerPlayerId, 'h1');
assert.equal(chaos.players[1].tokens[0].progress, 23, 'Blasted back 6 tiles from 29 -> 23');
assert.equal(chaos.chaosMines?.length, 0, 'Mine detonated and removed');

// Sudden Death triggers when any player hits 2 tokens home!
chaos.players[0].tokens[0].progress = 56;
chaos.players[0].tokens[1].progress = 54;
chaos.currentTurnSeat = 0;
chaos.phase = 'WAIT_ROLL';
applyRoll(chaos, 'h1', 2);
const sdMove = applyMove(chaos, 'h1', 1);
assert.equal(sdMove.suddenDeathTriggered, true);
assert.equal(chaos.suddenDeath, true);

// Liar's Dice: secret roll privacy, caught lying, false accusation, uncontested timeout
const liar = createInitialGameState(
  'online',
  'shibuya-incident',
  [
    { id: 'l1', username: 'Bluffer', avatar: 'jjk-kenjaku', isBot: false, seat: 0, color: 'purple', shape: 'crown' },
    { id: 'l2', username: 'Caller', avatar: 'jjk-yuji', isBot: false, seat: 2, color: 'orange', shape: 'pawn' },
  ],
  'liars-dice'
);
const secretRoll = applyRoll(liar, 'l1', 2);
assert.equal(secretRoll.isSecretRoll, true);
assert.equal(liar.phase, 'WAIT_DECLARE');
assert.equal(sanitizeGameForRecipient(liar, 'l1').diceValue, 2, 'Roller sees true die');
assert.equal(sanitizeGameForRecipient(liar, 'l2').diceValue, null, 'Opponent sees hidden ? die');
// Bluffer lies and claims 6 to exit yard!
applyDeclareAndMove(liar, 'l1', 6, 0);
assert.equal(liar.phase, 'WAIT_BLUFF');
const caught = resolveBluffCall(liar, 'l2');
assert.equal(caught.outcome.kind, 'caught-lying');
assert.equal(caught.outcome.trueDice, 2);
assert.equal(caught.cutSoundOwnerId, 'l2', 'Caller custom cut sound plays when catching liar');
assert.equal(liar.players[0].tokens[0].progress, -1, 'Liar token sent back to base');

// False accusation: Bluffer rolls true 6, Caller falsely accuses with NO tokens on track -> skips turn!
liar.currentTurnSeat = 0;
liar.phase = 'WAIT_ROLL';
applyRoll(liar, 'l1', 6);
applyDeclareAndMove(liar, 'l1', 6, 0);
const falseAcc = resolveBluffCall(liar, 'l2');
assert.equal(falseAcc.outcome.kind, 'false-accusation');
assert.equal(liar.players[0].tokens[0].progress, 0, 'Truthful move stands');
assert.equal(liar.players[1].skipNextTurns, 1, 'Accuser with no tokens on track loses next turn');

// Uncontested timeout keeps true roll hidden
liar.currentTurnSeat = 0;
liar.phase = 'WAIT_ROLL';
applyRoll(liar, 'l1', 3);
applyDeclareAndMove(liar, 'l1', 5, 0);
const uncontested = resolveBluffTimeout(liar);
assert.equal(uncontested.outcome.kind, 'uncontested');
assert.equal(uncontested.outcome.trueDice, undefined, 'True die stays secret when uncontested');
assert.equal(liar.players[0].tokens[0].progress, 5, 'Uncontested claim stands');

console.log('All Ludo engine assertions passed!');
