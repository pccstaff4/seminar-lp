/**
 * BEST SALON REPORT 無料オンラインセミナー（2026年12月・ひとりオーナー向け）申し込み受付
 *
 * 11月のセミナー（リポジトリ直下の gas/Code.gs）とは別の Apps Script プロジェクトとして使います。
 * 「プロジェクトの設定 → スクリプト プロパティ」に次を登録してください。
 *   SPREADSHEET_ID       申し込みを保存するスプレッドシートのID
 *   ZOOM_URL_20261221    12/21のZoomミーティングのURL
 *   ZOOM_URL_20261222    12/22のZoomミーティングのURL
 *   ZOOM_URL             （任意）日ごとのURLがないときに使う共通のURL
 * 手順は README.md の「2026年12月のLP」を参照してください。
 */

// ===== 差し替える値（ZoomのURL・スプレッドシートIDはスクリプト プロパティに入れる） =====
var CONFIG = {
  // 送信元アドレス。空欄のときは、このスクリプトを持つアカウントから送ります。
  FROM_ADDRESS: 'info@pccinc.jp',
  SENDER_NAME: 'BEST SALON REPORT',
  REPLY_TO: 'info@pccinc.jp',
  // 申し込みがあったことを知らせる社内向けメールの宛先
  NOTIFY_TO: 'support@pccinc.jp',
  // 保存先のシート名
  SHEET_NAME: '202612申し込み',
  SEMINAR_TITLE: 'ひとりオーナーのための、美容室AI対策セミナー',
  // 前日リマインドを送る時刻（開催日の前日の何時から）
  DAY_BEFORE_HOUR: 18,
  // 当日リマインドを開始の何分前から送るか
  SAME_DAY_MINUTES: 60,
  // 当日つながらないときの連絡先（公式LINEの友だち追加URL）。
  // LPの「LINEで申し込む」と同じURL（数が少ないため使い回す。2026-12-11 担当者判断）。空欄のときは「このメールにご返信ください」と案内します。
  LINE_URL: 'https://lin.ee/wntrqKD',
  // 申し込み完了メールに載せる公式サイト
  SITE_URL: 'https://www.pccinc.jp/?utm_source=seminar_mail&utm_medium=email&utm_campaign=seminar_202612'
};

// 開催日（2日ともライブ・同じ内容）。キーは 202612/index.html の CONFIG.DATES の value と同じにする
var DATES = {
  '2026-12-21': {
    label: '12月21日（月）19:00〜20:00',
    mail: '2026年12月21日（月）19:00〜20:00',
    start: '2026-12-21T19:00:00+09:00',
    startText: '19:00'
  },
  '2026-12-22': {
    label: '12月22日（火）19:00〜20:00',
    mail: '2026年12月22日（火）19:00〜20:00',
    start: '2026-12-22T19:00:00+09:00',
    startText: '19:00'
  }
};
// =================================

var HEADERS = [
  '申込日時', '参加希望日', 'お名前', 'サロン名', '都道府県', '市区町村', '役職', 'メールアドレス', '携帯電話番号', '当日聞きたいこと',
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content',
  '前日リマインド', '当日リマインド',
  '当日参加', 'アンケート回答', '資料送付済み'
];
var COL = {};
HEADERS.forEach(function (h, i) { COL[h] = i; });

var PREFS = ['北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県','茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県','新潟県','富山県','石川県','福井県','山梨県','長野県','岐阜県','静岡県','愛知県','三重県','滋賀県','京都府','大阪府','兵庫県','奈良県','和歌山県','鳥取県','島根県','岡山県','広島県','山口県','徳島県','香川県','愛媛県','高知県','福岡県','佐賀県','長崎県','熊本県','大分県','宮崎県','鹿児島県','沖縄県'];

var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
var PHONE_RE = /^0[6789]0-?\d{4}-?\d{4}$/;

/** 最初に一度だけ実行：シートと見出し行を用意する */
function setupSheet() {
  var sheet = getSheet_();
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
}

/** 最初に一度だけ実行：リマインドメールを15分ごとに確認するトリガーを作る */
function setupReminderTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'sendReminders') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('sendReminders').timeBased().everyMinutes(15).create();
}

