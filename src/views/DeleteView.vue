<template>
  <div class="delete-page">
    <div class="delete-card">
      <h1>侵权投诉与处理流程</h1>
      <p class="updated">更新日期：2026-12-11</p>

      <section>
        <h2>一、本站性质</h2>
        <p>
          PanHub 是一个网盘资源检索工具：把公开网络上已有的网盘分享链接聚合展示，
          便于用户检索。本站不运营任何网盘，不向用户提供文件上传或下载服务；
          对部分来源，本站会把原分享转存到自有网盘账号并生成新的分享链接交付，
          文件内容不变，仍存储在各网盘平台。
        </p>
        <p>
          对于本站可控制的链接（包括本站生成或转载的分享链接），本站具备停止分享、
          删除文件与屏蔽检索关键词的能力；对于第三方网盘上的原始分享，本站只能做到不再
          展示，无法直接删除源站内容。
        </p>
      </section>

      <section>
        <h2>二、受理范围与主体要求</h2>
        <ul>
          <li>
            <strong>仅受理直接权利人</strong>：著作权人、商标权人、肖像权人或其合法继承人。
          </li>
          <li>
            <strong>代理人需持授权书</strong>：关联公司、代理机构、朋友代为提交的，
            必须附权利人签署的授权文件，否则不予处理。
          </li>
          <li>
            <strong>不受理无凭证的删除请求</strong>：无论出于何种目的要求删除内容，
            均须提供本节及第三部分要求的证明材料。
          </li>
          <li>
            <strong>不接受付费删帖</strong>：本站不收取任何删帖费用，也未授权任何第三方
            代理删帖，请勿轻信此类说辞。
          </li>
        </ul>
      </section>

      <section>
        <h2>三、所需材料</h2>
        <ol>
          <li><strong>身份证明</strong>：个人提供身份证件；机构提供营业执照或登记证书。</li>
          <li><strong>权属证明</strong>：著作权登记证书、作品首次公开发表链接、
            独家授权链文件、商标注册证等之一或组合。</li>
          <li><strong>授权文件</strong>：代理提交时提供，须有权利人签章。</li>
          <li><strong>侵权定位</strong>：涉及的具体网址（可多条）、检索关键词、截图。</li>
          <li><strong>具体诉求</strong>：要求屏蔽的关键词、要求下线的链接、期望的处理方式。</li>
          <li><strong>真实性声明</strong>：书面承诺材料真实，愿承担虚假陈述的法律责任。</li>
        </ol>
        <p class="hint">
          材料不全的，本站会一次性告知需要补正的内容；补正前不进入处置流程。
        </p>
      </section>

      <section>
        <h2>四、提交方式</h2>
        <p>
          请将上述材料扫描件（PDF / JPG）发送至：
          <a :href="`mailto:${COMPLAINT_EMAIL}`">{{ COMPLAINT_EMAIL }}</a>
        </p>
        <p>
          仅通过该邮箱受理（便于留痕与后续查证），站内私信、评论区与社交平台消息不作为
          正式投诉渠道。邮件主题建议使用「侵权投诉 - 作品名 - 投诉人」格式。
        </p>
      </section>

      <section>
        <h2>五、处理流程与时限</h2>
        <ol>
          <li>收到邮件后 <strong>1 个工作日内</strong>确认收悉；</li>
          <li>材料齐全的，<strong>48 小时内</strong>完成处置（屏蔽关键词、下线链接、停止分享）；</li>
          <li>处置完成后通过邮件回复处理结果，无论是否按投诉人要求处理；</li>
          <li>情况紧急（如涉未成年人或正在大规模传播）的，可先行屏蔽，再补充材料核验。</li>
        </ol>
      </section>

      <section>
        <h2>六、处置措施</h2>
        <ul>
          <li>将作品名、笔名等加入检索屏蔽名单，从搜索入口直接返回空结果；</li>
          <li>对已召回的结果按标题二次过滤，确保换关键词也无法命中；</li>
          <li>对本站账号生成的分享链接，停止分享并删除对应文件；</li>
          <li>同一权利人的重复投诉，纳入长期屏蔽名单；</li>
          <li>对反复侵权的来源，停止采集并加入来源黑名单。</li>
        </ul>
      </section>

      <section>
        <h2>七、注意事项</h2>
        <ul>
          <li>恶意投诉、伪造权属材料或滥用投诉渠道的，本站将保留追究法律责任的权利；</li>
          <li>投诉人提供的身份与联系方式仅用于核验与回复，不对外公开；</li>
          <li>本站的处理不构成对侵权事实的承认，也不影响双方通过司法途径解决争议。</li>
        </ul>
      </section>

      <section>
        <h2>八、投诉邮件模板</h2>
        <p>可直接复制以下模板填写后发送：</p>
        <pre class="mail-template">{{ mailTemplate }}</pre>
      </section>

      <section>
        <h2>九、官方示范格式</h2>
        <p>
          也可参照国家版权局发布的示范格式填写《要求删除或断开链接侵权网络内容的通知》，
          并发送至上述邮箱。
        </p>
        <p class="hint">
          示范文本可在国家版权局官网「通知公告」栏目检索获取；如链接失效，以本页第三部分
          的材料清单为准。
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
 * 侵权投诉与处理流程页（对齐官方站 2026-12-11）
 *
 * 著作权纠纷里唯一实质减责的机制是「通知—删除」（《民法典》第 1195 条、
 * 《信息网络传播权保护条例》第 14–17 条）：权利人能找到站点、站点在合理期限内
 * 处置并留痕。联系方式集中在 COMPLAINT_EMAIL 一处：换专用邮箱只改这一行。
 */
