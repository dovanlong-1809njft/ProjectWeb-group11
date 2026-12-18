<?php

namespace App\Support;

final class DecorCatalog
{
    // Định giá Phong cảnh theo đơn vị Kim cương
    public const LANDSCAPES = [
        'meadow' => 0,
        'garden' => 10,
        'snowfield' => 14,
        'barn' => 18,
        'sakura' => 20,
        'airport' => 22,
        'autumn' => 25,
        'seaside' => 28,
        'treehouse' => 35,
    ];

    // Định giá Đồ trang trí theo đơn vị Kim cương
    public const DECORS = [
        'flowers' => 8,
        'mushroom' => 10,
        'windmill' => 12,
        'lantern' => 14,
        'birdhouse' => 16,
    ];

    // Danh mục Trang phục (Skin 3D) theo từng loài thú
    public const SKINS = [
        'cat_white_tiger' => [
            'petType' => 'cat',
            'name' => 'Bạch Hổ Hồng Hoang',
            'cost' => 45,
        ],
        'cow_golden' => [
            'petType' => 'cow',
            'name' => 'Bò Hoàng Kim',
            'cost' => 35,
        ],
        'dog_royal' => [
            'petType' => 'dog',
            'name' => 'Corgi Hoàng Gia',
            'cost' => 35,
        ],
    ];

    public static function landscapeCodes(): array
    {
        return array_keys(self::LANDSCAPES);
    }

    public static function decorCodes(): array
    {
        return array_keys(self::DECORS);
    }

    public static function skinCodes(): array
    {
        return array_keys(self::SKINS);
    }

    public static function getSkin(string $skinCode): ?array
    {
        return self::SKINS[$skinCode] ?? null;
    }

    public static function getCost(string $itemType, string $itemCode): ?int
    {
        if ($itemType === 'landscape') {
            return self::LANDSCAPES[$itemCode] ?? null;
        }
        if ($itemType === 'decor') {
            return self::DECORS[$itemCode] ?? null;
        }
        if ($itemType === 'skin') {
            return self::SKINS[$itemCode]['cost'] ?? null;
        }
        return null;
    }
}
