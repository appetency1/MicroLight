<template>
  <view class="view result" :class="{ 'no-motion': !motionOn }" :style="{ paddingTop: topPad + 'px' }">
    <view class="nav-row">
      <text class="nav-back" @tap="goHome">‹ 首页</text>
    </view>

    <!-- 计算中：唯一允许循环动效的一屏 -->
    <view v-if="r && !a" class="computing">
      <view class="pulse">
        <view class="ring r1"></view>
        <view class="ring r2"></view>
        <view class="ring r3"></view>
        <view class="core"></view>
      </view>
      <text class="compute-title serif">28 个回答，正在收成一句话</text>
      <text class="compute-sub">通常 5 秒，别关掉</text>
      <view class="steps">
        <view class="step done"><text class="step-tick"></text><text class="step-text">读你的选择</text></view>
        <view class="step done"><text class="step-tick"></text><text class="step-text">对齐岗位日常</text></view>
        <view class="step doing"><text class="step-dots"></text><text class="step-text">写下理由</text></view>
      </view>
      <text class="text-link compute-ghost" @tap="goHome">先看看已答的部分</text>
    </view>

    <block v-else-if="r">
      <text class="kicker">你的结论</text>
      <text class="headline serif rise-in-8" :style="entered ? enter(0) : null">{{ a ? a.headline : '' }}</text>

      <text v-if="a && a.summary" class="body-txt rise-in" :style="entered ? enter(80) : null">{{ a.summary }}</text>

      <view v-if="a && a.insight" class="insight rise-in" :style="entered ? enter(160) : null">
        <text class="insight-label">你可能没意识到的一件事</text>
        <text class="insight-text">{{ a.insight }}</text>
      </view>

      <view class="hairline sep"></view>

      <text class="kicker">值得先看的方向</text>

      <view
        v-for="(j, i) in jobs"
        :key="j.name"
        class="dir rise-in"
        :style="entered ? enter(240 + i * 60) : null"
        @tap="goDetail(j.name)"
      >
        <view class="dir-head">
          <text class="dir-idx">{{ pad2(i + 1) }}</text>
          <text class="dir-name serif">{{ j.name }}</text>
        </view>
        <text v-if="j.why" class="dir-why">{{ j.why }}</text>
        <text class="dir-link">看看日常 ›</text>
      </view>

      <!-- 免责句与主按钮放在底部固定条：真实摘要 150~220 字，
           放在流里会被推到折叠线以下，而免责句必须常驻可见（见 RK-03） -->
      <view class="cta-space"></view>

      <view class="foot-links rise-in" :style="entered ? enter(520) : null">
        <text class="text-link" @tap="retest">重新测一次</text>
        <text class="dot-sep">·</text>
        <text class="text-link" @tap="openDebug">计算详情</text>
      </view>
    </block>

    <text v-else class="muted-txt">还没有结果。</text>

    <view v-if="r && a" class="result-bar">
      <text class="disclaimer">{{ DISCLAIMER }}</text>
      <view v-if="jobs.length" class="btn btn-ink" @tap="goVerify">拿一个方向，真做 30 分钟</view>
    </view>
  </view>
</template>

<script>
import { store } from '../../common/store.js'
import { buildAdaptiveResult } from '../../common/adaptive.js'
import { analyze } from '../../common/ai.js'
import { motion } from '../../common/motion.js'
import { pageTop } from '../../common/nav.js'
import { CONFIG } from '../../common/config.js'

export default {
  data() {
    return {
      topPad: 18,
      motionOn: true,
      entered: false,
      r: null,
      a: null,
      jobs: [],
      DISCLAIMER: CONFIG.disclaimer
    }
  },
  onLoad(options) {
    this.topPad = pageTop(true)
    this.motionOn = motion.isOn()
    const s = store.getSession()
    if (s && options.from !== 'history') {
      this.run(s)
    } else {
      this.loadSaved()
    }
  },
  methods: {
    enter(delay) {
      return motion.enter(delay)
    },
    pad2(n) {
      return n < 10 ? '0' + n : '' + n
    },
    goHome() { uni.reLaunch({ url: '/pages/index/index' }) },
    retest() {
      store.clearSession()
      store.clearProgress()
      uni.redirectTo({ url: '/pages/quiz/quiz' })
    },
    openDebug() { uni.navigateTo({ url: '/pages/debug/debug' }) },
    goDetail(name) {
      if (!name) return
      uni.navigateTo({ url: '/pages/detail/detail?job=' + encodeURIComponent(name) })
    },
    goVerify() {
      const j = this.jobs[0]
      if (!j) return
      uni.navigateTo({
        url: '/pages/verify/verify?job=' + encodeURIComponent(j.name)
      })
    },
    async run(session) {
      const r = buildAdaptiveResult(session.answers)
      this.r = r

      const a = await analyze(r, session.answers)
      this.a = a
      this.jobs = (a.jobs || []).slice(0, 3).map((j, i) => {
        const real = r.topJobs[i] || r.topJobs.find(x => x.name === j.name) || {}
        return {
          name: j.name,
          why: j.why,
          daily: real.daily || '',
          entry: real.entry || ''
        }
      })
      this.reveal()

      store.saveResult({
        createdAt: Date.now(),
        dimName: r.dimName,
        core: r.core,
        probes: r.probes.slice(0, 8),
        jobs: r.jobs.slice(0, 6),
        form: r.form,
        formText: r.formText,
        gap: r.gap,
        answeredCount: r.answeredCount,
        constraints: r.constraints,
        analysis: a
      })
      store.clearSession()
    },
    loadSaved() {
      const saved = store.getResult()
      if (!saved) { uni.reLaunch({ url: '/pages/index/index' }); return }
      this.r = saved
      this.a = saved.analysis
      this.jobs = (saved.jobs || []).slice(0, 3).map((j, i) => {
        const aj = saved.analysis && saved.analysis.jobs ? saved.analysis.jobs[i] : null
        return {
          name: j.name,
          why: aj && aj.name === j.name ? aj.why : '',
          daily: j.daily,
          entry: j.entry
        }
      })
      this.reveal()
    },
    reveal() {
      this.entered = false
      setTimeout(() => { this.entered = true }, 30)
    }
  }
}
</script>

