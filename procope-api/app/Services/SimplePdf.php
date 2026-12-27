<?php

namespace App\Services;

/**
 * Générateur PDF 1.4 autonome (aucune extension hors zlib/GD, aucun binaire).
 * Polices standard Helvetica + encodage Windows-1252 (accents français).
 * Images JPEG embarquées en DCTDecode ; PNG/GIF convertis via GD si présent.
 */
final class SimplePdf
{
    public const A4_WIDTH = 595.28;
    public const A4_HEIGHT = 841.89;
    public const A5_WIDTH = 419.53;
    public const A5_HEIGHT = 595.28;

    private float $pageWidth;
    private float $pageHeight;
    /** @var list<array{content:string, images:list<int>}> */
    private array $pages = [];
    private int $pageIndex = -1;
    private string $font = 'F1';
    private float $fontSize = 11.0;
    /** @var array{0:float,1:float,2:float} */
    private array $fill = [0, 0, 0];
    /** @var array{0:float,1:float,2:float} */
    private array $stroke = [0, 0, 0];
    private float $lineWidth = 0.6;
    /** @var list<array{data:string,w:int,h:int}> */
    private array $images = [];

    /** Largeurs Helvetica (unités 1/1000) pour les octets 32–255 Windows-1252. */
    private const W_REG = [
        278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,
        556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,
        1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,
        667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,
        333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,
        556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350,
        556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,
        350,222,222,333,333,350,556,1000,333,1000,500,333,944,350,500,667,
        278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,
        400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,
        667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,
        722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,
        556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,
        556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500,
    ];

    private const W_BOLD = [
        278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,
        556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,
        975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,
        667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,
        333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,
        611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,
        556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,
        350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,
        278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,
        400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,
        722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,
        722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,
        556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,
        611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556,
    ];

    public function __construct(string $format = 'A4')
    {
        if (strtoupper($format) === 'A5') {
            $this->pageWidth = self::A5_WIDTH;
            $this->pageHeight = self::A5_HEIGHT;
        } else {
            $this->pageWidth = self::A4_WIDTH;
            $this->pageHeight = self::A4_HEIGHT;
        }
        $this->addPage();
    }

    public function pageWidth(): float
    {
        return $this->pageWidth;
    }

    public function pageHeight(): float
    {
        return $this->pageHeight;
    }

    public function addPage(): void
    {
        $this->pages[] = ['content' => '', 'images' => []];
        $this->pageIndex = count($this->pages) - 1;
    }

    public function setFont(bool $bold, float $size): void
    {
        $this->font = $bold ? 'F2' : 'F1';
        $this->fontSize = $size;
    }

    /** @param array{0:int,1:int,2:int} $rgb 0–255 */
    public function setFillRgb(array $rgb): void
    {
        $this->fill = [$rgb[0] / 255, $rgb[1] / 255, $rgb[2] / 255];
    }

    /** @param array{0:int,1:int,2:int} $rgb 0–255 */
    public function setStrokeRgb(array $rgb): void
    {
        $this->stroke = [$rgb[0] / 255, $rgb[1] / 255, $rgb[2] / 255];
    }

    public function setLineWidth(float $w): void
    {
        $this->lineWidth = $w;
    }

    public function rect(float $x, float $yTop, float $w, float $h, string $style = 'F'): void
    {
        $y = $this->pageHeight - $yTop - $h;
        $op = $style === 'S' ? 'S' : ($style === 'B' ? 'B' : 'f');
        $this->paint($style !== 'S', $style !== 'F');
        $this->out(sprintf('%.2F %.2F %.2F %.2F re %s', $x, $y, $w, $h, $op));
    }

    public function line(float $x1, float $y1Top, float $x2, float $y2Top): void
    {
        $this->paint(false, true);
        $y1 = $this->pageHeight - $y1Top;
        $y2 = $this->pageHeight - $y2Top;
        $this->out(sprintf('%.2F %.2F m %.2F %.2F l S', $x1, $y1, $x2, $y2));
    }

    public function text(float $x, float $yTop, string $utf8): void
    {
        $this->paintText();
        $baseline = $this->pageHeight - $yTop;
        $this->out(sprintf(
            'BT /%s %.2F Tf %.2F %.2F Td (%s) Tj ET',
            $this->font,
            $this->fontSize,
            $x,
            $baseline,
            $this->escape($this->toWinAnsi($utf8))
        ));
    }

