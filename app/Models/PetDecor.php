<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PetDecor extends Model
{
    public $timestamps = false;
    public $incrementing = false;

    protected $table = 'pet_decors';

    protected $fillable = [
        'pet_id',
        'decor_code',
    ];

    public function pet(): BelongsTo
    {
        return $this->belongsTo(UserPet::class, 'pet_id');
    }
}
