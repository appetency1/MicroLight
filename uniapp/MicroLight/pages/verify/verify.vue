<template>
  <view class="view verify" :class="{ 'no-motion': !motionOn }" :style="{ paddingTop: topPad + 'px' }">
    <view class="top-veil" :style="{ height: statusBar + 'px' }"></view>

    <view class="nav-row">
      <text class="nav-back" @tap="back">‹ 返回</text>
    </view>

    <block v-if="job">
      <!-- 1 任务说明 -->
      <block v-if="stage === 'intro'">
        <text class="kicker">30 分钟验证</text>
        <text class="task-title serif rise-in" :style="entered ? enter(0) : null">{{ taskText }}</text>
        <text class="task-meta rise-in" :style="entered ? enter(60) : null">30 分钟 · 一部手机 · 不需要经验</text>

        <view class="sec rise-in" :style="entered ? enter(120) : null">
          <text class="sec-label">做完的标准</text>
          <view v-for="(c, i) in criteria" :key="i" class="check">
            <view class="check-box" :class="{ on: i < 0 }"></view>
            <text class="check-text">{{ c }}</text>
          </view>
        </view>

        <view class="sec rise-in" :style="entered ? enter(180) : null">
          <text class="sec-label">怎么做</text>
          <view v-for="(s, i) in steps" :key="i" class="how">
            <text class="how-n">{{ pad2(i + 1) }}</text>
            <text class="how-text">{{ s }}</text>
          </view>
        </view>

        <view class="cta rise-in" :style="entered ? enter(240) : null">
          <view class="btn btn-ink" @tap="start">开始计时</view>
          <view class="btn btn-ghost ghost" @tap="finish('done')">做完再记录</view>
        </view>
        <text class="tip">中途停下不算失败。你停在哪一步，本身就是结论。</text>
      </block>

      <!-- 2 计时 -->
      <block v-else-if="stage === 'running'">
        <text class="kicker">{{ job }}</text>
        <text class="task-title serif rise-in" :style="entered ? enter(0) : null">{{ taskText }}</text>

        <view class="timer">
          <text class="timer-num serif">{{ mmss }}</text>
          <text class="timer-hint">建议 30 分钟</text>
        </view>

        <view class="btn btn-ink" @tap="finish('done')">我做完了</view>
        <view class="btn btn-ghost ghost" @tap="finish('half')">先不做了</view>
      </block>

      <!-- 3 反馈 -->
      <block v-else-if="stage === 'feedback'">
        <text class="kicker">做完了，记一下</text>
        <text class="fb-title serif rise-in" :style="entered ? enter(0) : null">刚才那 30 分钟，是什么感觉</text>

        <view class="q rise-in" :style="entered ? enter(80) : null">
          <text class="q-title">整体感觉</text>
          <view class="dots">
            <view
              v-for="n in 5"
              :key="n"
              class="dot"
              :class="{ on: feel === n }"
              @tap="feel = n"
            ></view>
          </view>
          <view class="dot-labels"><text class="dot-l">难熬</text><text class="dot-r">想继续</text></view>
        </view>

        <view class="q rise-in" :style="entered ? enter(140) : null">
          <text class="q-title">还愿意再做一次吗</text>
          <view class="chips">
            <view
              v-for="o in intents"
              :key="o.key"
              class="chip"
              :class="{ on: intent === o.key }"
              @tap="intent = o.key"
            >
              <text class="chip-label">{{ o.label }}</text>
            </view>
          </view>
        </view>

        <view class="q rise-in" :style="entered ? enter(200) : null">
          <text class="q-title">哪一刻最想停（可以跳过）</text>
          <textarea
            v-model="escape"
            class="ta"
            placeholder="比如：动手那一步，一直想拖"
            placeholder-class="ph"
            maxlength="60"
          />
        </view>

        <text class="privacy">这些只存在你这台手机上</text>

        <view class="btn btn-ink" :class="{ 'is-off': !intent }" @tap="submit">存下来</view>
      </block>

      <!-- 4 结论 + 证据卡 -->
      <block v-else>
        <view class="ev rise-in" :style="entered ? enter(0) : null">
          <view class="row-between">
            <text class="ev-name serif">{{ job }}</text>
            <text v-if="intent === 'yes'" class="ev-tag">想继续</text>
          </view>
          <text class="ev-date">完成于 {{ today }}</text>
          <text v-if="escape" class="ev-note">「{{ escape }}」</text>
        </view>

        <text class="kicker">{{ job }}</text>
        <text class="verdict serif rise-in" :style="entered ? enter(80) : null">{{ verdict.title }}</text>
        <text class="body-txt rise-in" :style="entered ? enter(140) : null">{{ verdict.line }}</text>

        <view class="rows rise-in" :style="entered ? enter(200) : null">
          <view class="row-item"><text class="row-k">实际投入</text><text class="row-v">{{ minutes }} 分钟</text></view>
          <view class="row-item"><text class="row-k">完成情况</text><text class="row-v">{{ finishText }}</text></view>
          <view class="row-item"><text class="row-k">还想继续</text><text class="row-v">{{ intentText }}</text></view>
        </view>

        <text class="tip">{{ verdict.caveat }}</text>

        <view class="btn btn-ink" @tap="backToResult">回到结果</view>
        <view class="btn btn-ghost ghost" @tap="again">再验一个</view>
      </block>
    </block>

    <text v-else class="muted-txt">找不到这个方向。</text>
  </view>
