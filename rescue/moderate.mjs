// Run on a trusted server or locally with operator-only database credentials.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openStore } from './lib/store.js';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
if (existsSync('.env')) process.loadEnvFile('.env');
const [, , command = 'list', id] = process.argv;
if (!['list', 'delete', 'restore'].includes(command) || (command !== 'list' && !id)) {
  console.error('npm run moderate -- list | restore <id> | delete <id>');
  process.exitCode = 1;
} else {
  let db;
  try {
    db = await openStore();
    const rows = await db.flagged();
    if (command === 'list') console.log(JSON.stringify(rows, null, 2));
    else if (!rows.some(r => r.id === id)) {
      console.error('현재 검토 목록에 없는 ID입니다.');
      process.exitCode = 1;
    } else {
      await db.moderate(id, command);
      console.log(command === 'restore' ? '복구했습니다.' : '삭제했습니다.');
    }
  } catch {
    console.error('검토 작업을 완료하지 못했습니다. 데이터베이스 설정을 확인하세요.');
    process.exitCode = 1;
  } finally {
    db?.close();
  }
}
