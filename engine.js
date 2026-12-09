/* 小鹤双拼 v3 引擎：三档可调提示(2秒提示/不提示纯盲打/全程提示) + 6区独立句子通关考 + 终极全混合复杂长句考 */
(function (global) {
  const C = global.XiaoheCurriculum;
  const STORAGE_KEY = 'xiaohe_autopilot_v3';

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
        osc.frequency.setValueAtTime(560, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.032);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
        osc.start(now);
        osc.stop(now + 0.036);
      } else if (type === 'word') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.045);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        osc.start(now);
        osc.stop(now + 0.05);
      } else if (type === 'error') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(155, now);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.095);
      } else if (type === 'levelup') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.07);
        osc.frequency.setValueAtTime(783.99, now + 0.14);
        osc.frequency.setValueAtTime(1046.5, now + 0.21);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.start(now);
        osc.stop(now + 0.37);
      }
    } catch (e) {}
  }

  function vibrate(pattern, enabled) {
    if (!enabled) return;
    try {
      if (global.navigator && global.navigator.vibrate) {
        global.navigator.vibrate(pattern);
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

  function calcGrade(cpm, acc) {
    if (acc >= 95 && cpm >= 40) return 'S';
    if (acc >= 90 && cpm >= 26) return 'A';
    return 'B';
  }

  class AutoPilotCoach {
    constructor(onChange) {
      this.onChange = onChange || (() => {});
      this.settings = {
        hintMode: 'delay2s', // 'delay2s' (2秒提示) | 'blind' (不提示纯盲打) | 'always' (全程显示)
        sound: true,
        haptic: true,
        theme: 'auto',
        colorZone: true
      };

      // zoneIdx: 0..5 为 6 大分区；6 为终极全键盘混合句子测试
      this.zoneIdx = 0;
      // step: 区内4步 'S1'(认键) | 'S2'(单字盲打) | 'S3'(词组) | 'S4'(本区句子考) | 'MIXED'(终极混合句子考) | 'REMEDIAL'(靶向回炉)
      this.step = 'S1';
      this.remedialReturn = { zoneIdx: 0, step: 'MIXED' };

      this.passedZones = {}; // { '0': 'S'|'A'|'B', ... }
      this.keyStats = {};
      this.mixedCursor = 0;

      // 队列运行态
      this.queue = [];
      this.qIdx = 0;
      this.tIdx = 0;
      this.subIdx = 0;
      this.typedFirst = '';

      // 计时、连击与反馈
      this.promptAt = Date.now();
      this.charStartAt = Date.now();
      this.timerSeq = 0; // 用于驱动前端CSS 2秒进度条动画重置
      this.stallRevealed = false;
      this.manualPeeked = false;
      this.stallTimer = null;
      this.wrongKeyFlash = '';
      this.wrongTimer = null;
      this.curErrors = 0;
      this.requeueCount = 0;

      this.combo = 0;
      this.maxCombo = 0;
      this.lastHitBadge = null; // { text, tone, seq }
      this.hitSeq = 0;

      // 轮次测速统计（用于 S4 本区句子测试整轮 & MIXED 混合长句单句）
      this.roundStartAt = 0;
      this.roundChars = 0;
      this.roundKeystrokes = 0;
      this.roundErrors = 0;
      this.roundFullPyLen = 0;
      this.roundWeakKeys = new Set();

      this.summaryReport = null; // 句子考结束后的 S/A/B 评级战报
      this.levelUpBanner = null;
      this.bannerTimer = null;
      this.coachNotice = '';

      this.initStats();
      this.load();
      this.startStep(this.zoneIdx, this.step, false);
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
        if (typeof data.zoneIdx === 'number') this.zoneIdx = Math.min(Math.max(data.zoneIdx, 0), 6);
        if (data.step && data.step !== 'REMEDIAL') this.step = data.step;
        if (data.passedZones && typeof data.passedZones === 'object') this.passedZones = data.passedZones;
        if (typeof data.mixedCursor === 'number') this.mixedCursor = data.mixedCursor;
        if (typeof data.maxCombo === 'number') this.maxCombo = data.maxCombo;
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
          zoneIdx: this.zoneIdx,
          step: this.step === 'REMEDIAL' ? this.remedialReturn.step : this.step,
          passedZones: this.passedZones,
          mixedCursor: this.mixedCursor,
          maxCombo: this.maxCombo,
          settings: this.settings,
          keyStats: this.keyStats
        }));
      } catch (e) {}
    }

    setHintMode(mode) {
      if (!['delay2s', 'blind', 'always'].includes(mode)) return;
      this.settings.hintMode = mode;
      this.manualPeeked = false;
      this.armPromptTimer();
      const desc = {
        delay2s: '已切换为【2秒提示】：抢在2秒条走完前打出计为盲打，满2秒自动点亮提示。',
        blind: '已切换为【纯盲打(不提示)】：已关闭一切自动提示，忘死时可点右侧“瞄一眼”。',
        always: '已切换为【全程提示】：实时高亮目标键位与韵母口诀。'
      }[mode];
      this.coachNotice = desc;
      this.save();
      this.onChange();
    }

    peekOnce() {
      if (this.summaryReport) return;
      this.manualPeeked = true;
      const exp = this.getExpectedKey();
      if (exp && C.KEY_INFO[exp]) {
        this.roundWeakKeys.add(exp);
        this.coachNotice = `💡 瞄一眼：[${exp.toUpperCase()}] —— ${C.KEY_INFO[exp].tip}`;
        if (['S2', 'S3'].includes(this.step) && this.requeueCount < 8) {
          this.scheduleRequeue(this.queue[this.qIdx], this.coachNotice + '（已安排3题后重考）');
        }
      }
      this.onChange();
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
        z: this.zoneIdx,
        st: this.step === 'REMEDIAL' ? this.remedialReturn.step : this.step,
        p: this.passedZones,
        m: this.mixedCursor,
        hm: this.settings.hintMode,
        s: compactStats
      });
      return 'XH3:' + global.btoa(unescape(encodeURIComponent(payload)));
    }

    importSyncCode(codeStr) {
      const clean = (codeStr || '').trim();
      if (!clean.startsWith('XH3:')) throw new Error('同步码格式不正确（应以 XH3: 开头）');
      const json = decodeURIComponent(escape(global.atob(clean.slice(4))));
      const data = JSON.parse(json);
      this.initStats();
      this.zoneIdx = Math.min(Math.max(Number(data.z) || 0, 0), 6);
      this.step = ['S1', 'S2', 'S3', 'S4', 'MIXED'].includes(data.st) ? data.st : 'S1';
      this.passedZones = data.p && typeof data.p === 'object' ? data.p : {};
      this.mixedCursor = Number(data.m) || 0;
      if (['delay2s', 'blind', 'always'].includes(data.hm)) this.settings.hintMode = data.hm;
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
      this.startStep(this.zoneIdx, this.step, false);
    }

    resetAll() {
      this.initStats();
      this.zoneIdx = 0;
      this.step = 'S1';
      this.passedZones = {};
      this.mixedCursor = 0;
      this.combo = 0;
      this.maxCombo = 0;
      this.save();
      this.startStep(0, 'S1', false);
    }

    isKeySingleMastered(k) {
      if (C.KEY_INFO[k].zone === 0) return true;
      const s = this.keyStats[k];
      if (!s) return false;
      const bw = s.blindWindow;
      const okCount = bw.filter((x) => x.ok).length;
      if (okCount < 3) return false;
      const acc = okCount / bw.length;
      const avg = bw.reduce((sum, x) => sum + x.ms, 0) / bw.length;
      return acc >= 0.75 && avg <= 1350;
    }

    getGlobalMasteryCount() {
      const keys = Object.keys(C.KEY_INFO).filter((k) => C.KEY_INFO[k].zone !== 0);
      const done = keys.filter((k) => this.isKeySingleMastered(k) || (this.keyStats[k].hits >= 5 && this.keyStats[k].avgMs <= 1350)).length;
      return { done, total: keys.length };
    }

    getLiveStats() {
      if (!this.roundStartAt || this.roundChars === 0) {
        return { cpm: 0, acc: 100 };
      }
      const mins = Math.max((Date.now() - this.roundStartAt) / 60000, 0.008);
      const cpm = Math.round(this.roundChars / mins);
      const total = this.roundKeystrokes + this.roundErrors;
      const acc = total > 0 ? Math.round((this.roundKeystrokes / total) * 100) : 100;
      return { cpm, acc };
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

    // 启动当前按键的 2 秒提示计时器（仅在 delay2s 且非全程提示环节下运行）
    isCountdownActive() {
      if (this.summaryReport) return false;
      if (this.settings.hintMode !== 'delay2s') return false;
      if (this.step === 'S1') return false; // S1认键默认直接高亮引导
      if (this.stallRevealed || this.manualPeeked || this.curErrors >= 1) return false;
      return true;
    }

    armPromptTimer() {
      clearTimeout(this.stallTimer);
      this.stallRevealed = false;
      this.manualPeeked = false;
      this.promptAt = Date.now();
      if (this.subIdx === 0) this.charStartAt = Date.now();
      this.timerSeq++;

      if (this.settings.hintMode === 'delay2s' && this.step !== 'S1') {
        this.stallTimer = setTimeout(() => {
          this.stallRevealed = true;
          const exp = this.getExpectedKey();
          if (exp && C.KEY_INFO[exp] && C.KEY_INFO[exp].zone !== 0) {
            this.roundWeakKeys.add(exp);
          }
          // 2秒没按出来自动重考
          if (['S2', 'S3'].includes(this.step) && this.requeueCount < 8) {
            const tip = exp && C.KEY_INFO[exp] ? C.KEY_INFO[exp].tip : '';
            this.scheduleRequeue(this.queue[this.qIdx], `⏱️ 满2秒提示：${tip}（稍后将重考巩固）`);
          }
          this.onChange();
        }, 2000);
      }
    }

    skipPunctuation() {
      const curItem = this.queue[this.qIdx];
      if (!curItem) return;
      while (this.tIdx < curItem.length && curItem[this.tIdx].isPunct) {
        this.tIdx++;
      }
    }

    resetRoundMetrics() {
      this.roundStartAt = 0;
      this.roundChars = 0;
      this.roundKeystrokes = 0;
      this.roundErrors = 0;
      this.roundFullPyLen = 0;
      this.roundWeakKeys = new Set();
    }

    startStep(zIdx, stepName, announce = true, remedialKeys = []) {
      clearTimeout(this.stallTimer);
      this.zoneIdx = zIdx;
      if (zIdx === 6 && !['MIXED', 'REMEDIAL'].includes(stepName)) {
        stepName = 'MIXED';
      }
      this.step = stepName;
      this.qIdx = 0;
      this.tIdx = 0;
      this.subIdx = 0;
      this.typedFirst = '';
      this.curErrors = 0;
      this.requeueCount = 0;
      this.summaryReport = null;
      this.lastHitBadge = null;
      this.resetRoundMetrics();

      const ch = C.CHAPTERS[Math.min(zIdx, C.CHAPTERS.length - 1)];

      if (stepName === 'S1') {
        this.queue = ch.intro.map((s) => C.tok(s));
        this.coachNotice = `【${ch.shortName} · ①认键】${ch.guide}`;
      } else if (stepName === 'S2') {
        let pool = [...ch.singles];
        if (zIdx > 0) {
          const prev = C.CHAPTERS.slice(0, zIdx).flatMap((p) => p.singles);
          pool = pool.concat(shuffle(prev).slice(0, 3));
        }
        this.queue = shuffle(pool).map((s) => C.tok(s));
        this.coachNotice = `【${ch.shortName} · ②单字盲打】抢在提示前反应 ≤1.3秒 达标，点亮全部本区键位绿灯自动进入词组！`;
        if (announce) this.showBanner('进入 ② 单字闪电盲打', '无提示快速命中即可点亮键位达标灯');
      } else if (stepName === 'S3') {
        this.queue = shuffle(ch.words).slice(0, 8).map((s) => C.tok(s));
        this.coachNotice = `【${ch.shortName} · ③本区词组】单字已过关！连打高频双字词，准备迎接本区句子通关考。`;
        if (announce) this.showBanner('单字达标 → 进入 ③ 本区词组', '建立四键一词连贯手感');
      } else if (stepName === 'S4') {
        // 本区专属句子测试（4~5句全部连测，出整轮通关评级！）
        this.queue = ch.sentences.map((s) => C.tok(s));
        this.coachNotice = `【${ch.shortName} · ④本区句子测试】共 ${this.queue.length} 条本区专属测试句，脱离拼音看汉字直打，通关点亮本区印章！`;
        if (announce) this.showBanner(`开启 ${ch.shortName} 专属句子测试`, `共 ${this.queue.length} 句高密度测试，检验本区真实盲打水平`);
      } else if (stepName === 'MIXED') {
        this.zoneIdx = 6;
        const sentStr = C.COMPLEX_SENTENCES[this.mixedCursor % C.COMPLEX_SENTENCES.length];
        this.queue = [C.tok(sentStr)];
        this.coachNotice = `【🏆 终极全混合句子测试 #${(this.mixedCursor % C.COMPLEX_SENTENCES.length) + 1}/${C.COMPLEX_SENTENCES.length}】全键盘综合盲打，句末出 S/A/B 评级与卡顿键靶向回炉！`;
        if (announce) this.showBanner('🏆 终极全键盘混合句子测试', '24条复杂长句实战 + 智能弱项回炉');
      } else if (stepName === 'REMEDIAL') {
        const drillStrings = [];
        remedialKeys.slice(0, 2).forEach((rk) => {
          const candidates = C.REMEDIAL_WORDS[rk] || [];
          drillStrings.push(...candidates.slice(0, 2));
        });
        this.queue = (drillStrings.length ? drillStrings : ['小:xiao 鹤:he', '双:shuang 拼:pin']).map((s) => C.tok(s));
        const keyNames = remedialKeys.slice(0, 2).map((k) => `${k.toUpperCase()}(${C.KEY_INFO[k].ym})`).join('、');
        this.coachNotice = `【⚡ 10秒靶向强化】针对刚才句子里卡顿/按错的 ${keyNames} 快速加固，打完立即继续！`;
        if (announce) this.showBanner('⚡ 薄弱键 10 秒靶向回炉', `强化 ${keyNames}`);
      }

      this.skipPunctuation();
      this.save();
      this.armPromptTimer();
      this.onChange();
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

    isHintRevealedNow() {
      if (this.settings.hintMode === 'always') return true;
      if (this.manualPeeked || this.stallRevealed) return true;
      // S1 认键阶段在默认 delay2s 下直接展示引导；但如果用户显式开了“纯盲打”，连 S1 也尊重纯盲打！
      if (this.step === 'S1' && this.settings.hintMode !== 'blind') return true;
      // 纯盲打模式下即使按错1次也不自动泄题（连错3次才兜底防死锁，或用户主动点“瞄一眼”）
      if (this.settings.hintMode === 'blind') {
        return this.curErrors >= 3;
      }
      return this.curErrors >= 1;
    }

    shouldHighlightTarget() {
      if (this.summaryReport) return false;
      return this.isHintRevealedNow();
    }

    shouldShowKeycapHint(k) {
      if (this.settings.hintMode === 'always') {
        if (this.zoneIdx < 6 && this.step !== 'REMEDIAL') {
          return C.CHAPTERS[this.zoneIdx].unlockedKeys.includes(k);
        }
        return true;
      }
      if ((this.step === 'S1' || this.step === 'REMEDIAL') && this.settings.hintMode !== 'blind') {
        const z = Math.min(this.zoneIdx, C.CHAPTERS.length - 1);
        return this.step === 'REMEDIAL' ? true : C.CHAPTERS[z].unlockedKeys.includes(k);
      }
      if (this.isHintRevealedNow() && k === this.getExpectedKey()) {
        return true;
      }
      return false;
    }

    shouldShowTokenPinyin(isCurrentToken) {
      if (this.settings.hintMode === 'always') return true;
      // 单字与词组阶段显示汉字拼音（考的是看拼音能否盲打出双拼键）；句子测试（S4 / MIXED）默认隐藏拼音考看字直打！
      if (['S1', 'S2', 'S3', 'REMEDIAL'].includes(this.step)) {
        return true;
      }
      if (isCurrentToken && this.isHintRevealedNow()) {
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
        s.blindWindow.push({ ok, ms: ok ? clamped : 2600 });
        if (s.blindWindow.length > 4) s.blindWindow.shift();
      }
    }

    handleKey(rawKey) {
      const k = (rawKey || '').toLowerCase();

      if (this.summaryReport) {
        if (k === ' ' || k === 'enter') {
          this.proceedAfterSummary();
        }
        return;
      }

      if (!/^[a-z]$/.test(k)) return;
      const tok = this.getCurrentToken();
      if (!tok) return;

      if (!this.roundStartAt) {
        this.roundStartAt = Date.now();
      }

      const expected = tok.code[this.subIdx];
      const elapsed = Date.now() - this.promptAt;
      const wasBlind = !this.isHintRevealedNow();

      if (k === expected) {
        this.roundKeystrokes++;
        this.recordMetric(expected, true, elapsed, wasBlind);

        if (['S4', 'MIXED'].includes(this.step) && (!wasBlind || elapsed > 1900) && C.KEY_INFO[expected].zone !== 0) {
          this.roundWeakKeys.add(expected);
        }

        if (this.step === 'S2' && wasBlind && elapsed > 1450 && C.KEY_INFO[expected].zone !== 0 && this.requeueCount < 8) {
          this.scheduleRequeue(this.queue[this.qIdx], `“${tok.c}”(${expected.toUpperCase()}) 耗时 ${(elapsed / 1000).toFixed(1)}s，已加入稍后提速重考`);
        }

        this.curErrors = 0;

        if (this.subIdx === 0) {
          playTone('tap', this.settings.sound);
          vibrate(8, this.settings.haptic);
          this.typedFirst = k;
          this.subIdx = 1;
          this.armPromptTimer();
        } else {
          // 完成整字（2码）
          playTone('word', this.settings.sound);
          vibrate(12, this.settings.haptic);
          this.roundChars++;
          this.roundFullPyLen += tok.py.length;

          const charMs = Date.now() - this.charStartAt;
          this.hitSeq++;
          if (wasBlind) {
            this.combo++;
            if (this.combo > this.maxCombo) this.maxCombo = this.combo;
            if (charMs <= 750) {
              this.lastHitBadge = { text: `⚡秒杀 ${(charMs / 1000).toFixed(1)}s`, tone: 'fast', seq: this.hitSeq };
            } else if (charMs <= 1450) {
              this.lastHitBadge = { text: `✨熟练 ${(charMs / 1000).toFixed(1)}s`, tone: 'good', seq: this.hitSeq };
            } else {
              this.lastHitBadge = { text: `👍命中 ${(charMs / 1000).toFixed(1)}s`, tone: 'norm', seq: this.hitSeq };
            }
          } else {
            this.combo = 0;
            this.lastHitBadge = { text: '💡提示辅助', tone: 'hint', seq: this.hitSeq };
          }

          this.typedFirst = '';
          this.subIdx = 0;
          this.tIdx++;
          this.skipPunctuation();

          const curItem = this.queue[this.qIdx];
          if (this.tIdx >= curItem.length) {
            this.onItemFinished();
            return;
          }
          this.armPromptTimer();
        }
        this.save();
        this.onChange();
      } else {
        // 按错
        playTone('error', this.settings.sound);
        vibrate([16, 28, 16], this.settings.haptic);
        this.combo = 0;
        this.curErrors++;
        this.roundErrors++;
        this.recordMetric(expected, false, elapsed, true);
        if (C.KEY_INFO[expected].zone !== 0) {
          this.roundWeakKeys.add(expected);
        }

        this.wrongKeyFlash = k;
        clearTimeout(this.wrongTimer);
        this.wrongTimer = setTimeout(() => {
          this.wrongKeyFlash = '';
          this.onChange();
        }, 300);

        if (this.settings.hintMode === 'blind' && this.curErrors < 3) {
          this.coachNotice = `纯盲打模式：按键有误（再想一想它属于哪个领地，或点右侧“💡瞄一眼”）`;
          if (['S2', 'S3'].includes(this.step) && this.requeueCount < 8) {
            this.scheduleRequeue(this.queue[this.qIdx], this.coachNotice);
          }
        } else {
          const tip = C.KEY_INFO[expected].tip;
          if (['S2', 'S3', 'REMEDIAL'].includes(this.step) && this.requeueCount < 8) {
            this.scheduleRequeue(this.queue[this.qIdx], `纠偏：[${expected.toUpperCase()}] ${tip}（已安排3题后重考）`);
          } else {
            this.coachNotice = `纠偏：“${tok.c}(${tok.py})” 应按 [${expected.toUpperCase()}] —— ${tip}`;
          }
        }

        this.save();
        this.onChange();
      }
    }

    handleBackspace() {
      if (this.subIdx === 1) {
        this.subIdx = 0;
        this.typedFirst = '';
        this.armPromptTimer();
        this.onChange();
      }
    }

    scheduleRequeue(itemTokens, noticeText) {
      if (itemTokens._requeued) {
        this.coachNotice = noticeText;
        return;
      }
      itemTokens._requeued = true;
      this.requeueCount++;
      const cloned = itemTokens.map((t) => ({ ...t }));
      const insertPos = Math.min(this.qIdx + 3, this.queue.length);
      this.queue.splice(insertPos, 0, cloned);
      this.coachNotice = noticeText;
    }

    onItemFinished() {
      // 1. 终极混合句子考：每打完 1 条复杂长句出一次单句评级战报
      if (this.step === 'MIXED') {
        clearTimeout(this.stallTimer);
        const live = this.getLiveStats();
        const grade = calcGrade(live.cpm, live.acc);
        const savedKeys = Math.max(0, this.roundFullPyLen - this.roundChars * 2);
        const weakArr = Array.from(this.roundWeakKeys);
        const curNum = (this.mixedCursor % C.COMPLEX_SENTENCES.length) + 1;
        this.mixedCursor = (this.mixedCursor + 1) % C.COMPLEX_SENTENCES.length;

        this.summaryReport = {
          kind: 'MIXED',
          title: `混合长句 #${curNum} 完成`,
          grade,
          cpm: live.cpm,
          acc: live.acc,
          chars: this.roundChars,
          savedKeys,
          weakKeys: weakArr
        };
        playTone('levelup', this.settings.sound);
        this.save();
        this.onChange();
        return;
      }

      // 2. 队列中还有下一题（包括 S4 本区句子考的 4~5 条连续句子！）
      if (this.qIdx + 1 < this.queue.length) {
        this.qIdx++;
        this.tIdx = 0;
        this.subIdx = 0;
        this.typedFirst = '';
        this.curErrors = 0;
        this.skipPunctuation();
        this.armPromptTimer();
        this.save();
        this.onChange();
        return;
      }

      // 3. 当前步骤队列全部完成！
      const ch = C.CHAPTERS[Math.min(this.zoneIdx, C.CHAPTERS.length - 1)];

      if (this.step === 'S1') {
        this.startStep(this.zoneIdx, 'S2', true);
        return;
      }

      if (this.step === 'S2') {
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
          this.coachNotice = `单字冲刺：按键 ${names} 盲打还可更快，已追加 ${addItems.length} 字巩固！`;
          this.armPromptTimer();
          this.onChange();
          return;
        }
        this.startStep(this.zoneIdx, 'S3', true);
        return;
      }

      if (this.step === 'S3') {
        this.startStep(this.zoneIdx, 'S4', true);
        return;
      }

      if (this.step === 'S4') {
        // 本区专属句子测试全部 4~5 句打完！生成本区通关评级战报！
        clearTimeout(this.stallTimer);
        const live = this.getLiveStats();
        const grade = calcGrade(live.cpm, live.acc);
        const savedKeys = Math.max(0, this.roundFullPyLen - this.roundChars * 2);
        const weakArr = Array.from(this.roundWeakKeys);

        // 记录本区最高等级勋章
        const rankOrder = { S: 3, A: 2, B: 1 };
        const prevGrade = this.passedZones[this.zoneIdx];
        if (!prevGrade || rankOrder[grade] > rankOrder[prevGrade]) {
          this.passedZones[this.zoneIdx] = grade;
        }

        this.summaryReport = {
          kind: 'ZONE_EXAM',
          zoneIdx: this.zoneIdx,
          title: `🏅 ${ch.name} · 句子测试通关！`,
          grade,
          cpm: live.cpm,
          acc: live.acc,
          chars: this.roundChars,
          savedKeys,
          weakKeys: weakArr
        };
        playTone('levelup', this.settings.sound);
        this.save();
        this.onChange();
        return;
      }

      if (this.step === 'REMEDIAL') {
        // 靶向回炉结束，返回原目标区或下一区
        const target = this.remedialReturn || { zoneIdx: 6, step: 'MIXED' };
        this.startStep(target.zoneIdx, target.step, false);
        this.coachNotice = '✓ 薄弱键强化完成！继续实战测试。';
        this.onChange();
      }
    }

    proceedAfterSummary(action = 'default') {
      if (!this.summaryReport) return;
      const rep = this.summaryReport;
      this.summaryReport = null;

      if (action === 'retry') {
        if (rep.kind === 'ZONE_EXAM') {
          this.startStep(rep.zoneIdx, 'S4', false);
        } else {
          this.mixedCursor = (this.mixedCursor - 1 + C.COMPLEX_SENTENCES.length) % C.COMPLEX_SENTENCES.length;
          this.startStep(6, 'MIXED', false);
        }
        return;
      }

      if (rep.kind === 'ZONE_EXAM') {
        const nextZone = rep.zoneIdx + 1 < C.CHAPTERS.length ? rep.zoneIdx + 1 : 6;
        const nextStep = nextZone === 6 ? 'MIXED' : 'S1';
        if (action !== 'skip_drill' && rep.weakKeys.length > 0) {
          this.remedialReturn = { zoneIdx: nextZone, step: nextStep };
          this.startStep(rep.zoneIdx, 'REMEDIAL', true, rep.weakKeys);
        } else {
          this.startStep(nextZone, nextStep, true);
        }
        return;
      }

      // MIXED 混合大考后续
      if (action !== 'skip_drill' && rep.weakKeys.length > 0) {
        this.remedialReturn = { zoneIdx: 6, step: 'MIXED' };
        this.startStep(6, 'REMEDIAL', true, rep.weakKeys);
      } else {
        this.startStep(6, 'MIXED', false);
      }
    }
  }

  global.AutoPilotCoach = AutoPilotCoach;
})(typeof window !== 'undefined' ? window : globalThis);