</template>

<script>
import { probeOfJob } from '../../common/adaptive.js'
import { store } from '../../common/store.js'
import { motion } from '../../common/motion.js'
import { navMetrics, pageTop } from '../../common/nav.js'

const VERDICT = {
  yes: {
    title: '这件事，你确实坐得住',
    line: '真做过之后还想继续，这比问卷上的任何分数都可靠。',
    caveat: '注意：一次的体验说明不了长期。它只说明这件事的门槛不在你的情绪上。'
  },
  no: {
    title: '这件事，你可能高估了自己',
    line: '问卷上你愿意做，真做起来却不想继续。这种不一致最有价值。',
    caveat: '不用因此否定自己。更可能是这个方向的日常和你想象的不是一回事。'
  },
  unsure: {
    title: '说不好，也正常',
    line: '一次 30 分钟的体验，够不上判断一份工作。',
    caveat: '如果还想弄清楚，换个具体的事再试一次，比再测一遍问卷有用。'
  },
  none: {
    title: '没开始，也是一种信息',
    line: '你点了进来，但没有真的动手。这件事对你的吸引力，可能没有问卷上那么高。',
    caveat: '也有可能只是今天不合适。换个时间再试，结论会不一样。'
  }
}

export default {
  data() {
    return {
      topPad: 18,
      statusBar: 20,
      motionOn: true,
      entered: false,
      job: '',
      probe: null,
      stage: 'intro',
      startedAt: 0,
      elapsed: 0,
      timer: null,
      finishState: 'done',
      intent: '',
      escape: '',
      feel: 0,
      minutes: 0,
      intents: [
        { key: 'yes', label: '想' },
        { key: 'unsure', label: '说不上' },
        { key: 'no', label: '不' }
      ]
    }
  },
  computed: {
    taskText() {
      return this.probe ? this.probe.text : '把这件事真做一次'
    },
    mmss() {
      const m = Math.floor(this.elapsed / 60)
      const s = this.elapsed % 60
      return (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s)
    },
    finishText() {
      return this.finishState === 'done' ? '做完了' : '做了一半'
    },
    intentText() {
      return { yes: '想', unsure: '说不上', no: '不想' }[this.intent] || '—'
    },
    verdict() {
      if (this.stage !== 'done') return VERDICT.unsure
      if (this.finishState === 'half' && this.intent === 'no') return VERDICT.none
      if (this.intent === 'yes' && this.finishState === 'done') return VERDICT.yes
      if (this.intent === 'no') return VERDICT.no
      return VERDICT.unsure
    },
    criteria() {
      return [
        '真的动手做完了，不只是看材料',
        '中途想停也记下了停在哪一步',
        '做完能写出一句具体的感受'
      ]
    },
    steps() {
      return [
        '找一个真场景，别拿练习题凑',
        '按真做事的标准来，不迁就自己',
        '做完记一句，再决定要不要继续'
      ]
    },
    today() {
      const d = new Date()
      return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日'
    }
  },
  onLoad(options) {
    const m = navMetrics()
    this.statusBar = m.statusBarHeight
    this.topPad = pageTop(true)
    this.motionOn = motion.isOn()
    this.job = decodeURIComponent((options && options.job) || '')
    this.probe = this.job ? probeOfJob(this.job) : null
    const prev = this.job ? store.findVerify(this.job) : null
    if (prev) {
      this.minutes = prev.minutes
      this.finishState = prev.finish
      this.intent = prev.intent
      this.escape = prev.escape || ''
      this.feel = prev.feel || 0
      this.stage = 'done'
    }
    setTimeout(() => { this.entered = true }, 30)
  },
  onUnload() {
    if (this.timer) clearInterval(this.timer)
  },
  methods: {
    enter(delay) {
      return motion.enter(delay)
    },
    pad2(n) {
      return n < 10 ? '0' + n : '' + n
    },
    back() {
      uni.navigateBack({ delta: 1 })
    },
    start() {
      this.startedAt = Date.now()
      this.elapsed = 0
      this.stage = 'running'
      this.timer = setInterval(() => {
        this.elapsed = Math.floor((Date.now() - this.startedAt) / 1000)
      }, 1000)
    },
    finish(state) {
      if (this.timer) { clearInterval(this.timer); this.timer = null }
      this.elapsed = Math.floor((Date.now() - this.startedAt) / 1000)
      this.finishState = state
      this.stage = 'feedback'
    },
    submit() {
      if (!this.intent) {
        uni.showToast({ title: '先选一个「还想继续吗」', icon: 'none' })
        return
      }
      this.minutes = Math.max(1, Math.round(this.elapsed / 60))
      store.addVerify({
        job: this.job,
        probe: this.probe ? this.probe.id : '',
        minutes: this.minutes,
        finish: this.finishState,
        intent: this.intent,
        escape: this.escape.trim(),
        feel: this.feel,
        createdAt: Date.now()
      })
      this.stage = 'done'
    },
    backToResult() {
      uni.navigateBack({ delta: 1 })
    },
    again() {
      this.stage = 'intro'
      this.intent = ''
      this.escape = ''
      this.feel = 0
      this.elapsed = 0
      this.startedAt = 0
    }
  }
}
</script>

