<?php

namespace App\Support;

final class DecorCatalog
{
    public const LANDSCAPES = [
        'meadow' => 0,
        'garden' => 40,
        'snowfield' => 60,
        'barn' => 80,
        'airport' => 100,
        'seaside' => 120,
    ];

    public const DECORS = [
        'flowers' => 45,
        'lantern' => 65,
    ];

    public static function landscapeCodes(): array
    {
        return array_keys(self::LANDSCAPES);
    }

    public static function decorCodes(): array
    {
        return array_keys(self::DECORS);
    }

    public static function getCost(string $itemType, string $itemCode): ?int
    {
        if ($itemType === 'landscape') {
            return self::LANDSCAPES[$itemCode] ?? null;
        }
        if ($itemType === 'decor') {
            return self::DECORS[$itemCode] ?? null;
        }
        return null;
    }
}
