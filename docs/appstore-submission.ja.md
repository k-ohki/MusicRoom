# App Store 申請手順（おんがくルーム）

技術的な詳細は `README.md`、ストアに入力する文章は `store/metadata.md` を見てください。

## 0. 事前に必要なもの
- Mac と Xcode 16 以上、Node.js 20 以上
- Apple Developer Program の登録（年会費制）
- GitHub Pages（このリポジトリの Settings › Pages で Source を「GitHub Actions」にするだけ）

## 1. 自分用に書き換える（3か所）
1. **バンドルID**：`com.example.musicroom` を自分のもの（例 `com.yourname.musicroom`）に変更します。Xcode の Signing と `capacitor.config.json` の両方を同じにしてください。
2. **連絡先メール**：`site/privacy/index.html` と `site/support/index.html` の `you@example.com` を書き換えます。
3. **著作権表示**：`store/metadata.md` の `Your Name` を書き換えます。

## 2. ビルドしてアップロード
```bash
npm install
npx cap sync ios
npx cap open ios
```
Xcode で次の順に進めます。
1. App ターゲットの Signing & Capabilities でチームを選びます。
2. 実機で動かして、**マナーモードでも音が鳴る**ことを確かめます。
3. Product › Archive を選び、Distribute App › App Store Connect › Upload でアップロードします。

## 3. App Store Connect で入力
1. 「マイApp」で新規Appを作ります。主言語は**英語（米国）**、SKU は `musicroom-ios-001` です。
2. 英語と日本語のそれぞれに、`store/metadata.md` の名前・サブタイトル・説明・キーワードを貼ります。
3. スクリーンショットをアップロードします。
   - iPhone 6.9インチ：`store/screenshots/iphone69/en`（日本語ページには `ja`）
   - iPad 13インチ：`store/screenshots/ipad13/en`（日本語ページには `ja`）
4. カテゴリは「ミュージック」、サブカテゴリは「教育」です。年齢制限は 4+ です。キッズカテゴリには**入れない**でください。
5. Appのプライバシーは「**データの収集なし**」を選びます。プライバシーポリシーURLは `https://k-ohki.github.io/MusicRoom/privacy/`、サポートURLは `https://k-ohki.github.io/MusicRoom/support/` です。
6. 暗号化に関する質問は出ません（Info.plist で回答済みです）。
7. 審査メモに `metadata.md` 末尾の「App Review notes」を貼り、ビルドを選んで審査に提出します。

## 審査で気をつけること
- 「Webをアプリにしただけ」と見られないよう、オフラインで動く、端末上で音を作る、といった点を審査メモで説明しています。
- 曲（きらきら星、メリーさんのひつじ、よろこびの歌、かえるの合唱）はどれも著作権の切れたメロディで、歌詞は使っていません。
