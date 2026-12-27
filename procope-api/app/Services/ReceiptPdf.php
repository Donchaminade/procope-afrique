<?php

namespace App\Services;

use App\Models\Formation;
use App\Models\Inscription;
use App\Models\InscriptionPaymentProof;

/**
 * Reçu de paiement officiel PROCOPE Afrique (PDF A4, générateur PHP pur).
 */
final class ReceiptPdf
{
    private const NAVY = [6, 42, 77];
    private const GOLD = [245, 166, 35];
    private const SLATE = [51, 65, 85];
    private const MUTED = [100, 116, 139];
    private const LINE = [226, 232, 240];
    private const PAPER = [248, 250, 252];

    public static function canIssue(array $inscription): bool
    {
        return (float) ($inscription['amount_received'] ?? 0) > 0;
    }

    public static function number(array $inscription): string
    {
        $year = date('Y');
        if (!empty($inscription['validated_at'])) {
            $ts = strtotime((string) $inscription['validated_at']);
            if ($ts) {
                $year = date('Y', $ts);
            }
        }
        return 'REC-' . $year . '-' . str_pad((string) (int) $inscription['id'], 6, '0', STR_PAD_LEFT);
    }

    public static function filename(array $inscription): string
    {
        $ref = preg_replace('/[^A-Za-z0-9\-]/', '', (string) ($inscription['uuid'] ?? '')) ?: (string) (int) $inscription['id'];
        return 'Recu-PROCOPE-' . $ref . '.pdf';
    }

    /**
     * @return list<array{filename:string, content:string, mime:string}>
     */
    public static function mailAttachments(array $inscription): array
    {
        $fresh = Inscription::find((int) ($inscription['id'] ?? 0)) ?: $inscription;
        if (!self::canIssue($fresh)) {
            return [];
        }
        try {
            return [[
                'filename' => self::filename($fresh),
                'content'  => self::render($fresh),
                'mime'     => 'application/pdf',
            ]];
        } catch (\Throwable $e) {
            error_log('ReceiptPdf: ' . $e->getMessage());
            return [];
        }
    }

