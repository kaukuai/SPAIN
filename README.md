# 西班牙・口袋旅程

給手機與電腦使用的旅行 PWA，採最新版行程資料產生。

## 🎮 冒險地圖（首頁）

打開網站第一個畫面是 3D 玩具風格的西班牙：

- **真實地理**：底下是一張西班牙地圖（省界、主要河流、庇里牛斯山／內華達山脈、安達魯西亞橄欖園、拉曼查風車），馬德里、塞維亞、格拉納達、巴塞隆納以真實位置浮在地圖上，每座城市島的形狀就是該市的真實行政邊界（IGN 官方資料）。台灣島是台灣的形狀。
- **縮小版城市**：島上用「魚眼放大」呈現——舊城區放大、郊區壓縮，所以景點之間的方位跟真實一樣。有真實的河流（曼薩納雷斯河、瓜達幾維河、赫尼爾河）與橋、主要大道（格蘭大道、卡斯提亞大道、對角線大道、蘭布拉大道…）、公園（麗池、田園之家、蒙特惠克、科塞羅拉）、山丘（阿爾罕布拉、阿爾拜辛、提比達波），巴塞隆納擴建區是一格一格的切角街廓。街道兩旁會自動蓋滿房子，每座城市建築風格不同。
- **地標**：行程上的每個景點、餐廳、車站都有模型，另外加了太陽門、德波神廟、阿穆德納主教座堂、四塔、KIO 雙斜塔、伯納烏、黃金塔、都市陽傘、鬥牛場、塞維亞塔、格拉納達主教座堂、聖山洞穴、諾坎普、榮耀塔、凱旋門、提比達波、國家藝術博物館與魔幻噴泉。
- **四人旅行團**：導遊 **holyman** 舉著「HOLYMAN TOUR 西班牙團」旗子帶隊，**勳**（拿相機）、**ㄓㄒ**（背背包）跟 **33**（綁辮子的女生，團裡最矮）跟在後面跑；放大時頭上有名牌，點人物會說話。名字與外型在 `app/world/team.js`。
- **點建築**：團員繞過建築跑過去，抵達後依地點類型說話、鏡頭微轉，再彈出資訊卡（到訪時間、介紹、必點、注意事項、Google 地圖、相關願望、小知識問答）。
- **跨城市**：搭 AVE 高鐵（沿真實路線經雷亞爾城、哥多華）、巴士（經安特克拉）、飛機（格拉納達→巴塞隆納、台灣往返），抵達新城市會蓋「入境章」。
- **沉浸感**：馬路上有車和行人、海上有帆船和渡輪、海鷗在飛；依西班牙時間切換白天／黃昏／夜晚（夜裡窗戶與聖誕燈會亮）；連網時抓 Open-Meteo 即時天氣，下雨下雪會有粒子效果；12/31、1/1 夜晚巴塞隆納有煙火；鏡頭飛到另一座城市時會出現城市名稱橫幅；可開啟吉他背景音樂。
- **收集要素**：每座島散落金幣（走過去就會收），地標問答答對再加金幣；完成的城市入境章會出現在願望清單的集章簿。
- **拍紀念照**：📷 按鈕會隱藏介面、輸出加上明信片框與日期的照片，可儲存或分享。
- 拖曳移動、雙指縮放／旋轉（電腦用滾輪、右鍵拖曳旋轉）；低效能手機會自動降低解析度保持流暢。three.js 已放在 `app/vendor/three/`，離線也能開。

## 🧰 旅行工具（新分頁）

- **天氣**：四座城市即時天氣；出發前 16 天內顯示你們在每座城市那幾天的預報，更早則顯示 12 月平均氣溫。
- **匯率**：歐元⇄台幣換算，可一鍵更新網路匯率或自行輸入。
- **分帳**：記下誰付了什麼、誰要分攤，自動算出誰該給誰多少，可複製貼到群組（只存在這支手機）。
- **西文小抄**：打招呼、點餐、購物、交通、緊急用語，按 🔊 由手機念出西班牙文。
- **打包清單**與**緊急資訊**（112、外交部急難救助專線、護照遺失流程、防扒提醒）。

## ⭐ 願望清單

「願望」分頁是 holyman 西班牙團的 **100 件事**（依編號排列），另外保留 26 個補充推薦（含「台灣禁止攜帶肉製品入境」等提醒）。

