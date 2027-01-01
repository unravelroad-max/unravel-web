<?php
/* Site footer, the same on every page. It is the view inside the logo's "o", opened up: the same sky, sun, hill and road
   (the road is the logo's own path). footer.js brings the sun up and the jeep in as you scroll, and shows night when it is
   night in Jaipur. Without JavaScript it is a still picture by day. */
$foot_nav = ['/plans/' => 'Plans', '/trips/' => 'Trips'] + (!empty(ur_config()['stays_nav']) ? ['/stays/' => 'Stays'] : [])
    + ['/how-it-works/' => 'How it works', '/about/' => 'About', '/partners/' => 'List your stay'];
?>
<footer class="ur-footer" data-foot>
  <div class="ur-footer__sky">
    <canvas class="ur-footer__air" data-foot-air aria-hidden="true"></canvas>
    <div class="ur-footer__sun" data-foot-sun aria-hidden="true"></div>
    <div class="ur-footer__mark">
      <img class="ur-footer__logo" src="<?= e(ur_asset('/assets/brand/logo.svg')) ?>" alt="<?= e(UR_NAME) ?>" width="579" height="243" loading="lazy">
      <img class="ur-footer__logo ur-footer__logo--night" src="<?= e(ur_asset('/assets/brand/logo-on-dark.svg')) ?>" alt="" width="579" height="243" loading="lazy">
    </div>
    <svg class="ur-footer__land" viewBox="0 0 1440 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="ft-lit" gradientUnits="userSpaceOnUse" cx="980" cy="190" r="760"><stop class="ur-footer__s1"/><stop class="ur-footer__s2" offset=".4"/><stop class="ur-footer__s3" offset="1"/></radialGradient>
        <linearGradient id="ft-way" x2="0" y2="1"><stop class="ur-footer__s4"/><stop class="ur-footer__s5" offset=".35"/></linearGradient>
        <linearGradient id="ft-paint" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".35"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#7A3A00" stop-opacity="0"/><stop offset="1" stop-color="#7A3A00" stop-opacity=".4"/></linearGradient>
        <linearGradient id="ft-beam"><stop stop-color="#FFE9B8" stop-opacity=".75"/><stop offset="1" stop-color="#FFE9B8" stop-opacity="0"/></linearGradient>
      </defs>
      <g class="ur-footer__birds"><path d="M742 62q8-9 15 0q7-9 15 0"/><path d="M786 44q6-7 11 0q6-7 12 0"/><path d="M806 76q5-6 9 0q5-6 10 0"/></g>
      <svg width="1440" height="340" viewBox="0 0 1440 340"><?php // cut off under the ground, so none of it shows as a line at the edge ?>

      <path class="ur-footer__far" d="M0 150C90 128 150 168 250 150S420 150 520 128L610 158L720 120L830 176C900 196 1040 196 1090 168L1190 92L1262 124L1352 48L1440 86V341H0Z"/>
      <path class="ur-footer__hill" d="M0 190C260 90 420 120 640 170S1060 230 1440 70V361H0Z"/>
      <path class="ur-footer__folds" d="M0 222C250 130 420 156 640 200S850 246 905 250M60 262C260 184 440 200 620 240S800 284 880 288M1060 236C1180 214 1320 160 1440 112M1100 262C1210 240 1330 204 1440 162"/>
      <path class="ur-footer__pines" d="M628 149.4L630.6 157.8H625.4ZM628 153L631.8 162.8H624.2ZM628 156.6L632.8 167.8H623.2ZM626.5 167.4h3V172.4h-3ZM646 143.5L650 156.1H642ZM646 148.9L651.8 163.6H640.2ZM646 154.3L653.2 171.1H638.8ZM644.5 170.5h3V176.5h-3ZM662 152.7L665.2 162.8H658.8ZM662 157.1L666.6 168.8H657.4ZM662 161.4L667.8 174.8H656.2ZM660.5 174.3h3V179.7h-3ZM684 147.5L688.5 161.8H679.5ZM684 153.7L690.5 170.3H677.5ZM684 159.8L692.2 178.8H675.8ZM682.5 178.1h3V184.5h-3ZM702 163.1L704.9 172.3H699.1ZM702 167L706.2 177.8H697.8ZM702 171L707.3 183.3H696.7ZM700.5 182.9h3V188.1h-3ZM760 177.6L762.2 184.7H757.8ZM760 180.6L763.3 189H756.7ZM760 183.7L764.1 193.2H755.9ZM758.5 192.9h3V197.6h-3ZM774 172.6L777.2 182.7H770.8ZM774 176.9L778.6 188.7H769.4ZM774 181.2L779.8 194.7H768.2ZM772.5 194.2h3V199.6h-3ZM1168 147L1170.6 155.4H1165.4ZM1168 150.6L1171.8 160.4H1164.2ZM1168 154.2L1172.8 165.4H1163.2ZM1166.5 165h3V170h-3ZM1184 132.8L1188 145.4H1180ZM1184 138.2L1189.8 152.9H1178.2ZM1184 143.6L1191.2 160.4H1176.8ZM1182.5 159.8h3V165.8h-3ZM1204 134L1207 143.7H1201ZM1204 138.1L1208.4 149.4H1199.6ZM1204 142.3L1209.5 155.2H1198.5ZM1202.5 154.7h3V160h-3ZM1236 113.2L1240.5 127.5H1231.5ZM1236 119.3L1242.5 136H1229.5ZM1236 125.4L1244.2 144.5H1227.8ZM1234.5 143.8h3V150.2h-3ZM1256 114.1L1259.6 125.4H1252.4ZM1256 118.9L1261.2 132.2H1250.8ZM1256 123.8L1262.5 138.9H1249.5ZM1254.5 138.4h3V144.1h-3ZM1340 88.1L1343.2 98.2H1336.8ZM1340 92.5L1344.6 104.2H1335.4ZM1340 96.8L1345.8 110.2H1334.2ZM1338.5 109.7h3V115.1h-3ZM1362 66.1L1366.9 81.7H1357.1ZM1362 72.8L1369.1 90.9H1354.9ZM1362 79.5L1370.9 100.2H1353.1ZM1360.5 99.4h3V106.1h-3ZM1384 65.7L1387.8 77.9H1380.2ZM1384 71L1389.6 85.2H1378.4ZM1384 76.2L1391 92.4H1377ZM1382.5 91.8h3V97.7h-3ZM1412 43.7L1417.3 60.5H1406.7ZM1412 50.9L1419.7 70.5H1404.3ZM1412 58.1L1421.6 80.5H1402.4ZM1410.5 79.7h3V86.7h-3Z"/>
      <g class="ur-footer__camp" transform="translate(1302 127)"><path d="M-17 0L0 -21L17 0Z"/><path d="M-5 0L0 -14L5 0Z"/></g>
      <g transform="translate(960 186) scale(11 6.6)"><path class="ur-footer__road" d="M2.200 2C-6.500 4.500 -7 8.500 -1 11.500C4 14 3.500 19 -1.500 28H11.500C14.500 19 12.500 13 6.500 10C1.500 7.500 0 5.500 5.200 2.900Z"/><path class="ur-footer__dash" d="M2.200 2.900C-3.200 5 -3.600 8 2.700 10.800C8.800 13.600 8.600 19 5 28"/></g>
      </svg>
      <path class="ur-footer__grass" d="M206 283q-1 -5 -4 -8M206 283q0 -5 1 -9M206 283q1 -4 5 -6M225 284q-1 -6 -4 -11M225 284q0 -8 1 -13M225 284q1 -5 5 -9M228 284q-1 -3 -4 -5M228 284q0 -4 1 -7M228 284q1 -3 5 -4M231 284q-1 -5 -4 -8M231 284q0 -6 1 -10M231 284q1 -4 5 -7M248 286q-1 -6 -4 -10M248 286q0 -7 1 -12M248 286q1 -5 5 -8M251 286q-1 -6 -4 -10M251 286q0 -7 1 -12M251 286q1 -5 5 -8M252 286q-1 -4 -4 -7M252 286q0 -5 1 -8M252 286q1 -4 5 -6M256 287q-1 -4 -4 -7M256 287q0 -5 1 -9M256 287q1 -4 5 -6M258 287q-1 -5 -4 -8M258 287q0 -6 1 -10M258 287q1 -4 5 -6M273 288q-1 -6 -4 -10M273 288q0 -7 1 -12M273 288q1 -5 5 -8M278 289q-1 -3 -4 -5M278 289q0 -4 1 -6M278 289q1 -3 5 -4M279 289q-1 -3 -4 -6M279 289q0 -4 1 -7M279 289q1 -3 5 -4M297 291q-1 -4 -4 -7M297 291q0 -5 1 -8M297 291q1 -3 5 -5M306 292q-1 -6 -4 -9M306 292q0 -6 1 -11M306 292q1 -5 5 -7M315 293q-1 -3 -4 -5M315 293q0 -4 1 -6M315 293q1 -3 5 -4M322 294q-1 -6 -4 -9M322 294q0 -7 1 -11M322 294q1 -5 5 -8M329 294q-1 -4 -4 -7M329 294q0 -5 1 -8M329 294q1 -3 5 -5M341 296q-1 -5 -4 -8M341 296q0 -6 1 -10M341 296q1 -4 5 -7M371 300q-1 -5 -4 -9M371 300q0 -6 1 -11M371 300q1 -5 5 -7M383 301q-1 -5 -4 -8M383 301q0 -5 1 -9M383 301q1 -4 5 -6M402 303q-1 -6 -4 -9M402 303q0 -7 1 -11M402 303q1 -5 5 -7M425 306q-1 -6 -4 -10M425 306q0 -7 1 -12M425 306q1 -5 5 -8M438 307q-1 -4 -4 -7M438 307q0 -5 1 -8M438 307q1 -4 5 -6M441 308q-1 -6 -4 -11M441 308q0 -7 1 -13M441 308q1 -5 5 -9M467 311q-1 -4 -4 -7M467 311q0 -5 1 -9M467 311q1 -4 5 -6M498 314q-1 -5 -4 -9M498 314q0 -6 1 -10M498 314q1 -4 5 -7M500 314q-1 -5 -4 -8M500 314q0 -6 1 -10M500 314q1 -4 5 -6M514 315q-1 -4 -4 -6M514 315q0 -4 1 -8M514 315q1 -3 5 -5M551 318q-1 -4 -4 -7M551 318q0 -5 1 -8M551 318q1 -3 5 -5M569 319q-1 -6 -4 -9M569 319q0 -7 1 -11M569 319q1 -5 5 -8M582 319q-1 -4 -4 -7M582 319q0 -5 1 -9M582 319q1 -4 5 -6M587 320q-1 -6 -4 -11M587 320q0 -7 1 -13M587 320q1 -5 5 -8M622 321q-1 -5 -4 -8M622 321q0 -6 1 -10M622 321q1 -4 5 -6M629 321q-1 -4 -4 -6M629 321q0 -4 1 -7M629 321q1 -3 5 -5M638 321q-1 -4 -4 -7M638 321q0 -5 1 -9M638 321q1 -4 5 -6M719 320q-1 -4 -4 -7M719 320q0 -5 1 -8M719 320q1 -3 5 -5M723 320q-1 -3 -4 -6M723 320q0 -4 1 -7M723 320q1 -3 5 -5M743 319q-1 -5 -4 -8M743 319q0 -5 1 -9M743 319q1 -4 5 -6M744 319q-1 -5 -4 -8M744 319q0 -6 1 -10M744 319q1 -4 5 -7M761 318q-1 -6 -4 -9M761 318q0 -6 1 -11M761 318q1 -5 5 -7M773 317q-1 -7 -4 -11M773 317q0 -8 1 -13M773 317q1 -5 5 -9M793 316q-1 -5 -4 -9M793 316q0 -6 1 -11M793 316q1 -5 5 -7M830 313q-1 -4 -4 -7M830 313q0 -5 1 -9M830 313q1 -4 5 -6M833 313q-1 -4 -4 -6M833 313q0 -4 1 -8M833 313q1 -3 5 -5M870 310q-1 -3 -4 -5M870 310q0 -4 1 -7M870 310q1 -3 5 -4M878 309q-1 -4 -4 -6M878 309q0 -4 1 -7M878 309q1 -3 5 -5M892 308q-1 -5 -4 -9M892 308q0 -6 1 -11M892 308q1 -4 5 -7M938 303q-1 -3 -4 -5M938 303q0 -4 1 -6M938 303q1 -3 5 -4M942 303q-1 -6 -4 -10M942 303q0 -7 1 -12M942 303q1 -5 5 -8M986 298q-1 -4 -4 -6M986 298q0 -4 1 -7M986 298q1 -3 5 -5M988 298q-1 -4 -4 -7M988 298q0 -5 1 -8M988 298q1 -3 5 -5M999 296q-1 -4 -4 -6M999 296q0 -4 1 -7M999 296q1 -3 5 -5M1005 296q-1 -5 -4 -8M1005 296q0 -6 1 -10M1005 296q1 -4 5 -7M1018 294q-1 -5 -4 -9M1018 294q0 -6 1 -10M1018 294q1 -4 5 -7M1049 291q-1 -4 -4 -7M1049 291q0 -5 1 -8M1049 291q1 -3 5 -6M1058 290q-1 -3 -4 -6M1058 290q0 -4 1 -7M1058 290q1 -3 5 -5M1083 287q-1 -6 -4 -10M1083 287q0 -7 1 -12M1083 287q1 -5 5 -8M1131 282q-1 -6 -4 -11M1131 282q0 -7 1 -13M1131 282q1 -5 5 -9M1143 281q-1 -5 -4 -9M1143 281q0 -6 1 -11M1143 281q1 -4 5 -7M1146 281q-1 -6 -4 -9M1146 281q0 -7 1 -11M1146 281q1 -5 5 -8M1169 279q-1 -5 -4 -8M1169 279q0 -5 1 -9M1169 279q1 -4 5 -6M1178 279q-1 -6 -4 -10M1178 279q0 -7 1 -12M1178 279q1 -5 5 -8"/>
      <path class="ur-footer__ground" d="M0 290C240 250 420 330 720 318S1180 250 1440 285V380H0Z"/>
      <path class="ur-footer__ground" d="M28 226.8L36.2 252.8H19.8ZM28 237.9L39.9 268.3H16.1ZM28 249.1L42.9 283.8H13.1ZM26.5 282.6h3V291.8h-3ZM66 200.8L77.1 236.1H54.9ZM66 215.9L82.1 257.1H49.9ZM66 231.1L86.2 278.1H45.8ZM64.5 276.4h3V287.8h-3ZM104 226.4L111.4 249.9H96.6ZM104 236.5L114.8 263.9H93.2ZM104 246.5L117.4 277.9H90.6ZM102.5 276.8h3V285.4h-3ZM1196 230.7L1202.3 250.9H1189.7ZM1196 239.4L1205.2 262.9H1186.8ZM1196 248L1207.5 274.9H1184.5ZM1194.5 273.9h3V281.7h-3ZM1226 205.4L1235.5 235.7H1216.5ZM1226 218.4L1239.8 253.7H1212.2ZM1226 231.3L1243.3 271.7H1208.7ZM1224.5 270.2h3V280.4h-3ZM1262 182.7L1274.4 222.2H1249.6ZM1262 199.6L1280 245.7H1244ZM1262 216.5L1284.6 269.2H1239.4ZM1260.5 267.3h3V279.7h-3ZM1300 210.9L1308.7 238.7H1291.3ZM1300 222.8L1312.7 255.2H1287.3ZM1300 234.7L1315.8 271.7H1284.2ZM1298.5 270.3h3V279.9h-3ZM1392 202.5L1402.6 236.1H1381.4ZM1392 216.9L1407.4 256.1H1376.6ZM1392 231.3L1411.2 276.1H1372.8ZM1390.5 274.5h3V285.5h-3ZM1426 228.2L1433.7 252.6H1418.3ZM1426 238.7L1437.1 267.1H1414.9ZM1426 249.1L1439.9 281.6H1412.1ZM1424.5 280.4h3V289.2h-3Z"/>
      <path data-foot-ridge fill="none" d="M0 290C240 250 420 330 720 318S1180 250 1440 285"/>
      <g class="ur-footer__jeep" data-foot-jeep transform="translate(800 313) rotate(-6)">
        <g class="ur-footer__dust" data-foot-dust opacity="0"><circle cx="-88" cy="-8" r="7"/><circle cx="-104" cy="-13" r="10"/><circle cx="-124" cy="-16" r="8"/><circle cx="-142" cy="-22" r="5"/></g>
        <path class="ur-footer__beam" d="M72 -36 330 -84V10L72 -28Z"/>
        <g data-foot-bob>
          <g class="ur-footer__load"><rect x="-54" y="-97" width="42" height="17" rx="5"/><rect class="ur-footer__roll" x="-6" y="-95" width="30" height="15" rx="7.500"/></g>
          <path class="ur-footer__strap" d="M-43 -97V-81M-23 -97V-81M2 -95V-81M16 -95V-81"/>
          <g class="ur-footer__trim"><rect x="-62" y="-82" width="90" height="5" rx="2.500"/><rect x="-79" y="-60" width="10" height="30" rx="4"/></g>
          <path class="ur-footer__body" d="M-70 -18V-70a8 8 0 0 1 8-8H20a9 9 0 0 1 8 5L42 -47H66a7 7 0 0 1 7 7V-18Z"/>
          <path fill="url(#ft-paint)" d="M-70 -18V-70a8 8 0 0 1 8-8H20a9 9 0 0 1 8 5L42 -47H66a7 7 0 0 1 7 7V-18Z"/>
          <path class="ur-footer__glass" d="M-58 -68H-28V-47H-58ZM-20 -68H16L28 -47H-20Z"/>
          <path class="ur-footer__driver" d="M-4 -47v-4a9 7 0 0 1 18 0v4ZM5 -65a6 6 0 1 1 0 11.900a6 6 0 1 1 0-11.900"/>
          <path class="ur-footer__shine" d="M-50 -68H-43L-50 -47H-57ZM-10 -68H-5L-12 -47H-17Z"/>
          <path class="ur-footer__seam" d="M-24 -74V-24M34 -44V-24M-70 -40H73M-17 -35h8"/>
          <rect class="ur-footer__lamp" x="65" y="-38" width="8" height="10" rx="2"/><rect class="ur-footer__tail" x="-71" y="-38" width="5" height="9" rx="1.500"/>
          <g class="ur-footer__trim"><path d="M-64 -15a22 22 0 0 1 44 0ZM22 -15a22 22 0 0 1 44 0Z"/><rect x="-74" y="-24" width="152" height="9" rx="4"/></g>
        </g>
