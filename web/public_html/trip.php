<?php
/* One trip, from /trips/{slug}/. This file only picks the trip and the template:
   - a trip that is open for enquiries: private_lib/pages/trip-open.php (step B2)
   - a trip that is waitlist only (Meghalaya): private_lib/pages/trip-waitlist.php (step B1)
   Each template gets $trip and prints the whole page, ur_page_start() to ur_page_end(). */
require __DIR__ . '/../private_lib/render.php';
$slug = is_string($_GET['slug'] ?? null) ? $_GET['slug'] : '';
$trip = ur_package($slug);
if (!$trip) {
    ur_not_found();
}
require __DIR__ . '/../private_lib/pages/' . ($trip['status'] === 'waitlist' ? 'trip-waitlist.php' : 'trip-open.php');
