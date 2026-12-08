# Vocab Frontend (React + Vite + TypeScript)

Giao diện cho backend `vocab-backend` (NestJS).

## Chạy local
```bash
# 1) Bật backend trước (cổng 3000):  cd ../vocab-backend && npm run start:dev
# 2) Frontend:
npm install
npm run dev          # http://localhost:5173
```
Vite tự chuyển mọi request `/api/*` sang `http://localhost:3000` (xem `vite.config.ts`), nên không cần cấu hình CORS khi chạy local.

## Các màn hình
| Đường dẫn | Chức năng |
|---|---|
| `/login` | Đăng nhập / đăng ký (SĐT + mật khẩu 8–12 ký tự) |
| `/` | Chuỗi vàng, danh sách kho + % hoàn thành hôm nay, tạo kho, bắt đầu khảo |
| `/decks/:id` | Từ vựng (tìm, sửa, xóa, nghe), Thêm/Import (gõ tay, dán text, file .docx có xem trước), Cài đặt kho, xuất .txt |
| `/study?decks=<id\|id1,id2\|all>&modes=choose,listen,type` | Khảo 1 kho, nhiều kho hoặc tất cả kho. Khảo bài: chọn thẻ / nghe-gõ / Việt-gõ / trộn. Phím tắt: `1-4` chọn đáp án, `Enter` tiếp |
| `/stats` | Chuỗi vàng, lịch học 16 tuần, mức thuộc, tỉ lệ đúng, từ hay sai |

Từ trả lời sai sẽ được chèn lại sau vài thẻ và phải đúng mới cho qua. Mỗi câu lưu ngay lên server nên thoát giữa chừng không mất tiến độ.

## Test
`npm test` chạy test mô phỏng một phiên khảo đủ 3 kiểu (kể cả khi server trả lời chậm) để chắc chắn không bị trắng trang.

## Deploy lên Vercel
1. Đẩy thư mục lên GitHub, import vào Vercel (Framework: Vite, build `npm run build`, output `dist`).
2. Mở `vercel.json`, thay `TEN-APP-CUA-BAN.onrender.com` bằng domain backend trên Render.
   Rewrites giúp trình duyệt gọi `/api/*` cùng domain nên không dính lỗi CORS/cookie.
3. Ở backend (Render), đặt `CORS_ORIGINS` có domain Vercel (không bắt buộc khi dùng rewrites, nhưng nên đặt).

Nếu muốn gọi thẳng backend (không rewrites): đặt biến `VITE_API_URL=https://ten-app.onrender.com/api` trên Vercel và chắc chắn `CORS_ORIGINS` đúng.

## Lưu ý
- Render miễn phí "ngủ" khi không có ai dùng: lần mở đầu có thể chờ ~30 giây, giao diện sẽ báo lỗi kết nối và có nút thử lại.
- Token lưu trong `localStorage`, tự refresh khi access token hết hạn (15 phút).
- Âm thanh: dùng link phát âm từ backend nếu có, không thì dùng giọng đọc tiếng Anh của trình duyệt.
