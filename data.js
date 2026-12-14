/* 星環霸權 Starfall Dominion — 世界觀與戰役資料
 * 全為原創設定：原創陣營、原創角色、原創劇情。
 */

const LORE = {
  title: '星環霸權',
  subtitle: 'STARFALL DOMINION',
  era: '宇宙曆 2790 年',
  intro: [
    '人類離開母星已逾八百年。',
    '銀河獵戶臂上，兩個政體隔著一條名為「灰環」的星際塵埃帶對峙了一百四十年。',
    '一邊是以恆星王權為核心、由七大門閥瓜分軍權的赫利俄斯帝國。',
    '另一邊是議會早已被派系與選票綁架的環星共和聯邦。',
    '雙方都說自己在保衛文明。雙方都已經忘記為什麼開戰。',
    '這一年，兩個不被各自體制歡迎的軍人，同時走上了艦橋。'
  ]
};

const FACTIONS = {
  empire: {
    id: 'empire',
    name: '赫利俄斯帝國',
    short: '帝國',
    enName: 'Helios Empire',
    color: '#d9a441',
    colorDim: '#8a6a2a',
    accent: '#f5d98b',
    hull: '#3a3326',
    motto: '以實力定秩序',
    brief: [
      '恆星王權統治下的門閥帝國。七大門閥世襲艦隊指揮權，戰功由血統分配，平民軍官終身止步於中校。',
      '少數派改革軍人主張「以實力晉用」，被門閥視為叛亂的前兆。'
    ]
  },
  republic: {
    id: 'republic',
    name: '環星共和聯邦',
    short: '共和',
    enName: 'Ring Republic',
    color: '#4e9ecf',
    colorDim: '#2b5e7e',
    accent: '#9fd4f0',
    hull: '#23323c',
    motto: '主權在民，縱使民已倦',
    brief: [
      '擁有兩百餘個加盟星系的議會制聯邦。選舉週期支配著作戰計畫，遠征的規模往往取決於民調而非補給量。',
      '軍方內部對「為了選票而死的士兵」早有怨言，但沒有人敢說出口。'
    ]
  },
  selene: {
    id: 'selene',
    name: '賽勒涅自治商邦',
    short: '商邦',
    enName: 'Selene Free Ports',
    color: '#8fa88f',
    colorDim: '#5a6b5a',
    accent: '#c3d6c3',
    hull: '#2c352c',
    motto: '只要航路還通，旗幟是誰的都行',
    brief: [
      '夾在兩強之間的十一座自由港。不設常備艦隊，靠的是把兩邊的補給合約都簽下來。'
    ]
  }
};

