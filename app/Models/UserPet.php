<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class UserPet extends Model
{
    public const CREATED_AT = null;

    protected $table = 'user_pets';

    protected $fillable = [
        'user_id',
        'pet_type',
        'level',
        'xp',
        'xp_to_next',
        'health',
        'hunger',
        'mood',
        'coins',
        'last_feed_at',
        'game_day',
        'game_minutes',
        'time_mode',
        'sky_by_time',
        'landscape',
    ];

    protected function casts(): array
    {
        return [
            'sky_by_time' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function decors(): HasMany
    {
        return $this->hasMany(PetDecor::class, 'pet_id');
    }

    public function records(): HasMany
    {
        return $this->hasMany(MinigameRecord::class, 'pet_id');
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(ShopTransaction::class, 'pet_id');
    }

    public function toProgressArray(string $uiTheme = 'light'): array
    {
        $decorObjects = $this->decors()->pluck('decor_code')->values()->all();
        $records = $this->records()->get()->keyBy('game_code');

        return [
            'petType' => (string) $this->pet_type,
            'level' => (int) $this->level,
            'xp' => (int) $this->xp,
            'xpToNext' => (int) $this->xp_to_next,
            'health' => (int) $this->health,
            'hunger' => (int) $this->hunger,
            'mood' => (int) $this->mood,
            'coins' => (int) $this->coins,
            'lastFeedAt' => (int) $this->last_feed_at,
            'gameDay' => (int) $this->game_day,
            'gameMinutes' => (int) $this->game_minutes,
            'timeMode' => (string) $this->time_mode,
            'skyByTime' => (bool) $this->sky_by_time,
            'landscape' => (string) $this->landscape,
            'decorObjects' => $decorObjects,
            'runnerHighScore' => (int) ($records->get('runner')?->best_score ?? 0),
            'catcherHighScore' => (int) ($records->get('catcher')?->best_score ?? 0),
            'memoryBestTime' => (int) ($records->get('memory')?->best_time_sec ?? 0),
            'uiTheme' => $uiTheme === 'dark' ? 'dark' : 'light',
        ];
    }
}