/** 自動返信メールの文面を確認する（自分宛てにテスト送信） */
function sendTestMail() {
  sendReply_({ name: 'テスト', date: '2026-12-21', email: Session.getActiveUser().getEmail() });
}

/** リマインドメールの文面を確認する（自分宛てにテスト送信） */
function sendTestReminders() {
  var d = { name: 'テスト', date: '2026-12-21', email: Session.getActiveUser().getEmail() };
  sendReminder_(d, 'before');
  sendReminder_(d, 'same');
}

/** 社内向けの申し込み通知を確認する（NOTIFY_TO 宛てにテスト送信） */
function sendTestNotify() {
  sendNotify_({
    submissionId: 'テスト',
    receivedAt: Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm:ss'),
    date: '2026-12-21',
    name: 'テスト',
    salon: 'テストサロン',
    pref: '東京都',
    city: '渋谷区',
    position: '',
    email: Session.getActiveUser().getEmail(),
    phone: '000-0000-0000',
    question: '',
    utm: { utm_source: '', utm_medium: '', utm_campaign: '', utm_content: '' }
  });
}

function doPost(e) {
  var data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'bad_request' });
  }

  // アンケート（202612/survey/）は、申込の受付終了後も受け付ける
  if (data.type === 'survey') {
    return handleSurvey_(data);
  }

  if (!hasOpenDate_()) {
    return json_({ ok: false, error: 'closed' });
  }

  // 人には見えない項目に入力がある＝自動送信
  if (data.website) {
    return json_({ ok: false, error: 'bad_request' });
  }

  var d = normalize_(data);
  var fields = validate_(d);
  if (Object.keys(fields).length) {
    return json_({ ok: false, error: 'invalid', fields: fields });
  }

  // 設定が足りないときは、保存もメールもしない（参加URLのないメールを送らないため）
  try {
    getProps_();
    getZoomUrl_(d.date);
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'server' });
  }

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return json_({ ok: false, error: 'busy' });
  }

  try {
    // 同じ申し込みが二重に届いた場合は、保存もメールもせずに成功を返す
    var cache = CacheService.getScriptCache();
    var cacheKey = 'sub_' + d.submissionId;
    if (d.submissionId && cache.get(cacheKey)) {
      return json_({ ok: true });
    }

    d.receivedAt = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm:ss');
    var sheet = getSheet_();
    if (sheet.getLastRow() === 0) setupSheet();
    var row = HEADERS.map(function () { return ''; });
    row[COL['申込日時']] = d.receivedAt;
    row[COL['参加希望日']] = DATES[d.date].label;
    row[COL['お名前']] = d.name;
    row[COL['サロン名']] = d.salon;
    row[COL['都道府県']] = d.pref;
    row[COL['市区町村']] = d.city;
    row[COL['役職']] = d.position;
    row[COL['メールアドレス']] = d.email;
    // 先頭の0が消えないよう、文字列として書き込む
    row[COL['携帯電話番号']] = "'" + d.phone;
    row[COL['当日聞きたいこと']] = d.question;
    row[COL['utm_source']] = d.utm.utm_source;
    row[COL['utm_medium']] = d.utm.utm_medium;
    row[COL['utm_campaign']] = d.utm.utm_campaign;
    row[COL['utm_content']] = d.utm.utm_content;
    sheet.appendRow(row.map(safeCell_));
    SpreadsheetApp.flush();

    if (d.submissionId) cache.put(cacheKey, '1', 21600);
  } catch (err) {
    console.error('保存に失敗しました', err);
    return json_({ ok: false, error: 'server' });
  } finally {
    lock.releaseLock();
  }

  // 保存は成功しているので、メールの失敗では申し込みを失敗扱いにしない（実行ログで確認する）
  try {
    sendReply_(d);
  } catch (err) {
    console.error('自動返信メールの送信に失敗しました: ' + d.email, err);
  }
  try {
    sendNotify_(d);
  } catch (err) {
    console.error('申し込み通知メールの送信に失敗しました', err);
  }

  return json_({ ok: true });
}

