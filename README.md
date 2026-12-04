# 落單 App

網址：https://sachsyc.github.io/lokdaan/  （網頁 App 喺 docs/ 資料夾，由 app/ 用 `node scripts/build-pwa.mjs` 整出嚟）

落單、睇單（未做／已完成）、記錄、菜單編輯（有選項）。iPhone 同 Android 都用得。
開咗 Firebase 同步，幾部手機會即時共用同一份菜單同單；冇開就只存喺本機。

## 開 Firebase 同步（大約 10 分鐘，免費）

1. 去 https://console.firebase.google.com ，用 Google 帳號登入 →「建立專案」→ 改個名（例如 lokdaan）→ 唔使開 Google Analytics → 建立。
2. 左邊「Build／建構」→ **Authentication** →「開始使用」→ 揀 **電子郵件/密碼** → 開啟 → 儲存。
   再去「Users／使用者」分頁 →「新增使用者」：輸入舖頭帳號 email 同密碼（全店共用呢個帳號）。
3. 左邊 → **Firestore Database** →「建立資料庫」→ 位置揀 `europe-west2 (London)` → 「正式版模式」→ 建立。
   去「Rules／規則」分頁，將 `firebase/firestore.rules` 嘅內容貼上，**將 shop@example.com 改做你第 2 步嘅 email** →「發布」。
4. 左上角齒輪 →「專案設定」→ 落到「你的應用程式」→ 撳 `</>`（網頁）→ 改個名 → 註冊。
   會見到一段 `const firebaseConfig = { ... }`，成段複製。
5. 喺每部手機嘅 App：**菜單 → 設定／匯入 → 多部手機同步**，貼上 firebaseConfig、輸入 email 同密碼 →「開啟同步」。
   第一部機開同步時，會將佢個菜單上載；其他機開咗就會用同一個菜單。

離線時照可以落單、睇單；返到網絡會自動同步。單號由雲端分配，兩部機同時落單都唔會撞號。

## 開發

```bash
cd app
npm install
npx expo start                  # 開發
node scripts/build-pwa.mjs      # 網頁 App（加到主畫面）→ dist-web/
npx expo prebuild -p android && (cd android && ./gradlew assembleRelease)   # Android APK
eas build -p ios                # iPhone（要 Apple Developer 帳號）
```
