import { afterEach, expect, it, vi } from 'vitest';
import { GameSocket } from '../src/client/network';

class Socket extends EventTarget {
  static OPEN = 1;
  readyState = 1;
  send = vi.fn();
  close() { this.dispatchEvent(new Event('close')); }
  constructor() {
    super();
    sockets.push(this);
  }
}
const sockets: Socket[] = [];

function setup() {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  vi.stubGlobal('window', Object.assign(new EventTarget(), {setTimeout}));
  vi.stubGlobal('document', Object.assign(new EventTarget(), {hidden: false}));
  vi.stubGlobal('navigator', {onLine: true});
  vi.stubGlobal('location', {protocol:'https:', host:'localhost'});
  vi.stubGlobal('WebSocket', Socket);
  return new GameSocket('ABCDE', {onMessage:vi.fn(), onStatus:vi.fn(), onOpen:vi.fn()});
}
afterEach(() => {
  sockets.length = 0;
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('limits idle pings and keeps active games responsive', () => {
  const client = setup();
  const ws = sockets[0];
  ws.send.mockImplementation(() => ws.dispatchEvent(new MessageEvent('message', {data:'{"type":"PONG"}'})));
  ws.dispatchEvent(new Event('open'));
  ws.dispatchEvent(new MessageEvent('message', {data:'{"type":"STATE","state":{"phase":"lobby"}}'}));
  vi.advanceTimersByTime(49000);
  expect(ws.send).not.toHaveBeenCalled();
  vi.advanceTimersByTime(300000);
  expect(ws.send).toHaveBeenCalledTimes(2);
  ws.dispatchEvent(new MessageEvent('message', {data:JSON.stringify({type:'STATE',state:{phase:'rolling'}})}));
  vi.advanceTimersByTime(60000);
  expect(ws.send).toHaveBeenCalledTimes(5);
  Object.assign(document, {hidden:true});
  document.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(60000);
  expect(ws.send).toHaveBeenCalledTimes(5);
  client.close();
});

it('backs off failed connections and stops offline and after leaving', () => {
  const client = setup();
  sockets[0].close();
  vi.advanceTimersByTime(2025);
  sockets[1].close();
  vi.advanceTimersByTime(4049);
  expect(sockets).toHaveLength(2);
  vi.advanceTimersByTime(1);
  sockets[2].close();
  Object.assign(navigator, {onLine:false});
  window.dispatchEvent(new Event('offline'));
  vi.advanceTimersByTime(60000);
  expect(sockets).toHaveLength(3);
  Object.assign(navigator, {onLine:true});
  window.dispatchEvent(new Event('online'));
  expect(sockets).toHaveLength(4);
  client.close();
  vi.advanceTimersByTime(60000);
  expect(sockets).toHaveLength(4);
});

it('replaces a silent connection and ignores late closes from the old socket', () => {
  const client = setup();
  const old = sockets[0];
  old.dispatchEvent(new Event('open'));
  old.dispatchEvent(new MessageEvent('message', {data:'{"type":"STATE","state":{"phase":"rolling"}}'}));
  vi.advanceTimersByTime(20000 + 12000 + 2025);
  expect(sockets).toHaveLength(2);
  old.close();
  client.send({type:'ROLL_DICE'});
  expect(sockets[1].send).toHaveBeenCalledWith('{"type":"ROLL_DICE"}');
  client.close();
});