    public function textRight(float $right, float $yTop, string $utf8): void
    {
        $this->text($right - $this->textWidth($utf8), $yTop, $utf8);
    }

    public function textCenter(float $cx, float $yTop, string $utf8): void
    {
        $this->text($cx - $this->textWidth($utf8) / 2, $yTop, $utf8);
    }

    /**
     * Écrit un paragraphe et retourne la hauteur consommée.
     */
    public function textWrap(float $x, float $yTop, float $maxWidth, string $utf8, float $lineHeight): float
    {
        $lines = $this->wrap($utf8, $maxWidth);
        $y = $yTop;
        foreach ($lines as $line) {
            $this->text($x, $y, $line);
            $y += $lineHeight;
        }
        return max($lineHeight, count($lines) * $lineHeight);
    }

    public function textWidth(string $utf8): float
    {
        $raw = $this->toWinAnsi($utf8);
        $table = $this->font === 'F2' ? self::W_BOLD : self::W_REG;
        $w = 0;
        $len = strlen($raw);
        for ($i = 0; $i < $len; $i++) {
            $code = ord($raw[$i]);
            $idx = $code - 32;
            $w += ($idx >= 0 && $idx < count($table)) ? $table[$idx] : 500;
        }
        return $w * $this->fontSize / 1000;
    }

    /** @return list<string> */
    public function wrap(string $utf8, float $maxWidth): array
    {
        $utf8 = trim(preg_replace('/\s+/u', ' ', $utf8) ?? $utf8);
        if ($utf8 === '') {
            return [''];
        }
        $words = preg_split('/ /u', $utf8) ?: [$utf8];
        $lines = [];
        $current = '';
        foreach ($words as $word) {
            $trial = $current === '' ? $word : $current . ' ' . $word;
            if ($this->textWidth($trial) <= $maxWidth) {
                $current = $trial;
                continue;
            }
            if ($current !== '') {
                $lines[] = $current;
            }
            if ($this->textWidth($word) <= $maxWidth) {
                $current = $word;
                continue;
            }
            $chunk = '';
            $chars = preg_split('//u', $word, -1, PREG_SPLIT_NO_EMPTY) ?: [];
            foreach ($chars as $ch) {
                if ($this->textWidth($chunk . $ch) <= $maxWidth) {
                    $chunk .= $ch;
                } else {
                    if ($chunk !== '') {
                        $lines[] = $chunk;
                    }
                    $chunk = $ch;
                }
            }
            $current = $chunk;
        }
        if ($current !== '') {
            $lines[] = $current;
        }
        return $lines ?: [''];
    }

    /**
     * Dessine une image (JPEG, ou PNG/GIF converti). $yTop = haut de l'image.
     * Retourne [largeur, hauteur] réellement dessinées.
     *
     * @return array{0:float,1:float}
     */
    public function image(string $path, float $x, float $yTop, float $maxW, float $maxH): array
    {
        $jpeg = $this->toJpeg($path);
        if ($jpeg === null) {
            return [0.0, 0.0];
        }
        $this->images[] = $jpeg;
        $id = count($this->images);
        $this->pages[$this->pageIndex]['images'][] = $id;

        $scale = min($maxW / $jpeg['w'], $maxH / $jpeg['h'], 1.0);
        $w = $jpeg['w'] * $scale;
        $h = $jpeg['h'] * $scale;
        $y = $this->pageHeight - $yTop - $h;
        $this->out(sprintf('q %.2F 0 0 %.2F %.2F %.2F cm /Im%d Do Q', $w, $h, $x, $y, $id));
        return [$w, $h];
    }

