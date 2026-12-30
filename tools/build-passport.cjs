// Run at the repository root. The result works over HTTPS and as one offline file.
const fs = require('node:fs');
const {Script} = require('node:vm');
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const image = (file, type) => 'data:' + type + ';base64,' + fs.readFileSync(file).toString('base64');
const encodePage = file => {
  const page = read(file).replace(/<link[^>]*href="https:\/\/cdn\.jsdelivr\.net[^>]*>/g, '');
  return Buffer.from(page).toString('base64');
};
const attachments = {classic: encodePage('classic.html'), privacy: encodePage('privacy.html')};
const countries = Function(read('policy.js') + ';return countries;')();
const names = new Intl.DisplayNames('ko', {type: 'region'});
const localized = Object.fromEntries(countries.map(([code]) => [code, names.of(code)]));
localized.AU = '호주';
localized.ZA = '남아공';
const template = read('tools/template.html');
const files = Array.from(template.matchAll(/<script src="([^"]+)"><\/script>/g), match => match[1]);
const scripts = files.map(read).join('\n;\n')
  .replace("new Intl.DisplayNames('ko', {type: 'region'})", () => `({of: code => (${JSON.stringify(localized)})[code]})`);
const bundle = `const attachedPages = ${JSON.stringify(attachments)};\n${scripts}`;
new Script(bundle);
const css = read('passport.css').replace('assets/boarding.woff2', () => image('assets/boarding.woff2','font/woff2'));
const licenses = [read('assets/LICENSE.txt'), read('assets/flags-LICENSE.txt')].join('\n');
const output = template
  .replace('<link rel="stylesheet" href="passport.css">', () => `<style>\n/* ${licenses} */\n${css}</style>`)
  .replaceAll('assets/passport.svg', () => image('assets/passport.svg', 'image/svg+xml'))
  .replace(/assets\/\w+\.webp/g, file => image(file,'image/webp'))
  .replace(/(?:<script src="[^"]+"><\/script>\s*)+/, () => `<script>\n${bundle}\n</script>\n`);
if (!output.includes('id="start"') || output.includes('<script src=') || !output.includes('function guess()')) {
  throw new Error('Unexpected template or missing scripts');
}
fs.writeFileSync('index.html', output);
console.log('index.html ·', Buffer.byteLength(output), 'bytes');
