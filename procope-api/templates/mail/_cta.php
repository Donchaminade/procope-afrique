<?php
/**
 * Bouton CTA compatible clients mail.
 * Variables : $cta_url, $cta_label, $cta_bg (optionnel), $cta_color (optionnel)
 */
$cta_url = (string) ($cta_url ?? '');
$cta_label = (string) ($cta_label ?? 'Suivre mon inscription');
$cta_bg = (string) ($cta_bg ?? '#062a4d');
$cta_color = (string) ($cta_color ?? '#ffffff');
if ($cta_url === '') {
    return;
}
?>
<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:28px auto 8px;">
    <tr>
        <td align="center" style="border-radius:10px;background:<?= e($cta_bg) ?>;">
            <a href="<?= e($cta_url) ?>"
               style="display:inline-block;padding:14px 32px;font-size:16px;font-weight:bold;color:<?= e($cta_color) ?>;text-decoration:none;border-radius:10px;">
                <?= e($cta_label) ?>
            </a>
        </td>
    </tr>
</table>
<p style="margin:0 0 8px;font-size:12px;color:#5b6b7b;text-align:center;">
    Si le bouton ne s'affiche pas, ouvrez ce lien :<br>
    <a href="<?= e($cta_url) ?>" style="color:#062a4d;word-break:break-all;"><?= e($cta_url) ?></a>
</p>
