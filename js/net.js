/*
 * Peer-to-peer networking with PeerJS (https://peerjs.com).
 *
 * The host's browser registers a short room code on the free public PeerJS
 * broker. Friends connect straight to the host's browser with that code; after
 * that the broker is out of the picture. There is no game server.
 */
(function (root) {
  'use strict';

  const PREFIX = 'dungeons-game-v1-';
  const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

  function makeCode() {
    let s = '';
    for (let i = 0; i < 5; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    return s;
  }

  // Set window.DUNGEONS_PEER_OPTIONS before this file loads to use your own
  // PeerJS server, e.g. { host: 'peer.example.com', port: 443, path: '/' }.
  function peerOptions() {
    return Object.assign({ debug: 0 }, root.DUNGEONS_PEER_OPTIONS || {});
  }

  function available() { return typeof root.Peer === 'function'; }

  // Host a room. handlers: ready(code), join(pid, name), leave(pid), action(pid, a), error(kind, err)
  function host(code, handlers) {
    const conns = {};
    const peer = new root.Peer(PREFIX + code, peerOptions());
    let opened = false;

    peer.on('open', () => { opened = true; handlers.ready(code); });
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id') handlers.error('taken', e);
      else if (!opened) handlers.error('broker', e);
      else handlers.error('other', e);
    });
    peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => { try { peer.reconnect(); } catch (_) {} }, 1500); });

    peer.on('connection', (conn) => {
      let pid = null;
      conn.on('data', (msg) => {
        if (!msg || typeof msg !== 'object') return;
        if (msg.t === 'hello' && typeof msg.clientId === 'string' && msg.clientId.length <= 40) {
          pid = 'c-' + msg.clientId;
          if (conns[pid] && conns[pid] !== conn) { try { conns[pid].close(); } catch (_) {} }
          conns[pid] = conn;
          handlers.join(pid, String(msg.name || '').slice(0, 24));
        } else if (msg.t === 'act' && pid) {
          handlers.action(pid, msg.a || {});
        }
      });
      conn.on('close', () => {
        if (pid && conns[pid] === conn) { delete conns[pid]; handlers.leave(pid); }
      });
      conn.on('error', () => {});
    });

    return {
      code,
      send(pid, msg) { const c = conns[pid]; if (c && c.open) c.send(msg); },
      broadcast(fn) { Object.keys(conns).forEach((pid) => { const c = conns[pid]; if (c.open) c.send(typeof fn === 'function' ? fn(pid) : fn); }); },
      close() { Object.values(conns).forEach((c) => { try { c.close(); } catch (_) {} }); peer.destroy(); }
    };
  }

  // Join a room. handlers: open(), message(msg), closed(), error(kind, err)
  function join(code, hello, handlers) {
    const peer = new root.Peer(peerOptions());
    let conn = null;
    let done = false;
    peer.on('open', () => {
      conn = peer.connect(PREFIX + code.toUpperCase(), { reliable: true, serialization: 'json' });
      conn.on('open', () => { done = true; conn.send(Object.assign({ t: 'hello' }, hello)); handlers.open(); });
      conn.on('data', (msg) => handlers.message(msg));
      conn.on('close', () => handlers.closed());
      conn.on('error', () => {});
    });
    peer.on('error', (e) => {
      if (e.type === 'peer-unavailable') handlers.error('notfound', e);
      else if (!done) handlers.error('broker', e);
      else handlers.error('other', e);
    });
    setTimeout(() => { if (!done) handlers.error('timeout'); }, 15000);
    return {
      send(a) { if (conn && conn.open) conn.send({ t: 'act', a }); },
      close() { try { peer.destroy(); } catch (_) {} }
    };
  }

  root.Net = { host, join, makeCode, available };
})(typeof globalThis !== 'undefined' ? globalThis : this);
