#!/bin/sh
# Every route answers as it should. Run with the local server up: sh tools/checks/routes.sh [base-url]
B=${1:-http://127.0.0.1:8010}
fail=0
t() { # path expected-status
  got=$(curl -s -o /dev/null -w '%{http_code}' "$B$1")
  [ "$got" = "$2" ] && echo "ok   $2 $1" || { echo "FAIL $1: got $got, want $2"; fail=1; }
}
for p in / /trips/ /trips/goa-couple-getaway/ /trips/kashmir-couple/ /trips/jaisalmer-desert-camp/ /trips/meghalaya/ \
  /custom-trip/ /how-it-works/ /about/ /cancellation-policy/ /payment-terms/ /privacy/ /thank-you/ '/thank-you/?ref=UR-2701-0042' \
  /assets/css/base.css /assets/js/site.js /assets/js/anime.v1.min.js /assets/fonts/anek-latin-var.woff2 /assets/fonts/besley-latin-var.woff2 \
  /assets/brand/horizontal-colour.svg /favicon.ico /favicon.svg /apple-touch-icon.png /site.webmanifest /robots.txt /sitemap.xml; do t "$p" 200; done
for p in /trips /about /trips/goa-couple-getaway; do t "$p" 301; done
for p in /nope/ /trips/jaipur-pushkar/ /trips/nope/ /.htaccess /router.php /index.php /about.php /assets/ /assets/css/ /../private_data/packages.json /assets/../../private_lib/site.php; do t "$p" 404; done
exit $fail
