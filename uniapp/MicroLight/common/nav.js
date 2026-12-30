// 自定义导航栏尺寸
// 小程序是自定义导航（navigationStyle: custom），所有高度必须自己算，
// 否则内容会被胶囊压住，或顶部留白忽大忽小。

function readInfo() {
  let statusBarHeight = 20
  let capsule = null
  try {
    const info = uni.getWindowInfo ? uni.getWindowInfo() : uni.getSystemInfoSync()
    statusBarHeight = (info && info.statusBarHeight) || 20
  } catch (e) {
    statusBarHeight = 20
  }
  try {
    if (uni.getMenuButtonBoundingClientRect) {
      const r = uni.getMenuButtonBoundingClientRect()
      if (r && r.height) { capsule = r }
    }
  } catch (e) {
    capsule = null
  }
  return { statusBarHeight, capsule }
}

/** 状态栏高度、导航行高度、胶囊宽度（px） */
export function navMetrics() {
  const { statusBarHeight, capsule } = readInfo()
  const capTop = capsule ? capsule.top : statusBarHeight + 4
  const capHeight = capsule ? capsule.height : 32
  const navBarHeight = Math.max(40, Math.round((capTop - statusBarHeight) * 2 + capHeight))
  return {
    statusBarHeight: statusBarHeight,
    navBarHeight: navBarHeight,
    capsuleWidth: capsule ? capsule.width : 87,
    // 胶囊右侧还要留 8px，合计约 96px
    capsulePadRight: 96
  }
}

/**
 * 页面内容顶部留白（px）
 * 有导航行：状态栏 + 导航行 + 8px
 * 无导航行（首页、我的）：状态栏 + 18px，靠左排版天然避开胶囊
 */
export function pageTop(hasNav) {
  const m = navMetrics()
  return m.statusBarHeight + (hasNav ? m.navBarHeight + 8 : 18)
}

/** 导航行右侧让位胶囊的留白（rpx） */
export function navPadRight() {
  const m = navMetrics()
  return Math.round(m.capsulePadRight * 1.923)
}
