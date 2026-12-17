# 習慣手帳

Sandy 的習慣與運動追蹤 PWA（運動、睡眠、靜心閱讀、每日抄寫，加自訂習慣）。

- 純前端：`index.html` + `kobo.js`，放 GitHub Pages。
- 資料：Supabase 專案 travel-journal 的 `habit_items`、`habit_logs`、`habit_books`、`habit_highlights`、`habit_settings`，照片在 storage bucket `habit-photos`。每張表都開 RLS，只讀寫自己的資料。
- 登入：和旅行手帳同一個帳號（Email＋密碼）。
- 劃線庫：上傳 Kobo 網站匯出的 Markdown／TXT／HTML，`kobo.js` 寬鬆解析。
- 離線：先存本機，連上網再補送。
