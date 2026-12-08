#!/usr/bin/env node
// work-plan.json, slides.html, slides.pdf 세 파일만 강사의 접수 주소(Apps Script 웹 앱)로 보낸다.
// 사용: node submit.mjs <ai-work-plan-output 폴더> --approve                  (사용자가 슬라이드를 보고 "확인"이라고 답한 뒤)
//       node submit.mjs <ai-work-plan-output 폴더> --to "<접수 주소>|<코드>"
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const MAX_BYTES = 20 * 1024 * 1024; // 파일 합계. instructor/Code.gs 와 같은 값
// process.exit 를 쓰지 않는다. Windows 에서 fetch 직후에 쓰면 Node 가 비정상 종료한다.
const fail = (msg) => {
  throw new Error(msg);
};
process.on('uncaughtException', (e) => {
  console.error('제출 실패: ' + e.message);
  process.exitCode = 1;
});

const args = process.argv.slice(2);
const dir = args[0];
// 검수 기록. 슬라이드를 다시 만들면 이 파일이 슬라이드보다 오래돼서 무효가 된다
// ponytail: 에이전트가 사용자 답 없이 --approve 를 실행하는 것은 못 막는다. 그 규칙은 SKILL.md 에 있다
const approved = join(dir ?? '', '.approved');
if (dir && args.includes('--approve')) {
  if (!existsSync(join(dir, 'slides.html'))) fail(`파일이 없습니다: ${join(dir, 'slides.html')}`);
  writeFileSync(approved, new Date().toISOString());
  console.log('검수 확인을 기록했습니다. 이제 제출할 수 있습니다.');
  process.exit(0); // fetch 전이라 써도 된다
}
const to = args[args.indexOf('--to') + 1];
if (!dir || !args.includes('--to') || !to) fail('사용법: node submit.mjs <폴더> --approve  |  node submit.mjs <폴더> --to "<접수 주소>|<코드>"');

const cut = to.lastIndexOf('|');
const url = to.slice(0, cut).trim();
const code = to.slice(cut + 1).trim();
// 구글 Apps Script 웹 앱 주소로만 보낸다. 다른 주소로는 파일이 나가지 않는다.
if (cut < 0 || !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url) || !code)
  fail('접수 정보 형식이 다릅니다. 강사가 준 한 줄(https://script.google.com/macros/s/…/exec|코드)을 그대로 넣으세요.');

const names = ['work-plan.json', 'slides.html'];
for (const n of names) if (!existsSync(join(dir, n))) fail(`파일이 없습니다: ${join(dir, n)}`);
// PDF 는 Edge 나 Chrome 이 없는 PC 에서는 안 만들어진다. 없으면 두 파일만 보낸다
if (existsSync(join(dir, 'slides.pdf'))) names.push('slides.pdf');
else console.log('주의: slides.pdf 가 없어 HTML 과 JSON 만 보냅니다.');
const jsonTime = statSync(join(dir, 'work-plan.json')).mtimeMs;
for (const n of names.slice(1))
  if (statSync(join(dir, n)).mtimeMs < jsonTime) fail(`${n} 이 work-plan.json 보다 오래됐습니다. build_slides.mjs 를 다시 실행하세요.`);
if (!existsSync(approved) || statSync(approved).mtimeMs < statSync(join(dir, 'slides.html')).mtimeMs)
  fail('검수 확인이 없습니다. 사용자에게 슬라이드를 보여 주고 "확인" 답을 받은 뒤 --approve 를 실행하세요. 슬라이드를 다시 만들면 다시 확인받아야 합니다.');

const bufs = names.map((n) => readFileSync(join(dir, n)));
const size = bufs.reduce((s, b) => s + b.length, 0);
if (size > MAX_BYTES) fail(`파일 합계가 ${(size / 1048576).toFixed(1)} MB 입니다. 20 MB 이하로 줄이세요(캡처 이미지를 줄이거나 빼세요).`);

let meta;
try {
  meta = JSON.parse(bufs[0].toString('utf8').replace(/^﻿/, '')).meta;
} catch (e) {
  fail('work-plan.json 을 읽지 못했습니다: ' + e.message);
}

let text;
try {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      code,
      name: meta.name,
      topic: meta.topic,
      date: meta.date,
      files: names.map((n, i) => ({ name: n, content: bufs[i].toString('base64') })),
    }),
    signal: AbortSignal.timeout(90_000),
  });
  text = await res.text();
} catch (e) {
  fail(`연결하지 못했습니다(${e.cause?.code ?? e.name}). 회사 망이 막았을 수 있습니다. 수집 폴더에 직접 올리는 방법을 쓰세요.`);
}

let out;
try {
  out = JSON.parse(text);
} catch {
  fail('접수 주소가 응답하지 않습니다. 접수가 닫혔거나 주소가 틀렸습니다. 강사에게 확인하세요.');
}
if (!out.ok) fail(out.error ?? '알 수 없는 오류');
console.log(`제출 완료: 폴더 "${out.folder}" 에 ${out.files.join(', ')} 저장`);
if (out.url) console.log(`확인 주소: ${out.url}`);
