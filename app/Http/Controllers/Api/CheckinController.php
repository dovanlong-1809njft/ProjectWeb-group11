<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PetInventory;
use App\Models\User;
use App\Models\UserCheckin;
use App\Models\UserPet;
use App\Support\CheckinCatalog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

// Quản lý Điểm danh Sự kiện 7 ngày và Điểm danh Tháng (30 ngày)
class CheckinController extends Controller
{
    private const VALID_PETS = ['cow', 'dog', 'cat'];

    private function todayString(): string
    {
        return now('Asia/Ho_Chi_Minh')->toDateString();
    }

    private function monthKey(): string
    {
        return now('Asia/Ho_Chi_Minh')->format('Y-m');
    }

    private function getOrCreateRecord(User $user, bool $forUpdate = false): UserCheckin
    {
        $monthKey = $this->monthKey();
        DB::table('user_checkins')->insertOrIgnore([
            'user_id' => $user->id,
            'event_streak' => 0,
            'month_key' => $monthKey,
            'month_count' => 0,
        ]);

        $query = UserCheckin::where('user_id', $user->id);
        if ($forUpdate) {
            $query->lockForUpdate();
        }
        $rec = $query->firstOrFail();

        if ($rec->month_key !== $monthKey) {
            $rec->month_key = $monthKey;
            $rec->month_count = 0;
            $rec->month_last_date = null;
            $rec->save();
        }
        return $rec;
    }

    private function isSameDate(mixed $dbDate, string $today): bool
    {
        return $dbDate !== null && substr((string) $dbDate, 0, 10) === $today;
    }

    private function formatPayload(UserCheckin $rec, bool $isAdmin = false): array
    {
        $today = $this->todayString();
        $eventClaimedToday = $this->isSameDate($rec->event_last_date, $today);
        $eventCompleted = (int) $rec->event_streak >= 7;
        $canClaimEvent = !$eventCompleted && ($isAdmin || !$eventClaimedToday);

        $monthClaimedToday = $this->isSameDate($rec->month_last_date, $today);
        $monthCompleted = (int) $rec->month_count >= 30;
        $canClaimMonth = !$monthCompleted && ($isAdmin || !$monthClaimedToday);

        return [
            'today' => $today,
            'hasUnclaimed' => $canClaimEvent || $canClaimMonth,
            'event7' => [
                'claimedCount' => (int) $rec->event_streak,
                'nextDay' => min(7, (int) $rec->event_streak + 1),
                'claimedToday' => $eventClaimedToday,
                'completed' => $eventCompleted,
                'canClaim' => $canClaimEvent,
                'rewards' => CheckinCatalog::event7Rewards(),
            ],
            'month30' => [
                'monthKey' => (string) $rec->month_key,
                'claimedCount' => (int) $rec->month_count,
                'nextDay' => min(30, (int) $rec->month_count + 1),
                'claimedToday' => $monthClaimedToday,
                'completed' => $monthCompleted,
                'canClaim' => $canClaimMonth,
                'rewards' => CheckinCatalog::month30Rewards(),
            ],
        ];
    }

    // Lấy trạng thái điểm danh 7 ngày và 30 ngày của người chơi
    public function status(): JsonResponse
    {
        /** @var User|null $user */
        $user = Auth::user();
        if (!$user) {
            return response()->json(['ok' => false, 'message' => 'Bạn chưa đăng nhập.'], 401);
        }

        $rec = $this->getOrCreateRecord($user);

        return response()->json([
            'ok' => true,
            'checkin' => $this->formatPayload($rec, $user->isAdmin()),
        ]);
    }

    // Nhận quà điểm danh hôm nay (tab: event7 hoặc month30)
    public function claim(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = Auth::user();
        if (!$user) {
            return response()->json(['ok' => false, 'message' => 'Bạn chưa đăng nhập.'], 401);
        }

        $tab = (string) $request->input('tab', 'event7');
        if (!in_array($tab, ['event7', 'month30'], true)) {
            return response()->json(['ok' => false, 'message' => 'Mục điểm danh không hợp lệ.'], 400);
        }

        $petType = (string) $request->input('petType', $user->active_pet_type ?: 'cow');
        if (!in_array($petType, self::VALID_PETS, true)) {
            $petType = 'cow';
        }

        $today = $this->todayString();
        $monthKey = $this->monthKey();

        $result = DB::transaction(function () use ($user, $tab, $petType, $today, $monthKey) {
            $rec = $this->getOrCreateRecord($user, true);

            if ($tab === 'event7') {
                if ((int) $rec->event_streak >= 7) {
                    return ['ok' => false, 'status' => 400, 'message' => 'Bạn đã hoàn thành toàn bộ Sự kiện 7 ngày!'];
                }
                if (!$user->isAdmin() && $this->isSameDate($rec->event_last_date, $today)) {
                    return ['ok' => false, 'status' => 400, 'message' => 'Hôm nay bạn đã điểm danh Sự kiện 7 ngày rồi!'];
                }
                $dayIndex = (int) $rec->event_streak;
                $reward = CheckinCatalog::event7Rewards()[$dayIndex];
                $rec->event_streak = $dayIndex + 1;
                $rec->event_last_date = $today;
            } else {
                if ($rec->month_key !== $monthKey) {
                    $rec->month_key = $monthKey;
                    $rec->month_count = 0;
                    $rec->month_last_date = null;
                }
                if ((int) $rec->month_count >= 30) {
                    return ['ok' => false, 'status' => 400, 'message' => 'Bạn đã điểm danh đủ 30 ngày trong tháng này!'];
                }
                if (!$user->isAdmin() && $this->isSameDate($rec->month_last_date, $today)) {
                    return ['ok' => false, 'status' => 400, 'message' => 'Hôm nay bạn đã điểm danh Tháng rồi!'];
                }
                $dayIndex = (int) $rec->month_count;
                $reward = CheckinCatalog::month30Rewards()[$dayIndex];
                $rec->month_count = $dayIndex + 1;
                $rec->month_last_date = $today;
            }
            $rec->save();

            $pet = UserPet::findOrInit((int) $user->id, $petType, true);

            if (!empty($reward['diamonds'])) {
                $pet->diamonds = (int) ($pet->diamonds ?? 0) + (int) $reward['diamonds'];
            }
            if (!empty($reward['coins'])) {
                $pet->coins = (int) $pet->coins + (int) $reward['coins'];
            }
            $pet->save();

            foreach (($reward['items'] ?? []) as $itemCode => $qty) {
                PetInventory::addItem((int) $pet->id, (string) $itemCode, (int) $qty);
            }

            if (!empty($reward['skin'])) {
                DB::table('user_unlocks')->insertOrIgnore([
                    'user_id' => $user->id,
                    'item_type' => 'skin',
                    'item_code' => (string) $reward['skin'],
                ]);
            }

            return [
                'ok' => true,
                'status' => 200,
                'reward' => $reward,
                'checkin' => $this->formatPayload($rec, $user->isAdmin()),
                'progress' => $pet->fresh()->toProgressArray((string) $user->ui_theme, $user),
            ];
        });

        if (!$result['ok']) {
            return response()->json(['ok' => false, 'message' => $result['message']], $result['status']);
        }

        return response()->json([
            'ok' => true,
            'reward' => $result['reward'],
            'checkin' => $result['checkin'],
            'progress' => $result['progress'],
        ]);
    }
}
