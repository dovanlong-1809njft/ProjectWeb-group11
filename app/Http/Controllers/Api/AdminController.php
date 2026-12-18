<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PetInventory;
use App\Models\User;
use App\Models\UserCheckin;
use App\Models\UserPet;
use App\Models\UserUnlock;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

// Các API công cụ riêng cho tài khoản quyền Admin
class AdminController extends Controller
{
    private const VALID_PETS = ['cow', 'dog', 'cat'];
    private const VALID_TIME_MODES = ['auto', 'day', 'sunset', 'night'];

    // Admin đổi nhanh buổi (Ngày/Hoàng hôn/Đêm) hoặc đặt lại giờ game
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

    // Admin cộng nhanh Xu, XP hoặc hồi đầy 100% các chỉ số thú
    public function grant(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = Auth::user();
        $petType = (string) $request->input('petType', $user->active_pet_type ?: 'cow');
        if (!in_array($petType, self::VALID_PETS, true)) {
            return response()->json(['ok' => false, 'message' => 'Loài thú cưng không hợp lệ.'], 400);
        }

        $addCoins = max(0, min(10000, (int) $request->input('coins', 0)));
        $addDiamonds = max(0, min(1000, (int) $request->input('diamonds', 0)));
        $addXp = max(0, min(50000, (int) $request->input('xp', 0)));
        $resetStats = (bool) $request->boolean('resetStats', false);

        $progress = DB::transaction(function () use ($user, $petType, $addCoins, $addDiamonds, $addXp, $resetStats) {
            $pet = UserPet::firstOrCreate(['user_id' => $user->id, 'pet_type' => $petType]);
            $pet = UserPet::where('id', $pet->id)->lockForUpdate()->first();

            $coins = (int) $pet->coins + $addCoins;
            $diamonds = (int) ($pet->diamonds ?? 0) + $addDiamonds;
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
            $pet->diamonds = $diamonds;
            $pet->level = $level;
            $pet->xp = $xp;
            $pet->xp_to_next = $xpToNext;

            if ($resetStats) {
                $pet->health = 100;
                $pet->hunger = 95;
                $pet->mood = 100;
                $pet->last_feed_at = 0;
                $currentFood = (int) PetInventory::where('pet_id', $pet->id)->where('item_code', 'food')->value('quantity');
                if ($currentFood < 5) {
                    PetInventory::addItem((int) $pet->id, 'food', 5 - $currentFood);
                }
            }

            $pet->save();

            return $pet->fresh()->toProgressArray((string) $user->ui_theme, $user);
        });

        return response()->json(['ok' => true, 'progress' => $progress]);
    }

    // Admin xem danh sách tất cả tài khoản đã đăng ký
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

    // Admin giả lập qua ngày mới để test nhanh Điểm danh 7 ngày / 30 ngày
    public function advanceCheckinDay(): JsonResponse
    {
        /** @var User $user */
        $user = Auth::user();
        $yesterday = now('Asia/Ho_Chi_Minh')->subDay()->toDateString();
        $monthKey = now('Asia/Ho_Chi_Minh')->format('Y-m');

        $rec = UserCheckin::firstOrCreate(
            ['user_id' => $user->id],
            ['event_streak' => 0, 'month_key' => $monthKey, 'month_count' => 0]
        );
        $rec->event_last_date = $yesterday;
        $rec->month_last_date = $yesterday;
        $rec->save();

        return response()->json(['ok' => true, 'message' => 'Đã chuyển sang ngày điểm danh tiếp theo!']);
    }

    // Admin reset toàn bộ tiến độ game của chính mình về trạng thái khởi đầu để demo
    public function resetGame(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = Auth::user();
        $petType = (string) $request->input('petType', $user->active_pet_type ?: 'cow');
        if (!in_array($petType, self::VALID_PETS, true)) {
            $petType = 'cow';
        }

        $progress = DB::transaction(function () use ($user, $petType) {
            // Xóa toàn bộ thú (cascade xóa pet_inventory, pet_decors, minigame_records, shop_transactions)
            UserPet::where('user_id', $user->id)->delete();
            // Xóa toàn bộ vật phẩm/phong cảnh/trang phục đã mở khóa và tiến độ điểm danh
            UserUnlock::where('user_id', $user->id)->delete();
            UserCheckin::where('user_id', $user->id)->delete();

            // Tạo lại thú hiện tại theo đúng giá trị mặc định ban đầu của DB
            $pet = UserPet::create([
                'user_id' => $user->id,
                'pet_type' => $petType,
            ]);
            $pet->refresh();

            return $pet->toProgressArray((string) $user->ui_theme, $user);
        });

        return response()->json([
            'ok' => true,
            'message' => 'Đã reset game về trạng thái ban đầu!',
            'progress' => $progress,
        ]);
    }
}
