// Real compiled sanitizers and email templates, with no network or real mail.
// Dependency loading changes must not turn security processing into a stub.
import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, join } from 'node:path';

const upstream = resolve('build/upstream');
const require = createRequire(join(upstream, 'package.json'));
require('reflect-metadata');
const server = join(upstream, 'packages/twenty-server/dist');
const unregister = require('tsconfig-paths').register({ baseUrl: server, paths: { 'src/*': ['src/*'] } });
// Match stageDependencies' explicit, locked sharp override. The upstream-only
// development install skips its obsolete native build; the shipped 0.33.5
// sharp/libvips must be used here, not a mock or a host-installed image library.
const requirePayload = createRequire(resolve('vendor/twenty/twenty.cjs'));
const shippedSharpFile = requirePayload.resolve('sharp');
const resolveOriginal = Module._resolveFilename;
Module._resolveFilename = function (name, parent, ...rest) {
  if (name === 'sharp') return shippedSharpFile;
  return resolveOriginal.call(this, name, parent, ...rest);
};
const loaded = name => Object.keys(require.cache).some(path => path.includes(`/node_modules/${name}/`));
try {
  assert.equal(loaded('jsdom'), false);
  const { FileUploadService } = require(join(server, 'src/engine/core-modules/file/file-upload/services/file-upload.service.js'));
  const { SendEmailWorkflowAction } = require(join(server, 'src/modules/mail-sender/workflow-actions/send-email.workflow-action.js'));
  assert.equal(loaded('jsdom'), false, 'Declaring file/mail services must not construct the optional DOM graph.');
  assert.equal(loaded('dompurify'), false);
  const upload = new FileUploadService({}, {});
  const bytes = Buffer.from('unchanged synthetic attachment');
  assert.equal(upload._sanitizeFile({ file: bytes, ext: 'txt', mimeType: 'text/plain' }), bytes);
  assert.equal(loaded('jsdom'), false, 'Ordinary binary files need no DOM.');
  assert.equal(loaded('sharp'), false, 'Declaring uploads must not load the optional image runtime.');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><title>Safe café 海港</title><script>alert(2)</script><a href="javascript:alert(3)">unsafe link</a><circle r="4"/></svg>';
  for (const args of [{ ext: 'svg', mimeType: undefined }, { ext: 'txt', mimeType: 'image/svg+xml' }]) {
    const safe = upload._sanitizeFile({ file: Buffer.from(svg), ...args });
    assert.equal(typeof safe, 'string');
    assert.match(safe, /Safe café 海港/);
    assert.match(safe, /<circle/);
    assert.doesNotMatch(safe, /<script|onload|javascript:/i);
  }
  assert.equal(loaded('jsdom'), true, 'Real SVG sanitization must load the original DOM implementation.');
  assert.equal(loaded('dompurify'), true);
  const sharp = requirePayload('sharp');
  const inputImage = await sharp({ create: { width: 8, height: 4, channels: 3, background: '#ffffff' } }).png().toBuffer();
  const writes = [];
  const images = new FileUploadService({ write: async value => { writes.push(value); } }, {});
  const resized = await images.uploadImage({ file: inputImage, filename: 'synthetic.png', mimeType: 'image/png',
    fileFolder: 'profile-picture', workspaceId: 'synthetic-local-workspace' });
  assert.ok(writes.length > 0);
  assert.equal(writes.length, resized.paths.length);
  for (const write of writes) {
    assert.equal(write.file.readUInt32BE(0), 0x89504e47);
    const metadata = await sharp(write.file).metadata();
    assert.ok(metadata.width > 0 && metadata.height > 0);
    assert.match(write.folder, /^workspace-synthetic-local-workspace\//);
  }
  console.log('PASS compiled image-upload service resizes real PNG bytes with the exact shipped sharp/libvips dependency.');
  const action = new SendEmailWorkflowAction({}, {}, {});
  let sent;
  action.getEmailClient = async () => ({ users: { messages: { send: async value => { sent = value; } } } });
  const result = await action.execute({ connectedAccountId: 'synthetic-not-used', email: 'qa@example.test',
    subject: '<img src="x" onerror="alert(1)">Safe subject', body: '<p>Safe 海港</p><script>alert(2)</script>' });
  assert.deepEqual(result, { result: { success: true } });
  const message = Buffer.from(sent.requestBody.raw, 'base64').toString();
  assert.match(message, /Safe subject/); assert.match(message, /Safe 海港/);
  assert.doesNotMatch(message, /<script|onerror|javascript:/i);
  console.log('PASS compiled optional DOM: no eager load; real SVG and mail sanitization preserve safe Unicode and remove scripts/event handlers. Mail transport is a synthetic capture, not an SMTP acceptance.');
} finally { Module._resolveFilename = resolveOriginal; unregister(); }

const emails = join(upstream, 'packages/twenty-emails/src');
const outfile = join(upstream, 'dopame-email-regression.cjs');
await require('esbuild').build({
  stdin: { contents: `
    import assert from 'node:assert/strict';
    import { render } from '@react-email/render';
    import { PasswordResetLinkEmail, SendInviteLinkEmail } from './index';
    (async () => {
      const resetLink = 'https://example.test/reset/synthetic';
      const reset = await render(PasswordResetLinkEmail({duration:'15 minutes',link:resetLink}));
      assert.ok(reset.includes(resetLink) && reset.includes('15 minutes') && reset.includes('Reset your password'));
      const inviteLink = 'https://example.test/invite/synthetic';
      const invite = await render(SendInviteLinkEmail({link:inviteLink,
        workspace:{name:'Café 海港 <script>unsafe</script>',logo:undefined},
        sender:{email:'qa@example.test',firstName:'QA'},serverUrl:'https://example.test'}));
      assert.ok(invite.includes(inviteLink) && invite.includes('Café 海港') && invite.includes('Accept invite'));
      assert.ok(invite.includes('&lt;script&gt;') && !invite.includes('<script>unsafe'));
      console.log('PASS actual upstream email rendering: password-reset and Unicode invitation content, links and escaping retained; no mail sent.');
    })().catch(error => { console.error(error); process.exitCode=1; });
  `, resolveDir: emails, loader: 'tsx' },
  outfile, bundle: true, packages: 'external', platform: 'node', format: 'cjs', jsx: 'automatic',
  plugins: [{ name: 'email-source-alias', setup(build) {
    build.onResolve({ filter: /^src\// }, args => {
      const base = join(emails, args.path.slice(4));
      const path = [base + '.ts', base + '.tsx', join(base, 'index.ts')].find(existsSync);
      assert.ok(path, `Unresolved actual email source ${args.path}`);
      return { path };
    });
  } }], logLevel: 'warning',
});
execFileSync(process.execPath, [outfile], { stdio: 'inherit' });
const barrel = require('@react-email/components');
for (const symbol of ['Container','Html','Font','Head','Img','Heading','Link','Column','Row','Section']) {
  assert.equal(require(`@react-email/${symbol.toLowerCase()}`)[symbol], barrel[symbol], `Different locked component implementation: ${symbol}`);
}
console.log('PASS narrow email imports are the identical locked implementations re-exported by the original package.');
