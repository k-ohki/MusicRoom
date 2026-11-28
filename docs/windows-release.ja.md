# GitHub で Windows 版を公開する手順

Windows の PC がなくても、GitHub が代わりにビルドしてインストーラーを作ってくれます。

## 最初の1回
1. このリポジトリには必要なものがすべて入っています（Windows 版は `windows/src-tauri`、アプリ本体は `web/`）。
2. `Your Name`（`windows/src-tauri/Cargo.toml` と `tauri.conf.json`）と、バンドルID `com.example.musicroom`（`windows/src-tauri/tauri.conf.json`）を自分のものに書き換えます。

## リリースするとき
```bash
git tag v1.0.0
git push origin v1.0.0
```
1. Actions タブで「Release (Windows)」が動きます。10〜15分ほどで終わります。
2. Releases に**下書き**ができるので、中身を確かめて「Publish release」を押します。
3. 配布用の URL は `https://github.com/ユーザー名/リポジトリ名/releases/latest` です。

## 補足
- コード署名をしていないため、初回起動時に Windows の SmartScreen 警告が出ます。利用者には「詳細情報 → 実行」で起動できると伝えてください（README にも書いてあります）。
- 次のバージョンを出すときは、`package.json`・`windows/src-tauri/tauri.conf.json`・`windows/src-tauri/Cargo.toml` の version をそろえて上げてから、新しいタグを push します。
- アプリ本体は `web/` の1か所だけです。直せば Web 版・iOS 版・Windows 版のすべてに反映されます。
