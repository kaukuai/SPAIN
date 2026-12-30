// What the search box knows besides the itinerary itself: other names for the same thing,
// which stops sell what, and everyday things people look for in a shop.

// Any word of a row finds the others. The first one is what we call it in the app.
export const ALIASES = [
  // shops
  ['家樂福', 'carrefour'], ['英國宮', 'el corte inglés', 'corte inglés'], ['藥妝', '美妝', '化妝品', 'primor', 'druni', 'perfumería'],
  ['伴手禮', '紀念品', '禮物', '土產', '手信', 'souvenir'],
  // food
  ['火腿', '生火腿', 'jamón', 'jamon ibérico'], ['橄欖油', 'aceite de oliva'], ['起司', '乳酪', '起士', '芝士', '乾酪', 'queso', 'cheese'],
  ['杜隆', '杏仁糖', '牛軋糖', '杏仁牛軋糖', '圖隆', 'turrón'], ['巧克力', 'chocolate', '可可'], ['油條', '吉拿棒', '吉那棒', '吉拿圈', '西班牙油條', 'churros', 'porras', 'churrería'],
  ['海鮮飯', '西班牙飯', '西班牙海鮮飯', '燉飯', '米飯料理', 'paella', 'arroz'], ['蛋餅', '烘蛋', '馬鈴薯蛋餅', 'tortilla'], ['可樂餅', 'croquetas'],
  ['章魚', 'pulpo'], ['紅蝦', '大紅蝦', '蝦子', '蒜味蝦', 'gambas', 'carabinero'], ['生蠔', '牡蠣', 'ostras', 'oyster'], ['炸魷魚', '魷魚', '花枝', '小卷', 'calamares', 'chipirones'],
  ['淡菜', '孔雀蛤', '貽貝', 'mejillones'], ['罐頭', '海鮮罐頭', 'conservas'], ['鯷魚', 'anchoas'], ['烤乳豬', '乳豬', 'cochinillo'], ['鵝肝', '鴨肝', 'foie'],
  ['香腸', '臘腸', 'chorizo'], ['番紅花', '藏紅花', 'azafrán', 'saffron'], ['紅椒粉', '煙燻紅椒粉', 'pimentón', 'paprika'], ['松露', 'trufa', 'truffle'],
  ['洋芋片', '薯片', '馬鈴薯片', 'patatas fritas', 'bonilla'], ['酥餅', '聖誕酥餅', '杏仁酥', 'polvorones', 'mantecados'], ['薄餅', '薄脆餅', 'inés rosales', 'tortas de aceite'],
  ['起司蛋糕', '乳酪蛋糕', '巴斯克蛋糕', 'cheesecake', 'tarta de queso'], ['布丁', '烤布蕾', '焦糖布丁', 'crema catalana'], ['冰淇淋', '雪糕', '義式冰淇淋', '冰品', '冰', 'gelato', 'gelateria', 'helado'],
  ['三王蛋糕', '國王餅', '國王蛋糕', 'roscón'], ['披薩', '比薩', 'pizza'], ['漢堡', 'burger', 'five guys'], ['牛排', 'chuletón', 'solomillo'], ['麵包', '可頌', '牛角', 'croissant', 'panadería', 'bakery'],
  ['塔帕斯', '小菜', '下酒菜', 'tapas'],
  // drinks
  ['紅酒', '葡萄酒', 'vino', 'wine', 'rioja', 'ribera del duero'], ['氣泡酒', '卡瓦', '香檳', 'cava'], ['雪莉酒', 'sherry', 'jerez'], ['苦艾酒', '威末', 'vermut', 'vermouth'],
  ['水果酒', '桑格利亞', 'sangría'], ['蘋果酒', 'sidra'], ['啤酒', '生啤', 'cerveza', 'beer', 'estrella'], ['咖啡', 'café', 'coffee', 'cortado'], ['柳橙汁', '柳丁汁', '橙汁', '果汁', 'zumo'],
  ['調酒', '雞尾酒', 'cocktail'],
  // things
  ['摺扇', '折扇', '扇子', 'abanico'], ['草編鞋', '草鞋', '麻編鞋', '漁夫鞋', '草編底鞋', 'espadrilles', 'alpargatas'], ['陶瓷', '磁磚', '瓷磚', '陶盤', 'azulejo', 'cerámica'],
  ['香水', '香氛', 'perfume'], ['巴薩', '球衣', '足球', 'barça', 'fcb'], ['棒棒糖', '加倍佳', 'chupa chups'], ['皮件', '皮革', '皮包', '包包', 'loewe', 're cuir'], ['防曬', 'isdin', 'fusion water'],
  ['安瓶', '精華液', '精華', 'martiderm', 'deliplus'], ['便便娃娃', '木頭娃娃', 'caganer', 'tió'], ['退稅', '免稅', 'tax free', 'tax refund', 'vat'],
  // places
  ['聖家堂', '聖家宗座聖殿', '聖家大教堂', 'sagrada família'], ['奎爾公園', '桂爾公園', '古埃爾公園', '格威爾公園', 'park güell', 'parc güell'], ['奎爾宮', '桂爾宮', '古埃爾宮', 'palau güell'],
  ['奎爾紡織村', '地下教堂', '桂爾紡織村', 'colònia güell', 'cripta'], ['巴特略之家', '巴特婁之家', '巴特羅之家', '巴特由之家', '龍之家', 'casa batlló'], ['米拉之家', '採石場', 'casa milà', 'la pedrera'],
  ['文森之家', '維森斯之家', '文生之家', 'casa vicens'], ['聖保祿醫院', '聖保羅醫院', '聖十字醫院', 'sant pau'], ['波蓋利亞市場', '博蓋利亞市場', '波格利亞市場', '博克利亞市場', 'boqueria'],
  ['格拉西亞大道', '感恩大道', 'passeig de gràcia', 'paseo de gracia'], ['蘭布拉', '蘭布拉大道', '流浪者大街', 'la rambla'], ['海灘', '沙灘', '海邊', '巴塞羅內塔', 'barceloneta', 'playa'],
  ['阿爾罕布拉', '阿罕布拉', '阿爾罕布拉宮', '紅宮', 'alhambra'], ['馬德里王宮', '馬德里皇宮', '皇宮', 'palacio real'], ['塞維亞王宮', '塞維利亞王宮', '阿卡薩', 'alcázar'], ['普拉多', '美術館', 'prado'],
  ['聖米格爾市場', 'san miguel'], ['太陽門', 'puerta del sol'], ['佛朗明哥', '佛拉明哥', '弗拉明戈', '佛朗明歌', 'flamenco'], ['畢卡索', '畢加索', '畢卡索美術館', '畢卡索博物館', '畢加索美術館', 'picasso'], ['高第', '高迪', 'gaudí'],
  // days out and getting around
  ['跨年', '倒數', '煙火', 'nochevieja'], ['葡萄', '12顆葡萄', 'uvas'], ['彌撒', '望彌撒', 'misa'], ['聖誕市集', '市集', 'mercado navideño'], ['燈飾', '聖誕燈', '點燈', 'luces'],
  ['飛機', '航班', '班機', '機場', 'airport', 'aeropuerto', 'flight'], ['高鐵', '火車', 'renfe', 'iryo', 'train'], ['巴士', '客運', '公車', 'alsa', 'autobús'], ['計程車', '接送', '包車', '叫車', '專車', 'taxi', 'uber', 'cabify'],
  ['住宿', '飯店', '旅館', '公寓', '民宿', 'hotel', 'airbnb'], ['廁所', '洗手間', '化妝室', 'toilet', 'wc', 'baño', 'servicios'], ['餐廳', '吃飯', '用餐', 'restaurante', 'restaurant'],
];