// ===== アンケート =====
var SURVEY_SHEET_NAME = '202612アンケート';
var SURVEY_HEADERS = [
  '回答日時', '参加日', 'メールアドレス', 'サロン名', '所在地', 'お名前', '役職',
  '参考になったテーマ', 'お悩み・取り上げてほしいテーマ', '個別相談の希望', '電話番号', '申込シートとの照合',
  '新規の予約枠の空き（1か月あたり）', '増やしたい新規客数（1か月あたり）'
];
// 12/22 追加の2問。12/21の回答の列がずれないよう、列は右に足している
var SURVEY_SLOTS = ['ある', 'ない'];
var SURVEY_INCREASE = ['10名以上増やしたい', '5名ほど増やしたい'];
var SURVEY_CONSULT = ['個別相談（無料）を希望する', 'まずは資料・詳細案内だけ受け取りたい', '今回は希望しない'];
var SURVEY_POSITIONS = ['オーナー・経営者', '店長・マネージャー', 'スタイリスト・スタッフ', '広報・Web・SNS担当者', 'その他'];
var TEL_RE = /^0\d{1,4}-?\d{1,4}-?\d{3,4}$/;

/**
 * アンケートの回答を「202612アンケート」シートに保存し、
 * 申込シートでメールアドレスが一致する行の「アンケート回答」に回答日時を入れる
 */
function handleSurvey_(data) {
  if (data.website) return json_({ ok: false, error: 'bad_request' });

  var d = {
    submissionId: str_(data.submissionId, 100),
    date: str_(data.date, 20),
    email: toHalf_(str_(data.email, 254)),
    salon: str_(data.salon, 100),
    area: str_(data.area, 60),
    name: str_(data.name, 50),
    position: str_(data.position, 50),
    useful: str_(data.useful, 1000),
    worry: str_(data.worry, 1000),
    slots: str_(data.slots, 10),
    increase: str_(data.increase, 30),
    consult: str_(data.consult, 50),
    phone: toHalf_(str_(data.phone, 20))
  };

  var f = {};
  if (!DATES[d.date]) f.date = 'ご参加いただいた日を選択してください';
  if (!EMAIL_RE.test(d.email)) f.email = 'メールアドレスの形式が正しくありません';
  if (!d.salon) f.salon = 'サロン名を入力してください';
  if (!d.area) f.area = 'サロンの所在地を入力してください';
  if (!d.name) f.name = 'お名前を入力してください';
  if (SURVEY_POSITIONS.indexOf(d.position) === -1) f.position = '役職・お立場を選択してください';
  if (SURVEY_CONSULT.indexOf(d.consult) === -1) f.consult = 'いずれかを選択してください';
  if (d.consult === SURVEY_CONSULT[0] && !d.phone) f.phone = '個別相談をご希望の方は、電話番号を入力してください';
  else if (d.phone && !TEL_RE.test(d.phone)) f.phone = '電話番号の形式が正しくありません（例：090-1234-5678）';
  if (Object.keys(f).length) return json_({ ok: false, error: 'invalid', fields: f });
  // 任意の2問。選択肢以外の値は空にし、空きが「ある」のときだけ人数を残す
  if (SURVEY_SLOTS.indexOf(d.slots) === -1) d.slots = '';
  if (d.slots !== 'ある' || SURVEY_INCREASE.indexOf(d.increase) === -1) d.increase = '';

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return json_({ ok: false, error: 'busy' });
  }

  try {
    var cache = CacheService.getScriptCache();
    var cacheKey = 'sub_' + d.submissionId;
    if (d.submissionId && cache.get(cacheKey)) return json_({ ok: true });

    d.receivedAt = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm:ss');
    d.match = markSurveyAnswered_(d.email, d.receivedAt);

    var sheet = getSurveySheet_();
    sheet.appendRow([
      d.receivedAt, DATES[d.date].label, d.email, d.salon, d.area, d.name, d.position,
      d.useful, d.worry, d.consult, d.phone ? "'" + d.phone : '', d.match,
      d.slots, d.increase
    ].map(safeCell_));
    SpreadsheetApp.flush();

    if (d.submissionId) cache.put(cacheKey, '1', 21600);
  } catch (err) {
    console.error('アンケートの保存に失敗しました', err);
    return json_({ ok: false, error: 'server' });
  } finally {
    lock.releaseLock();
  }

  try {
    sendSurveyNotify_(d);
  } catch (err) {
    console.error('アンケート通知メールの送信に失敗しました', err);
  }
  return json_({ ok: true });
}

