<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MinigameRecord;
use App\Models\PetDecor;
use App\Models\User;
use App\Models\UserPet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class PetController extends Controller
{
    private const VALID_PETS = ['cow', 'dog', 'cat'];
    private const VALID_TIME_MODES = ['auto', 'day', 'sunset', 'night'];
    private const VALID_LANDSCAPES = ['meadow', 'garden', 'snowfield', 'barn', 'airport', 'seaside'];
    private const VALID_DECORS = ['flowers', 'lantern'];

    public function selectPet(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = Auth::user();
        if (!$user) {
            return response()->json(['ok' => false, 'message' => 'Bạn chưa đăng nhập.'], 401);
        }

        $petType = (string) $request->input('petType', '');
        $displayName = $request->has('displayName') ? trim((string) $request->input('displayName')) : null;

        if (!in_array($petType, self::VALID_PETS, true)) {
            return response()->json(['ok' => false, 'message' => 'Loài thú cưng không hợp lệ.'], 400);
        }

        if ($displayName !== null) {
            $len = mb_strlen($displayName, 'UTF-8');
            if ($len < 2 || $len > 20) {
                return response()->json(['ok' => false, 'message' => 'Tên tài khoản phải từ 2 đến 20 ký tự.'], 400);
            }
        }

        $result = DB::transaction(function () use ($user, $petType, $displayName) {
            $user->active_pet_type = $petType;
            if ($displayName !== null) {
                $user->display_name = $displayName;
            }
            $user->save();

            $pet = UserPet::firstOrCreate(
                ['user_id' => $user->id, 'pet_type' => $petType]
            );
            $pet->refresh();

            return [
                'account' => $user->toAccountArray(),
                'progress' => $pet->toProgressArray((string) $user->ui_theme),
            ];
        });

        return response()->json(['ok' => true, ...$result]);
    }

    public function getProgress(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = Auth::user();
        if (!$user) {
            return response()->json(['ok' => false, 'message' => 'Bạn chưa đăng nhập.'], 401);
        }

        $petType = (string) $request->query('petType', $user->active_pet_type ?: 'cow');
        if (!in_array($petType, self::VALID_PETS, true)) {
            $petType = 'cow';
        }

        $pet = UserPet::firstOrCreate(
            ['user_id' => $user->id, 'pet_type' => $petType]
        );
        $pet->refresh();

        return response()->json([
            'ok' => true,
            'account' => $user->toAccountArray(),
            'progress' => $pet->toProgressArray((string) $user->ui_theme),
        ]);
    }

    public function saveProgress(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = Auth::user();
        if (!$user) {
            return response()->json(['ok' => false, 'message' => 'Bạn chưa đăng nhập.'], 401);
        }

        $body = $request->all();
        $petType = (string) ($body['petType'] ?? $user->active_pet_type ?: 'cow');
        if (!in_array($petType, self::VALID_PETS, true)) {
            return response()->json(['ok' => false, 'message' => 'Loài thú cưng không hợp lệ.'], 400);
        }

        $progress = DB::transaction(function () use ($user, $petType, $body) {
            if (isset($body['uiTheme']) && in_array($body['uiTheme'], ['light', 'dark'], true)) {
                $user->ui_theme = $body['uiTheme'];
                $user->save();
            }

            $pet = UserPet::firstOrCreate(
                ['user_id' => $user->id, 'pet_type' => $petType]
            );
            $pet->refresh();

            $intFields = [
                'level' => ['col' => 'level', 'min' => 1, 'max' => 9999],
                'xp' => ['col' => 'xp', 'min' => 0, 'max' => 100000000],
                'xpToNext' => ['col' => 'xp_to_next', 'min' => 1, 'max' => 100000000],
                'health' => ['col' => 'health', 'min' => 0, 'max' => 100],
                'hunger' => ['col' => 'hunger', 'min' => 0, 'max' => 100],
                'mood' => ['col' => 'mood', 'min' => 0, 'max' => 100],
                'coins' => ['col' => 'coins', 'min' => 0, 'max' => 100000000],
                'lastFeedAt' => ['col' => 'last_feed_at', 'min' => 0, 'max' => 9999999999999],
                'gameDay' => ['col' => 'game_day', 'min' => 1, 'max' => 1000000],
                'gameMinutes' => ['col' => 'game_minutes', 'min' => 0, 'max' => 1439],
            ];

            foreach ($intFields as $key => $cfg) {
                if (array_key_exists($key, $body) && is_numeric($body[$key])) {
                    $pet->{$cfg['col']} = max($cfg['min'], min($cfg['max'], (int) $body[$key]));
                }
            }

            if (isset($body['timeMode']) && in_array($body['timeMode'], self::VALID_TIME_MODES, true)) {
                $pet->time_mode = $body['timeMode'];
            }
            if (array_key_exists('skyByTime', $body)) {
                $pet->sky_by_time = (bool) $body['skyByTime'];
            }
            if (isset($body['landscape']) && in_array($body['landscape'], self::VALID_LANDSCAPES, true)) {
                $pet->landscape = $body['landscape'];
            }

            $pet->save();

            // Đồng bộ bảng pet_decors
            if (isset($body['decorObjects']) && is_array($body['decorObjects'])) {
                $cleanDecors = array_values(array_unique(array_filter(
                    $body['decorObjects'],
                    static fn ($item) => is_string($item) && in_array($item, self::VALID_DECORS, true)
                )));

                PetDecor::where('pet_id', $pet->id)->delete();
                foreach ($cleanDecors as $code) {
                    PetDecor::create([
                        'pet_id' => $pet->id,
                        'decor_code' => $code,
                    ]);
                }
            }

            // Đồng bộ bảng minigame_records
            $recordGame = $body['recordGame'] ?? null;

            foreach (['runner' => 'runnerHighScore', 'catcher' => 'catcherHighScore'] as $gameCode => $field) {
                if (isset($body[$field]) && is_numeric($body[$field])) {
                    $score = max(0, (int) $body[$field]);
                    $inc = $recordGame === $gameCode ? 1 : 0;
                    if ($score > 0 || $inc > 0) {
                        $rec = MinigameRecord::firstOrNew([
                            'pet_id' => $pet->id,
                            'game_code' => $gameCode,
                        ]);
                        $rec->best_score = max((int) ($rec->best_score ?? 0), $score);
                        $rec->play_count = (int) ($rec->play_count ?? 0) + $inc;
                        $rec->save();
                    }
                }
            }

            if (isset($body['memoryBestTime']) && is_numeric($body['memoryBestTime'])) {
                $timeSec = (int) $body['memoryBestTime'];
                $validTime = ($timeSec >= 1 && $timeSec <= 60) ? $timeSec : null;
                $inc = $recordGame === 'memory' ? 1 : 0;
                if ($validTime !== null || $inc > 0) {
                    $rec = MinigameRecord::firstOrNew([
                        'pet_id' => $pet->id,
                        'game_code' => 'memory',
                    ]);
                    if ($validTime !== null) {
                        $rec->best_time_sec = $rec->best_time_sec === null
                            ? $validTime
                            : min((int) $rec->best_time_sec, $validTime);
                    }
                    $rec->best_score = (int) ($rec->best_score ?? 0);
                    $rec->play_count = (int) ($rec->play_count ?? 0) + $inc;
                    $rec->save();
                }
            }

            return $pet->fresh()->toProgressArray((string) $user->ui_theme);
        });

        return response()->json([
            'ok' => true,
            'progress' => $progress,
        ]);
    }
}
