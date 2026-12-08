#!/usr/bin/env node
// 결과물 한 개를 PNG 로 찍는다 (이 PC 의 Edge 나 Chrome, 창 없이). 에이전트에게 브라우저 도구가 없을 때 쓴다.
// 사용: node capture.mjs <html·md·txt·csv·json 파일 | http(s) 주소> <저장할.png>
import { readFileSync, writeFileSync, existsSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { findBrowser } from './build_slides.mjs';

const fail = (msg) => {
  console.error('캡처 실패: ' + msg);
  process.exit(1);
};
const [src, outArg] = process.argv.slice(2);
if (!src || !outArg) fail('사용법: node capture.mjs <파일 또는 주소> <저장할.png>');
const out = resolve(outArg);
const exe = findBrowser();
if (!exe) fail('Edge 나 Chrome 이 없습니다.');

const tmp = mkdtempSync(join(tmpdir(), 'ai-work-plan-cap-'));
let url;
if (/^https?:\/\//.test(src)) url = src;
else {
  const file = resolve(src);
  if (!existsSync(file)) fail(`파일이 없습니다: ${file}`);
  const ext = extname(file).toLowerCase();
  if (['.html', '.htm'].includes(ext)) url = pathToFileURL(file).href;
  else if (['.md', '.txt', '.csv', '.json'].includes(ext)) {
    // 글 파일은 앞 45줄을 그대로 보여 주는 페이지로 바꿔서 찍는다
    const text = readFileSync(file, 'utf8').split(/\r?\n/).slice(0, 45).join('\n');
    const page = join(tmp, 'page.html');
    writeFileSync(page, `<!doctype html><meta charset="utf-8"><body style="margin:36px 44px;background:#fff"><pre style="font:17px/1.6 'Malgun Gothic','Apple SD Gothic Neo',sans-serif;white-space:pre-wrap;word-break:break-all">${text.replace(/[&<]/g, (c) => (c === '&' ? '&amp;' : '&lt;'))}</pre>`);
    url = pathToFileURL(page).href;
  } else fail(`이 형식은 찍지 못합니다: ${ext}. 사용자에게 화면 캡처를 요청하세요.`);
}

mkdirSync(dirname(out), { recursive: true });
rmSync(out, { force: true });
try {
  execFileSync(
    exe,
    ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1280,900', '--virtual-time-budget=5000', `--user-data-dir=${join(tmp, 'profile')}`, `--screenshot=${out}`, url],
    { stdio: 'ignore', timeout: 60_000 },
  );
} catch {
  // 아래 existsSync 로 판정한다
}
try {
  rmSync(tmp, { recursive: true, force: true });
} catch {
  // 브라우저가 아직 파일을 잡고 있으면 임시 폴더는 남긴다
}
if (!existsSync(out)) fail('화면을 찍지 못했습니다. 주소가 열리는지 확인하세요.');
console.log(`캡처 완료: ${out}`);
