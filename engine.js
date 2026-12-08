/* 五阶自动驾驶 AI 教练状态机 (L1认路 -> L2单字盲打门槛检测 -> L3双字词 -> L4脱拼短语 -> L5复杂长句+靶向回炉) */
(function (global) {
  const C = global.XiaoheCurriculum;
  const STORAGE_KEY = 'xiaohe_autopilot_v2';

  // Web Audio 合成轻量机械按键音（零外部音频文件依赖）
  let audioCtx = null;
  function playTone(type, enabled) {
    if (!enabled) return;
    try {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (type === 'tap') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.035);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
        osc.start(now);
        osc.stop(now + 0.04);
      } else if (type === 'error') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.095);
      } else if (type === 'levelup') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.08);
        osc.frequency.setValueAtTime(783.99, now + 0.16);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.start(now);
        osc.stop(now + 0.33);
      }
    } catch (e) {}
  }

  function vibrate(ms, enabled) {
    if (!enabled) return;
    try {
      if (global.navigator && global.navigator.vibrate) {
        global.navigator.vibrate(ms);
      }
    } catch (e) {}
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  class AutoPilotCoach {
    constructor(onChange) {
      this.onChange = onChange || (() => {});
      this.settings = {
        sound: true,
        haptic: true,
        theme: 'auto', // 'auto' | 'dark' | 'light'
        colorZone: true
      };

      this.chapterIdx = 0;
      this.level = 'L1'; // 'L1' | 'L2' | 'L3' | 'L4' | 'L5' | 'L5_REMEDIAL'
      this.completedChapters = [];
      this.keyStats = {}; // { k: { hits, misses, avgMs, blindWindow: [{ok, ms}] } }

      // 当前题目队列运行态
      this.queue = [];        // Array of token arrays: [ [{c,py,code,...}, ...], ... ]
      this.qIdx = 0;          // 当前第几道题
      this.tIdx = 0;          // 当前题目的第几个token
      this.subIdx = 0;        // 当前字的第几码 (0 or 1)
      this.typedFirst = '';   // 已敲出的第1码

      this.promptAt = Date.now();
      this.stallRevealed = false;
      this.stallTimer = null;
      this.wrongKeyFlash = '';
      this.wrongTimer = null;
      this.curErrors = 0;
      this.requeueCount = 0;

      // 句子测速与教练横幅反馈
      this.itemStartAt = 0;
      this.itemKeystrokes = 0;
      this.itemErrors = 0;
      this.itemFullPinyinLen = 0;
      this.itemWeakKeys = new Set();
      this.lastSummary = null; // 长句完成后的即时战报浮层（可一键或空格继续）
      this.coachNotice = '准备就绪：跟着高亮位置敲击，教练会自动根据你的反应速度推进环节。';
      this.levelUpBanner = null;
      this.bannerTimer = null;
      this.l5Cursor = 0;

      this.initStats();
      this.load();
      this.startLevel(this.chapterIdx, this.level, false);
    }

    initStats() {
      Object.keys(C.KEY_INFO).forEach((k) => {
        this.keyStats[k] = { hits: 0, misses: 0, avgMs: 0, blindWindow: [] };
      });
    }

    load() {
      try {
        const raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (typeof data.chapterIdx === 'number') this.chapterIdx = Math.min(Math.max(data.chapterIdx, 0), C.CHAPTERS.length - 1);
        if (data.level) this.level = data.level === 'L5_REMEDIAL' ? 'L5' : data.level;
        if (Array.isArray(data.completedChapters)) this.completedChapters = data.completedChapters;
        if (typeof data.l5Cursor === 'number') this.l5Cursor = data.l5Cursor;
        if (data.settings) this.settings = { ...this.settings, ...data.settings };
        if (data.keyStats) {
          Object.keys(C.KEY_INFO).forEach((k) => {
            if (data.keyStats[k]) {
              this.keyStats[k] = {
                hits: data.keyStats[k].hits || 0,
                misses: data.keyStats[k].misses || 0,
                avgMs: data.keyStats[k].avgMs || 0,
                blindWindow: Array.isArray(data.keyStats[k].blindWindow) ? data.keyStats[k].blindWindow.slice(-5) : []
              };
            }
          });
        }
      } catch (e) {}
    }

    save() {
      try {
        if (!global.localStorage) return;
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify({
          chapterIdx: this.chapterIdx,
          level: this.level === 'L5_REMEDIAL' ? 'L5' : this.level,
          completedChapters: this.completedChapters,
          l5Cursor: this.l5Cursor,
          settings: this.settings,
          keyStats: this.keyStats
        }));
      } catch (e) {}
    }

    exportSyncCode() {
      const compactStats = {};
      Object.keys(this.keyStats).forEach((k) => {
        const s = this.keyStats[k];
        if (s.hits > 0 || s.misses > 0) {
          compactStats[k] = [s.hits, s.misses, s.avgMs, s.blindWindow.map((w) => [w.ok ? 1 : 0, w.ms])];
        }
      });
      const payload = JSON.stringify({
        c: this.chapterIdx,
        l: this.level === 'L5_REMEDIAL' ? 'L5' : this.level,
        d: this.completedChapters,
        u: this.l5Cursor,
        s: compactStats
      });
      return 'XH2:' + global.btoa(unescape(encodeURIComponent(payload)));
    }

    importSyncCode(codeStr) {
      const clean = (codeStr || '').trim();
      if (!clean.startsWith('XH2:')) throw new Error('同步码格式不正确（应以 XH2: 开头）');
      const json = decodeURIComponent(escape(global.atob(clean.slice(4))));
      const data = JSON.parse(json);
      this.initStats();
      this.chapterIdx = Math.min(Math.max(Number(data.c) || 0, 0), C.CHAPTERS.length - 1);
      this.level = ['L1', 'L2', 'L3', 'L4', 'L5'].includes(data.l) ? data.l : 'L1';
      this.completedChapters = Array.isArray(data.d) ? data.d : [];
      this.l5Cursor = Number(data.u) || 0;
      if (data.s) {
        Object.keys(data.s).forEach((k) => {
          if (this.keyStats[k]) {
            const [hits, misses, avgMs, bw] = data.s[k];
            this.keyStats[k] = {
              hits: hits || 0,
              misses: misses || 0,
              avgMs: avgMs || 0,
              blindWindow: Array.isArray(bw) ? bw.map(([ok, ms]) => ({ ok: !!ok, ms })) : []
            };
          }
        });
      }
      this.save();
      this.startLevel(this.chapterIdx, this.level, false);
    }

    resetAll() {
      this.initStats();
      this.chapterIdx = 0;
      this.level = 'L1';
      this.completedChapters = [];
      this.l5Cursor = 0;
      this.save();
      this.startLevel(0, 'L1', false);
    }

    // 判断某个键的单字盲打是否已达标（准确率>=75% 且 均速<=1300ms 且至少盲打命中3次）
    isKeySingleMastered(k) {
      if (C.KEY_INFO[k].zone === 0) return true;
      const s = this.keyStats[k];
      if (!s) return false;
      const bw = s.blindWindow;
      const okCount = bw.filter((x) => x.ok).length;
      if (okCount < 3) return false;
      const acc = okCount / bw.length;
      const avg = bw.reduce((sum, x) => sum + x.ms, 0) / bw.length;
      return acc >= 0.75 && avg <= 1300;
    }

    getGlobalMasteryCount() {
      const keys = Object.keys(C.KEY_INFO).filter((k) => C.KEY_INFO[k].zone !== 0);
      const done = keys.filter((k) => this.isKeySingleMastered(k) || (this.keyStats[k].hits >= 4 && this.keyStats[k].avgMs <= 1350)).length;
      return { done, total: keys.length };
    }

    showBanner(title, subtitle) {
      clearTimeout(this.bannerTimer);
      this.levelUpBanner = { title, subtitle };
      playTone('levelup', this.settings.sound);
      this.bannerTimer = setTimeout(() => {
        this.levelUpBanner = null;
        this.onChange();
      }, 2800);
    }

    armStall(ms) {
      clearTimeout(this.stallTimer);
      this.stallRevealed = false;
      this.promptAt = Date.now();
      if (ms > 0) {
        this.stallTimer = setTimeout(() => {
          this.stallRevealed = true;
          this.onChange();
        }, ms);
      }
    }

    skipPunctuation() {
      const curItem = this.queue[this.qIdx];
      if (!curItem) return;
      while (this.tIdx < curItem.length && curItem[this.tIdx].isPunct) {
        this.tIdx++;
      }
    }

    startLevel(chIdx, lvl, announce = true, remedialKeys = []) {
      clearTimeout(this.stallTimer);
      this.chapterIdx = chIdx;
      this.level = lvl;
      this.qIdx = 0;
      this.tIdx = 0;
      this.subIdx = 0;
      this.typedFirst = '';
      this.curErrors = 0;
      this.requeueCount = 0;
      this.lastSummary = null;
      this.resetItemMetrics();

      const ch = C.CHAPTERS[chIdx];

      if (lvl === 'L1') {
        this.queue = ch.intro.map((s) => C.tok(s));
        this.coachNotice = `【L1 领地认路】先熟悉本章新增的 ${ch.focusKeys.length} 个键位方位，键盘已高亮目标键。`;
      } else if (lvl === 'L2') {
        // 混合本章全部单字 + 前序章节抽样单字防遗忘
        let pool = [...ch.singles];
        if (chIdx > 0) {
          const prevSingles = C.CHAPTERS.slice(0, chIdx).flatMap((p) => p.singles);
          pool = pool.concat(shuffle(prevSingles).slice(0, 3));
        }
        this.queue = shuffle(pool).map((s) => C.tok(s));
        this.coachNotice = '【L2 单字盲打检测】键帽提示已隐藏！每个新键盲打反应 ≤1.3秒 且高准确率，即自动升入词组环节。';
        if (announce) this.showBanner('晋级 L2 · 单字闪电盲打', '检验单字肌肉定位，达标后自动进入双字词');
      } else if (lvl === 'L3') {
        this.queue = shuffle(ch.words).slice(0, 7).map((s) => C.tok(s));
        this.coachNotice = '【L3 双字词连打】单字已过关！现在感受“四键一词”的左右手交替节奏。';
        if (announce) this.showBanner('单字已达标 → 晋级 L3 双字词', '开始建立连续四键的词组流畅感');
      } else if (lvl === 'L4') {
        const pList = shuffle(ch.phrases).slice(0, 3).map((s) => C.tok(s));
        const sList = ch.sentences.slice(0, 1).map((s) => C.tok(s));
        this.queue = [...pList, ...sList];
        this.coachNotice = '【L4 脱拼短语与短句】已隐藏头顶拼音！直接看汉字想双拼（卡顿 1.5 秒会自动提示）。';
        if (announce) this.showBanner('晋级 L4 · 脱离拼音看字直打', '告别拼音拐杖，打完本章验收句即解锁下一领地');
      } else if (lvl === 'L5') {
        const sentStr = C.COMPLEX_SENTENCES[this.l5Cursor % C.COMPLEX_SENTENCES.length];
        this.queue = [C.tok(sentStr)];
        this.coachNotice = '【L5 复杂长句实战】标点自动跳过，系统正在后台抓拍卡顿键，句末自动安排靶向微特训。';
        if (announce) this.showBanner('进入 L5 · 复杂长句自动驾驶巡航', '全键盘综合实战 + 智能弱项回炉闭环');
      } else if (lvl === 'L5_REMEDIAL') {
        const drillStrings = [];
        remedialKeys.slice(0, 2).forEach((rk) => {
          const candidates = C.REMEDIAL_WORDS[rk] || [];
          drillStrings.push(...candidates.slice(0, 2));
        });
        this.queue = (drillStrings.length ? drillStrings : ['小:xiao 鹤:he', '双:shuang 拼:pin']).map((s) => C.tok(s));
        const keyNames = remedialKeys.slice(0, 2).map((k) => `${k.toUpperCase()}(${C.KEY_INFO[k].ym})`).join('、');
        this.coachNotice = `【AI 靶向微回炉】刚才长句中 ${keyNames} 出现卡顿或失误，快速打完这 ${this.queue.length} 个强化词立刻切回长句！`;
        if (announce) this.showBanner('AI 靶向回炉微特训', `针对薄弱键 ${keyNames} 强化加固`);
      }

      this.skipPunctuation();
      this.save();
      this.armStall(this.level === 'L1' ? 0 : 1500);
      this.onChange();
    }

    resetItemMetrics() {
      this.itemStartAt = 0;
      this.itemKeystrokes = 0;
      this.itemErrors = 0;
      this.itemFullPinyinLen = 0;
      this.itemWeakKeys = new Set();
    }

    getCurrentToken() {
      const item = this.queue[this.qIdx];
      if (!item) return null;
      return item[this.tIdx] || null;
    }

    getExpectedKey() {
      const tok = this.getCurrentToken();
      if (!tok || tok.isPunct) return '';
      return tok.code[this.subIdx] || '';
    }

    // 决定当前是否应该在键盘上高亮目标键
    shouldHighlightTarget() {
      if (this.lastSummary) return false;
      if (this.level === 'L1') return true;
      if (this.curErrors >= 1 || this.stallRevealed) return true;
      return false;
    }

    // 决定某个键帽上是否显示韵母/翘舌提示
    shouldShowKeycapHint(k) {
      if (this.level === 'L1' || this.level === 'L5_REMEDIAL') {
        const unlocked = new Set(C.CHAPTERS[this.chapterIdx].unlockedKeys);
        return this.level === 'L5_REMEDIAL' ? true : unlocked.has(k);
      }
      // L2, L3, L4, L5 默认隐藏键帽韵母以训练真盲打，仅在卡顿超时或按错时点亮当前目标键的标签
      if ((this.curErrors >= 1 || this.stallRevealed) && k === this.getExpectedKey()) {
        return true;
      }
      return false;
    }

    // 决定汉字头顶是否显示全拼与双拼槽
    shouldShowTokenPinyin(isCurrentToken) {
      if (this.level === 'L1' || this.level === 'L2' || this.level === 'L3' || this.level === 'L5_REMEDIAL') {
        return true;
      }
      // L4 / L5 脱拼模式：只有当前字卡顿 1.5s 或按错时才浮现拼音
      if (isCurrentToken && (this.curErrors >= 1 || this.stallRevealed)) {
        return true;
      }
      return false;
    }

    recordMetric(key, ok, elapsedMs, isBlindAttempt) {
      const s = this.keyStats[key];
      if (!s) return;
      const clamped = Math.min(Math.max(elapsedMs || 800, 120), 4000);
      if (ok) {
        s.avgMs = s.hits === 0 ? clamped : Math.round(s.avgMs * 0.72 + clamped * 0.28);
        s.hits++;
      } else {
        s.misses++;
      }
      if (isBlindAttempt) {
        s.blindWindow.push({ ok, ms: ok ? clamped : 2500 });
        if (s.blindWindow.length > 4) s.blindWindow.shift();
      }
    }

    handleKey(rawKey) {
      const k = (rawKey || '').toLowerCase();

      // 如果正在长句结算卡片界面，按任意键或空格进入下一环节
      if (this.lastSummary) {
        if (k === ' ' || k === 'enter') {
          this.proceedAfterSummary();
        }
        return;
      }

      if (!/^[a-z]$/.test(k)) return;
      const tok = this.getCurrentToken();
      if (!tok) return;

      if (!this.itemStartAt) {
        this.itemStartAt = Date.now();
        this.itemFullPinyinLen = this.queue[this.qIdx]
          .filter((t) => !t.isPunct)
          .reduce((sum, t) => sum + t.py.length, 0);
      }

      const expected = tok.code[this.subIdx];
      const elapsed = Date.now() - this.promptAt;
      const wasBlind = this.level !== 'L1' && !this.stallRevealed && this.curErrors === 0;

      if (k === expected) {
        playTone('tap', this.settings.sound);
        vibrate(10, this.settings.haptic);
        this.itemKeystrokes++;
        this.recordMetric(expected, true, elapsed, wasBlind);

        // 长句与L2慢反应检测
        if ((this.level === 'L5' || this.level === 'L4') && elapsed > 1800 && C.KEY_INFO[expected].zone !== 0) {
          this.itemWeakKeys.add(expected);
        }

        const slowInL2 = this.level === 'L2' && elapsed > 1450 && C.KEY_INFO[expected].zone !== 0;
        if (slowInL2 && this.requeueCount < 8) {
          this.scheduleRequeue(this.queue[this.qIdx], `“${tok.c}”(${expected.toUpperCase()}) 反应 ${(elapsed / 1000).toFixed(1)}s 偏慢，已安排稍后重考加速`);
        }

        this.curErrors = 0;
        if (this.subIdx === 0) {
          this.typedFirst = k;
          this.subIdx = 1;
          this.armStall(this.level === 'L1' ? 0 : 1500);
        } else {
          // 当前汉字完成
          this.typedFirst = '';
          this.subIdx = 0;
          this.tIdx++;
          this.skipPunctuation();

          const curItem = this.queue[this.qIdx];
          if (this.tIdx >= curItem.length) {
            this.onItemFinished();
            return;
          }
          this.armStall(this.level === 'L1' ? 0 : 1500);
        }
        this.save();
        this.onChange();
      } else {
        // 按错处理
        playTone('error', this.settings.sound);
        vibrate([18, 30, 18], this.settings.haptic);
        this.curErrors++;
        this.itemErrors++;
        this.recordMetric(expected, false, elapsed, true);
        if (C.KEY_INFO[expected].zone !== 0) {
          this.itemWeakKeys.add(expected);
        }

        this.wrongKeyFlash = k;
        clearTimeout(this.wrongTimer);
        this.wrongTimer = setTimeout(() => {
          this.wrongKeyFlash = '';
          this.onChange();
        }, 320);

        // 错题自动插队间隔重现（L2/L3/L5_REMEDIAL）
        if (['L2', 'L3', 'L5_REMEDIAL'].includes(this.level) && this.requeueCount < 8) {
          const tip = C.KEY_INFO[expected].tip;
          this.scheduleRequeue(this.queue[this.qIdx], `按错提示：${ tip }（已加入 3 题后重现巩固）`);
        } else {
          this.coachNotice = `纠偏提示：“${tok.c}(${tok.py})” 需按 【${expected.toUpperCase()}】 —— ${C.KEY_INFO[expected].tip}`;
        }

        this.save();
        this.onChange();
      }
    }

    handleBackspace() {
      if (this.subIdx === 1) {
        this.subIdx = 0;
        this.typedFirst = '';
        this.onChange();
      }
    }

    scheduleRequeue(itemTokens, noticeText) {
      if (itemTokens._requeued) return;
      itemTokens._requeued = true;
      this.requeueCount++;
      const cloned = itemTokens.map((t) => ({ ...t }));
      const insertPos = Math.min(this.qIdx + 3, this.queue.length);
      this.queue.splice(insertPos, 0, cloned);
      this.coachNotice = noticeText;
    }

    onItemFinished() {
      const ch = C.CHAPTERS[this.chapterIdx];

      // L5 复杂长句单句结算战报 + 决定是否进入 AI 靶向回炉
      if (this.level === 'L5') {
        clearTimeout(this.stallTimer);
        const charCount = this.queue[this.qIdx].filter((t) => !t.isPunct).length;
        const mins = Math.max((Date.now() - this.itemStartAt) / 60000, 0.01);
        const cpm = Math.round(charCount / mins);
        const totalPress = this.itemKeystrokes + this.itemErrors;
        const acc = totalPress > 0 ? Math.round((this.itemKeystrokes / totalPress) * 100) : 100;
        const savedKeys = Math.max(0, this.itemFullPinyinLen - charCount * 2);
        const weakArr = Array.from(this.itemWeakKeys);

        this.l5Cursor = (this.l5Cursor + 1) % C.COMPLEX_SENTENCES.length;
        this.lastSummary = {
          cpm,
          acc,
          charCount,
          savedKeys,
          weakKeys: weakArr
        };
        this.save();
        this.onChange();
        return;
      }

      // 队列还有下一题
      if (this.qIdx + 1 < this.queue.length) {
        this.qIdx++;
        this.tIdx = 0;
        this.subIdx = 0;
        this.typedFirst = '';
        this.skipPunctuation();
        this.resetItemMetrics();
        this.armStall(this.level === 'L1' ? 0 : 1500);
        this.save();
        this.onChange();
        return;
      }

      // 当前阶段队列已打完：执行 AI 教练晋级判定！
      if (this.level === 'L1') {
        this.startLevel(this.chapterIdx, 'L2', true);
        return;
      }

      if (this.level === 'L2') {
        // 检查本章 focusKeys 是否全部单字盲打达标（设置人性化题量上限22题防死循环）
        const unmastered = ch.focusKeys.filter((fk) => !this.isKeySingleMastered(fk));
        if (unmastered.length > 0 && this.queue.length < 22) {
          const extra = ch.singles.filter((s) => {
            const t = C.tok(s)[0];
            return unmastered.includes(t.smKey) || unmastered.includes(t.ymKey);
          });
          const addItems = shuffle(extra.length ? extra : ch.singles).slice(0, 4).map((s) => C.tok(s));
          this.queue.push(...addItems);
          this.qIdx++;
          this.tIdx = 0;
          const names = unmastered.map((k) => k.toUpperCase()).join('、');
          this.coachNotice = `距离单字过关仅差一步：按键 ${names} 盲打还不够快，教练已追加 ${addItems.length} 个单字冲刺！`;
          this.armStall(1500);
          this.onChange();
          return;
        }
        this.startLevel(this.chapterIdx, 'L3', true);
        return;
      }

      if (this.level === 'L3') {
        this.startLevel(this.chapterIdx, 'L4', true);
        return;
      }

      if (this.level === 'L4') {
        if (!this.completedChapters.includes(this.chapterIdx)) {
          this.completedChapters.push(this.chapterIdx);
        }
        if (this.chapterIdx + 1 < C.CHAPTERS.length) {
          const nextCh = this.chapterIdx + 1;
          this.showBanner(`恭喜通关 ${ch.name}！`, `自动解锁下一领地：${C.CHAPTERS[nextCh].name}`);
          this.startLevel(nextCh, 'L1', false);
        } else {
          // 6章全部通关，正式进入 L5 复杂长句无限巡航！
          this.startLevel(this.chapterIdx, 'L5', true);
        }
        return;
      }

      if (this.level === 'L5_REMEDIAL') {
        // 靶向微特训结束，无缝切回下一条复杂长句！
        this.startLevel(this.chapterIdx, 'L5', false);
        this.coachNotice = '短板回炉加固完毕！继续下一条复杂长句实战。';
        this.onChange();
      }
    }

    proceedAfterSummary() {
      if (!this.lastSummary) return;
      const weak = this.lastSummary.weakKeys || [];
      this.lastSummary = null;
      if (weak.length > 0) {
        this.startLevel(this.chapterIdx, 'L5_REMEDIAL', true, weak);
      } else {
        this.startLevel(this.chapterIdx, 'L5', false);
      }
    }
  }

  global.AutoPilotCoach = AutoPilotCoach;
})(typeof window !== 'undefined' ? window : globalThis);