/* ── 原創人物 ─────────────────────────────── */
const CHARACTERS = {
  horst: {
    id: 'horst', name: '瓦倫丁·馮·霍斯特', rank: '帝國軍 少將 → 元帥',
    faction: 'empire', age: 26,
    tag: '破格者',
    bio: '沒落男爵家的次子。十九歲進入艦隊，七年內從少尉升到少將——全靠無法被忽視的戰果。主張廢除門閥世襲指揮權，為此被七大門閥同時列為眼中釘。他不談理想，只談效率；但追隨他的人都知道，那其實是同一件事。',
    traitName: '集火指揮',
    traitDesc: '我方單位攻擊同一目標時，第二次之後的攻擊傷害 +15%。',
    palette: ['#d9a441', '#f5d98b', '#2a2418']
  },
  vest: {
    id: 'vest', name: '柯蕊娜·薇斯特', rank: '共和軍 准將 → 上將',
    faction: 'republic', age: 33,
    tag: '算帳的人',
    bio: '出身補給兵科，軍校成績中等，卻是全軍唯一能把一支潰散艦隊完整帶回來的人。她的戰術建立在一個不浪漫的前提上：戰爭是消耗品的分配問題。她痛恨這個結論，也痛恨自己太擅長運用它。',
    traitName: '拒止機動',
    traitDesc: '我方單位在補給線內撤退時不受追擊傷害，且回復 +5 士氣。',
    palette: ['#4e9ecf', '#9fd4f0', '#18242c']
  },
  /* 帝國配角 */
  reuss: { id:'reuss', name:'艾伯哈特·羅伊斯', rank:'帝國軍 上校', faction:'empire', tag:'老砲手',
    bio:'服役二十二年的平民出身砲術長。門閥擋住了他的升遷，霍斯特把他拔為分艦隊司令。他不說感謝，只是把命中率提高了四個百分點。',
    traitName:'齊射校正', traitDesc:'本單位砲擊射程 +1。', palette:['#b9893a','#e8c87a','#2a2418'] },
  dalmar: { id:'dalmar', name:'尤利安·達爾瑪', rank:'帝國軍 中校', faction:'empire', tag:'突擊隊長',
    bio:'陸戰隊出身，認為艦隊戰只是把人送到能用斧頭解決問題的距離。對霍斯特的忠誠近乎迷信。',
    traitName:'接舷強襲', traitDesc:'發起白刃戰時，我方小隊初始士氣 +20。', palette:['#a8703a','#dcae78','#2a2418'] },
  kessler: { id:'kessler', name:'齊格蒙特·馮·凱斯勒侯爵', rank:'帝國軍 上將', faction:'empire', tag:'門閥',
    bio:'第三門閥的當主。相信指揮權是血統的延伸，並且真心認為這對帝國最好。他並不愚蠢——這正是他危險的地方。',
    traitName:'門閥威權', traitDesc:'麾下單位士氣上限 +10，但潰敗時連鎖崩潰範圍擴大。', palette:['#8e7bb5','#c6b6e0','#241f2e'] },
  /* 共和配角 */
  oyelaran: { id:'oyelaran', name:'費米·奧耶拉蘭', rank:'共和軍 上校', faction:'republic', tag:'參謀',
    bio:'薇斯特的作戰參謀。能在十分鐘內算出任何方案的傷亡人數，並且堅持每次都唸出來給長官聽。',
    traitName:'戰場測算', traitDesc:'我方單位對敵側面／背面攻擊的加成提高 10%。', palette:['#4e9ecf','#9fd4f0','#18242c'] },
  nakamura: { id:'nakamura', name:'中村 久遠', rank:'共和軍 少校', faction:'republic', tag:'艦內防衛',
    bio:'艦內保安隊長。主張走廊比星空重要——因為艦隊是在走廊上丟掉的。',
    traitName:'封艙固守', traitDesc:'防守白刃戰時，艙門耐久 +50%。', palette:['#3d87b5','#86c4e4','#18242c'] },
  brandt: { id:'brandt', name:'席拉·布蘭特議長', rank:'共和聯邦 最高評議會議長', faction:'republic', tag:'政治',
    bio:'第四任期的議長。她很清楚遠征會失敗，但更清楚不遠征會落選。',
    traitName:'政治命令', traitDesc:'（敵對效果）我方被強制在指定回合內達成目標。', palette:['#6f8fa8','#b4cddd','#18242c'] }
};

/* ── 人物外貌 ─────────────────────────────
 * 供程序化肖像繪製使用。每位角色的髮型、眼色、眉形、表情與軍裝皆不同，
 * 目的是「看得出是誰」，而非寫實。
 *   style  髮型：swept 斜分 / back 後梳 / crop 平頭 / tied 束起 / bob 鮑伯 / short 短髮
 *   mouth  嘴型：smirk 似笑非笑 / flat 平 / firm 抿 / thin 薄 / soft 柔
 *   cap    軍帽：peaked 大盤帽 / side 船形帽 / none 無
 */
