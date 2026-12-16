<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\UserPet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class AdminController extends Controller
{
    private const VALID_PETS = ['cow', 'dog', 'cat'];
    private const VALID_TIME_MODES = ['auto', 'day', 'sunset', 'night'];

    public function setTime(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = Auth::user();
        $petType = (string) $request->input('petType', $user->active_pet_type ?: 'cow');
        if (!in_array($petType, self::VALID_PETS, true)) {
            return response()->json(['ok' => false, 'message' => 'Loài thú cưng không hợp lệ.'], 400);
        }

        $timeMode = $request->input('timeMode');
        $gameMinutes = $request->input('gameMinutes');
        $gameDay = $request->input('gameDay');

        $progress = DB::transaction(function () use ($user, $petType, $timeMode, $gameMinutes, $gameDay) {
            $pet = UserPet::firstOrCreate(['user_id' => $user->id, 'pet_type' => $petType]);
            $pet->refresh();

            if (is_string($timeMode) && in_array($timeMode, self::VALID_TIME_MODES, true)) {
                $pet->time_mode = $timeMode;
            }
            if ($gameMinutes !== null && is_numeric($gameMinutes)) {
                $pet->game_minutes = max(0, min(1439, (int) $gameMinutes));
            }
            if ($gameDay !== null && is_numeric($gameDay)) {
                $pet->game_day = max(1, min(1000000, (int) $gameDay));
            }
            $pet->save();

            return $pet->fresh()->toProgressArray((string) $user->ui_theme, $user);
        });

        return response()->json(['ok' => true, 'progress' => $progress]);
    }

    public function grant(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = Auth::user();
        $petType = (string) $request->input('petType', $user->active_pet_type ?: 'cow');
        if (!in_array($petType, self::VALID_PETS, true)) {
            return response()->json(['ok' => false, 'message' => 'Loài thú cưng không hợp lệ.'], 400);
        }

        $addCoins = max(0, min(10000, (int) $request->input('coins', 0)));
        $addXp = max(0, min(50000, (int) $request->input('xp', 0)));
        $resetStats = (bool) $request->boolean('resetStats', false);

        $progress = DB::transaction(function () use ($user, $petType, $addCoins, $addXp, $resetStats) {
            $pet = UserPet::firstOrCreate(['user_id' => $user->id, 'pet_type' => $petType]);
            $pet = UserPet::where('id', $pet->id)->lockForUpdate()->first();

            $coins = (int) $pet->coins + $addCoins;
            $level = (int) $pet->level;
            $xp = (int) $pet->xp + $addXp;
            $xpToNext = (int) $pet->xp_to_next;

            while ($xp >= $xpToNext) {
                $xp -= $xpToNext;
                $level += 1;
                $xpToNext = (int) round($xpToNext * 1.35);
                $coins += 50;
            }

            $pet->coins = $coins;
            $pet->level = $level;
            $pet->xp = $xp;
            $pet->xp_to_next = $xpToNext;

            if ($resetStats) {
                $pet->health = 100;
                $pet->hunger = 95;
                $pet->mood = 100;
                $pet->last_feed_at = 0;
            }

            $pet->save();

            return $pet->fresh()->toProgressArray((string) $user->ui_theme, $user);
        });

        return response()->json(['ok' => true, 'progress' => $progress]);
    }

    public function users(): JsonResponse
    {
        $rows = User::orderBy('id')
            ->get(['id', 'display_name', 'email', 'role', 'active_pet_type', 'created_at'])
            ->map(static fn (User $u) => [
                'id' => (int) $u->id,
                'displayName' => (string) $u->display_name,
                'email' => (string) $u->email,
                'role' => $u->isAdmin() ? 'admin' : 'user',
                'petType' => $u->active_pet_type ? (string) $u->active_pet_type : null,
                'createdAt' => (string) $u->created_at,
            ]);

        return response()->json(['ok' => true, 'users' => $rows]);
    }
}