- **快速瀏覽**：預設是一行一項的快速清單；可搜尋（編號、店名、關鍵字，會找全部城市）、依城市篩選（含「📍 今天」所在城市；多城市的願望會出現在每座城市）、依分類篩選（景點、美食、飲品、逛街、伴手禮、體驗、散步、拍照）、隱藏已完成，或切換成卡片模式。點一列可看說明、投票，有對應地點的還能「在冒險地圖上看」。
- **不知道做什麼時**：「現在」頁和「行程」頁會顯示當天城市的 3 個推薦；願望頁的扭蛋機會優先抽今天城市還沒完成的事。
- 完成就蓋章、得 XP 升級，有集章簿與成就（10／30／60／100 件、美食、品酒、逛街、高第、城市制霸…）。
- 要新增或修改願望，編輯 `app/data/wishlist.json`（一行一個願望），推送後網站自動更新；App 內自己新增的願望可用「團隊同步」共享。

## 🎮 冒險地圖的遊戲要素

- **今日挑戰**：任務卡上的 🌟 是當天城市的 3 個願望，點一下就蓋章；三個都完成可得 5 枚金幣。
- **金色星星**：浮在還有未完成願望的建築上方。
- **團隊衣櫃 👒**：用金幣（撿地圖金幣、答對地標問答、完成今日挑戰）幫四位團員換帽子：聖誕帽、貝雷帽、草帽、安達魯西亞寬簷帽、國王皇冠。
- 點地面會出現漣漪、抵達時有閃光，團員閒著會揮手或跳一下；白天黃昏夜晚會平順地轉換，海面有閃爍的陽光。

## 🧭 導航、住宿與訂位

- **每一站都能導航**：行程每張卡片右上角都有 🧭（地點）、🏨（住宿）或 ✈️（機場）按鈕，直接開啟 Google 地圖路線。「住宿→景點」這類移動會導到下一站，12/31 格拉西亞沿路加吃會把三間店串成一條路線，1/1 會列出兩間已訂午餐讓你選。
- **住宿（已內建，不用設定）**：四間住宿寫在 `app/lodging-data.js`（馬德里 Arenal Suites Madrid 12/24–12/26、塞維亞 Enjoy Plaza España 12/26–12/28、格拉納達 Sercotel Granada Suites 12/28–12/29、巴塞隆納 Inside Barcelona Apartments Princep 12/29–1/3），座標取自團員提供的 Google 地圖連結。所有「回住宿／入住／公寓」行程都有 🏨 導航，行程頁顯示「今晚住」，每日地圖有紫色「宿」標記，冒險地圖每座城市有 HOTEL 建築並列入當日任務；「🚕 給司機看」顯示西文大字。注意：拿到網址的人都看得到住宿位置。
- **「現在」頁快捷鍵**：🧭 下一站、🏨 回住宿、🚕 給司機看。

## 💰 CP值達人（願望清單分頁）

- `app/cp-data.js`：#1–30 為團員提供的「西班牙必吃必買價差總表」（西班牙低／高標 €、台灣低／高標 NT$、可否帶回、攻略），#31–48 為補充研究（聖誕酥餅、Inés Rosales、Rabitos、Valor、Menú del Día、格拉納達免費 tapas、Mercadona 精華、藥局保養、Zara、Camper），其台灣價為進口通路估計並標 *。
- 分頁可依分類、可否帶回、價差排序與搜尋；勾選「吃到／買到」累計「已現賺」（台灣均價 − 西班牙均價），匯率預設 35.8 可在各手機修改。成就新增「💰 CP值達人」「✈️ 把機票吃回來」。勾選狀態與願望一起團隊同步，不進入 100 件事、每日挑戰與城市制霸。
- 每項附商品照片（`app/img/cp/`，Open Food Facts 與 Wikimedia Commons 的 CC／公有領域圖片，作者與授權在 `scripts/data/cp-photo-credits.json` 與卡片圖說），由 service worker 預先快取，離線也能在超市比對。建置只允許 `img/cp/cp-NN.jpg` 這種 JPEG，其他圖片附件（例如票券掃描）仍會被擋下。
- 免稅酒：台灣自 2025/1/25 起每人（年滿 18 歲）1.5 公升、不限瓶數。

## 🍽️ 必點美食、景點介紹與地點成就