const FACES = {
  horst: {
    skin:'#edccab', shade:'#cfa782',
    hair:'#e8d079', hairDark:'#ad8f3c', style:'swept',
    eye:'#d8a33c', browAngle:-0.20, browThick:1.0, lidHeavy:0.1,
    mouth:'smirk', jaw:0.96, age:0.05, cap:'none', facial:'none', scar:false, fem:false,
    collar:'#d9a441'
  },
  vest: {
    skin:'#e3bb96', shade:'#c29876',
    hair:'#4a3a30', hairDark:'#2c211b', style:'tied',
    eye:'#7f93a4', browAngle:0.02, browThick:0.85, lidHeavy:0.35,
    mouth:'flat', jaw:0.92, age:0.30, cap:'none', facial:'none', scar:false, fem:true,
    collar:'#4e9ecf', eyebag:true
  },
  reuss: {
    skin:'#d8ab84', shade:'#b58a66',
    hair:'#9aa0a4', hairDark:'#6d7276', style:'crop',
    eye:'#6b7a66', browAngle:-0.06, browThick:1.45, lidHeavy:0.4,
    mouth:'firm', jaw:1.10, age:0.72, cap:'peaked', facial:'moustache', scar:false, fem:false,
    collar:'#b9893a'
  },
  dalmar: {
    skin:'#c89468', shade:'#a1734d',
    hair:'#2b2320', hairDark:'#171210', style:'crop',
    eye:'#8a5a30', browAngle:-0.26, browThick:1.25, lidHeavy:0.25,
    mouth:'firm', jaw:1.08, age:0.25, cap:'side', facial:'stubble', scar:true, fem:false,
    collar:'#a8703a'
  },
  kessler: {
    skin:'#e6c3a6', shade:'#c4a083',
    hair:'#cdd2d8', hairDark:'#9aa0a8', style:'back',
    eye:'#8e7bb5', browAngle:-0.10, browThick:0.9, lidHeavy:0.45,
    mouth:'thin', jaw:1.00, age:0.80, cap:'peaked', facial:'none', scar:false, fem:false,
    collar:'#8e7bb5'
  },
  oyelaran: {
    skin:'#8a5a3c', shade:'#6b4229',
    hair:'#1d1613', hairDark:'#0f0b09', style:'crop',
    eye:'#4a3b30', browAngle:-0.04, browThick:1.1, lidHeavy:0.2,
    mouth:'flat', jaw:1.00, age:0.30, cap:'none', facial:'none', scar:false, fem:false,
    collar:'#4e9ecf'
  },
  nakamura: {
    skin:'#e5c09c', shade:'#c29d7b',
    hair:'#201b18', hairDark:'#100d0b', style:'short',
    eye:'#3b322c', browAngle:-0.08, browThick:1.05, lidHeavy:0.25,
    mouth:'firm', jaw:1.02, age:0.22, cap:'none', facial:'none', scar:false, fem:false,
    collar:'#3d87b5'
  },
  brandt: {
    skin:'#e8c6a8', shade:'#c6a386',
    hair:'#ddd6c4', hairDark:'#a9a090', style:'bob',
    eye:'#6f8fa8', browAngle:0.08, browThick:0.75, lidHeavy:0.3,
    mouth:'soft', jaw:0.90, age:0.62, cap:'none', facial:'none', scar:false, fem:true,
    collar:'#6f8fa8'
  }
};

