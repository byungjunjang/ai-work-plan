#!/usr/bin/env node
// work-plan.json → slides.html + slides.pdf (파일 하나씩, 외부 자원 없음)
// 사용: node build_slides.mjs <work-plan.json>   |   node build_slides.mjs --selftest
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join, resolve, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const arr = (v) => (Array.isArray(v) ? v : []);
const esc = (s) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// "[추정]" 으로 시작하는 문장은 꼬리표를 붙여 보여 준다
const t = (s) => esc(s).replace(/^\s*\[추정\]\s*/, '<span class="est">추정</span>');
const li = (xs) => arr(xs).map((x) => `<li>${t(x)}</li>`).join('');

export function validate(p) {
  const errors = [];
  const warnings = [];
  const need = (ok, msg) => ok || errors.push(msg);
  const str = (v) => typeof v === 'string' && v.trim() !== '';
  const m = p.meta ?? {}, a = p.agent ?? {}, pl = p.plan ?? {}, n = p.next ?? {};

  for (const k of ['name', 'org', 'topic']) need(str(m[k]), `meta.${k} 가 비어 있습니다`);
  need(/^\d{4}-\d{2}-\d{2}$/.test(m.date ?? ''), 'meta.date 는 YYYY-MM-DD 형식이어야 합니다');
  need(str(p.task?.summary), 'task.summary 가 비어 있습니다');
  need(str(a.purpose), 'agent.purpose 가 비어 있습니다');
  const results = arr(a.results);
  need(results.length >= 1 && results.length <= 6, 'agent.results 는 1~6개여야 합니다');
  results.forEach((r, i) => {
    need(str(r.title), `agent.results[${i}].title 이 비어 있습니다`);
    need(str(r.text) || r.table || str(r.image), `agent.results[${i}] 에 text, table, image 중 하나가 필요합니다`);
    if (!str(r.image)) warnings.push(`agent.results[${i}] 에 캡처가 없습니다 (${r.title})`);
  });
  // 슬라이드 제목. 쓰는 법은 형식 문서의 "슬라이드 제목 쓰는 법"
  const heads = [
    ...['task', 'agent', 'plan', 'thirty_days', 'next'].map((k) => [`headlines.${k}`, p.headlines?.[k]]),
    ...results.map((r, i) => [`agent.results[${i}].headline`, r.headline]),
  ];
  for (const [path, v] of heads) {
    need(str(v), `${path} 가 비어 있습니다 (슬라이드 제목)`);
    if (!str(v)) continue;
    // ponytail: 낱말 목록으로만 본다. 뜻은 못 본다. 걸리면 고치라는 주의만 낸다
    if (/\.(md|csv|json|xlsx?|py|js|html)\b|API|JSON|CSV|AGENTS|스크립트|프롬프트|파이프라인|스킬/i.test(v))
      warnings.push(`${path} 에 개발 용어나 파일명이 있습니다. 업무 언어로 바꾸세요`);
    if (!/니다\.?$/.test(v.trim())) warnings.push(`${path} 는 "~합니다" 로 끝나는 문장으로 쓰세요`);
  }
  need(str(pl.goal), 'plan.goal 이 비어 있습니다');
  const sc = arr(pl.success_criteria).length;
  need(sc >= 2 && sc <= 4, 'plan.success_criteria 는 2~4개여야 합니다');
  need(arr(p.thirty_days).length === 4, 'thirty_days 는 정확히 4개(1주차~4주차)여야 합니다');
  arr(p.thirty_days).forEach((w, i) => need(arr(w.actions).length >= 1, `thirty_days[${i}].actions 가 비어 있습니다`));
  need(str(n.next_step), 'next.next_step 이 비어 있습니다');
  need(arr(n.candidates).length <= 2, 'next.candidates 는 2개 이하여야 합니다');
  arr(n.candidates).forEach((c, i) => {
    for (const k of ['freq_score', 'time_score', 'risk_score'])
      need([1, 2, 3].includes(c[k]), `next.candidates[${i}].${k} 는 1, 2, 3 중 하나여야 합니다`);
  });

  // 긴 문장은 슬라이드에서 넘친다 (결과물 발췌는 300자까지)
  const walk = (v, path) => {
    if (typeof v === 'string') {
      const max = /results\[\d+\]\.text$/.test(path) ? 300 : 60;
      if (v.length > max) warnings.push(`${path} 가 ${v.length}자입니다 (${max}자 이내 권장)`);
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k);
  };
  walk(p, '');
  return { errors, warnings };
}


