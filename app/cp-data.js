// CP值達人: what is dramatically cheaper (or only edible) in Spain versus Taiwan.
// Items cp-01–cp-30 come from the team's own price sheet (Spain low/high €, Taiwan low/high NT$).
// cp-31+ were researched afterwards (2026-12); their Taiwan prices are import-channel estimates (est).
// Each item has a product photo in app/img/cp/<id>.jpg (credits in cp-photos.js) for finding it in shops.
//
// [id, cat, 中文, 西文, 規格, [€低, €高], [NT$低, NT$高], 可帶回 'yes'|'no', 帶回說明, 攻略, 去哪買, city, est?]

export const CP_RATE = 35.8; // default EUR→TWD from the sheet; each phone can change it

export const CP_CATS = [
  ['meat', '🥩 肉類火腿'], ['sea', '🦐 海鮮罐頭'], ['cheese', '🧀 起司乳品'], ['drink', '🍷 酒類飲品'],
  ['pantry', '🫒 食材零食'], ['sweets', '🍫 甜點伴手禮'], ['eats', '🍽️ 平價必吃'], ['beauty', '💄 藥妝保養'], ['fashion', '👟 服飾鞋包'],
];

const RAW = [
  ['cp-01', 'meat', '伊比利生火腿（黑標 Bellota）', 'Jamón Ibérico de Bellota', '超市真空包 50–100g', [4, 9], [650, 1400], 'no', '❌ 嚴禁帶回', '認明「黑標 100% Ibérico」；海關重罰20萬，當地每天超市買一包配酒吃爆！', 'Mercadona、El Corte Inglés 冷藏火腿區', 'spain'],
  ['cp-02', 'meat', '伊比利生火腿（餐廳現切）', 'Jamón Ibérico (Plato)', '餐廳現切一盤', [15, 26], [1500, 2400], 'no', '❌ 嚴禁帶回', '手切油脂入口即化，配雪莉酒或紅酒最銷魂。', 'Tapas 酒館、市場火腿攤', 'spain'],
  ['cp-03', 'meat', '伊比利豬里肌／風乾香腸', 'Lomo / Chorizo Ibérico', '超市 100g', [2.5, 5], [350, 650], 'no', '❌ 嚴禁帶回', 'Lomo（風乾里肌）瘦肉比例高、堅果油脂香氣極迷人。', '超市冷藏火腿區', 'spain'],
  ['cp-04', 'meat', '鴨肝／鵝肝磚', 'Bloc de Foie Gras', '超市 100g', [5, 8], [600, 950], 'no', '❌ 嚴禁帶回', '禽肉類不可帶回。在 Mercadona 買鴨肝磚配烤麵包與無花果醬，爽度破表。', 'Mercadona 冷藏區（聖誕季貨多）', 'spain'],
  ['cp-05', 'meat', '伊比利豬頰肉／豬肋眼', 'Carrillada / Secreto Ibérico', '餐廳主菜一份', [14, 22], [1200, 1800], 'no', '❌ 嚴禁帶回', '紅酒燉豬頰肉（Carrillada）入口即化，點餐必點！', '餐廳、Tapas 酒館', 'spain'],
  ['cp-06', 'meat', '西班牙烤乳豬', 'Cochinillo Asado', '餐廳單人份', [24, 32], [1800, 2500], 'no', '❌ 嚴禁帶回', '皮脆如餅乾、肉嫩多汁，去馬德里周邊必吃名菜。', 'Botín、Los Galayos（12/25–26 行程）', 'madrid'],
  ['cp-07', 'sea', '西班牙大紅蝦', 'Carabinero / Gamba Roja', '市場／餐廳單隻', [4, 8], [300, 500], 'no', '❌ 生鮮不可', '蝦膏濃郁到像液態起司，鐵板香煎撒海鹽最銷魂。', '市場海鮮吧、海鮮餐廳', 'spain'],
  ['cp-08', 'sea', '鵝頸藤壺（地獄海鮮）', 'Percebes', '市場／海鮮吧 250g', [15, 28], [2000, 3500], 'no', '❌ 生鮮不可', '台灣頂級餐廳極稀少且天價；海味極濃縮，水煮沾檸檬就超鮮甜。', 'La Boqueria、海鮮餐廳', 'spain'],
  ['cp-09', 'sea', '歐洲生蠔', 'Ostras Gallegas / Ostras', '傳統市場現開 1 顆', [2, 4.5], [180, 350], 'no', '❌ 生鮮不可', '在傳統市場立吞配一杯 €3 的 Cava 氣泡酒絕配！', '聖米格爾市場（12/24）、La Boqueria', 'spain'],
  ['cp-10', 'sea', '加利西亞章魚', 'Pulpo a la Gallega', '餐廳經典木盤', [14, 20], [850, 1300], 'no', '❌ 熟食不可', '厚切軟嫩章魚腳，淋初榨橄欖油與煙燻紅椒粉，馬鈴薯墊底吸汁。', 'Tapas 餐廳', 'spain'],
  ['cp-11', 'sea', '蒜煎竹蟶／白酒淡菜', 'Navajas / Mejillones', '市場／餐廳一大盤', [7, 12], [600, 900], 'no', '❌ 生鮮不可', '竹蟶在台灣少見，加蒜末橄欖油香煎超讚。', 'Tapas 餐廳、市場吧台', 'spain'],
  ['cp-12', 'sea', '精品海鮮罐頭', 'Conservas (Berberechos / Mejillones / Anchoas)', '精品老牌單罐', [4, 12], [280, 850], 'yes', '✅ 可託運帶回', '西班牙罐頭是藝術品！大推鳥蛤（Berberechos）、油漬淡菜與坎塔布連鯷魚。', 'El Corte Inglés 罐頭區、Quimet 類酒館', 'spain'],
  ['cp-13', 'cheese', '新鮮布拉塔起司', 'Burrata Fresca', 'Mercadona 250g', [2, 2.5], [280, 450], 'no', '❌ 需冷藏', '切開直接爆漿！配番茄、初榨橄欖油、黑胡椒神好吃，價差高達4–5倍。', 'Mercadona 冷藏起司區', 'spain'],
  ['cp-14', 'cheese', '曼徹格羊奶起司', 'Queso Manchego', '超市 200–250g', [3, 5], [450, 750], 'yes', '✅ 商業真空可', '推薦選熟成 6–12 個月的 Curado 或 Viejo 等級，堅果香氣濃郁。', '超市起司區（選真空包）', 'spain'],
  ['cp-15', 'cheese', '特色在地起司', 'Idiazábal / Cabrales / Torta del Casar', '超市 200g', [3.5, 7], [500, 1000], 'yes', '✅ 硬質真空可', '煙燻羊奶起司 Idiazábal 或流心起司 Torta del Casar 都很驚豔。', 'El Corte Inglés 起司櫃', 'spain'],
  ['cp-16', 'cheese', '希臘優格／焦糖布丁', 'Yogur Griego / Crema Catalana', '超市 4–6 入組', [1.5, 2.5], [240, 450], 'no', '❌ 需冷藏', '當地優格濃郁度接近乳酪，一組不到台幣百元，當每天早餐超省錢。', 'Mercadona 冷藏乳品區', 'spain'],
  ['cp-17', 'drink', '里奧哈／斗羅河岸紅酒', 'Rioja / Ribera del Duero', '超市 750ml 陳年款', [3.5, 9], [650, 1600], 'yes', '✅ 免稅限1.5L', '看酒標挑 Crianza 或 Reserva 等級幾乎不踩雷，超市價跟買飲料差不多。', '超市酒區', 'spain'],
  ['cp-18', 'drink', '卡瓦氣泡酒', 'Cava (Brut / Reserva)', '超市整瓶 750ml', [2.5, 6], [500, 950], 'yes', '✅ 免稅限1.5L', '跟香檳同為傳統瓶中二次發酵，價格卻只有香檳零頭！', '超市酒區', 'spain'],
  ['cp-19', 'drink', '雪莉酒', 'Jerez / Sherry (Fino / PX)', '超市整瓶 750ml', [5, 12], [850, 1800], 'yes', '✅ 免稅限1.5L', '安達魯西亞產地必喝！Fino 乾爽配火腿；PX 像葡萄乾蜂蜜超好喝。', '塞維亞酒館、超市酒區', 'sevilla'],
  ['cp-20', 'drink', '西班牙苦艾酒', 'Vermut', '超市 1 公升', [4, 8], [750, 1300], 'yes', '✅ 免稅限1.5L', '當地最潮餐前酒，加冰塊、柳橙片與綠橄欖超開胃，酒吧單杯約 €3。', '巴塞隆納 Vermuteria、超市', 'barcelona'],
  ['cp-21', 'drink', '在地精釀／拉格啤酒', 'Estrella Galicia / Alhambra Reserva 1925', '超市單瓶 330ml', [0.8, 1.5], [120, 240], 'yes', '✅ 免稅限1.5L', '綠瓶 Alhambra Reserva 1925 麥香濃郁必喝！酒吧小杯 Caña 也只要 €2。', '超市、酒吧（格拉納達點啤酒送 tapa）', 'spain'],
  ['cp-22', 'drink', '超市現榨純柳橙汁', 'Zumo de Naranja Natural', 'Mercadona 現榨 1L', [3, 3.5], [220, 320], 'no', '❌ 現榨不可', '超市內有自動現榨機，現壓現裝不加一滴水，甜度爆表。', 'Mercadona 蔬果區現榨機', 'spain'],
  ['cp-23', 'drink', '咖啡牛奶', 'Café con leche', '咖啡廳單杯', [1.5, 2.2], [120, 160], 'no', '❌ 現喝', '西班牙烘焙偏深厚，配番茄烤吐司或吉拿棒沾熱巧克力絕配。', '任何咖啡館、Bar', 'spain'],
  ['cp-24', 'pantry', '油漆桶洋芋片', 'Bonilla a la Vista', '150g 袋裝', [3.5, 4], [250, 320], 'yes', '✅ 可帶回', '洋芋片界愛馬仕！大桶 500g 約 €20（台賣$1,000+），買袋裝當地狂嗑最划算。', 'El Corte Inglés 超市', 'spain'],
  ['cp-25', 'pantry', '西班牙杜隆糖（名店）', 'Turrón (Vicens / 1880)', '名店 300g', [8, 14], [650, 1280], 'yes', '✅ 超推伴手禮', '西班牙版高級杏仁牛軋糖，冬季（12–1月）口味最齊全，超適合送禮！', 'Torrons Vicens 門市、El Corte Inglés', 'spain'],
  ['cp-26', 'pantry', '黑松露醬／松露油', 'Salsa / Aceite de Trufa Negra', '超市／專賣店 1 罐', [3, 7], [450, 950], 'yes', '✅ 加工罐裝可', '西班牙是全球最大冬季黑松露產地，冬天餐廳有現刨松露料理必點！', '超市、食品專賣店', 'spain'],
  ['cp-27', 'pantry', '特級初榨橄欖油', 'Aceite de Oliva Virgen Extra', '超市 1 公升', [7, 10], [750, 1300], 'yes', '✅ 可託運（防撞）', '推薦 Arbequina（果香柔和）或 Picual（濃郁微辣）品種；雪莉醋也很推。', '超市油品區', 'spain'],
  ['cp-28', 'pantry', '番紅花＆煙燻紅椒粉', 'Azafrán / Pimentón de la Vera', '番紅花 1g 裝', [4, 7], [550, 700], 'yes', '✅ 輕巧必買', '重量極輕價差極大！紅椒粉認明小鐵盒裝（分甜 Dulce／辣 Picante）。', '超市香料區、市場香料攤', 'spain'],
  ['cp-29', 'pantry', '馬科納杏仁／白蘆筍罐頭', 'Almendras Marcona / Espárragos Blancos', '杏仁 150g／蘆筍罐', [2, 5], [250, 650], 'yes', '✅ 可帶回', '馬科納杏仁被稱為「杏仁皇后」，油炸撒海鹽超涮嘴。', '超市堅果區、罐頭區', 'spain'],
  ['cp-30', 'pantry', '當季水果（草莓／甜柿／柳橙）', 'Fresas / Caqui Persimon / Naranjas', '超市 500g–1kg', [1.5, 3], [250, 450], 'no', '❌ 生鮮不可', '冬季盛產脆甜柿（Caqui Persimon）、柳橙與大顆草莓，超甜又便宜。', '超市蔬果區、市場', 'spain'],
  // ---- researched additions (Taiwan prices are estimates) ----
  ['cp-31', 'sweets', '聖誕酥餅（Estepa 名產）', 'Polvorones / Mantecados (La Estepeña)', '盒裝 240–650g', [3, 8.5], [350, 700], 'yes', '✅ 可帶回（易碎）', '入口即化的杏仁酥餅，西班牙聖誕限定；吃前先捏緊再打開才不會散成粉。El Corte Inglés 650g 綜合盒約 €8。', '超市聖誕甜點區（Dulces de Navidad）', 'spain', true],
  ['cp-32', 'sweets', '塞維亞橄欖油薄脆餅', 'Tortas de Aceite Inés Rosales', '6 片 180g', [2.5, 3.5], [220, 320], 'yes', '✅ 可帶回（易碎）', '1910 年塞維亞老牌，手工橄欖油薄餅撒糖與茴香，配咖啡一流。', 'El Corte Inglés、塞維亞超市', 'sevilla', true],
  ['cp-33', 'sweets', '無花果白蘭地巧克力', 'Rabitos Royale', '盒裝 142g（8–9 顆）', [6, 10], [600, 900], 'yes', '✅ 送禮首選', '整顆無花果包松露餡再裹巧克力，包裝精緻；一般超市少見，到 El Corte Inglés 找。', 'El Corte Inglés 超市', 'spain', true],
  ['cp-34', 'sweets', 'Valor 巧克力', 'Chocolate Valor (70% / a la Taza)', '100–300g 片裝／粉', [2, 4], [180, 320], 'yes', '✅ 可帶回', '西班牙國民巧克力，70% 黑巧克力與「熱巧克力專用片」（a la Taza）回家也能煮出濃稠 churros 沾醬。', '各大超市', 'spain', true],
  ['cp-35', 'sweets', 'Cola Cao 可可粉', 'Cola Cao Original', '罐裝 760g', [3.5, 5.5], [300, 450], 'yes', '✅ 可帶回', '西班牙人從小喝到大的早餐可可，帶回當伴手禮很有話題。', '各大超市', 'spain', true],
  ['cp-36', 'pantry', '鯷魚鑲橄欖', 'Aceitunas Rellenas de Anchoa', '罐裝 3 入組', [1.5, 3.5], [150, 280], 'yes', '✅ 罐頭可帶回', 'Tapas 吧必備小菜，La Española／Serpis 是經典牌子，鹹香下酒。', '超市罐頭區', 'spain', true],
  ['cp-37', 'pantry', '榅桲果醬磚', 'Dulce de Membrillo', '400g 盒裝', [1.5, 3], [250, 400], 'yes', '✅ 密封可帶回', '切片疊在曼徹格起司上是西班牙經典吃法，酸甜解膩。', '超市起司區旁', 'spain', true],
  ['cp-38', 'pantry', '炭烤紅椒罐', 'Pimientos del Piquillo', '玻璃罐 250–300g', [2, 4], [250, 400], 'yes', '✅ 密封可帶回', '納瓦拉炭烤甜紅椒，回家直接拌橄欖油或塞鮪魚就是一道 tapa。', '超市罐頭區', 'spain', true],
  ['cp-39', 'sweets', '超市杜隆糖（平價版）', 'Turrón de Jijona / Alicante (Hacendado, El Almendro)', '200–300g', [1.5, 3.5], [250, 400], 'yes', '✅ 可帶回', '軟的 Jijona（杏仁膏）、硬的 Alicante（整顆杏仁）；超市自有品牌 CP 值最高，名店版見 Vicens。', 'Mercadona 聖誕甜點區', 'spain', true],
  ['cp-40', 'eats', '平日午餐套餐', 'Menú del Día', '前菜＋主菜＋甜點＋飲料', [13, 16], [600, 900], 'no', '❌ 當地吃', '2025 年全國均價約 €14.2（馬德里約 €14.5–15）；週一到週五中午看店門口黑板。', '餐廳門口黑板寫 "Menú del día"', 'spain', true],
  ['cp-41', 'eats', '炸魷魚三明治', 'Bocadillo de Calamares', '一份', [3.5, 4.5], [200, 300], 'no', '❌ 當地吃', '馬德里平民美食，主廣場周邊小店最多，擠點檸檬或美乃滋。', '馬德里主廣場周邊（12/24–25）', 'madrid', true],
  ['cp-42', 'eats', '吉拿棒沾熱巧克力', 'Churros con Chocolate', '一份＋一杯', [4, 6], [250, 350], 'no', '❌ 當地吃', '早餐或宵夜都可以，粗的叫 Porras；一份兩人分剛好。', 'San Ginés（12/25）、格拉納達 Bib-Rambla（12/28）', 'spain', true],
  ['cp-43', 'eats', '格拉納達免費 Tapas', 'Tapa Gratis con la Bebida', '一杯飲料附一份 tapa', [2.5, 3.5], [300, 450], 'no', '❌ 當地吃', '格拉納達傳統：每點一杯就送一份小菜，越續杯菜越不同，一晚吃飽喝足很便宜。', '格拉納達酒館（12/28 La Sitarilla）', 'granada', true],
  ['cp-44', 'eats', '西班牙蛋餅', 'Tortilla de Patatas', '酒吧一塊 pincho', [2.5, 4], [250, 380], 'no', '❌ 當地吃', '馬鈴薯厚蛋餅，問 "¿Con cebolla?" 決定加不加洋蔥；早餐配咖啡最在地。', '任何 Bar 吧台', 'spain', true],
  ['cp-45', 'beauty', 'Mercadona 平價精華', 'Sérum Deliplus (Q10 / Ácido Hialurónico)', '10–30ml', [3.5, 9], [400, 800], 'yes', '✅ 液體放託運', '超市自有品牌，Q10 精華約 €3.5、玻尿酸 €6，西班牙媒體常報導缺貨；台灣買不到。', 'Mercadona 美妝區（Deliplus）', 'spain', true],
  ['cp-46', 'beauty', '西班牙藥局保養', 'ISDIN Fusion Water / Martiderm Ampollas', '防曬 50ml／安瓶 10 入', [18, 30], [1000, 1800], 'yes', '✅ 液體放託運', 'ISDIN 防曬、Martiderm 安瓶是台灣人掃貨清單常客；同一家藥局滿額可辦退稅。價格各店差異大，先比價。', 'Farmacia（綠色十字招牌）', 'spain', true],
  ['cp-47', 'fashion', 'Zara／Mango 等西班牙品牌', 'Zara / Mango / Massimo Dutti', '一件大衣或外套', [40, 90], [2000, 4500], 'yes', '✅ 可退稅', '西班牙是 Inditex 本國市場，價格通常是亞洲的約 6–7 成；結帳說 "Tax free, por favor" 辦退稅。', 'Gran Vía、Passeig de Gràcia', 'spain', true],
  ['cp-48', 'fashion', 'Camper 鞋', 'Camper', '一雙', [120, 200], [5500, 8500], 'yes', '✅ 可退稅', '馬略卡島起家的西班牙品牌，巴塞隆納 Passeig de Gràcia 有大店；記得攜帶護照辦退稅。', 'Camper 門市、El Corte Inglés', 'barcelona', true],
];

