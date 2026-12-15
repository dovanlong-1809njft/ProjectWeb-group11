<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ShopItem;
use App\Models\ShopTransaction;
use App\Models\User;
use App\Models\UserPet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class ShopController extends Controller
{
    private const VALID_PETS = ['cow', 'dog', 'cat'];

    public function buy(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = Auth::user();
        if (!$user) {
            return response()->json(['ok' => false, 'message' => 'Bạn chưa đăng nhập.'], 401);
        }

        $petType = (string) $request->input('petType', '');
        $itemCode = (string) $request->input('itemCode', '');

        if (!in_array($petType, self::VALID_PETS, true)) {
            return response()->json(['ok' => false, 'message' => 'Loài thú cưng không hợp lệ.'], 400);
        }

        $item = ShopItem::find($itemCode);
        if (!$item) {
            return response()->json(['ok' => false, 'message' => 'Vật phẩm không tồn tại.'], 404);
        }

        $result = DB::transaction(function () use ($user, $petType, $item) {
            $pet = UserPet::firstOrCreate(
                ['user_id' => $user->id, 'pet_type' => $petType]
            );
            $pet = UserPet::where('id', $pet->id)->lockForUpdate()->first();

            $cost = (int) $item->cost_coins;
            if ((int) $pet->coins < $cost) {
                return ['ok' => false, 'status' => 400, 'message' => 'Không đủ xu!'];
            }

            $coins = (int) $pet->coins - $cost;
            $hunger = max(0, min(100, (int) $pet->hunger + (int) $item->hunger_delta));
            $health = max(0, min(100, (int) $pet->health + (int) $item->health_delta));
            $mood = max(0, min(100, (int) $pet->mood + (int) $item->mood_delta));
            $level = (int) $pet->level;
            $xp = (int) $pet->xp + (int) $item->xp_gain;
            $xpToNext = (int) $pet->xp_to_next;

            while ($xp >= $xpToNext) {
                $xp -= $xpToNext;
                $level += 1;
                $xpToNext = (int) round($xpToNext * 1.35);
                $coins += 50;
            }

            $pet->fill([
                'coins' => $coins,
                'hunger' => $hunger,
                'health' => $health,
                'mood' => $mood,
                'level' => $level,
                'xp' => $xp,
                'xp_to_next' => $xpToNext,
            ]);
            $pet->save();

            $tx = ShopTransaction::create([
                'pet_id' => $pet->id,
                'item_code' => $item->item_code,
                'cost_coins' => $cost,
            ]);

            return [
                'ok' => true,
                'status' => 200,
                'transactionId' => (int) $tx->id,
                'progress' => $pet->fresh()->toProgressArray((string) $user->ui_theme),
            ];
        });

        if (!$result['ok']) {
            return response()->json([
                'ok' => false,
                'message' => $result['message'],
            ], $result['status']);
        }

        return response()->json([
            'ok' => true,
            'transactionId' => $result['transactionId'],
            'progress' => $result['progress'],
        ]);
    }
}
