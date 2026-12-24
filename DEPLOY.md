# 🚀 Hướng Dẫn Deploy Online — Bomber Party 3D

Dự án đã được đóng gói sẵn bằng **Multi-stage Docker** (tự build client React/Three.js + server Go WebSocket gọn nhẹ ~25MB) kèm HTTPS/WSS tự động.

## Cách 1: Deploy lên Fly.io (Khuyên dùng — Singapore `sin`, ping cực thấp từ Việt Nam)
```bash
# 1. Cài Fly CLI & đăng nhập
brew install flyctl
fly auth login

# 2. Khởi chạy & deploy (tự nhận fly.toml + Dockerfile)
fly launch --copy-config --no-deploy
fly deploy
```
Sau khi xong, Fly.io cấp sẵn link `https://<app-name>.fly.dev` hỗ trợ `wss://` và PWA trên điện thoại!

## Cách 2: Deploy lên Render.com (1-Click từ GitHub)
1. Push repo lên GitHub.
2. Vào **Render Dashboard → New → Blueprint** và chọn repo này (`render.yaml` đã cấu hình sẵn region Singapore + `/health`).
3. Bấm **Apply** là xong!

## Cách 3: Chạy Docker trên VPS riêng
```bash
docker build -t bomber-party-3d .
docker run -d --name bomber-3d -p 8080:8080 --restart unless-stopped bomber-party-3d
```
Kiểm tra server sống: `curl http://localhost:8080/health` → `{"status":"ok"}`.
