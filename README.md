# NoneReturnAlone｜遊戲角色與系統設計手冊 (DesignHub)

本專案是《NoneReturnAlone》的獨立靜態設計手冊網站，可直接免費託管於 **GitHub Pages**，具備：

- **公開訪客純瀏覽模式**：所有設定、立繪與勢力資料公開透明，未登入者完全無法編輯。
- **雙模式編輯器**：
  1. **線上直編（GitHub API）**：在網站右上角「編輯者登入」貼入你的 Fine-grained Personal Access Token（僅存本機瀏覽器 `localStorage`），改完文字或拖曳上傳圖片後按下「儲存並推送至 GitHub」，系統會以單一 Commit 自動推送並觸發 GitHub Pages 重建。
  2. **本機直寫硬碟**：執行 `npm run dev` 開啟本機網頁，存檔時直接覆寫 `public/data/`、`public/images/` 與所有 AI 文件。
- **AI 極致友善端點**（每次存檔或建置自動同步）：
  - `/llms.txt`：標準 AI 入口索引與閱讀守則
  - `/llms-full.txt`：全手冊乾淨單檔 Markdown
  - `/ai/<角色ID>.md`：各角色專屬 Markdown（例如 `/ai/M001.md`）
  - `/data/database.json`：完整結構化 JSON（方便程式與 Unity ScriptableObject 工具解析）

---

## 本機啟動預覽與編輯

```bash
npm install
npm run dev
```

開啟終端機顯示的 `http://localhost:5173`，網站會自動偵測到本機伺服器並開啟「本機編輯中」模式。

---

## 發佈到獨立公開 GitHub Pages 步驟

1. 在 GitHub 建立一個新的 **Public** 儲存庫（例如 `NoneReturnAlone-Wiki`）。
2. 在本資料夾內執行推送：
   ```bash
   git add .
   git commit -m "feat: initial NoneReturnAlone DesignHub"
   git remote add origin https://github.com/<你的帳號>/<你的Repo名稱>.git
   git push -u origin main
   ```
3. 到 GitHub 儲存庫的 **Settings → Pages → Build and deployment → Source** 選擇 **GitHub Actions**。
4. 等待約 1 分鐘部署完成，即可從 `https://<你的帳號>.github.io/<你的Repo名稱>/` 瀏覽網站！

## 線上編輯 Token 設定方式

1. 前往 [GitHub Fine-grained Personal Access Tokens](https://github.com/settings/personal-access-tokens/new)。
2. **Repository access** 選 **Only select repositories** → 只勾選這個設計手冊 Repo。
3. **Permissions → Repository permissions → Contents** 設為 **Read and write**。
4. 產生 Token 後，打開你的 GitHub Pages 網站 → 右上角點「編輯者登入」→ 貼上 Token 並驗證即可開始線上新增、編輯、改排序與上傳圖片！
