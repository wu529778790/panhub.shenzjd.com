import { createApp } from "vue";
import App from "./App.vue";
import "./styles/global.css";
import "./styles/dark-mode.css";
import { initAuth } from "./api/auth";
import { initRouter } from "./router";
import { applySeoHead } from "./seo";
import { API_BASE } from "./config";

// 启动即初始化登录 SDK（静默校验本域 Cookie，有效则后续搜索零打扰）
initAuth();

// hash 路由：在挂载前同步一次，首帧就渲染正确的视图与标题
initRouter();
// 结构化数据与 canonical（站点地址取当前部署，不写死官方域名）
applySeoHead();

createApp(App).mount("#app");

console.info(`[PanHub] 静态版已启动，接口地址：${API_BASE}`);
