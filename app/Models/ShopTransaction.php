<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ShopTransaction extends Model
{
    public const UPDATED_AT = null;

    protected $table = 'shop_transactions';

    protected $fillable = [
        'pet_id',
        'item_code',
        'cost_coins',
    ];

    public function pet(): BelongsTo
    {
        return $this->belongsTo(UserPet::class, 'pet_id');
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(ShopItem::class, 'item_code', 'item_code');
    }
}