    public static function render(array $inscription): string
    {
        $data = self::payload($inscription);
        $pdf = new SimplePdf('A4');
        $w = $pdf->pageWidth();
        $margin = 40.0;
        $contentW = $w - 2 * $margin;

        // En-tête marine
        $pdf->setFillRgb(self::NAVY);
        $pdf->rect(0, 0, $w, 92, 'F');
        $pdf->setFillRgb(self::GOLD);
        $pdf->rect(0, 92, $w, 5, 'F');

        $logo = dirname(__DIR__, 2) . '/public/assets/logo.png';
        $logoDrawn = $pdf->image($logo, $margin, 18, 56, 56);
        $textX = $margin + ($logoDrawn[0] > 0 ? $logoDrawn[0] + 14 : 0);

        $pdf->setFillRgb([255, 255, 255]);
        $pdf->setFont(true, 16);
        $pdf->text($textX, 38, 'PROCOPE AFRIQUE');
        $pdf->setFont(false, 9);
        $pdf->text($textX, 54, 'Centre incubateur — Lomé, Togo');
        $pdf->setFont(true, 11);
        $pdf->textRight($w - $margin, 38, 'REÇU DE PAIEMENT');
        $pdf->setFont(false, 10);
        $pdf->textRight($w - $margin, 54, $data['number']);

        $y = 118.0;
        $pdf->setFillRgb(self::NAVY);
        $pdf->setFont(true, 13);
        $pdf->text($margin, $y, 'Attestation de paiement');
        $y += 10;
        $pdf->setStrokeRgb(self::GOLD);
        $pdf->setLineWidth(1.4);
        $pdf->line($margin, $y, $margin + 86, $y);
        $y += 22;

        // Deux colonnes d'identité
        $colW = ($contentW - 16) / 2;
        $leftH = self::infoCard($pdf, $margin, $y, $colW, 'Participant', [
            ['Nom complet', $data['full_name']],
            ['Téléphone', $data['phone']],
            ['E-mail', $data['email']],
            ['Référence', $data['reference']],
        ]);
        $rightH = self::infoCard($pdf, $margin + $colW + 16, $y, $colW, 'Formation', [
            ['Intitulé', $data['formation']],
            ['Dates', $data['dates']],
            ['Lieu', $data['lieu']],
            ['Coût total', $data['prix_label']],
        ]);
        $y += max($leftH, $rightH) + 18;

        // Tableau financier
        $pdf->setFillRgb(self::NAVY);
        $pdf->setFont(true, 11);
        $pdf->text($margin, $y, 'Récapitulatif financier');
        $y += 12;

        $rows = [
            ['Montant de la tranche validée', $data['tranche_label']],
            ['Total déjà versé', $data['paid_label']],
            ['Reste à payer', $data['reste_label']],
            ['Statut', $data['statut_label']],
        ];
        $rowH = 22.0;
        $pdf->setFillRgb(self::NAVY);
        $pdf->rect($margin, $y, $contentW, $rowH, 'F');
        $pdf->setFillRgb([255, 255, 255]);
        $pdf->setFont(true, 9);
        $pdf->text($margin + 10, $y + 15, 'Libellé');
        $pdf->textRight($margin + $contentW - 10, $y + 15, 'Montant');
        $y += $rowH;

        foreach ($rows as $i => $row) {
            $pdf->setFillRgb($i % 2 === 0 ? self::PAPER : [255, 255, 255]);
            $pdf->rect($margin, $y, $contentW, $rowH, 'F');
            $pdf->setStrokeRgb(self::LINE);
            $pdf->setLineWidth(0.4);
            $pdf->line($margin, $y + $rowH, $margin + $contentW, $y + $rowH);
            $pdf->setFillRgb(self::SLATE);
            $pdf->setFont($i === 3, 10);
            $pdf->text($margin + 10, $y + 15, $row[0]);
            $pdf->setFillRgb($i === 2 && $data['reste'] > 0 ? [185, 28, 28] : self::NAVY);
            $pdf->setFont(true, 10);
            $pdf->textRight($margin + $contentW - 10, $y + 15, $row[1]);
            $y += $rowH;
        }
        $y += 18;

        if (count($data['history']) > 1) {
            $pdf->setFillRgb(self::NAVY);
            $pdf->setFont(true, 11);
            $pdf->text($margin, $y, 'Historique des tranches validées');
            $y += 12;
            $pdf->setFillRgb(self::NAVY);
            $pdf->rect($margin, $y, $contentW, $rowH, 'F');
            $pdf->setFillRgb([255, 255, 255]);
            $pdf->setFont(true, 9);
            $pdf->text($margin + 10, $y + 15, 'Tranche');
            $pdf->text($margin + 250, $y + 15, 'Date');
            $pdf->textRight($margin + $contentW - 10, $y + 15, 'Montant validé');
            $y += $rowH;
            foreach ($data['history'] as $i => $item) {
                $pdf->setFillRgb($i % 2 === 0 ? self::PAPER : [255, 255, 255]);
                $pdf->rect($margin, $y, $contentW, $rowH, 'F');
                $pdf->setFillRgb(self::SLATE);
                $pdf->setFont(false, 9);
                $pdf->text($margin + 10, $y + 15, $item['label']);
                $pdf->text($margin + 250, $y + 15, $item['date']);
                $pdf->setFont(true, 9);
                $pdf->textRight($margin + $contentW - 10, $y + 15, $item['amount']);
                $y += $rowH;
            }
            $y += 16;
        }

        // Encadré statut
        $pdf->setFillRgb($data['reste'] <= 0 ? [236, 253, 245] : [255, 247, 237]);
        $pdf->rect($margin, $y, $contentW, 36, 'F');
        $pdf->setFillRgb(self::NAVY);
        $pdf->setFont(true, 11);
        $pdf->text($margin + 12, $y + 22, $data['statut_label']);
        $y += 52;

        $pdf->setFillRgb(self::MUTED);
        $pdf->setFont(false, 8);
        $pdf->textWrap(
            $margin,
            $y,
            $contentW,
            'Ce document atteste des montants validés par PROCOPE Afrique pour l\'inscription indiquée. Conservez-le avec votre référence.',
            11
        );

        // Pied de page
        $pdf->setFillRgb(self::NAVY);
        $pdf->rect(0, $pdf->pageHeight() - 58, $w, 58, 'F');
        $pdf->setFillRgb(self::GOLD);
        $pdf->rect(0, $pdf->pageHeight() - 62, $w, 4, 'F');
        $pdf->setFillRgb([255, 255, 255]);
        $pdf->setFont(false, 8);
        $pdf->text($margin, $pdf->pageHeight() - 40, 'Émis le ' . $data['issued_at']);
        $pdf->text($margin, $pdf->pageHeight() - 28, 'Document généré automatiquement — fait foi de reçu de paiement');
        $pdf->text($margin, $pdf->pageHeight() - 16, 'PROCOPE Afrique  ·  Lomé, Togo  ·  +228 96 45 76 95  ·  procopeafrique@gmail.com');

        $out = $pdf->output();
        if (!str_starts_with($out, '%PDF-')) {
            throw new \RuntimeException('Génération PDF invalide.');
        }
        return $out;
    }

