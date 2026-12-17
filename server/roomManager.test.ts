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

// 5. Picking a free color succeeds
const freeColorRes = rm.updateCustomization('sock-p2', { color: 'neon-blue' });
assert.equal(freeColorRes.ok, true);
assert.equal(room.players[1].color, 'neon-blue');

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

console.log('All RoomManager multiplayer assertions passed!');
