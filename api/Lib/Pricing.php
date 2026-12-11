<?php
declare(strict_types=1);

namespace App\Lib;

final class Pricing
{
    public static function estimate(int $usedBytes, int $classA, int $classB): array
    {
        $bytesPerGb = max(1, (int) Config::get('pricing.bytes_per_gb', 1_000_000_000));
        $storageRate = (float) Config::get('pricing.storage_per_gb_month', 0.015);
        $classARate = (float) Config::get('pricing.class_a_per_million', 4.50);
        $classBRate = (float) Config::get('pricing.class_b_per_million', 0.36);
        $freeStorage = (float) Config::get('pricing.free_storage_gb', 10);
        $freeA = (int) Config::get('pricing.free_class_a', 1_000_000);
        $freeB = (int) Config::get('pricing.free_class_b', 10_000_000);
        $egressRate = (float) Config::get('pricing.egress', 0);

        $usedGb = $usedBytes / $bytesPerGb;
        $billableStorage = max(0.0, $usedGb - $freeStorage);
        $billableA = max(0, $classA - $freeA);
        $billableB = max(0, $classB - $freeB);

        $storageGross = $usedGb * $storageRate;
        $storageNet = $billableStorage * $storageRate;
        $aGross = ($classA / 1_000_000) * $classARate;
        $aNet = ($billableA / 1_000_000) * $classARate;
        $bGross = ($classB / 1_000_000) * $classBRate;
        $bNet = ($billableB / 1_000_000) * $classBRate;

        $gross = $storageGross + $aGross + $bGross + $egressRate;
        $net = $storageNet + $aNet + $bNet + $egressRate;

        return [
            'storage_gb' => round($usedGb, 3),
            'class_a_ops' => $classA,
            'class_b_ops' => $classB,
            'billable' => [
                'storage_gb' => round($billableStorage, 3),
                'class_a_ops' => $billableA,
                'class_b_ops' => $billableB,
            ],
            'costs' => [
                'storage_usd' => round($storageNet, 4),
                'class_a_usd' => round($aNet, 4),
                'class_b_usd' => round($bNet, 4),
                'egress_usd' => round($egressRate, 4),
                'gross_usd' => round($gross, 4),
                'net_usd' => round($net, 4),
                'total_usd' => round($net, 4),
                'free_tier_savings_usd' => round(max(0, $gross - $net), 4),
            ],
            'pricing' => [
                'bytes_per_gb' => $bytesPerGb,
                'storage_per_gb_month' => $storageRate,
                'class_a_per_million' => $classARate,
                'class_b_per_million' => $classBRate,
                'free_storage_gb' => $freeStorage,
                'free_class_a' => $freeA,
                'free_class_b' => $freeB,
                'egress' => $egressRate,
            ],
            'formulas' => [
                'GB usados = bytes / 1.000.000.000',
                'Storage = max(0, GB usados - 10) x $' . number_format($storageRate, 4) . '/GB-mes',
                'Clase A = max(0, operaciones A - 1.000.000) / 1.000.000 x $' . number_format($classARate, 2),
                'Clase B = max(0, operaciones B - 10.000.000) / 1.000.000 x $' . number_format($classBRate, 2),
                'Egress = $0',
            ],
            'notes' => [
                'Estimación mensual con precios de R2 Standard (diciembre 2026).',
                'Cloudflare indica $0.0185/GB-mes para suscripciones nuevas desde el 1 de enero de 2027.',
                'No se incluye el redondeo de facturación de Cloudflare.',
                'Las operaciones se registran cuando PHP emite la petición; las descargas automáticas de miniaturas no se contabilizan.',
            ],
        ];
    }
}
