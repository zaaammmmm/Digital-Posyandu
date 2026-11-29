/* ============ Konfigurasi backend ============
   Semua yang perlu disesuaikan dengan backend ada di file ini dan di src/lib/api.js
   (bagian "SESUAIKAN"). Nilai diambil dari .env (lihat .env.example). */

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/+$/, '')

export const ENDPOINTS = {
  login: import.meta.env.VITE_AUTH_LOGIN_PATH || '/auth/login',
  register: import.meta.env.VITE_AUTH_REGISTER_PATH || '/auth/register',
}

/* SESUAIKAN: nilai `role` yang dikirim ke backend saat registrasi (kiri = peran di frontend). */
export const ROLE_TO_API = {
  parent: 'parent',
  cadre: 'cadre',
  midwife: 'midwife',
}

/* Peran yang boleh dipilih saat mendaftar. Hapus 'cadre' / 'midwife' bila akun
   petugas hanya dibuat oleh admin (validasi peran tetap wajib dilakukan di server). */
export const REGISTER_ROLES = ['parent', 'cadre', 'midwife']
