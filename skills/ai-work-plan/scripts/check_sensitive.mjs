#!/usr/bin/env node
// 제출 전 점검: work-plan.json 과 slides.html 에서 민감 정보 "형식"을 찾는다.
// ponytail: 정규식은 형식만 잡는다. 사람 이름·고객사 이름은 에이전트와 제출자가 직접 읽어서 찾는다.
// 사용: node check_sensitive.mjs <ai-work-plan-output 폴더>
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const PATTERNS = [
  ['주민등록번호', /\d{6}\s*-\s*[1-4]\d{6}/g],
  ['카드번호', /\d{4}[- ]\d{4}[- ]\d{4}[- ]\d{4}/g],
  ['휴대전화', /01[016789][- .]?\d{3,4}[- .]?\d{4}/g],
  ['전화번호', /0(?!1[016789])\d{1,2}[- )]\d{3,4}-\d{4}/g],
  ['이메일', /[\w.+-]+@[\w-]+\.[\w.-]+/g],
  ['금액', /\d[\d,.]*\s*(?:억\s*원?|천만\s*원|백만\s*원|만\s*원|원|달러|USD|KRW)/g],
];

export function scan(text) {
  const found = [];
  const seen = new Set();
  for (const [label, re] of PATTERNS)
    for (const m of text.matchAll(re)) {
      const key = label + m[0];
      if (seen.has(key)) continue;
      seen.add(key);
      const around = text.slice(Math.max(0, m.index - 15), m.index + m[0].length + 15).replace(/\s+/g, ' ');
      found.push({ label, match: m[0], around });
    }
  return found;
}

// 내장 이미지(base64)와 스타일·스크립트·태그는 빼고 글만 본다
const htmlText = (h) =>
  h.replace(/<(style|script)[\s\S]*?<\/\1>/g, ' ').replace(/data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+/g, ' ').replace(/<[^>]+>/g, ' ');

function main() {
  const dir = process.argv[2];
  if (!dir) {
    console.error('사용: node check_sensitive.mjs <ai-work-plan-output 폴더>');
    process.exit(1);
  }
  let total = 0;
  for (const name of ['work-plan.json', 'slides.html']) {
    const file = join(dir, name);
    if (!existsSync(file)) {
      console.error(`파일이 없습니다: ${file}`);
      process.exit(1);
    }
    const raw = readFileSync(file, 'utf8');
    const found = scan(name.endsWith('.html') ? htmlText(raw) : raw);
    total += found.length;
    console.log(`\n[${name}] ${found.length}건`);
    for (const f of found) console.log(` - ${f.label}: "${f.match}"  …${f.around}…`);
  }
  console.log(
    total
      ? `\n형식 점검에서 ${total}건을 찾았습니다. 가릴지 사용자에게 물어보세요.`
      : '\n형식 점검에서 찾은 항목이 없습니다.',
  );
  console.log('사람 이름, 고객사·거래처 이름, 내부 시스템 이름, 미공개 수치는 이 스크립트가 찾지 못합니다. 두 파일을 직접 읽고 확인하세요.');
}

import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) main();
