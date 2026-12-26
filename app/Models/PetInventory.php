<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\DB;

class PetInventory extends Model
{
    public const CREATED_AT = null;
    public const ITEM_CODES = ['food', 'grass', 'vitamin', 'ball'];

    public $incrementing = false;

    protected $table = 'pet_inventory';

    protected $fillable = [
        'pet_id',
        'item_code',
        'quantity',
    ];

    public function pet(): BelongsTo
    {
        return $this->belongsTo(UserPet::class, 'pet_id');
    }

    public static function ensureStarter(int $petId): void
    {
        $hasRows = self::where('pet_id', $petId)->exists();
        if (!$hasRows) {
            DB::table('pet_inventory')->insertOrIgnore([
                ['pet_id' => $petId, 'item_code' => 'food', 'quantity' => 5],
            ]);
        }
    }

    public static function getMapForPet(int $petId): array
    {
        self::ensureStarter($petId);
        $rows = self::where('pet_id', $petId)->pluck('quantity', 'item_code');

        $map = [];
        foreach (self::ITEM_CODES as $code) {
            $map[$code] = max(0, (int) ($rows[$code] ?? 0));
        }

        return $map;
    }

    public static function addItem(int $petId, string $itemCode, int $delta = 1): int
    {
        self::ensureStarter($petId);
        DB::statement(
            'INSERT INTO pet_inventory (pet_id, item_code, quantity) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)',
            [$petId, $itemCode, max(1, $delta)]
        );

        return (int) self::where('pet_id', $petId)
            ->where('item_code', $itemCode)
            ->value('quantity');
    }
}
