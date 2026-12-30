# 閱讀書架

Sandy 的閱讀紀錄 PWA：讀了什麼書、什麼時候讀、類型、心得，擺成書架，另有年度統計。前身是習慣手帳（還原點 ff2fe80）。

- 純前端：`index.html` + `kobo.js`，放 GitHub Pages。
- 資料：Supabase 專案 travel-journal 的 `habit_books`（書）、`habit_book_covers`（自己選的書封和副本）、`habit_highlights`（劃線）、`habit_logs`／`habit_items`／`habit_settings`（靜讀和抄寫），照片在 storage bucket `habit-photos`。每張表都開 RLS，只讀寫自己的資料。
- 狀態不另外存：有開始沒讀完就是正在讀，有讀完日期就放進那一年。`finished_level` 是 month 或 year 時，代表只記得月份或年份。
- 書封：先看 `habit_book_covers`，再看 `habit_books.cover_url`（書店的圖片網址），都沒有就用類型的顏色畫一張。書封不放進這個 repo。
- 運動、睡眠的舊資料還在 `habit_items`，畫面不再顯示。
- 登入：和旅行手帳、小荷包同一個帳號。
- 畫面：米色底、細線插畫、灰綠主色；白色是可以按的。文字用手機內建字型，大數字用內嵌的 Dosis（SIL OFL 1.1）。改了 `index.html` 要把 `sw.js` 的快取版本和 `index.html` 的 `app-version` 一起加 1。