    public static function stream(array $inscription, string $disposition = 'attachment'): never
    {
        $binary = self::render($inscription);
        $filename = self::filename($inscription);
        header('Content-Type: application/pdf');
        header('Content-Length: ' . (string) strlen($binary));
        header('Content-Disposition: ' . $disposition . '; filename="' . $filename . '"');
        header('Cache-Control: private, no-store');
        header('X-Content-Type-Options: nosniff');
        echo $binary;
        exit;
    }

    /**
     * @return array<string, mixed>
     */
    public static function payload(array $inscription): array
    {
        $formation = Formation::find((int) $inscription['formation_id']) ?: [];
        $slots = Formation::slots((int) $inscription['formation_id']);
        $prix = (float) ($inscription['formation_prix'] ?? $formation['prix'] ?? 0);
        $paid = (float) ($inscription['amount_received'] ?? 0);
        $reste = max(0.0, $prix - $paid);
        $devise = (($inscription['formation_devise'] ?? $formation['devise'] ?? 'XOF') === 'XOF')
            ? 'F CFA'
            : (string) ($inscription['formation_devise'] ?? 'XOF');

        $history = self::validatedHistory($inscription, $devise);
        $tranche = $history ? (float) $history[count($history) - 1]['raw'] : $paid;

        $dates = [];
        foreach ($slots as $slot) {
            $start = strtotime((string) $slot['starts_at']);
            $end = strtotime((string) $slot['ends_at']);
            $label = trim((string) ($slot['label'] ?? ''));
            if ($label !== '') {
                $dates[] = $label;
                continue;
            }
            $when = $start ? date('d/m/Y', $start) : '';
            if ($start && $end && date('d/m/Y', $start) !== date('d/m/Y', $end)) {
                $when .= ' – ' . date('d/m/Y', $end);
            }
            if ($when !== '') {
                $dates[] = $when;
            }
        }

        return [
            'number'        => self::number($inscription),
            'full_name'     => (string) $inscription['full_name'],
            'phone'         => (string) ($inscription['phone'] ?: '—'),
            'email'         => (string) (($inscription['email'] ?? '') ?: '—'),
            'reference'     => (string) $inscription['uuid'],
            'formation'     => (string) ($inscription['formation_titre'] ?? $formation['titre'] ?? 'Formation PROCOPE'),
            'dates'         => $dates ? implode(' ; ', $dates) : 'À confirmer',
            'lieu'          => (string) (($formation['lieu'] ?? '') ?: 'Lomé, Togo'),
            'prix'          => $prix,
            'paid'          => $paid,
            'reste'         => $reste,
            'prix_label'    => self::money($prix, $devise),
            'paid_label'    => self::money($paid, $devise),
            'reste_label'   => self::money($reste, $devise),
            'tranche_label' => self::money($tranche, $devise),
            'statut_label'  => $reste <= 0.009 ? 'Payé intégralement' : 'Paiement partiel',
            'history'       => $history,
            'issued_at'     => date('d/m/Y à H\hi'),
        ];
    }

