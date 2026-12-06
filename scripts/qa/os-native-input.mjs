// QA only. Old installed managers can expose the page to read-only eval while
// failing app-name input routing. Use the documented desktop input surface and
// the actual window rectangle; never QMP, evdev, DOM writes or hidden RPCs.
import assert from 'node:assert/strict';

export function screenPoint(window, viewport, point, screen) {
  assert.equal(window.hidden, false, 'The application must be visible.');
  assert.ok(!['minimized'].includes(window.state), 'Restore the application before testing.');
  assert.ok(Array.isArray(window.rect) && window.rect.length === 4);
  const [left, top, width, height] = window.rect;
  for (const value of [...window.rect, viewport.width, viewport.height, point.x, point.y, screen.width, screen.height]) {
    assert.ok(Number.isFinite(value), 'Input geometry must be finite.');
  }
  assert.ok(viewport.width > 0 && viewport.height > 0);
  assert.equal(width, viewport.width, 'Refuse scaled or unsettled window geometry.');
  const frame = height - viewport.height;
  assert.ok(frame >= 0 && frame <= 80, 'Unexpected frame/content geometry.');
  assert.ok(point.x >= 0 && point.y >= 0 && point.x < viewport.width && point.y < viewport.height,
    'Target must be inside the visible page.');
  const mapped = { x: left + point.x, y: top + frame + point.y };
  assert.ok(mapped.x >= 0 && mapped.y >= 0 && mapped.x < screen.width && mapped.y < screen.height,
    'Target is outside the actual desktop.');
  return mapped;
}

export function installedInput({ session, web = 'twenty#1', appId = 'twenty' }) {
  assert.ok(session.guest, 'Desktop input is only for the isolated installed-OS QA session.');
  return async events => {
    let matches = (await session.windows()).filter(window => window.app === appId && !window.hidden);
    assert.equal(matches.length, 1, 'Expected one visible installed application window.');
    if (!matches[0].focus) {
      const result = await session.act(matches[0].ref, 'raise');
      assert.notEqual(result?.ok, false, 'The runtime refused to raise the application.');
      matches = (await session.windows()).filter(window => window.app === appId && !window.hidden);
    }
    assert.equal(matches.length, 1);
    assert.equal(matches[0].focus, true, 'Do not send text to another application.');
    let viewport, screen;
    const deadline = Date.now() + 10000;
    do {
      viewport = await session.evaluate(web, '({width:innerWidth,height:innerHeight})');
      screen = await session.evaluate('desktop', '({width:innerWidth,height:innerHeight})');
      // Window and page resize notifications arrive separately. Wait only on
      // observations before dispatch; never retry an already sent input.
      matches = (await session.windows()).filter(window => window.app === appId && !window.hidden);
      assert.equal(matches.length, 1);
      assert.equal(matches[0].focus, true, 'Application focus changed before input.');
      if (matches[0].rect[2] === viewport.width && matches[0].rect[3] >= viewport.height && matches[0].rect[3] - viewport.height <= 80) break;
      if (Date.now() >= deadline) throw new Error('Window and page geometry did not settle; no input sent.');
      await new Promise(resolve => setTimeout(resolve, 200));
    } while (true);
    const mapped = events.map(event => {
      if (event.x === undefined && event.y === undefined) return event;
      return { ...event, ...screenPoint(matches[0], viewport, event, screen) };
    });
    const result = await session.input('desktop', mapped);
    assert.notEqual(result?.ok, false, 'The official runtime refused desktop input.');
    return result;
  };
}
