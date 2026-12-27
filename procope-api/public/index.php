<?php

declare(strict_types=1);

use App\Core\Env;
use App\Core\Request;
use App\Core\Response;
use App\Core\Router;
use App\Controllers\Api\PublicController;
use App\Controllers\Api\Admin\ArchivesController as JsonArchivesController;
use App\Controllers\Api\Admin\AuthController as JsonAuthController;
use App\Controllers\Api\Admin\AutomationsController as JsonAutomationsController;
use App\Controllers\Api\Admin\DashboardController as JsonDashboardController;
use App\Controllers\Api\Admin\FormationsController as JsonFormationsController;
use App\Controllers\Api\Admin\GalleriesController as JsonGalleriesController;
use App\Controllers\Api\Admin\IncubationCallsController as JsonIncubationCallsController;
use App\Controllers\Api\Admin\InscriptionsController as JsonInscriptionsController;
use App\Controllers\Api\Admin\JobApplicationsController as JsonJobApplicationsController;
use App\Controllers\Api\Admin\JobOffersController as JsonJobOffersController;
use App\Controllers\Api\Admin\MessagesController as JsonMessagesController;
use App\Controllers\Api\Admin\PaymentSettingsController as JsonPaymentSettingsController;
use App\Controllers\Api\Admin\PaymentsFollowupController as JsonPaymentsFollowupController;
use App\Controllers\Api\Admin\PricingController as JsonPricingController;
use App\Controllers\Api\Admin\ProjectApplicationsController as JsonProjectApplicationsController;
use App\Controllers\Api\Admin\ProjectsController as JsonProjectsController;
use App\Controllers\Api\Admin\SettingsController as JsonSettingsController;
use App\Controllers\Api\Admin\SurveillanceController as JsonSurveillanceController;
use App\Controllers\Api\Admin\TestimonialsController as JsonTestimonialsController;
use App\Controllers\Api\Admin\UsersController as JsonUsersController;
use App\Middleware\ApiAuthMiddleware;
use App\Middleware\ApiAdminRole;
use App\Middleware\ApiSuperAdminRole;
use App\Controllers\Admin\ArchivesController;
use App\Controllers\Admin\AuthController;
use App\Controllers\Admin\AutomationsController;
use App\Controllers\Admin\DashboardController;
use App\Controllers\Admin\FormationsController;
use App\Controllers\Admin\GalleriesController;
use App\Controllers\Admin\InscriptionsController;
use App\Controllers\Admin\JobApplicationsController;
use App\Controllers\Admin\JobOffersController;
use App\Controllers\Admin\MessagesController;
use App\Controllers\Admin\IncubationCallsController;
use App\Controllers\Admin\ProjectApplicationsController;
use App\Controllers\Admin\ProjectsController;
use App\Controllers\Admin\UsersController;
use App\Controllers\Admin\SettingsController;
use App\Controllers\Admin\SurveillanceController;
use App\Controllers\Admin\TestimonialsController;
use App\Middleware\AuthMiddleware;
use App\Middleware\CsrfMiddleware;
use App\Middleware\AdminRole;
use App\Middleware\SuperAdminRole;

$root = dirname(__DIR__);

// Autoload : Composer si présent, sinon fallback PSR-4 minimal (App\ -> app/)
if (is_file($root . '/vendor/autoload.php')) {
    require $root . '/vendor/autoload.php';
} else {
    spl_autoload_register(function (string $class) use ($root): void {
        if (str_starts_with($class, 'App\\')) {
            $file = $root . '/app/' . str_replace('\\', '/', substr($class, 4)) . '.php';
            if (is_file($file)) {
                require $file;
            }
        }
    });
}
require $root . '/app/helpers.php';

Env::load($root . '/.env');

error_reporting(E_ALL);
ini_set('display_errors', Env::bool('APP_DEBUG') ? '1' : '0');
ini_set('log_errors', '1');
ini_set('error_log', $root . '/storage/logs/php-error.log');
date_default_timezone_set('Africa/Lome');

// --- En-têtes de sécurité globaux ---
header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

$request = new Request();
$isApi = str_starts_with($request->path, '/api/');

