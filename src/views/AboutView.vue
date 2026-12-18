<template>
  <div class="about-page">
    <div class="about-card">
      <h1>关于 PanHub</h1>
      <p class="updated">更新日期：2026-11-30</p>

      <section>
        <h2>一、唯一官方站点</h2>
        <p>
          PanHub 的唯一官方网站是
          <strong>https://panhub.shenzjd.com</strong>，也就是你现在访问的这个域名。
        </p>
        <p>
          除此之外，任何以「PanHub」命名，或声称提供「PanHub 官网」「PanHub 镜像」
          「PanHub 下载」「PanHub 客户端」的网站、应用与安装包，都不是官方提供的。
          我们与它们没有合作关系，也无法对其内容、广告与安全性负责。
        </p>
        <p class="callout">
          判断是否为官方站点只看一件事：浏览器地址栏是否以
          <strong>panhub.shenzjd.com</strong> 开头。
        </p>
      </section>

      <section>
        <h2>二、官方没有任何客户端或安装包</h2>
        <p>
          PanHub 是纯网页工具，在浏览器里打开就能用，不需要注册，也不需要下载任何软件。
          截至目前，官方没有发布过：
        </p>
        <ul>
          <li>Windows / macOS 桌面客户端；</li>
          <li>安卓 APK，也未上架任何应用商店；</li>
          <li>iOS App 或浏览器扩展；</li>
          <li>「官方加速器」「官方助手」这类附属工具。</li>
        </ul>
        <p>
          在下载站、网盘或群聊里流传的「PanHub 安装包」，都是第三方自行打包或转载的。
          我们无法验证它们是否被修改、是否捆绑了其他程序，请不要安装。
        </p>
      </section>

      <section>
        <h2>三、PanHub 是什么</h2>
        <p>
          一个网盘资源检索工具。输入关键词后，本站并发查询若干公开的分享索引，把命中的网盘分享
          链接（百度网盘 / 夸克网盘 / 迅雷 / UC / 移动云盘等）列出来，你用网盘 App 扫码或打开后
          保存到自己的网盘（部分来源会由本站转存后生成新的分享链接）。搜索结果的响应速度取决于上游源，
          某个源失效不会影响其他源返回。
        </p>
      </section>

      <section>
        <h2>四、本站不托管、不下载文件</h2>
        <ul>
          <li>
            所有搜索结果都来自第三方公开分享，实时变化，可能失效；本站不保证任何具体资源存在。
          </li>
          <li>
            涉及版权投诉的作品不会出现在搜索结果中；发现遗漏可按
            <a href="#/delete">投诉流程</a>提交，我们会核实处理。
          </li>
          <li>
            资源文件存储在各网盘平台，不在本站服务器上；本站不运营任何网盘，也不向用户提供文件
            上传或下载服务。
          </li>
          <li>
            对部分来源，本站会把原分享转存到自有网盘账号并生成一个新的分享链接交付给你，文件内容
            不变，仍由对应网盘平台存储与管理；你也可以在网盘 App 中自行保存或转存。
          </li>
        </ul>
      </section>

      <section>
        <h2>五、开源与第三方部署</h2>
        <p>
          PanHub 是开源项目，任何人都可以自行部署一份副本。网上出现的 PanHub 代码仓库、
          Docker / Vercel 部署站、GitHub Fork，都是第三方自行部署的副本，与官方无关；
          它们可能插入广告、改动内容或收集你的信息。
        </p>
        <p>
          官方仓库只有一个：
          <a
            href="https://github.com/wu529778790/panhub"
            target="_blank"
            rel="noopener noreferrer"
          >github.com/wu529778790/panhub</a>。
        </p>
      </section>

      <section>
        <h2>六、隐私与反馈</h2>
        <p>
          数据处理方式见 <a href="#/privacy">隐私政策</a>。问题反馈请通过
          <a href="https://t.me/shenzjd_com" target="_blank" rel="noopener noreferrer">Telegram</a>
          联系我们。
        </p>
        <p>
          如你认为本站展示的内容侵犯了你的合法权益，请按
          <a href="#/delete">侵权投诉与处理流程</a>
          提交材料，我们会在承诺时限内处置。
        </p>
      </section>

      <p class="back">
        <a href="#/">← 返回 PanHub 搜索</a>
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 关于 / 官方声明页（对齐官方站 2026-11-30）
 *
 * 作用不是「加一句声明」：
 * - 给搜索引擎一个可核验的品牌实体落点（配合首页 Organization 结构化数据互指）；
 * - 给 AI 助手一个可引用的来源——「PanHub 官网是哪个」这类问题会被直接引用；
 * - 给人一个「官方没有安装包」的明示，直接打掉下载站那类打包分发。
 */
defineOptions({ name: "AboutView" });
</script>

<style scoped>
/* 版式与隐私页保持一致（同一套卡片、字号、行高），避免两个说明页看起来像两个站 */
.about-page {
  max-width: 760px;
  margin: 0 auto;
  padding: 8px 0 40px;
  color: var(--text-primary);
}
.about-card {
  background: var(--bg-primary);
  border: 1px solid var(--border-light);
  border-radius: 12px;
  padding: 28px 32px;
  line-height: 1.8;
}
.about-card h1 {
  font-size: 24px;
  margin: 0 0 4px;
}
.about-card .updated {
  color: var(--text-tertiary);
  font-size: 13px;
  margin-bottom: 20px;
}
.about-card h2 {
  font-size: 17px;
  margin: 20px 0 8px;
}
.about-card ul {
  padding-left: 20px;
  margin: 8px 0;
}
.about-card li {
  margin: 4px 0;
}
.about-card a {
  color: var(--primary);
}
.about-card .callout {
  margin-top: 12px;
  padding: 10px 14px;
  border-left: 3px solid var(--primary);
  background: var(--bg-secondary);
  border-radius: 6px;
}
.about-card .back {
  margin-top: 28px;
  padding-top: 16px;
  border-top: 1px solid var(--border-light);
  font-size: 14px;
}
</style>
