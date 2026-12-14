/* 戰役劇本：兩條路線各 16 關（原創劇情）
 * 座標以 cell(c, r) 撰寫：c = 視覺上的欄（0..width-1），r = 列。
 */
(function () {
  'use strict';

  /* 平行四邊形地圖的欄列轉軸向座標 */
  function cell(c, r) { return { q: c - Math.floor(r / 2), r: r }; }
  function cells(list) { return list.map(([c, r]) => { const h = cell(c, r); return [h.q, h.r]; }); }

  /* 產生一支艦隊單位 */
  function U(side, faction, cls, c, r, opts) {
    const h = cell(c, r);
    return Object.assign({ side, faction, cls, q: h.q, r: h.r }, opts || {});
  }

  /* 批次產生同型艦列 */
  function line(side, faction, cls, startC, r, n, opts) {
    const out = [];
    for (let i = 0; i < n; i++) out.push(U(side, faction, cls, startC + i, r, opts));
    return out;
  }

  const E = 'empire', R = 'republic', S = 'selene';

  /* ══════════════════════════════════════
   *  帝國路線：瓦倫丁·馮·霍斯特
   * ══════════════════════════════════════ */
  const EMPIRE_ROUTE = [
    {
      id: 'e01', no: 1, title: '伊瑟隆星域 遭遇戰',
      subtitle: '宇宙曆 2790 年 3 月 · 灰環外緣',
      brief: '門閥把你的分艦隊推到最前線當誘餌。他們預期你會死得體面。',
      dialogue: [
        { who: 'kessler', text: '霍斯特少將，第十七分艦隊前出至伊瑟隆星域，吸引敵軍注意。' },
        { who: 'kessler', text: '這是一份榮譽。別辜負了它。' },
        { who: 'horst', text: '遵命。' },
        { who: 'reuss', text: '……閣下，那是要我們去死。' },
        { who: 'horst', text: '他要的是一具體面的屍體。我打算讓他失望。' }
      ],
      tutorial: ['點選我方艦隊 → 點亮格移動', '移動後點敵艦發動砲擊', '每個單位每回合只能行動一次'],
      width: 11, height: 12,
      playerCommander: 'horst', playerFaction: E,
      terrain: [],
      units: [
        U('player', E, 'flagship', 5, 10, { commander: 'horst', name: '霍斯特艦隊', facing: 2 }),
        ...line('player', E, 'cruiser', 4, 11, 2, { facing: 2 }),
        ...line('enemy', R, 'cruiser', 4, 1, 3, { facing: 5 })
      ],
      victory: { type: 'annihilate' },
      outro: [
        { who: 'reuss', text: '三艘巡航艦，全滅。我方無損。' },
        { who: 'horst', text: '記下來，羅伊斯。不是我們贏了，是他們把三艘船排成一條直線。' }
      ]
    },
    {
      id: 'e02', no: 2, title: '銀砂帶 伏擊',
      subtitle: '小行星帶會戰',
      brief: '小行星帶會降低命中率，但也能藏住整支艦隊。側面與背後的裝甲遠比正面薄。',
      dialogue: [
        { who: 'reuss', text: '敵軍正沿銀砂帶北緣航行，陣型是橫陣。' },
        { who: 'horst', text: '橫陣的正面火力最強——所以不要站在他們正面。' }
      ],
      tutorial: ['從側面攻擊：傷害 ×1.45', '從背後攻擊：傷害 ×1.80', '小行星帶提供 25% 遮蔽'],
      width: 12, height: 13,
      playerCommander: 'horst', playerFaction: E,
      terrain: [{ type: 'asteroid', cells: cells([[3,5],[4,5],[5,5],[6,5],[7,5],[4,6],[5,6],[6,6],[3,4],[7,6],[8,6]]) }],
      units: [
        U('player', E, 'flagship', 5, 11, { commander: 'horst', name: '霍斯特艦隊', facing: 2 }),
        ...line('player', E, 'cruiser', 3, 12, 2, { facing: 2 }),
        U('player', E, 'destroyer', 8, 11, { facing: 2 }),
        ...line('enemy', R, 'battleship', 4, 1, 2, { facing: 5, formation: 'line' }),
        ...line('enemy', R, 'cruiser', 7, 2, 2, { facing: 5 })
      ],
      victory: { type: 'annihilate' },
      outro: [
        { who: 'horst', text: '他們到最後都沒有轉向。' },
        { who: 'reuss', text: '轉向需要授權。授權在三百光年外的門閥手上。' }
      ]
    },
    {
      id: 'e03', no: 3, title: '凱爾特渡口',
      subtitle: '陣型的意義',
      brief: '敵軍兵力佔優。方陣能減傷，錐形陣能突破——選錯一次就會被包圍。',
      dialogue: [
        { who: 'reuss', text: '敵軍六艘，我方四艘。正面硬碰會被吃掉。' },
        { who: 'horst', text: '那就不要讓它變成正面。以錐形陣撕開一側，再從內部反擊。' }
      ],
      tutorial: ['方陣：減傷 20%、攻擊 -10%', '錐形陣：攻擊 +35%、移動 +1、受擊 +20%', '半月陣：射程 +1，利於包圍'],
      width: 12, height: 13,
      playerCommander: 'horst', playerFaction: E,
      terrain: [{ type: 'nebula', cells: cells([[2,6],[3,6],[2,7],[9,6],[10,6]]) }],
      units: [
        U('player', E, 'flagship', 5, 11, { commander: 'horst', facing: 2, formation: 'wedge' }),
        U('player', E, 'battleship', 4, 12, { facing: 2 }),
        ...line('player', E, 'cruiser', 6, 12, 2, { facing: 2 }),
        ...line('enemy', R, 'cruiser', 3, 1, 3, { facing: 5 }),
        ...line('enemy', R, 'battleship', 6, 2, 2, { facing: 5, formation: 'square' }),
        U('enemy', R, 'carrier', 9, 1, { facing: 5 })
      ],
      victory: { type: 'annihilate' }
    },
    {
      id: 'e04', no: 4, title: '第七要塞 外圍',
      subtitle: '射程之內沒有安全的位置',
      brief: '共和軍的要塞砲射程四格、不會移動。繞出射界，或者接受代價衝進去。',
      dialogue: [
        { who: 'reuss', text: '要塞主砲射程四格，貫穿力足以一擊癱瘓戰艦。' },
        { who: 'horst', text: '它不會動。這是它唯一的缺點，而這個缺點足夠了。' }
      ],
      tutorial: ['要塞砲射程 4、火力 46', '離開射程圈外機動，誘出護衛艦隊', '補給線外：戰力逐步衰減'],
      width: 13, height: 14,
      playerCommander: 'horst', playerFaction: E,
      supply: { player: [[cell(6,13).q, 13]] }, supplyRange: { player: 9 },
      terrain: [{ type: 'asteroid', cells: cells([[2,7],[3,7],[9,7],[10,7]]) }],
      units: [
        U('player', E, 'flagship', 6, 12, { commander: 'horst', facing: 2 }),
        ...line('player', E, 'battleship', 4, 13, 2, { facing: 2 }),
        ...line('player', E, 'cruiser', 8, 13, 2, { facing: 2 }),
        U('enemy', R, 'fortress', 6, 2, { name: '第七要塞', facing: 5 }),
        ...line('enemy', R, 'cruiser', 4, 4, 2, { facing: 5 }),
        U('enemy', R, 'carrier', 8, 4, { facing: 5 })
      ],
      victory: { type: 'annihilate' }
    },
    {
      id: 'e05', no: 5, title: '接舷：「不屈號」',
      subtitle: '白刃戰 初陣',
      brief: '達爾瑪主張，艦隊戰的意義只是把人送到能用斧頭解決問題的距離。今天他會證明這一點。',
      dialogue: [
        { who: 'dalmar', text: '閣下，敵旗艦主機已停。請准許接舷。' },
        { who: 'horst', text: '俘獲比擊沉有用。去吧。' },
        { who: 'dalmar', text: '走廊上見。' }
      ],
      tutorial: ['以驅逐艦／強襲揚陸艦貼近敵艦（距離 1）後發動接舷', '白刃戰中佔領艦橋即可俘獲敵艦', '工兵可爆破艙門，也可炸穿外殼造成真空殺傷'],
      width: 12, height: 13,
      playerCommander: 'horst', playerFaction: E,
      units: [
        U('player', E, 'flagship', 5, 11, { commander: 'horst', facing: 2 }),
        U('player', E, 'marine', 6, 12, { commander: 'dalmar', name: '達爾瑪突擊隊', facing: 2 }),
        ...line('player', E, 'destroyer', 3, 12, 2, { facing: 2 }),
        U('enemy', R, 'flagship', 6, 2, { name: '不屈號', facing: 5, objective: 'target' }),
        ...line('enemy', R, 'cruiser', 4, 3, 2, { facing: 5 })
      ],
      victory: { type: 'killTarget' },
      outro: [
        { who: 'dalmar', text: '艦橋拿下了。艦長自裁，副長投降。' },
        { who: 'horst', text: '善待俘虜。他們的指揮官沒有給他們撤退的選項。' }
      ]
    },
    {
      id: 'e06', no: 6, title: '灰環封鎖線',
      subtitle: '補給是戰爭的真正語言',
      brief: '深入敵境。離補給源越遠，火力與士氣都會衰減。這一課薇斯特比任何人都懂。',
      dialogue: [
        { who: 'reuss', text: '再往前就超出補給半徑了。' },
        { who: 'horst', text: '那就在補給半徑的邊緣打完它。' }
      ],
      tutorial: ['補給半徑外：火力衰減、士氣持續下降', '士氣歸零 → 單位潰走', '原地待命可回復士氣'],
      width: 13, height: 15,
      playerCommander: 'horst', playerFaction: E,
      supply: { player: [[cell(6,14).q, 14]] }, supplyRange: { player: 8 },
      terrain: [{ type: 'nebula', cells: cells([[5,7],[6,7],[7,7],[6,8]]) }],
      units: [
        U('player', E, 'flagship', 6, 13, { commander: 'horst', facing: 2 }),
        ...line('player', E, 'battleship', 4, 14, 2, { facing: 2 }),
        ...line('player', E, 'cruiser', 8, 14, 2, { facing: 2 }),
        U('player', E, 'carrier', 6, 14, { facing: 2 }),
        ...line('enemy', R, 'cruiser', 4, 2, 3, { facing: 5 }),
        ...line('enemy', R, 'battleship', 7, 3, 2, { facing: 5 })
      ],
      victory: { type: 'annihilate' }
    },
    {
      id: 'e07', no: 7, title: '奧瑞恩迴廊 突破',
      subtitle: '一條只能容納兩艘船並排的航路',
      brief: '迴廊中無法展開陣型，受擊傷害增加。但對面也一樣。',
      dialogue: [
        { who: 'reuss', text: '迴廊寬度僅容兩艦並進。陣型全部失效。' },
        { who: 'horst', text: '陣型失效的時候，剩下的就是誰先開火。' }
      ],
      width: 11, height: 16,
      playerCommander: 'horst', playerFaction: E,
      terrain: [
        { type: 'corridor', cells: cells([[4,5],[5,5],[6,5],[4,6],[5,6],[6,6],[4,7],[5,7],[6,7],[4,8],[5,8],[6,8],[4,9],[5,9],[6,9]]) },
        { type: 'asteroid', cells: cells([[1,6],[2,6],[8,6],[9,6],[1,8],[9,8],[2,9],[8,9]]) }
      ],
      units: [
        U('player', E, 'flagship', 5, 14, { commander: 'horst', facing: 2 }),
        ...line('player', E, 'cruiser', 4, 15, 3, { facing: 2 }),
        U('player', E, 'destroyer', 8, 14, { facing: 2 }),
        ...line('enemy', R, 'battleship', 4, 1, 2, { facing: 5, formation: 'square' }),
        ...line('enemy', R, 'cruiser', 4, 3, 3, { facing: 5 })
      ],
      victory: { type: 'escape', zone: cells([[4,1],[5,1],[6,1],[4,2],[5,2],[6,2]]), count: 2, limit: 14 },
      outro: [
        { who: 'horst', text: '通過了。帝國軍八十年來第一次。' },
        { who: 'reuss', text: '門閥會說這是他們的功勞。' },
        { who: 'horst', text: '讓他們說。等他們說完，我已經在更前面了。' }
      ]
    },
    {
      id: 'e08', no: 8, title: '卡爾納侯爵領 討伐',
      subtitle: '第一次，敵人穿著和你相同的制服',
      brief: '一位門閥當主拒絕交出艦隊指揮權。皇帝把平亂的任務交給你——這本身就是一個陷阱。',
      dialogue: [
        { who: 'kessler', text: '卡爾納拒絕交權。陛下命你平亂。' },
        { who: 'horst', text: '由我出手，門閥便會說我在清除異己。' },
        { who: 'kessler', text: '正是如此。你仍然會去，因為你別無選擇。' },
        { who: 'horst', text: '我會去。但不是因為沒有選擇。' }
      ],
      width: 13, height: 14,
      playerCommander: 'horst', playerFaction: E,
      units: [
        U('player', E, 'flagship', 6, 12, { commander: 'horst', facing: 2 }),
        U('player', E, 'battleship', 4, 13, { commander: 'reuss', facing: 2 }),
        U('player', E, 'marine', 8, 13, { commander: 'dalmar', facing: 2 }),
        ...line('player', E, 'cruiser', 5, 13, 2, { facing: 2 }),
        U('enemy', E, 'flagship', 6, 2, { name: '卡爾納侯爵艦隊', facing: 5, formation: 'square' }),
        ...line('enemy', E, 'battleship', 4, 3, 2, { facing: 5 }),
        ...line('enemy', E, 'cruiser', 7, 3, 2, { facing: 5 })
      ],
      victory: { type: 'annihilate' }
    },
    {
      id: 'e09', no: 9, title: '雙子星會戰',
      subtitle: '第一次交手',
      brief: '對面的指揮官不接受決戰。她會後退、切斷、消耗，並且讓你在補給線盡頭自己崩潰。',
      dialogue: [
        { who: 'reuss', text: '共和軍新任前線指揮官——柯蕊娜·薇斯特。補給兵科出身。' },
        { who: 'horst', text: '補給兵科。' },
        { who: 'reuss', text: '有問題嗎？' },
        { who: 'horst', text: '有。那是最難對付的一種。' },
        { who: 'vest', text: '霍斯特艦隊已進入預定海域。各艦按計畫後退三格。' },
        { who: 'oyelaran', text: '不交戰？' },
        { who: 'vest', text: '交戰。只是不在他選的位置。' }
      ],
      width: 14, height: 15,
      playerCommander: 'horst', playerFaction: E,
      supply: { player: [[cell(7,14).q, 14]], enemy: [[cell(7,1).q, 1]] },
      supplyRange: { player: 9, enemy: 12 },
      terrain: [{ type: 'asteroid', cells: cells([[3,7],[4,7],[10,7],[11,7],[6,8],[7,8]]) }],
      units: [
        U('player', E, 'flagship', 7, 13, { commander: 'horst', facing: 2 }),
        U('player', E, 'battleship', 5, 14, { commander: 'reuss', facing: 2 }),
        U('player', E, 'marine', 9, 14, { commander: 'dalmar', facing: 2 }),
        ...line('player', E, 'cruiser', 6, 14, 3, { facing: 2 }),
        U('enemy', R, 'flagship', 7, 2, { commander: 'vest', name: '薇斯特艦隊', facing: 5, formation: 'crescent', objective: 'target' }),
        U('enemy', R, 'battleship', 5, 3, { commander: 'oyelaran', facing: 5 }),
        ...line('enemy', R, 'cruiser', 6, 3, 3, { facing: 5 }),
        U('enemy', R, 'carrier', 10, 3, { facing: 5 })
      ],
      victory: { type: 'killTarget', turnLimit: 16 },
      outro: [
        { who: 'horst', text: '她退得太整齊了。整齊到像是在量距離。' },
        { who: 'reuss', text: '她確實在量。她量的是我們的補給線。' }
      ]
    },
    {
      id: 'e10', no: 10, title: '焦土的賽勒涅',
      subtitle: '中立是一種需要艦隊才能維持的立場',
      brief: '自由港同時替兩邊補給。門閥下令焚毀港區。你奉命執行——或者不。',
      dialogue: [
        { who: 'kessler', text: '燒掉賽勒涅第三港。斷了共和軍的補給中繼。' },
        { who: 'horst', text: '那裡有四十萬平民。' },
        { who: 'kessler', text: '那裡有敵軍的燃料。' },
        { who: 'horst', text: '……我會切斷港區的軍用泊位。民用區不動。' },
        { who: 'kessler', text: '你在為自己積累政治資本。' },
        { who: 'horst', text: '我在為帝國省下四十萬個理由去恨它。' }
      ],
      width: 13, height: 14,
      playerCommander: 'horst', playerFaction: E,
      terrain: [{ type: 'nebula', cells: cells([[5,6],[6,6],[7,6],[6,7],[5,7]]) }],
      units: [
        U('player', E, 'flagship', 6, 12, { commander: 'horst', facing: 2 }),
        ...line('player', E, 'cruiser', 4, 13, 3, { facing: 2 }),
        U('player', E, 'destroyer', 9, 13, { facing: 2 }),
        U('enemy', R, 'fortress', 6, 2, { name: '第三港 防衛砲台', facing: 5, objective: 'target' }),
        ...line('enemy', R, 'destroyer', 4, 4, 3, { facing: 5 }),
        ...line('enemy', S, 'cruiser', 8, 4, 2, { facing: 5, name: '商邦警備艦' })
      ],
      victory: { type: 'killTarget', turnLimit: 18 }
    },
    {
      id: 'e11', no: 11, title: '七家聯軍',
      subtitle: '門閥叛亂',
      brief: '七大門閥終於聯手了。他們的艦隊數量是你的兩倍，指揮權卻分散在七個互不信任的人手上。',
      dialogue: [
        { who: 'kessler', text: '霍斯特。你走得太快，也太遠了。' },
        { who: 'horst', text: '侯爵，您的七支艦隊有七套作戰計畫。' },
        { who: 'kessler', text: '那是七個家族的榮譽。' },
        { who: 'horst', text: '那是七個破綻。' }
      ],
      width: 15, height: 16,
      playerCommander: 'horst', playerFaction: E,
      units: [
        U('player', E, 'flagship', 7, 14, { commander: 'horst', facing: 2 }),
        U('player', E, 'battleship', 5, 15, { commander: 'reuss', facing: 2 }),
        U('player', E, 'marine', 9, 15, { commander: 'dalmar', facing: 2 }),
        ...line('player', E, 'cruiser', 6, 15, 3, { facing: 2 }),
        U('player', E, 'carrier', 10, 14, { facing: 2 }),
        U('enemy', E, 'flagship', 7, 2, { commander: 'kessler', name: '凱斯勒侯爵艦隊', facing: 5 }),
        ...line('enemy', E, 'battleship', 4, 3, 3, { facing: 5 }),
        ...line('enemy', E, 'cruiser', 8, 3, 3, { facing: 5 }),
        ...line('enemy', E, 'cruiser', 5, 5, 2, { facing: 5 }),
        U('enemy', E, 'carrier', 11, 4, { facing: 5 })
      ],
      victory: { type: 'annihilate' }
    },
    {
      id: 'e12', no: 12, title: '王都攻防',
      subtitle: '守住恆星王座所在的星系',
      brief: '叛軍繞過你直取王都。你必須在他們突破內環之前擋下來——這次是你在防守。',
      dialogue: [
        { who: 'reuss', text: '叛軍分遣艦隊已進入王都外環。' },
        { who: 'horst', text: '他們不打算贏，只打算讓帝國看見王座可以被威脅。' }
      ],
      width: 13, height: 14,
      playerCommander: 'horst', playerFaction: E,
      terrain: [{ type: 'gravity', cells: cells([[6,6],[6,7],[5,7]]) }],
      units: [
        U('player', E, 'flagship', 6, 10, { commander: 'horst', facing: 2 }),
        U('player', E, 'fortress', 6, 12, { name: '王都環防砲台', facing: 2 }),
        ...line('player', E, 'cruiser', 4, 11, 2, { facing: 2 }),
        U('player', E, 'battleship', 8, 11, { commander: 'reuss', facing: 2 }),
        ...line('enemy', E, 'battleship', 5, 1, 3, { facing: 5, formation: 'wedge' }),
        ...line('enemy', E, 'cruiser', 4, 3, 4, { facing: 5 })
      ],
      victory: { type: 'holdZone', zone: cells([[5,12],[6,12],[7,12],[5,13],[6,13],[7,13]]), turns: 10, breach: 2 }
    },
    {
      id: 'e13', no: 13, title: '凱斯勒的最後一擊',
      subtitle: '旗艦對旗艦',
      brief: '侯爵把全部殘存兵力集中在一點。他要的不是勝利，是體面的終結。',
      dialogue: [
        { who: 'kessler', text: '我這一生都相信秩序來自血統。' },
        { who: 'horst', text: '您相信的是秩序。錯的只是來源。' },
        { who: 'kessler', text: '……來吧。讓我看看實力是什麼樣子。' }
      ],
      width: 12, height: 13,
      playerCommander: 'horst', playerFaction: E,
      units: [
        U('player', E, 'flagship', 5, 11, { commander: 'horst', facing: 2 }),
        U('player', E, 'marine', 6, 12, { commander: 'dalmar', facing: 2 }),
        U('player', E, 'battleship', 3, 12, { commander: 'reuss', facing: 2 }),
        ...line('player', E, 'cruiser', 7, 12, 2, { facing: 2 }),
        U('enemy', E, 'flagship', 6, 2, { commander: 'kessler', name: '凱斯勒侯爵艦隊', facing: 5, objective: 'target', scale: 1.3 }),
        ...line('enemy', E, 'battleship', 4, 3, 2, { facing: 5, formation: 'square' }),
        ...line('enemy', E, 'cruiser', 7, 3, 2, { facing: 5 })
      ],
      victory: { type: 'killTarget' },
      outro: [
        { who: 'dalmar', text: '侯爵在艦橋上等我們。他穿著禮服。' },
        { who: 'horst', text: '以元帥禮安葬。門閥結束了，但他不是罪人——他只是來不及改變。' }
      ]
    },
    {
      id: 'e14', no: 14, title: '恆星之門 外圍',
      subtitle: '兩百年來無人攻破的要塞群',
      brief: '三座要塞砲台互相掩護，射界重疊。薇斯特的艦隊躲在它們後面。',
      dialogue: [
        { who: 'reuss', text: '三座要塞，射界完全重疊。沒有死角。' },
        { who: 'horst', text: '有。死角在它們之間——因為它們屬於三個不同的指揮序列。' }
      ],
      width: 15, height: 15,
      playerCommander: 'horst', playerFaction: E,
      supply: { player: [[cell(7,14).q, 14]] }, supplyRange: { player: 11 },
      terrain: [{ type: 'asteroid', cells: cells([[4,7],[5,7],[9,7],[10,7],[7,8],[6,8]]) }],
      units: [
        U('player', E, 'flagship', 7, 13, { commander: 'horst', facing: 2 }),
        U('player', E, 'battleship', 5, 14, { commander: 'reuss', facing: 2 }),
        U('player', E, 'marine', 9, 14, { commander: 'dalmar', facing: 2 }),
        ...line('player', E, 'cruiser', 6, 14, 3, { facing: 2 }),
        U('player', E, 'carrier', 11, 13, { facing: 2 }),
        U('enemy', R, 'fortress', 4, 2, { name: '門衛一號', facing: 5 }),
        U('enemy', R, 'fortress', 7, 1, { name: '門衛二號', facing: 5 }),
        U('enemy', R, 'fortress', 10, 2, { name: '門衛三號', facing: 5 }),
        ...line('enemy', R, 'cruiser', 6, 4, 3, { facing: 5 })
      ],
      victory: { type: 'annihilate', turnLimit: 24 }
    },
    {
      id: 'e15', no: 15, title: '恆星之門 決戰',
      subtitle: '兩個不被各自體制歡迎的人，終於在同一個座標上',
      brief: '她的艦隊比你少。她知道這一點，並且已經為此準備了十一個月。',
      dialogue: [
        { who: 'vest', text: '霍斯特元帥。我讀過你每一場會戰的紀錄。' },
        { who: 'horst', text: '我也讀過你的。你從來沒有打過一場漂亮的勝仗。' },
        { who: 'vest', text: '因為漂亮的勝仗會死很多人。' },
        { who: 'horst', text: '……我知道。這正是我一直無法擊敗你的原因。' }
      ],
      width: 15, height: 16,
      playerCommander: 'horst', playerFaction: E,
      supply: { player: [[cell(7,15).q, 15]], enemy: [[cell(7,1).q, 1]] },
      supplyRange: { player: 11, enemy: 13 },
      terrain: [
        { type: 'nebula', cells: cells([[5,8],[6,8],[7,8],[8,8]]) },
        { type: 'asteroid', cells: cells([[3,6],[4,6],[10,6],[11,6]]) }
      ],
      units: [
        U('player', E, 'flagship', 7, 14, { commander: 'horst', facing: 2, scale: 1.15 }),
        U('player', E, 'battleship', 5, 15, { commander: 'reuss', facing: 2 }),
        U('player', E, 'marine', 9, 15, { commander: 'dalmar', facing: 2 }),
        ...line('player', E, 'cruiser', 6, 15, 3, { facing: 2 }),
        U('player', E, 'carrier', 11, 14, { facing: 2 }),
        U('enemy', R, 'flagship', 7, 2, { commander: 'vest', name: '薇斯特艦隊', facing: 5, formation: 'crescent', objective: 'target', scale: 1.2 }),
        U('enemy', R, 'battleship', 5, 3, { commander: 'oyelaran', facing: 5 }),
        ...line('enemy', R, 'cruiser', 6, 3, 3, { facing: 5 }),
        U('enemy', R, 'carrier', 10, 3, { facing: 5 }),
        U('enemy', R, 'fortress', 7, 1, { name: '恆星之門 中樞', facing: 5 })
      ],
      victory: { type: 'killTarget' }
    },
    {
      id: 'e16', no: 16, title: '王座之前',
      subtitle: '終章',
      brief: '戰爭結束了。真正的問題現在才開始：你打破了門閥，那麼要用什麼取代它？',
      dialogue: [
        { who: 'reuss', text: '閣下，軍方三分之二的將領連署，推舉您即位。' },
        { who: 'horst', text: '以實力晉用——如果最後的結果是我坐上那個位置，那我和凱斯勒有什麼不同？' },
        { who: 'dalmar', text: '差別在於您配得上。' },
        { who: 'horst', text: '凱斯勒也這麼想過。' },
        { who: 'horst', text: '把連署書退回去。然後召開憲章會議——我要的是一個不需要霍斯特也能運作的帝國。' }
      ],
      width: 12, height: 13,
      playerCommander: 'horst', playerFaction: E,
      finale: true,
      units: [
        U('player', E, 'flagship', 5, 11, { commander: 'horst', facing: 2, scale: 1.2 }),
        U('player', E, 'battleship', 3, 12, { commander: 'reuss', facing: 2 }),
        U('player', E, 'marine', 7, 12, { commander: 'dalmar', facing: 2 }),
        ...line('enemy', E, 'battleship', 4, 2, 2, { facing: 5, name: '親門閥殘黨' }),
        ...line('enemy', E, 'cruiser', 6, 3, 3, { facing: 5, name: '親門閥殘黨' })
      ],
      victory: { type: 'annihilate' },
      outro: [
        { who: 'horst', text: '記錄下來：宇宙曆 2793 年，門閥世襲指揮權廢止。' },
        { who: 'horst', text: '……也記下來，這件事花了十一萬四千條人命。別讓後人覺得它很便宜。' }
      ]
    }
  ];

  /* ══════════════════════════════════════
   *  共和路線：柯蕊娜·薇斯特
   * ══════════════════════════════════════ */
  const REPUBLIC_ROUTE = [
    {
      id: 'r01', no: 1, title: '第四艦隊的殘骸',
      subtitle: '宇宙曆 2790 年 2 月 · 灰環內緣',
      brief: '第四艦隊已經不存在了。你的任務不是反擊，是把還活著的人帶回去。',
      dialogue: [
        { who: 'oyelaran', text: '第四艦隊司令部失聯。殘存艦艇十一艘，建制全亂。' },
        { who: 'vest', text: '不反擊。全艦隊向後方躍遷點收攏。' },
        { who: 'oyelaran', text: '議會會說這是怯戰。' },
        { who: 'vest', text: '議會可以說。死掉的人不能。' }
      ],
      tutorial: ['點選我方艦隊 → 點亮格移動', '目標：讓 3 支艦隊抵達上方躍遷點', '原地待命可回復士氣'],
      width: 11, height: 14,
      playerCommander: 'vest', playerFaction: R,
      units: [
        U('player', R, 'flagship', 5, 9, { commander: 'vest', name: '薇斯特艦隊', facing: 5 }),
        ...line('player', R, 'cruiser', 3, 10, 2, { facing: 5 }),
        U('player', R, 'destroyer', 7, 10, { facing: 5 }),
        ...line('enemy', E, 'cruiser', 4, 12, 3, { facing: 2 })
      ],
      victory: { type: 'escape', zone: cells([[4,0],[5,0],[6,0],[4,1],[5,1],[6,1]]), count: 3, limit: 14 },
      outro: [
        { who: 'oyelaran', text: '帶回來九艘。' },
        { who: 'vest', text: '出發的時候是四十六艘。別把九說成是成績。' }
      ]
    },
    {
      id: 'r02', no: 2, title: '補給線絞殺',
      subtitle: '以少擊多的唯一方法',
      brief: '正面兵力三比一。但帝國艦隊深入補給線末端——那裡的他們只有七成戰力。',
      dialogue: [
        { who: 'oyelaran', text: '敵軍兵力是我方三倍。' },
        { who: 'vest', text: '他們的補給源在三百二十光年外。等他們再往前兩格，就只剩七成。' },
        { who: 'oyelaran', text: '我們要等？' },
        { who: 'vest', text: '我們要讓他們以為我們在逃。' }
      ],
      tutorial: ['敵軍在補給半徑外：火力與士氣持續衰減', '側面攻擊 ×1.45、背後 ×1.80', '半月陣：射程 +1'],
      width: 13, height: 14,
      playerCommander: 'vest', playerFaction: R,
      supply: { player: [[cell(6,13).q, 13]], enemy: [[cell(6,0).q, 0]] },
      supplyRange: { player: 11, enemy: 6 },
      units: [
        U('player', R, 'flagship', 6, 12, { commander: 'vest', facing: 5, formation: 'crescent' }),
        U('player', R, 'battleship', 4, 13, { commander: 'oyelaran', facing: 5 }),
        ...line('player', R, 'cruiser', 7, 13, 2, { facing: 5 }),
        ...line('enemy', E, 'battleship', 4, 2, 2, { facing: 2 }),
        ...line('enemy', E, 'cruiser', 6, 2, 4, { facing: 2 })
      ],
      victory: { type: 'annihilate' }
    },
    {
      id: 'r03', no: 3, title: '艦內保衛戰',
      subtitle: '白刃戰 · 防守',
      brief: '帝國突擊隊已經接舷。走廊比星空更窄，也更致命。守住艦橋。',
      dialogue: [
        { who: 'nakamura', text: '第三氣閘失守，敵突擊隊已進入主幹走廊。' },
        { who: 'vest', text: '封鎖支廊艙門，把他們擠進主幹。' },
        { who: 'nakamura', text: '那等於放他們直衝艦橋。' },
        { who: 'vest', text: '是把他們排成一條直線。走廊會替我們做剩下的事。' }
      ],
      tutorial: ['掩體後方受擊減傷 35%', '工兵可封鎖艙門，也可炸穿外殼造成真空', '守住艦橋至第 6 回合即可'],
      width: 12, height: 13,
      playerCommander: 'vest', playerFaction: R,
      forceBoarding: { mode: 'defend', holdTurns: 6, defenderBonus: true,
        attackers: ['marine', 'marine', 'marine', 'sapper', 'officer'],
        defenders: ['guard', 'guard', 'rifle', 'rifle', 'officer'] },
      units: [
        U('player', R, 'flagship', 5, 11, { commander: 'vest', facing: 5 }),
        ...line('player', R, 'cruiser', 3, 12, 2, { facing: 5 }),
        ...line('enemy', E, 'marine', 4, 2, 2, { facing: 2 }),
        ...line('enemy', E, 'destroyer', 6, 2, 2, { facing: 2 })
      ],
      victory: { type: 'annihilate' }
    },
    {
      id: 'r04', no: 4, title: '議會的命令',
      subtitle: '選舉週期支配著作戰計畫',
      brief: '議長需要一場看得見的勝利，而且要在投票日之前。你被給了十二個回合。',
      dialogue: [
        { who: 'brandt', text: '薇斯特准將，評議會需要在本季結束前取得一場具體成果。' },
        { who: 'vest', text: '議長，具體成果需要具體的補給。' },
        { who: 'brandt', text: '補給法案在審議中。' },
        { who: 'vest', text: '那麼陣亡名單也請一併列入審議。' }
      ],
      tutorial: ['限時關卡：必須在回合限制內達成目標', '錐形陣：攻擊 +35%、移動 +1，但受擊 +20%'],
      width: 13, height: 14,
      playerCommander: 'vest', playerFaction: R,
      units: [
        U('player', R, 'flagship', 6, 12, { commander: 'vest', facing: 5 }),
        U('player', R, 'battleship', 4, 13, { commander: 'oyelaran', facing: 5 }),
        ...line('player', R, 'cruiser', 7, 13, 2, { facing: 5 }),
        U('player', R, 'carrier', 9, 12, { facing: 5 }),
        U('enemy', E, 'fortress', 6, 2, { name: '帝國前哨砲台', facing: 2, objective: 'target' }),
        ...line('enemy', E, 'cruiser', 4, 4, 3, { facing: 2 })
      ],
      victory: { type: 'killTarget', turnLimit: 12 }
    },
    {
      id: 'r05', no: 5, title: '灰環遭遇',
      subtitle: '那個年輕人',
      brief: '帝國有一支艦隊的運動方式和其他門閥艦隊完全不同。它會自己思考。',
      dialogue: [
        { who: 'oyelaran', text: '敵艦隊運動模式異常。不像門閥的教範。' },
        { who: 'vest', text: '指揮官是誰？' },
        { who: 'oyelaran', text: '瓦倫丁·馮·霍斯特。二十六歲。' },
        { who: 'vest', text: '……二十六歲就不照教範打仗。麻煩了。' }
      ],
      width: 14, height: 15,
      playerCommander: 'vest', playerFaction: R,
      terrain: [{ type: 'asteroid', cells: cells([[4,7],[5,7],[9,7],[10,7]]) }],
      units: [
        U('player', R, 'flagship', 7, 13, { commander: 'vest', facing: 5, formation: 'crescent' }),
        U('player', R, 'battleship', 5, 14, { commander: 'oyelaran', facing: 5 }),
        ...line('player', R, 'cruiser', 6, 14, 3, { facing: 5 }),
        U('enemy', E, 'flagship', 7, 2, { commander: 'horst', name: '霍斯特艦隊', facing: 2, formation: 'wedge' }),
        U('enemy', E, 'battleship', 5, 3, { commander: 'reuss', facing: 2 }),
        ...line('enemy', E, 'cruiser', 6, 3, 3, { facing: 2 })
      ],
      victory: { type: 'survive', turns: 14 }
    },
    {
      id: 'r06', no: 6, title: '空母機動戰',
      subtitle: '在對方射程之外解決問題',
      brief: '空母射程四格，但近身即廢。這一戰的全部內容就是維持距離。',
      dialogue: [
        { who: 'oyelaran', text: '空母編隊就位。射程四格。' },
        { who: 'vest', text: '記住：我們的優勢只有距離。失去距離就失去一切。' }
      ],
      width: 14, height: 15,
      playerCommander: 'vest', playerFaction: R,
      units: [
        U('player', R, 'flagship', 7, 13, { commander: 'vest', facing: 5 }),
        ...line('player', R, 'carrier', 5, 14, 3, { facing: 5 }),
        ...line('player', R, 'destroyer', 9, 14, 2, { facing: 5 }),
        ...line('enemy', E, 'battleship', 5, 2, 3, { facing: 2, formation: 'wedge' }),
        ...line('enemy', E, 'destroyer', 8, 3, 3, { facing: 2 })
      ],
      victory: { type: 'annihilate' }
    },
    {
      id: 'r07', no: 7, title: '自由港協定',
      subtitle: '護衛任務',
      brief: '商邦願意繼續供油，條件是你得把他們的船團完整送出灰環。',
      dialogue: [
        { who: 'oyelaran', text: '商邦開的價是全額護衛。' },
        { who: 'vest', text: '接受。燃料比尊嚴重要。' }
      ],
      width: 13, height: 16,
      playerCommander: 'vest', playerFaction: R,
      terrain: [{ type: 'nebula', cells: cells([[5,8],[6,8],[7,8]]) }],
      units: [
        U('player', R, 'flagship', 6, 14, { commander: 'vest', facing: 5 }),
        ...line('player', R, 'cruiser', 4, 15, 2, { facing: 5 }),
        U('player', S, 'carrier', 6, 15, { name: '商邦油輪 甲', facing: 5 }),
        U('player', S, 'carrier', 8, 15, { name: '商邦油輪 乙', facing: 5 }),
        ...line('enemy', E, 'destroyer', 4, 2, 3, { facing: 2 }),
        ...line('enemy', E, 'cruiser', 7, 3, 2, { facing: 2 })
      ],
      victory: { type: 'escape', zone: cells([[5,0],[6,0],[7,0],[5,1],[6,1],[7,1]]), count: 2, limit: 16 }
    },
    {
      id: 'r08', no: 8, title: '民粹的代價',
      subtitle: '你的三分之一艦隊被調去護衛議員的選區',
      brief: '兵力被抽走了，任務卻沒有改。奧耶拉蘭已經算好傷亡人數，並且堅持唸出來。',
      dialogue: [
        { who: 'oyelaran', text: '依現有兵力執行原定任務，預估損失六千四百人。' },
        { who: 'vest', text: '繼續。' },
        { who: 'oyelaran', text: '六千四百人。' },
        { who: 'vest', text: '我聽見了，上校。我每次都聽見了。' }
      ],
      width: 13, height: 14,
      playerCommander: 'vest', playerFaction: R,
      supply: { player: [[cell(6,13).q, 13]] }, supplyRange: { player: 8 },
      units: [
        U('player', R, 'flagship', 6, 12, { commander: 'vest', facing: 5, formation: 'square' }),
        U('player', R, 'battleship', 4, 13, { commander: 'oyelaran', facing: 5 }),
        U('player', R, 'cruiser', 8, 13, { facing: 5 }),
        ...line('enemy', E, 'battleship', 4, 2, 2, { facing: 2 }),
        ...line('enemy', E, 'cruiser', 6, 2, 3, { facing: 2 }),
        U('enemy', E, 'carrier', 9, 3, { facing: 2 })
      ],
      victory: { type: 'survive', turns: 12 }
    },
    {
      id: 'r09', no: 9, title: '雙子星會戰',
      subtitle: '同一場會戰，另一邊的艦橋',
      brief: '霍斯特想要決戰。那就把決戰往後推，一格一格地推，推到他的補給線斷掉為止。',
      dialogue: [
        { who: 'vest', text: '各艦按計畫後退三格。' },
        { who: 'oyelaran', text: '不交戰？' },
        { who: 'vest', text: '交戰。只是不在他選的位置。' }
      ],
      width: 14, height: 15,
      playerCommander: 'vest', playerFaction: R,
      supply: { player: [[cell(7,14).q, 14]], enemy: [[cell(7,1).q, 1]] },
      supplyRange: { player: 12, enemy: 9 },
      terrain: [{ type: 'asteroid', cells: cells([[3,7],[4,7],[10,7],[11,7],[6,8],[7,8]]) }],
      units: [
        U('player', R, 'flagship', 7, 13, { commander: 'vest', facing: 5, formation: 'crescent' }),
        U('player', R, 'battleship', 5, 14, { commander: 'oyelaran', facing: 5 }),
        ...line('player', R, 'cruiser', 6, 14, 3, { facing: 5 }),
        U('player', R, 'carrier', 10, 14, { facing: 5 }),
        U('enemy', E, 'flagship', 7, 2, { commander: 'horst', name: '霍斯特艦隊', facing: 2, objective: 'target' }),
        U('enemy', E, 'battleship', 5, 3, { commander: 'reuss', facing: 2 }),
        U('enemy', E, 'marine', 9, 3, { commander: 'dalmar', facing: 2 }),
        ...line('enemy', E, 'cruiser', 6, 3, 3, { facing: 2 })
      ],
      victory: { type: 'survive', turns: 16 }
    },
    {
      id: 'r10', no: 10, title: '撤退指揮',
      subtitle: '把戰力帶回去，比打贏更難',
      brief: '戰線已經崩了。你要在被追擊的狀況下，把能救的全部救出來。',
      dialogue: [
        { who: 'oyelaran', text: '左翼已經潰散。再撐下去會被各個擊破。' },
        { who: 'vest', text: '全軍脫離。我的旗艦殿後。' },
        { who: 'oyelaran', text: '准將——' },
        { who: 'vest', text: '殿後的人必須是指揮官。否則他們不會相信這是撤退，而不是拋棄。' }
      ],
      width: 12, height: 16,
      playerCommander: 'vest', playerFaction: R,
      units: [
        U('player', R, 'flagship', 5, 11, { commander: 'vest', facing: 5 }),
        U('player', R, 'battleship', 3, 12, { commander: 'oyelaran', facing: 5 }),
        ...line('player', R, 'cruiser', 6, 12, 3, { facing: 5 }),
        ...line('enemy', E, 'battleship', 4, 14, 2, { facing: 2, formation: 'wedge' }),
        ...line('enemy', E, 'cruiser', 3, 15, 3, { facing: 2 }),
        ...line('enemy', E, 'destroyer', 7, 15, 2, { facing: 2 })
      ],
      victory: { type: 'escape', zone: cells([[4,0],[5,0],[6,0],[4,1],[5,1],[6,1]]), count: 4, limit: 18 }
    },
    {
      id: 'r11', no: 11, title: '救國軍事會議',
      subtitle: '這一次，敵人穿著和你相同的制服',
      brief: '一群軍官決定「拯救」共和國——用政變。他們邀請你加入。你拒絕了。',
      dialogue: [
        { who: 'oyelaran', text: '首都衛戍艦隊宣布接管評議會。他們要您表態。' },
        { who: 'vest', text: '他們說理由是什麼？' },
        { who: 'oyelaran', text: '「議會的腐敗正在葬送前線將士。」' },
        { who: 'vest', text: '這句話是對的。' },
        { who: 'oyelaran', text: '那您——' },
        { who: 'vest', text: '一句話是對的，不代表接下來那件事是對的。全艦隊轉向首都。' }
      ],
      width: 14, height: 15,
      playerCommander: 'vest', playerFaction: R,
      units: [
        U('player', R, 'flagship', 7, 13, { commander: 'vest', facing: 5 }),
        U('player', R, 'battleship', 5, 14, { commander: 'oyelaran', facing: 5 }),
        U('player', R, 'cruiser', 9, 14, { commander: 'nakamura', facing: 5 }),
        ...line('player', R, 'cruiser', 6, 14, 2, { facing: 5 }),
        U('enemy', R, 'flagship', 7, 2, { name: '救國軍事會議 旗艦', facing: 2, objective: 'target' }),
        ...line('enemy', R, 'battleship', 5, 3, 2, { facing: 2 }),
        ...line('enemy', R, 'cruiser', 8, 3, 3, { facing: 2 })
      ],
      victory: { type: 'killTarget' },
      outro: [
        { who: 'vest', text: '平定了。' },
        { who: 'oyelaran', text: '議會要頒給您勳章。' },
        { who: 'vest', text: '我剛剛殺了三千個認為自己在救國的同胞。把勳章折成撫卹金。' }
      ]
    },
    {
      id: 'r12', no: 12, title: '要塞奪還',
      subtitle: '第七要塞已經換了旗幟',
      brief: '帝國佔領了你們的要塞。現在那些射程四格的主砲指著你。',
      dialogue: [
        { who: 'oyelaran', text: '第七要塞主砲已由帝國軍接管。' },
        { who: 'vest', text: '那座砲台是我們自己設計的。' },
        { who: 'vest', text: '所以我知道它的供能管線在哪裡。' }
      ],
      width: 13, height: 14,
      playerCommander: 'vest', playerFaction: R,
      terrain: [{ type: 'asteroid', cells: cells([[3,7],[4,7],[9,7],[10,7]]) }],
      units: [
        U('player', R, 'flagship', 6, 12, { commander: 'vest', facing: 5 }),
        U('player', R, 'battleship', 4, 13, { commander: 'oyelaran', facing: 5 }),
        U('player', R, 'marine', 8, 13, { commander: 'nakamura', facing: 5 }),
        ...line('player', R, 'cruiser', 5, 13, 2, { facing: 5 }),
        U('enemy', E, 'fortress', 6, 2, { name: '第七要塞（帝國軍）', facing: 2, objective: 'target' }),
        ...line('enemy', E, 'cruiser', 4, 4, 2, { facing: 2 }),
        ...line('enemy', E, 'destroyer', 8, 4, 2, { facing: 2 })
      ],
      victory: { type: 'killTarget' }
    },
    {
      id: 'r13', no: 13, title: '最後的補給船團',
      subtitle: '一切都是補給問題',
      brief: '前線還剩十九天的燃料。這支船團如果到不了，就不需要打決戰了。',
      dialogue: [
        { who: 'oyelaran', text: '船團載運前線四個月的燃料。' },
        { who: 'vest', text: '我這輩子最重要的一場會戰，打的是油輪。' },
        { who: 'vest', text: '……其實一直都是。只是以前沒人承認。' }
      ],
      width: 13, height: 16,
      playerCommander: 'vest', playerFaction: R,
      units: [
        U('player', R, 'flagship', 6, 14, { commander: 'vest', facing: 5 }),
        ...line('player', R, 'cruiser', 4, 15, 2, { facing: 5 }),
        U('player', S, 'carrier', 6, 15, { name: '船團 甲', facing: 5 }),
        U('player', S, 'carrier', 7, 15, { name: '船團 乙', facing: 5 }),
        U('player', S, 'carrier', 8, 15, { name: '船團 丙', facing: 5 }),
        ...line('enemy', E, 'destroyer', 4, 2, 4, { facing: 2 }),
        ...line('enemy', E, 'cruiser', 7, 3, 3, { facing: 2 })
      ],
      victory: { type: 'escape', zone: cells([[5,0],[6,0],[7,0],[5,1],[6,1],[7,1]]), count: 3, limit: 18 }
    },
    {
      id: 'r14', no: 14, title: '恆星之門 外圍',
      subtitle: '這次換你守門',
      brief: '霍斯特的艦隊正在接近。三座要塞的射界重疊，但他已經找到了縫隙。',
      dialogue: [
        { who: 'oyelaran', text: '敵艦隊切入三座要塞的指揮接縫處。' },
        { who: 'vest', text: '他看出來了。' },
        { who: 'oyelaran', text: '那怎麼辦？' },
        { who: 'vest', text: '把三座要塞的指揮權合併到我這裡。接縫消失，縫隙就消失。' }
      ],
      width: 15, height: 15,
      playerCommander: 'vest', playerFaction: R,
      units: [
        U('player', R, 'flagship', 7, 11, { commander: 'vest', facing: 5 }),
        U('player', R, 'fortress', 4, 13, { name: '門衛一號', facing: 5 }),
        U('player', R, 'fortress', 10, 13, { name: '門衛三號', facing: 5 }),
        U('player', R, 'battleship', 6, 12, { commander: 'oyelaran', facing: 5 }),
        ...line('player', R, 'cruiser', 8, 12, 2, { facing: 5 }),
        U('enemy', E, 'flagship', 7, 2, { commander: 'horst', facing: 2, formation: 'wedge' }),
        U('enemy', E, 'battleship', 5, 3, { commander: 'reuss', facing: 2 }),
        U('enemy', E, 'marine', 9, 3, { commander: 'dalmar', facing: 2 }),
        ...line('enemy', E, 'cruiser', 6, 4, 3, { facing: 2 }),
        U('enemy', E, 'carrier', 11, 3, { facing: 2 })
      ],
      victory: { type: 'holdZone', zone: cells([[6,13],[7,13],[8,13],[6,14],[7,14],[8,14]]), turns: 12, breach: 2 }
    },
    {
      id: 'r15', no: 15, title: '恆星之門 決戰',
      subtitle: '兩個算得太清楚的人',
      brief: '你的艦隊比他少。你早就知道，並且已經為此準備了十一個月。',
      dialogue: [
        { who: 'horst', text: '薇斯特上將。我讀過你每一場會戰的紀錄。' },
        { who: 'vest', text: '那你應該發現，我從來沒有打過一場漂亮的勝仗。' },
        { who: 'horst', text: '我發現了。我也發現我一直無法擊敗你。' },
        { who: 'vest', text: '因為漂亮的勝仗會死很多人，元帥。而我負責數人頭。' }
      ],
      width: 15, height: 16,
      playerCommander: 'vest', playerFaction: R,
      supply: { player: [[cell(7,15).q, 15]], enemy: [[cell(7,1).q, 1]] },
      supplyRange: { player: 13, enemy: 10 },
      terrain: [
        { type: 'nebula', cells: cells([[5,8],[6,8],[7,8],[8,8]]) },
        { type: 'asteroid', cells: cells([[3,6],[4,6],[10,6],[11,6]]) }
      ],
      units: [
        U('player', R, 'flagship', 7, 14, { commander: 'vest', facing: 5, formation: 'crescent', scale: 1.2 }),
        U('player', R, 'battleship', 5, 15, { commander: 'oyelaran', facing: 5 }),
        U('player', R, 'marine', 9, 15, { commander: 'nakamura', facing: 5 }),
        ...line('player', R, 'cruiser', 6, 15, 3, { facing: 5 }),
        U('player', R, 'carrier', 11, 14, { facing: 5 }),
        U('enemy', E, 'flagship', 7, 2, { commander: 'horst', name: '霍斯特艦隊', facing: 2, objective: 'target', scale: 1.25 }),
        U('enemy', E, 'battleship', 5, 3, { commander: 'reuss', facing: 2 }),
        U('enemy', E, 'marine', 9, 3, { commander: 'dalmar', facing: 2 }),
        ...line('enemy', E, 'cruiser', 6, 3, 3, { facing: 2 }),
        U('enemy', E, 'carrier', 10, 3, { facing: 2 })
      ],
      victory: { type: 'killTarget' }
    },
    {
      id: 'r16', no: 16, title: '停戰協定之後',
      subtitle: '終章',
      brief: '停戰簽了。而拒絕接受停戰的，往往是那些沒有上過前線的人。',
      dialogue: [
        { who: 'brandt', text: '協定已經簽署。妳替共和國爭取到了喘息。' },
        { who: 'vest', text: '議長，我爭取到的是時間。要怎麼用，那是你們的事。' },
        { who: 'oyelaran', text: '主戰派艦隊拒絕解除戰備。' },
        { who: 'vest', text: '……最後一次。然後我要去補給署，把我欠了十一年的帳目做完。' }
      ],
      width: 13, height: 14,
      playerCommander: 'vest', playerFaction: R,
      finale: true,
      units: [
        U('player', R, 'flagship', 6, 12, { commander: 'vest', facing: 5, scale: 1.2 }),
        U('player', R, 'battleship', 4, 13, { commander: 'oyelaran', facing: 5 }),
        U('player', R, 'marine', 8, 13, { commander: 'nakamura', facing: 5 }),
        ...line('enemy', R, 'battleship', 5, 2, 2, { facing: 2, name: '主戰派艦隊' }),
        ...line('enemy', R, 'cruiser', 4, 3, 3, { facing: 2, name: '主戰派艦隊' })
      ],
      victory: { type: 'annihilate' },
      outro: [
        { who: 'vest', text: '結束了。' },
        { who: 'oyelaran', text: '陣亡總計：十一萬四千兩百零六人。' },
        { who: 'vest', text: '念完它。一個都不要省略。我們欠他們這個。' }
      ]
    }
  ];

  /* 難度校準係數：由 tune.js 以對等 AI 多次模擬搜尋而得，
   * 再對教學關設上限、對驗證偏低者下修。敵方艦艇的耐久與火力乘以此值。 */
  const TUNING = {
    e01: 0.90, e02: 0.97, e03: 1.06, e04: 1.12, e05: 1.10, e06: 1.25,
    e07: 1.04, e08: 1.10, e09: 1.45, e10: 1.30, e11: 0.95, e12: 1.20,
    e13: 1.15, e14: 0.95, e15: 1.35, e16: 1.15,
    r01: 0.90, r02: 1.20, r03: 1.30, r04: 0.95, r05: 0.85, r06: 1.00,
    r07: 1.30, r08: 0.70, r09: 0.95, r10: 0.80, r11: 1.05, r12: 1.05,
    r13: 1.25, r14: 1.20, r15: 1.15, r16: 1.00
  };
  [EMPIRE_ROUTE, REPUBLIC_ROUTE].forEach(route => route.forEach(m => {
    if (TUNING[m.id] !== undefined) m.enemyScale = TUNING[m.id];
  }));

  window.STORY = {
    empire: { id: 'empire', hero: 'horst', route: EMPIRE_ROUTE },
    republic: { id: 'republic', hero: 'vest', route: REPUBLIC_ROUTE },
    cell, cells
  };
})();
