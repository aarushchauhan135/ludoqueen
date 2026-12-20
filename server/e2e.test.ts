import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { io } from 'socket.io-client';

const TEST_PORT = 3199;
const URL = `http://127.0.0.1:${TEST_PORT}`;

async function waitForHealth() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${URL}/api/health`);
      if (res.ok) return;
    } catch {
      // Wait for startup
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Server failed to start within timeout');
}

async function main() {
  const tsxCli = path.resolve('node_modules/tsx/dist/cli.mjs');
  const child = spawn(process.execPath, [tsxCli, 'server/index.ts'], {
    env: { ...process.env, PORT: String(TEST_PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    await waitForHealth();

    // Verify HTTP routes serve built frontend, PWA manifest, icon, and extracted default-cut.mp3
    for (const route of [
      '/',
      '/api/health',
      '/manifest.json',
      '/icons/apple-touch-icon.png',
      '/sounds/default-cut.mp3',
      '/sounds/dice-roll.wav',
      '/sounds/token-pop.wav',
      '/sounds/bgm-royal.wav',
    ]) {
      const res = await fetch(`${URL}${route}`);
      assert.equal(res.status, 200, `Expected HTTP 200 on ${route}, got ${res.status}`);
    }

    const c1 = io(URL, { transports: ['websocket'] });
    const c2 = io(URL, { transports: ['websocket'] });

    await Promise.all([
      new Promise<void>((res) => c1.on('connect', () => res())),
      new Promise<void>((res) => c2.on('connect', () => res())),
    ]);

    const created = await new Promise<{ ok: boolean; room: any }>((res) => {
      c1.emit(
        'room:create',
        {
          playerId: 'host-e2e',
          username: 'Aarush0121l',
          avatar: 'avatar-1',
          preferredColor: 'rainbow',
          preferredShape: 'crown',
          preferredTheme: 'royal-classic',
          isLocked: false,
        },
        res
      );
    });
    assert.equal(created.ok, true);
    assert.equal(created.room.name, "Aarush0121l's room");
    assert.equal(created.room.code.length, 6);

    const joined = await new Promise<{ ok: boolean; room: any }>((res) => {
      c2.emit(
        'room:join',
        {
          code: created.room.code,
          viaTap: true,
          playerId: 'guest-e2e',
          username: 'QueenGuest',
          avatar: 'avatar-4',
          preferredColor: 'arctic-mint',
          preferredShape: 'gem',
        },
        res
      );
    });
    assert.equal(joined.ok, true);
    assert.equal(joined.room.players.length, 2);

    // Emoji reaction broadcast check (default + expanded catalog + invalid rejected)
    const emojiPromise = new Promise<any>((res) => c2.once('emoji:reaction', res));
    c1.emit('emoji:send', { emoji: 'revenge' });
    const emojiEv = await emojiPromise;
    assert.equal(emojiEv.emoji, 'revenge');
    assert.equal(emojiEv.senderId, 'host-e2e');

    const expandedEmojiPromise = new Promise<any>((res) => c2.once('emoji:reaction', res));
    c1.emit('emoji:send', { emoji: 'skull' });
    const expandedEmojiEv = await expandedEmojiPromise;
    assert.equal(expandedEmojiEv.emoji, 'skull');
    assert.equal(expandedEmojiEv.senderId, 'host-e2e');

    let badEmojiReceived = false;
    const badListener = () => {
      badEmojiReceived = true;
    };
    c2.once('emoji:reaction', badListener);
    c1.emit('emoji:send', { emoji: 'not-a-real-emoji' });
    await new Promise((r) => setTimeout(r, 80));
    c2.off('emoji:reaction', badListener);
    assert.equal(badEmojiReceived, false, 'Invalid emoji IDs must not be broadcast');

    // Text chat broadcast check
    const chatPromise = new Promise<any>((res) => c1.once('chat:message', res));
    c2.emit('chat:send', { text: 'Hello Royal Court!' });
    const chatMsg = await chatPromise;
    assert.equal(chatMsg.text, 'Hello Royal Court!');

    // Start match & test roll + validTokenIds + auto-pass or move
    const started = await new Promise<{ ok: boolean }>((res) => c1.emit('room:start', res));
    assert.equal(started.ok, true);

    const rolledEventPromise = new Promise<any>((res) => c2.once('game:rolled', res));
    const rolled = await new Promise<{ ok: boolean }>((res) =>
      c1.emit('game:roll', { roomCode: created.room.code, playerId: 'host-e2e', seatIndex: 0 }, res)
    );
    assert.equal(rolled.ok, true);
    const rolledEv = await rolledEventPromise;
    assert.ok(Array.isArray(rolledEv.validTokenIds), 'game:rolled must include validTokenIds');

    if (rolledEv.validTokenIds.length === 0) {
      assert.equal(rolledEv.result.autoPassed, true);
      assert.equal(rolledEv.game.currentTurnSeat, 2, 'Auto-pass must advance turn to guest seat 2');
      // Verify guest can now roll
      const guestRoll = await new Promise<{ ok: boolean }>((res) =>
        c2.emit('game:roll', { roomCode: created.room.code, playerId: 'guest-e2e', seatIndex: 2 }, res)
      );
      assert.equal(guestRoll.ok, true);
    } else {
      const movedPromise = new Promise<any>((res) => c2.once('game:moved', res));
      const moved = await new Promise<{ ok: boolean }>((res) =>
        c1.emit(
          'game:move',
          {
            roomCode: created.room.code,
            playerId: 'host-e2e',
            seatIndex: 0,
            tokenId: rolledEv.validTokenIds[0],
          },
          res
        )
      );
      assert.equal(moved.ok, true);
      const movedEv = await movedPromise;
      assert.equal(movedEv.result.tokenId, rolledEv.validTokenIds[0]);
      assert.equal(movedEv.game.phase, 'WAIT_ROLL');
    }

    // Voice relay fallback & binary voice_chunk broadcast check (must reach c2, not echo back to c1)
    const relayNotice = new Promise<any>((res) => c2.once('voice:relay-enabled', res));
    c1.emit('voice:relay-enable');
    const relayData = await relayNotice;
    assert.equal(relayData.triggeredBy, 'host-e2e');

    let selfEchoed = false;
    c1.once('voice_chunk', () => {
      selfEchoed = true;
    });
    const chunkPromise = new Promise<any>((res) => c2.once('voice_chunk', res));
    const samplePcm = new Int16Array([100, -250, 500, -900]);
    c1.emit('voice_chunk', {
      roomCode: created.room.code,
      sampleRate: 16000,
      pcm: samplePcm.buffer,
    });
    const chunkEv = await chunkPromise;
    assert.equal(chunkEv.senderId, 'host-e2e');
    assert.equal(chunkEv.sampleRate, 16000);
    assert.ok(chunkEv.pcm, 'Expected binary pcm buffer on voice_chunk');
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(selfEchoed, false, 'voice_chunk must not echo back to sender');

    // WebRTC renegotiate relay check
    const renegPromise = new Promise<any>((res) => c1.once('webrtc:renegotiate', res));
    c2.emit('webrtc:renegotiate', { targetSocketId: c1.id });
    const renegEv = await renegPromise;
    assert.equal(renegEv.fromPlayerId, 'guest-e2e');

    // Verify all 4 Online-Only modes create/switch cleanly, sync Gamble bets & feedback privately, and hide Liar's Dice true roll
    await new Promise<any>((res) => c1.emit('room:return-lobby', res));
    for (const mode of ['revenge', 'board-chaos', 'liars-dice', 'gamble']) {
      const sw: any = await new Promise((res) =>
        c1.emit('room:update-customization', { gameMode: mode }, res)
      );
      assert.equal(sw.ok, true, `Host must be able to switch to ${mode}`);
    }
    const gStartEv = new Promise<any>((res) => c1.once('game:started', res));
    await new Promise<any>((res) => c1.emit('room:start', res));
    const gStarted = await gStartEv;
    assert.equal(gStarted.gameMode, 'gamble');
    assert.equal(gStarted.game.phase, 'WAIT_BET');
    assert.ok(!('gambleWeights' in gStarted), 'Hidden gambleWeights must never leak');

    const betSync = new Promise<any>((res) => c1.once('game:state-sync', res));
    const betAck: any = await new Promise((res) => c2.emit('game:place-bet', { guess: 3 }, res));
    assert.equal(betAck.ok, true);
    assert.equal((await betSync).game.phase, 'WAIT_ROLL');

    const fbPromise = new Promise<any>((res) => c2.once('gamble:feedback', res));
    const gRollAck: any = await new Promise((res) => c1.emit('game:roll', {}, res));
    assert.equal(gRollAck.ok, true);
    const fb = await fbPromise;
    assert.ok(fb.kind === 'jackpot' || fb.kind === 'nerf');
    assert.ok(!/\d+%/.test(fb.message), 'Gamble feedback must not reveal odds percentages');

    // Liar's Dice private roll over real sockets
    await new Promise<any>((res) => c1.emit('room:return-lobby', res));
    await new Promise<any>((res) => c1.emit('room:update-customization', { gameMode: 'liars-dice' }, res));
    await new Promise<any>((res) => c1.emit('room:start', res));
    const lRoll1 = new Promise<any>((res) => c1.once('game:rolled', res));
    const lRoll2 = new Promise<any>((res) => c2.once('game:rolled', res));
    await new Promise<any>((res) => c1.emit('game:roll', {}, res));
    const [le1, le2] = await Promise.all([lRoll1, lRoll2]);
    assert.ok(le1.game.diceValue >= 1 && le1.game.diceValue <= 6, 'Roller sees true die');
    assert.equal(le2.game.diceValue, null, 'Opponent receives null (glowing ? die)');
    assert.equal(le2.game.hasSecretRoll, true);

    c1.disconnect();
    c2.disconnect();
    console.log('Full live Socket.io & HTTP asset E2E test passed!');
  } finally {
    child.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
