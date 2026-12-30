<template>
  <view class="view detail" :class="{ 'no-motion': !motionOn }" :style="{ paddingTop: topPad + 'px' }">
    <!-- 状态栏遮罩：页面滚动时内容会钻到状态栏下面，用一层纸色挡住 -->
    <view class="top-veil" :style="{ height: statusBar + 'px' }"></view>

    <view class="nav-row">
      <text class="nav-back" @tap="back">‹ 结果</text>
    </view>

    <block v-if="job">
      <text class="job-name serif rise-in" :style="entered ? enter(0) : null">{{ job.name }}</text>
      <text class="job-cat rise-in" :style="entered ? enter(40) : null">{{ job.dimName }} · {{ job.branchName }}</text>

      <!-- 为什么是它 -->
      <view v-if="reasons.length" class="sec rise-in" :style="entered ? enter(80) : null">
        <text class="sec-label">为什么是它</text>
        <view v-for="(r, i) in reasons" :key="r.key" class="reason">
          <text class="reason-chip">{{ r.chip }}</text>
          <view class="reason-body">
            <text class="reason-label">{{ r.label }}</text>
            <text class="reason-text">{{ r.text }}</text>
          </view>
        </view>
      </view>

      <!-- 日常在做什么 -->
      <view v-if="dailies.length" class="sec rise-in" :style="entered ? enter(140) : null">
        <text class="sec-label">日常在做什么</text>
        <text v-for="(d, i) in dailies" :key="i" class="hair-item">{{ d }}</text>
      </view>

      <!-- 可能喜欢 / 可能不喜欢 -->
      <view class="sec rise-in" :style="entered ? enter(200) : null">
        <text class="sec-label">你可能喜欢</text>
        <text v-for="(t, i) in likes" :key="'l' + i" class="pair-item">{{ t }}</text>
        <text class="sec-label plain spaced">你可能不喜欢</text>
        <text v-for="(t, i) in dislikes" :key="'d' + i" class="pair-item dim">{{ t }}</text>
      </view>

      <!-- 进入需要什么 -->
      <view v-if="entries.length" class="sec rise-in" :style="entered ? enter(260) : null">
        <text class="sec-label">进入需要什么</text>
        <text v-for="(e, i) in entries" :key="'e' + i" class="hair-item">{{ e }}</text>
      </view>

      <!-- 现实四件事：用户自己当时怎么答的 -->
      <view class="sec rise-in" :style="entered ? enter(320) : null">
        <text class="sec-label">现实四件事，你当时怎么答的</text>
        <view v-for="s in stars" :key="s.key" class="star-row">
          <text class="star-label">{{ s.label }}</text>
          <view class="blocks">
            <view v-for="n in 4" :key="n" class="block" :class="{ on: s.level !== null && n <= s.level }"></view>
          </view>
          <text class="star-answer" :class="{ warn: s.level === 0 }">{{ s.answer }}</text>
        </view>
      </view>

      <view class="cta-space"></view>
    </block>

    <text v-else class="muted-txt">找不到这个方向。</text>

    <!-- 吸底按钮：上方 34px 纸色渐隐，避免压住正文 -->
    <view class="detail-bar">
      <view class="btn btn-ink" @tap="goVerify">花 30 分钟，验一验</view>
    </view>
  </view>
</template>

<script>
import { store } from '../../common/store.js'
import { motion } from '../../common/motion.js'
import { navMetrics, pageTop } from '../../common/nav.js'
import { jobInfo, dailyList, entryList, realityStars, reasonsFor } from '../../common/jobs.js'