/** 申込シートで同じメールアドレスの行を探し、「アンケート回答」に回答日時を入れる。照合結果を返す */
function markSurveyAnswered_(email, at) {
  var sheet = getSheet_();
  var last = sheet.getLastRow();
  if (last < 2) return '申込なし';
  var emails = sheet.getRange(2, COL['メールアドレス'] + 1, last - 1, 1).getValues();
  var target = email.toLowerCase();
  var rows = [];
  emails.forEach(function (r, i) {
    if (String(r[0]).trim().toLowerCase() === target) rows.push(i + 2);
  });
  rows.forEach(function (rowNo) {
    sheet.getRange(rowNo, COL['アンケート回答'] + 1).setValue(at);
  });
  return rows.length ? '一致（申込シート ' + rows.join('・') + '行目）' : '申込なし（アドレス違いの可能性）';
}

function getSurveySheet_() {
  var ss = SpreadsheetApp.openById(getProps_().spreadsheetId);
  var sheet = ss.getSheetByName(SURVEY_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SURVEY_SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(SURVEY_HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, SURVEY_HEADERS.length).setFontWeight('bold');
  } else if (sheet.getLastColumn() < SURVEY_HEADERS.length) {
    // あとから足した質問の見出しを、1行目の右端に追加する
    var from = sheet.getLastColumn() + 1;
    var add = SURVEY_HEADERS.slice(from - 1);
    sheet.getRange(1, from, 1, add.length).setValues([add]).setFontWeight('bold');
  }
  return sheet;
}

function sendSurveyNotify_(d) {
  var flag = d.consult === SURVEY_CONSULT[0] ? '（個別相談を希望）' : d.consult === SURVEY_CONSULT[1] ? '（資料・案内を希望）' : '';
  var subject = '【BSRセミナー 12月】アンケートの回答がありました' + flag;
  var body = [
    'セミナーのアンケートに回答がありました。',
    '',
    '回答日時：' + d.receivedAt,
    '申込シートとの照合：' + d.match,
    '',
    '【参加日】' + DATES[d.date].label,
    '【サロン名】' + d.salon,
    '【所在地】' + d.area,
    '【お名前】' + d.name,
    '【役職】' + d.position,
    '【メール】' + d.email,
    '【電話番号】' + (d.phone || '（未入力）'),
    '',
    '【個別相談の希望】',
    d.consult,
    '',
    '【新規の予約枠の空き（1か月あたり）】' + (d.slots || '（未回答）'),
    '【増やしたい新規客数（1か月あたり）】' + (d.increase || (d.slots === 'ある' ? '（未回答）' : '―'))
  ].join('\n');
  sendMail_(CONFIG.NOTIFY_TO, subject, body, d.email);
}

/** アンケートの社内通知を確認する（NOTIFY_TO 宛てにテスト送信。シートには書き込まない） */
function sendTestSurveyNotify() {
  sendSurveyNotify_({
    receivedAt: Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm:ss'),
    match: 'テスト', date: '2026-12-21', salon: 'テストサロン', area: '東京都渋谷区', name: 'テスト',
    position: 'オーナー・経営者', email: Session.getActiveUser().getEmail(), phone: '',
    consult: SURVEY_CONSULT[0], useful: '', worry: '', slots: 'ある', increase: SURVEY_INCREASE[0]
  });
}

/**
 * トリガーで15分ごとに実行：前日・当日のリマインドメールを送る
 * 送ったら「前日リマインド」「当日リマインド」の列に送信日時を書き込み、二重に送らない
 */
