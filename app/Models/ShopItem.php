<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ShopItem extends Model
{
    public $timestamps = false;
    public $incrementing = false;

    protected $table = 'shop_items';
    protected $primaryKey = 'item_code';
    protected $keyType = 'string';

    protected $fillable = [
        'item_code',
        'name',
        'cost_coins',
        'hunger_delta',
        'health_delta',
        'mood_delta',
        'xp_gain',
    ];

    public function transactions(): HasMany
    {
        return $this->hasMany(ShopTransaction::class, 'item_code', 'item_code');
    }
}
