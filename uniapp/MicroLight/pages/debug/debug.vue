<template>
  <view class="view debug">
    <text class="back" @tap="back">‹ 返回</text>

    <block v-if="r">
      <text class="h1">计算详情</text>
      <text class="sub">{{ timeText }} · 只存在本机</text>

      <view class="sec">
        <text class="sec-t">分支</text>
        <view class="kv"><text class="k">最强维度</text><text class="v">{{ r.dimName }}</text></view>
        <view class="kv"><text class="k">答题数</text><text class="v">{{ r.answeredCount }}</text></view>
        <view class="kv"><text class="k">岗位分差</text><text class="v">{{ r.gap }}</text></view>
        <view v-if="r.form" class="kv"><text class="k">工作形态</text><text class="v">{{ r.form.score }} · {{ (r.formText||{}).title }}</text></view>
        <view class="kv"><text class="k">六维得分</text><text class="v">{{ dimLine }}</text></view>
      </view>

      <view class="sec">
        <text class="sec-t">探针排序（前 5）</text>
        <view v-for="(p, i) in probes" :key="p.id" class="row">
          <text class="idx">{{ i + 1 }}</text>
          <text class="txt">{{ p.text }}</text>
          <text class="sc">{{ p.score }}</text>
        </view>
      </view>

      <view class="sec">
        <text class="sec-t">岗位排序（前 6）</text>
        <view v-for="(j, i) in jobs" :key="j.name" class="row">
          <text class="idx">{{ i + 1 }}</text>
          <text class="txt">{{ j.name }}</text>
          <text class="sc">{{ j.fit }}</text>
        </view>
      </view>

      <view class="sec">
        <text class="sec-t">现实约束（高分=更宽松）</text>
        <view class="kv" v-for="(v, k) in r.constraints" :key="k">
          <text class="k">{{ k }}</text><text class="v">{{ v === null ? '-' : v }}</text>
        </view>
      </view>

      <view class="sec">
        <text class="sec-t">AI 分析</text>
        <view class="kv"><text class="k">来源</text><text class="v">{{ source }}</text></view>
        <view v-if="r.analysis._fallback_reason" class="kv"><text class="k">降级原因</text><text class="v">{{ r.analysis._fallback_reason }}</text></view>
        <view v-for="(e, i) in (r.analysis._errors || [])" :key="i" class="err">· {{ e }}</view>
      </view>

      <view class="btn btn-ink" @tap="copy">复制全部数据</view>
      <text class="copy-hint">复制后粘给我，我能定位是题目、排序还是 AI 的问题。</text>
    </block>

    <text v-else class="muted-txt">还没有结果。</text>
  </view>
</template>

<script>
import { store } from '../../common/store.js'

export default {
  data() { return { r: null } },
  computed: {
    probes() { return (this.r && this.r.probes || []).slice(0, 5) },
    jobs() { return (this.r && this.r.jobs || []).slice(0, 6) },
    dimLine() {
      const c = this.r && this.r.core && this.r.core.scores
      if (!c) return ''
      return ['R', 'I', 'A', 'S', 'E', 'C'].map(d => d + c[d]).join('  ')
    },
    source() {
      const a = this.r && this.r.analysis
      if (!a) return '-'
      return a._source === 'ai' ? '模型生成' : '模板兜底'
    },
    timeText() {
      if (!this.r || !this.r.createdAt) return ''
      const d = new Date(this.r.createdAt)
      const p = n => (n < 10 ? '0' + n : n)
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
    }
  },
  onLoad() { this.r = store.getResult() },
  methods: {
    back() { uni.navigateBack({ delta: 1 }) },
    copy() {
      uni.setClipboardData({
        data: JSON.stringify({ exportedAt: new Date().toISOString(), result: this.r }, null, 2),
        success: () => uni.showToast({ title: '已复制', icon: 'none' })
      })
    }
  }
}
</script>

<style>
/* 计算详情是内部排查页，刻意保持信息密度，不套手机界面的排版节奏 */
.h1 { display: block; font-size: 22px; color: #191814; margin-bottom: 8rpx; }
.sub { display: block; font-size: 12px; color: #6F6A5D; margin-bottom: 44rpx; }
.sec { margin-bottom: 40rpx; }
.sec-t { display: block; font-size: 11px; color: #7C4712; letter-spacing: 2rpx; margin-bottom: 16rpx; }
.kv { display: flex; justify-content: space-between; margin-bottom: 10rpx; }
.k { font-size: 13px; color: #6F6A5D; }
.v { font-size: 13px; color: #191814; }
.row { display: flex; align-items: flex-start; margin-bottom: 12rpx; }
.idx { width: 34rpx; font-size: 12px; color: #A9651A; flex-shrink: 0; }
.txt { flex: 1; font-size: 13px; color: #46433B; line-height: 1.6; }
.sc { width: 60rpx; text-align: right; font-size: 12px; color: #6F6A5D; flex-shrink: 0; }
.err { display: block; font-size: 12px; color: #7C4712; line-height: 1.7; }
.btn { margin-top: 20rpx; }
.copy-hint { display: block; text-align: center; margin-top: 14rpx; font-size: 12px; color: #6F6A5D; }
</style>
