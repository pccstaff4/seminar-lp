# BEST SALON REPORT 無料オンラインセミナー申し込みLP（2026年11月）

仕様：依頼書 LP_SPEC.md（リポジトリには載せず、手元で管理）

```
index.html          LP本体（HTML・CSS・JS）
assets/banner.jpg   メインバナー
assets/hashiguchi.jpg 登壇者写真
gas/Code.gs         申し込み受付（Google Apps Script）
```

## 設定値

| 場所 | 値 | 内容 |
| --- | --- | --- |
| `index.html` の `CONFIG.GAS_URL` | 設定済み | Apps Script をウェブアプリとして公開したときのURL（…/exec）。新しいデプロイを作るとURLが変わるので、更新は「デプロイを管理 → 編集 → 新バージョン」で行う |
| `index.html` の `CONFIG.LINE_URL` | `https://lin.ee/wntrqKD` | セミナー専用のLINE友だち追加URL（既存の無料相談LINEとは別） |
| Apps Script のスクリプト プロパティ `ZOOM_URL` | （コードには書かない） | ZoomウェビナーのURL（両日共通） |
| Apps Script のスクリプト プロパティ `SPREADSHEET_ID` | （コードには書かない） | 申し込みを保存するスプレッドシートのID |
| `gas/Code.gs` の `CONFIG.FROM_ADDRESS` | `info@pccinc.jp` | 自動返信・社内通知の送信元。s.mori のGmailに送信元エイリアスとして登録済み。空欄にすると s.mori@pccinc.jp から送信 |
| `gas/Code.gs` の `CONFIG.NOTIFY_TO` | `support@pccinc.jp` | 申し込みがあったことを知らせる社内向けメールの宛先（返信すると申込者に届く） |

申込締切は `index.html` と `gas/Code.gs` の `DEADLINE`（2026-11-27 19:00 日本時間。18:59まで受付）。変える場合は両方を同じ値にします。

## ローカルでの確認

```bash
python3 -m http.server 8000
```

ブラウザで http://localhost:8000/?utm_source=test を開きます。`GAS_URL` を入れるまでは、送信すると「送信できませんでした」と表示されます（ピクセルのイベントも発火しません）。

## Apps Script の設定（s.mori@pccinc.jp で作業）

1. Googleドライブで新しいスプレッドシートを作る（例：「BSRセミナー_2026-11_申込」）。共有は必要なメンバーだけにする
2. スプレッドシートのURL `https://docs.google.com/spreadsheets/d/【ここ】/edit` の【ここ】の部分（ID）を控える
3. メニュー「拡張機能 → Apps Script」を開き、`gas/Code.gs` の中身を貼り付けて保存
4. 左の歯車「プロジェクトの設定」→ いちばん下の「スクリプト プロパティ」→「スクリプト プロパティを追加」で次の2つを登録して保存
   - プロパティ `ZOOM_URL` ／ 値：ZoomウェビナーのURL
   - プロパティ `SPREADSHEET_ID` ／ 値：手順2で控えたID
5. 関数 `setupSheet` を選んで実行（初回は権限の許可を求められるので許可）。「202611申し込み」シートに見出し行ができる
6. 関数 `sendTestMail` を実行し、自分宛てに届く自動返信メールの文面を確認。続けて `sendTestNotify` を実行し、support@pccinc.jp に社内通知が届くことを確認
7. 「デプロイ → 新しいデプロイ → 種類：ウェブアプリ」。実行するユーザー：**自分**、アクセスできるユーザー：**全員**
8. 発行されたURLを `index.html` の `CONFIG.GAS_URL` に入れる

スクリプト プロパティが未登録のときは、申し込みを受け付けずにエラーを返します（参加URLのないメールを送らないため）。ZoomのURLを変えるときはスクリプト プロパティを書き換えるだけでよく、再デプロイは不要です。
`Code.gs` を直したときは「デプロイを管理 → 編集 → バージョン：新バージョン」で更新します（URLは変わりません）。
自動返信メール・社内通知の送信に失敗した場合でも申し込みは保存されます。失敗は Apps Script の「実行数」のログで確認できます。

## 公開前チェック