/* ── 艦種 ─────────────────────────────── */
const SHIP_CLASSES = {
  flagship: { id:'flagship', name:'旗艦', hp:160, atk:34, rng:3, mv:2, morale:120,
    desc:'艦隊的神經中樞。失去旗艦，周圍單位士氣連鎖崩潰。', silhouette:'flagship' },
  battleship:{ id:'battleship',name:'戰艦', hp:140, atk:30, rng:2, mv:2, morale:100,
    desc:'正面裝甲厚重，側面是它一生的弱點。', silhouette:'battleship' },
  cruiser:   { id:'cruiser',   name:'巡航艦',hp:95,  atk:22, rng:2, mv:3, morale:90,
    desc:'機動與火力的折衷。包圍戰術的主力。', silhouette:'cruiser' },
  carrier:   { id:'carrier',   name:'空母', hp:100, atk:14, rng:4, mv:2, morale:80,
    desc:'以艦載機進行超遠程打擊，但近身即廢。', silhouette:'carrier' },
  destroyer: { id:'destroyer', name:'驅逐艦',hp:60,  atk:16, rng:1, mv:4, morale:75,
    desc:'高速突擊艦。接舷白刃戰的首選。', silhouette:'destroyer' },
  marine:    { id:'marine',    name:'強襲揚陸艦', hp:85, atk:12, rng:1, mv:3, morale:95,
    desc:'滿載陸戰隊。接舷成功率大幅提高。', silhouette:'marine' },
  fortress:  { id:'fortress',  name:'要塞砲台', hp:260, atk:46, rng:4, mv:0, morale:140,
    desc:'不會移動，但射程內沒有安全的位置。', silhouette:'fortress' },
  /* 艦載機中隊：由空母發艦，在艦隊戰場上活動的輕型單位 */
  interceptorSq:{ id:'interceptorSq', name:'攔截機中隊', hp:34, atk:13, rng:1, mv:5, morale:70,
    desc:'獵殺敵方艦載機。對艦攻擊微弱，但艦砲也難以命中它。', silhouette:'squadron', squadron:'interceptor' },
  attackerSq:   { id:'attackerSq',    name:'攻擊機中隊', hp:38, atk:30, rng:1, mv:4, morale:70,
    desc:'掛載對艦兵器，可對戰艦造成重創。遇上攔截機則幾無還手之力。', silhouette:'squadron', squadron:'attacker' }
};

/* ── 戰機（空戰畫面用） ─────────────────────
 * spd 為每回合必須推進的格數範圍（動量：不能停留）；turn 為每回合可轉向的方位數。
 */
const FIGHTER_CLASSES = {
  interceptor: { id:'interceptor', name:'攔截機', hp:22, atk:11, rng:3, spd:[2,4], turn:3,
    desc:'輕快、轉向靈活。專門獵殺敵方艦載機，對艦攻擊力微弱。' },
  attacker:    { id:'attacker',    name:'攻擊機', hp:30, atk:9,  rng:3, spd:[1,3], turn:2,
    desc:'掛載對艦兵器，機身笨重。纏鬥中處於劣勢，必須靠護航。' },
  heavy:       { id:'heavy',       name:'重戰機', hp:38, atk:13, rng:3, spd:[1,3], turn:2,
    desc:'裝甲加厚的火力平台。轉不過攔截機，但扛得住。' },
  ace:         { id:'ace',         name:'王牌機', hp:26, atk:15, rng:3, spd:[2,5], turn:4,
    desc:'由老練飛行員駕駛。速度與轉向俱佳，咬尾後極難擺脫。' }
};

/* ── 武裝表現 ─────────────────────────────
 * 各艦種開火的動畫型態不同。
 *   charge 蓄能時間佔比　travel 彈體飛行時間佔比　bolts 發射數
 *   spread 散佈角度　width 光束粗細（格半徑倍數）
 */
const WEAPONS = {
  flagship:  { id:'salvo',   name:'主砲齊射', dur:1050, charge:0.30, travel:0.30, bolts:4, spread:0.30, width:0.17, impact:1.25 },
  battleship:{ id:'main',    name:'主砲',     dur:950,  charge:0.28, travel:0.28, bolts:3, spread:0.24, width:0.16, impact:1.15 },
  cruiser:   { id:'rapid',   name:'速射砲',   dur:760,  charge:0.10, travel:0.22, bolts:5, spread:0.20, width:0.085,impact:0.85 },
  destroyer: { id:'torpedo', name:'光矛',     dur:900,  charge:0.14, travel:0.52, bolts:1, spread:0,    width:0.13, impact:1.10 },
  marine:    { id:'burst',   name:'近接火力', dur:680,  charge:0.08, travel:0.20, bolts:3, spread:0.34, width:0.095,impact:0.80 },
  carrier:   { id:'strike',  name:'艦載機',   dur:1500, charge:0.12, travel:0.58, bolts:4, spread:0.5,  width:0,    impact:0.95 },
  fortress:  { id:'siege',   name:'要塞主砲', dur:1400, charge:0.46, travel:0.22, bolts:1, spread:0,    width:0.36, impact:1.70 }
};

