<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CheckinController;
use App\Http\Controllers\Api\LeaderboardController;
use App\Http\Controllers\Api\PetController;
use App\Http\Controllers\Api\ShopController;
use App\Http\Middleware\EnsureAdmin;
use Illuminate\Support\Facades\Route;

// Trang chủ Landing Page (giữ nguyên toàn bộ Frontend tĩnh trong public/)
Route::get('/', static fn () => response()->file(public_path('index.html')));

// API Backend Laravel (Session + CSRF + Eloquent ORM kết nối MySQL 9 bảng)
Route::prefix('api')->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:5,1');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

    Route::post('/select-pet', [PetController::class, 'selectPet']);
    Route::get('/progress', [PetController::class, 'getProgress']);
    Route::post('/progress', [PetController::class, 'saveProgress']);

    Route::post('/shop/buy', [ShopController::class, 'buy']);
    Route::post('/shop/unlock', [ShopController::class, 'unlock']);
    Route::post('/shop/equip-skin', [ShopController::class, 'equipSkin']);
    Route::post('/inventory/use', [ShopController::class, 'useItem']);
    Route::get('/checkin', [CheckinController::class, 'status']);
    Route::post('/checkin/claim', [CheckinController::class, 'claim']);
    Route::get('/leaderboard', [LeaderboardController::class, 'index']);

    // Khu vực quản trị dành riêng cho Admin
    Route::prefix('admin')->middleware(EnsureAdmin::class)->group(function () {
        Route::post('/time', [AdminController::class, 'setTime']);
        Route::post('/grant', [AdminController::class, 'grant']);
        Route::post('/checkin-next-day', [AdminController::class, 'advanceCheckinDay']);
        Route::post('/reset-game', [AdminController::class, 'resetGame']);
        Route::get('/users', [AdminController::class, 'users']);
    });
});
