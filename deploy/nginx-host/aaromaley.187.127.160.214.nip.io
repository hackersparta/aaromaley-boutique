# Old staging address for Aaromaley Boutique. Retired 28 Nov 2026: every request is sent permanently
# to the real domain, so old links and bookmarks still work and search engines drop this address.
server {
    server_name aaromaley.187.127.160.214.nip.io;
    return 301 https://aaromaleyboutique.com$request_uri;

    listen 443 ssl; # managed by Certbot
    ssl_certificate /etc/letsencrypt/live/aaromaley.187.127.160.214.nip.io/fullchain.pem; # managed by Certbot
    ssl_certificate_key /etc/letsencrypt/live/aaromaley.187.127.160.214.nip.io/privkey.pem; # managed by Certbot
    include /etc/letsencrypt/options-ssl-nginx.conf; # managed by Certbot
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem; # managed by Certbot
}

server {
    listen 80;
    server_name aaromaley.187.127.160.214.nip.io;
    return 301 https://aaromaleyboutique.com$request_uri;
}