if ($isApi) {
    // CORS : origines configurées, sinon liste de production par défaut
    $defaultOrigins = [
        'https://console.procopeafrique.org',
        'https://console-procope.vercel.app',
        'https://procopeafrique.org',
        'https://www.procopeafrique.org',
    ];
    $configured = array_values(array_filter(array_map('trim', explode(',', (string) Env::get('CORS_ORIGINS', '')))));
    $allowed = array_values(array_unique(array_merge($defaultOrigins, $configured)));
    $origin = $request->origin();
    if ($origin && in_array($origin, $allowed, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
        header('Access-Control-Expose-Headers: Content-Disposition');
        header('Access-Control-Max-Age: 86400');
    }
    if ($request->method === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
} else {
    // Session sécurisée pour l'admin uniquement
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => !in_array($_SERVER['HTTP_HOST'] ?? '', ['localhost', '127.0.0.1'], true)
                      && !str_starts_with($_SERVER['HTTP_HOST'] ?? '', 'localhost:')
                      && !str_starts_with($_SERVER['HTTP_HOST'] ?? '', '127.0.0.1:'),
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_name('procope_admin');
    session_start();
    header("Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'");
}

// --- Routes ---
$router = new Router();

// API publique (JSON, CORS)
$router->get('/api/formations/active', [PublicController::class, 'activeFormation']);
$router->get('/api/payment-settings', [PublicController::class, 'paymentSettings']);
$router->get('/api/public/settings', [PublicController::class, 'paymentSettings']);
$router->get('/api/pricing', [PublicController::class, 'pricing']);
$router->post('/api/inscriptions', [PublicController::class, 'createInscription']);
$router->post('/api/inscriptions/lookup', [PublicController::class, 'lookupInscription']);
$router->get('/api/inscriptions/track', [PublicController::class, 'trackInscription']);
$router->get('/api/inscriptions/track/receipt', [PublicController::class, 'trackReceipt']);
$router->post('/api/inscriptions/track/payment-proof', [PublicController::class, 'submitTrackProof']);
$router->post('/api/contacts', [PublicController::class, 'createContact']);
$router->get('/api/offres', [PublicController::class, 'listOffers']);
$router->get('/api/offres/{slug}', [PublicController::class, 'showOffer']);
$router->post('/api/offres/{slug}/postuler', [PublicController::class, 'applyToOffer']);
$router->get('/api/projets', [PublicController::class, 'listProjects']);
$router->get('/api/projets/{slug}', [PublicController::class, 'showProject']);
$router->post('/api/projets/depot', [PublicController::class, 'applyToProject']);
$router->post('/api/projets/{slug}/depot', [PublicController::class, 'applyToProject']);
$router->get('/api/appels', [PublicController::class, 'listCalls']);
$router->get('/api/appels/{slug}', [PublicController::class, 'showCall']);
$router->post('/api/appels/{slug}/depot', [PublicController::class, 'applyToCall']);
$router->get('/api/temoignages', [PublicController::class, 'listTestimonials']);
$router->post('/api/temoignages', [PublicController::class, 'createTestimonial']);
$router->get('/api/galeries', [PublicController::class, 'listGalleries']);

// API JSON console admin (Bearer)
$jsonAuth = [ApiAuthMiddleware::class];
$jsonAdmin = [ApiAuthMiddleware::class, ApiAdminRole::class];
$jsonSuper = [ApiAuthMiddleware::class, ApiSuperAdminRole::class];

$router->post('/api/admin/auth/login', [JsonAuthController::class, 'login']);
$router->post('/api/admin/login', [JsonAuthController::class, 'login']);
$router->get('/api/admin/auth/me', [JsonAuthController::class, 'me'], $jsonAuth);
$router->get('/api/admin/me', [JsonAuthController::class, 'me'], $jsonAuth);
$router->post('/api/admin/auth/logout', [JsonAuthController::class, 'logout'], $jsonAuth);
$router->post('/api/admin/logout', [JsonAuthController::class, 'logout'], $jsonAuth);
$router->get('/api/admin/nav-counts', [JsonAuthController::class, 'navCounts'], $jsonAuth);
$router->get('/api/admin/dashboard', [JsonDashboardController::class, 'index'], $jsonAuth);

$router->get('/api/admin/formations', [JsonFormationsController::class, 'index'], $jsonAuth);
$router->get('/api/admin/formations/options', [JsonFormationsController::class, 'options'], $jsonAuth);
$router->post('/api/admin/formations', [JsonFormationsController::class, 'store'], $jsonAdmin);
$router->get('/api/admin/formations/{id}', [JsonFormationsController::class, 'show'], $jsonAuth);
$router->post('/api/admin/formations/{id}', [JsonFormationsController::class, 'update'], $jsonAdmin);
$router->post('/api/admin/formations/{id}/toggle', [JsonFormationsController::class, 'toggle'], $jsonAdmin);
$router->post('/api/admin/formations/{id}/archive', [JsonFormationsController::class, 'archive'], $jsonAdmin);
$router->post('/api/admin/formations/{id}/delete', [JsonFormationsController::class, 'destroy'], $jsonAdmin);
$router->post('/api/admin/formations/{id}/announce', [JsonFormationsController::class, 'announce'], $jsonAdmin);

$router->get('/api/admin/inscriptions', [JsonInscriptionsController::class, 'index'], $jsonAuth);
$router->get('/api/admin/inscriptions/export', [InscriptionsController::class, 'export'], [ApiAuthMiddleware::class, ApiAdminRole::class]);
$router->get('/api/admin/payments', [JsonPaymentsFollowupController::class, 'index'], $jsonAuth);
$router->get('/api/admin/inscriptions/{id}', [JsonInscriptionsController::class, 'show'], $jsonAuth);
$router->get('/api/admin/inscriptions/{id}/receipt', [JsonInscriptionsController::class, 'receipt'], $jsonAuth);
$router->get('/api/admin/inscriptions/{id}/proof', [InscriptionsController::class, 'proof'], $jsonAuth);
$router->get('/api/admin/inscriptions/{id}/proofs/{proof}', [JsonInscriptionsController::class, 'complementaryProof'], $jsonAuth);
$router->post('/api/admin/inscriptions/{id}/status', [JsonInscriptionsController::class, 'updateStatus'], $jsonAuth);
$router->post('/api/admin/inscriptions/{id}/validate-payment', [JsonInscriptionsController::class, 'validatePayment'], $jsonAuth);
$router->post('/api/admin/inscriptions/{id}/proofs/{proof}/validate', [JsonInscriptionsController::class, 'validateComplement'], $jsonAuth);
$router->post('/api/admin/inscriptions/{id}/proofs/{proof}/refuse', [JsonInscriptionsController::class, 'refuseComplement'], $jsonAuth);
$router->post('/api/admin/inscriptions/{id}/whatsapp-reminded', [JsonInscriptionsController::class, 'whatsappReminded'], $jsonAuth);
$router->post('/api/admin/inscriptions/{id}/send-mail', [JsonInscriptionsController::class, 'sendMail'], $jsonAuth);

$router->get('/api/admin/galeries', [JsonGalleriesController::class, 'index'], $jsonAuth);
$router->post('/api/admin/galeries', [JsonGalleriesController::class, 'store'], $jsonAdmin);
$router->get('/api/admin/galeries/{id}', [JsonGalleriesController::class, 'show'], $jsonAuth);
$router->post('/api/admin/galeries/{id}', [JsonGalleriesController::class, 'update'], $jsonAdmin);
$router->post('/api/admin/galeries/{id}/publish', [JsonGalleriesController::class, 'publish'], $jsonAdmin);
$router->post('/api/admin/galeries/{id}/delete', [JsonGalleriesController::class, 'destroy'], $jsonAdmin);
$router->post('/api/admin/galeries/{id}/images', [JsonGalleriesController::class, 'uploadImages'], $jsonAdmin);
$router->post('/api/admin/galeries/{id}/images/{img}/delete', [JsonGalleriesController::class, 'deleteImage'], $jsonAdmin);
$router->post('/api/admin/galeries/{id}/images/{img}/up', [JsonGalleriesController::class, 'moveUp'], $jsonAdmin);
$router->post('/api/admin/galeries/{id}/images/{img}/down', [JsonGalleriesController::class, 'moveDown'], $jsonAdmin);

$router->get('/api/admin/emplois', [JsonJobOffersController::class, 'index'], $jsonAdmin);
$router->post('/api/admin/emplois', [JsonJobOffersController::class, 'store'], $jsonAdmin);
$router->post('/api/admin/emplois/reminders/run', [JsonJobOffersController::class, 'runReminders'], $jsonAdmin);
$router->get('/api/admin/emplois/candidatures', [JsonJobApplicationsController::class, 'indexAll'], $jsonAdmin);
$router->get('/api/admin/emplois/candidatures/export', [JobApplicationsController::class, 'exportAll'], $jsonAdmin);
$router->get('/api/admin/emplois/candidatures/pdf', [JobApplicationsController::class, 'exportAllPdf'], $jsonAdmin);
$router->get('/api/admin/emplois/candidatures/{id}', [JsonJobApplicationsController::class, 'show'], $jsonAdmin);
$router->post('/api/admin/emplois/candidatures/{id}/status', [JsonJobApplicationsController::class, 'updateStatus'], $jsonAdmin);
$router->get('/api/admin/emplois/candidatures/{id}/cv', [JsonJobApplicationsController::class, 'cvMeta'], $jsonAdmin);
$router->get('/api/admin/emplois/candidatures/{id}/cv/fichier', [JobApplicationsController::class, 'cv'], $jsonAdmin);
$router->get('/api/admin/emplois/{id}', [JsonJobOffersController::class, 'show'], $jsonAdmin);
$router->post('/api/admin/emplois/{id}', [JsonJobOffersController::class, 'update'], $jsonAdmin);
$router->post('/api/admin/emplois/{id}/publish', [JsonJobOffersController::class, 'publish'], $jsonAdmin);
$router->post('/api/admin/emplois/{id}/archive', [JsonJobOffersController::class, 'archive'], $jsonAdmin);
$router->post('/api/admin/emplois/{id}/delete', [JsonJobOffersController::class, 'destroy'], $jsonAdmin);
$router->post('/api/admin/emplois/{id}/announce', [JsonJobOffersController::class, 'announce'], $jsonAdmin);
$router->post('/api/admin/emplois/{id}/images', [JsonJobOffersController::class, 'uploadImages'], $jsonAdmin);
$router->post('/api/admin/emplois/{id}/images/{img}/main', [JsonJobOffersController::class, 'setMainImage'], $jsonAdmin);
$router->post('/api/admin/emplois/{id}/images/{img}/delete', [JsonJobOffersController::class, 'deleteImage'], $jsonAdmin);
$router->get('/api/admin/emplois/{id}/candidatures', [JsonJobApplicationsController::class, 'index'], $jsonAdmin);
$router->get('/api/admin/emplois/{id}/candidatures/export', [JobApplicationsController::class, 'export'], $jsonAdmin);
$router->get('/api/admin/emplois/{id}/candidatures/pdf', [JobApplicationsController::class, 'exportPdf'], $jsonAdmin);

$router->get('/api/admin/appels', [JsonIncubationCallsController::class, 'index'], $jsonAdmin);
$router->post('/api/admin/appels', [JsonIncubationCallsController::class, 'store'], $jsonAdmin);
$router->get('/api/admin/appels/{id}', [JsonIncubationCallsController::class, 'show'], $jsonAdmin);
$router->post('/api/admin/appels/{id}', [JsonIncubationCallsController::class, 'update'], $jsonAdmin);
$router->post('/api/admin/appels/{id}/publish', [JsonIncubationCallsController::class, 'publish'], $jsonAdmin);
$router->post('/api/admin/appels/{id}/archive', [JsonIncubationCallsController::class, 'archive'], $jsonAdmin);
$router->post('/api/admin/appels/{id}/delete', [JsonIncubationCallsController::class, 'destroy'], $jsonAdmin);

$router->get('/api/admin/projets', [JsonProjectsController::class, 'index'], $jsonAdmin);
$router->post('/api/admin/projets', [JsonProjectsController::class, 'store'], $jsonAdmin);
$router->get('/api/admin/projets/depots', [JsonProjectApplicationsController::class, 'indexAll'], $jsonAdmin);
$router->get('/api/admin/projets/depots/export', [ProjectApplicationsController::class, 'exportAll'], $jsonAdmin);
$router->get('/api/admin/projets/depots/pdf', [ProjectApplicationsController::class, 'exportAllPdf'], $jsonAdmin);
$router->get('/api/admin/projets/depots/{id}', [JsonProjectApplicationsController::class, 'show'], $jsonAdmin);
$router->post('/api/admin/projets/depots/{id}/status', [JsonProjectApplicationsController::class, 'updateStatus'], $jsonAdmin);
$router->post('/api/admin/projets/depots/{id}/prepare', [JsonProjectApplicationsController::class, 'preparePublish'], $jsonAdmin);
$router->post('/api/admin/projets/depots/{id}/delete', [JsonProjectApplicationsController::class, 'destroy'], $jsonAdmin);
$router->get('/api/admin/projets/depots/{id}/fichier', [JsonProjectApplicationsController::class, 'fichierMeta'], $jsonAdmin);
$router->get('/api/admin/projets/depots/{id}/fichier/fichier', [ProjectApplicationsController::class, 'fichier'], $jsonAdmin);
$router->get('/api/admin/projets/{id}', [JsonProjectsController::class, 'show'], $jsonAdmin);
$router->post('/api/admin/projets/{id}', [JsonProjectsController::class, 'update'], $jsonAdmin);
$router->post('/api/admin/projets/{id}/publish', [JsonProjectsController::class, 'publish'], $jsonAdmin);
$router->post('/api/admin/projets/{id}/archive', [JsonProjectsController::class, 'archive'], $jsonAdmin);
$router->post('/api/admin/projets/{id}/delete', [JsonProjectsController::class, 'destroy'], $jsonAdmin);
$router->post('/api/admin/projets/{id}/announce', [JsonProjectsController::class, 'announce'], $jsonAdmin);
$router->post('/api/admin/projets/{id}/images', [JsonProjectsController::class, 'uploadImages'], $jsonAdmin);
$router->post('/api/admin/projets/{id}/images/{img}/main', [JsonProjectsController::class, 'setMainImage'], $jsonAdmin);
$router->post('/api/admin/projets/{id}/images/{img}/delete', [JsonProjectsController::class, 'deleteImage'], $jsonAdmin);

$router->get('/api/admin/temoignages', [JsonTestimonialsController::class, 'index'], $jsonAuth);
$router->post('/api/admin/temoignages', [JsonTestimonialsController::class, 'store'], $jsonAuth);
$router->get('/api/admin/temoignages/{id}', [JsonTestimonialsController::class, 'show'], $jsonAuth);
$router->post('/api/admin/temoignages/{id}', [JsonTestimonialsController::class, 'update'], $jsonAuth);
$router->post('/api/admin/temoignages/{id}/publish', [JsonTestimonialsController::class, 'publish'], $jsonAuth);
$router->post('/api/admin/temoignages/{id}/refuse', [JsonTestimonialsController::class, 'refuse'], $jsonAuth);
$router->post('/api/admin/temoignages/{id}/delete', [JsonTestimonialsController::class, 'destroy'], $jsonAuth);

$router->get('/api/admin/messages', [JsonMessagesController::class, 'index'], $jsonAuth);
$router->post('/api/admin/messages/delete-batch', [JsonMessagesController::class, 'deleteBatch'], $jsonAuth);
$router->get('/api/admin/messages/{id}', [JsonMessagesController::class, 'show'], $jsonAuth);
$router->post('/api/admin/messages/{id}/status', [JsonMessagesController::class, 'updateStatus'], $jsonAuth);
$router->post('/api/admin/messages/{id}/reply', [JsonMessagesController::class, 'reply'], $jsonAdmin);
$router->post('/api/admin/messages/{id}/preview-reply', [JsonMessagesController::class, 'previewReply'], $jsonAdmin);
$router->post('/api/admin/messages/{id}/delete', [JsonMessagesController::class, 'destroy'], $jsonAuth);

$router->get('/api/admin/archives', [JsonArchivesController::class, 'index'], $jsonAuth);
$router->get('/api/admin/archives/emplois/{id}', [JsonArchivesController::class, 'showOffer'], $jsonAdmin);
$router->get('/api/admin/archives/emplois/{id}/export', [ArchivesController::class, 'exportOffer'], $jsonAdmin);
$router->get('/api/admin/archives/emplois/{id}/pdf', [ArchivesController::class, 'exportOfferPdf'], $jsonAdmin);
$router->post('/api/admin/archives/emplois/{id}/restore', [JsonArchivesController::class, 'restoreOffer'], $jsonAdmin);
$router->get('/api/admin/archives/projets/{id}', [JsonArchivesController::class, 'showProject'], $jsonAdmin);
$router->get('/api/admin/archives/projets/{id}/export', [ArchivesController::class, 'exportProject'], $jsonAdmin);
$router->get('/api/admin/archives/projets/{id}/pdf', [ArchivesController::class, 'exportProjectPdf'], $jsonAdmin);
$router->post('/api/admin/archives/projets/{id}/restore', [JsonArchivesController::class, 'restoreProject'], $jsonAdmin);
$router->post('/api/admin/archives/appels/{id}/restore', [JsonArchivesController::class, 'restoreCall'], $jsonAdmin);
$router->get('/api/admin/archives/{id}', [JsonArchivesController::class, 'show'], $jsonAuth);
$router->post('/api/admin/archives/{id}/restore', [JsonArchivesController::class, 'restore'], $jsonAdmin);

$router->get('/api/admin/automations', [JsonAutomationsController::class, 'index'], $jsonAdmin);
$router->post('/api/admin/automations', [JsonAutomationsController::class, 'update'], $jsonAdmin);
$router->post('/api/admin/automations/test-mail', [JsonAutomationsController::class, 'testMail'], $jsonAdmin);
$router->post('/api/admin/automations/logs/purge-failed', [JsonAutomationsController::class, 'purgeFailedLogs'], $jsonAdmin);
$router->get('/api/admin/automations/preview/{template}', [AutomationsController::class, 'preview'], $jsonAdmin);
$router->get('/api/admin/automations/templates/{name}', [JsonAutomationsController::class, 'showTemplate'], $jsonAdmin);
$router->post('/api/admin/automations/templates/{name}', [JsonAutomationsController::class, 'saveTemplate'], $jsonAdmin);
$router->post('/api/admin/automations/templates/{name}/reset', [JsonAutomationsController::class, 'resetTemplate'], $jsonAdmin);

$router->get('/api/admin/users', [JsonUsersController::class, 'index'], $jsonSuper);
$router->post('/api/admin/users', [JsonUsersController::class, 'store'], $jsonSuper);
$router->get('/api/admin/users/{id}', [JsonUsersController::class, 'show'], $jsonSuper);
$router->post('/api/admin/users/{id}', [JsonUsersController::class, 'update'], $jsonSuper);
$router->post('/api/admin/users/{id}/delete', [JsonUsersController::class, 'destroy'], $jsonSuper);

$router->get('/api/admin/surveillance', [JsonSurveillanceController::class, 'index'], $jsonSuper);
$router->get('/api/admin/settings', [JsonSettingsController::class, 'index'], $jsonAdmin);
$router->post('/api/admin/settings', [JsonSettingsController::class, 'update'], $jsonAdmin);
$router->get('/api/admin/payment-settings', [JsonPaymentSettingsController::class, 'index'], $jsonAdmin);
$router->post('/api/admin/payment-settings', [JsonPaymentSettingsController::class, 'update'], $jsonAdmin);

$router->get('/api/admin/pricing', [JsonPricingController::class, 'index'], $jsonAdmin);
$router->post('/api/admin/pricing', [JsonPricingController::class, 'store'], $jsonAdmin);
$router->get('/api/admin/pricing/{id}', [JsonPricingController::class, 'show'], $jsonAdmin);
$router->post('/api/admin/pricing/{id}', [JsonPricingController::class, 'update'], $jsonAdmin);
$router->post('/api/admin/pricing/{id}/toggle', [JsonPricingController::class, 'toggle'], $jsonAdmin);
$router->post('/api/admin/pricing/{id}/delete', [JsonPricingController::class, 'destroy'], $jsonAdmin);

// Auth admin
$router->get('/admin/login', [AuthController::class, 'showLogin']);
$router->post('/admin/login', [AuthController::class, 'login']);
$router->post('/admin/logout', [AuthController::class, 'logout'], [AuthMiddleware::class, CsrfMiddleware::class]);

// Back-office (session requise)
$auth = [AuthMiddleware::class];
$authPost = [AuthMiddleware::class, CsrfMiddleware::class];
$adminPost = [AuthMiddleware::class, AdminRole::class, CsrfMiddleware::class];

$router->get('/admin', [DashboardController::class, 'index'], $auth);

$router->get('/admin/formations', [FormationsController::class, 'index'], $auth);
$router->get('/admin/formations/create', [FormationsController::class, 'create'], [AuthMiddleware::class, AdminRole::class]);
$router->post('/admin/formations', [FormationsController::class, 'store'], $adminPost);
$router->get('/admin/formations/{id}/edit', [FormationsController::class, 'edit'], [AuthMiddleware::class, AdminRole::class]);
$router->post('/admin/formations/{id}', [FormationsController::class, 'update'], $adminPost);
$router->post('/admin/formations/{id}/toggle', [FormationsController::class, 'toggle'], $adminPost);
$router->post('/admin/formations/{id}/delete', [FormationsController::class, 'destroy'], $adminPost);
$router->post('/admin/formations/{id}/archive', [FormationsController::class, 'archive'], $adminPost);
$router->post('/admin/formations/{id}/announce', [FormationsController::class, 'announce'], $adminPost);

$router->get('/admin/galeries', [GalleriesController::class, 'index'], $auth);
$router->get('/admin/galeries/create', [GalleriesController::class, 'create'], [AuthMiddleware::class, AdminRole::class]);
$router->post('/admin/galeries', [GalleriesController::class, 'store'], $adminPost);
$router->get('/admin/galeries/{id}/edit', [GalleriesController::class, 'edit'], [AuthMiddleware::class, AdminRole::class]);
$router->post('/admin/galeries/{id}/images', [GalleriesController::class, 'uploadImages'], $adminPost);
$router->post('/admin/galeries/{id}/images/{img}/delete', [GalleriesController::class, 'deleteImage'], $adminPost);
$router->post('/admin/galeries/{id}/images/{img}/up', [GalleriesController::class, 'moveImageUp'], $adminPost);
$router->post('/admin/galeries/{id}/images/{img}/down', [GalleriesController::class, 'moveImageDown'], $adminPost);
$router->post('/admin/galeries/{id}', [GalleriesController::class, 'update'], $adminPost);
$router->post('/admin/galeries/{id}/publish', [GalleriesController::class, 'publish'], $adminPost);
$router->post('/admin/galeries/{id}/delete', [GalleriesController::class, 'destroy'], $adminPost);

// Offres d'emploi + candidatures (réservé admin et super admin)
$adminGet = [AuthMiddleware::class, AdminRole::class];
$router->get('/admin/emplois', [JobOffersController::class, 'index'], $adminGet);
$router->get('/admin/emplois/create', [JobOffersController::class, 'create'], $adminGet);
$router->post('/admin/emplois', [JobOffersController::class, 'store'], $adminPost);
$router->post('/admin/emplois/reminders/run', [JobOffersController::class, 'runReminders'], $adminPost);
// Vue globale des candidatures + exports (routes fixes AVANT candidatures/{id})
$router->get('/admin/emplois/candidatures', [JobApplicationsController::class, 'indexAll'], $adminGet);
$router->get('/admin/emplois/candidatures/export', [JobApplicationsController::class, 'exportAll'], $adminGet);
$router->get('/admin/emplois/candidatures/pdf', [JobApplicationsController::class, 'exportAllPdf'], $adminGet);
$router->get('/admin/emplois/candidatures/{id}', [JobApplicationsController::class, 'show'], $adminGet);
$router->post('/admin/emplois/candidatures/{id}/status', [JobApplicationsController::class, 'updateStatus'], $adminPost);
$router->get('/admin/emplois/candidatures/{id}/cv', [JobApplicationsController::class, 'cvPage'], $adminGet);
$router->get('/admin/emplois/candidatures/{id}/cv/fichier', [JobApplicationsController::class, 'cv'], $adminGet);
$router->get('/admin/emplois/{id}/edit', [JobOffersController::class, 'edit'], $adminGet);
$router->post('/admin/emplois/{id}/images', [JobOffersController::class, 'uploadImages'], $adminPost);
$router->post('/admin/emplois/{id}/images/{img}/main', [JobOffersController::class, 'setMainImage'], $adminPost);
$router->post('/admin/emplois/{id}/images/{img}/delete', [JobOffersController::class, 'deleteImage'], $adminPost);
$router->post('/admin/emplois/{id}', [JobOffersController::class, 'update'], $adminPost);
$router->post('/admin/emplois/{id}/publish', [JobOffersController::class, 'publish'], $adminPost);
$router->post('/admin/emplois/{id}/archive', [JobOffersController::class, 'archive'], $adminPost);
$router->post('/admin/emplois/{id}/delete', [JobOffersController::class, 'destroy'], $adminPost);
$router->post('/admin/emplois/{id}/announce', [JobOffersController::class, 'announce'], $adminPost);
$router->get('/admin/emplois/{id}/candidatures', [JobApplicationsController::class, 'index'], $adminGet);
$router->get('/admin/emplois/{id}/candidatures/export', [JobApplicationsController::class, 'export'], $adminGet);
$router->get('/admin/emplois/{id}/candidatures/pdf', [JobApplicationsController::class, 'exportPdf'], $adminGet);

// Appels à incubation + projets incubés + dépôts (admin+)
$router->get('/admin/appels', [IncubationCallsController::class, 'index'], $adminGet);
$router->get('/admin/appels/create', [IncubationCallsController::class, 'create'], $adminGet);
$router->post('/admin/appels', [IncubationCallsController::class, 'store'], $adminPost);
$router->get('/admin/appels/{id}/edit', [IncubationCallsController::class, 'edit'], $adminGet);
$router->post('/admin/appels/{id}', [IncubationCallsController::class, 'update'], $adminPost);
$router->post('/admin/appels/{id}/publish', [IncubationCallsController::class, 'publish'], $adminPost);
$router->post('/admin/appels/{id}/archive', [IncubationCallsController::class, 'archive'], $adminPost);
$router->post('/admin/appels/{id}/delete', [IncubationCallsController::class, 'destroy'], $adminPost);

$router->get('/admin/projets', [ProjectsController::class, 'index'], $adminGet);
$router->get('/admin/projets/create', [ProjectsController::class, 'create'], $adminGet);
$router->post('/admin/projets', [ProjectsController::class, 'store'], $adminPost);
$router->get('/admin/projets/depots', [ProjectApplicationsController::class, 'indexAll'], $adminGet);
$router->get('/admin/projets/depots/export', [ProjectApplicationsController::class, 'exportAll'], $adminGet);
$router->get('/admin/projets/depots/pdf', [ProjectApplicationsController::class, 'exportAllPdf'], $adminGet);
$router->get('/admin/projets/depots/{id}', [ProjectApplicationsController::class, 'show'], $adminGet);
$router->post('/admin/projets/depots/{id}/status', [ProjectApplicationsController::class, 'updateStatus'], $adminPost);
$router->post('/admin/projets/depots/{id}/prepare', [ProjectApplicationsController::class, 'preparePublish'], $adminPost);
$router->post('/admin/projets/depots/{id}/delete', [ProjectApplicationsController::class, 'destroy'], $adminPost);
$router->get('/admin/projets/depots/{id}/fichier', [ProjectApplicationsController::class, 'fichierPage'], $adminGet);
$router->get('/admin/projets/depots/{id}/fichier/fichier', [ProjectApplicationsController::class, 'fichier'], $adminGet);
$router->get('/admin/projets/{id}/edit', [ProjectsController::class, 'edit'], $adminGet);
$router->post('/admin/projets/{id}/images', [ProjectsController::class, 'uploadImages'], $adminPost);
$router->post('/admin/projets/{id}/images/{img}/main', [ProjectsController::class, 'setMainImage'], $adminPost);
$router->post('/admin/projets/{id}/images/{img}/delete', [ProjectsController::class, 'deleteImage'], $adminPost);
$router->post('/admin/projets/{id}', [ProjectsController::class, 'update'], $adminPost);
$router->post('/admin/projets/{id}/publish', [ProjectsController::class, 'publish'], $adminPost);
$router->post('/admin/projets/{id}/archive', [ProjectsController::class, 'archive'], $adminPost);
$router->post('/admin/projets/{id}/delete', [ProjectsController::class, 'destroy'], $adminPost);
$router->post('/admin/projets/{id}/announce', [ProjectsController::class, 'announce'], $adminPost);

$router->get('/admin/archives', [ArchivesController::class, 'index'], $auth);
// Archives des offres d'emploi (routes fixes AVANT archives/{id})
$router->get('/admin/archives/emplois/{id}', [ArchivesController::class, 'showOffer'], $adminGet);
$router->get('/admin/archives/emplois/{id}/export', [ArchivesController::class, 'exportOffer'], $adminGet);
$router->get('/admin/archives/emplois/{id}/pdf', [ArchivesController::class, 'exportOfferPdf'], $adminGet);
$router->post('/admin/archives/emplois/{id}/restore', [ArchivesController::class, 'restoreOffer'], $adminPost);
$router->get('/admin/archives/projets/{id}', [ArchivesController::class, 'showProject'], $adminGet);
$router->get('/admin/archives/projets/{id}/export', [ArchivesController::class, 'exportProject'], $adminGet);
$router->get('/admin/archives/projets/{id}/pdf', [ArchivesController::class, 'exportProjectPdf'], $adminGet);
$router->post('/admin/archives/projets/{id}/restore', [ArchivesController::class, 'restoreProject'], $adminPost);
$router->post('/admin/archives/appels/{id}/restore', [ArchivesController::class, 'restoreCall'], $adminPost);
$router->get('/admin/archives/{id}', [ArchivesController::class, 'show'], $auth);
$router->post('/admin/archives/{id}/restore', [ArchivesController::class, 'restore'], $adminPost);

$router->get('/admin/inscriptions', [InscriptionsController::class, 'index'], $auth);
$router->get('/admin/inscriptions/export', [InscriptionsController::class, 'export'], [AuthMiddleware::class, AdminRole::class]);
$router->get('/admin/inscriptions/{id}', [InscriptionsController::class, 'show'], $auth);
$router->post('/admin/inscriptions/{id}/status', [InscriptionsController::class, 'updateStatus'], $authPost);
$router->post('/admin/inscriptions/{id}/validate-payment', [InscriptionsController::class, 'validatePayment'], $authPost);
$router->post('/admin/inscriptions/{id}/send-mail', [InscriptionsController::class, 'sendMail'], $authPost);
$router->get('/admin/inscriptions/{id}/proof', [InscriptionsController::class, 'proof'], $auth);
$router->get('/admin/inscriptions/{id}/receipt', [InscriptionsController::class, 'receipt'], $auth);

$router->get('/admin/temoignages', [TestimonialsController::class, 'index'], $auth);
$router->get('/admin/temoignages/create', [TestimonialsController::class, 'create'], $auth);
$router->post('/admin/temoignages', [TestimonialsController::class, 'store'], $authPost);
$router->get('/admin/temoignages/{id}', [TestimonialsController::class, 'show'], $auth);
$router->get('/admin/temoignages/{id}/edit', [TestimonialsController::class, 'edit'], $auth);
$router->post('/admin/temoignages/{id}', [TestimonialsController::class, 'update'], $authPost);
$router->post('/admin/temoignages/{id}/publish', [TestimonialsController::class, 'publish'], $authPost);
$router->post('/admin/temoignages/{id}/refuse', [TestimonialsController::class, 'refuse'], $authPost);
$router->post('/admin/temoignages/{id}/delete', [TestimonialsController::class, 'destroy'], $authPost);

$router->get('/admin/messages', [MessagesController::class, 'index'], $auth);
$router->post('/admin/messages/delete-batch', [MessagesController::class, 'deleteBatch'], $authPost);
$router->get('/admin/messages/{id}', [MessagesController::class, 'show'], $auth);
$router->post('/admin/messages/{id}/status', [MessagesController::class, 'updateStatus'], $authPost);
$router->post('/admin/messages/{id}/reply', [MessagesController::class, 'reply'], $adminPost);
$router->post('/admin/messages/{id}/preview-reply', [MessagesController::class, 'previewReply'], $adminPost);
$router->post('/admin/messages/{id}/delete', [MessagesController::class, 'destroy'], $authPost);

$router->get('/admin/automations', [AutomationsController::class, 'index'], [AuthMiddleware::class, AdminRole::class]);
$router->post('/admin/automations', [AutomationsController::class, 'update'], $adminPost);
$router->post('/admin/automations/test-mail', [AutomationsController::class, 'testMail'], $adminPost);
$router->post('/admin/automations/logs/purge-failed', [AutomationsController::class, 'purgeFailedLogs'], $adminPost);
$router->get('/admin/automations/preview/{template}', [AutomationsController::class, 'preview'], [AuthMiddleware::class, AdminRole::class]);
$router->get('/admin/automations/templates/{name}/edit', [AutomationsController::class, 'editTemplate'], [AuthMiddleware::class, AdminRole::class]);
$router->post('/admin/automations/templates/{name}', [AutomationsController::class, 'saveTemplate'], $adminPost);
$router->post('/admin/automations/templates/{name}/reset', [AutomationsController::class, 'resetTemplate'], $adminPost);

$router->get('/admin/users', [UsersController::class, 'index'], [AuthMiddleware::class, SuperAdminRole::class]);
$router->get('/admin/users/create', [UsersController::class, 'create'], [AuthMiddleware::class, SuperAdminRole::class]);
$router->post('/admin/users', [UsersController::class, 'store'], [AuthMiddleware::class, SuperAdminRole::class, CsrfMiddleware::class]);
$router->get('/admin/users/{id}/edit', [UsersController::class, 'edit'], [AuthMiddleware::class, SuperAdminRole::class]);
$router->post('/admin/users/{id}', [UsersController::class, 'update'], [AuthMiddleware::class, SuperAdminRole::class, CsrfMiddleware::class]);
$router->post('/admin/users/{id}/delete', [UsersController::class, 'destroy'], [AuthMiddleware::class, SuperAdminRole::class, CsrfMiddleware::class]);

$router->get('/admin/surveillance', [SurveillanceController::class, 'index'], [AuthMiddleware::class, SuperAdminRole::class]);

$router->get('/admin/settings', [SettingsController::class, 'index'], [AuthMiddleware::class, AdminRole::class]);
$router->post('/admin/settings', [SettingsController::class, 'update'], $adminPost);

// Racine -> admin
$router->get('/', [AuthController::class, 'root']);

try {
    $router->dispatch($request);
} catch (Throwable $e) {
    error_log($e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    if (Env::bool('APP_DEBUG')) {
        throw $e;
    }
    if ($isApi) {
        Response::json(['error' => 'Erreur interne du serveur'], 500);
    }
    Response::abort(500, 'Erreur interne du serveur');
}