/* 陣型 */
const FORMATIONS = {
  square:  { id:'square',  name:'方陣', icon:'■',
    desc:'全向防禦。受擊傷害 -20%，但攻擊 -10%，移動 -1。',
    atk:0.90, def:0.80, mv:-1, flankResist:0.5, rngBonus:0 },
  line:    { id:'line',    name:'橫陣', icon:'▬',
    desc:'正面火力展開。攻擊 +20%，側面受擊傷害 +25%。',
    atk:1.20, def:1.00, mv:0, flankResist:1.25, rngBonus:0 },
  wedge:   { id:'wedge',   name:'錐形陣', icon:'▲',
    desc:'突破陣型。攻擊 +35%、移動 +1，但受擊傷害 +20%。',
    atk:1.35, def:1.20, mv:1, flankResist:1.4, rngBonus:0 },
  crescent:{ id:'crescent',name:'半月陣', icon:'◡',
    desc:'包圍展開。射程 +1、側擊加成提高，但正面防禦 -10%。',
    atk:1.00, def:1.10, mv:0, flankResist:1.0, rngBonus:1 }
};

/* 地形 */
const TERRAIN = {
  void:     { id:'void',     name:'虛空',     move:1, cover:0,    color:null },
  asteroid: { id:'asteroid', name:'小行星帶', move:2, cover:0.25, color:'#4a4238',
    desc:'命中率下降，移動消耗加倍。' },
  gravity:  { id:'gravity',  name:'重力井',   move:3, cover:0,    color:'#3b2d4a',
    desc:'移動消耗極高，脫離需要一整回合。' },
  corridor: { id:'corridor', name:'迴廊',     move:1, cover:-0.15,color:'#2d3f4a',
    desc:'唯一可通行的狹窄航路，無法展開陣型，受擊傷害增加。' },
  nebula:   { id:'nebula',   name:'星雲',     move:1, cover:0.15, color:'#3a4a44',
    desc:'遮蔽視線：射程超過 2 的攻擊無法鎖定此處。' }
};

/* 白刃戰兵種 */
const TROOP_CLASSES = {
  marine:   { id:'marine',   name:'陸戰隊',   hp:46, atk:18, rng:1, mv:3, name2:'近戰突擊',
    desc:'磁軌斧近身戰專家。狹窄走廊中的王者。' },
  rifle:    { id:'rifle',    name:'槍兵',     hp:32, atk:14, rng:3, mv:2,
    desc:'離子步槍。隔著走廊壓制，但被貼身就完了。' },
  sapper:   { id:'sapper',   name:'工兵',     hp:34, atk:9,  rng:1, mv:2,
    desc:'可爆破艙門，也可封鎖艙門。破艙會造成真空殺傷。' },
  officer:  { id:'officer',  name:'指揮官',   hp:40, atk:13, rng:2, mv:3,
    desc:'相鄰友軍士氣 +15。倒下則全隊士氣驟降。' },
  guard:    { id:'guard',    name:'艦內衛兵', hp:40, atk:12, rng:2, mv:2,
    desc:'防守方專屬。在掩體後方防禦力顯著提高。' }
};

/* 以全域方式輸出，確保在 Android WebView 的 file:// 情境下也能載入 */
window.GAMEDATA = { LORE, FACTIONS, CHARACTERS, FACES, SHIP_CLASSES, WEAPONS, FIGHTER_CLASSES, FORMATIONS, TERRAIN, TROOP_CLASSES };
