import assert from 'node:assert/strict';
import { RoomManager } from './roomManager';

const rm = new RoomManager();

// 1. Create room: auto-names "<Username>'s room" and generates 6-char mixed alphanumeric code
const room = rm.createRoom({
  playerId: 'host-1',
  socketId: 'sock-host',
  username: 'Aarush0121l',
  avatar: 'avatar-1',
  preferredColor: 'rainbow',
  preferredShape: 'crown',
  preferredTheme: 'royal-classic',
  isLocked: false,
  cutSound: { name: 'host-cut.mp3', dataUrl: 'data:audio/mp3;base64,AAAA' },
});

assert.equal(room.name, "Aarush0121l's room");
assert.equal(room.code.length, 6);
assert.match(room.code, /[A-Z]/, 'Code must contain letters');
assert.match(room.code, /[0-9]/, 'Code must contain digits');

// 2. Cannot start online match with 1 player
const startFail = rm.startGame('sock-host');
assert.equal(startFail.ok, false);

// 3. Lock room -> tap join fails with LOCKED_CODE_REQUIRED; code join succeeds
const lockRes = rm.toggleLock('sock-host');
assert.equal(lockRes.ok, true);
assert.equal(room.isLocked, true);

const tapBlocked = rm.joinRoom({
  code: room.code,
  viaTap: true,
  playerId: 'p2',
  socketId: 'sock-p2',
  username: 'PlayerTwo',
  avatar: 'avatar-2',
  preferredColor: 'rainbow', // same color as host
  preferredShape: 'gem',
  cutSound: null,
});
assert.equal(tapBlocked.ok, false);
if (!tapBlocked.ok) assert.equal(tapBlocked.code, 'LOCKED_CODE_REQUIRED');

// Unlock or join with exact code
const codeJoinOk = rm.joinRoom({
  code: room.code,
  enteredCode: room.code,
  viaTap: false,
  playerId: 'p2',
  socketId: 'sock-p2',
  username: 'PlayerTwo',
  avatar: 'avatar-2',
  preferredColor: 'rainbow', // conflicts with host -> auto-reassigned!
  preferredShape: 'gem',
  cutSound: null,
});
assert.equal(codeJoinOk.ok, true);
assert.equal(room.players.length, 2);
assert.notEqual(
  room.players[1].color,
  room.players[0].color,
  'Player 2 cannot keep a color already taken by host'
);

// 4. Attempting to pick host's color is rejected
const dupColorRes = rm.updateCustomization('sock-p2', { color: 'rainbow' });
assert.equal(dupColorRes.ok, false);

// 5. Picking a free new distinct color succeeds, and removed neon colors are rejected
const removedNeonRes = rm.updateCustomization('sock-p2', { color: 'neon-blue' as any });
assert.equal(removedNeonRes.ok, false);
const freeColorRes = rm.updateCustomization('sock-p2', { color: 'arctic-mint' });
assert.equal(freeColorRes.ok, true);
assert.equal(room.players[1].color, 'arctic-mint');

// 6. Start game with 2 players maps to opposite seats [0, 2]
const startOk = rm.startGame('sock-host');
assert.equal(startOk.ok, true);
assert.equal(room.status, 'playing');
assert.deepEqual(
  room.players.map((p) => p.seat),
  [0, 2]
);

// 7. Verify cut sounds preserved per player
assert.equal(room.players[0].hasCustomCutSound, true);
assert.equal(room.players[1].hasCustomCutSound, false);

// 8. Verify rollDice & moveToken player/seat/roomCode validation + auto-pass/move progression
const badRoll = rm.rollDice('sock-p2'); // Seat 0 (host) goes first
assert.equal(badRoll.ok, false);

const mismatchRoll = rm.rollDice('sock-host', { roomCode: 'WRONG1', playerId: 'host-1', seatIndex: 0 });
assert.equal(mismatchRoll.ok, false);

// Loop rolls until host gets a 6 so we verify moveToken works cleanly
let movedOne = false;
for (let i = 0; i < 60 && !movedOne; i++) {
  const curSeat = room.game!.currentTurnSeat;
  const activeSock = curSeat === 0 ? 'sock-host' : 'sock-p2';
  const activeId = curSeat === 0 ? 'host-1' : 'p2';
  const rollRes = rm.rollDice(activeSock, { roomCode: room.code, playerId: activeId, seatIndex: curSeat });
  assert.equal(rollRes.ok, true);
  if (rollRes.ok) {
    assert.deepEqual(rollRes.result.validTokenIds, rollRes.result.legalTokenIds);
    if (rollRes.result.validTokenIds.length === 0) {
      assert.equal(rollRes.result.autoPassed, true);
      assert.notEqual(room.game!.currentTurnSeat, curSeat);
      assert.equal(room.game!.phase, 'WAIT_ROLL');
    } else {
      assert.equal(rollRes.result.autoPassed, false);
      assert.equal(room.game!.phase, 'WAIT_MOVE');
      const mv = rm.moveToken(activeSock, rollRes.result.validTokenIds[0], {
        roomCode: room.code,
        playerId: activeId,
        seatIndex: curSeat,
      });
      assert.equal(mv.ok, true);
      if (mv.ok) {
        assert.equal(mv.result.toProgress, 0);
        assert.equal(room.game!.phase, 'WAIT_ROLL');
      }
      movedOne = true;
    }
  }
}
assert.equal(movedOne, true, 'Expected at least one valid move within 60 rolls');

console.log('All RoomManager multiplayer assertions passed!');

