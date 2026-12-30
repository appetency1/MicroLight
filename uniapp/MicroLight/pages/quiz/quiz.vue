<template>
  <view class="view quiz" :class="{ 'no-motion': !motionOn }" :style="{ paddingTop: topPad + 'px' }">
    <view class="nav-row">
      <text class="nav-back" @tap="quit">‹ 退出</text>
      <text class="nav-meta">第 {{ asked + 1 }} 题 · 约 3 分钟</text>
    </view>

    <view class="progress"><view class="progress-in" :style="{ width: pct + '%' }"></view></view>

    <view v-if="phaseHint" class="phase-hint">
      <text class="phase-text">{{ phaseHint }}</text>
    </view>

    <view v-if="q" class="q-wrap" :class="{ hide: !qVisible }">
      <text class="q-text serif">{{ q.text }}</text>
      <text class="q-hint">{{ qHint }}</text>
    </view>

    <!-- 5 点量表 -->
    <view v-if="q && q.ui === 'scale5'" class="opts">
      <view
        v-for="(label, i) in scale"
        :key="label"
        class="opt"
        :class="{ on: answers[q.id] === i + 1 }"
        :style="optStyle(i)"
        @tap="answer(i + 1)"
      >
        <text class="opt-label">{{ label }}</text>
        <view v-if="answers[q.id] === i + 1" class="tick"></view>
      </view>
    </view>

    <!-- 二选一：两张对照卡 + 两个"略偏"选项 -->
    <view v-else-if="q && phase === 'duel'" class="duels">
      <view
        v-for="d in duelCards"
        :key="d.key"
        class="duel"
        :class="{ on: answers[q.id] === d.score }"
        :style="optStyle(duelCards.indexOf(d))"
        @tap="answer(d.score)"
      >
        <view class="duel-head">
          <text class="duel-key">{{ d.key }}</text>
          <text class="duel-name serif">{{ d.name }}</text>
        </view>
        <text v-for="(line, li) in d.lines" :key="li" class="duel-line">{{ line }}</text>
        <text class="duel-cta">{{ answers[q.id] === d.score ? '已选这个' : '选这个 ›' }}</text>
      </view>

      <view class="mid-opts">
        <view
          v-for="o in duelMid"
          :key="o.key"
          class="mid-opt"
          :class="{ on: answers[q.id] === o.score }"
          @tap="answer(o.score)"
        >
          <text class="mid-label">{{ o.label }}</text>
        </view>
      </view>
    </view>

    <!-- 普通四选一 -->
    <view v-else-if="q" class="opts">
      <view
        v-for="o in q.options"
        :key="o.key"
        class="opt opt-keyed"
        :class="{ on: answers[q.id] === o.score }"
        :style="optStyle(q.options.indexOf(o))"
        @tap="answer(o.score)"
      >
        <text class="opt-key">{{ o.key }}</text>
        <text class="opt-label">{{ o.label }}</text>
      </view>
    </view>

    <view class="bottom">
      <text v-if="canBack" class="text-link" @tap="goBack">‹ 上一题</text>
    </view>
  </view>
</template>

<script>
import { nextQuestion, estimateProgress, PHASE_LABEL } from '../../common/adaptive.js'
import { store } from '../../common/store.js'
import { motion } from '../../common/motion.js'
import { pageTop } from '../../common/nav.js'

const SCALE = ['完全不想做', '不太想做', '说不上', '有点想做', '很想做']

