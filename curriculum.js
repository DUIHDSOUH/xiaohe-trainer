/* 小鹤双拼确定性编码引擎 + 6大分区独立句子考题库 + 24条终极全键盘混合复杂长句库 */
(function (global) {
  const FINAL_MAP = {
    a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', v: 'v', 'ü': 'v',
    ai: 'd', ei: 'w', ui: 'v', ao: 'c', ou: 'z', iu: 'q',
    ie: 'p', ue: 't', ve: 't', 'üe': 't',
    an: 'j', en: 'f', in: 'b', un: 'y',
    ang: 'h', eng: 'g', ing: 'k', ong: 's',
    ia: 'x', iao: 'n', ian: 'm', iang: 'l', iong: 's',
    ua: 'x', uo: 'o', uai: 'k', uan: 'r', uang: 'l'
  };

  function parsePinyin(pyRaw) {
    const py = pyRaw.toLowerCase().trim();
    if ('aoe'.includes(py[0])) {
      if (py.length === 1) {
        return { code: py + py, smKey: py, ymKey: py, smLabel: '零声母', ymLabel: py, isZero: true };
      }
      if (py.length === 2) {
        return { code: py, smKey: py[0], ymKey: py[1], smLabel: '零声母', ymLabel: py, isZero: true };
      }
      if (py === 'ang') {
        return { code: 'ah', smKey: 'a', ymKey: 'h', smLabel: '零声母a', ymLabel: 'ang', isZero: true };
      }
      if (py === 'eng') {
        return { code: 'eg', smKey: 'e', ymKey: 'g', smLabel: '零声母e', ymLabel: 'eng', isZero: true };
      }
    }
    let smKey = '';
    let smLabel = '';
    let ym = '';
    if (py.startsWith('zh')) { smKey = 'v'; smLabel = 'zh'; ym = py.slice(2); }
    else if (py.startsWith('ch')) { smKey = 'i'; smLabel = 'ch'; ym = py.slice(2); }
    else if (py.startsWith('sh')) { smKey = 'u'; smLabel = 'sh'; ym = py.slice(2); }
    else { smKey = py[0]; smLabel = py[0]; ym = py.slice(1); }

    const ymKey = FINAL_MAP[ym] || py[1] || py[0];
    return { code: smKey + ymKey, smKey, ymKey, smLabel, ymLabel: ym, isZero: false };
  }

  function pinyinToXiaohe(py) {
    return parsePinyin(py).code;
  }

  // 26键空间领地与记忆锦囊
  const KEY_INFO = {
    q: { sh: '', ym: 'iu', zone: 5, short: '秋', tip: '左上第1键：气【球 qiu】飘在最左上角 Q' },
    w: { sh: '', ym: 'ei', zone: 5, short: '喂', tip: '左上第2键：接电话“【喂 wei】= ww”' },
    e: { sh: '', ym: 'e', zone: 0, short: '鹅', tip: '单韵母 e 本位键（零声母“鹅”连敲两下 ee）' },
    r: { sh: '', ym: 'uan', zone: 4, short: '软', tip: '上排中部弯音区：【软(R=uan)】-月(T)-云(Y)' },
    t: { sh: '', ym: 'ue ve', zone: 4, short: '月', tip: '上排正中央：【月(yue)】亮挂在【天(T)】上' },
    y: { sh: '', ym: 'un', zone: 4, short: '云', tip: '上排中部弯音区：软(R)-月(T)-【云(Y=un)】' },
    u: { sh: 'sh', ym: 'u', zone: 5, short: '书', tip: '右上翘舌双星：U像卷舌 = sh（U书 I吃）' },
    i: { sh: 'ch', ym: 'i', zone: 5, short: '吃', tip: '右上翘舌双星：U右边 = ch（U书 I吃）' },
    o: { sh: '', ym: 'o uo', zone: 0, short: '喔', tip: '圆圈 O 兼管 o 和 uo，都带圆圈免记' },
    p: { sh: '', ym: 'ie', zone: 5, short: '撇', tip: '最右上角：右小指往外【撇 pie = pp】' },

    a: { sh: '', ym: 'a', zone: 0, short: '啊', tip: '单韵母 a 本位键（零声母“啊”连敲两下 aa）' },
    s: { sh: '', ym: 'ong iong', zone: 1, short: '松', tip: '中排鼻音最左：圆弯 S 管圆嘴 ong/iong（松 ss）' },
    d: { sh: '', ym: 'ai', zone: 5, short: '呆', tip: '中排左中指：发【呆 dai = dd】' },
    f: { sh: '', ym: 'en', zone: 1, short: '分', tip: '中排左手食指：前鼻音 en 在左(F分)，后鼻音 eng 在右(G)' },
    g: { sh: '', ym: 'eng', zone: 1, short: '更', tip: '中排鼻音线：紧挨 F(en) 右边是后鼻音 eng（更 gg）' },
    h: { sh: '', ym: 'ang', zone: 1, short: '航', tip: '中排右手食指左：后鼻音 ang 在 H（航 hh）' },
    j: { sh: '', ym: 'an', zone: 1, short: '安', tip: '中排右手食指基准键：最常用前鼻音 an（久安）' },
    k: { sh: '', ym: 'ing uai', zone: 1, short: '快/莺', tip: '中排右中指：兼管 ing 与 uai（快 kk / 行 xk）' },
    l: { sh: '', ym: 'iang uang', zone: 1, short: '两/王', tip: '中排最右端：管最长的两个4字母双王 iang / uang' },

    z: { sh: '', ym: 'ou', zone: 3, short: '走', tip: '左下圆嘴区第1键：【走(Z=ou)】-夏(X)-草(C)' },
    x: { sh: '', ym: 'ia ua', zone: 3, short: '夏/蛙', tip: '左下第2键：X像交叉的小娃娃【夏娃 xia / ua】' },
    c: { sh: '', ym: 'ao', zone: 3, short: '草', tip: '左下圆嘴区第3键：走(Z)-夏(X)-【草(C=ao)】' },
    v: { sh: 'zh', ym: 'ui ü', zone: 3, short: '追', tip: '左下第4键：V像树枝叉开=zh，兼管 ui 与 ü（追 vv）' },
    b: { sh: '', ym: 'in', zone: 2, short: '滨', tip: '右下 i三连第1键：海【滨(B=in)】-飞鸟(N)-拉面(M)' },
    n: { sh: '', ym: 'iao', zone: 2, short: '鸟', tip: '右下 i三连第2键：海滨(B)-飞【鸟(N=iao)】-拉面(M)' },
    m: { sh: '', ym: 'ian', zone: 2, short: '面', tip: '右下 i三连第3键：海滨(B)-飞鸟(N)-拉【面(M=ian)】' }
  };

  const KB_ROWS = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm']
  ];

  function tok(str) {
    const tokens = [];
    const parts = str.trim().split(/\s+/);
    for (const p of parts) {
      if (p.includes(':')) {
        const [c, py] = p.split(':');
        const parsed = parsePinyin(py);
        tokens.push({ c, py, ...parsed, isPunct: false });
      } else {
        tokens.push({ c: p, py: null, code: null, isPunct: true });
      }
    }
    return tokens;
  }

  // 6大独立键盘分区（每区均含 4 步闭环：①认键 intro -> ②单字 singles -> ③词组 words -> ④本区专属句子测试 sentences）
  // 严格保证 100% 零超纲，且每区句子高密度覆盖本区核心键位！
  const CHAPTERS = [
    {
      id: 0,
      shortName: '1区·翘舌',
      name: '第1区 · 翘舌三兄弟',
      badge: 'zh(V) · ch(I) · sh(U)',
      focusKeys: ['u', 'i', 'v'],
      unlockedKeys: ['a', 'o', 'e', 'i', 'u', 'v'],
      guide: '右上角紧挨着“U书(sh) I吃(ch)”，左下角树枝分叉“V知(zh)”。其余单声母与全拼相同！',
      intro: ['书:shu', '吃:chi', '知:zhi', '主:zhu', '出:chu', '是:shi'],
      singles: ['知:zhi', '吃:chi', '是:shi', '书:shu', '出:chu', '主:zhu', '车:che', '茶:cha', '这:zhe', '社:she'],
      words: ['知:zhi 识:shi', '读:du 书:shu', '出:chu 发:fa', '吃:chi 苦:ku', '主:zhu 持:chi', '汽:qi 车:che', '喝:he 茶:cha', '数:shu 字:zi'],
      sentences: [
        '读:du 书:shu 不:bu 吃:chi 苦:ku ， 知:zhi 识:shi 齐:qi 出:chu 发:fa 。',
        '主:zhu 持:chi 洗:xi 汽:qi 车:che ， 大:da 厦:sha 去:qu 喝:he 茶:cha 。',
        '叔:shu 叔:shu 住:zhu 大:da 厦:sha ， 出:chu 去:qu 读:du 古:gu 书:shu 。',
        '初:chu 步:bu 查:cha 数:shu 字:zi ， 事:shi 实:shi 记:ji 不:bu 住:zhu 。'
      ]
    },
    {
      id: 1,
      shortName: '2区·中排左',
      name: '第2区 · 中排左鼻音线',
      badge: 'en(F) · eng(G) · ong(S) · ai(D)',
      focusKeys: ['f', 'g', 's', 'd'],
      unlockedKeys: ['a', 'o', 'e', 'i', 'u', 'v', 'f', 'g', 's', 'd'],
      guide: '左手食指一前一后 F(en分) → G(eng更)；圆弯 S 管圆嘴 ong(松)；左中指 D 发呆(ai)。',
      intro: ['分:fen', '更:geng', '松:song', '呆:dai', '真:zhen', '成:cheng'],
      singles: ['分:fen', '更:geng', '松:song', '呆:dai', '真:zhen', '成:cheng', '生:sheng', '用:yong', '开:kai', '来:lai', '动:dong', '本:ben'],
      words: ['分:fen 开:kai', '成:cheng 功:gong', '真:zhen 正:zheng', '主:zhu 动:dong', '时:shi 代:dai', '本:ben 来:lai', '认:ren 真:zhen', '使:shi 用:yong', '白:bai 菜:cai', '大:da 风:feng'],
      sentences: [
        '本:ben 来:lai 很:hen 认:ren 真:zhen ， 主:zhu 动:dong 去:qu 读:du 书:shu ， 时:shi 代:dai 真:zhen 成:cheng 功:gong 。',
        '冷:leng 风:feng 阵:zhen 阵:zhen 来:lai ， 松:song 树:shu 仍:reng 盛:sheng 开:kai 。',
        '认:ren 真:zhen 去:qu 使:shi 用:yong ， 主:zhu 动:dong 分:fen 白:bai 菜:cai ， 公:gong 共:gong 更:geng 成:cheng 功:gong 。',
        '真:zhen 正:zheng 肯:ken 吃:chi 苦:ku ， 人:ren 生:sheng 不:bu 发:fa 呆:dai ， 成:cheng 功:gong 等:deng 你:ni 来:lai 。'
      ]
    },
    {
      id: 2,
      shortName: '3区·中排右',
      name: '第3区 · 中排右鼻音贯通',
      badge: 'ang(H) · an(J) · ing/uai(K) · iang/uang(L)',
      focusKeys: ['h', 'j', 'k', 'l'],
      unlockedKeys: ['a', 'o', 'e', 'i', 'u', 'v', 'f', 'g', 's', 'd', 'h', 'j', 'k', 'l'],
      guide: '右手食指 H(ang航) → J(an安)；右中指 K(快uai/莺ing)；最右 L 管最长4字母双王(iang/uang)！',
      intro: ['航:hang', '看:kan', '快:kuai', '行:xing', '两:liang', '双:shuang'],
      singles: ['航:hang', '看:kan', '快:kuai', '行:xing', '两:liang', '双:shuang', '光:guang', '想:xiang', '忙:mang', '清:qing', '办:ban', '方:fang'],
      words: ['干:gan 净:jing', '帮:bang 忙:mang', '阳:yang 光:guang', '快:kuai 乐:le', '方:fang 向:xiang', '经:jing 常:chang', '商:shang 量:liang', '情:qing 况:kuang', '看:kan 书:shu', '爽:shuang 快:kuai'],
      sentences: [
        '阳:yang 光:guang 真:zhen 清:qing 爽:shuang ， 我:wo 们:men 常:chang 帮:bang 忙:mang ， 商:shang 量:liang 看:kan 情:qing 况:kuang 。',
        '客:ke 厅:ting 很:hen 干:gan 净:jing ， 灯:deng 光:guang 亮:liang 堂:tang 堂:tang ， 精:jing 神:shen 真:zhen 爽:shuang 快:kuai 。',
        '看:kan 清:qing 大:da 方:fang 向:xiang ， 办:ban 事:shi 不:bu 慌:huang 张:zhang ， 平:ping 常:chang 肯:ken 担:dan 当:dang 。',
        '清:qing 晨:chen 看:kan 阳:yang 光:guang ， 风:feng 景:jing 令:ling 人:ren 想:xiang ， 歌:ge 声:sheng 响:xiang 叮:ding 当:dang 。'
      ]
    },
    {
      id: 3,
      shortName: '4区·滨鸟面',
      name: '第4区 · 右下 i 家族三连',
      badge: 'in(B) · iao(N) · ian(M)',
      focusKeys: ['b', 'n', 'm'],
      unlockedKeys: ['a', 'o', 'e', 'i', 'u', 'v', 'f', 'g', 's', 'd', 'h', 'j', 'k', 'l', 'b', 'n', 'm'],
      guide: '右下角 B-N-M 紧挨着全是 i 开头——海滨(B=in) · 飞鸟(N=iao) · 拉面(M=ian)！',
      intro: ['滨:bin', '鸟:niao', '面:mian', '今:jin', '小:xiao', '天:tian'],
      singles: ['滨:bin', '鸟:niao', '面:mian', '今:jin', '小:xiao', '天:tian', '心:xin', '表:biao', '见:jian', '拼:pin', '电:dian', '聊:liao'],
      words: ['今:jin 天:tian', '小:xiao 鸟:niao', '明:ming 天:tian', '电:dian 影:ying', '见:jian 面:mian', '拼:pin 音:yin', '信:xin 心:xin', '目:mu 标:biao', '条:tiao 件:jian', '新:xin 闻:wen'],
      sentences: [
        '今:jin 天:tian 看:kan 电:dian 影:ying ， 明:ming 天:tian 去:qu 见:jian 面:mian ， 聊:liao 天:tian 很:hen 开:kai 心:xin 。',
        '海:hai 滨:bin 看:kan 小:xiao 鸟:niao ， 树:shu 林:lin 真:zhen 清:qing 新:xin ， 迎:ying 面:mian 起:qi 大:da 风:feng 。',
        '拼:pin 音:yin 天:tian 天:tian 练:lian ， 目:mu 标:biao 很:hen 明:ming 显:xian ， 进:jin 步:bu 看:kan 得:de 见:jian 。',
        '新:xin 闻:wen 讲:jiang 条:tiao 件:jian ， 亲:qin 自:zi 签:qian 名:ming 片:pian ， 信:xin 心:xin 满:man 心:xin 间:jian 。'
      ]
    },
    {
      id: 4,
      shortName: '5区·走夏草',
      name: '第5区 · 左下走夏草追',
      badge: 'ou(Z) · ia/ua(X) · ao(C) · ui/ü(V)',
      focusKeys: ['z', 'x', 'c', 'v'],
      unlockedKeys: ['a', 'o', 'e', 'i', 'u', 'v', 'f', 'g', 's', 'd', 'h', 'j', 'k', 'l', 'b', 'n', 'm', 'z', 'x', 'c'],
      guide: '左下角 Z-X-C-V 连成线——走(Z=ou) 过 夏娃(X=ia/ua) 的 草(C=ao) 地去 追(V=ui/ü)！',
      intro: ['走:zou', '夏:xia', '话:hua', '草:cao', '追:zhui', '女:nv'],
      singles: ['走:zou', '夏:xia', '草:cao', '花:hua', '追:zhui', '会:hui', '好:hao', '家:jia', '到:dao', '女:nv', '周:zhou', '水:shui'],
      words: ['走:zou 路:lu', '花:hua 草:cao', '夏:xia 天:tian', '追:zhui 赶:gan', '开:kai 会:hui', '收:shou 到:dao', '画:hua 画:hua', '报:bao 告:gao', '回:hui 家:jia', '旅:lv 游:you'],
      sentences: [
        '收:shou 到:dao 好:hao 消:xiao 息:xi ， 周:zhou 末:mo 去:qu 旅:lv 游:you ， 早:zao 点:dian 走:zou 路:lu 回:hui 家:jia 。',
        '夏:xia 天:tian 花:hua 草:cao 香:xiang ， 小:xiao 猫:mao 追:zhui 青:qing 蛙:wa ， 绿:lv 树:shu 绕:rao 山:shan 沟:gou 。',
        '开:kai 会:hui 交:jiao 报:bao 告:gao ， 讲:jiang 话:hua 有:you 条:tiao 理:li ， 大:da 家:jia 都:dou 夸:kua 好:hao 。',
        '清:qing 早:zao 喝:he 开:kai 水:shui ， 出:chu 门:men 走:zou 大:da 道:dao ， 口:kou 袋:dai 装:zhuang 手:shou 表:biao 。'
      ]
    },
    {
      id: 5,
      shortName: '6区·上排收官',
      name: '第6区 · 上排软月云与两翼',
      badge: 'uan(R) · ue(T) · un(Y) · iu(Q) · ei(W) · uo(O) · ie(P)',
      focusKeys: ['r', 't', 'y', 'q', 'w', 'o', 'p'],
      unlockedKeys: Object.keys(KEY_INFO),
      guide: '上排中“软(R=uan) 月(T=ue) 云(Y=un)”；左上“球(Q=iu) 喂(W=ei)”，右上“喔(O=uo) 撇(P=ie)”；零声母单字双击、双字全拼、ang=ah！',
      intro: ['软:ruan', '月:yue', '云:yun', '秋:qiu', '喂:wei', '多:duo', '撇:pie'],
      singles: ['软:ruan', '月:yue', '云:yun', '秋:qiu', '喂:wei', '多:duo', '撇:pie', '学:xue', '安:an', '昂:ang', '鹅:e', '耳:er'],
      words: ['学:xue 习:xi', '软:ruan 件:jian', '白:bai 云:yun', '秋:qiu 天:tian', '因:yin 为:wei', '谢:xie 谢:xie', '工:gong 作:zuo', '音:yin 乐:yue', '准:zhun 备:bei', '方:fang 案:an', '激:ji 昂:ang', '耳:er 朵:duo'],
      sentences: [
        '秋:qiu 天:tian 听:ting 音:yin 乐:yue ， 学:xue 习:xi 新:xin 软:ruan 件:jian ， 解:jie 决:jue 问:wen 题:ti 飞:fei 快:kuai 。',
        '白:bai 云:yun 飘:piao 蓝:lan 天:tian ， 微:wei 风:feng 吹:chui 落:luo 叶:ye ， 朋:peng 友:you 约:yue 打:da 球:qiu 。',
        '因:yin 为:wei 准:zhun 备:bei 足:zu ， 工:gong 作:zuo 很:hen 顺:shun 利:li ， 谢:xie 谢:xie 你:ni 配:pei 合:he 。',
        '方:fang 案:an 已:yi 确:que 认:ren ， 斗:dou 志:zhi 正:zheng 激:ji 昂:ang ， 绝:jue 对:dui 不:bu 退:tui 缩:suo 。',
        '白:bai 鹅:e 游:you 清:qing 水:shui ， 耳:er 朵:duo 听:ting 喜:xi 鹊:que ， 岁:sui 月:yue 多:duo 美:mei 好:hao 。'
      ]
    }
  ];

  // 第 7 站：终极全键盘混合复杂句子大考（24条多场景高覆盖混合长句）
  const COMPLEX_SENTENCES = [
    '今:jin 天:tian 晚:wan 上:shang 我:wo 们:men 去:qu 哪:na 里:li 吃:chi 饭:fan ， 你:ni 有:you 什:shen 么:me 好:hao 的:de 建:jian 议:yi 吗:ma ？',
    '这:zhe 份:fen 工:gong 作:zuo 方:fang 案:an 我:wo 已:yi 经:jing 修:xiu 改:gai 完:wan 了:le ， 麻:ma 烦:fan 你:ni 抽:chou 空:kong 看:kan 一:yi 眼:yan 。',
    '小:xiao 鹤:he 双:shuang 拼:pin 只:zhi 要:yao 坚:jian 持:chi 练:lian 习:xi 三:san 天:tian ， 手:shou 指:zhi 就:jiu 能:neng 形:xing 成:cheng 肌:ji 肉:rou 记:ji 忆:yi 。',
    '不:bu 管:guan 是:shi 电:dian 脑:nao 键:jian 盘:pan 还:hai 是:shi 手:shou 机:ji 屏:ping 幕:mu ， 两:liang 下:xia 一:yi 字:zi 节:jie 奏:zou 非:fei 常:chang 舒:shu 服:fu 。',
    '周:zhou 末:mo 如:ru 果:guo 天:tian 气:qi 晴:qing 朗:lang 的:de 话:hua ， 打:da 算:suan 约:yue 几:ji 个:ge 朋:peng 友:you 出:chu 去:qu 散:san 步:bu 放:fang 松:song 。',
    '刚:gang 才:cai 开:kai 会:hui 讨:tao 论:lun 的:de 项:xiang 目:mu 进:jin 度:du 很:hen 顺:shun 利:li ， 大:da 家:jia 配:pei 合:he 得:de 相:xiang 当:dang 默:mo 契:qi 。',
    '遇:yu 到:dao 暂:zan 时:shi 想:xiang 不:bu 起:qi 来:lai 的:de 韵:yun 母:mu 不:bu 用:yong 着:zhao 急:ji ， 先:xian 想:xiang 它:ta 属:shu 于:yu 哪:na 个:ge 领:ling 地:di 。',
    '秋:qiu 天:tian 傍:bang 晚:wan 吹:chui 着:zhe 微:wei 风:feng 听:ting 音:yin 乐:yue ， 整:zheng 个:ge 人:ren 都:dou 觉:jue 得:de 神:shen 清:qing 气:qi 爽:shuang 。',
    '麻:ma 烦:fan 帮:bang 我:wo 确:que 认:ren 一:yi 下:xia 明:ming 天:tian 的:de 车:che 票:piao 时:shi 间:jian ， 早:zao 点:dian 出:chu 发:fa 避:bi 免:mian 迟:chi 到:dao 。',
    '收:shou 到:dao 你:ni 的:de 消:xiao 息:xi 了:le ， 这:zhe 个:ge 问:wen 题:ti 我:wo 马:ma 上:shang 处:chu 理:li ， 稍:shao 后:hou 给:gei 你:ni 回:hui 复:fu 结:jie 果:guo 。',
    '养:yang 成:cheng 盲:mang 打:da 习:xi 惯:guan 以:yi 后:hou 眼:yan 睛:jing 不:bu 用:yong 盯:ding 着:zhe 键:jian 盘:pan ， 输:shu 入:ru 效:xiao 率:lv 直:zhi 接:jie 翻:fan 倍:bei 。',
    '熟:shu 能:neng 生:sheng 巧:qiao 是:shi 学:xue 习:xi 任:ren 何:he 技:ji 能:neng 最:zui 快:kuai 的:de 方:fang 法:fa ， 慢:man 就:jiu 是:shi 快:kuai 稳:wen 扎:zha 稳:wen 打:da 。',
    '春:chun 江:jiang 潮:chao 水:shui 连:lian 海:hai 平:ping ， 海:hai 上:shang 明:ming 月:yue 共:gong 潮:chao 生:sheng ， 滟:yan 滟:yan 随:sui 波:bo 千:qian 万:wan 里:li 。',
    '昨:zuo 晚:wan 下:xia 了:le 一:yi 场:chang 大:da 雨:yu ， 今:jin 早:zao 推:tui 开:kai 窗:chuang 户:hu 空:kong 气:qi 格:ge 外:wai 清:qing 新:xin 凉:liang 爽:shuang 。',
    '请:qing 把:ba 最:zui 新:xin 版:ban 本:ben 的:de 演:yan 示:shi 文:wen 稿:gao 发:fa 到:dao 群:qun 里:li ， 下:xia 午:wu 三:san 点:dian 准:zhun 时:shi 连:lian 线:xian 。',
    '手:shou 机:ji 触:chu 屏:ping 打:da 字:zi 最:zui 怕:pa 按:an 键:jian 太:tai 多:duo 误:wu 触:chu ， 双:shuang 拼:pin 恰:qia 好:hao 解:jie 决:jue 了:le 这:zhe 个:ge 痛:tong 点:dian 。',
    '如:ru 果:guo 觉:jue 得:de 两:liang 秒:miao 提:ti 示:shi 已:yi 经:jing 跟:gen 得:de 上:shang 了:le ， 不:bu 妨:fang 切:qie 换:huan 到:dao 纯:chun 盲:mang 打:da 挑:tiao 战:zhan 自:zi 己:ji 。',
    '外:wai 面:mian 快:kuai 递:di 已:yi 经:jing 放:fang 在:zai 门:men 口:kou 柜:gui 子:zi 上:shang 了:le ， 回:hui 家:jia 的:de 时:shi 候:hou 记:ji 得:de 顺:shun 手:shou 拿:na 进:jin 来:lai 。',
    '真:zhen 正:zheng 的:de 高:gao 手:shou 从:cong 不:bu 死:si 记:ji 硬:ying 背:bei 口:kou 诀:jue ， 而:er 是:shi 靠:kao 每:mei 天:tian 聊:liao 天:tian 自:zi 然:ran 养:yang 成:cheng 手:shou 感:gan 。',
    '落:luo 霞:xia 与:yu 孤:gu 鹜:wu 齐:qi 飞:fei ， 秋:qiu 水:shui 共:gong 长:chang 天:tian 一:yi 色:se ， 经:jing 典:dian 名:ming 句:ju 打:da 起:qi 来:lai 行:xing 云:yun 流:liu 水:shui 。',
    '这:zhe 家:jia 店:dian 的:de 招:zhao 牌:pai 拉:la 面:mian 味:wei 道:dao 确:que 实:shi 不:bu 错:cuo ， 下:xia 次:ci 带:dai 朋:peng 友:you 一:yi 起:qi 过:guo 来:lai 尝:chang 尝:chang 。',
    '在:zai 安:an 静:jing 的:de 图:tu 书:shu 馆:guan 里:li 不:bu 方:fang 便:bian 语:yu 音:yin 输:shu 入:ru ， 这:zhe 时:shi 候:hou 双:shuang 拼:pin 盲:mang 打:da 就:jiu 派:pai 上:shang 用:yong 场:chang 了:le 。',
    '每:mei 个:ge 分:fen 区:qu 的:de 句:ju 子:zi 测:ce 试:shi 都:dou 顺:shun 利:li 通:tong 过:guo 以:yi 后:hou ， 混:hun 合:he 长:chang 句:ju 也:ye 就:jiu 水:shui 到:dao 渠:qu 成:cheng 了:le 。',
    '无:wu 论:lun 遇:yu 到:dao 多:duo 复:fu 杂:za 的:de 段:duan 落:luo ， 保:bao 持:chi 呼:hu 吸:xi 平:ping 稳:wen ， 眼:yan 睛:jing 永:yong 远:yuan 比:bi 手:shou 指:zhi 提:ti 前:qian 看:kan 两:liang 个:ge 字:zi 。'
  ];

  // 薄弱键靶向回炉微特训词典
  const REMEDIAL_WORDS = {
    q: ['秋:qiu 天:tian', '请:qing 求:qiu', '打:da 球:qiu'],
    w: ['因:yin 为:wei', '微:wei 风:feng', '准:zhun 备:bei'],
    r: ['软:ruan 件:jian', '喜:xi 欢:huan', '完:wan 全:quan'],
    t: ['音:yin 乐:yue', '解:jie 决:jue', '学:xue 习:xi'],
    y: ['白:bai 云:yun', '顺:shun 利:li', '讨:tao 论:lun'],
    u: ['读:du 书:shu', '舒:shu 服:fu', '马:ma 上:shang'],
    i: ['吃:chi 饭:fan', '处:chu 理:li', '车:che 票:piao'],
    o: ['工:gong 作:zuo', '如:ru 果:guo', '通:tong 过:guo'],
    p: ['谢:xie 谢:xie', '直:zhi 接:jie', '解:jie 决:jue'],
    s: ['放:fang 松:song', '使:shi 用:yong', '成:cheng 功:gong'],
    d: ['时:shi 代:dai', '开:kai 心:xin', '修:xiu 改:gai'],
    f: ['认:ren 真:zhen', '什:shen 么:me', '问:wen 题:ti'],
    g: ['成:cheng 功:gong', '微:wei 风:feng', '整:zheng 个:ge'],
    h: ['方:fang 向:xiang', '帮:bang 忙:mang', '傍:bang 晚:wan'],
    j: ['方:fang 案:an', '看:kan 见:jian', '散:san 步:bu'],
    k: ['飞:fei 快:kuai', '已:yi 经:jing', '晴:qing 朗:lang'],
    l: ['双:shuang 拼:pin', '商:shang 量:liang', '情:qing 况:kuang'],
    z: ['节:jie 奏:zou', '周:zhou 末:mo', '抽:chou 空:kong'],
    x: ['大:da 家:jia', '计:ji 划:hua', '下:xia 午:wu'],
    c: ['早:zao 点:dian', '报:bao 告:gao', '讨:tao 论:lun'],
    v: ['知:zhi 道:dao', '回:hui 复:fu', '效:xiao 率:lv'],
    b: ['拼:pin 音:yin', '进:jin 度:du', '信:xin 心:xin'],
    n: ['小:xiao 鹤:he', '消:xiao 息:xi', '车:che 票:piao'],
    m: ['今:jin 天:tian', '见:jian 面:mian', '时:shi 间:jian'],
    a: ['大:da 家:jia', '方:fang 案:an', '马:ma 上:shang'],
    e: ['小:xiao 鹤:he', '配:pei 合:he', '车:che 票:piao']
  };

  global.XiaoheCurriculum = {
    FINAL_MAP,
    KEY_INFO,
    KB_ROWS,
    CHAPTERS,
    COMPLEX_SENTENCES,
    REMEDIAL_WORDS,
    parsePinyin,
    pinyinToXiaohe,
    tok
  };
})(typeof window !== 'undefined' ? window : globalThis);
