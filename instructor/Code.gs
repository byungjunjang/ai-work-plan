// AI Work Plan 접수 (강사용 Google Apps Script 웹 앱)
// 스크립트 속성 2개가 필요하다: CODE(당일 코드), FOLDER_ID(수집 폴더 ID). 설정 방법은 SETUP.md.
// ponytail: 코드 추측 시도를 막는 횟수 제한이 없다. 코드를 8자 이상으로 쓰고, 수업이 끝나면 배포를 보관한다.

const MAX_BYTES = 20 * 1024 * 1024; // 파일 합계. scripts/submit.mjs 와 같은 값
// 받는 파일 → [MIME, 저장할 때 "이름-주제-" 뒤에 붙는 이름]
const ALLOWED = {
  'work-plan.json': ['application/json', 'work-plan.json'],
  'slides.html': ['text/html', '발표 슬라이드.html'],
  'slides.pdf': ['application/pdf', '발표 슬라이드.pdf'],
};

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
  if (files.length < 1 || files.length > 3) throw new Error('파일은 work-plan.json, slides.html, slides.pdf 만 받습니다.');
  let total = 0;
  const blobs = files.map((f) => {
    const kind = ALLOWED[f.name];
    if (!kind) throw new Error('받지 않는 파일입니다: ' + f.name);
    const bytes = Utilities.base64Decode(f.content);
    total += bytes.length;
    if (total > MAX_BYTES) throw new Error('파일이 20 MB 를 넘습니다.');
    if (f.name === 'slides.pdf') {
      // "%PDF" 로 시작해야 한다
      if (!(bytes[0] === 37 && bytes[1] === 80 && bytes[2] === 68 && bytes[3] === 70)) throw new Error('slides.pdf 형식이 아닙니다.');
    } else {
      const text = Utilities.newBlob(bytes).getDataAsString('UTF-8');
      if (f.name === 'work-plan.json') JSON.parse(text);
      else if (!/^\s*<!doctype html>/i.test(text)) throw new Error('slides.html 형식이 아닙니다.');
    }
    return Utilities.newBlob(bytes, kind[0], parts[0] + '-' + parts[1] + '-' + kind[1]);
  });

  const root = DriveApp.getFolderById(props.getProperty('FOLDER_ID'));
  const name = parts.join('-');
  const found = root.getFoldersByName(name);
  const folder = found.hasNext() ? found.next() : root.createFolder(name);
  // 다시 제출하면 앞 파일을 지우지 않고 새 파일 이름에 시각을 붙인다
  const stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'MMdd-HHmmss');
  blobs.forEach((b) => {
    if (folder.getFilesByName(b.getName()).hasNext()) b.setName(b.getName().replace(/(\.\w+)$/, '_' + stamp + '$1'));
    folder.createFile(b);
  });
  return { ok: true, folder: name, url: folder.getUrl(), files: blobs.map((b) => b.getName()) };
}