export default {
  data() {
    return {
      topPad: 18,
      motionOn: true,
      scale: SCALE,
      q: null,
      qVisible: false,
      phase: '',
      answers: {},
      timing: {},
      enterAt: 0,
      startedAt: 0,
      locked: false,
      asked: 0,
      pct: 0,
      history: [],
      optDelay: 0
    }
  },
  computed: {
    phaseHint() {
      if (this.phase === 'core') return ''
      return PHASE_LABEL[this.phase] || ''
    },
    qHint() {
      if (!this.q) return ''
      if (this.q.ui === 'scale5') return '按第一反应，不用想太久'
      if (this.phase === 'duel') return '两边的日常都写出来了，选更像你的那一种'
      return '选一个最接近的'
    },
    // 二选一题：把四个选项拆成两张大卡 + 两个"略偏"选项
    duelCards() {
      if (!this.q || !this.q.options) return []
      const a = this.q.options[0]
      const b = this.q.options[3]
      if (!a || !b) return []
      return [this.toCard(a, 'A'), this.toCard(b, 'B')]
    },
    duelMid() {
      if (!this.q || !this.q.options) return []
      return this.q.options.slice(1, 3)
    },
    canBack() {
      return this.history.length > 0
    }
  },
  onLoad(options) {
    const p = options && options.resume === '1' ? store.getProgress() : null
    if (p && p.answers) {
      this.answers = p.answers
      this.timing = p.timing || {}
      this.startedAt = p.startedAt || Date.now()
    } else {
      this.startedAt = Date.now()
    }
    this.topPad = pageTop(true)
    this.motionOn = motion.isOn()
    this.loadNext(true)
  },
  methods: {
    enter(delay) {
      return motion.enter(delay)
    },
    optStyle(i) {
      if (!this.qVisible) return {}
      return motion.enter(200 + i * 40)
    },
    toCard(opt, key) {
      // 选项文案形如「取数、建模、写结论给业务看（数据分析师）」
      const m = opt.label.match(/^(.*)（(.+)）$/)
      const daily = m ? m[1] : opt.label
      const name = m ? m[2] : ''
      const lines = daily.split('、').filter(s => s.length).slice(0, 3)
      return { key: key, name: name, lines: lines, score: opt.score }
    },
    // 每一题都由前面已答的内容算出来，不是预先生成的序列
    loadNext(first) {
      const nx = nextQuestion(this.answers)
      if (nx.done) {
        this.finish()
        return
      }
      const apply = () => {
        this.q = nx.question
        this.phase = nx.phase
        this.enterAt = Date.now()
        const p = estimateProgress(this.answers)
        this.asked = p.index
        this.pct = p.percent
        this.qVisible = true
      }
      if (first) {
        apply()
        setTimeout(() => { this.qVisible = true }, 20)
      } else {
        // 旧题先淡出 140ms，再换新题并入场
        this.qVisible = false
        setTimeout(apply, 140)
      }
    },
    answer(value) {
      if (this.locked || !this.q) return
      this.locked = true
      const prev = this.answers[this.q.id]
      this.answers[this.q.id] = value
      this.timing[this.q.id] = Date.now() - this.enterAt
      if (prev === undefined) {
        this.history.push({ id: this.q.id, value: value })
      } else {
        const h = this.history.find(x => x.id === this.q.id)
        if (h) { h.value = value }
      }
      this.persist()
      // 留 150ms 让用户看见自己选中了哪一项
      setTimeout(() => {
        this.locked = false
        this.loadNext(false)
      }, 150)
    },
    goBack() {
      if (!this.history.length || this.locked) return
      const h = this.history.pop()
      delete this.answers[h.id]
      delete this.timing[h.id]
      this.persist()
      this.locked = true
      this.loadNext(false)
      setTimeout(() => { this.locked = false }, 320)
    },
    persist() {
      store.saveProgress({
        answers: this.answers,
        timing: this.timing,
        startedAt: this.startedAt
      })
    },
    finish() {
      store.saveSession({
        version: 'v3',
        startedAt: this.startedAt,
        finishedAt: Date.now(),
        answers: this.answers,
        timing: this.timing
      })
      store.clearProgress()
      uni.redirectTo({ url: '/pages/result/result' })
    },
    quit() {
      this.persist()
      uni.navigateBack({ delta: 1 })
    }
  }
}
</script>

<style>
.quiz { display: flex; flex-direction: column; }