// 9. Verify JJK avatar sync & mode selector validations (2v2 strictly 4 players, upcoming online-only rejected)
const jjkRoom = rm.createRoom({
  playerId: 'jjk-host',
  socketId: 'sock-jjk-1',
  username: 'Satoru',
  avatar: 'jjk-gojo',
  preferredColor: 'arctic-mint',
  preferredShape: 'crown',
  preferredTheme: 'infinite-void',
  gameMode: 'tag-team-2v2',
});
assert.equal(jjkRoom.players[0].avatar, 'jjk-gojo', 'JJK avatar must sync cleanly');
assert.equal(jjkRoom.gameMode, 'tag-team-2v2');
assert.equal(jjkRoom.theme, 'infinite-void');
assert.equal(rm.listPublicRooms().find((r) => r.code === jjkRoom.code)?.gameMode, 'tag-team-2v2');

// Cannot start 2v2 with only 2 players
rm.joinRoom({
  code: jjkRoom.code,
  viaTap: true,
  playerId: 'jjk-2',
  socketId: 'sock-jjk-2',
  username: 'Sukuna',
  avatar: 'jjk-sukuna',
  preferredColor: 'royal-maroon',
  preferredShape: 'star',
  cutSound: null,
});
assert.equal(rm.startGame('sock-jjk-1').ok, false, '2v2 requires strictly 4 players online');

// All 8 modes including the 4 online-only modes are now playable online!
assert.equal(rm.updateCustomization('sock-jjk-1', { gameMode: 'liars-dice' }).ok, true);
assert.equal(rm.updateCustomization('sock-jjk-1', { gameMode: 'tag-team-2v2' }).ok, true);

// Add 2 more players -> 2v2 starts cleanly!
rm.joinRoom({
  code: jjkRoom.code,
  viaTap: true,
  playerId: 'jjk-3',
  socketId: 'sock-jjk-3',
  username: 'Yuji',
  avatar: 'jjk-yuji',
  preferredColor: 'pink',
  preferredShape: 'pawn',
  cutSound: null,
});
rm.joinRoom({
  code: jjkRoom.code,
  viaTap: true,
  playerId: 'jjk-4',
  socketId: 'sock-jjk-4',
  username: 'Megumi',
  avatar: 'jjk-megumi',
  preferredColor: 'purple',
  preferredShape: 'shield',
  cutSound: null,
});
const teamStart = rm.startGame('sock-jjk-1');
assert.equal(teamStart.ok, true, '2v2 starts cleanly with 4 human players');
assert.equal(jjkRoom.game?.gameMode, 'tag-team-2v2');

// 10. Gamble Mode hidden weights, bet lockout, timeout auto-fill & secret feedback
const gRoom = rm.createRoom({
  playerId: 'g1',
  socketId: 'sock-g1',
  username: 'Hakari',
  avatar: 'jjk-gojo',
  preferredColor: 'chartreuse-lime',
  preferredShape: 'crown',
  preferredTheme: 'shibuya-incident',
  gameMode: 'gamble',
});
rm.joinRoom({
  code: gRoom.code,
  viaTap: true,
  playerId: 'g2',
  socketId: 'sock-g2',
  username: 'Kashimo',
  avatar: 'jjk-naoya',
  preferredColor: 'arctic-mint',
  preferredShape: 'gem',
  cutSound: null,
});
assert.equal(rm.startGame('sock-g1').ok, true);
assert.equal(gRoom.game?.phase, 'WAIT_BET');
assert.ok(gRoom.gambleWeights, 'Server must store hidden Gamble weights on InternalRoom');
assert.equal(rm.rollDice('sock-g1').ok, false, 'Cannot roll before mandatory bets');
// Bet placed -> unlocks WAIT_ROLL
const betRes = rm.placeBet('sock-g2', 4);
assert.equal(betRes.ok, true);
assert.equal(gRoom.game?.phase, 'WAIT_ROLL');
// Ensure weights NEVER appear inside sanitized game state
const safeG = JSON.stringify(gRoom.game);
assert.ok(!safeG.includes('gambleWeights'), 'Hidden weights must NEVER appear in GameState');

// Test timeout auto-fill on WAIT_BET
gRoom.game!.phase = 'WAIT_BET';
gRoom.game!.gambleBets = {};
gRoom.game!.betDeadline = Date.now() - 10;
const autoBet = rm.autoResolveTimeout(gRoom.code);
assert.equal(autoBet?.kind, 'state');
assert.equal(gRoom.game?.phase, 'WAIT_ROLL');
assert.ok(typeof gRoom.game?.gambleBets?.['g2'] === 'number', 'Timeout auto-places random bet');

// 11. Removed neon colors fall back safely on room creation and join
const legacyRoom = rm.createRoom({
  playerId: 'leg-1',
  socketId: 'sock-leg-1',
  username: 'LegacyHost',
  avatar: 'avatar-1',
  preferredColor: 'neon-red' as any,
  preferredShape: 'pawn',
  preferredTheme: 'royal-classic',
});
assert.equal(legacyRoom.players[0].color, 'red', 'Removed neon color on createRoom must fall back to red');
rm.joinRoom({
  code: legacyRoom.code,
  viaTap: true,
  playerId: 'leg-2',
  socketId: 'sock-leg-2',
  username: 'LegacyGuest',
  avatar: 'avatar-2',
  preferredColor: 'neon-pink' as any,
  preferredShape: 'gem',
  cutSound: null,
});
assert.notEqual(legacyRoom.players[1].color, 'neon-pink', 'Removed neon color on joinRoom must be replaced');
assert.notEqual(legacyRoom.players[1].color, legacyRoom.players[0].color, 'Fallback color must stay unique');

console.log('All JJK & multi-mode RoomManager assertions passed!');
