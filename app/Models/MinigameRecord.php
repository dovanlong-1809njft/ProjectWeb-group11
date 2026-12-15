<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MinigameRecord extends Model
{
    public const CREATED_AT = null;

    protected $table = 'minigame_records';

    protected $fillable = [
        'pet_id',
        'game_code',
        'best_score',
        'best_time_sec',
        'play_count',
    ];

    public function pet(): BelongsTo
    {
        return $this->belongsTo(UserPet::class, 'pet_id');
    }
}