function sendReminders() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    var sheet = getSheet_();
    var last = sheet.getLastRow();
    if (last < 2) return;
    var values = sheet.getRange(2, 1, last - 1, HEADERS.length).getValues();
    var now = new Date().getTime();

    values.forEach(function (r, i) {
      var key = dateKeyFromLabel_(r[COL['参加希望日']]);
      if (!key) return;
      var start = new Date(DATES[key].start).getTime();
      if (now >= start) return;
      var d = { name: r[COL['お名前']], email: r[COL['メールアドレス']], date: key };
      if (!d.email) return;
      var rowNo = i + 2;

      var sameDayFrom = start - CONFIG.SAME_DAY_MINUTES * 60 * 1000;
      if (now >= sameDayFrom) {
        if (!r[COL['当日リマインド']]) {
          sendAndMark_(sheet, rowNo, COL['当日リマインド'], d, 'same');
        }
        return;
      }

      var dayBeforeFrom = dayBeforeTime_(key);
      // 前日の送信時刻を過ぎてから申し込んだ人には、申し込み直後の自動返信があるので前日分は送らない
      var received = parseReceived_(r[COL['申込日時']]);
      if (now >= dayBeforeFrom && !r[COL['前日リマインド']] && received < dayBeforeFrom) {
        sendAndMark_(sheet, rowNo, COL['前日リマインド'], d, 'before');
      }
    });
  } finally {
    lock.releaseLock();
  }
}