// Kinds of shops: a name, what to type into Google Maps, and the words that mean "I want that kind of shop".
export const KINDS = {
  super: { icon: '🛒', name: '超市', maps: 'supermercado', words: ['超市', '超級市場', '家樂福', 'carrefour', 'mercadona', '英國宮', 'el corte inglés', 'supermercado', 'supermarket', '採買', '買菜', 'lidl', 'aldi'] },
  market: { icon: '🧺', name: '市場', maps: 'mercado municipal', words: ['市場', '傳統市場', 'mercado', 'mercat', 'boqueria', '波蓋利亞市場'] },
  gift: { icon: '🎁', name: '紀念品店', maps: 'tienda de souvenirs', words: ['紀念品', '伴手禮', '紀念品店', '禮物', '送禮', '土產', '手信', 'souvenir'] },
  pharmacy: { icon: '💊', name: '藥局', maps: 'farmacia', words: ['藥', '藥局', '藥房', '藥品', 'farmacia', 'pharmacy'] },
  beauty: { icon: '🧴', name: '藥妝店', maps: 'perfumería Primor Druni', words: ['藥妝', '美妝', '藥妝店', '保養品', '化妝品', 'primor', 'druni', 'perfumería'] },
  fashion: { icon: '👗', name: '服飾鞋包', maps: 'tienda de ropa', words: ['衣服', '服飾', '買衣服', '鞋子', '鞋', '包包', '逛街', '購物', '精品', 'ropa', 'outlet'] },
  dept: { icon: '🏬', name: '英國宮百貨', maps: 'El Corte Inglés', words: ['英國宮', 'el corte inglés'] },
  mall: { icon: '🛍️', name: '購物中心', maps: 'centro comercial', words: ['百貨', '百貨公司', '購物中心', 'mall', 'arenas'] },
  craft: { icon: '🎨', name: '工藝與伴手禮店', maps: 'tienda de artesanía', words: ['手工藝', '工藝品', '手作'] },
  leather: { icon: '👜', name: '皮件店', maps: 'tienda de bolsos de piel', words: ['皮件', '皮革', '皮包'] },
  sweets: { icon: '🍬', name: '杜隆糖專賣店', maps: 'Torrons Vicens', words: ['vicens', 'torrons'] },
  football: { icon: '⚽', name: '巴薩官方店', maps: 'Barça Store', words: ['巴薩', '球衣', 'barça store'] },
  tech: { icon: '🔌', name: '手機與 3C 店', maps: 'tienda de móviles', words: ['3c', '電器', '手機店'] },
  bazar: { icon: '🏪', name: '雜貨店', maps: 'bazar', words: ['雜貨', '雜貨店', '五金', '十元店', 'bazar'] },
  atm: { icon: '🏧', name: '提款機', maps: 'cajero automático', words: ['提款機', 'atm', 'cajero'] },
  estanco: { icon: '📮', name: '菸草店 Estanco', maps: 'estanco', words: ['estanco', '菸草店'] },
};

