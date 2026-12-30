// 动效内核
//
// 小程序没有 Web Animations API，也没有 prefers-reduced-motion，所以动效靠
// 「CSS transition + 内联 transition-delay」实现，JS 只负责算延迟和开关。
//
// 六条铁律（design/ui-spec.md 5.1）：
// 1. 所有元素的静止态就是终态 —— 关掉动效不会有元素停在 opacity 0；
// 2. 只动 opacity / transform / background-color / width，位移 ≤ 8px；
// 3. 出场 140ms 比入场 220ms 快；
// 4. stagger 最多 4 项，超过就整组一起出现；
// 5. 循环动效只有「计算中」一处；
// 6. 动效可关：页面根节点加 .no-motion，CSS 里把过渡彻底关掉。

const KEY = 'ml_motion'

export const motion = {
  /** 用户是否开着动效：本地存 'off' 表示关闭，默认开 */
  isOn() {
    try {
      return uni.getStorageSync(KEY) !== 'off'
    } catch (e) {
      return true
    }
  },

  setOn(on) {
    try {
      uni.setStorageSync(KEY, on ? 'on' : 'off')
    } catch (e) {
      // 存不进去也不影响使用：本次会话仍然按当前值走
    }
  },

  /**
   * 入场动画的内联样式。
   * 返回值里直接带上终态（opacity 1 / transform none），所以：
   * - 动效开着：加上 transition-delay 后由 CSS 的 .rise-in 负责过渡；
   * - 动效关着：只写终态，页面根节点再挂 .no-motion 把过渡关掉，立刻到位。
   */
  enter(delayMs) {
    if (!this.isOn()) {
      return { opacity: '1', transform: 'none' }
    }
    return {
      opacity: '1',
      transform: 'none',
      transitionDelay: (delayMs || 0) + 'ms'
    }
  },

  /** 逐项延迟：[0, 60, 120...] */
  stagger(count, step) {
    const s = step || 60
    const out = []
    for (let i = 0; i < count; i++) { out.push(i * s) }
    return out
  },

  /** 选中填充这类一次性反馈：返回过渡时长，交给 CSS 类的 transition */
  fill(durationMs) {
    if (!this.isOn()) { return {} }
    return { transitionDuration: (durationMs || 180) + 'ms' }
  },

  /** 唯一的循环：计算中的呼吸点 */
  breathe() {
    if (!this.isOn()) { return {} }
    return { animation: 'breathe 2.4s cubic-bezier(.22,.61,.36,1) infinite' }
  }
}