- `app/place-guide.js` 收錄行程中 36 間餐廳／小吃與 33 個景點：餐廳列出網路評論最常點的必點菜（中文＋西文菜名，可直接指給店員看）與點餐提示，景點有介紹、「不要錯過」與小知識。資料整理自 2026/11 的網路評論與美食指南（每間附來源連結），網路資料很少的店會標示為通用建議；菜單、價格以現場為準。
- 行程卡片會顯示「🏆 N 個成就」，展開後可直接按「完成」蓋章；地點成就共 69 個，算入願望 XP、集章簿與新成就徽章「📍 地點成就家」「🍽️ 必點達人」，團隊同步後全員共享。願望頁可用「📍 地點成就」分類篩選。冒險地圖的建築卡片也會顯示同樣的介紹。
- 新增或修改店家時，鍵值需和行程的 `cityId|nameEn` 完全一致（`tests/place-guide.test.mjs` 會檢查每個行程地點都有介紹）。
- **訂位標示**：餐廳在行程、城市總覽、冒險地圖都會標示 ✅ 已訂位／⚠️ 尚未訂位／🚶 不能訂・現場排隊／❔ 未確認；「旅程」頁有「🍽️ 餐廳訂位總覽」，尚未訂位的排最前面。判斷依據是行程備註，實際以餐廳確認信為準。

## 👥 團隊同步（免費資料庫）

願望清單的蓋章、投票、自己新增的願望，以及工具頁的分帳，可以在四個人的手機之間同步。資料存在 Vercel Marketplace 的 Upstash Redis 免費方案（不需信用卡），由 `api/sync.js` 讀寫；只看行程的朋友不受影響。

設定（只需做一次）：

1. Vercel 專案 → **Storage** → **Create Database** → 選 **Upstash**（Redis）→ 方案選 **Free** → 建立後按 **Connect Project** 連到這個專案（會自動加入 `KV_REST_API_URL`、`KV_REST_API_TOKEN` 等環境變數）。
2. 專案 **Settings → Environment Variables** 新增 `TEAM_CODE`，值是你們四人自訂的通關碼（例如一串不好猜的英文數字）。
3. **Deployments** → 最新一筆 → **Redeploy**，讓新的環境變數生效。
4. 四個人各自打開網站 →「願望」頁最下方「團隊同步」→ 輸入通關碼 → 連線。

每支手機開著時約 45 秒同步一次，回到前景也會立刻同步；同一筆資料以最後修改的為準。Upstash 免費資料庫若連續 30 天沒有使用會被封存，出發前偶爾打開一次 App 即可。

## 原有功能

