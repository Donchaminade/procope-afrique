<?php
/**
 * Relance automatique de solde (paiement partiel).
 * Variables : $inscription, $formation, $amount_received, $reste, $complement_url, $slots
 */
$fmt = static fn (float $n): string => number_format($n, 0, ',', ' ') . ' F CFA';
$contact = $formation['contact_phone'] ?? '+228 96 45 76 95';
$waNumber = preg_replace('/\D/', '', $contact);
ob_start();
?>
<h2 style="margin:0 0 16px;color:#7c3aed;">Rappel — solde à régler</h2>
<p>Bonjour <?= e($inscription['full_name']) ?>,</p>
<p>Votre inscription à la formation <strong><?= e($formation['titre'] ?? '') ?></strong>
    n'est pas encore soldée.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:16px 0;">
    <tr><td style="padding:4px 0;"><strong>Montant déjà payé :</strong> <?= $fmt((float) $amount_received) ?></td></tr>
    <tr><td style="padding:4px 0;"><strong>Frais de participation :</strong> <?= $fmt((float) ($formation['prix'] ?? 0)) ?></td></tr>
    <tr><td style="padding:4px 0;color:#b42318;"><strong>Reste à payer :</strong> <?= $fmt((float) $reste) ?></td></tr>
</table>
<?php if (!empty($complement_url)): ?>
<p>Pour déposer votre preuve de complément (Mobile Money TMoney / Flooz ou Ecobank), utilisez ce lien sécurisé :</p>
<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:24px auto;">
    <tr><td align="center" style="border-radius:10px;background:#f5a623;">
        <a href="<?= e((string) $complement_url) ?>" style="display:inline-block;padding:14px 32px;font-size:16px;font-weight:bold;color:#062a4d;text-decoration:none;border-radius:10px;">
            Déposer ma preuve de complément
        </a>
    </td></tr>
</table>
<p style="font-size:13px;color:#64748b;">Si le bouton ne s'affiche pas, copiez ce lien :<br>
    <a href="<?= e((string) $complement_url) ?>" style="color:#06A3DA;"><?= e((string) $complement_url) ?></a></p>
<?php endif; ?>
<p>Vous pouvez aussi nous écrire sur WhatsApp au
    <a href="https://wa.me/<?= e($waNumber) ?>" style="color:#06A3DA;"><?= e($contact) ?></a>.</p>
<p>L'équipe <strong>PROCOPE Afrique</strong></p>
<?php
$body_html = ob_get_clean();
require __DIR__ . '/_base.php';
