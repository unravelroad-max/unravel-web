#!/bin/sh
# Runs public_html/.htaccess and the deny files on a real Apache 2.4 with PHP-FPM, against a
# throwaway COPY of the site (the real private_leads/ is never written, no email leaves: mail()
# is pointed at a file). From web/:
#
#   APACHE2=/usr/sbin/apache2 PHP_FPM=/usr/sbin/php-fpm8.5 sh tests/apache.sh
#
# Neither program has to be installed: unpacked packages work too (set APACHE_MODULES to the
# folder with mod_rewrite.so, and LD_LIBRARY_PATH if Apache needs its libraries from elsewhere).
# LiteSpeed, which the host runs, reads the same file but is not Apache: check the list in
# README-BUILD.md on the host after upload.
set -eu
WEB=$(cd "$(dirname "$0")/.." && pwd)
APACHE2=${APACHE2:-$(command -v apache2 || command -v httpd || true)}
PHP_FPM=${PHP_FPM:-$(command -v php-fpm || true)}
[ -x "$APACHE2" ] && [ -x "$PHP_FPM" ] || { echo "apache.sh: set APACHE2 and PHP_FPM to the two programs"; exit 2; }
MODS=${APACHE_MODULES:-/usr/lib/apache2/modules}
PORT=$(php -r '$s = stream_socket_server("tcp://127.0.0.1:0"); echo substr(strrchr(stream_socket_get_name($s, false), ":"), 1);')
T=$(mktemp -d)
trap 'for p in "$T/httpd.pid" "$T/fpm.pid"; do [ -f "$p" ] && kill "$(cat "$p")" 2>/dev/null; done; sleep 0.3; rm -rf "$T"' EXIT

mkdir -p "$T/site/private_config"
cp -R "$WEB/public_html" "$WEB/private_lib" "$WEB/private_data" "$T/site/"
cp "$WEB/private_config/load.php" "$WEB/private_config/.htaccess" "$T/site/private_config/"
# 'file' must be ignored under a web server: the test expects the email at mail(), caught below.
printf '%s\n' "<?php return ['secret' => 'apache-test-secret-0123456789', 'mail' => ['transport' => 'file']];" > "$T/site/private_config/config.php"
printf '%s\n' "cat >> $T/sendmail.out" > "$T/sendmail.sh"
cat > "$T/fpm.conf" <<EOF
[global]
pid = $T/fpm.pid
error_log = $T/fpm.log
[www]
listen = $T/fpm.sock
pm = static
pm.max_children = 2
php_admin_value[sendmail_path] = /bin/sh $T/sendmail.sh
php_admin_value[error_log] = $T/php-error.log
php_admin_flag[log_errors] = on
php_admin_flag[display_errors] = off
EOF

cat > "$T/httpd.conf" <<EOF
ServerRoot "$T"
PidFile "$T/httpd.pid"
Listen 127.0.0.1:$PORT
ServerName localhost
ErrorLog "$T/error.log"
TypesConfig /etc/mime.types
LoadModule mpm_prefork_module $MODS/mod_mpm_prefork.so
LoadModule authz_core_module $MODS/mod_authz_core.so
LoadModule dir_module $MODS/mod_dir.so
LoadModule mime_module $MODS/mod_mime.so
LoadModule rewrite_module $MODS/mod_rewrite.so
LoadModule headers_module $MODS/mod_headers.so
LoadModule deflate_module $MODS/mod_deflate.so
LoadModule filter_module $MODS/mod_filter.so
LoadModule alias_module $MODS/mod_alias.so
LoadModule proxy_module $MODS/mod_proxy.so
LoadModule proxy_fcgi_module $MODS/mod_proxy_fcgi.so
LoadModule env_module $MODS/mod_env.so
DocumentRoot "$T/site/public_html"
# A test root must be ignored under a web server: leads have to land in the site's own folder.
SetEnv UR_TEST_ROOT $T/must-not-be-used
<Directory "$T/site/public_html">
    AllowOverride All
    Require all granted
</Directory>
<FilesMatch "\.php$">
    SetHandler "proxy:unix:$T/fpm.sock|fcgi://localhost"
</FilesMatch>
# The private folders, wrongly put on the web: their own .htaccess must still refuse everything.
Alias /__private_lib/ "$T/site/private_lib/"
Alias /__private_data/ "$T/site/private_data/"
Alias /__private_config/ "$T/site/private_config/"
<Directory "$T/site/private_lib">
    AllowOverride All
    Require all granted
</Directory>
<Directory "$T/site/private_data">
    AllowOverride All
    Require all granted
</Directory>
<Directory "$T/site/private_config">
    AllowOverride All
    Require all granted
</Directory>
EOF

"$PHP_FPM" -y "$T/fpm.conf" -D
"$APACHE2" -f "$T/httpd.conf" -k start
UR_TEST_APACHE="http://127.0.0.1:$PORT" UR_TEST_APACHE_DIR="$T" php "$WEB/tests/apache.php" && code=0 || code=$?
[ "$code" = 0 ] || { echo "--- Apache error log"; tail -n 20 "$T/error.log" 2>/dev/null || true; echo "--- PHP error log"; tail -n 20 "$T/php-error.log" "$T/fpm.log" 2>/dev/null || true; }
exit "$code"
