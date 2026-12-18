<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

// Trả về Bảng xếp hạng Top 10 cho cả 4 mini-game
class LeaderboardController extends Controller
{
    // Lấy danh sách Top 10 người chơi cao điểm nhất (hoặc nhanh nhất ở Lật Thẻ)
    public function index(): JsonResponse
    {
        $topByScore = static fn (string $gameCode) => DB::table('minigame_records as r')
            ->join('user_pets as p', 'p.id', '=', 'r.pet_id')
            ->join('users as u', 'u.id', '=', 'p.user_id')
            ->where('r.game_code', $gameCode)
            ->where('r.best_score', '>', 0)
            ->orderByDesc('r.best_score')
            ->orderBy('r.updated_at')
            ->limit(10)
            ->get([
                'u.display_name as displayName',
                'p.pet_type as petType',
                'r.best_score as bestScore',
                'r.play_count as playCount',
            ]);

        $memoryTop = DB::table('minigame_records as r')
            ->join('user_pets as p', 'p.id', '=', 'r.pet_id')
            ->join('users as u', 'u.id', '=', 'p.user_id')
            ->where('r.game_code', 'memory')
            ->whereNotNull('r.best_time_sec')
            ->orderBy('r.best_time_sec')
            ->orderBy('r.updated_at')
            ->limit(10)
            ->get([
                'u.display_name as displayName',
                'p.pet_type as petType',
                'r.best_time_sec as bestTimeSec',
                'r.play_count as playCount',
            ]);

        return response()->json([
            'ok' => true,
            'leaderboard' => [
                'runner' => $topByScore('runner'),
                'catcher' => $topByScore('catcher'),
                'memory' => $memoryTop,
                'flappy' => $topByScore('flappy'),
            ],
        ]);
    }
}