- 依西班牙時區顯示現在與下一步；國際航段保留各機場時區。
- 西班牙 11 天，加上台灣出發與返抵共 13 個日期、219 段行程；活動展開後有介紹、參觀重點或餐廳推薦與注意事項。
- 每日時間軸上方有可拖曳、雙指縮放與放大檢視的街道地圖，依序標示景點、餐飲、交通與淡色備選；點標記可看資訊、Google Maps 導航及跳到時間軸。
- 首頁四個城市可點開，依日期與時間顯示中文在前、外文在後的主要景點與餐廳；無固定時間的備選地點另外標示。
- 餐飲使用暖橘色、住宿使用紫色與文字標籤；每日地圖固定加上內建住宿的「宿」標記。
- 同行資料包匯入後，32 份附件與 11 張每日路線圖保存在裝置 IndexedDB。
- 分享行程版只提供行程與景點導航；網站輸出不含票券附件或 Drive 票券網址；住宿位置依團員要求內建於 `app/lodging-data.js`。
- 可安裝到手機主畫面；網站頁面由 Service Worker 提供離線支援。
- 日期錯誤、未購票、已購但原票未補及條件行程會分別顯示。
- 12/27 新餐飲與彈性甜點已同步；可下載 Murillo 11/25 與 El Paseíllo 11/27 訂位提醒，匯入行事曆後生效。
- 12/28 油條午餐、La Sitarilla 19:30 排隊與 20:00 用餐目標；Sexitana、99 Cheesecake 以淡字列在當日時間軸下方，不分配開始／結束時間。
- 10/16 v2 已重新讀取雲端高鐵、巴士與巴特略加購 PDF。Renfe AVE 02190 原票可離線開啟；票面總€121.20與先前提供€100.75分列待核，未擅改預算。含身分／付款核對資料的試算表只留Drive參考入口。
- 10/19 更新：12/23 18:40 桃園出發、1/4 14:00 返抵台灣及全部國際轉機航段；12/29 直赴住宿、20:00 El Glop 已訂與飯後家樂福；12/30 Puiggròs 早餐後直赴聖保祿、Hasta Los Andares／Sagradas Tapas 午餐、彈性 Five Guys 與 Vinitus 鵝肝牛排晚餐。10:00 聖保祿、14:30 聖家堂及 15:15 登塔時間維持原票。
- 10/21 更新：12/31 午餐後依序順路加吃三店、傍晚返宿與可略過的百貨晚餐；1/1 新早餐、米拉前 Mauri、Margherita 13:45／El Furacu 14:00 已訂午餐擇一、18:30 七扇門晚餐與 Paradiso 酒吧備案；1/2 教堂前 Galisteo 早餐備選及博蓋利亞海鮮攤。彈性地點可放在相應活動前後，沒有固定到店時刻，首頁城市總覽也依動線列出。
- 「旅程」提供 Sartoria Panatieri 12/1 查詢元旦訂位的全天行事曆下載；匯入手機行事曆後自行設定通知，不會在背景代訂或推播。午餐候選是同一時段的替代選擇，兩筆訂位都保留，未使用的一筆需依店家條款自行處理。
- 10/22 更新：1/2 奎爾宮改13:00彈性未購目標，午餐可略過或臨時簡餐；途中可逛Re-Cuir、15:30畢卡索博物館未購目標、19:00 Sagardi Argenteria已訂位。新增待購票入口，舊同行包的奎爾宮時段與待辦會同步更新。
- 11/24 更新（`scripts/data/itinerary-2026-11-24.json`）：依雲端票券資料夾核對，12/26 Prado 改為已購（15:45）；1/2 地下教堂已重新購票（10:00），舊日期原票作廢；奎爾宮仍未購，加註 12/31（四）西班牙時間 10:00 開放預約並新增行事曆提醒。
- 12/08 更新（`scripts/data/itinerary-2026-12-08.json`）：依團員「餐廳訂位與取消政策總表」核對 10 筆訂位——El Paseíllo 12/27 19:30 已訂、7 Portes 更正為 1/1 19:00（之後行程順延 30 分）、El Glop 與 Margherita 待補信用卡；每筆訂位加上管道、地址、聯絡、座位保留、取消規定，Botín €100（已預授權）、El Rinconcillo €40、El Glop €40、Margherita €80 標示違約金與免費取消期限，「旅程」頁訂位總覽列出改行程前要先處理的店家。訂位編號只留在確認信，不放公開網站。
- 12/08 第二次更新（`scripts/data/itinerary-2026-12-08b.json`）：Sartoria Panatieri 已訂 12/31 14:15 四位（Bodega Quimet 改為餐前 vermut、vermut 小館移到午餐後、1/1 披薩備選移除）；El Glop、Margherita 已補信用卡（違約金仍適用）；Murillo Café 12/25 不營業，改為聖誕午餐待訂（首選 El Perro y la Galleta）；Hasta Los Andares 無法訂位改現場候位（備案 Sagradas Tapas）；1/2 畢卡索後新增 Jon Cake，必試藍起司蛋糕。`itinerary_revision.py` 套用 eventDetails 後會重新依時間排序。
- 12/08 第三次更新（`scripts/data/itinerary-2026-12-08c.json`）：Sartoria 改訂 Gràcia 分店（Carrer de l'Encarnació 51，座標取自團員地圖連結）12/31 13:30 四位，Bodega Quimet 改為飯後 vermut；12/25 午餐改為彈性、不一定要吃，取消訂位提醒。
- 12/08 第四次更新（`scripts/data/itinerary-2026-12-08d.json`）：依雲端新增的機票電子行程單，MU709 改為 12/24 01:00 起飛（上海轉機 4 小時 35 分）、MU5007 改為 1/4 12:10（轉機 6 小時 40 分），航班加上行李額（東航託運 23kg＋手提 8kg；Vueling 無免費手提、託運 25kg）；奎爾宮改為 12/26 在西班牙版官網試訂。同行資料包由私人腳本產生，不進 Git。
- 12/14 更新（`scripts/data/itinerary-2026-12-14.json`）：12/24 晚上改為主廣場 DCorazón 平安夜晚餐（20:30 四位，已訂，地圖取自團員連結），飯後走到阿穆德納主教座堂參加子夜彌撒（Misa del Gallo，免費、建議 23:00 前入座，約 01:15 結束後走回住宿）；兩處都加上必點菜／景點介紹與地點成就。手機版 3D 畫面移除上方城市按鈕列（點地圖上的城市名稱一樣能切換），畫面不再擁擠。
- 12/21 更新（`scripts/data/itinerary-2026-12-21.json`）：12/25 兩段移動的名稱改掉已取消的 Murillo（Retiro→普拉多美術館周邊、午餐→CSIC）。
- 12/21 第二次更新（`scripts/data/itinerary-2026-12-21b.json`）：依四張 Booking 訂房確認單，在入住、寄物、退房各段加上入住時段提醒（馬德里 15:30–19:00、塞維亞到 00:00、格拉納達 15:00–22:00 且櫃台 10:00 才辦退房、巴塞隆納 15:00 起），「旅程」頁新增跟房東確認的行前提醒。地址、電話與訂房編號只留在私人手冊。
- 12/21 出發前總檢查（`scripts/data/itinerary-2026-12-21c.json`）：12/8 改了 MU709（01:00）與 MU5007（12:10）的起飛時刻，但航班卡的「各地時間」與兩段轉機說明仍寫 00:50／12:05，已同步更正；新增測試確保航班標示與實際起降時間一致。
- 12/23 3D 世界修正：上海獨立成一座島，出國、轉機、回程都搭飛機（不再從海上跑過去）；步行路線保證只走陸地與橋；消除重疊面造成的破圖、懸空零件、重複或互相穿插的建築；山丘讓開建築與道路；火車分節過彎；隊伍被建築擋住時顯示輪廓；補上「DAY 0」日期標示修正與回歸測試。
- 12/23 拍影片重播：入境章每次抵達都會蓋（蓋完才開地點卡）；「再去一次」會從上一站重新出發，飛機／火車完整重播；右側新增 🔄「今天重來／全部重置」。