    public function output(): string
    {
        $objects = [];
        $objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';

        $font1 = 3;
        $font2 = 4;
        $objects[$font1] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
        $objects[$font2] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';

        $next = 5;
        $imageObj = [];
        foreach ($this->images as $i => $img) {
            $n = $next++;
            $imageObj[$i + 1] = $n;
            $objects[$n] = '<< /Type /XObject /Subtype /Image /Width ' . $img['w']
                . ' /Height ' . $img['h']
                . ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '
                . strlen($img['data']) . " >>\nstream\n" . $img['data'] . "\nendstream";
        }

        $kids = [];
        foreach ($this->pages as $page) {
            $contentId = $next++;
            $pageId = $next++;
            $stream = $page['content'];
            $objects[$contentId] = '<< /Length ' . strlen($stream) . " >>\nstream\n" . $stream . "endstream";

            $xobjects = '';
            if ($page['images']) {
                $parts = [];
                foreach (array_unique($page['images']) as $imgId) {
                    $parts[] = '/Im' . $imgId . ' ' . $imageObj[$imgId] . ' 0 R';
                }
                $xobjects = ' /XObject << ' . implode(' ', $parts) . ' >>';
            }
            $objects[$pageId] = sprintf(
                '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 %.2F %.2F] /Resources << /Font << /F1 %d 0 R /F2 %d 0 R >>%s >> /Contents %d 0 R >>',
                $this->pageWidth,
                $this->pageHeight,
                $font1,
                $font2,
                $xobjects,
                $contentId
            );
            $kids[] = $pageId . ' 0 R';
        }

        $objects[2] = '<< /Type /Pages /Kids [' . implode(' ', $kids) . '] /Count ' . count($kids) . ' >>';
        ksort($objects);

        $pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
        $offsets = [0];
        $max = max(array_keys($objects));
        for ($i = 1; $i <= $max; $i++) {
            $offsets[$i] = strlen($pdf);
            $pdf .= $i . " 0 obj\n" . $objects[$i] . "\nendobj\n";
        }
        $xref = strlen($pdf);
        $pdf .= "xref\n0 " . ($max + 1) . "\n";
        $pdf .= "0000000000 65535 f \n";
        for ($i = 1; $i <= $max; $i++) {
            $pdf .= sprintf("%010d 00000 n \n", $offsets[$i]);
        }
        $pdf .= "trailer\n<< /Size " . ($max + 1) . " /Root 1 0 R >>\nstartxref\n$xref\n%%EOF\n";
        return $pdf;
    }

    private function out(string $op): void
    {
        $this->pages[$this->pageIndex]['content'] .= $op . "\n";
    }

    private function paint(bool $fill, bool $stroke): void
    {
        if ($fill) {
            $this->out(sprintf('%.3F %.3F %.3F rg', $this->fill[0], $this->fill[1], $this->fill[2]));
        }
        if ($stroke) {
            $this->out(sprintf('%.3F %.3F %.3F RG %.2F w', $this->stroke[0], $this->stroke[1], $this->stroke[2], $this->lineWidth));
        }
    }

    private function paintText(): void
    {
        $this->out(sprintf('%.3F %.3F %.3F rg', $this->fill[0], $this->fill[1], $this->fill[2]));
    }

    private function escape(string $raw): string
    {
        return str_replace(['\\', '(', ')', "\r"], ['\\\\', '\\(', '\\)', ''], $raw);
    }

    private function toWinAnsi(string $utf8): string
    {
        $converted = @iconv('UTF-8', 'Windows-1252//TRANSLIT//IGNORE', $utf8);
        if ($converted === false) {
            $converted = mb_convert_encoding($utf8, 'Windows-1252', 'UTF-8');
        }
        return str_replace(["\r", "\n"], ' ', (string) $converted);
    }

    /** @return array{data:string,w:int,h:int}|null */
    private function toJpeg(string $path): ?array
    {
        if (!is_file($path)) {
            return null;
        }
        $info = @getimagesize($path);
        if (!$info) {
            return null;
        }
        if ($info[2] === IMAGETYPE_JPEG) {
            $data = (string) file_get_contents($path);
            return ['data' => $data, 'w' => (int) $info[0], 'h' => (int) $info[1]];
        }
        if (!function_exists('imagecreatefromstring') || !function_exists('imagejpeg')) {
            return null;
        }
        $src = @imagecreatefromstring((string) file_get_contents($path));
        if ($src === false) {
            return null;
        }
        $w = imagesx($src);
        $h = imagesy($src);
        $canvas = imagecreatetruecolor($w, $h);
        if ($canvas === false) {
            imagedestroy($src);
            return null;
        }
        $white = imagecolorallocate($canvas, 255, 255, 255);
        imagefilledrectangle($canvas, 0, 0, $w, $h, $white);
        imagecopy($canvas, $src, 0, 0, 0, 0, $w, $h);
        ob_start();
        imagejpeg($canvas, null, 90);
        $data = (string) ob_get_clean();
        imagedestroy($src);
        imagedestroy($canvas);
        if ($data === '') {
            return null;
        }
        return ['data' => $data, 'w' => $w, 'h' => $h];
    }
}