const COMPLAINT_EMAIL = "report@shenzjd.com";

/** 投诉邮件模板：用户复制后填自己的信息，减少来回沟通 */
const mailTemplate = `主题：侵权投诉 - 作品名 - 投诉人姓名/机构名

一、投诉人信息
姓名/机构名称：
身份（著作权人本人 / 授权代理人）：
联系电话：
证件类型与号码（仅用于核验，不会公开）：

二、权属证明
作品名称：
权属材料（著作权登记证书 / 首发链接 / 授权链文件）：

三、侵权定位
涉及网址（可多条）：
检索关键词：

四、具体诉求
（例：屏蔽关键词「XXX」并要求不再展示该作品相关搜索结果）

五、真实性声明
本人承诺上述信息与所附材料真实、合法，愿承担因虚假陈述产生的法律责任。

附件：身份证明、权属证明、授权书（如为代理人）、侵权截图`;

defineOptions({ name: "DeleteView" });
</script>

<style scoped>
/* 版式与关于页、隐私页保持一致（同一套卡片、字号、行高），三个说明页看起来是一套 */
.delete-page {
  max-width: 760px;
  margin: 0 auto;
  padding: 8px 0 40px;
  color: var(--text-primary);
}
.delete-card {
  background: var(--bg-primary);
  border: 1px solid var(--border-light);
  border-radius: 12px;
  padding: 28px 32px;
  line-height: 1.8;
}
.delete-card h1 {
  font-size: 24px;
  margin: 0 0 4px;
}
.delete-card .updated {
  color: var(--text-tertiary);
  font-size: 13px;
  margin-bottom: 20px;
}
.delete-card h2 {
  font-size: 17px;
  margin: 22px 0 8px;
}
.delete-card ul,
.delete-card ol {
  padding-left: 22px;
  margin: 8px 0;
}
.delete-card li {
  margin: 4px 0;
}
.delete-card a {
  color: var(--primary);
}
.delete-card .hint {
  color: var(--text-tertiary);
  font-size: 13px;
}
.mail-template {
  margin: 10px 0 0;
  padding: 14px 16px;
  background: var(--bg-secondary);
  border: 1px solid var(--border-light);
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.delete-card .back {
  margin-top: 28px;
  padding-top: 16px;
  border-top: 1px solid var(--border-light);
  font-size: 14px;
}
</style>
