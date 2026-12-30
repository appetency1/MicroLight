<script>
export default {
  onLaunch() {
    // 本地自用：无登录、无用户体系、不上传任何数据
  }
}
</script>

<style>
/* ==========================================================================
   微光 · 全局样式
   颜色、字阶、圆角、间距全部来自 design/ui-spec.md v0 的设计系统。
   规则：只允许用下面这 10 个颜色；深浅变化靠 rgba()，不引入新色相。
   字号用 px（11~17px 这一档在 rpx 下会缩到 10px 以下），间距与容器用 rpx。
   ========================================================================== */

page {
  /* 颜色 token —— 全局唯一色源 */
  --paper: #F5F2EA;
  --surface: #FFFDF8;
  --ink: #191814;
  --ink-2: #46433B;
  --muted: #6F6A5D;
  --line: #E2DBCE;
  --ember: #A9651A;
  --ember-deep: #7C4712;
  --ember-wash: #F2E5D3;
  --sage: #4C6357;

  /* 动效 token */
  --dur-1: 140ms;
  --dur-2: 220ms;
  --dur-3: 320ms;
  --dur-4: 480ms;
  --ease: cubic-bezier(.22, .61, .36, 1);
  --ease-emph: cubic-bezier(.16, 1, .3, 1);

  background-color: #F5F2EA;
  color: #191814;
  font-family: "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", sans-serif;
  font-size: 15px;
  line-height: 1.65;
}

view, text, scroll-view, button, input, textarea {
  box-sizing: border-box;
}

/* 页面容器：左右 22px，顶部内边距由各页按导航栏高度给 */
.view {
  min-height: 100vh;
  padding: 0 42rpx;
  padding-bottom: calc(48rpx + constant(safe-area-inset-bottom));
  padding-bottom: calc(48rpx + env(safe-area-inset-bottom));
}

/* 衬线标题：Android 没有 Songti SC 会退回黑体，排版仍成立，气质会弱一半 */
.serif {
  font-family: "Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  font-weight: 400;
}

/* 小标签：11px / 字距 2px / 强调色深一档（ember 在纸底只有 4.1:1，不能给小字用） */
.kicker {
  display: block;
  font-size: 11px;
  line-height: 1.6;
  letter-spacing: 2px;
  color: #7C4712;
}

/* 标题 */
.t-h1 { display: block; font-size: 34px; line-height: 1.35; letter-spacing: .01em; color: #191814; }
.t-h2 { display: block; font-size: 30px; line-height: 1.34; letter-spacing: .01em; color: #191814; }
.t-h3 { display: block; font-size: 28px; line-height: 1.4;  letter-spacing: .01em; color: #191814; }
.t-h4 { display: block; font-size: 26px; line-height: 1.45; letter-spacing: .01em; color: #191814; }
.t-h5 { display: block; font-size: 22px; line-height: 1.3;  letter-spacing: .01em; color: #191814; }

/* 正文与辅助 */
.body-txt { display: block; font-size: 15px; line-height: 1.75; color: #46433B; }
.muted-txt { display: block; font-size: 13px; line-height: 1.65; color: #6F6A5D; }
.tiny-txt { display: block; font-size: 11px; line-height: 1.6; color: #6F6A5D; }

/* 卡片 */
.card {
  background: #FFFDF8;
  border: 1rpx solid #E2DBCE;
  border-radius: 27rpx;
  padding: 30rpx 28rpx;
}

/* 发丝线：用独立的 view 画，不要用 border-bottom（宽度会随内容抖动） */
.hairline { height: 1rpx; background: #E2DBCE; }

/* 按钮：最小点击高度 44px（= 92rpx 在 390 宽下约 48px） */
.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 92rpx;
  border-radius: 23rpx;
  font-size: 15px;
  letter-spacing: 1px;
}
.btn-ink { background: #191814; color: #F5F2EA; }
.btn-ghost { background: transparent; color: #46433B; border: 1rpx solid #E2DBCE; }
.btn:active { opacity: .86; }
.btn.is-off { opacity: .38; }

/* 文字链 */
.text-link { font-size: 13px; color: #7C4712; }

/* 导航行：右侧给微信胶囊让出 96px（185rpx） */
.nav-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 77rpx;
  padding-right: 185rpx;
}
.nav-back { font-size: 13px; color: #6F6A5D; }

/* 入场动效：静止态由 JS 内联样式补到终态，这里只提供过渡 */
.rise-in {
  opacity: 0;
  transform: translateY(6px);
  transition: opacity 220ms var(--ease), transform 220ms var(--ease-emph);
}
.rise-in-8 {
  opacity: 0;
  transform: translateY(8px);
  transition: opacity 220ms var(--ease), transform 220ms var(--ease-emph);
}
/* 关掉动效时页面会加这个类：过渡彻底关掉，元素立即到位 */
.no-motion .rise-in,
.no-motion .rise-in-8 {
  transition: none !important;
}
</style>
