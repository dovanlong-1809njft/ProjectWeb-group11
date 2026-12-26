<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;

// Xử lý đăng ký, đăng nhập, đăng xuất và lấy thông tin tài khoản hiện tại
class AuthController extends Controller
{
    // Đăng ký tài khoản mới và tự động đăng nhập luôn
    public function register(Request $request): JsonResponse
    {
        $displayName = trim((string) $request->input('displayName', ''));
        $email = strtolower(trim((string) $request->input('email', '')));
        $password = (string) $request->input('password', '');

        $nameLen = mb_strlen($displayName, 'UTF-8');
        if ($nameLen < 2 || $nameLen > 20) {
            return response()->json([
                'ok' => false,
                'field' => 'name',
                'message' => 'Tên tài khoản phải từ 2 đến 20 ký tự.',
            ], 400);
        }

        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 120) {
            return response()->json([
                'ok' => false,
                'field' => 'email',
                'message' => 'Vui lòng nhập địa chỉ email hợp lệ.',
            ], 400);
        }

        if (strlen($password) < 6 || strlen($password) > 72) {
            return response()->json([
                'ok' => false,
                'field' => 'password',
                'message' => 'Mật khẩu phải từ 6 đến 72 ký tự.',
            ], 400);
        }

        if (User::where('email', $email)->exists()) {
            return response()->json([
                'ok' => false,
                'field' => 'email',
                'message' => 'Email này đã được đăng ký.',
            ], 409);
        }

        try {
            $user = User::create([
                'display_name' => $displayName,
                'email' => $email,
                'password_hash' => Hash::make($password),
                'role' => 'user',
                'ui_theme' => 'light',
            ]);
        } catch (QueryException $e) {
            if ((string) $e->getCode() === '23000') {
                return response()->json([
                    'ok' => false,
                    'field' => 'email',
                    'message' => 'Email này đã được đăng ký.',
                ], 409);
            }
            throw $e;
        }

        Auth::login($user);
        $request->session()->regenerate();

        return response()->json([
            'ok' => true,
            'account' => $user->toAccountArray(),
        ], 201);
    }

    // Kiểm tra email/mật khẩu và đăng nhập bằng session Laravel
    public function login(Request $request): JsonResponse
    {
        $email = strtolower(trim((string) $request->input('email', '')));
        $password = (string) $request->input('password', '');

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return response()->json([
                'ok' => false,
                'field' => 'email',
                'message' => 'Vui lòng nhập email hợp lệ.',
            ], 400);
        }

        if (strlen($password) < 6 || strlen($password) > 72) {
            return response()->json([
                'ok' => false,
                'field' => 'password',
                'message' => 'Mật khẩu phải từ 6 đến 72 ký tự.',
            ], 400);
        }

        $user = User::where('email', $email)->first();
        if (!$user || !Hash::check($password, (string) $user->password_hash)) {
            return response()->json([
                'ok' => false,
                'field' => 'password',
                'message' => 'Email hoặc mật khẩu không chính xác.',
            ], 401);
        }

        Auth::login($user);
        $request->session()->regenerate();

        return response()->json([
            'ok' => true,
            'account' => $user->toAccountArray(),
        ]);
    }

    // Đăng xuất và xóa session hiện tại
    public function logout(Request $request): JsonResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['ok' => true]);
    }

    // Trả về thông tin tài khoản đang đăng nhập (hoặc null nếu chưa đăng nhập)
    public function me(): JsonResponse
    {
        /** @var User|null $user */
        $user = Auth::user();

        return response()->json([
            'ok' => true,
            'account' => $user?->toAccountArray(),
        ]);
    }
}
