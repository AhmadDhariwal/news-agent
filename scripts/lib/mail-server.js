// A tiny mail server for tests. It records emails and never sends anything.
import { createServer } from 'node:net';

/** @param {string} part One MIME part with headers. */
function decodePart(part) {
  const [headers, ...rest] = part.split('\r\n\r\n');
  const body = rest.join('\r\n\r\n');
  if (/transfer-encoding: base64/i.test(headers))
    return Buffer.from(body, 'base64').toString('utf8');
  if (!/transfer-encoding: quoted-printable/i.test(headers)) return body;
  const bytes = body
    .replace(/=\r\n/g, '')
    .replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  return Buffer.from(bytes, 'latin1').toString('utf8');
}

/** @param {string} raw */
function parseMail(raw) {
  const head = raw.slice(0, raw.indexOf('\r\n\r\n')).replace(/\r\n[ \t]+/g, ' ');
  const header = (/** @type {string} */ name) =>
    new RegExp(`^${name}: (.*)$`, 'im').exec(head)?.[1] ?? '';
  const subject = header('Subject')
    .replace(/\?= =\?/g, '?==?')
    .replace(/=\?UTF-8\?([BQ])\?(.*?)\?=/gi, (_, kind, text) =>
      kind.toUpperCase() === 'B'
        ? Buffer.from(text, 'base64').toString('utf8')
        : Buffer.from(
            text
              .replace(/_/g, ' ')
              .replace(
                /=([0-9A-F]{2})/gi,
                (/** @type {string} */ _all, /** @type {string} */ hex) =>
                  String.fromCharCode(parseInt(hex, 16)),
              ),
            'latin1',
          ).toString('utf8'),
    );
  const boundary = /boundary="?([^";\r\n]+)/i.exec(head)?.[1];
  const parts = boundary
    ? raw
        .split(`--${boundary}`)
        .slice(1, -1)
        .map((part) => part.replace(/^\r\n/, ''))
    : [raw];
  const find = (/** @type {string} */ type) =>
    parts.find((part) => new RegExp(`content-type: ${type}`, 'i').test(part));
  return {
    to: header('To'),
    subject,
    html: decodePart(find('text/html') ?? ''),
    text: decodePart(find('text/plain') ?? ''),
  };
}

/**
 * Starts the server on a free local port. Set dropConnection to end the connection without an
 * answer.
 */
export async function startMailServer() {
  const state = {
    mails: /** @type {ReturnType<typeof parseMail>[]} */ ([]),
    dropConnection: false,
    url: '',
    close: () => {},
  };
  const server = createServer((socket) => {
    let buffer = '';
    let inData = false;
    const say = (/** @type {string} */ line) => socket.write(`${line}\r\n`);
    socket.on('error', () => {});
    say('220 test mail server');
    socket.on('data', (chunk) => {
      buffer += chunk.toString('latin1');
      for (;;) {
        const end = buffer.indexOf(inData ? '\r\n.\r\n' : '\r\n');
        if (end < 0) return;
        const text = buffer.slice(0, end);
        buffer = buffer.slice(end + (inData ? 5 : 2));
        if (inData) {
          inData = false;
          state.mails.push(parseMail(text.replace(/\r\n\.\./g, '\r\n.')));
          if (state.dropConnection) {
            socket.destroy();
            return;
          }
          say('250 recorded');
        } else if (/^EHLO/i.test(text)) say('250-test\r\n250 AUTH PLAIN');
        else if (/^AUTH/i.test(text)) say('235 ok');
        else if (/^DATA/i.test(text)) {
          inData = true;
          say('354 go on');
        } else if (/^QUIT/i.test(text)) {
          say('221 bye');
          socket.end();
        } else say('250 ok');
      }
    });
  });
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(undefined));
  });
  // The name under which a container reaches this computer.
  state.url = `smtp://host.docker.internal:${/** @type {import('node:net').AddressInfo} */ (server.address()).port}`;
  state.close = () => server.close();
  return state;
}
