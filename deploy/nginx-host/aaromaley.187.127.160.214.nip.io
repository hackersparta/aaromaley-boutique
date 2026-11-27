# Aaromaley Boutique (staging address until the real domain is ready).
# Host nginx -> Aaromaley's docker nginx on 127.0.0.1:8095, which routes Bagisto vs the storefront.
# certbot --nginx adds the HTTPS listener and redirect to this file only.
server {
    listen 80;
    server_name aaromaley.187.127.160.214.nip.io;
    client_max_body_size 64M;

    location / {
        proxy_pass http://127.0.0.1:8095;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }
}