// Which kinds of things each stop on the itinerary can offer. Museum shops keep the museum's hours.
export const SHOPS = {
  'madrid|Supermercado El Corte Inglés': { kinds: ['super', 'dept'] },
  'barcelona|Carrefour Market': { kinds: ['super'] },
  'madrid|Mercado de San Miguel': { kinds: ['market'] },
  'barcelona|Mercat de la Boqueria': { kinds: ['market'] },
  'madrid|Plaza Mayor': { kinds: ['gift', 'craft'], note: '聖誕市集與廣場周邊的紀念品店' },
  'madrid|Gran Vía': { kinds: ['fashion', 'beauty', 'pharmacy', 'gift', 'craft'], note: '整條街都是商店' },
  'madrid|Museo del Prado': { kinds: ['gift'], museum: true, note: '美術館商店' },
  'barcelona|Passeig de Gràcia': { kinds: ['fashion', 'beauty', 'pharmacy'], note: '巴塞隆納最主要的購物大道' },
  'barcelona|Avinguda de Gaudí': { kinds: ['gift', 'craft', 'pharmacy'], note: '聖家堂旁的步行街' },
  'barcelona|Basílica de la Sagrada Família': { kinds: ['gift'], museum: true, note: '聖家堂紀念品店' },
  'barcelona|Casa Batlló': { kinds: ['gift'], museum: true, note: '巴特略之家的商店' },
  'barcelona|Park Güell': { kinds: ['gift'], museum: true, note: '公園紀念品店' },
  'barcelona|Casa Milà / La Pedrera': { kinds: ['gift'], museum: true, note: '米拉之家的商店' },
  'barcelona|Museu Picasso': { kinds: ['gift'], museum: true, note: '美術館商店' },
  'barcelona|Arenas de Barcelona': { kinds: ['mall', 'fashion'], note: '住宿旁的購物中心' },
  'barcelona|El Born / Santa Maria del Mar': { kinds: ['fashion', 'gift', 'craft', 'leather'], note: '設計選物、皮件與小工作室' },
  'barcelona|Re-Cuir': { kinds: ['leather'], note: '皮件' },
};
// Days when shops are shut (museum shops and restaurants aside).
export const SHUT = { '2026-12-25': '聖誕節', '2027-01-01': '元旦' };

