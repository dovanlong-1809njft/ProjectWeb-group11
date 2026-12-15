<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;

class User extends Authenticatable
{
    public const UPDATED_AT = null;

    protected $table = 'users';

    protected $fillable = [
        'display_name',
        'email',
        'password_hash',
        'active_pet_type',
        'ui_theme',
    ];

    protected $hidden = [
        'password_hash',
    ];

    public function getAuthPasswordName(): string
    {
        return 'password_hash';
    }

    public function pets(): HasMany
    {
        return $this->hasMany(UserPet::class, 'user_id');
    }

    public function toAccountArray(): array
    {
        return [
            'id' => (int) $this->id,
            'displayName' => (string) $this->display_name,
            'email' => (string) $this->email,
            'petType' => $this->active_pet_type ? (string) $this->active_pet_type : null,
            'uiTheme' => (string) ($this->ui_theme ?: 'light'),
        ];
    }
}
