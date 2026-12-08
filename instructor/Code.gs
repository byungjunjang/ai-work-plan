// AI Work Plan 접수 (강사용 Google Apps Script 웹 앱)
// 스크립트 속성 2개가 필요하다: CODE(당일 코드), FOLDER_ID(수집 폴더 ID). 설정 방법은 SETUP.md.
// ponytail: 코드 추측 시도를 막는 횟수 제한이 없다. 코드를 8자 이상으로 쓰고, 수업이 끝나면 배포를 보관한다.

const MAX_BYTES = 10 * 1024 * 1024; // 두 파일 합계. scripts/submit.mjs 와 같은 값
const ALLOWED = { 'work-plan.json': 'application/json', 'slides.html': 'text/html' };

function doPost(e) {
  let out;
  try {
    out = handle(JSON.parse(e.postData.contents));
  } catch (err) {
    out = { ok: false, error: String(err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function handle(req) {
  const props = PropertiesService.getScriptProperties();
  const code = props.getProperty('CODE');
  if (!code || req.code !== code) throw new Error('코드가 맞지 않습니다. 강사에게 코드를 다시 확인하세요.');

  const clean = (s) => String(s || '').replace(/[\\/:*?"<>|\r\n]/g, ' ').trim().slice(0, 40);
  const parts = [clean(req.name), clean(req.topic), clean(req.date)];
  if (parts.some((p) => !p)) throw new Error('이름, 주제, 날짜가 필요합니다.');

  const files = req.files || [];
  if (files.length < 1 || files.length > 2) throw new Error('파일은 work-plan.json 과 slides.html 만 받습니다.');
  const stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd-HHmmss');
  let total = 0;
  const blobs = files.map((f) => {
    const mime = ALLOWED[f.name];
    if (!mime) throw new Error('받지 않는 파일입니다: ' + f.name);
    const bytes = Utilities.base64Decode(f.content);
    total += bytes.length;
    if (total > MAX_BYTES) throw new Error('파일이 10 MB 를 넘습니다.');
    const text = Utilities.newBlob(bytes).getDataAsString('UTF-8');
    if (f.name === 'work-plan.json') JSON.parse(text);
    else if (!/^\s*<!doctype html>/i.test(text)) throw new Error('slides.html 형식이 아닙니다.');
    return Utilities.newBlob(bytes, mime, stamp + '_' + f.name);
  });

  const root = DriveApp.getFolderById(props.getProperty('FOLDER_ID'));
  const name = parts.join('-');
  const found = root.getFoldersByName(name);
  const folder = found.hasNext() ? found.next() : root.createFolder(name);
  blobs.forEach((b) => folder.createFile(b));
  return { ok: true, folder: name, files: blobs.map((b) => b.getName()) };
}
