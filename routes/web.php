<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\LeaderboardController;
use App\Http\Controllers\Api\PetController;
use App\Http\Controllers\Api\ShopController;
use Illuminate\Support\Facades\Route;

// Trang chủ Landing Page (giữ nguyên toàn bộ Frontend tĩnh trong public/)
Route::get('/', static fn () => response()->file(public_path('index.html')));

// API Backend Laravel (Session + Eloquent ORM kết nối MySQL 6 bảng)
Route::prefix('api')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

    Route::post('/select-pet', [PetController::class, 'selectPet']);
    Route::get('/progress', [PetController::class, 'getProgress']);
    Route::post('/progress', [PetController::class, 'saveProgress']);

    Route::post('/shop/buy', [ShopController::class, 'buy']);
    Route::get('/leaderboard', [LeaderboardController::class, 'index']);
});
