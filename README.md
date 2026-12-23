# 螢池

直式手機策略遊戲。從自己的蓮花派出螢火蟲，點亮整座夜裡的池塘。離線就能玩，沒有廣告，也不收費。

<p><img src="docs/home.png" width="240" alt="首頁"> <img src="docs/play.png" width="240" alt="遊戲畫面"> <img src="docs/levels.png" width="240" alt="選關"></p>

## 安裝

下載 [`dist/yingchi-1.0.apk`](dist/yingchi-1.0.apk)，在 Android 8.0 以上的手機點開安裝。只用到震動權限，不連網。

## 玩法

- 按住自己的金色蓮花，拖到另一朵再放開。對方數字歸零，花就換你開。
- 一次拖過好幾朵自己的花，可以一起出兵。連點兩下會全選。
- 胖蛙會吃掉飛過圈內的蟲，不分敵我，吃飽 14 隻會睡 6 秒。
- 四種道具不限次數：援軍、冰凍、護罩、驟雨。

共 40 關，另有三種難度的隨機池塘。

## 資料夾

| 位置 | 內容 |
|---|---|
| `game/` | 遊戲本體。`engine.js` 是規則，`index.html` 是畫面和操作 |
| `game/pick.js`、`game/sim.js` | 讓電腦試玩，用來調整難度 |
| `android/` | APK 外殼和打包程式 |
| `dist/` | 安裝檔 |

想在電腦上玩，直接用瀏覽器開 `game/index.html`。

## 重新打包

需要 `aapt`、`dalvik-exchange`、`zipalign`、`apksigner`、JDK 和 Android 23 平台檔（Debian、Ubuntu 可用 apt 安裝）。

```bash
cd android
export KEY=/簽章的位置/sign.jks
export KS_PASS=簽章密碼
./build.sh
```

簽章檔和密碼沒有放在這裡，請自己保管。新版要用同一個簽章，才能直接覆蓋安裝並保留進度。

改過 `game/` 之後，要先執行 `python3 assets.py`，把遊戲和字型重新放進 `android/assets/`。它需要 `fonttools`、`brotli`，以及 npm 上的 `@fontsource` 字型套件。

## 字型

安裝檔內嵌的字型採用 SIL Open Font License，授權全文在 `android/assets/FONT-LICENSES.txt`。
