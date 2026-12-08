#!/usr/bin/env node
// work-plan.json → slides.html (슬라이드 6장, 파일 하나, 외부 자원 없음)
// 사용: node build_slides.mjs <work-plan.json>   |   node build_slides.mjs --selftest
import { readFileSync, writeFileSync, existsSync, mkdtempSync } from 'node:fs';
import { dirname, join, resolve, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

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
  need(results.length >= 1 && results.length <= 3, 'agent.results 는 1~3개여야 합니다');
  results.forEach((r, i) => {
    need(str(r.title), `agent.results[${i}].title 이 비어 있습니다`);
    need(str(r.text) || r.table || str(r.image), `agent.results[${i}] 에 text, table, image 중 하나가 필요합니다`);
  });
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

function resultHtml(r, baseDir, warnings) {
  let body = '';
  if (r.image) {
    const file = resolve(baseDir, r.image);
    const mime = MIME[extname(file).toLowerCase()];
    if (mime && existsSync(file)) body += `<img alt="${esc(r.title)}" src="data:${mime};base64,${readFileSync(file).toString('base64')}">`;
    else warnings.push(`이미지를 넣지 못했습니다: ${r.image}`);
  }
  if (r.text) body += `<p class="quote">${t(r.text)}</p>`;
  if (r.table && !body.includes('<img')) {
    // 이미지가 있으면 표는 뺀다. 한 칸에 둘 다 넣으면 이미지가 너무 작아진다
    const head = arr(r.table.head).slice(0, 5);
    const rows = arr(r.table.rows).slice(0, 5);
    body += `<table>${head.length ? `<tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>` : ''}${rows
      .map((row) => `<tr>${arr(row).slice(0, 5).map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
      .join('')}</table>`;
  }
  return `<div class="res"><div class="res-h"><b>${t(r.title)}</b><span>${esc(r.source ?? '')}</span></div>${body}</div>`;
}

export function render(p, baseDir) {
  const warnings = [];
  const m = p.meta, k = p.task, a = p.agent, pl = p.plan, n = p.next;
  const accent = /^#[0-9a-fA-F]{6}$/.test(m.accent ?? '') ? m.accent : '#0B5FFF';
  const cands = arr(n.candidates)
    .map((c) => ({ ...c, score: c.freq_score + c.time_score + (4 - c.risk_score) }))
    .sort((x, y) => y.score - x.score);
  const col = (label, xs) => `<div class="box"><h3>${label}</h3><ul>${li(xs)}</ul></div>`;
  const slide = (no, label, title, body) =>
    `<section class="slide"><header><span class="kick">${no} · ${label}</span><h2>${t(title)}</h2></header><div class="body">${body}</div></section>`;

  const slides = [
    `<section class="slide cover"><div class="bar"></div><span class="kick">AI WORK PLAN</span><h1>${t(m.topic)}</h1><p class="who">${esc(m.name)} · ${esc(m.org)}</p><p class="date">${esc(m.date)}</p></section>`,

    slide('02', '업무와 병목', k.summary,
      `<div class="row metrics"><div class="box"><h3>빈도</h3><p class="big">${t(k.frequency ?? '-')}</p></div><div class="box"><h3>한 번에 걸리는 시간</h3><p class="big">${t(k.duration ?? '-')}</p></div><div class="box grow"><h3>틀렸을 때의 위험</h3><p>${t(k.risk ?? '-')}</p></div></div>
       <h3>지금 하는 순서</h3><ol class="flow">${li(k.current_flow)}</ol>
       <div class="box hero"><h3>가장 막히는 지점</h3><p class="mid">${t(k.bottleneck ?? '-')}</p></div>`),

    slide('03', `내 에이전트${a.name ? ' · ' + esc(a.name) : ''}${a.tool ? ' (' + esc(a.tool) + ')' : ''}`, a.purpose,
      `<div class="row three">${col('입력', a.inputs)}${col('처리 단계', a.steps)}${col('출력', a.outputs)}</div>
       <div class="row split"><div class="side">${col('작업 기준', a.rules)}<div class="box hero"><h3>전 → 후</h3><p>${t(a.before ?? '-')}</p><p class="mid">→ ${t(a.after ?? '-')}</p></div></div>
       <div class="results">${arr(a.results).map((r) => resultHtml(r, baseDir, warnings)).join('')}<div class="dots"></div></div></div>`),

    slide('04', 'AI Work Plan', pl.goal,
      `<div class="row split"><div class="half"><h3>성공 기준</h3><ol class="crit">${li(pl.success_criteria)}</ol><h3>사용 도구</h3><p class="chips">${arr(pl.tools).map((x) => `<span>${esc(x)}</span>`).join('')}</p></div>
       <div class="half"><h3>필요한 자료와 승인</h3><table><tr><th>항목</th><th>구분</th><th>담당</th></tr>${arr(pl.needs)
         .map((x) => `<tr><td>${t(x.item)}</td><td>${esc(x.type ?? '')}</td><td>${esc(x.owner ?? '')}</td></tr>`)
         .join('')}</table></div></div>`),

    slide('05', '30일 실행 계획', `첫 주 · ${arr(p.thirty_days)[0]?.actions?.[0] ?? ''}`,
      `<div class="row weeks">${arr(p.thirty_days)
        .map((w, i) => `<div class="box${i === 0 ? ' hero' : ''}"><h3>${esc(w.week ?? `${i + 1}주차`)}</h3><ul>${li(w.actions)}</ul><p class="check">확인 · ${t(w.check ?? '-')}</p></div>`)
        .join('')}</div>`),

    slide('06', '요청과 다음 단계', n.next_step,
      `<div class="row split"><div class="half"><h3>요청 사항</h3><ul class="asks">${li(n.asks)}</ul></div>
       <div class="half"><h3>다음 후보 업무 (점수 = 빈도 + 시간 + 낮은 위험)</h3>${cands.length
         ? `<table><tr><th>업무</th><th>빈도</th><th>시간</th><th>위험</th><th>점수</th></tr>${cands
             .map((c) => `<tr><td>${t(c.title)}</td><td>${esc(c.frequency ?? '')}</td><td>${esc(c.duration ?? '')}</td><td>${esc(c.risk ?? '')}</td><td><b>${c.score}</b></td></tr>`)
             .join('')}</table>`
         : '<p>-</p>'}</div></div>`),
  ];

  const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(m.topic)} · ${esc(m.name)}</title>
<style>
:root{--a:${accent}}
*{box-sizing:border-box;margin:0}
html,body{height:100%;background:#fff;color:#111;font-family:Pretendard,"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif;overflow:hidden}
#stage{position:absolute;left:50%;top:50%;width:1280px;height:720px;transform-origin:0 0}
.slide{position:absolute;inset:0;padding:48px 64px 56px;display:none;flex-direction:column;background:#fff;font-size:19px;line-height:1.45}
.slide.on{display:flex}
.kick{font-size:14px;font-weight:700;letter-spacing:.08em;color:var(--a)}
h1{font-size:60px;line-height:1.2;margin:18px 0 28px;word-break:keep-all}
h2{font-size:32px;line-height:1.3;margin-top:8px;word-break:keep-all}
h3{font-size:14px;font-weight:700;color:#666;margin-bottom:8px}
header{margin-bottom:22px}
.body{flex:1;min-height:0;display:flex;flex-direction:column;gap:16px}
.row{display:flex;gap:16px}
.row>*{min-width:0}
.box{border:1px solid #ddd;border-radius:10px;padding:14px 18px;flex:1}
.box.hero{border:2px solid var(--a)}
.box.hero h3{color:var(--a)}
.grow{flex:2}
.big{font-size:34px;font-weight:800}
.mid{font-size:24px;font-weight:700;word-break:keep-all}
ul,ol{padding-left:22px}
li{margin:4px 0;word-break:keep-all}
.flow{display:flex;gap:12px;list-style:none;padding:0;counter-reset:f}
.flow li{flex:1;border:1px solid #ddd;border-radius:10px;padding:14px 16px;margin:0;counter-increment:f}
.flow li::before{content:counter(f);display:block;font-size:13px;font-weight:800;color:var(--a)}
.three .box{font-size:16px}
.split{flex:1;min-height:0}
.side{width:36%;display:flex;flex-direction:column;gap:16px;font-size:16px}
.side .box{flex:none}
.results{flex:1;min-width:0;border:1px solid #ddd;border-radius:10px;padding:14px 18px;position:relative;overflow:hidden}
.res{display:none;height:100%;flex-direction:column;gap:10px}
.res.on{display:flex}
.res-h{display:flex;justify-content:space-between;gap:12px;font-size:16px}
.res-h span{color:#888;font-size:13px}
.res img{max-width:100%;min-height:0;flex:1;object-fit:contain;object-position:left top}
.quote{border-left:3px solid var(--a);padding-left:14px;font-size:17px}
.dots{position:absolute;right:16px;bottom:10px;font-size:12px;color:#888}
table{border-collapse:collapse;width:100%;font-size:16px}
th,td{border-bottom:1px solid #ddd;padding:8px 10px;text-align:left;vertical-align:top}
th{font-size:13px;color:#666}
.half{flex:1;min-width:0}
.half h3{margin-top:6px}
.half table{font-size:18px}
.crit{font-size:26px;font-weight:700;margin-bottom:24px}
.crit li{margin:10px 0}
.crit li::marker{color:var(--a)}
.chips span{display:inline-block;border:1px solid #bbb;border-radius:99px;padding:4px 14px;margin:0 8px 8px 0;font-size:16px}
.weeks{flex:1}
.weeks .box{display:flex;flex-direction:column}
.weeks h3{font-size:22px;color:#111}
.weeks ul{flex:1}
.check{border-top:1px solid #ddd;padding-top:10px;font-size:15px;color:#555}
.asks{font-size:22px}
.asks li{margin:10px 0}
.est{font-size:11px;font-weight:700;color:#fff;background:#888;border-radius:4px;padding:1px 6px;margin-right:6px;vertical-align:middle}
.cover{justify-content:center}
.cover .bar{width:72px;height:8px;background:var(--a);margin-bottom:28px}
.who{font-size:26px;font-weight:700}
.date{font-size:18px;color:#666;margin-top:8px}
#foot{position:absolute;left:64px;right:64px;bottom:20px;display:flex;justify-content:space-between;font-size:13px;color:#888}
@media print{@page{size:1280px 720px;margin:0}html,body{overflow:visible;height:auto}#stage{position:static;transform:none!important;height:auto}.slide{display:flex!important;position:relative;height:720px;page-break-after:always}.res:first-child{display:flex}#foot{display:none}}
</style></head><body>
<div id="stage">${slides.join('\n')}<div id="foot"><span>${esc(m.name)} · ${esc(m.topic)}</span><span id="pg"></span></div></div>
<script>
const S=[...document.querySelectorAll('.slide')],stage=document.getElementById('stage');let i=0,f=0;
function fit(){const s=Math.min(innerWidth/1280,innerHeight/720);stage.style.transform='scale('+s+') translate(-50%,-50%)'}
function show(){S.forEach((s,j)=>s.classList.toggle('on',j===i));const R=[...S[i].querySelectorAll('.res')];R.forEach((r,j)=>r.classList.toggle('on',j===f));
const d=S[i].querySelector('.dots');if(d)d.textContent=R.length>1?'결과물 '+(f+1)+' / '+R.length:'';document.getElementById('pg').textContent=(i+1)+' / '+S.length}
function go(d){const n=S[i].querySelectorAll('.res').length;if(d>0&&f<n-1)f++;else if(d<0&&f>0)f--;else{const j=i+d;if(j<0||j>=S.length)return;i=j;f=d<0?Math.max(0,S[i].querySelectorAll('.res').length-1):0}show()}
addEventListener('keydown',e=>{if(['ArrowRight','PageDown',' ','Enter'].includes(e.key))go(1);if(['ArrowLeft','PageUp','Backspace'].includes(e.key))go(-1)});
addEventListener('click',e=>go(e.clientX<innerWidth/3?-1:1));addEventListener('resize',fit);fit();show();
</script></body></html>`;
  return { html, warnings };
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
  const { html, warnings } = render(plan, outDir);
  const out = join(outDir, 'slides.html');
  writeFileSync(out, html);
  for (const w of [...v.warnings, ...warnings]) console.log('주의: ' + w);
  console.log(`완료: ${out} (${Math.round(html.length / 1024)} KB, 슬라이드 6장)`);
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) main();