function sendAndMark_(sheet, rowNo, colIndex, d, kind) {
  try {
    sendReminder_(d, kind);
    sheet.getRange(rowNo, colIndex + 1).setValue(Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm'));
  } catch (err) {
    console.error('リマインドメールの送信に失敗しました: ' + d.email, err);
  }
}

function dayBeforeTime_(key) {
  var startText = DATES[key].start.slice(0, 10); // yyyy-MM-dd
  var day = new Date(startText + 'T00:00:00+09:00').getTime() - 24 * 60 * 60 * 1000;
  return day + CONFIG.DAY_BEFORE_HOUR * 60 * 60 * 1000;
}

function parseReceived_(v) {
  if (v instanceof Date) return v.getTime();
  var m = String(v).match(/^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return 0;
  return new Date(m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':' + m[6] + '+09:00').getTime();
}

function dateKeyFromLabel_(label) {
  var keys = Object.keys(DATES);
  for (var i = 0; i < keys.length; i++) {
    if (DATES[keys[i]].label === label) return keys[i];
  }
  return '';
}

function hasOpenDate_() {
  var now = new Date().getTime();
  return Object.keys(DATES).some(function (k) { return now < new Date(DATES[k].start).getTime(); });
}

function normalize_(data) {
  var utm = data.utm || {};
  var pref = str_(data.pref, 10);
  return {
    submissionId: str_(data.submissionId, 100),
    date: str_(data.date, 20),
    name: str_(data.name, 50),
    salon: str_(data.salon, 100),
    pref: PREFS.indexOf(pref) !== -1 ? pref : '',
    city: str_(data.city, 50),
    position: str_(data.position, 50),
    email: toHalf_(str_(data.email, 254)),
    phone: toHalf_(str_(data.phone, 20)),
    question: str_(data.question, 1000),
    agree: data.agree === true,
    utm: {
      utm_source: str_(utm.utm_source, 200),
      utm_medium: str_(utm.utm_medium, 200),
      utm_campaign: str_(utm.utm_campaign, 200),
      utm_content: str_(utm.utm_content, 200)
    }
  };
}

function validate_(d) {
  var f = {};
  if (!DATES[d.date]) f.date = '参加希望日を選択してください';
  else if (new Date().getTime() >= new Date(DATES[d.date].start).getTime()) f.date = 'この日の受付は終了しました。別の日をお選びください';
  if (!d.name) f.name = 'お名前を入力してください';
  if (!d.salon) f.salon = 'サロン名を入力してください';
  if (!EMAIL_RE.test(d.email)) f.email = 'メールアドレスの形式が正しくありません';
  if (!PHONE_RE.test(d.phone)) f.phone = '携帯電話番号の形式が正しくありません（例：090-1234-5678）';
  if (!d.agree) f.agree = 'プライバシーポリシーへの同意が必要です';
  return f;
}

// Zoomへの入り方（11月は名前・メールの入力で迷って入れない方が多かったため、毎回のメールに入れる）
function joinGuide_(startText) {
  return [
    '■参加の手順',
    '開始時刻の' + startText + 'の少し前に、上の参加URLを押してください。',
    '',
    '【パソコンで参加する方】',
    'Zoomのアプリをお持ちでない方は、表示される画面の「ブラウザから参加」を押すと、アプリなしで参加できます。',
    '',
    '【スマートフォンで参加する方】',
    'スマートフォンでは、Zoomのアプリが必要です。当日あわてないよう、前日までにインストールをお願いします（無料です。Zoomのアカウント登録は必要ありません）。',
    '・iPhoneの方：App Storeで「Zoom Workplace」と検索',
    '・Androidの方：Google Playで「Zoom Workplace」と検索',
    '',
    '当日は、次の順に進めてください。',
    '1. 上の参加URLを押す',
    '2. 英語で「Join meeting」と書かれた画面が開いたら、青い「Join from App」ボタンを押す',
    '   （「Zoomで開きますか？」などと出た場合は「開く」を押してください）',
    '3. 「名前とメールアドレスを入力」の画面で、「スクリーン名」にサロン名、「メールアドレス」にこのお申し込みと同じアドレスを入れて、「続行」を押す',
    '4. 音声の接続方法を聞かれたら「WiFiまたは携帯のデータ」（機種によっては「デバイスオーディオ」）を押す',
    '   ※これを押さないと、講師の声が聞こえません',
    '',
    '【参加時のお願い（カメラ・マイク・表示名）】',
    'このセミナーは、ほかの参加者の方と同じ画面に入るミーティング形式です。',
    '・カメラとマイクは「オフ」のままでご参加ください。お顔や声を出さずに参加できます。',
    '  （入室時に「ビデオなしで参加」と出たら、そちらを押してください。入室後は、画面下の「ビデオの開始／停止」「ミュート」で切り替えられます）',
    '・表示名（スクリーン名）は、お申し込みいただいたサロン名にしてください。参加の確認に使わせていただきます。表示名はほかの参加者の方にも見えます。',
    '・パソコンで名前やメールアドレスの入力を求められたら、このお申し込みと同じメールアドレスを入力してください。',
    '',
    '【当日つながらないとき】'
  ].concat(CONFIG.LINE_URL
    ? ['BEST SALON REPORTの公式LINEに、メッセージをお送りください。', CONFIG.LINE_URL]
    : ['このメールにご返信ください。']);
}

function footer_() {
  return [
    '■お問い合わせ',
    'BEST SALON REPORT',
    '株式会社P.C.C.',
    'メール：info@pccinc.jp',
    '',
    '※このメールは、セミナーにお申し込みいただいた方にお送りしています。',
    '※お心当たりのない場合や、今後のご案内が不要な場合は、上記までご連絡ください。'
  ];
}

function sendReply_(d) {
  var date = DATES[d.date];
  var subject = '【BEST SALON REPORT】無料オンラインセミナーのお申し込みありがとうございます';
  var body = [
    d.name + ' 様',
    '',
    'このたびは、BEST SALON REPORT 無料オンラインセミナーにお申し込みいただき、ありがとうございます。',
    '以下の内容でお申し込みを受け付けました。',
    '',
    '■セミナー名',
    CONFIG.SEMINAR_TITLE,
    '',
    '■参加日時',
    date.mail,
    '',
    '■参加URL（Zoom）',
    getZoomUrl_(d.date),
    ''
  ].concat(joinGuide_(date.startText), [
    '',
    '開催の前日と当日にも、参加URLをお送りします。',
    '',
    '■株式会社P.C.C.について',
    '講師が代表を務める会社です。当日までに、よろしければご覧ください。',
    CONFIG.SITE_URL,
    ''
  ], footer_()).join('\n');

  sendMail_(d.email, subject, body, CONFIG.REPLY_TO);
}

function sendReminder_(d, kind) {
  var date = DATES[d.date];
  var subject = kind === 'before'
    ? '【明日' + date.startText + '〜】' + CONFIG.SEMINAR_TITLE + 'のご案内'
    : '【本日' + date.startText + '〜】' + CONFIG.SEMINAR_TITLE + 'のご案内';
  var lead = kind === 'before'
    ? '明日、お申し込みいただいたセミナーを開催します。'
    : '本日、まもなくセミナーを開始します。';
  var body = [
    d.name + ' 様',
    '',
    lead,
    '下の参加URLから、お時間になりましたらご参加ください。',
    '',
    '■セミナー名',
    CONFIG.SEMINAR_TITLE,
    '',
    '■参加日時',
    date.mail,
    '',
    '■参加URL（Zoom）',
    getZoomUrl_(d.date),
    ''
  ].concat(joinGuide_(date.startText), [''], footer_()).join('\n');

  sendMail_(d.email, subject, body, CONFIG.REPLY_TO);
}

function sendNotify_(d) {
  var subject = '【BSRセミナー 12月】お申し込みがありました（' + DATES[d.date].label + '）';
  var body = [
    'BEST SALON REPORT 無料オンラインセミナー（2026年12月・ひとりオーナー向け）のLPからお申し込みがありました。',
    '',
    '受付番号：' + d.submissionId,
    '申込日時：' + d.receivedAt,
    '',
    '【参加希望日】',
    DATES[d.date].label,
    '',
    '【お名前】',
    d.name,
    '',
    '【サロン名】',
    d.salon,
    '',
    '【サロンの所在地】',
    (d.pref || d.city) ? (d.pref + ' ' + d.city).trim() : '（未入力）',
    '',
    '【役職】',
    d.position || '（未入力）',
    '',
    '【メール】',
    d.email,
    '',
    '【携帯電話番号】',
    d.phone,
    '',
    '【当日聞きたいこと】',
    d.question || '（未入力）',
    '',
    '【流入元】',
    'utm_source：' + d.utm.utm_source,
    'utm_medium：' + d.utm.utm_medium,
    'utm_campaign：' + d.utm.utm_campaign,
    'utm_content：' + d.utm.utm_content
  ].join('\n');

  // 返信すると申込者に届くようにする
  sendMail_(CONFIG.NOTIFY_TO, subject, body, d.email);
}

function sendMail_(to, subject, body, replyTo) {
  var options = { name: CONFIG.SENDER_NAME, replyTo: replyTo };
  if (CONFIG.FROM_ADDRESS) {
    options.from = CONFIG.FROM_ADDRESS;
    GmailApp.sendEmail(to, subject, body, options);
  } else {
    MailApp.sendEmail(to, subject, body, options);
  }
}

function getProps_() {
  var spreadsheetId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!spreadsheetId) {
    throw new Error('スクリプト プロパティに SPREADSHEET_ID を登録してください');
  }
  return { spreadsheetId: spreadsheetId };
}

function getZoomUrl_(dateKey) {
  var props = PropertiesService.getScriptProperties();
  var url = props.getProperty('ZOOM_URL_' + dateKey.replace(/-/g, '')) || props.getProperty('ZOOM_URL');
  if (!url) {
    throw new Error('スクリプト プロパティに ZOOM_URL_' + dateKey.replace(/-/g, '') + '（または ZOOM_URL）を登録してください');
  }
  return url;
}

function getSheet_() {
  var ss = SpreadsheetApp.openById(getProps_().spreadsheetId);
  return ss.getSheetByName(CONFIG.SHEET_NAME) || ss.insertSheet(CONFIG.SHEET_NAME);
}

function str_(v, max) {
  return (typeof v === 'string' ? v : '').trim().slice(0, max);
}

function toHalf_(s) {
  return s.replace(/[０-９Ａ-Ｚａ-ｚ＠．＿＋]/g, function (c) {
    return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
  }).replace(/[ー－―‐−]/g, '-');
}

// 「=」などで始まる入力が数式として動かないようにする
function safeCell_(v) {
  return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