<?php foreach ([-42, 44] as $x): ?>
        <g transform="translate(<?= $x ?> -16)"><g data-foot-wheel><circle class="ur-footer__tyre" r="17"/><circle class="ur-footer__tread" r="14"/><circle class="ur-footer__rim" r="8.500"/><path class="ur-footer__spoke" d="M-8 0H8M-4 -7L4 7M4 -7L-4 7"/><circle class="ur-footer__tyre" r="2.500"/></g></g>
<?php endforeach; ?>
      </g>
    </svg>
  </div>
  <div class="ur-footer__in">
    <div class="ur-footer__now" data-js>
      <p data-foot-time></p>
      <button type="button" class="ur-btn ur-btn--ghost" data-foot-night>See it at night</button>
    </div>
    <ul class="ur-footer__list" aria-label="Pages">
<?php foreach ($foot_nav as $href => $label): ?>
      <li><a href="<?= e($href) ?>"><?= e($label) ?></a></li>
<?php endforeach; ?>
    </ul>
    <ul class="ur-footer__list" aria-label="Policies">
      <li><a href="/cancellation-policy/">Cancellation policy</a></li>
      <li><a href="/payment-terms/">Payment terms</a></li>
      <li><a href="/privacy/">Privacy policy</a></li>
    </ul>
    <ul class="ur-footer__list" aria-label="Contact">
      <li><a href="<?= e(ur_wa(ur_page()['wa_text'])) ?>">WhatsApp <?= e(UR_WA_DISPLAY) ?></a></li>
      <li><a href="mailto:<?= e(UR_EMAIL) ?>"><?= e(UR_EMAIL) ?></a></li>
      <li><a href="https://www.instagram.com/<?= e(UR_IG_BRAND) ?>/">Instagram @<?= e(UR_IG_BRAND) ?></a></li>
      <li><a href="https://www.instagram.com/<?= e(UR_IG_FOUNDER) ?>/">Founder @<?= e(UR_IG_FOUNDER) ?></a></li>
    </ul>
    <p class="ur-footer__end"><?= e(UR_BASE_CITY) ?><br>© <?= date('Y') ?> <?= e(UR_NAME) ?></p>
  </div>
</footer>