export const CP_ITEMS = RAW.map(([id, cat, zh, es, spec, eur, twd, bring, bringLabel, tip, where, city, est]) => ({ id, no: Number(id.slice(3)), cat, zh, es, spec, eur, twd, bring, bringLabel, tip, where, city, est: !!est, img: `img/cp/${id}.jpg` }));

export const CP_TIPS = [
  ['🛒 超市神級宵夜組合', '殺進 Mercadona 買「黑標火腿＋布拉塔起司＋鴨肝磚＋Rioja 紅酒＋草莓」，總價不到 €20（約 NT$716），台灣餐酒館吃同等規格破 NT$3,000！'],
  ['🍽️ 平日午餐點 Menú del Día', '西班牙餐廳平日中午常有 €12–€18 每日套餐，含前菜、主菜、甜點加一杯紅酒或啤酒，CP 值最高。'],
  ['🚫 絕對禁帶回台（重罰 20 萬）', '所有豬肉／禽肉製品（伊比利火腿、香腸、鴨肝）、新鮮水果、生鮮海鮮一律不可入境台灣，請在當地吃到爽！'],
  ['🧳 行李箱伴手禮黃金配置', '番紅花、煙燻紅椒粉、Vicens 杜隆糖、精品海鮮罐頭、黑松露油、真空硬質 Manchego 起司，以及每人 1.5L 免稅酒（剛好 2 瓶，年滿 18 歲）。'],
  ['🧾 退稅 Tax Free', '同一家店購物時出示護照請店家開退稅單，離境前在機場 DIVA 機器掃描；Zara、Camper、El Corte Inglés、藥局都可辦。'],
  ['📅 營業日提醒', 'Mercadona 週日、12/25、1/1 休息；聖誕夜與跨年夜傍晚提早關門，採買請排在平日白天。'],
];

// Average prices and "how many times cheaper" for one item at a given rate.
export function cpCalc(item, rate = CP_RATE) {
  const eur = (item.eur[0] + item.eur[1]) / 2, twd = (item.twd[0] + item.twd[1]) / 2, es = eur * rate;
  return { eur, es: Math.round(es), twd: Math.round(twd), ratio: Math.round((twd / es) * 10) / 10, save: Math.max(0, Math.round(twd - es)) };
}

// CP items as wish items so stamps, XP, badges and team sync just work.
export function cpWishes() {
  return CP_ITEMS.map(i => ({ id: i.id, type: i.bring === 'yes' && !['eats'].includes(i.cat) ? 'buy' : 'do', city: i.city, cities: i.city === 'spain' ? undefined : [i.city], emoji: CP_CATS.find(c => c[0] === i.cat)[1].split(' ')[0], title: i.zh, note: i.tip, points: 10, tags: ['CP值'], cp: true, save: cpCalc(i).save }));
}