.nav-row { margin-bottom: 12rpx; }
.nav-meta { font-size: 13px; color: #6F6A5D; }

.progress {
  height: 8rpx;
  background: #E4DCCB;
  border-radius: 4rpx;
  overflow: hidden;
  margin-bottom: 46rpx;
}
.progress-in {
  height: 100%;
  background: #A9651A;
  transition: width 320ms cubic-bezier(.22, .61, .36, 1);
}

.phase-hint {
  margin-bottom: 46rpx;
  padding: 20rpx 24rpx;
  background: #F2E5D3;
  border-radius: 23rpx;
}
.phase-text { font-size: 13px; line-height: 1.6; color: #7C4712; }

/* 题干：淡出 140ms 比入场 220ms 快，位移只有 6px */
.q-wrap {
  margin-bottom: 52rpx;
  transition: opacity 140ms cubic-bezier(.4, 0, 1, 1), transform 140ms cubic-bezier(.4, 0, 1, 1);
}
.q-wrap.hide { opacity: 0; transform: translateY(-6px); }
.no-motion .q-wrap { transition: none; }
.q-text {
  display: block;
  font-size: 26px;
  line-height: 1.45;
  letter-spacing: .01em;
  color: #191814;
}
.q-hint { display: block; margin-top: 20rpx; font-size: 13px; color: #6F6A5D; }

.opts { flex: 1; }
.opt {
  display: flex;
  align-items: center;
  min-height: 108rpx;
  padding: 22rpx 26rpx;
  margin-bottom: 16rpx;
  background: #FFFDF8;
  border: 1rpx solid #E7E1D4;
  border-radius: 20rpx;
  transition: background-color 180ms cubic-bezier(.22, .61, .36, 1), border-color 180ms cubic-bezier(.22, .61, .36, 1);
}
.opt.on { background: #191814; border-color: #191814; }
.opt.on .opt-label, .opt.on .opt-key { color: #F5F2EA; }
.opt-key {
  width: 44rpx;
  font-size: 15px;
  color: #6F6A5D;
  flex-shrink: 0;
}
.opt-label { flex: 1; font-size: 17px; line-height: 1.5; color: #46433B; }
.no-motion .opt { transition: none; }

/* 对勾：用两条边框旋转，不用字形 ✓ */
.tick {
  width: 18rpx;
  height: 10rpx;
  margin-left: 16rpx;
  border-left: 2rpx solid #F5F2EA;
  border-bottom: 2rpx solid #F5F2EA;
  transform: rotate(-45deg);
  flex-shrink: 0;
}

/* 二选一：两张对照卡 */
.duel { margin-bottom: 20rpx; }
.duel {
  display: block;
  padding: 28rpx 26rpx;
  background: #FFFDF8;
  border: 1rpx solid #E7E1D4;
  border-radius: 27rpx;
  transition: background-color 200ms cubic-bezier(.22, .61, .36, 1), border-color 200ms cubic-bezier(.22, .61, .36, 1);
}
.duel.on { background: #191814; border-color: #191814; }
.duel.on .duel-key, .duel.on .duel-name { color: #F5F2EA; }
.duel.on .duel-line { color: rgba(245, 242, 234, .72); }
.duel.on .duel-cta { color: #F5F2EA; }
.no-motion .duel { transition: none; }
.duel-head { display: flex; align-items: baseline; margin-bottom: 14rpx; }
.duel-key { width: 44rpx; font-size: 13px; color: #7C4712; flex-shrink: 0; }
.duel-name { flex: 1; font-size: 20px; line-height: 1.3; color: #191814; }
.duel-line {
  display: block;
  font-size: 14px;
  line-height: 1.7;
  color: #46433B;
}
.duel-cta {
  display: block;
  margin-top: 16rpx;
  font-size: 13px;
  color: #7C4712;
}

.mid-opts { display: flex; }
.mid-opt {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 88rpx;
  margin-right: 14rpx;
  background: #FFFDF8;
  border: 1rpx solid #E7E1D4;
  border-radius: 20rpx;
}
.mid-opt:last-child { margin-right: 0; }
.mid-opt.on { background: #191814; border-color: #191814; }
.mid-opt.on .mid-label { color: #F5F2EA; }
.mid-label { font-size: 15px; color: #46433B; }

.bottom { padding: 24rpx 0 48rpx; }
</style>
