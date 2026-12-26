<?php

namespace App\Models;

use App\Support\DecorCatalog;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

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
        'diamonds',
        'last_feed_at',
        'game_day',
        'game_minutes',
        'time_mode',
        'sky_by_time',
        'landscape',
        'equipped_skin',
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

    public function inventory(): HasMany
    {
        return $this->hasMany(PetInventory::class, 'pet_id');
    }

    // Tìm hoặc khởi tạo hồ sơ thú an toàn (tránh lỗi trùng khóa UNIQUE khi nhiều request cùng lúc)
    public static function findOrInit(int $userId, string $petType, bool $forUpdate = false): self
    {
        DB::table('user_pets')->insertOrIgnore([
            'user_id' => $userId,
            'pet_type' => $petType,
        ]);

        $query = self::where('user_id', $userId)->where('pet_type', $petType);
        if ($forUpdate) {
            $query->lockForUpdate();
        }

        return $query->firstOrFail();
    }

    public function toProgressArray(string $uiTheme = 'light', ?User $owner = null): array
    {
        $owner ??= $this->user;
        $decorObjects = $this->decors()->pluck('decor_code')->values()->all();
        $records = $this->records()->get()->keyBy('game_code');

        if ($owner && $owner->isAdmin()) {
            $unlockedLandscapes = DecorCatalog::landscapeCodes();
            $unlockedDecors = DecorCatalog::decorCodes();
            $unlockedSkins = DecorCatalog::skinCodes();
        } else {
            $unlocks = UserUnlock::where('user_id', $this->user_id)->get();
            $unlockedLandscapes = array_values(array_unique([
                'meadow',
                ...$unlocks->where('item_type', 'landscape')->pluck('item_code')->all(),
            ]));
            $unlockedDecors = array_values(array_unique(
                $unlocks->where('item_type', 'decor')->pluck('item_code')->all()
            ));
            $unlockedSkins = array_values(array_unique(
                $unlocks->where('item_type', 'skin')->pluck('item_code')->all()
            ));
        }

        $equippedSkin = null;
        if ($this->equipped_skin) {
            $skinCode = (string) $this->equipped_skin;
            $skinMeta = DecorCatalog::getSkin($skinCode);
            if (
                $skinMeta
                && $skinMeta['petType'] === (string) $this->pet_type
                && in_array($skinCode, $unlockedSkins, true)
            ) {
                $equippedSkin = $skinCode;
            }
        }

        return [
            'petType' => (string) $this->pet_type,
            'level' => (int) $this->level,
            'xp' => (int) $this->xp,
            'xpToNext' => (int) $this->xp_to_next,
            'health' => (int) $this->health,
            'hunger' => (int) $this->hunger,
            'mood' => (int) $this->mood,
            'coins' => (int) $this->coins,
            'diamonds' => (int) ($this->diamonds ?? 0),
            'lastFeedAt' => (int) $this->last_feed_at,
            'gameDay' => (int) $this->game_day,
            'gameMinutes' => (int) $this->game_minutes,
            'timeMode' => ($owner && !$owner->isAdmin()) ? 'auto' : (string) $this->time_mode,
            'skyByTime' => true,
            'landscape' => (string) $this->landscape,
            'equippedSkin' => $equippedSkin,
            'decorObjects' => $decorObjects,
            'unlockedLandscapes' => $unlockedLandscapes,
            'unlockedDecors' => $unlockedDecors,
            'unlockedSkins' => $unlockedSkins,
            'inventory' => PetInventory::getMapForPet((int) $this->id),
            'runnerHighScore' => (int) ($records->get('runner')?->best_score ?? 0),
            'catcherHighScore' => (int) ($records->get('catcher')?->best_score ?? 0),
            'flappyHighScore' => (int) ($records->get('flappy')?->best_score ?? 0),
            'memoryBestTime' => (int) ($records->get('memory')?->best_time_sec ?? 0),
            'uiTheme' => $uiTheme === 'dark' ? 'dark' : 'light',
        ];
    }
}
