// 设计 token（design/ui-spec.md v0）
// 颜色是全项目唯一色源：深浅变化只用 rgba 派生，不引入新色相。
// 字号用 px（11~17px 这一档在 rpx 下会被缩到 10px 以下），间距与容器用 rpx。

export const THEME = {
  paper: '#F5F2EA',        // 页面底色（暖纸）
  surface: '#FFFDF8',      // 卡片面
  ink: '#191814',          // 主文字 / 墨底按钮
  ink2: '#46433B',         // 正文
  muted: '#6F6A5D',        // 辅助文字（纸底 4.82:1，AA 达标）
  line: '#E2DBCE',         // 发丝线 / 描边
  ember: '#A9651A',        // 强调色：只用于 ≥17px 文字与纯装饰
  emberDeep: '#7C4712',    // 强调文字：小于 17px 必须用它（6.78:1）
  emberWash: '#F2E5D3',    // 强调浅底
  sage: '#4C6357',         // 已验证 / 证据
  sageWash: '#E1E1D8'
}

// 衬线只存在于 iOS 与 macOS；Android 会退回系统黑体，排版仍成立但气质弱一半。
// 要在真机保住衬线，需要内嵌思源宋体子集（约 200KB），见 ui-spec.md 8.2。
export const SERIF_FONT = '"Songti SC","STSong","Noto Serif SC","Source Han Serif SC","SimSun",serif'
export const SANS_FONT = '"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",sans-serif'

// 动效 token：四档时长 + 三条曲线
export const MOTION = {
  dur1: '140ms',   // 微反馈：按下、颜色、对勾、退出
  dur2: '220ms',   // 标准：淡入、选中填充、卡片入场
  dur3: '320ms',   // 结构：进度条
  dur4: '480ms',   // 页面级：结果揭示
  ease: 'cubic-bezier(.22,.61,.36,1)',
  easeEmph: 'cubic-bezier(.16,1,.3,1)',   // 仅入场收尾，y 不许超过 1
  easeExit: 'cubic-bezier(.4,0,1,1)'      // 仅退出
}

// 圆角（px）
export const RADII = {
  card: '27rpx',   // 14px
  btn: '23rpx',    // 12px
  chip: '999rpx',
  block: '20rpx'   // 10px
}

// 间距基准：4 的倍数
export const SPACE = {
  xs: '8rpx',
  sm: '16rpx',
  md: '24rpx',
  lg: '46rpx',
  xl: '77rpx'
}