<style>
.verify { position: relative; }
.top-veil {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  background: #F5F2EA;
  z-index: 10;
}

.task-title { margin: 14rpx 0 14rpx; font-size: 28px; line-height: 1.4; color: #191814; }
.task-meta { display: block; font-size: 13px; color: #6F6A5D; }

.sec { margin-top: 42rpx; }
.sec-label {
  display: block;
  font-size: 11px;
  letter-spacing: 2px;
  color: #6F6A5D;
  margin-bottom: 16rpx;
}

/* 清单 */
.check { display: flex; align-items: flex-start; padding: 14rpx 0; }
.check-box {
  width: 28rpx;
  height: 28rpx;
  margin-right: 18rpx;
  border: 1rpx solid #C8C2B4;
  border-radius: 4rpx;
  flex-shrink: 0;
  margin-top: 4rpx;
}
.check-text { flex: 1; font-size: 14px; line-height: 1.7; color: #46433B; }

/* 怎么做 */
.how { display: flex; align-items: flex-start; padding: 14rpx 0; border-top: 1rpx solid #E7E1D4; }
.how-n { width: 46rpx; font-size: 13px; color: #7C4712; flex-shrink: 0; }
.how-text { flex: 1; font-size: 14px; line-height: 1.7; color: #46433B; }

.cta { margin-top: 46rpx; }
.ghost { margin-top: 18rpx; }
.tip { display: block; margin-top: 26rpx; font-size: 13px; line-height: 1.8; color: #6F6A5D; }

/* 计时 */
.timer { display: flex; flex-direction: column; align-items: center; margin: 96rpx 0 90rpx; }
.timer-num { font-size: 76px; letter-spacing: 4px; color: #191814; font-variant-numeric: tabular-nums; }
.timer-hint { font-size: 13px; color: #6F6A5D; margin-top: 14rpx; }

/* 反馈 */
.fb-title { margin: 14rpx 0 34rpx; font-size: 26px; line-height: 1.45; color: #191814; }
.q { margin-bottom: 40rpx; }
.q-title { display: block; font-size: 13px; color: #46433B; margin-bottom: 18rpx; }
.dots { display: flex; }
.dot {
  width: 28rpx;
  height: 28rpx;
  margin-right: 22rpx;
  border: 1rpx solid #C8C2B4;
  border-radius: 50%;
}
.dot.on { background: #A9651A; border-color: #A9651A; }
.dot-labels { display: flex; justify-content: space-between; margin-top: 14rpx; padding-right: 44rpx; }
.dot-l, .dot-r { font-size: 12px; color: #6F6A5D; }
.chips { display: flex; }
.chip {
  min-height: 80rpx;
  padding: 0 30rpx;
  margin-right: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #FFFDF8;
  border: 1rpx solid #E7E1D4;
  border-radius: 999rpx;
}
.chip.on { background: #191814; border-color: #191814; }
.chip.on .chip-label { color: #F5F2EA; }
.chip-label { font-size: 15px; color: #46433B; }
.ta {
  width: 100%;
  height: 140rpx;
  padding: 22rpx;
  background: #FFFDF8;
  border: 1rpx solid #E7E1D4;
  border-radius: 20rpx;
  font-size: 15px;
  color: #191814;
}
.ph { color: #8F8A7E; }
.privacy { display: block; margin: 6rpx 0 26rpx; font-size: 11px; color: #6F6A5D; }

/* 结论 */
.ev {
  padding: 26rpx 24rpx;
  margin-bottom: 42rpx;
  background: #FFFDF8;
  border: 1rpx solid #E7E1D4;
  border-radius: 27rpx;
}
.row-between { display: flex; align-items: center; justify-content: space-between; }
.ev-name { flex: 1; font-size: 20px; line-height: 1.3; color: #191814; }
.ev-tag {
  padding: 4rpx 16rpx;
  border-radius: 999rpx;
  background: #E1E1D8;
  color: #4C6357;
  font-size: 11px;
}
.ev-date { display: block; margin-top: 8rpx; font-size: 12px; color: #6F6A5D; }
.ev-note { display: block; margin-top: 10rpx; font-size: 14px; line-height: 1.7; color: #46433B; }
.verdict { margin: 14rpx 0 20rpx; font-size: 30px; line-height: 1.34; color: #191814; }
.rows {
  padding: 24rpx;
  margin: 30rpx 0 26rpx;
  background: #F2E5D3;
  border-radius: 23rpx;
}
.row-item { display: flex; justify-content: space-between; padding: 10rpx 0; }
.row-k { font-size: 13px; color: #6F6A5D; }
.row-v { font-size: 15px; color: #191814; }
</style>