export default {
  data() {
    return {
      topPad: 18,
      statusBar: 20,
      motionOn: true,
      entered: false,
      name: '',
      job: null,
      reasons: [],
      dailies: [],
      entries: [],
      stars: [],
      likes: [],
      dislikes: []
    }
  },
  onLoad(options) {
    const m = navMetrics()
    this.statusBar = m.statusBarHeight
    this.topPad = pageTop(true)
    this.motionOn = motion.isOn()
    this.name = decodeURIComponent((options && options.job) || '')

    const result = store.getResult()
    const info = jobInfo(this.name)
    this.job = info
    this.dailies = dailyList(info)
    this.entries = entryList(info)
    this.stars = realityStars(result)
    this.reasons = reasonsFor(result, this.name)

    // 可能喜欢 / 不喜欢：全部来自已知事实，不做额外推断
    const likes = []
    if (info && info.dimDesc) { likes.push('「' + info.dimDesc + '」这类事，你愿意花时间') }
    if (this.dailies.length) { likes.push('「' + this.dailies[0] + '」这类具体动作，可能不让你难受') }
    if (result && result.formText && result.formText.title) {
      likes.push(result.formText.title + '的节奏，和你答出来的一致')
    }
    this.likes = likes.slice(0, 3)

    const dislikes = []
    if (result && result.formText && result.formText.caution) { dislikes.push(result.formText.caution) }
    const zero = this.stars.filter(s => s.level === 0)
    if (zero.length) {
      dislikes.push('「' + zero[0].label + '」你当时选了「' + zero[0].answer + '」，这条可能会卡住你')
    }
    if (this.entries.length) { dislikes.push('门槛是实打实的：「' + this.entries[0] + '」') }
    this.dislikes = dislikes.slice(0, 3)

    setTimeout(() => { this.entered = true }, 30)
  },
  methods: {
    enter(delay) {
      return motion.enter(delay)
    },
    back() {
      uni.navigateBack({ delta: 1 })
    },
    goVerify() {
      if (!this.name) return
      uni.navigateTo({
        url: '/pages/verify/verify?job=' + encodeURIComponent(this.name)
      })
    }
  }
}
</script>

<style>
.detail { position: relative; }
.top-veil {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  background: #F5F2EA;
  z-index: 10;
}

.job-name { margin: 8rpx 0 10rpx; font-size: 30px; line-height: 1.34; color: #191814; }
.job-cat { display: block; font-size: 11px; letter-spacing: 1px; color: #6F6A5D; }

.sec { margin-top: 40rpx; }
.sec-label {
  display: block;
  font-size: 11px;
  letter-spacing: 2px;
  color: #7C4712;
  margin-bottom: 16rpx;
}
.sec-label.plain { color: #6F6A5D; }
.sec-label.spaced { margin-top: 30rpx; }

/* 为什么是它 */
.reason { display: flex; margin-bottom: 18rpx; }
.reason-chip {
  min-width: 56rpx;
  height: 56rpx;
  line-height: 56rpx;
  text-align: center;
  margin-right: 18rpx;
  padding: 0 14rpx;
  background: #F2E5D3;
  border-radius: 8rpx;
  font-size: 13px;
  color: #7C4712;
  flex-shrink: 0;
  white-space: nowrap;
}
.reason-body { flex: 1; }
.reason-label { display: block; font-size: 13px; color: #46433B; }
.reason-text { display: block; margin-top: 4rpx; font-size: 14px; line-height: 1.7; color: #6F6A5D; }

/* 细列表 */
.hair-item {
  display: block;
  padding: 18rpx 0;
  border-top: 1rpx solid #E7E1D4;
  font-size: 14px;
  line-height: 1.6;
  color: #46433B;
}
.pair-item {
  display: block;
  padding: 14rpx 0 14rpx 26rpx;
  font-size: 14px;
  line-height: 1.7;
  color: #46433B;
  border-left: 2rpx solid #D8C9AE;
  margin-bottom: 10rpx;
}
.pair-item.dim { color: #6F6A5D; border-left-color: #E2DBCE; }

/* 现实四件事 */
.star-row { padding: 16rpx 0; border-top: 1rpx solid #E7E1D4; }
.star-label { font-size: 13px; color: #46433B; }
.blocks { display: flex; margin-top: 12rpx; }
.block {
  width: 26rpx;
  height: 6rpx;
  margin-right: 8rpx;
  background: #E2DBCE;
  border-radius: 3rpx;
}
.block.on { background: #A9651A; }
.star-answer { display: block; margin-top: 10rpx; font-size: 13px; line-height: 1.6; color: #6F6A5D; }
.star-answer.warn { color: #7C4712; }

/* 给吸底按钮留出空间 */
.cta-space { height: 200rpx; }

.detail-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 16rpx 42rpx;
  padding-bottom: calc(16rpx + constant(safe-area-inset-bottom));
  padding-bottom: calc(16rpx + env(safe-area-inset-bottom));
  background: #F5F2EA;
  z-index: 20;
}
.detail-bar::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: -34px;
  height: 34px;
  background: linear-gradient(to bottom, rgba(245, 242, 234, 0), #F5F2EA);
}
</style>
