<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserUnlock extends Model
{
    public const UPDATED_AT = null;

    protected $table = 'user_unlocks';

    protected $fillable = [
        'user_id',
        'item_type',
        'item_code',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public static function hasUnlock(int $userId, string $itemType, string $itemCode): bool
    {
        if ($itemType === 'landscape' && $itemCode === 'meadow') {
            return true;
        }

        return self::where('user_id', $userId)
            ->where('item_type', $itemType)
            ->where('item_code', $itemCode)
            ->exists();
    }
}
