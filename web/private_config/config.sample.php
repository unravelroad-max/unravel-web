<?php
/* Settings for the enquiry endpoint. Copy this file to config.php (same folder) and fill it in.
   config.php holds passwords: it is never committed and never placed inside public_html.

   Nothing here is required for the site to run. With no config.php at all, every enquiry is still
   saved to private_leads/leads.csv and emailed through PHP mail(). Fill it in before launch so
   leads go to the database and the email goes through SMTP. */
return [

    /* A long random string, used to sign the form's timestamp, to hash visitors' IP addresses and
       to encrypt the short-lived cookie that carries form errors back to a visitor without
       JavaScript. Make one with:   php -r 'echo bin2hex(random_bytes(32)), "\n";'
       Changing it later only makes forms on pages that are already open ask to be sent again.
       Left empty, the site makes its own and keeps it in private_leads/.secret. */
    'secret' => '',

    /* MySQL / MariaDB, from hPanel -> Databases. Import "new DOCS/schema.sql" in phpMyAdmin first.
       Leave 'name' or 'user' empty to run without a database: leads then go to the CSV file.
       If the database is set but cannot be reached, leads also go to the CSV file.
       GET /api/lead.php?health=1 shows which of the two is in use, and the mail transport. */
    'db' => [
        'host' => 'localhost',
        'port' => 3306,
        'name' => '',
        'user' => '',
        'pass' => '',
    ],

    'mail' => [
        /* 'smtp'  send through the SMTP server below (falls back to 'mail' if that fails)
           'mail'  PHP mail()
           'file'  send nothing: write each message to private_leads/outbox/. Local testing only:
                   on a web host it is ignored and the message goes out as if this were ''.
           ''      'smtp' when smtp.host is set, otherwise 'mail' */
        'transport' => '',

        /* Who gets "New lead UR-2701-0042 ...". One address. */
        'to' => 'adi@unraveledroad.com',

        /* The sender. Use a mailbox on your own domain, or the message lands in spam. */
        'from'      => 'adi@unraveledroad.com',
        'from_name' => 'Unraveled Road website',

        /* From hPanel -> Emails -> the mailbox -> Configuration settings.
           secure: 'ssl' with port 465, or 'tls' (STARTTLS) with port 587. */
        'smtp' => [
            'host'   => '',          // for Hostinger mailboxes: smtp.hostinger.com
            'port'   => 465,
            'secure' => 'ssl',
            'user'   => '',          // the full mailbox address
            'pass'   => '',
        ],
    ],

    /* The form may only be sent from pages on the host the request arrives at. List any other
       host names here that serve the same site, without "https://". Usually empty. */
    'allowed_hosts' => [],

    /* Leave empty unless the site sits behind a proxy or CDN, where every visitor would otherwise
       appear to come from the proxy's address and share one rate limit (5 sends in 10 minutes).
       Behind Cloudflare: 'HTTP_CF_CONNECTING_IP'. Never set it without such a proxy: a visitor
       could then fake the header and dodge the limit. */
    'client_ip_header' => '',

    /* The version of the privacy policy the consent box refers to. Stored with every lead. */
    'consent_version' => 'v1',

    /* The founder's login for /ops/. The rest of the team is added inside it, on the Team page. Stays and the partner dashboard also
       need the database above, with db/stays.sql, db/vendors-crm.sql and
       db/vendors-team.sql imported, in that order, after "new DOCS/schema.sql".
       Make the hash with:   php -r 'echo password_hash("your long password", PASSWORD_DEFAULT), "\n";'
       Left empty, nobody can log in to /ops/. */
    'ops' => [
        'user'      => '',
        'pass_hash' => '',
    ],

    /* true puts "Stays" in the site menu and footer. Leave it false until /stays/ has enough
       visited stays to be worth a visit; the page itself works either way. */
    'stays_nav' => false,

    /* Bunny, the AI guide on /plan-my-trip/. Off, or with no key, the page is a 404 and the
       Bunny section on the home page sends questions to WhatsApp instead. The key is from openrouter.ai (Keys); set a credit limit on the key there too.
       What Bunny knows: put .md, .txt, .csv or .json files in private_data/bunny/ (copy _TEMPLATE.md), then
       run "php tools/bunny-data.php" to see what it reads. The limits are messages, not chats. */
    'bunny' => [
        'on'              => false,
        'key'             => '',
        'model'           => 'anthropic/claude-haiku-5.5',
        'person_per_day'  => 60,   // one WhatsApp number
        'address_per_day' => 120,  // one internet address: a phone network puts many people behind one
        'site_per_day'    => 400,
        'usd_per_month'   => 15,   // Bunny stops for the month when this much is spent
    ],
];
