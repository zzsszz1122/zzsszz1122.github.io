/* ============================================================
   云服务接入（WorkBuddy Cloud Service）
   - 只用 publicConfig 里的公开值初始化，不含任何长期密钥
   - 留言写入 messages 表；该表仅允许匿名/登录用户 INSERT，不允许前端读取
   ============================================================ */
(function () {
  "use strict";

  const CONFIG = {
    endpoint: "https://zeshuai-portfolio.app.workbuddy.host",
    oauthRelayBaseUrl: "https://www.workbuddy.cn/v2/as/genie-baas/oauth",
    publishableKey: "wbpk_TUhZkDf0W92FoRNWcsCwp2_0EUKM2Ti7DIxBXRg0wVR7vNqKO44t0Vy"
  };

  let client = null;

  function sdkReady() {
    return !!(window.WorkBuddyCloud && typeof window.WorkBuddyCloud.createWorkBuddyCloud === "function");
  }

  function getClient() {
    if (client) return client;
    if (!sdkReady()) {
      const err = new Error("sdk_unavailable");
      err.code = "sdk_unavailable";
      throw err;
    }
    client = window.WorkBuddyCloud.createWorkBuddyCloud(CONFIG);
    return client;
  }

  /**
   * @param {{name: string, email: string, message: string, page: string}} payload
   */
  async function sendMessage(payload) {
    const cloud = getClient();
    const { error } = await cloud.database.from("messages").insert(payload);
    if (error) {
      const err = new Error(error.message || "insert_failed");
      err.code = error.code || "insert_failed";
      throw err;
    }
    return true;
  }

  window.PortfolioCloud = { sendMessage, sdkReady };
})();