// Which kinds of shop have each wish. The price list says it in its own 「去哪買」 text (see kindsFromText).
export const WISH_KINDS = {
  'buy-saffron': ['super', 'market'], 'buy-espadrilles': ['fashion'], 'buy-abanico': ['craft'], 'buy-azulejo': ['craft'], 'buy-taracea': ['craft'], 'buy-perfume': ['beauty', 'dept'],
  'buy-violetas': [], 'buy-tio': ['craft'], 'buy-yemas': [], 'buy-tortas': ['super', 'dept'], 'buy-lantern': [], 'buy-fajalauza': [], 'buy-trencadis': ['gift'], 'buy-cava': ['super'], 'buy-barca': ['football'],
  'buy-turron': ['super', 'sweets', 'dept'], 'buy-olive-oil': ['super', 'dept'], 'buy-valor': ['super'], 'buy-chupa': ['super'],
  'buy-zara': ['fashion'], 'spa-mango': ['fashion'], 'spa-loewe': ['fashion', 'leather'], 'spa-massimo': ['fashion'], 'spa-primor': ['beauty'], 'spa-mercadona': ['super'], 'mad-primark': ['fashion'], 'spa-corteingles': ['super', 'dept'],
  'spa-camper': ['fashion'], 'spa-bimba': ['fashion'], 'bcn-desigual': ['fashion'], 'spa-oysho': ['fashion'], 'spa-zarahome': ['fashion'], 'spa-inditex': ['fashion'], 'spa-druni': ['beauty'],
  'spa-supermarket-feast': ['super'], 'spa-turron-tasting': ['super', 'sweets'], 'spa-polvoron': ['super'], 'spa-conservas': ['super', 'dept'], 'spa-roscon': ['super'], 'bcn-grapes': ['super', 'market'], 'bcn-cava-toast': ['super'],
  'bcn-born-design': ['leather', 'craft'],
};
export function kindsFromText(where) {
  const out = [];
  if (/超市|Mercadona/.test(where)) out.push('super');
  if (/El Corte/.test(where)) out.push('dept');
  if (/市場|Boqueria/.test(where)) out.push('market');
  if (/Farmacia/.test(where)) out.push('pharmacy');
  if (/Vicens/.test(where)) out.push('sweets');
  if (/Gran Vía|Passeig de Gràcia|Camper/.test(where)) out.push('fashion');
  return out;
}

