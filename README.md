# video-compressor

ブラウザの中だけで動画を圧縮するWebアプリです。動画は外部のサーバーに送信されません。処理はすべて、使っている端末の中で行われます。

公開先: https://yosshu.github.io/video-compressor/

## 使い方

1. 動画をドロップするか、「ファイルを選択」から選びます（1回に1つ）。
2. 画質、コーデック、解像度、音声の有無を選びます。今の設定での「圧縮後のサイズ予想」が自動で表示されます。初回は変換エンジン（約35MB）の読み込みに時間がかかります。
3. 「圧縮を開始」を押します。予想の計算が終わるのを待つ必要はありません。
4. 結果を確認して、「ダウンロード」で保存します。出力はMP4です。

初めて開いたときに、ページが1〜2回、自動で再読み込みされます。これはマルチスレッド機能を有効にするための正常な動作です。

### コーデックの違い

| コーデック | 特徴 |
|---|---|
| H.264 | 多くの機器で再生できる。初期値 |
| H.265 | 圧縮率が高い。時間がかかり、再生できない環境もある |

### サイズ予想の仕組み

動画の最大8か所を2秒ずつ、選んだ設定で実際に圧縮して、全体のサイズを見積もります。場面ごとの差が大きい動画ほど、予想の幅を広げます。あくまで目安で、実際のサイズが予想の範囲を外れることもあります。

## 制約

- **処理速度**: パソコン用の動画変換ソフトより遅くなります。長い動画や高解像度の動画には時間がかかります。
- **メモリ**: マルチスレッド版の変換エンジンは、起動時に約1GBのメモリを確保します。スマートフォンや大きな動画では、メモリ不足で失敗することがあります。目安として、500MB以上の動画では警告を表示します。
- **HDR動画**: 8ビットの映像に変換するため、色が薄く見えることがあります。
- **対応ブラウザ**: WebAssemblyのSIMDに対応した、新しいブラウザが必要です。動作を確認したのはパソコン版のChromium 159だけです。
- **H.265が選べない場合**: Service Workerを使えない環境（一部のプライベートウィンドウなど）では、マルチスレッド機能が使えません。その場合もH.264は使えますが、時間がかかります。

## 開発

Node.js 22.12以上（または24以上）が必要です。

```bash
npm ci
```

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバーを起動する |
| `npm run typecheck` | 型チェック |
| `npm test` | 自動テスト（Vitest） |
| `npm run build` | `dist/` に公開用のファイルを作る |
| `npm run preview` | `dist/` を `http://localhost:4173/video-compressor/` で配信する |

`npm run preview` は、GitHub Pagesと同じくCOOP/COEPヘッダーを付けません。公開前は、必ずこの方法でも動作を確認してください。問題が隠れるため、`vite.config.ts` でヘッダーを付けないでください。

### 仕組み

- `@ffmpeg/core-mt` はマルチスレッド版です。使うには `crossOriginIsolated` が `true` である必要があります。
- GitHub Pagesでは必要なヘッダーを設定できないため、`public/coi-serviceworker.js`（v0.1.7の配布ファイルそのまま）で付けています。
- `crossOriginIsolated` が `false` のときは、`@ffmpeg/core`（シングルスレッド版）を使います。こちらにはH.265のエンコーダが入っていません。

### テスト用の動画

`test-videos/` に置きます。動画ファイルはコミットしないでください（`.gitignore` で除外しています）。

```bash
mkdir -p test-videos
```

```bash
ffmpeg -f lavfi -i testsrc2=s=1280x720:r=30:d=5 -f lavfi -i sine=d=5 -c:v libx264 -b:v 6M -pix_fmt yuv420p -c:a aac test-videos/sample.mp4
```

## デプロイ

`main` ブランチにpushすると、GitHub Actions（`.github/workflows/deploy.yml`）が型チェック、テスト、ビルドを行い、GitHub Pagesに公開します。Actionsの画面から手動でも実行できます。

最初に一度だけ、リポジトリの Settings → Pages → Build and deployment → Source を「GitHub Actions」にしてください。

リポジトリ名を変える場合は、`vite.config.ts` の `base` も変えてください。

## ライセンス

Copyright (C) 2026 Yosshu

このアプリは **GPL-2.0-or-later**（GNU General Public License バージョン2、またはそれ以降）で公開しています。全文は [LICENSE](LICENSE) を見てください。無保証です。

### 使用しているライブラリ

| ライブラリ | 版 | ライセンス |
|---|---|---|
| [`@ffmpeg/ffmpeg`](https://github.com/ffmpegwasm/ffmpeg.wasm) | 0.13.0 | MIT |
| [`@ffmpeg/core`](https://github.com/ffmpegwasm/ffmpeg.wasm) | 0.13.0 | GPL-2.0-or-later |
| [`@ffmpeg/core-mt`](https://github.com/ffmpegwasm/ffmpeg.wasm) | 0.13.0 | GPL-2.0-or-later |
| [`coi-serviceworker`](https://github.com/gzuidhof/coi-serviceworker) | 0.1.7 | MIT |

`@ffmpeg/core` と `@ffmpeg/core-mt` は、FFmpeg、x264、x265（`core-mt` のみ）などをWebAssemblyに変換したものです。npmで配布されているファイルを、変更せずに使っています。ソースコードとビルド手順は [ffmpegwasm/ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) で公開されています。

開発時だけ使うもの: Vite（MIT）、Vitest（MIT）、TypeScript（Apache-2.0）
