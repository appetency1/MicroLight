<template>
  <view class="view home" :class="{ 'no-motion': !motionOn }" :style="{ paddingTop: topPad + 'px' }">
    <!-- 品牌行：右侧是「我的」入口，左对齐，天然避开微信胶囊 -->
    <view class="brand">
      <view class="brand-left">
        <view class="brand-dot"></view>
        <text class="brand-word">微光</text>
      </view>
      <text class="brand-entry" @tap="goMine">我的 ›</text>
    </view>

    <!-- 标题背后那层暖光用页面背景做（ember 8%，边缘化开，不出现色带）。
         不用独立元素：绝对定位的大圆会造成横向溢出，小程序里会多出横向滚动。 -->

    <view class="hero">
      <text class="hero-line rise-in" :style="entered ? enter(60) : null">不用想清楚一生</text>
      <text class="hero-line rise-in" :style="entered ? enter(120) : null">先搞清楚你偏哪一类</text>
      <text class="hero-sub rise-in" :style="entered ? enter(180) : null">28 道题。做完给你一句定位、三个具体岗位，不是一堆分数让你自己判断。</text>
    </view>

    <view class="stack">
      <view
        v-if="hasResult"
        class="card tap rise-in"
        :style="entered ? enter(240) : null"
        @tap="goResult"
      >
        <view class="row-between">
          <text class="kicker-plain">上次的结果</text>
          <text class="chev">›</text>
        </view>
        <text class="card-meta">{{ resultDate }}</text>
        <text class="card-title serif">{{ lastHeadline }}</text>
      </view>

      <view
        v-if="hasProgress"
        class="card tap card-wash rise-in"
        :style="entered ? enter(300) : null"
        @tap="resume"
      >
        <view class="row-between">
          <text class="kicker-plain">上次没答完</text>
          <text class="chev">接着答 ›</text>
        </view>
        <text class="card-meta">已答 {{ progressCount }} / 28</text>
        <view class="meter"><view class="meter-in" :style="{ width: meterPct + '%' }"></view></view>
      </view>
    </view>

    <view class="cta rise-in" :style="entered ? enter(360) : null">
      <view class="btn btn-ink" @tap="start">{{ hasResult || hasProgress ? '重新开始' : '开始' }}</view>
      <text class="hint rise-in" :style="entered ? enter(400) : null">没有标准答案，也不会告诉你「『唯一正确的职业』」</text>
    </view>

    <text class="foot tiny-txt">岗位名称依据《中华人民共和国职业分类大典（2022 年版）》</text>
  </view>
</template>

<script>
import { store } from '../../common/store.js'
import { motion } from '../../common/motion.js'
import { pageTop } from '../../common/nav.js'

function formatDate(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日'
}

export default {
  data() {
    return {
      topPad: 18,
      motionOn: true,
      entered: false,
      hasResult: false,
      hasProgress: false,
      progressCount: 0,
      meterPct: 0,
      lastHeadline: '',
      resultDate: ''
    }
  },
  computed: {
    meterPct() {
      return Math.min(100, Math.round((this.progressCount / 28) * 100))
    }
  },
  onShow() {
    this.topPad = pageTop(false)
    this.motionOn = motion.isOn()
    this.entered = false

    const r = store.getResult()
    if (r && r.analysis) {
      this.hasResult = true
      this.lastHeadline = r.analysis.headline || ''
      this.resultDate = formatDate(r.createdAt)
    }
    const p = store.getProgress()
    const n = p && p.answers ? Object.keys(p.answers).length : 0
    this.hasProgress = n > 0 && n < 28
    this.progressCount = n

    // 下一帧再打开入场，避免首帧就带 transition 导致看不到动画
    setTimeout(() => { this.entered = true }, 30)
  },
  methods: {
    enter(delay) {
      return motion.enter(delay)
    },
    start() {
      store.clearSession()
      store.clearProgress()
      uni.redirectTo({ url: '/pages/quiz/quiz' })
    },
    resume() {
      uni.redirectTo({ url: '/pages/quiz/quiz?resume=1' })
    },
    goResult() {
      uni.navigateTo({ url: '/pages/result/result?from=history' })
    },
    goMine() {
      uni.navigateTo({ url: '/pages/mine/mine' })
    }
  }
}
</script>

<style>


/* 品牌 */
.brand {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-right: 185rpx;
  margin-bottom: 92rpx;
}
.brand-left { display: flex; align-items: center; }
.brand-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: #A9651A;
  margin-right: 14rpx;
}
.brand-word { font-size: 13px; letter-spacing: 6px; color: #6F6A5D; }
.brand-entry { font-size: 13px; color: #7C4712; }

/* 标题背后那层暖光：ember 8%，边缘完全化开，不出现色带 */
.home {
  position: relative;
  background-image: radial-gradient(560px 420px at 24% 12%, rgba(169, 101, 26, .085), rgba(169, 101, 26, 0) 70%);
  background-repeat: no-repeat;
}

.hero { position: relative; z-index: 1; margin-bottom: 76rpx; }
.hero-line {
  display: block;
  font-family: "Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  font-weight: 400;
  font-size: 34px;
  line-height: 1.35;
  letter-spacing: .01em;
  color: #191814;
}
.hero-sub {
  display: block;
  margin-top: 30rpx;
  font-size: 15px;
  line-height: 1.8;
  color: #6F6A5D;
}

.stack { position: relative; z-index: 1; }
.card.tap { margin-bottom: 19rpx; }
.card-wash { background: #F2E5D3; border-color: #E8D8BE; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
.kicker-plain { font-size: 11px; letter-spacing: 2px; color: #6F6A5D; }
.chev { font-size: 13px; color: #7C4712; }
.card-meta { display: block; margin-top: 12rpx; font-size: 12px; color: #6F6A5D; }
.card-title {
  display: block;
  margin-top: 8rpx;
  font-size: 22px;
  line-height: 1.3;
  color: #191814;
}

/* 未答完进度条 */
.meter {
  height: 8rpx;
  margin-top: 16rpx;
  background: #E4DCCB;
  border-radius: 4rpx;
  overflow: hidden;
}
.meter-in { height: 100%; background: #A9651A; }

.cta { position: relative; z-index: 1; }
.hint {
  display: block;
  text-align: center;
  margin-top: 24rpx;
  font-size: 13px;
  color: #6F6A5D;
}

.foot {
  position: relative;
  z-index: 1;
  display: block;
  margin-top: 96rpx;
  font-size: 11px;
  line-height: 1.6;
  color: #6F6A5D;
}
</style>