- ピクセルの「自動ウェブサイトマッチング」はピクセル全体の設定で、無料相談LPと共用のため**オンのまま**にしている（2026年10月判断）。セミナーLPはコード側（autoConfig オフ、フォームはJSで送信）で入力内容を送らないようにしており、テストイベントで「詳細マッチングのパラメーター」がIPアドレス・ユーザーエージェントだけであることを確認済み。LPを直したときは、テストイベントでメール・電話番号が送られていないか確認する
- テスト申し込み → スプシ保存・自動返信メール・完了メッセージを確認（テストの行は「テスト」と分かるようにする）
- イベントマネージャのテストイベントで PageView と CompleteRegistration が1回ずつ届くことを確認
- 入力エラーのまま送信してもイベントが発火しないことを確認
- スマホとPCで表示とボタンの動きを確認
- そのほか依頼書（LP_SPEC.md）「公開前チェック」の項目

---

# 2026年12月のLP（ひとりオーナー向け）

公開URL：https://pccstaff4.github.io/seminar-lp/202612/ （11月のLPはそのまま残す。準備中に使っていた /202701/ は /202612/ へ自動で移動する）

```
202612/index.html     LP本体（登壇者写真は ../assets/hashiguchi.jpg を共用）
202612/assets/        メインバナー（スマホ用 banner_sp.jpg 1080×1760、PC用 banner_pc.jpg 2000×1250）
202612/gas/Code.gs    申し込み受付・リマインドメール（11月とは別の Apps Script プロジェクト）
202701/index.html     /202612/ へ移動させるだけのページ
```

## 11月からの主な変更

- 開催日は2日間（12/21（月）19:00〜20:00、12/22（火）19:00〜20:00。どちらもライブ・同じ内容）。日付は `202612/index.html` の `CONFIG.DATES` と `202612/gas/Code.gs` の `DATES` の2か所で、同じ値にする
  - 開始時刻を過ぎた日は選べなくなり、2日とも過ぎるとフォームが「受付終了」になる
  - バナー画像にも日付が入っているので、日付を変えるときは画像も差し替える
- フォームに「サロンの所在地（都道府県・市区町村、任意）」を追加
- 前日（18:00以降）と当日（開始60分前から）のリマインドメールを自動で送る。送ったら「前日リマインド」「当日リマインド」の列に送信日時が入る
- 自動返信・リマインドのメールに、Zoomへの入り方の手順を入れた
- ピクセルのイベントに `content_name: 'BSRセミナー_2026-12'` を付け、マイクロCVとして `SeminarCTAClick`（「無料で参加を申し込む」ボタン）と `SeminarFormStart`（フォームの入力開始・1回だけ）を追加
- 事例に YouTube 動画（押したときだけ読み込む）

## Apps Script の設定（12月用）

1. 新しいスプレッドシートを作る（例：「BSRセミナー_2026-12_申込」）
2. 「拡張機能 → Apps Script」に `202612/gas/Code.gs` の中身を貼り付けて保存
3. スクリプト プロパティを登録
   - `SPREADSHEET_ID`：スプレッドシートのID
   - `ZOOM_URL`：ZoomのURL（2日とも同じURL）
4. `setupSheet` を実行（「202612申し込み」シートに見出し行ができる）
5. `setupReminderTrigger` を実行（15分ごとにリマインドを確認するトリガーができる）
6. `sendTestMail`・`sendTestReminders`・`sendTestNotify` を実行して文面を確認
7. 「デプロイ → 新しいデプロイ → ウェブアプリ」（実行するユーザー：自分、アクセス：全員）
8. 発行されたURLを `202612/index.html` の `CONFIG.GAS_URL` に入れる（入れるまでは送信すると「送信できませんでした」になる）

## 公開前チェック（12月用の追加分）

- テストイベントで `SeminarCTAClick`・`SeminarFormStart`・`CompleteRegistration` に `content_name: BSRセミナー_2026-12` が付いていること、メール・電話番号・所在地が送られていないことを確認
- テスト申し込みで、所在地がシートに入ること、自動返信メールにZoom URLが入ることを確認
- リマインドは `sendTestReminders` で文面を確認する
- 広告のURLには11月と別のutm（例：`utm_campaign=seminar_202612`）を付け、リンク先は `/202612/` にする
