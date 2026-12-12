# BIG CITY Frontend

Giao diện BIG CITY Roleplay: TypeScript thuần (không framework), HTML và CSS, phong cách cyberpunk đỏ/xanh băng.

## Chuẩn bị

Cần Node.js 20+. Đặt hai repo cạnh nhau với tên `frontend` và `backend` để bước build đọc nội dung từ `backend/data`.

```powershell
git clone https://github.com/dinhtay06/bigcitysrc-fe.git frontend
git clone https://github.com/dinhtay06/bigcitysrc-be.git backend
cd frontend
npm ci
npm run build
```

Bản build nằm trong `frontend/dist`. Chạy backend Java theo README của backend để dùng cổng cư dân.

## Sửa giao diện

Chạy Java ở cổng 8080, rồi `npm run dev` trong `frontend` và mở `http://127.0.0.1:5173/`. Vite tự cập nhật khi sửa mã và chuyển tiếp `/api` tới Java (đổi bằng `BIGCITY_BACKEND_ORIGIN`). Chạy lại `npm run build` trước khi triển khai.

| Tệp | Nội dung |
| --- | --- |
| `src/index.html` | Bố cục trang giới thiệu, khung `#portal` |
| `src/styles.css` | Giao diện; phần “CỔNG CƯ DÂN” ở cuối tệp |
| `src/app.ts` | Điểm vào, định tuyến `#/portal`, xử lý quay về từ payOS |
| `src/landing.ts` | Trang giới thiệu, bản tin, luật, liên kết mạng xã hội |
| `src/lib/` | `api.ts` (gọi API, kiểu dữ liệu), `dom.ts` (tạo phần tử), `forms.ts` (gửi biểu mẫu, báo lỗi), `labels.ts` (nhãn trạng thái), `dialog.ts`, `avatar.ts` (ảnh đại diện chữ cái) |
| `src/portal/shell.ts` | Khung sau đăng nhập, chọn khu `#/portal` hoặc `#/admin` theo role backend trả về, menu, chuyển hướng |
| `src/portal/auth.ts` | Đăng nhập, đăng ký, đổi mật khẩu |
| `src/portal/home.ts` | Tổng quan cư dân: thẻ cư dân, tiến trình gia nhập theo trạng thái hồ sơ, hướng dẫn vào game, ví, thông báo, ticket, bản tin, lối tắt launcher/Discord |
| `src/portal/profile.ts` | Trang cá nhân: cập nhật thông tin, đổi mật khẩu |
| `src/portal/application.ts` | Hồ sơ nhập vai |
| `src/portal/wallet.ts` | Nạp tiền payOS, lịch sử giao dịch |
| `src/portal/support.ts` | Ticket hỗ trợ dạng hội thoại |
| `src/portal/admin.ts` | Khu điều hành: tổng quan, người chơi, duyệt hồ sơ, giao dịch, hỗ trợ, bản tin, cấu hình |
| `public/` | Logo và ảnh nền |

Đường dẫn theo role (role lấy từ `GET /api/session`, trường `home`):

| Role | Khu | Trang |
| --- | --- | --- |
| Cư dân | `#/portal` | `#/portal`, `/profile`, `/application`, `/wallet`, `/support` |
| Hỗ trợ viên, Quản trị viên | `#/admin` | `#/admin`, `/players`, `/applications`, `/transactions`, `/support`, `/news`, `/settings` |

Mở sai khu (ví dụ admin mở `#/portal`, cư dân mở `#/admin`) sẽ tự chuyển về khu đúng, kể cả khi tải lại trang. Đăng nhập xong chuyển thẳng tới khu theo role; đăng xuất về `#/portal`. Hỗ trợ viên không thấy Bản tin, mục Cấu hình chỉ có đổi mật khẩu. Bộ lọc nằm sau dấu `?`, ví dụ `#/admin/transactions?status=payment_review`. Frontend chỉ dùng role để chọn giao diện; backend kiểm tra quyền ở mọi API quản trị.