const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };
const num = (xs) => arr(xs).map((x, i) => `<li><i>${String(i + 1).padStart(2, '0')}</i><span>${t(x)}</span></li>`).join('');

function resultBody(r, baseDir, warnings) {
  let img = '';
  if (r.image) {
    const file = resolve(baseDir, r.image);
    const mime = MIME[extname(file).toLowerCase()];
    if (mime && existsSync(file)) img = `<figure><img alt="${esc(r.title)}" src="data:${mime};base64,${readFileSync(file).toString('base64')}"></figure>`;
    else warnings.push(`이미지를 넣지 못했습니다: ${r.image}`);
  }
  let side = r.text ? `<p class="quote">${t(r.text)}</p>` : '';
  if (r.table) {
    const head = arr(r.table.head).slice(0, 5);
    const rows = arr(r.table.rows).slice(0, 5);
    side += `<table>${head.length ? `<tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>` : ''}${rows
      .map((row) => `<tr>${arr(row).slice(0, 5).map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
      .join('')}</table>`;
  }
  return `<div class="result">${img}${side ? `<div class="r-side">${side}</div>` : ''}</div>`;
}

export function render(p, baseDir) {
  const warnings = [];
  const m = p.meta, k = p.task, a = p.agent, pl = p.plan, n = p.next;
  // ponytail: 강조색이 밝으면 흰 글자가 안 보인다. 대비 검사는 하지 않는다
  const accent = /^#[0-9a-fA-F]{6}$/.test(m.accent ?? '') ? m.accent : '#0B5FFF';
  const cands = arr(n.candidates)
    .map((c) => ({ ...c, score: c.freq_score + c.time_score + (4 - c.risk_score) }))
    .sort((x, y) => y.score - x.score);
  const results = arr(a.results);
  const plain = (xs) => `<ul class="plain">${li(xs)}</ul>`;
  const h = p.headlines;
  const page = (no, label, title, lede, body) =>
    `<header><p class="kick"><b>${no}</b>${label}</p><h2>${t(title)}</h2>${lede ? `<p class="lede">${t(lede)}</p>` : ''}</header><div class="body">${body}</div>`;

  const pages = [
    `<div class="cv-l"><p class="kick">AI WORK PLAN</p><h1>${t(m.topic)}</h1><p class="who"><b>${esc(m.name)}</b>${esc(m.org)}<br>${esc(m.date)}</p></div>
     <div class="cv-r"><h3>목표</h3><p class="goal">${t(pl.goal)}</p><h3>성공 기준</h3><ol class="num">${num(pl.success_criteria)}</ol></div>`,

    page('02', '업무와 병목', h.task, k.summary,
      `<div class="stats"><div><h3>빈도</h3><b>${t(k.frequency ?? '-')}</b></div><div><h3>한 번에 걸리는 시간</h3><b>${t(k.duration ?? '-')}</b></div><div class="grow"><h3>틀렸을 때의 위험</h3><p>${t(k.risk ?? '-')}</p></div></div>
       <div><h3>지금 하는 순서</h3><ol class="flow">${num(k.current_flow)}</ol></div>
       <div class="call"><h3>가장 막히는 지점</h3><p>${t(k.bottleneck ?? '-')}</p></div>`),

    page('03', `내 에이전트${a.name ? ' · ' + esc(a.name) : ''}${a.tool ? ' (' + esc(a.tool) + ')' : ''}`, h.agent, a.purpose,
      `<div class="pipe"><div><h3>입력</h3>${plain(a.inputs)}</div><div class="proc"><h3>처리 단계</h3><ol class="num">${num(a.steps)}</ol></div><div><h3>출력</h3>${plain(a.outputs)}</div></div>
       <div class="row"><div class="rules"><h3>작업 기준</h3>${plain(a.rules)}</div>
       <div class="ba"><div><h3>전</h3><p>${t(a.before ?? '-')}</p></div><div class="after"><h3>후</h3><p>${t(a.after ?? '-')}</p></div></div></div>`),

    ...results.map((r, i) =>
      page('03', `결과물 ${i + 1} / ${results.length} · ${esc(r.title)}`, r.headline, r.source, resultBody(r, baseDir, warnings))),

    page('04', 'AI Work Plan', h.plan, '',
      `<div class="cols"><div><h3>성공 기준</h3><ol class="num big">${num(pl.success_criteria)}</ol></div>
       <div><h3>필요한 자료와 승인</h3><ul class="needs">${arr(pl.needs)
         .map((x) => `<li><em${x.type === '승인' ? ' class="ok"' : ''}>${esc(x.type ?? '')}</em><span>${t(x.item)}<small>${t(x.owner ?? '')}</small></span></li>`)
         .join('')}</ul><h3>사용 도구</h3><p class="chips">${arr(pl.tools).map((x) => `<span>${esc(x)}</span>`).join('')}</p></div></div>`),

    page('05', '30일 실행 계획', h.thirty_days, '',
      `<div class="tl">${arr(p.thirty_days)
        .map((w, i) => `<div class="wk"><b>${esc(w.week ?? `${i + 1}주차`)}</b>${plain(w.actions)}<p class="check"><em>확인</em>${t(w.check ?? '-')}</p></div>`)
        .join('')}</div>`),

    page('06', '요청과 다음 단계', h.next, `다음 단계 · ${n.next_step}`,
      `<div class="cols"><div><h3>요청 사항</h3><ol class="num big">${num(n.asks)}</ol></div>
       <div><h3>다음 후보 업무</h3>${cands.length
         ? cands
             .map((c) => `<div class="cand"><p><span>${t(c.title)}</span><b>${c.score}</b></p><div class="bar"><i style="width:${Math.round((c.score / 9) * 100)}%"></i></div><small>빈도 ${t(c.frequency ?? '-')} · 시간 ${t(c.duration ?? '-')} · 위험 ${t(c.risk ?? '-')}</small></div>`)
             .join('') + '<p class="note">점수 = 빈도 + 시간 + (4 − 위험). 9점이 가장 높다</p>'
         : '<p>-</p>'}</div></div>`),
  ];
  const foot = (i) => `<footer><span>${esc(m.name)} · ${esc(m.topic)}</span><span>${i + 1} / ${pages.length}</span></footer>`;

  const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(m.topic)} · ${esc(m.name)}</title>
<style>
:root{--a:${accent};--as:color-mix(in srgb,var(--a) 9%,#fff);--ink:#111418;--sub:#5B6470;--line:#E3E6EA;--soft:#F5F6F8}
*{box-sizing:border-box;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
html,body{height:100%;background:#fff;color:var(--ink);font-family:Pretendard,"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif;overflow:hidden}
#stage{position:absolute;left:50%;top:50%;width:1280px;height:720px;transform-origin:0 0}
.slide{position:absolute;inset:0;padding:52px 72px 64px;display:none;flex-direction:column;background:#fff;font-size:18px;line-height:1.5;word-break:keep-all;overflow:hidden}
.slide.on{display:flex}
.kick{font-size:14px;font-weight:700;letter-spacing:.06em;color:var(--sub)}
.kick b{color:var(--a);margin-right:10px}
h1{font-size:60px;line-height:1.18;letter-spacing:-.02em;font-weight:800;margin:20px 0 40px}
h2{font-size:38px;line-height:1.25;letter-spacing:-.02em;font-weight:800;margin-top:10px}
h3{font-size:13px;font-weight:700;letter-spacing:.06em;color:var(--sub);margin-bottom:10px}
.lede{font-size:19px;color:var(--sub);margin-top:8px}
header{margin-bottom:26px}
.body{flex:1;min-height:0;display:flex;flex-direction:column;gap:24px}
footer{position:absolute;left:72px;right:72px;bottom:22px;display:flex;justify-content:space-between;font-size:12px;color:var(--sub)}
ul,ol{padding-left:22px}
.plain,.num,.flow,.needs{list-style:none;padding:0}
.plain li{margin:6px 0;overflow-wrap:anywhere}
.num li{display:flex;gap:14px;align-items:baseline;margin:6px 0}
.num i{font-style:normal;font-weight:800;font-size:13px;color:var(--a);flex:none}
.num.big li{padding:14px 0;margin:0;border-bottom:1px solid var(--line);font-size:24px;font-weight:700;line-height:1.35}
.num.big i{font-size:30px;width:48px}
.est{font-size:11px;font-weight:700;color:#fff;background:#8A919B;border-radius:4px;padding:1px 6px;margin-right:6px;vertical-align:middle}
.cover{padding:0;flex-direction:row}
.cv-l{flex:1;padding:72px;display:flex;flex-direction:column;justify-content:center}
.cv-l .kick{color:var(--a)}
.who{font-size:20px;color:var(--sub);line-height:1.6}
.who b{display:block;font-size:28px;color:var(--ink)}
.cv-r{width:470px;background:var(--a);color:#fff;padding:72px 52px;display:flex;flex-direction:column;justify-content:center}
.cv-r h3,.cv-r .num i{color:#fff;opacity:.75}
.goal{font-size:28px;font-weight:800;line-height:1.35;margin-bottom:40px}
.cv-r .num li{font-size:20px;font-weight:600;padding:10px 0;margin:0;border-top:1px solid rgba(255,255,255,.3)}
.stats{display:flex;gap:56px;padding-bottom:22px;border-bottom:1px solid var(--line)}
.stats b{display:block;font-size:52px;font-weight:800;line-height:1.1;color:var(--a);white-space:nowrap}
.stats p{font-size:20px;font-weight:600}
.grow{flex:1}
.flow{display:flex;gap:40px}
.flow li{flex:1;display:block;background:var(--soft);border-radius:12px;padding:14px 18px;position:relative;font-size:18px;font-weight:600;margin:0}
.flow i{display:block;font-style:normal;font-size:13px;font-weight:800;color:var(--a)}
.flow li+li::before,.pipe>div+div::before,.ba>div+div::before{content:"→";position:absolute;left:-31px;top:50%;transform:translateY(-50%);font-size:22px;font-weight:400;color:#9AA1AB}
.call{background:var(--as);border-left:6px solid var(--a);border-radius:0 12px 12px 0;padding:18px 28px}
.call h3{color:var(--a)}
.call p{font-size:28px;font-weight:800;line-height:1.3}
.pipe,.row,.ba{display:flex;gap:40px}
.pipe>div,.ba>div{flex:1;min-width:0;position:relative;border:1px solid var(--line);border-radius:12px;padding:18px 22px}
.pipe .proc{flex:1.3;background:var(--a);border-color:var(--a);color:#fff}
.proc h3,.proc .num i{color:#fff;opacity:.75}
.proc li{font-weight:600}
.row{flex:1;min-height:0}
.rules{flex:1;min-width:0;padding-top:4px}
.ba{flex:1.3;align-self:flex-start}
.ba>div{background:var(--soft);border:0}
.ba p{font-size:24px;font-weight:800;line-height:1.3}
.ba .after{background:var(--as);box-shadow:inset 0 0 0 2px var(--a)}
.after h3{color:var(--a)}
.result{flex:1;min-height:0;display:flex;gap:36px}
figure{flex:1.6;min-width:0;background:var(--soft);border:1px solid var(--line);border-radius:12px;padding:12px;display:flex}
figure img{width:100%;height:100%;object-fit:contain}
.r-side{flex:1;min-width:0;display:flex;flex-direction:column;gap:22px}
.quote{border-left:4px solid var(--a);padding-left:22px;font-size:28px;font-weight:600;line-height:1.5}
figure+.r-side .quote{font-size:18px}
table{border-collapse:collapse;width:100%;font-size:17px}
th,td{border-bottom:1px solid var(--line);padding:9px 12px;text-align:left;vertical-align:top}
th{font-size:13px;color:var(--sub);border-bottom:2px solid var(--ink)}
.cols{display:flex;gap:64px;flex:1;min-height:0}
.cols>div{flex:1;min-width:0}
.needs{margin-bottom:28px}
.needs li{display:flex;gap:14px;align-items:flex-start;padding:12px 0;border-bottom:1px solid var(--line);font-weight:600}
.needs em,.check em{font-style:normal;font-size:12px;font-weight:800;flex:none;border-radius:6px;padding:3px 9px;background:var(--soft);color:var(--sub);margin-top:2px}
.needs em.ok{background:var(--a);color:#fff}
small{display:block;font-size:14px;font-weight:400;color:var(--sub)}
.chips span{display:inline-block;background:var(--soft);border-radius:99px;padding:5px 16px;margin:0 8px 8px 0;font-size:16px;font-weight:600}
.tl{flex:1;display:flex;position:relative;padding-top:34px}
.tl::before{content:"";position:absolute;left:0;right:0;top:8px;height:2px;background:var(--line)}
.wk{flex:1;min-width:0;display:flex;flex-direction:column;padding-right:28px;position:relative}
.wk::before{content:"";position:absolute;left:0;top:-34px;width:18px;height:18px;border-radius:50%;background:#fff;border:3px solid var(--a)}
.wk:first-child::before{background:var(--a)}
.wk>b{font-size:28px;font-weight:800;margin-bottom:10px}
.wk:first-child>b{color:var(--a)}
.wk li{margin:8px 0}
.check{margin-top:auto;background:var(--soft);border-radius:10px;padding:12px 14px;font-size:15px}
.check em{display:inline-block;background:none;padding:0;margin-right:8px;color:var(--a)}
.wk:first-child .check{background:var(--as)}
.cand{padding:14px 0;border-bottom:1px solid var(--line)}
.cand p{display:flex;justify-content:space-between;align-items:baseline;gap:16px;font-size:22px;font-weight:700}
.cand p b{font-size:34px;font-weight:800;color:#9AA1AB}
.bar{height:8px;border-radius:99px;background:var(--soft);margin:6px 0 8px}
.bar i{display:block;height:100%;border-radius:99px;background:#9AA1AB}
.cand:first-of-type b,.cand:first-of-type .bar i{color:var(--a)}
.cand:first-of-type .bar i{background:var(--a)}
.note{font-size:13px;color:var(--sub);margin-top:12px}
@media print{@page{size:1280px 720px;margin:0}html,body{overflow:visible;height:auto}#stage{position:static;transform:none!important;height:auto}.slide{display:flex!important;position:relative;inset:auto;width:1280px;height:720px;break-after:page}.slide:last-child{break-after:auto}}
</style></head><body>
<div id="stage">${pages.map((h, i) => `<section class="slide${i === 0 ? ' cover' : ''}">${h}${i ? foot(i) : ''}</section>`).join('\n')}</div>
<script>
const S=[...document.querySelectorAll('.slide')],stage=document.getElementById('stage');let i=0;
function fit(){const s=Math.min(innerWidth/1280,innerHeight/720);stage.style.transform='scale('+s+') translate(-50%,-50%)'}
function go(d){i=Math.max(0,Math.min(S.length-1,i+d));S.forEach((s,j)=>s.classList.toggle('on',j===i))}
addEventListener('keydown',e=>{if(['ArrowRight','PageDown',' ','Enter'].includes(e.key))go(1);if(['ArrowLeft','PageUp','Backspace'].includes(e.key))go(-1)});
addEventListener('click',e=>go(e.clientX<innerWidth/3?-1:1));addEventListener('resize',fit);fit();go(0);
</script></body></html>`;
  return { html, warnings, pages: pages.length };
}

// 이 PC 의 Edge 나 Chrome 실행 파일. 없으면 undefined
export function findBrowser() {
  const e = process.env;
  return [
    e['ProgramFiles(x86)'] && join(e['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'),
    e.ProgramFiles && join(e.ProgramFiles, 'Microsoft/Edge/Application/msedge.exe'),
    e.ProgramFiles && join(e.ProgramFiles, 'Google/Chrome/Application/chrome.exe'),
    e['ProgramFiles(x86)'] && join(e['ProgramFiles(x86)'], 'Google/Chrome/Application/chrome.exe'),
    e.LOCALAPPDATA && join(e.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/microsoft-edge',
  ].find((x) => x && existsSync(x));
}

// 설치된 Edge 나 Chrome 으로 slides.html 을 PDF 로 인쇄한다. 브라우저가 없으면 false
function makePdf(htmlPath, pdfPath) {
  const exe = findBrowser();
  rmSync(pdfPath, { force: true }); // 예전 PDF 가 남아 새 것처럼 보이지 않게 한다
  if (!exe) return false;
  const profile = mkdtempSync(join(tmpdir(), 'ai-work-plan-pdf-'));
  try {
    execFileSync(
      exe,
      ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', `--user-data-dir=${profile}`, `--print-to-pdf=${pdfPath}`, pathToFileURL(htmlPath).href],
      { stdio: 'ignore', timeout: 60_000 },
    );
  } catch {
    // 아래 existsSync 로 판정한다
  }
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // 브라우저가 아직 파일을 잡고 있으면 임시 폴더는 남긴다
  }
  return existsSync(pdfPath);
}

function main() {
  const arg = process.argv[2];
  if (!arg) {
    console.error('사용: node build_slides.mjs <work-plan.json>');
    process.exit(1);
  }
  let plan, outDir;
  if (arg === '--selftest') {
    // 형식 문서의 예시로 만들어 본다 (설치 확인용)
    const doc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'references', 'work-plan-schema.md'), 'utf8');
    plan = JSON.parse(doc.match(/```json\r?\n([\s\S]*?)\r?\n```/)[1]);
    outDir = mkdtempSync(join(tmpdir(), 'ai-work-plan-'));
  } else {
    const file = resolve(arg);
    try {
      plan = JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
    } catch (e) {
      console.error(`work-plan.json 을 읽지 못했습니다: ${e.message}`);
      process.exit(1);
    }
    outDir = dirname(file);
  }
  const v = validate(plan);
  if (v.errors.length) {
    console.error('고칠 항목:\n' + v.errors.map((e) => ' - ' + e).join('\n'));
    process.exit(1);
  }
  const { html, warnings, pages } = render(plan, outDir);
  const out = join(outDir, 'slides.html');
  writeFileSync(out, html);
  for (const w of [...v.warnings, ...warnings]) console.log('주의: ' + w);
  console.log(`완료: ${out} (${Math.round(html.length / 1024)} KB, 슬라이드 ${pages}장)`);
  const pdf = join(outDir, 'slides.pdf');
  if (makePdf(out, pdf)) console.log(`PDF: ${pdf}`);
  else console.log('주의: PDF 를 만들지 못했습니다. Edge 나 Chrome 이 없습니다. slides.html 을 브라우저에서 열고 인쇄 → PDF 로 저장하세요.');
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) main();
