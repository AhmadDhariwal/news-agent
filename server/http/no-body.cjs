// Takes the place of iconv-lite and qs in the program at Cloudflare (alias in web/wrangler.jsonc).
// Express needs them only to read the body of a request. This backend answers GET and HEAD only and
// never reads a body, so about 700 kB of code are left out of every new copy of the program.
// Express reads the address with node:querystring, not with qs. Any use stops with an error
// instead of reading something wrong.
function refuse() {
  throw new Error('This server does not read request bodies');
}

module.exports = {
  decode: refuse,
  encode: refuse,
  encodingExists: refuse,
  getDecoder: refuse,
  getEncoder: refuse,
  parse: refuse,
  stringify: refuse,
};