    /**
     * @param list<array{0:string,1:string}> $rows
     */
    private static function infoCard(SimplePdf $pdf, float $x, float $y, float $w, string $title, array $rows): float
    {
        $lineH = 16.0;
        $inner = 12.0;
        $pdf->setFont(false, 9);
        $heights = [];
        $bodyH = 28.0;
        foreach ($rows as $row) {
            $wrapped = $pdf->wrap($row[1], $w - 2 * $inner);
            $h = max($lineH, count($wrapped) * 12);
            $heights[] = $h;
            $bodyH += $h + 10;
        }
        $cardH = $bodyH + 8;
        $pdf->setFillRgb(self::PAPER);
        $pdf->rect($x, $y, $w, $cardH, 'F');
        $pdf->setFillRgb(self::GOLD);
        $pdf->rect($x, $y, 4, $cardH, 'F');
        $pdf->setFillRgb(self::NAVY);
        $pdf->setFont(true, 10);
        $pdf->text($x + $inner, $y + 18, $title);

        $cy = $y + 34;
        foreach ($rows as $i => $row) {
            $pdf->setFillRgb(self::MUTED);
            $pdf->setFont(false, 8);
            $pdf->text($x + $inner, $cy, $row[0]);
            $cy += 11;
            $pdf->setFillRgb(self::SLATE);
            $pdf->setFont(true, 9);
            $pdf->textWrap($x + $inner, $cy, $w - 2 * $inner, $row[1], 12);
            $cy += $heights[$i] + 4;
        }
        return $cardH;
    }

    /**
     * @return list<array{label:string, date:string, amount:string, raw:float}>
     */
    private static function validatedHistory(array $inscription, string $devise): array
    {
        $paid = (float) ($inscription['amount_received'] ?? 0);
        $complements = [];
        $complementSum = 0.0;
        try {
            foreach (InscriptionPaymentProof::forInscription((int) $inscription['id']) as $proof) {
                if (($proof['status'] ?? '') !== 'valide' || $proof['amount_validated'] === null) {
                    continue;
                }
                $amount = (float) $proof['amount_validated'];
                $complementSum += $amount;
                $complements[] = [
                    'label'  => 'Complément',
                    'date'   => self::fmtDate($proof['validated_at'] ?? $proof['created_at'] ?? null),
                    'amount' => self::money($amount, $devise),
                    'raw'    => $amount,
                ];
            }
        } catch (\Throwable) {
        }

        $history = [];
        $first = round($paid - $complementSum, 2);
        if ($first > 0) {
            $history[] = [
                'label'  => 'Premier dépôt',
                'date'   => self::fmtDate($inscription['validated_at'] ?? $inscription['created_at'] ?? null),
                'amount' => self::money($first, $devise),
                'raw'    => $first,
            ];
        }
        return array_merge($history, $complements);
    }

    private static function money(float $amount, string $devise): string
    {
        return number_format($amount, 0, ',', ' ') . ' ' . $devise;
    }

    private static function fmtDate(?string $value): string
    {
        if (!$value) {
            return '—';
        }
        $ts = strtotime($value);
        return $ts ? date('d/m/Y', $ts) : '—';
    }
}
