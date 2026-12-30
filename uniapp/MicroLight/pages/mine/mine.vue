<template>
  <view class="view mine" :class="{ 'no-motion': !motionOn }" :style="{ paddingTop: topPad + 'px' }">
    <view class="top-veil" :style="{ height: statusBar + 'px' }"></view>

    <text class="page-title serif rise-in" :style="entered ? enter(0) : null">我的</text>
    <text class="page-sub rise-in" :style="entered ? enter(40) : null">只在这台手机上</text>

    <!-- 最近一次测评 -->
    <view v-if="result" class="sec rise-in" :style="entered ? enter(80) : null">
      <text class="sec-label">最近一次测评</text>
      <view class="card tap" @tap="goResult">
        <view class="row-between">
          <text class="card-meta">{{ resultDate }}</text>
          <text class="chev">查看结果 ›</text>
        </view>
        <text class="card-title serif">{{ headline }}</text>
      </view>
    </view>
    <view v-else class="sec rise-in" :style="entered ? enter(80) : null">
      <text class="sec-label">最近一次测评</text>
      <view class="empty">
        <text class="empty-title">还没有测评过</text>
        <text class="empty-text">28 道题，约 4 分钟，先看看你偏哪一类</text>
        <text class="text-link" @tap="goStart">开始 ›</text>
      </view>
    </view>

    <!-- 真做过的方向 -->
    <view class="sec rise-in" :style="entered ? enter(140) : null">
      <text class="sec-label">真做过的方向</text>

      <view v-if="verifies.length">
        <view v-for="(v, i) in verifies" :key="v.createdAt" class="ev-card">
          <view class="row-between">
            <text class="ev-name serif">{{ v.job }}</text>
            <text v-if="v.intent === 'yes'" class="ev-tag">想继续</text>
          </view>
          <text class="ev-date">完成于 {{ dateOf(v.createdAt) }}</text>
          <text class="ev-note">{{ noteOf(v) }}</text>
        </view>
      </view>

      <view v-else-if="result" class="empty">
        <text class="empty-title">还没有真做过的方向</text>
        <text class="empty-text">等你看完结果，挑一个花 30 分钟试试</text>
        <text class="text-link" @tap="goResult">去结果里挑一个 ›</text>
      </view>

      <view v-else class="empty">
        <text class="empty-title">还没有真做过的方向</text>
        <text class="empty-text">先做一次测评，才有方向可以试</text>
      </view>
    </view>

    <text class="foot" @tap="clearAll">清除本机记录</text>
  </view>
</template>

<script>
import { store } from '../../common/store.js'
import { motion } from '../../common/motion.js'
import { navMetrics, pageTop } from '../../common/nav.js'

const INTENT_TEXT = {
  yes: '做完还想继续',
  unsure: '做完说不上',
  no: '做完不想继续'
}

function formatDate(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日'
}

export default {
  data() {
    return {
      topPad: 18,
      statusBar: 20,
      motionOn: true,
      entered: false,
      result: null,
      headline: '',
      resultDate: '',
      verifies: []
    }
  },
  onShow() {
    const m = navMetrics()
    this.statusBar = m.statusBarHeight
    this.topPad = pageTop(false)
    this.motionOn = motion.isOn()
    this.entered = false

    const r = store.getResult()
    this.result = r || null
    this.headline = r && r.analysis ? (r.analysis.headline || '') : ''
    this.resultDate = r ? formatDate(r.createdAt) : ''
    this.verifies = store.getVerify() || []

    setTimeout(() => { this.entered = true }, 30)
  },
  methods: {
    enter(delay) {
      return motion.enter(delay)
    },
    dateOf(ts) {
      return formatDate(ts)
    },
    noteOf(v) {
      if (v.escape) return '「' + v.escape + '」'
      return INTENT_TEXT[v.intent] || '做完记下了'
    },
    goResult() {
      uni.navigateTo({ url: '/pages/result/result?from=history' })
    },
    goStart() {
      uni.reLaunch({ url: '/pages/index/index' })
    },
    clearAll() {
      uni.showModal({
        title: '清除本机记录',
        content: '测评结果、验证记录都会删掉，删了找不回来。',
        confirmText: '清除',
        cancelText: '再想想',
        success: (res) => {
          if (!res.confirm) return
          store.clearAll()
          this.result = null
          this.headline = ''
          this.resultDate = ''
          this.verifies = []
          uni.showToast({ title: '已清除', icon: 'none' })
        }
      })
    }
  }
}
</script>

<style>
.mine { position: relative; }
.top-veil {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  background: #F5F2EA;
  z-index: 10;
}

.page-title { margin-top: 8rpx; font-size: 30px; line-height: 1.34; color: #191814; }
.page-sub { display: block; margin-top: 8rpx; font-size: 11px; letter-spacing: 1px; color: #6F6A5D; }

.sec { margin-top: 42rpx; }
.sec-label {
  display: block;
  font-size: 11px;
  letter-spacing: 2px;
  color: #6F6A5D;
  margin-bottom: 16rpx;
}

.card.tap { padding: 26rpx 26rpx; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
.card-meta { font-size: 12px; color: #6F6A5D; }
.chev { font-size: 13px; color: #7C4712; }
.card-title {
  display: block;
  margin-top: 10rpx;
  font-size: 20px;
  line-height: 1.35;
  color: #191814;
}

/* 证据卡 */
.ev-card {
  padding: 24rpx 24rpx;
  margin-bottom: 16rpx;
  background: #FFFDF8;
  border: 1rpx solid #E7E1D4;
  border-radius: 27rpx;
}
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

/* 空态 */
.empty {
  padding: 34rpx 26rpx;
  border: 1rpx dashed #D9D2C4;
  border-radius: 27rpx;
}
.empty-title { display: block; font-size: 17px; color: #46433B; }
.empty-text { display: block; margin-top: 10rpx; font-size: 13px; line-height: 1.7; color: #6F6A5D; }
.empty .text-link { display: block; margin-top: 16rpx; }

.foot {
  display: block;
  margin-top: 72rpx;
  padding-bottom: 48rpx;
  text-align: center;
  font-size: 11px;
  color: #8F8A7E;
}
</style>
