import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { renderIndex } from './lib/social.js';

const source = new URL('./public/', import.meta.url);
const output = new URL('./dist/', import.meta.url);
const html = readFileSync(new URL('index.html', source), 'utf8');
cpSync(source, output, { recursive: true });
writeFileSync(new URL('index.html', output), renderIndex(html));
