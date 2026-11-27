<?php
// Copy to config.local.php on your hosting only if an override is necessary.
return [
    // Keep proxy until the native API has been validated on a staging domain.
    'api_mode' => 'proxy', // 'native' uses the PHP API and the same Firebase data.
    'api_base_url' => 'https://megabox-production.up.railway.app',
    // 'storage_path' => '/home/account/private/megabox',
    // 'firebase_project_id' => 'megabox-2f011',
    // 'firebase_client_email' => 'YOUR_SERVICE_ACCOUNT_EMAIL',
    // 'firebase_private_key' => "-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n",
    // 'firebase_storage_bucket' => 'megabox-2f011.firebasestorage.app',
    // 'invite_base_urls' => ['https://www.grupomegabox.com.br'],
];
