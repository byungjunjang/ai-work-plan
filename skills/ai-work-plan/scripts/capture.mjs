#!/usr/bin/env node
// 결과물 한 개를 PNG 로 찍는다 (이 PC 의 Edge 나 Chrome, 창 없이). 에이전트에게 브라우저 도구가 없을 때 쓴다.
// 사용: node capture.mjs <html·md·txt·csv·json 파일 | http(s) 주소> <저장할.png> [--mask "원래 글자=바꿀 글자"]...
//       --mask 는 원본을 고치지 않고 화면에서만 글자를 바꾼다. 파일에만 쓴다
//       node capture.mjs --selftest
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
// 가릴 글자가 파일에 없으면 가린 줄 알고 내보내게 되므로 실패로 끝낸다
const applyMasks = (text, masks) =>
  masks.reduce((s, [from, to]) => (s.includes(from) ? s.replaceAll(from, () => to) : fail(`가릴 글자를 파일에서 찾지 못했습니다: ${from}. 앞서 찍은 캡처가 있으면 가려지지 않은 그대로입니다`)), text);
const args = process.argv.slice(2);
if (args[0] === '--selftest') {
  const got = applyMasks('김민수 kim@a.com 김민수', [['김민수', '담당자 $& A'], ['kim@a.com', '이메일 가림']]);
  if (got !== '담당자 $& A 이메일 가림 담당자 $& A') fail(`selftest: ${got}`);
  console.log('selftest 통과');
  process.exit(0);
}
const masks = [];
for (let i; (i = args.indexOf('--mask')) >= 0; ) {
  const [, m = ''] = args.splice(i, 2);
  const cut = m.indexOf('=');
  if (cut < 1) fail(`--mask 는 "원래 글자=바꿀 글자" 로 씁니다: ${m}`);
  masks.push([m.slice(0, cut), m.slice(cut + 1)]);
}
const [src, outArg] = args;
if (!src || !outArg) fail('사용법: node capture.mjs <파일 또는 주소> <저장할.png> [--mask "원래 글자=바꿀 글자"]');
const out = resolve(outArg);
const exe = findBrowser();
if (!exe) fail('Edge 나 Chrome 이 없습니다.');

const tmp = mkdtempSync(join(tmpdir(), 'ai-work-plan-cap-'));
let url;
if (/^https?:\/\//.test(src)) {
  if (masks.length) fail('--mask 는 파일에만 쓸 수 있습니다. 웹 화면은 브라우저 도구로 글자를 바꾸고 찍으세요.');
  url = src;
} else {
  const file = resolve(src);
  if (!existsSync(file)) fail(`파일이 없습니다: ${file}`);
  const ext = extname(file).toLowerCase();
  if (['.html', '.htm'].includes(ext)) {
    // 사본을 찍는다. <base> 로 원본 폴더의 이미지·스타일을 그대로 부른다.
    // 헤드리스에서는 "화면에 보임" 신호와 애니메이션 프레임이 안 올 때가 있어서 차트가 빈 칸으로 찍힌다. 신호를 바로 주고 움직임은 끝난 상태로 만든다
    const head = `<base href="${pathToFileURL(file).href}"><script>window.IntersectionObserver=class{constructor(f){this.f=f}observe(target){setTimeout(()=>this.f([{target,isIntersecting:true,intersectionRatio:1}],this))}unobserve(){}disconnect(){}takeRecords(){return[]}};window.requestAnimationFrame=(f)=>setTimeout(()=>f(performance.now()),16);window.cancelAnimationFrame=clearTimeout</script><style>*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}</style>`;
    const html = applyMasks(readFileSync(file, 'utf8'), masks);
    const page = join(tmp, 'page.html');
    writeFileSync(page, /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => h + head) : html.replace(/^\s*(<!doctype[^>]*>)?/i, (d) => d + head));
    url = pathToFileURL(page).href;
  } else if (['.md', '.txt', '.csv', '.json'].includes(ext)) {
    // 글 파일은 앞 45줄을 그대로 보여 주는 페이지로 바꿔서 찍는다
    const text = applyMasks(readFileSync(file, 'utf8'), masks).split(/\r?\n/).slice(0, 45).join('\n');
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