<style>
.result { display: flex; flex-direction: column; }
.nav-row { margin-bottom: 36rpx; }

/* 真实摘要 150~220 字，行高收到 1.62，免责句和按钮才不用滚太远 */
.body-txt { line-height: 1.62; }

.headline {
  margin: 12rpx 0 26rpx;
  font-size: 30px;
  line-height: 1.28;
  letter-spacing: .01em;
  color: #191814;
}

.insight {
  margin: 28rpx 0 8rpx;
  padding: 24rpx 26rpx;
  background: #F2E5D3;
  border-radius: 23rpx;
}
.insight-label {
  display: block;
  font-size: 11px;
  letter-spacing: 2px;
  color: #7C4712;
  margin-bottom: 12rpx;
}
.insight-text { display: block; font-size: 15px; line-height: 1.8; color: #46433B; }

.sep { margin: 28rpx 0 20rpx; }

.dir {
  margin-top: 16rpx;
  padding: 22rpx 26rpx;
  background: #FFFDF8;
  border: 1rpx solid #E7E1D4;
  border-radius: 27rpx;
}
.dir-head { display: flex; align-items: baseline; margin-bottom: 10rpx; }
.dir-idx { width: 46rpx; font-size: 13px; color: #7C4712; flex-shrink: 0; }
.dir-name { flex: 1; font-size: 22px; line-height: 1.3; color: #191814; }
.dir-why {
  display: block;
  font-size: 13px;
  line-height: 1.7;
  color: #7C4712;
}
.dir-link {
  display: block;
  margin-top: 10rpx;
  font-size: 13px;
  color: #7C4712;
}

/* 免责句：常驻，不折叠，固定在底部条里 */
.disclaimer {
  display: block;
  font-size: 12px;
  line-height: 1.6;
  color: #6F6A5D;
  text-align: center;
  margin-bottom: 14rpx;
}

/* 底部固定条：免责句 + 主按钮，常驻可见 */
.result-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  padding: 16rpx 42rpx;
  padding-bottom: calc(16rpx + constant(safe-area-inset-bottom));
  padding-bottom: calc(16rpx + env(safe-area-inset-bottom));
  background: #F5F2EA;
}
.result-bar::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: -34px;
  height: 34px;
  background: linear-gradient(to bottom, rgba(245, 242, 234, 0), #F5F2EA);
}
/* 给固定条留出空间 */
.cta-space { height: 220rpx; }

.foot-links {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 8rpx;
  padding-bottom: 24rpx;
}
.dot-sep { margin: 0 18rpx; font-size: 13px; color: #B3AEA2; }

/* 计算中 */
.computing {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 120rpx;
}
.pulse {
  position: relative;
  width: 192rpx;
  height: 192rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ring {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 24rpx;
  height: 24rpx;
  margin: -12rpx 0 0 -12rpx;
  border: 1rpx solid #A9651A;
  border-radius: 50%;
  opacity: 0;
  animation: ring-out 4.8s cubic-bezier(.22, .61, .36, 1) infinite;
}
.ring.r2 { animation-delay: 1.6s; }
.ring.r3 { animation-delay: 3.2s; }
.core {
  width: 24rpx;
  height: 24rpx;
  border-radius: 50%;
  background: #A9651A;
  animation: breathe 2.4s cubic-bezier(.22, .61, .36, 1) infinite;
}
@keyframes breathe {
  0%, 100% { transform: scale(1); opacity: .9; }
  50% { transform: scale(1.12); opacity: 1; }
}
@keyframes ring-out {
  0% { transform: scale(.14); opacity: .55; }
  70% { opacity: 0; }
  100% { transform: scale(1); opacity: 0; }
}
.no-motion .core, .no-motion .ring { animation: none; }

.compute-title { margin-top: 40rpx; font-size: 26px; line-height: 1.45; color: #191814; text-align: center; }
.compute-sub { margin-top: 16rpx; font-size: 13px; color: #6F6A5D; }
.steps { margin-top: 44rpx; }
.step {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 18rpx;
}
.step-text { font-size: 13px; color: #6F6A5D; margin-left: 14rpx; }
.step-tick {
  width: 16rpx;
  height: 8rpx;
  border-left: 2rpx solid #A9651A;
  border-bottom: 2rpx solid #A9651A;
  transform: rotate(-45deg);
}
.step-dots {
  width: 16rpx;
  height: 4rpx;
  background: #A9651A;
  border-radius: 2rpx;
  animation: dot-blink 1.4s ease-in-out infinite;
}
@keyframes dot-blink {
  0%, 100% { opacity: .22; }
  50% { opacity: 1; }
}
.no-motion .step-dots { animation: none; }
.compute-ghost { margin-top: 30rpx; }
</style>
