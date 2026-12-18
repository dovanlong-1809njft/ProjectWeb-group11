<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PetDecor;
use App\Models\PetInventory;
use App\Models\ShopItem;
use App\Models\ShopTransaction;
use App\Models\User;
use App\Models\UserPet;
use App\Models\UserUnlock;
use App\Support\DecorCatalog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

// Quản lý Cửa hàng, Túi đồ và mở khóa phong cảnh/đồ trang trí
class ShopController extends Controller
{
    private const VALID_PETS = ['cow', 'dog', 'cat'];

    // Mua vật phẩm bằng xu và cộng thêm vào bảng pet_inventory (Túi đồ)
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
            $pet->coins = $coins;
            $pet->save();

            $quantity = PetInventory::addItem((int) $pet->id, $item->item_code, 1);

            $tx = ShopTransaction::create([
                'pet_id' => $pet->id,
                'item_code' => $item->item_code,
                'cost_coins' => $cost,
            ]);

            return [
                'ok' => true,
                'status' => 200,
                'transactionId' => (int) $tx->id,
                'itemCode' => (string) $item->item_code,
                'quantity' => $quantity,
                'progress' => $pet->fresh()->toProgressArray((string) $user->ui_theme, $user),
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
            'itemCode' => $result['itemCode'],
            'quantity' => $result['quantity'],
            'progress' => $result['progress'],
        ]);
    }

    // Tiêu thụ 1 vật phẩm trong Túi đồ để cộng Độ no / Sức khỏe / Tinh thần / XP
    public function useItem(Request $request): JsonResponse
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
            PetInventory::ensureStarter((int) $pet->id);

            $row = DB::table('pet_inventory')
                ->where('pet_id', $pet->id)
                ->where('item_code', $item->item_code)
                ->lockForUpdate()
                ->first();

            $qty = $row ? (int) $row->quantity : 0;
            if ($qty < 1) {
                return ['ok' => false, 'status' => 400, 'message' => 'Trong túi đồ đã hết vật phẩm này!'];
            }

            $remaining = $qty - 1;
            DB::table('pet_inventory')
                ->where('pet_id', $pet->id)
                ->where('item_code', $item->item_code)
                ->update(['quantity' => $remaining]);

            $prevStage = (int) $pet->level >= 2 ? 2 : 1;
            $coins = (int) $pet->coins;
            $hunger = max(0, min(100, (int) $pet->hunger + (int) $item->hunger_delta));
            $health = max(0, min(100, (int) $pet->health + (int) $item->health_delta));
            $mood = max(0, min(100, (int) $pet->mood + (int) $item->mood_delta));
            $level = (int) $pet->level;
            $xp = (int) $pet->xp + (int) $item->xp_gain;
            $xpToNext = (int) $pet->xp_to_next;
            $leveledUp = false;

            while ($xp >= $xpToNext) {
                $xp -= $xpToNext;
                $level += 1;
                $xpToNext = (int) round($xpToNext * 1.35);
                $coins += 50;
                $leveledUp = true;
            }

            $evolved = ($level >= 2 ? 2 : 1) !== $prevStage;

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

            return [
                'ok' => true,
                'status' => 200,
                'itemCode' => (string) $item->item_code,
                'remainingQuantity' => $remaining,
                'leveledUp' => $leveledUp,
                'evolved' => $evolved,
                'progress' => $pet->fresh()->toProgressArray((string) $user->ui_theme, $user),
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
            'itemCode' => $result['itemCode'],
            'remainingQuantity' => $result['remainingQuantity'],
            'leveledUp' => $result['leveledUp'],
            'evolved' => $result['evolved'],
            'progress' => $result['progress'],
        ]);
    }

    // Mở khóa vĩnh viễn phong cảnh, đồ trang trí hoặc trang phục (skin) bằng Kim cương
    public function unlock(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = Auth::user();
        if (!$user) {
            return response()->json(['ok' => false, 'message' => 'Bạn chưa đăng nhập.'], 401);
        }

        $petType = (string) $request->input('petType', '');
        $itemType = (string) $request->input('itemType', '');
        $itemCode = (string) $request->input('itemCode', '');

        if (!in_array($petType, self::VALID_PETS, true)) {
            return response()->json(['ok' => false, 'message' => 'Loài thú cưng không hợp lệ.'], 400);
        }

        $cost = DecorCatalog::getCost($itemType, $itemCode);
        if ($cost === null) {
            return response()->json(['ok' => false, 'message' => 'Mục này không tồn tại.'], 404);
        }

        $result = DB::transaction(function () use ($user, $petType, $itemType, $itemCode, $cost) {
            $pet = UserPet::firstOrCreate(
                ['user_id' => $user->id, 'pet_type' => $petType]
            );
            $pet = UserPet::where('id', $pet->id)->lockForUpdate()->first();

            $alreadyUnlocked = $user->isAdmin() || UserUnlock::hasUnlock($user->id, $itemType, $itemCode);
            $chargedDiamonds = 0;

            if (!$alreadyUnlocked) {
                if ((int) ($pet->diamonds ?? 0) < $cost) {
                    return ['ok' => false, 'status' => 400, 'message' => "Cần {$cost} Kim cương để mở khóa!"];
                }
                $pet->diamonds = (int) $pet->diamonds - $cost;
                $chargedDiamonds = $cost;

                UserUnlock::firstOrCreate([
                    'user_id' => $user->id,
                    'item_type' => $itemType,
                    'item_code' => $itemCode,
                ]);
            }

            if ($itemType === 'landscape') {
                $pet->landscape = $itemCode;
            } elseif ($itemType === 'decor') {
                PetDecor::firstOrCreate([
                    'pet_id' => $pet->id,
                    'decor_code' => $itemCode,
                ]);
            } elseif ($itemType === 'skin') {
                $skinInfo = DecorCatalog::getSkin($itemCode);
                if ($skinInfo && $skinInfo['petType'] === $petType) {
                    $pet->equipped_skin = $itemCode;
                }
            }
            $pet->save();

            return [
                'ok' => true,
                'status' => 200,
                'chargedDiamonds' => $chargedDiamonds,
                'progress' => $pet->fresh()->toProgressArray((string) $user->ui_theme, $user),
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
            'chargedDiamonds' => $result['chargedDiamonds'],
            'progress' => $result['progress'],
        ]);
    }

    // Mặc trang phục đã sở hữu hoặc tháo về thú gốc ban đầu (skinCode = null)
    public function equipSkin(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = Auth::user();
        if (!$user) {
            return response()->json(['ok' => false, 'message' => 'Bạn chưa đăng nhập.'], 401);
        }

        $petType = (string) $request->input('petType', '');
        $skinCode = $request->input('skinCode');
        $skinCode = ($skinCode === null || $skinCode === '') ? null : (string) $skinCode;

        if (!in_array($petType, self::VALID_PETS, true)) {
            return response()->json(['ok' => false, 'message' => 'Loài thú cưng không hợp lệ.'], 400);
        }

        if ($skinCode !== null) {
            $skin = DecorCatalog::getSkin($skinCode);
            if (!$skin) {
                return response()->json(['ok' => false, 'message' => 'Trang phục không tồn tại.'], 404);
            }
            if ($skin['petType'] !== $petType) {
                return response()->json(['ok' => false, 'message' => 'Trang phục này dành cho loài thú khác.'], 400);
            }
            if (!$user->isAdmin() && !UserUnlock::hasUnlock($user->id, 'skin', $skinCode)) {
                return response()->json(['ok' => false, 'message' => 'Bạn chưa sở hữu trang phục này.'], 403);
            }
        }

        $progress = DB::transaction(function () use ($user, $petType, $skinCode) {
            $pet = UserPet::firstOrCreate(['user_id' => $user->id, 'pet_type' => $petType]);
            $pet->equipped_skin = $skinCode;
            $pet->save();
            return $pet->fresh()->toProgressArray((string) $user->ui_theme, $user);
        });

        return response()->json([
            'ok' => true,
            'equippedSkin' => $skinCode,
            'progress' => $progress,
        ]);
    }
}
