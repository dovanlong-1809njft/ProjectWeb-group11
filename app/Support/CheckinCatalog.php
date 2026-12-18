<?php

namespace App\Support;

final class CheckinCatalog
{
    // Danh sách quà Điểm danh Sự kiện 7 ngày (tổng 29 Kim cương + vật phẩm)
    public static function event7Rewards(): array
    {
        return [
            ['day' => 1, 'label' => '2 Kim cương + 50 Xu', 'icon' => 'diamond', 'diamonds' => 2, 'coins' => 50, 'items' => [], 'skin' => null, 'special' => false],
            ['day' => 2, 'label' => '3 Thức ăn + 2 KC', 'icon' => 'food', 'diamonds' => 2, 'coins' => 0, 'items' => ['food' => 3], 'skin' => null, 'special' => false],
            ['day' => 3, 'label' => '3 Kim cương + 80 Xu', 'icon' => 'coins', 'diamonds' => 3, 'coins' => 80, 'items' => [], 'skin' => null, 'special' => false],
            ['day' => 4, 'label' => '2 Cỏ tươi + 3 KC', 'icon' => 'grass', 'diamonds' => 3, 'coins' => 0, 'items' => ['grass' => 2], 'skin' => null, 'special' => false],
            ['day' => 5, 'label' => '4 Kim cương + 1 Vitamin', 'icon' => 'vitamin', 'diamonds' => 4, 'coins' => 0, 'items' => ['vitamin' => 1], 'skin' => null, 'special' => false],
            ['day' => 6, 'label' => '5 Kim cương + 1 Bóng', 'icon' => 'ball', 'diamonds' => 5, 'coins' => 0, 'items' => ['ball' => 1], 'skin' => null, 'special' => false],
            ['day' => 7, 'label' => 'Siêu Quà: 10 KC + 150 Xu + 3 Thức ăn + 2 Vitamin', 'icon' => 'giftbox', 'diamonds' => 10, 'coins' => 150, 'items' => ['food' => 3, 'vitamin' => 2], 'skin' => null, 'special' => true],
        ];
    }

    // Danh sách quà Điểm danh Tháng (30 ngày tích lũy, mốc đặc biệt Ngày 15 / 25 / 30)
    public static function month30Rewards(): array
    {
        $rewards = [];
        for ($day = 1; $day <= 30; $day++) {
            if ($day === 15) {
                $rewards[] = [
                    'day' => 15,
                    'label' => '8 KC + 3 Vitamin + 2 Bóng',
                    'shortLabel' => 'Quà Mốc 15',
                    'icon' => 'giftbox',
                    'diamonds' => 8,
                    'coins' => 0,
                    'items' => ['vitamin' => 3, 'ball' => 2],
                    'skin' => null,
                    'special' => true,
                ];
                continue;
            }
            if ($day === 25) {
                $rewards[] = [
                    'day' => 25,
                    'label' => '10 KC + Skin Corgi Hoàng Gia',
                    'shortLabel' => 'Skin Corgi',
                    'icon' => 'giftbox',
                    'diamonds' => 10,
                    'coins' => 0,
                    'items' => [],
                    'skin' => 'dog_royal',
                    'special' => true,
                ];
                continue;
            }
            if ($day === 30) {
                $rewards[] = [
                    'day' => 30,
                    'label' => '15 KC + Skin Bạch Hổ Hồng Hoang',
                    'shortLabel' => 'Skin Bạch Hổ',
                    'icon' => 'giftbox',
                    'diamonds' => 15,
                    'coins' => 0,
                    'items' => [],
                    'skin' => 'cat_white_tiger',
                    'special' => true,
                ];
                continue;
            }

            $mod = $day % 6;
            if ($mod === 1) {
                $rewards[] = ['day' => $day, 'label' => '1 Kim cương + 40 Xu', 'shortLabel' => '1 KC + 40 Xu', 'icon' => 'coins', 'diamonds' => 1, 'coins' => 40, 'items' => [], 'skin' => null, 'special' => false];
            } elseif ($mod === 2) {
                $rewards[] = ['day' => $day, 'label' => '2 Kim cương', 'shortLabel' => '2 Kim cương', 'icon' => 'diamond', 'diamonds' => 2, 'coins' => 0, 'items' => [], 'skin' => null, 'special' => false];
            } elseif ($mod === 3) {
                $rewards[] = ['day' => $day, 'label' => '1 Kim cương + 2 Thức ăn', 'shortLabel' => '1 KC + 2 Ăn', 'icon' => 'food', 'diamonds' => 1, 'coins' => 0, 'items' => ['food' => 2], 'skin' => null, 'special' => false];
            } elseif ($mod === 4) {
                $rewards[] = ['day' => $day, 'label' => '1 Kim cương + 1 Cỏ tươi', 'shortLabel' => '1 KC + Cỏ', 'icon' => 'grass', 'diamonds' => 1, 'coins' => 0, 'items' => ['grass' => 1], 'skin' => null, 'special' => false];
            } elseif ($mod === 5) {
                $rewards[] = ['day' => $day, 'label' => '2 Kim cương + 1 Vitamin', 'shortLabel' => '2 KC + Thuốc', 'icon' => 'vitamin', 'diamonds' => 2, 'coins' => 0, 'items' => ['vitamin' => 1], 'skin' => null, 'special' => false];
            } else {
                $rewards[] = ['day' => $day, 'label' => '3 Kim cương + 1 Bóng', 'shortLabel' => '3 KC + Bóng', 'icon' => 'ball', 'diamonds' => 3, 'coins' => 0, 'items' => ['ball' => 1], 'skin' => null, 'special' => false];
            }
        }
        return $rewards;
    }
}