// Everyday things that are not on the wish list: [emoji, 中文, 西文, kinds, other words, tip, last useful day]
export const STUFF = [
  ['💧', '飲用水', 'Agua mineral', ['super'], ['水', '礦泉水', '瓶裝水', '喝水'], '便宜的一公升半瓶裝在超市架子最下層；sin gas 是沒有氣泡的。'],
  ['🍪', '零食、餅乾', 'Snacks, galletas', ['super'], ['零食', '餅乾', '點心', '糖果'], ''],
  ['🥐', '隔天的早餐', 'Desayuno', ['super'], ['買早餐', '吐司', '備用早餐'], ''],
  ['🥛', '牛奶、優格、雞蛋', 'Leche, yogur, huevos', ['super'], ['牛奶', '優格', '雞蛋', '蛋'], ''],
  ['🍜', '泡麵', 'Fideos instantáneos', ['super'], ['杯麵', '拉麵', '方便麵'], ''],
  ['🍇', '跨年的 12 顆葡萄', 'Uvas de la suerte', ['super', 'market'], ['葡萄', '跨年葡萄', '無籽葡萄'], '12/31 商店會提早打烊，最晚當天下午以前買好；超市常有 12 顆裝的小罐頭。', '2026-12-31'],
  ['🪥', '牙膏、牙刷', 'Pasta y cepillo de dientes', ['super', 'pharmacy'], ['牙刷', '牙膏', '牙線'], ''],
  ['🧻', '面紙、衛生紙', 'Pañuelos, papel higiénico', ['super'], ['衛生紙', '面紙', '濕紙巾', '紙巾'], ''],
  ['🧼', '洗髮精、沐浴乳', 'Champú, gel de ducha', ['super', 'beauty'], ['洗髮乳', '沐浴乳', '肥皂'], ''],
  ['🧺', '洗衣精', 'Detergente', ['super'], ['洗衣', '洗衣粉', '洗衣球'], ''],
  ['💊', '感冒藥、止痛藥', 'Paracetamol, ibuprofeno', ['pharmacy'], ['感冒藥', '止痛藥', '胃藥', '腸胃藥', '暈車藥', '普拿疼', '喉糖', '生病'], '西班牙的藥只在藥局賣（綠色十字招牌），超市買不到。假日找「farmacia de guardia」值班藥局。'],
  ['🩹', 'OK 繃', 'Tiritas', ['pharmacy', 'super'], ['ok繃', '創可貼', '貼布', '水泡', '透氣膠帶'], '走到起水泡可以問「apósitos para ampollas」水泡貼。'],
  ['🧴', '乳液、護唇膏', 'Crema hidratante, cacao labial', ['pharmacy', 'beauty', 'super'], ['乳液', '護唇膏', '護手霜', '面膜'], ''],
  ['🧲', '磁鐵、明信片、鑰匙圈', 'Imanes, postales, llaveros', ['gift'], ['磁鐵', '明信片', '鑰匙圈', '杯墊', '冰箱貼', '小物'], ''],
  ['✉️', '郵票', 'Sellos', ['estanco'], ['寄明信片', '郵局'], '郵票在菸草店（招牌寫 Tabacs / Estanco）就能買，不用跑郵局。'],
  ['🏧', '提款、換歐元', 'Cajero automático', ['atm'], ['提款', '領錢', '換錢', '換匯', '現金', '歐元'], '機器問要不要換算成台幣時選「不要換算」（sin conversión），用歐元扣款通常比較划算。'],
  ['☂️', '雨傘', 'Paraguas', ['bazar', 'mall'], ['傘', '下雨', '雨衣'], ''],
  ['🔌', '轉接頭、充電線', 'Adaptador, cable USB-C', ['tech', 'bazar'], ['充電線', '充電器', '轉接頭', '插頭', '行動電源', '傳輸線'], ''],
  ['📶', 'SIM 卡、網路', 'Tarjeta SIM prepago', ['tech'], ['sim', 'sim卡', 'esim', '網卡', '上網'], ''],
  ['🧳', '行李箱、行李袋', 'Maleta, bolsa de viaje', ['mall', 'dept', 'bazar'], ['行李箱', '行李袋', '打包袋', '行李秤', '束帶'], ''],
  ['🧣', '圍巾、手套、毛帽', 'Bufanda, guantes, gorro', ['fashion'], ['圍巾', '手套', '毛帽', '帽子', '襪子', '發熱衣', '羽絨衣'], ''],
  ['👜', '皮件、包包', 'Bolso de piel', ['leather', 'fashion'], ['皮包', '包包', '皮夾', '皮帶', '背包'], ''],
  ['❤️', '跨年紅內衣', 'Ropa interior roja', ['fashion'], ['紅內衣', '紅內褲', '內衣', '內褲'], '西班牙人跨年穿紅色內衣討好運，12 月底服飾店常擺在門口。', '2026-12-31'],
];