已提供可直接由 GitHub 匯入 Vercel 的設定。公開行程連網後會自動更新，已匯入舊同行包的手機也會顯示最新安排；票券、私人提醒與離線路線圖需另匯入新版同行包。尚未在實體 iPhone Safari 測試。沒有伺服器帳號、多人即時同步、背景推播或 Google Drive 自動同步。

## GitHub → Vercel

1. 在 [Vercel 新增專案](https://vercel.com/new)，連接自己的 GitHub 帳號。
2. 選擇 **kaukuai/SPAIN**，Production Branch 使用 **main**（若還沒有 main，就選目前放這份程式的分支），Root Directory 保持倉庫根目錄。
3. 按 **Deploy**。倉庫的 `vercel.json` 已指定以下設定，不需要環境變數：

| 設定 | 值 |
| --- | --- |
| Framework Preset | Other |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Install Command | `npm ci --ignore-scripts --no-audit --no-fund` |

第一次部署後，Vercel 會提供 HTTPS 網址；之後 main 分支每次推送都會重新部署。Claude 在工作分支（`claude/...`）完成的修改會同時推送到 `main`；`Publish to main` GitHub Action 也會在測試與建置通過後自動把工作分支快轉合併到 `main`，所以同一個網址會自動更新，不需要到 Vercel 手動升級版本。四位同行者各自開啟網址、匯入同行資料包，再加入手機主畫面。給親友時分享同一個網址即可。

公開行程資料已存於 `app/data/share.json`，因此 Vercel 建置只需 Node，無須 Python、Excel、雲端環境路徑或私人票券。

## 本機開發與驗證

前端使用原生 HTML / CSS / JavaScript，沒有 npm 套件相依；地圖使用隨站提供的 Leaflet 1.9.4（BSD-2-Clause），3D 冒險地圖使用隨站提供的 three.js r170（MIT），不依賴外部 JS CDN。冒險地圖程式在 `app/world/`：`geo.js` 是投影與各城市的河流、道路、公園、山丘資料，`spain-map.js` 是 IGN 邊界資料，`layout.js` 排定建築位置，`city-builder.js` 蓋出每座城市，`models.js` 是建築模型，`party.js`／`team.js` 是四人團，`life.js` 是車流、天氣、煙火與金幣，`world.js` 負責場景、任務與移動。Node 22 或以上可直接建置。

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm start
```

`npm run build` 從 `app/` 與公開行程 JSON 產生 `dist/`，並檢查私人票券資料未被包含。`npm start` 是 Python 本機測試伺服器，Vercel 不會執行這個指令。

需要從 Excel 重新整理行程時，在包含規劃檔案的工作區使用：

```bash
python -m pip install -r requirements-build.txt
npm run data:update
```

這會讀取 `/workspace/spain-planning/latest-planning-state.json` 指向的 XLSM 與 JSON，更新 `app/data/share.json` 與 `dist/`。同行資料包另存 `/workspace/spain-planning/app-private/`，不在 Git 倉庫或網站中。

可指定其他來源與輸出路徑：

```bash
python scripts/build_app.py --planning /path/to/spain-planning --output /path/to/public-site
```

啟動伺服器後執行測試：

```bash
npm test
python -m pip install -r requirements-test.txt
npm run test:browser
npm run test:updates
npm run test:cities
npm run test:maps
# 有本機私人匯入包與 app-build-report.json 時：
python tests/travel_pack_browser_test.py
```

目前瀏覽器測試使用 `/usr/bin/chromium` 與本機 4173 連接埠。測試涵蓋西班牙／台灣跨日、列車精確切換時間、國際機場時區、資料包匯入、手機排版、飛航模式重開、離線 PDF 與路線圖，以及分享版資料分離。`test:updates` 自行啟動暫存伺服器，驗證舊版快取與同行包升級、連網刷新及離線保留。

## 每日互動地圖

`app/map-places.js` 保存逐一核對的公開景點／餐廳座標與來源，`map-data.js` 依當日最新行程、無固定時間地點及用餐替代選項產生標記。重複參觀同一景點只標一點；未知地址或分店不明的地點保留清單與 Google Maps 查詢入口，不推測座標。新增店家時同步加入對應 `cityId|nameEn` 的核實位置。住宿標記只來自 `app/lodging-data.js`（團員提供的連結），`map-places.js`／`share.json` 仍不放住宿。機場、車站與大型園區為區域位置，入口及航廈仍依票券與時間軸。

底圖使用 OpenStreetMap 標準圖磚，保留 OSM／Leaflet 歸屬資訊。僅請求使用者正在查看的範圍，遵循瀏覽器 HTTP 快取；不批次下載、不由 Service Worker 儲存離線底圖。圖磚請求使用 `strict-origin-when-cross-origin` Referrer Policy，依[供應商規範](https://operations.osmfoundation.org/policies/tiles/)提供網站來源。離線時仍可查看已快取的標記、地點清單與行程，底圖連線後恢復。地圖元件在行程刷新時沿用，以保留縮放與選取位置。

目前沒有設定 Google Maps API 金鑰，因此 App 內使用 OSM 多點總覽，各站另提供 Google Maps 店家／導航連結。若往後切換 Google 官方地圖，需先設定 Google Maps Platform 專案及受網域限制的金鑰，不能把未授權的 Google 圖磚當成底圖。

`npm run test:maps` 使用模擬圖磚測試 13 日標記、縮放／拖曳／雙指操作、放大視窗、位置待核、裝置資料分離與離線重開；不反覆請求第三方圖磚。

## 後續行程更新

1. 先更新規劃資料與 `latest-planning-state.json`。
2. 執行 `npm run data:update`，產生新的公開行程資料與同行資料包。
   活動說明取自 Excel 的「景點指南」「餐飲詳解」「餐次選擇」；未核實的推薦與營業資訊須保留來源與待確認文字。無固定時間地點存在規劃 JSON 的 `day_optional_stops`，不得加入 `days.events` 或填入假時段。
   `scripts/itinerary_revision.py` 會依序套用 `scripts/data/itinerary-*.json` 的已確認 App 修訂，避免從較早的 Excel 重建時把新餐飲、彈性地點與國際航段覆蓋掉。公開網站建置只讀 `app/data/share.json`。修訂檔不含私人附件、住宿名稱或地址。
3. 推送程式碼與 `app/data/share.json` 到 GitHub，Vercel 自動部署。App 在開啟、恢復連線、回到前景及每分鐘會檢查公開行程；也可按「旅程 → 檢查並更新行程」。
4. 同行者各自在「旅程 → 匯入新版資料」選擇新包以更新私人附件與提醒。已調整日期的舊離線路線圖會暫停顯示，避免使用舊路線；當日景點導航仍可開啟。
5. 檢查行程與同行附件的版本，再以飛航模式開啟一份票券。

行程完成標記只保留在各自裝置，不會修改供應商訂位或其他同行者的狀態。新版程式會在完成離線快取後載入；匯入資料或開啟附件期間可稍後按「開啟新版畫面」。

## 重建私人票券匯入包

`scripts/build_travel_pack.py` 使用最新私下核對的Excel、原件下載清單與目前公開行程，產生同行包。下載清單含來源 `id`、`path`、`name`、`localPath`、`sha256`、`downloaded`，僅能保存在規劃資料目錄；腳本不含個別Drive檔案ID，不會上傳附件或改寫公開行程。

```bash
python scripts/build_travel_pack.py \
  --workbook /workspace/spain-planning/Spain_2026_Travel_Timeline_1022.xlsm \
  --sources /workspace/spain-planning/review/pack-source-files-1022.json \
  --output /workspace/spain-planning/app-private \
  --international /path/to/international-itinerary.pdf
```

每日動線圖讀取輸出目錄上層的 `assets/YYYY-MM-DD-route.png`，需先完成文件匯出。VY1121原件若可取得，以 `--vueling /path/to/original.pdf` 加入；缺件會明確標示，不能製作假原票。恢復包可透過 `retainExistingTicketIds` 指定保留裝置內該票券已有的附件，僅保留實際存在的Blob，不保留不在清單內的舊票。新包不會覆蓋已有的VY1121與國際航班附件；尚無舊資料的裝置仍需補缺件。新下載的地下教堂舊日期原票仍標為待改訂。無可靠新版預算時顯示待核對；舊裝置已存的預算可沿用並註明尚未重新對帳。

匯入包、原件、清單與輸出報告一律置於Git倉庫外，不得放到Vercel。四位同行者各自下載JSON，先更新App，再到「旅程 → 匯入新版資料」選取。

## 同步 Excel 與旅行手冊

`scripts/export_travel_documents.py` 以目前公開行程、原Excel及私下保存的Drive檔案目錄產生新版XLSM、中文PDF、HTML手冊、票券連結索引與餐飲／待訂檢視。原Excel保留不覆寫；原預算頁明確標為歷史參考，沒有擅自重估新餐費或新增門票。每個彈性地點的開始、結束欄位留白。PDF使用系統Noto CJK字型，動線圖是非等比例示意，附各站導航。

```bash
python -m pip install -r requirements-documents.txt
python scripts/export_travel_documents.py \
  --source /path/to/original.xlsm \
  --inventory /path/to/private/drive-inventory.json \
  --output /workspace/spain-planning
```

匯出需要系統 `/usr/bin/chromium` 與Noto CJK字型。目錄JSON包含 `id`、`path`、`mime` 欄位，只在私人檔案中用來建立原票連結；可用 `--source-url`、`--drive-folder-url` 加入使用者提供的私下入口。原票網址、住宿地址、私人文件與目錄JSON不可提交Git。輸出路徑必須在倉庫外，網站只發佈 `app/` 的公開資料。餐飲與未訂票判斷來自 `scripts/travel_audit.py` 的本次已核對資料；往後若票況改變，需先更新核對結果，不能只改文件日期。

若網站仍顯示舊內容，先查看「旅程 → 行程更新」的版本及網站部署編號。網站的 `/version.json` 也提供 `sourceCommit`、`itineraryVersion` 與建置時間，可對照 GitHub 最新提交及 Vercel Deployments。端點不存在代表部署尚未包含此功能；到 Vercel 確認專案連接 `kaukuai/SPAIN`、Production Branch 為 `main`，最新提交已部署成功，必要時重新部署。

## 上線方式

公開網站是純靜態檔，可部署至提供 HTTPS 的靜態網站服務。支援網站子目錄，所有 App 路徑均為相對路徑。需提供正確 MIME 類型；`sw.js` 與 `data/share.json` 建議使用 `Cache-Control: no-cache`。

同行資料包交給四位同行者另行下載並匯入；親友只需網站網址即可看分享行程版。匯入操作只在手機內執行，未上傳票券。切換分享檢視不是密碼保護，手機內的同行資料仍由該裝置持有人存取。

網站首次開啟要連網。已匯入的行程、PDF、圖片與每日路線圖可離線使用；Google Maps 即時導航、Drive 與其他外部網站需要網路。瀏覽器可能清除儲存空間，請保留原資料包並在出發前測試。iPhone 用 Safari 分享選單加入主畫面；Android 用 Chrome 安裝。

旅客證件檔案未包含在資料包。原始票券及所有 XLSM/PDF 前版都保留在規劃資料目錄。
